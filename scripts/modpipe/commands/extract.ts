import fs from 'fs'
import path from 'path'
import { openContainer } from '../jar'
import { getSourceRoot, looseFilesDigest } from '../ledger'
import { loadJob, saveJob } from '../jobs'
import { safeJoin } from '../paths'
import { sha256 } from '../util'
import { extractRootFor } from '../validate'

/**
 * Copies exactly the frozen selection out of the source container into the gitignored work directory.
 * Every entry is hash-verified before writing; any mismatch aborts without partial output.
 */
export const extractJob = async (jobId: string) => {
  const job = loadJob(jobId)
  const opened = await openContainer(getSourceRoot(job.pack), job.selection.container)
  if (job.selection.container === 'loose-files') {
    const actual = await looseFilesDigest(job.pack)
    if (actual !== job.selection.containerSha256) throw new Error(`loose-files ledger digest ${actual} != job ${job.selection.containerSha256}; the evidence ledger changed`)
  } else if (opened.sha256Source && !job.selection.container.includes('!/')) {
    const actual = sha256(opened.sha256Source)
    if (actual !== job.selection.containerSha256) throw new Error(`container sha256 ${actual} != job ${job.selection.containerSha256}; the source install changed`)
  }

  const byFoldedPath = new Map<string, string>()
  for (const entry of job.selection.entries) {
    const folded = entry.path.toLowerCase()
    const prior = byFoldedPath.get(folded)
    if (prior) throw new Error(`case-insensitive path collision: ${prior} vs ${entry.path}; these overwrite each other on Windows/macOS. Split them into separate jobs.`)
    byFoldedPath.set(folded, entry.path)
  }

  const staged = new Map<string, Buffer>()
  for (const entry of job.selection.entries) {
    const found = opened.get(entry.path)
    if (!found) throw new Error(`selected entry missing from container: ${entry.path}`)
    const bytes = await found.read()
    const actual = sha256(bytes)
    if (actual !== entry.sha256) throw new Error(`sha256 mismatch for ${entry.path}: ${actual} != ${entry.sha256}`)
    staged.set(entry.path, bytes)
  }

  const root = extractRootFor(job)
  fs.rmSync(root, { recursive: true, force: true })
  for (const [entryPath, bytes] of staged) {
    const target = safeJoin(root, entryPath)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, bytes)
  }
  saveJob({ ...job, status: job.status === 'open' ? 'extracted' : job.status })
  return { root, count: staged.size }
}
