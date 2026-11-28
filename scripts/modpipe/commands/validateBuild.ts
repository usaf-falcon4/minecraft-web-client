import fs from 'fs'
import path from 'path'
import { jobFiles, loadJob, loadWaivers, saveJob } from '../jobs'
import { packageDirName, paths, safeJoin } from '../paths'
import type { Report } from '../schema'
import { writeJson } from '../util'
import { loadValidationContext, runChecks } from '../validate'

export const validateJob = async (jobId: string, outFile?: string): Promise<Report> => {
  const job = loadJob(jobId)
  const ctx = await loadValidationContext(job, loadWaivers(jobId).waivers)
  const report = await runChecks(ctx)
  writeJson(outFile ?? jobFiles(jobId).report, report)
  if (!outFile && report.passed && ['open', 'extracted', 'validated'].includes(job.status)) saveJob({ ...job, status: 'validated' })
  return report
}

const DISTRIBUTABLE_RIGHTS = new Set(['permitted', 'replaced'])

/** Re-validates, then writes the package. Refuses on any blocking failure, and refuses `distributable` while rights are unresolved. */
export const buildJob = async (jobId: string, { distributable = false } = {}) => {
  const report = await validateJob(jobId)
  if (!report.passed) {
    const failing = report.checks.filter(c => c.tier !== 'unknown' && c.status === 'fail').map(c => c.id)
    throw new Error(`build refused: validation failed (${failing.join(', ')}); see report.json`)
  }
  const job = loadJob(jobId)
  const ctx = await loadValidationContext(job, loadWaivers(jobId).waivers)
  const built = ctx.build()
  if (distributable) {
    const blocked = built.manifest.assets.filter(a => !DISTRIBUTABLE_RIGHTS.has(a.rights.status))
    if (blocked.length) throw new Error(`build --distributable refused: ${blocked.length} assets have rights status other than permitted/replaced (e.g. ${blocked[0]!.id}: ${blocked[0]!.rights.status})`)
  }
  const outDir = path.join(paths.packagesDir, packageDirName(job.package.id, job.package.version))
  fs.rmSync(outDir, { recursive: true, force: true })
  for (const [rel, bytes] of built.files) {
    const target = safeJoin(outDir, rel)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, bytes)
  }
  writeJson(path.join(outDir, 'build.json'), built.buildInfo)
  saveJob({ ...job, status: 'built' })
  return { outDir, buildDigest: built.buildInfo.buildDigest, assets: built.manifest.assets.length }
}
