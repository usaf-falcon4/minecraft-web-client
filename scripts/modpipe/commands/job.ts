import fs from 'fs'
import { openContainer } from '../jar'
import { getInventoryPackage, getSourceRoot, loadContainerResources, looseFilesDigest } from '../ledger'
import { PLACEHOLDER, hasPlaceholders, jobFiles, listJobIds, loadJob, loadReview, saveJob, saveWaivers } from '../jobs'
import { PROFILE_PREFIX } from '../ids'
import type { ExtractKind, Job, PackKey, RightsStatus } from '../schema'
import { SCHEMA_VERSION, jobSchema } from '../schema'
import { selectLedgerRows } from '../selection'
import { renderTemplate } from '../templates'
import { sha256, todayStamp } from '../util'
import { acceptanceDigest } from '../validate/checks/acceptance'
import { defaultAcceptanceChecks } from '../validate/registry'
import { DOSSIER_SINCE } from '../validate/checks/dossier'
import { dossierStatus } from './dossier'

export interface NewJobOptions {
  pack: PackKey
  container: string
  kinds: ExtractKind[]
  include?: string[]
  limit?: number
  slug: string
  title?: string
  requirementIds?: string[]
  ownedScope?: string[]
  packageId?: string
  packageVersion?: string
  rights?: RightsStatus
  now?: Date
}

const containerSha = async (pack: PackKey, container: string) => {
  if (container === 'loose-files') return looseFilesDigest(pack)
  if (!container.includes('!/')) {
    const recorded = getInventoryPackage(pack, container)?.sha256
    if (recorded) return recorded
  }
  const opened = await openContainer(getSourceRoot(pack), container)
  if (!opened.sha256Source) throw new Error(`cannot compute a container sha256 for ${container}`)
  return sha256(opened.sha256Source)
}

/** Creates a job with a frozen selection, denominator and acceptance block. */
export const createJob = async (opts: NewJobOptions): Promise<Job> => {
  const now = opts.now ?? new Date()
  const id = `${todayStamp(now)}-${opts.slug.toLowerCase().replaceAll(/[^\da-z-]+/g, '-')}`
  if (fs.existsSync(jobFiles(id).job)) throw new Error(`job ${id} already exists`)
  const rows = await loadContainerResources(opts.pack, opts.container)
  if (rows.length === 0) throw new Error(`no ledger rows for ${opts.pack} container ${opts.container}`)
  const { entries, totalMatched } = selectLedgerRows(rows, opts.kinds, opts.include ?? [], opts.limit)
  if (entries.length === 0) throw new Error('selection is empty; adjust --kinds/--include')
  const checks = defaultAcceptanceChecks(now)
  // Loose files have no archive name to derive an id from (and every loose job would collide on `loose-files`), so the job slug names the package.
  const modSlug = (opts.container === 'loose-files' ? opts.slug : opts.container.split(/[/!]/).at(-1)!.replace(/\.jar$/i, '')).toLowerCase().replaceAll(/[^\da-z]+/g, '-').replaceAll(/^-|-$/g, '')

  const job: Job = jobSchema.parse({
    schemaVersion: SCHEMA_VERSION,
    id,
    title: opts.title ?? `${opts.kinds.join('+')} from ${opts.container}`,
    createdAt: now.toISOString(),
    status: 'open',
    requirementIds: opts.requirementIds ?? [],
    ownedScope: opts.ownedScope ?? [`docs/modpack-parity-spec/jobs/${id}/`, `.modpack-work/extract/${id}/`],
    pack: opts.pack,
    selection: {
      container: opts.container,
      containerSha256: await containerSha(opts.pack, opts.container),
      kinds: opts.kinds,
      include: opts.include ?? [],
      ...(opts.limit ? { limit: opts.limit } : {}),
      entries,
    },
    denominator: entries.length,
    scopeChanges: [],
    acceptance: { checks, digest: acceptanceDigest(checks), changes: [] },
    precedence: [],
    rightsDefault: opts.rights ?? 'unresolved',
    package: { id: opts.packageId ?? `${PROFILE_PREFIX[opts.pack]}.${modSlug}`, version: opts.packageVersion ?? '0.1.0' },
  })
  saveJob(job)
  saveWaivers(id, { schemaVersion: SCHEMA_VERSION, waivers: [] })
  fs.writeFileSync(jobFiles(id).handoff, renderTemplate('handoff', {
    jobId: id,
    requirementIds: job.requirementIds.join(', ') || 'none recorded',
    container: job.selection.container,
    pack: job.pack,
    containerSha256: job.selection.containerSha256,
    denominator: String(job.denominator),
    kinds: job.selection.kinds.join(', '),
    include: job.selection.include.join(', ') || '(all)',
  }), 'utf8')
  if (opts.limit && totalMatched > entries.length) {
    console.warn(`note: ${totalMatched} entries matched; --limit froze the first ${entries.length} (sorted by path)`)
  }
  return job
}

export const submitHandoff = (jobId: string) => {
  const job = loadJob(jobId)
  if (job.status !== 'built') throw new Error(`job status is ${job.status}; build before handing off`)
  if (hasPlaceholders(jobFiles(jobId).handoff)) throw new Error(`handoff.md still contains ${PLACEHOLDER} placeholders`)
  if (job.createdAt >= DOSSIER_SINCE) {
    const dossier = dossierStatus(jobId)
    if (dossier.problems.length > 0) {
      const lines = dossier.problems.slice(0, 8).map(problem => `  - ${problem.subject}: ${problem.message}`)
      throw new Error(`animation dossier is incomplete (${dossier.problems.length} problems):\n${lines.join('\n')}${dossier.problems.length > 8 ? '\n  ...' : ''}`)
    }
  }
  saveJob({ ...job, status: 'in-review' })
}

export const closeJob = (jobId: string) => {
  const job = loadJob(jobId)
  const files = jobFiles(jobId)
  const review = loadReview(jobId)
  if (!review) throw new Error('review.json missing; the judge must review first')
  if (review.verdict !== 'accept' || job.status !== 'accepted') throw new Error(`job is ${job.status} with verdict ${review.verdict}; only accepted jobs can close`)
  if (!fs.existsSync(files.reviewMd) || hasPlaceholders(files.reviewMd)) throw new Error('review.md missing or still has placeholders')
  if (!fs.existsSync(files.reflection) || hasPlaceholders(files.reflection)) throw new Error('reflection.md missing or still has placeholders; run `modpipe reflect` and fill it in')
  saveJob({ ...job, status: 'closed' })
}

export const jobSummaries = () => listJobIds().map(id => {
  const job = loadJob(id)
  return { id, status: job.status, pack: job.pack, container: job.selection.container, denominator: job.denominator, package: `${job.package.id}@${job.package.version}` }
})
