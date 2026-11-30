import { parseArgs } from 'util'
import fs from 'fs'
import { inventoryArchive } from './sourceInventory'
import { extractKindSchema, packKeySchema, rightsStatusSchema } from './schema'
import { inspectContainer, listPackContainers } from './commands/inspect'
import { closeJob, createJob, jobSummaries, submitHandoff } from './commands/job'
import { extractJob } from './commands/extract'
import { buildJob, validateJob } from './commands/validateBuild'
import { approveWaiver, requestWaiver, reviewRerun, reviewVerify, spotCheck } from './commands/review'
import { reflectJob, regenerateLessons } from './commands/reflect'
import { openUrl, viewerUrl } from './commands/view'
import { captureObjects } from './commands/capture'
import { exportSchemas } from './commands/schema'
import { coverageReport } from './commands/coverage'
import { dossierNew, dossierStatus, dossierSync } from './commands/dossier'
import { loadJob } from './jobs'
import type { Report } from './schema'

const HELP = `modpipe: inspect, extract, validate and build web packages from pinned Java modpack installs.

Worker flow
  modpipe inspect <pack> [--container <path>]          list containers, or compare one container with the ledger
  modpipe job new --pack <pack> --container <path> --kinds <k,...> --slug <slug>
                  [--include <glob,...>] [--limit N] [--req <ID,...>] [--title t]
                  [--package-id id] [--package-version x.y.z] [--rights unresolved|permitted|restricted|replaced]
  modpipe extract --job <id>                           copy the frozen selection (hash-verified) into .modpack-work/
  modpipe validate --job <id>                          run every check, write report.json
  modpipe build --job <id> [--distributable]           re-validate, then write .modpack-work/packages/<id>@<ver>/
  modpipe view [--package <id@ver>] [--object <canonicalId>] [--open] [--port N]
  modpipe capture --package <id@ver> (--object <id,...> | --all | --animations) [--views default|all] [--repeat N] [--verify] [--port N]
                                                       headless screenshots into jobs/<job>/captures/ (needs \`pnpm start\`);
                                                       --animations captures every animated texture frame by frame plus the loop seam;
                                                       --verify texel-compares flat item sprites and every animation frame with their source PNG
  modpipe dossier new|sync|check --job <id>            animation dossier for animated/behavior assets (GeckoLib, MQO, MCHeli
                                                       definitions...): new writes a todo skeleton, sync merges new assets and refreshes
                                                       tool-detected facts, check lists what is still missing or invalid
  modpipe job handoff --job <id>                       mark built job in-review (handoff.md filled in, dossier complete when required)
  modpipe waiver request --job <id> --check <checkId> [--subject s] --reason r --by <worker>
  modpipe reflect --job <id>                           after the verdict: create reflection.md, regenerate LESSONS.md
  modpipe job close --job <id>                         requires accepted review + filled reflection

Judge flow
  modpipe review rerun --job <id>                      independent re-validation into review-validate.json
  modpipe review spot-check --job <id> [--sample N] [--seed S] [--json]
                                                       re-read a random sample from the source JAR; compare with selection, manifest, package
  modpipe waiver approve --job <id> --index N --by <judge>
  modpipe review verify --job <id>                     check review.json, record accept/reject on the job

Other
  modpipe source-inventory --jar <path> --subject <name>  read-only filename candidates and SHA-256 hashes (JSON)
  modpipe coverage <pack> [--container <path>] [--top N] [--json]
                                                       what the pipeline classifies vs what it still cannot see
  modpipe job list | job status --job <id> | lessons | schema [--out dir]

Packs: voltz, create-guns-boats.
Kinds: textures (incl. .mcmeta sidecars), models (json, obj, mtl, mqo, tcn, cgmmeta), blockstates, sounds, lang, recipes, loot, tags,
       animations (GeckoLib animation/geo), particles, definitions (MCHeli vehicle/weapon .txt), ponder, shaders.
Exit code is non-zero on any failure; there are no soft passes.`

/** Comma- or space-separated; PowerShell passes unquoted `a,b` as `a b`. */
const list = (value: string | undefined) => (value ? value.split(/[\s,]+/).filter(Boolean) : [])

const printReport = (report: Report) => {
  for (const check of report.checks) {
    const waived = check.failures.filter(f => f.waived).length
    const vacuous = check.status === 'vacuous' ? ' (vacuous: denominator 0)' : ''
    console.log(`${check.status.toUpperCase().padEnd(8)} ${check.tier.padEnd(10)} ${check.id.padEnd(24)} ${check.passed}/${check.denominator}${waived ? ` (${waived} waived)` : ''}${vacuous}`)
    for (const failure of check.failures.filter(f => !f.waived).slice(0, 10)) console.log(`         - ${failure.subject}: ${failure.message}`)
    if (check.failures.filter(f => !f.waived).length > 10) console.log(`         ... ${check.failures.length - 10} more in report.json`)
  }
  console.log(report.passed ? '\nRESULT: PASS (all exact checks at 100%; unknown-tier items stay listed above)' : '\nRESULT: FAIL')
}

const main = async () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      'jar': { type: 'string' },
      'pack': { type: 'string' },
      'container': { type: 'string' },
      'kinds': { type: 'string' },
      'include': { type: 'string' },
      'limit': { type: 'string' },
      'slug': { type: 'string' },
      'title': { type: 'string' },
      'req': { type: 'string' },
      'package-id': { type: 'string' },
      'package-version': { type: 'string' },
      'rights': { type: 'string' },
      'job': { type: 'string' },
      'distributable': { type: 'boolean' },
      'package': { type: 'string' },
      'object': { type: 'string' },
      'open': { type: 'boolean' },
      'all': { type: 'boolean' },
      'animations': { type: 'boolean' },
      'top': { type: 'string' },
      'views': { type: 'string' },
      'repeat': { type: 'string' },
      'verify': { type: 'boolean' },
      'sample': { type: 'string' },
      'seed': { type: 'string' },
      'port': { type: 'string' },
      'check': { type: 'string' },
      'subject': { type: 'string' },
      'reason': { type: 'string' },
      'by': { type: 'string' },
      'index': { type: 'string' },
      'out': { type: 'string' },
      'json': { type: 'boolean' },
      'help': { type: 'boolean', short: 'h' },
    },
  })
  const [command, sub] = positionals
  const requireJob = () => {
    if (!values.job) throw new Error('--job <id> is required')
    return values.job
  }
  const requireValue = (name: keyof typeof values) => {
    const value = values[name]
    if (typeof value !== 'string' || !value) throw new Error(`--${name} is required`)
    return value
  }

  if (!command || values.help) {
    console.log(HELP)
    return
  }

  switch (command) {
    case 'source-inventory': {
      const report = await inventoryArchive(fs.readFileSync(requireValue('jar')), requireValue('subject'))
      console.log(JSON.stringify(report, undefined, 2))
      return
    }
    case 'inspect': {
      const pack = packKeySchema.parse(sub ?? values.pack)
      if (!values.container) {
        const containers = listPackContainers(pack)
        if (values.json) console.log(JSON.stringify(containers, undefined, 2))
        else for (const c of containers) console.log(`${String(c.resources).padStart(6)}  ${c.path}  [${c.namespaces.join(', ')}]`)
        return
      }
      const result = await inspectContainer(pack, values.container)
      if (values.json) { console.log(JSON.stringify(result, undefined, 2)) } else {
        console.log(`container  ${result.container}`)
        console.log(`sha256     ledger ${result.containerSha256.ledger ?? 'n/a'} / actual ${result.containerSha256.actual ?? 'n/a'} -> ${result.containerSha256.match === undefined ? 'not comparable' : result.containerSha256.match ? 'MATCH' : 'MISMATCH'}`)
        console.log(`namespaces ${result.namespaces.join(', ') || '(none)'}`)
        console.log(`roles      ${JSON.stringify(result.byRole)}`)
        console.log(`kinds      ${JSON.stringify(result.byKind)}`)
        console.log(`drift      missing ${result.drift.missingFromContainer.length}, sha mismatch ${result.drift.shaMismatch.length}, extra ${result.drift.extraInContainer.length} (of ${result.ledgerEntries} ledger entries)`)
      }
      const drifted = result.containerSha256.match === false || result.drift.missingFromContainer.length || result.drift.shaMismatch.length || result.drift.extraInContainer.length
      if (drifted) process.exitCode = 1
      return
    }
    case 'coverage': {
      const report = await coverageReport(packKeySchema.parse(sub ?? values.pack), { container: values.container, top: values.top ? Number(values.top) : 25 })
      if (values.json) { console.log(JSON.stringify(report, undefined, 2)) } else {
        console.log(`${report.pack}${report.container ? ` ${report.container}` : ''}: ${report.totalFiles} files (class files are not in the ledger)`)
        console.log(`  classified   ${String(report.classified).padStart(7)}  ${JSON.stringify(report.byRole)}`)
        console.log(`  ignorable    ${String(report.ignorable).padStart(7)}  packaging metadata and native code`)
        console.log(`  unclassified ${String(report.unclassified).padStart(7)}  content the pipeline cannot select or validate yet:`)
        for (const b of report.unclassifiedBuckets) console.log(`    ${String(b.count).padStart(6)}  ${b.bucket}  e.g. ${b.example}`)
      }
      return
    }
    case 'dossier': {
      const jobId = requireJob()
      if (sub === 'new') {
        const { file, entries } = dossierNew(jobId)
        console.log(`wrote ${entries} todo entries to ${file}; fill in family, motion, parts, clips, states, events and evidence for each`)
        return
      }
      if (sub === 'sync') {
        const { added, stale } = dossierSync(jobId)
        console.log(`added ${added.length} new entries${stale.length ? `; ${stale.length} stale entries kept (assets left the job): ${stale.join(', ')}` : ''}`)
        return
      }
      if (sub === 'check') {
        const status = dossierStatus(jobId)
        if (!status.required) {
          console.log('no animated or behavior assets in this job; no dossier needed')
          return
        }
        console.log(`${status.assets} assets, entries ${JSON.stringify(status.byStatus)}`)
        for (const problem of status.problems.slice(0, 40)) console.log(`  - ${problem.subject}: ${problem.message}`)
        if (status.problems.length > 40) console.log(`  ... ${status.problems.length - 40} more`)
        if (status.problems.length > 0) process.exitCode = 1
        else console.log('dossier is complete and valid (behavior stays unknown-tier until a reference capture exists)')
        return
      }
      throw new Error(`unknown dossier subcommand: ${sub}`)
    }
    case 'job': {
      if (sub === 'new') {
        const job = await createJob({
          pack: packKeySchema.parse(requireValue('pack')),
          container: requireValue('container'),
          kinds: list(requireValue('kinds')).map(k => extractKindSchema.parse(k)),
          include: list(values.include),
          limit: values.limit ? Number(values.limit) : undefined,
          slug: requireValue('slug'),
          title: values.title,
          requirementIds: list(values.req),
          packageId: values['package-id'],
          packageVersion: values['package-version'],
          rights: values.rights ? rightsStatusSchema.parse(values.rights) : undefined,
        })
        console.log(`created job ${job.id}: ${job.denominator} entries frozen from ${job.selection.container}`)
        return
      }
      if (sub === 'list') {
        for (const s of jobSummaries()) console.log(`${s.id.padEnd(40)} ${s.status.padEnd(10)} ${String(s.denominator).padStart(5)}  ${s.package}  ${s.container}`)
        return
      }
      if (sub === 'status') {
        const job = loadJob(requireJob())
        console.log(JSON.stringify({ id: job.id, status: job.status, denominator: job.denominator, package: job.package, container: job.selection.container }, undefined, 2))
        return
      }
      if (sub === 'handoff') {
        submitHandoff(requireJob())
        console.log('job is in-review; hand it to the judge (modpack-verifier)')
        return
      }
      if (sub === 'close') {
        closeJob(requireJob())
        console.log('job closed')
        return
      }
      throw new Error(`unknown job subcommand: ${sub}`)
    }
    case 'extract': {
      const { root, count } = await extractJob(requireJob())
      console.log(`extracted ${count} hash-verified entries to ${root}`)
      return
    }
    case 'validate': {
      const report = await validateJob(requireJob())
      printReport(report)
      if (!report.passed) process.exitCode = 1
      return
    }
    case 'build': {
      const result = await buildJob(requireJob(), { distributable: values.distributable })
      console.log(`built ${result.assets} assets -> ${result.outDir}\nbuildDigest ${result.buildDigest}`)
      return
    }
    case 'view': {
      const url = viewerUrl({ packageRef: values.package, objectId: values.object, port: values.port ? Number(values.port) : undefined })
      console.log(url)
      if (values.open) openUrl(url)
      return
    }
    case 'capture': {
      const views = values.views ?? 'default'
      if (views !== 'default' && views !== 'all') throw new Error('--views must be default or all')
      const results = await captureObjects({
        packageRef: requireValue('package'),
        objects: list(values.object),
        all: values.all,
        animations: values.animations,
        views,
        repeat: values.repeat ? Number(values.repeat) : undefined,
        verify: values.verify,
        port: values.port ? Number(values.port) : undefined,
        log: line => console.log(line),
      })
      const unstable = results.filter(r => !r.deterministic)
      const mismatched = results.filter(r => r.texelParity && !r.texelParity.passed)
      const verified = results.filter(r => r.texelParity).length
      const seamBroken = results.filter(r => r.animation && !r.animation.loopSeam)
      const empty = results.filter(r => r.emptyRender)
      console.log(`${results.length} capture(s) saved${unstable.length ? `; ${unstable.length} NOT deterministic across repeats` : ''}${seamBroken.length ? `; ${seamBroken.length} animation loop seam(s) broken` : ''}${empty.length ? `; ${empty.length} empty/transparent render(s)` : ''}${values.verify ? `; texel parity ${verified - mismatched.length}/${verified} object(s)` : ''}`)
      if (unstable.length || mismatched.length || seamBroken.length || empty.length) process.exitCode = 1
      return
    }
    case 'waiver': {
      if (sub === 'request') {
        const index = requestWaiver(requireJob(), requireValue('check'), values.subject, requireValue('reason'), requireValue('by'))
        console.log(`waiver ${index} requested; only the judge can approve it`)
        return
      }
      if (sub === 'approve') {
        approveWaiver(requireJob(), Number(requireValue('index')), requireValue('by'))
        console.log('waiver approved')
        return
      }
      throw new Error(`unknown waiver subcommand: ${sub}`)
    }
    case 'review': {
      if (sub === 'rerun') {
        const result = await reviewRerun(requireJob())
        printReport(result.report)
        console.log(`\nreview-validate.json sha256 ${result.reportSha256} (put this in review.json validateRerun.reportSha256)`)
        if (!result.passed) process.exitCode = 1
        return
      }
      if (sub === 'spot-check') {
        const result = await spotCheck(requireJob(), values.sample ? Number(values.sample) : 5, values.seed ? Number(values.seed) : undefined)
        if (values.json) console.log(JSON.stringify(result.checks.map(({ subject, method, result: r }) => ({ subject, method, result: r })), undefined, 2))
        else for (const check of result.checks) console.log(`${check.result.toUpperCase().padEnd(9)} ${check.subject}  ${check.detail}`)
        console.log(`seed ${result.seed} (re-run with --seed ${result.seed} to reproduce)`)
        if (result.checks.some(c => c.result === 'mismatch')) process.exitCode = 1
        return
      }
      if (sub === 'verify') {
        console.log(`verdict recorded: ${reviewVerify(requireJob())}`)
        return
      }
      throw new Error(`unknown review subcommand: ${sub}`)
    }
    case 'reflect': {
      const result = reflectJob(requireJob())
      console.log(`${result.file}${result.needsEditing ? ' (fill in the TODO(modpipe) sections, then re-run reflect)' : ''}`)
      if (result.lessons.mustPromote.length) console.log(`promotion required for: ${result.lessons.mustPromote.join(', ')}`)
      return
    }
    case 'lessons': {
      console.log(JSON.stringify(regenerateLessons(), undefined, 2))
      return
    }
    case 'schema': {
      for (const file of exportSchemas(values.out)) console.log(file)
      return
    }
    default:
      throw new Error(`unknown command: ${command}\n\n${HELP}`)
  }
}

main().catch(err => {
  console.error(`modpipe: ${err.message}`)
  process.exitCode = 1
})
