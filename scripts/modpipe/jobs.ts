import fs from 'fs'
import path from 'path'
import { jobDir, paths } from './paths'
import type { Job, JobStatus, Report, Review, WaiversFile } from './schema'
import { SCHEMA_VERSION, jobSchema, reportSchema, reviewSchema, waiversFileSchema } from './schema'
import { readJson, writeJson } from './util'

export const jobFiles = (jobId: string) => {
  const dir = jobDir(jobId)
  return {
    dir,
    job: path.join(dir, 'job.json'),
    report: path.join(dir, 'report.json'),
    waivers: path.join(dir, 'waivers.json'),
    review: path.join(dir, 'review.json'),
    reviewMd: path.join(dir, 'review.md'),
    reviewValidate: path.join(dir, 'review-validate.json'),
    handoff: path.join(dir, 'handoff.md'),
    reflection: path.join(dir, 'reflection.md'),
    dossier: path.join(dir, 'animation-dossier.json'),
    captures: path.join(dir, 'captures'),
  }
}

export const loadJob = (jobId: string): Job => {
  const file = jobFiles(jobId).job
  if (!fs.existsSync(file)) throw new Error(`job ${jobId} not found (${file})`)
  return jobSchema.parse(readJson(file))
}

export const saveJob = (job: Job) => writeJson(jobFiles(job.id).job, jobSchema.parse(job))

export const setJobStatus = (job: Job, status: JobStatus) => {
  saveJob({ ...job, status })
}

export const loadWaivers = (jobId: string): WaiversFile => {
  const file = jobFiles(jobId).waivers
  return fs.existsSync(file) ? waiversFileSchema.parse(readJson(file)) : { schemaVersion: SCHEMA_VERSION, waivers: [] }
}

export const saveWaivers = (jobId: string, waivers: WaiversFile) => writeJson(jobFiles(jobId).waivers, waiversFileSchema.parse(waivers))

export const loadReport = (jobId: string): Report | undefined => {
  const file = jobFiles(jobId).report
  return fs.existsSync(file) ? reportSchema.parse(readJson(file)) : undefined
}

export const loadReview = (jobId: string): Review | undefined => {
  const file = jobFiles(jobId).review
  return fs.existsSync(file) ? reviewSchema.parse(readJson(file)) : undefined
}

export const listJobIds = () => {
  if (!fs.existsSync(paths.jobsDir)) return []
  return fs.readdirSync(paths.jobsDir, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('_') && fs.existsSync(path.join(paths.jobsDir, d.name, 'job.json')))
    .map(d => d.name)
    .sort()
}

/** Template placeholders an agent must replace before a file counts as written. */
export const PLACEHOLDER = 'TODO(modpipe)'

export const hasPlaceholders = (file: string) => fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes(PLACEHOLDER)
