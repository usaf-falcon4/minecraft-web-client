import path from 'path'

export const repoRoot = path.resolve(__dirname, '../..')

const fromEnv = (name: string, fallback: string) => (process.env[name] ? path.resolve(process.env[name]!) : fallback)

export const paths = {
  get evidenceDir () { return fromEnv('MODPIPE_EVIDENCE_DIR', path.join(repoRoot, 'docs/modpack-parity-spec/evidence')) },
  get jobsDir () { return fromEnv('MODPIPE_JOBS_DIR', path.join(repoRoot, 'docs/modpack-parity-spec/jobs')) },
  get lessonsFile () { return fromEnv('MODPIPE_LESSONS_FILE', path.join(repoRoot, 'docs/modpack-parity-spec/LESSONS.md')) },
  get workDir () { return fromEnv('MODPIPE_WORK_DIR', path.join(repoRoot, '.modpack-work')) },
  get extractDir () { return path.join(this.workDir, 'extract') },
  get packagesDir () { return path.join(this.workDir, 'packages') },
  get schemaJsonDir () { return path.join(repoRoot, 'scripts/modpipe/schema/json') },
}

export const jobDir = (jobId: string) => path.join(paths.jobsDir, jobId)
export const jobExtractDir = (jobId: string) => path.join(paths.extractDir, jobId)
export const packageDirName = (id: string, version: string) => `${id}@${version}`

/** Resolve `child` under `root`, refusing traversal outside it. */
export const safeJoin = (root: string, child: string) => {
  const resolved = path.resolve(root, child)
  const rel = path.relative(root, resolved)
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`path escapes root: ${child}`)
  return resolved
}

export const toPosix = (p: string) => p.split(path.sep).join('/')
