import fs from 'fs'
import path from 'path'
import { buildPackageInMemory } from '../build'
import { jobExtractDir, toPosix } from '../paths'
import { classHints } from '../classes'
import { getInventoryPackage, getSourceRoot, loadContainerResources, loadOverlaps, loadPackPathIndex } from '../ledger'
import { jobFiles } from '../jobs'
import type { CheckResult, CheckStatus, Dossier, Job, Report, Waiver } from '../schema'
import { SCHEMA_VERSION, dossierSchema } from '../schema'
import { listFilesRecursive, readJson } from '../util'
import { containerSlug, openContainer } from '../jar'
import { CHECKS } from './registry'
import type { CheckModule, ValidationContext } from './types'

export const extractRootFor = (job: Job) => path.join(jobExtractDir(job.id), containerSlug(job.selection.container))

export const readExtracted = (job: Job) => {
  const root = extractRootFor(job)
  const extracted = new Map<string, Buffer>()
  const selected = new Set(job.selection.entries.map(e => e.path))
  const extraFiles: string[] = []
  for (const file of listFilesRecursive(root)) {
    const rel = toPosix(path.relative(root, file))
    if (selected.has(rel)) extracted.set(rel, fs.readFileSync(file))
    else extraFiles.push(rel)
  }
  return { extracted, extraFiles }
}

export const attributionFor = (job: Job) => {
  const pkg = getInventoryPackage(job.pack, job.selection.container.split('!/')[0]!)
  const authors = [...new Set(pkg?.mods.flatMap(m => (m as { authors?: string[] }).authors ?? []) ?? [])]
  const names = [...new Set(pkg?.mods.map(m => m.name).filter(Boolean) ?? [])]
  return names.length ? `${names.join(', ')}${authors.length ? ` by ${authors.join(', ')}` : ''}` : undefined
}

export const loadDossier = (jobId: string): { dossier?: Dossier, dossierError?: string } => {
  const file = jobFiles(jobId).dossier
  if (!fs.existsSync(file)) return {}
  const parsed = dossierSchema.safeParse(readJson(file))
  return parsed.success ? { dossier: parsed.data } : { dossierError: `animation-dossier.json does not match the schema: ${parsed.error.issues.slice(0, 3).map(issue => `${issue.path.join('.')} ${issue.message}`).join('; ')}` }
}

export const loadValidationContext = async (job: Job, waivers: Waiver[]): Promise<ValidationContext> => {
  const { extracted, extraFiles } = readExtracted(job)
  const ledgerRows = await loadContainerResources(job.pack, job.selection.container)
  const packPathIndex = await loadPackPathIndex(job.pack)
  const pkg = getInventoryPackage(job.pack, job.selection.container.split('!/')[0]!)
  const attribution = attributionFor(job)
  return {
    job,
    extracted,
    extraFiles,
    ledger: new Map(ledgerRows.map(r => [r.path, r])),
    packPathIndex,
    overlaps: loadOverlaps(job.pack),
    containerHasClasses: (pkg?.entryKinds['java-class'] ?? 0) > 0,
    classHints: classHints((await openContainer(getSourceRoot(job.pack), job.selection.container)).list().map(entry => entry.path)),
    dossier: loadDossier(job.id),
    approvedWaivers: waivers.filter(w => w.approvedBy?.trim()),
    build: () => buildPackageInMemory(job, extracted, attribution),
  }
}

const isWaived = (waivers: Waiver[], checkId: string, subject: string) => waivers.some(w => w.checkId === checkId && (!w.subject || w.subject === subject))

export const runChecks = async (ctx: ValidationContext, allModules: CheckModule[] = CHECKS, now = new Date()): Promise<Report> => {
  const declared = new Map(ctx.job.acceptance.checks.map(c => [c.id, c]))
  // A check introduced after the job was created is not part of its frozen acceptance, so it does not run for it.
  const modules = allModules.filter(m => !m.since || declared.has(m.id) || m.since <= ctx.job.createdAt)
  const results: CheckResult[] = []

  for (const module of modules) {
    let outcome: { denominator: number, failures: Array<{ subject: string, message: string }> }
    try {
      outcome = await module.run(ctx)
    } catch (err) {
      outcome = { denominator: 1, failures: [{ subject: module.id, message: `check crashed: ${err.message}` }] }
    }
    const failures = outcome.failures.map(f => ({ ...f, waived: isWaived(ctx.approvedWaivers, module.id, f.subject) }))
    const unwaived = failures.filter(f => !f.waived).length
    // Denominator 0 means the check had nothing to inspect; mark vacuous so handoff/review cannot treat it as a silent pass.
    const status: CheckStatus = outcome.denominator === 0 && failures.length === 0
      ? 'vacuous'
      : failures.length === 0 ? 'pass' : unwaived === 0 ? 'waived' : 'fail'
    results.push({
      id: module.id,
      tier: declared.get(module.id)?.tier ?? module.tier,
      dimension: module.dimension,
      denominator: outcome.denominator,
      passed: Math.max(0, outcome.denominator - failures.length),
      status: module.tier === 'unknown' && failures.length ? 'fail' : status,
      failures,
    })
  }

  for (const declaredCheck of ctx.job.acceptance.checks) {
    if (modules.some(m => m.id === declaredCheck.id)) continue
    results.push({
      id: declaredCheck.id,
      tier: declaredCheck.tier,
      dimension: declaredCheck.dimension,
      denominator: 1,
      passed: 0,
      status: 'fail',
      failures: [{ subject: declaredCheck.id, message: declaredCheck.tier === 'conformant' ? 'no reference capture runner exists for this conformant check yet' : 'declared check has no registered implementation' }],
    })
  }

  const blocking = results.filter(r => r.tier !== 'unknown' && r.status === 'fail')
  const scorecardKey = (r: CheckResult) => `${r.dimension}|${r.tier}`
  const grouped = new Map<string, CheckResult[]>()
  for (const r of results) grouped.set(scorecardKey(r), [...grouped.get(scorecardKey(r)) ?? [], r])
  const scorecard = [...grouped.values()].map((group): Report['scorecard'][number] => ({
    dimension: group[0]!.dimension,
    tier: group[0]!.tier,
    passed: group.reduce((sum, r) => sum + r.passed, 0),
    denominator: group.reduce((sum, r) => sum + r.denominator, 0),
    status: (group.some(r => r.status === 'fail')
      ? 'fail'
      : group.every(r => r.status === 'vacuous')
        ? 'vacuous'
        : group.some(r => r.status === 'waived')
          ? 'waived'
          : group.some(r => r.status === 'vacuous')
            ? 'vacuous'
            : 'pass'),
  }))

  const objects: Record<string, CheckStatus> = {}
  let manifestAssets: Array<{ id: string, aliases: { sourcePath: string } }> = []
  try {
    manifestAssets = ctx.build().manifest.assets
  } catch {}
  for (const asset of manifestAssets) objects[asset.id] = 'pass'
  for (const result of results) {
    if (result.tier === 'unknown') continue
    for (const failure of result.failures) {
      const asset = manifestAssets.find(a => failure.subject === a.id || failure.subject === a.aliases.sourcePath || failure.subject.startsWith(`${a.aliases.sourcePath}#`) || failure.subject.startsWith(`${a.aliases.sourcePath}[`) || failure.subject.startsWith(`${a.aliases.sourcePath}:`))
      if (!asset) continue
      if (!failure.waived) objects[asset.id] = 'fail'
      else if (objects[asset.id] === 'pass') objects[asset.id] = 'waived'
    }
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    jobId: ctx.job.id,
    generatedAt: now.toISOString(),
    passed: blocking.length === 0,
    checks: results,
    scorecard,
    objects,
  }
}
