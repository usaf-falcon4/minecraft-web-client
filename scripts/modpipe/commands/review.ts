import fs from 'fs'
import path from 'path'
import { openContainer } from '../jar'
import { jobFiles, loadJob, loadReview, loadWaivers, saveJob, saveWaivers } from '../jobs'
import { getSourceRoot } from '../ledger'
import { packageDirName, paths } from '../paths'
import { packageManifestSchema } from '../schema'
import { renderTemplate } from '../templates'
import { readJson, sha256 } from '../util'
import { validateJob } from './validateBuild'

/** Judge: independent validation re-run into review-validate.json (never overwrites the worker's report.json). */
export const reviewRerun = async (jobId: string) => {
  const job = loadJob(jobId)
  if (!['in-review', 'accepted', 'rejected'].includes(job.status)) throw new Error(`job status is ${job.status}; the worker must hand off first (modpipe job handoff)`)
  const files = jobFiles(jobId)
  const report = await validateJob(jobId, files.reviewValidate)
  if (!fs.existsSync(files.reviewMd)) fs.writeFileSync(files.reviewMd, renderTemplate('review', { jobId }), 'utf8')
  return { passed: report.passed, reportSha256: sha256(fs.readFileSync(files.reviewValidate)), report }
}

/** Judge: validates review.json against the schema and the re-run, then records the verdict on the job. */
export const reviewVerify = (jobId: string) => {
  const job = loadJob(jobId)
  const files = jobFiles(jobId)
  const review = loadReview(jobId)
  if (!review) throw new Error('review.json missing')
  if (review.jobId !== jobId) throw new Error(`review.json is for ${review.jobId}`)
  if (!fs.existsSync(files.reviewValidate)) throw new Error('review-validate.json missing; run `modpipe review rerun` first')
  const actualSha = sha256(fs.readFileSync(files.reviewValidate))
  if (review.validateRerun.reportSha256 !== actualSha) throw new Error(`review.validateRerun.reportSha256 does not match review-validate.json (${actualSha})`)
  const rerun = JSON.parse(fs.readFileSync(files.reviewValidate, 'utf8')) as { passed: boolean }
  if (review.validateRerun.passed !== rerun.passed) throw new Error('review.validateRerun.passed contradicts review-validate.json')
  if (review.verdict === 'accept') {
    if (!rerun.passed) throw new Error('cannot accept: the independent re-run did not pass')
    if (review.findings.some(f => f.severity === 'blocker')) throw new Error('cannot accept with blocker findings')
    if (review.spotChecks.length === 0) throw new Error('cannot accept without at least one spot check against the source')
    if (review.spotChecks.some(s => s.result === 'mismatch')) throw new Error('cannot accept with a spot-check mismatch')
  }
  const { waivers } = loadWaivers(jobId)
  for (const waiver of waivers.filter(w => w.approvedBy)) {
    const key = waiver.subject ? `${waiver.checkId}:${waiver.subject}` : waiver.checkId
    if (!review.approvedWaivers.includes(key)) throw new Error(`waiver ${key} is approved in waivers.json but not listed in review.approvedWaivers`)
  }
  saveJob({ ...job, status: review.verdict === 'accept' ? 'accepted' : 'rejected' })
  return review.verdict
}

const mulberry32 = (seed: number) => () => {
  seed = Math.trunc(seed + 0x6D_2B_79_F5)
  let t = seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
}

export interface SpotCheck { subject: string, method: string, result: 'match' | 'mismatch', detail: string }

/**
 * Judge: re-reads a seeded random sample straight from the source container and compares each entry's sha256 with the
 * frozen selection, the manifest and the built package file. Output entries drop into review.json `spotChecks`.
 */
export const spotCheck = async (jobId: string, sample: number, seed = Math.floor(Math.random() * 2 ** 31)) => {
  const job = loadJob(jobId)
  const random = mulberry32(seed)
  const pool = [...job.selection.entries]
  const picked: typeof pool = []
  // The target is fixed before the loop: pool shrinks as entries are picked, so re-evaluating it would stop early.
  const target = Math.min(sample, pool.length)
  while (picked.length < target) picked.push(pool.splice(Math.floor(random() * pool.length), 1)[0]!)
  picked.sort((a, b) => a.path.localeCompare(b.path))

  const packageDir = path.join(paths.packagesDir, packageDirName(job.package.id, job.package.version))
  const manifestFile = path.join(packageDir, 'manifest.json')
  const manifest = fs.existsSync(manifestFile) ? packageManifestSchema.parse(readJson(manifestFile)) : undefined
  const opened = await openContainer(getSourceRoot(job.pack), job.selection.container)
  const checks: SpotCheck[] = []
  for (const entry of picked) {
    const fromJar = opened.get(entry.path)
    const jarSha = fromJar ? sha256(await fromJar.read()) : undefined
    const packagePath = path.join(packageDir, entry.path)
    const packageSha = fs.existsSync(packagePath) ? sha256(fs.readFileSync(packagePath)) : undefined
    const manifestSha = manifest?.assets.find(a => a.aliases.sourcePath === entry.path)?.sourceSha256
    const shas = { jar: jarSha, selection: entry.sha256, manifest: manifestSha, package: packageSha }
    const match = Object.values(shas).every(s => s && s === entry.sha256)
    checks.push({
      subject: entry.path,
      method: `modpipe review spot-check (seed ${seed}): sha256 re-read from ${job.selection.container} vs selection, manifest and package file`,
      result: match ? 'match' : 'mismatch',
      detail: Object.entries(shas).map(([k, v]) => `${k}=${v ? v.slice(0, 12) : 'missing'}`).join(' '),
    })
  }
  return { seed, checks }
}

export const requestWaiver = (jobId: string, checkId: string, subject: string | undefined, reason: string, requestedBy: string) => {
  const file = loadWaivers(jobId)
  file.waivers.push({ checkId, ...(subject ? { subject } : {}), reason, requestedBy })
  saveWaivers(jobId, file)
  return file.waivers.length - 1
}

export const approveWaiver = (jobId: string, index: number, approvedBy: string, now = new Date()) => {
  const file = loadWaivers(jobId)
  const waiver = file.waivers[index]
  if (!waiver) throw new Error(`no waiver at index ${index}`)
  if (waiver.requestedBy === approvedBy) throw new Error('the requester cannot approve their own waiver')
  file.waivers[index] = { ...waiver, approvedBy, approvedAt: now.toISOString() }
  saveWaivers(jobId, file)
}
