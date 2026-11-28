import fs from 'fs'
import { dossierAssets, dossierProblems, syncDossier, type DossierProblem } from '../dossier'
import { jobFiles, loadJob } from '../jobs'
import { dossierSchema, type Dossier } from '../schema'
import { readExtracted } from '../validate'
import { writeJson } from '../util'

const assetsOf = (jobId: string) => {
  const job = loadJob(jobId)
  const { extracted } = readExtracted(job)
  if (extracted.size === 0) throw new Error(`nothing extracted for ${jobId}; run \`modpipe extract --job ${jobId}\` first`)
  return { job, assets: dossierAssets(job.pack, extracted) }
}

const readDossier = (jobId: string): Dossier | undefined => {
  const file = jobFiles(jobId).dossier
  return fs.existsSync(file) ? dossierSchema.parse(JSON.parse(fs.readFileSync(file, 'utf8'))) : undefined
}

/** Creates animation-dossier.json with a todo skeleton for every animated or behavior asset in the job. */
export const dossierNew = (jobId: string) => {
  const { assets } = assetsOf(jobId)
  if (assets.length === 0) throw new Error(`job ${jobId} has no animated or behavior assets (animation, geo, mqo, tcn, cgmmeta, definition, particle, ponder); no dossier needed`)
  if (readDossier(jobId)) throw new Error('animation-dossier.json already exists; use `modpipe dossier sync` to merge new assets and refresh detected facts')
  const { dossier } = syncDossier(jobId, assets)
  writeJson(jobFiles(jobId).dossier, dossier)
  return { file: jobFiles(jobId).dossier, entries: dossier.entries.length }
}

/** Adds skeletons for new assets and rewrites tool-owned detected facts, keeping the worker's recorded judgment. */
export const dossierSync = (jobId: string) => {
  const { assets } = assetsOf(jobId)
  const existing = readDossier(jobId)
  if (!existing) throw new Error('animation-dossier.json does not exist; run `modpipe dossier new` first')
  const { dossier, added, stale } = syncDossier(jobId, assets, existing)
  writeJson(jobFiles(jobId).dossier, dossier)
  return { added, stale }
}

export interface DossierStatus {
  required: boolean
  assets: number
  byStatus: Record<string, number>
  problems: DossierProblem[]
}

/** Completeness and validity of the dossier; `required` is false for jobs with no animated or behavior assets. */
export const dossierStatus = (jobId: string): DossierStatus => {
  const { assets } = assetsOf(jobId)
  if (assets.length === 0) return { required: false, assets: 0, byStatus: {}, problems: [] }
  const dossier = readDossier(jobId)
  if (!dossier) return { required: true, assets: assets.length, byStatus: {}, problems: [{ subject: 'animation-dossier.json', message: `missing; run \`modpipe dossier new --job ${jobId}\`` }] }
  const byStatus: Record<string, number> = {}
  for (const entry of dossier.entries) byStatus[entry.status] = (byStatus[entry.status] ?? 0) + 1
  return { required: true, assets: assets.length, byStatus, problems: dossierProblems(dossier, jobId, assets) }
}
