import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export interface ReferenceLock {
  schema: 'reference-lock-v1'
  createdAt: string
  target: 'vanilla-1.21.4' | 'forge-1.19.2-create' | string
  artifacts: Record<string, { path: string, sha256: string, bytes: number }>
  capabilities: string[]
  notes: string[]
}

const sha256File = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex')

/**
 * Admit reference artifacts by hashing known files into a lock document.
 * Does not download Mojang jars; callers pass already-owned local paths.
 */
export const buildReferenceLock = (opts: {
  target: string
  artifacts: Record<string, string>
  capabilities?: string[]
  notes?: string[]
}): ReferenceLock => {
  const artifacts: ReferenceLock['artifacts'] = {}
  for (const [name, filePath] of Object.entries(opts.artifacts)) {
    if (!fs.existsSync(filePath)) throw new Error(`artifact missing: ${name} -> ${filePath}`)
    const st = fs.statSync(filePath)
    artifacts[name] = { path: path.resolve(filePath), sha256: sha256File(filePath), bytes: st.size }
  }
  return {
    schema: 'reference-lock-v1',
    createdAt: new Date().toISOString(),
    target: opts.target,
    artifacts,
    capabilities: opts.capabilities ?? [],
    notes: opts.notes ?? ['Source installs remain read-only; this lock only records digests of admitted local copies.'],
  }
}

export const writeReferenceLock = (outFile: string, lock: ReferenceLock) => {
  fs.mkdirSync(path.dirname(outFile), { recursive: true })
  fs.writeFileSync(outFile, JSON.stringify(lock, null, 2) + '\n', 'utf8')
}

export const verifyReferenceLock = (lock: ReferenceLock): string[] => {
  const failures: string[] = []
  for (const [name, art] of Object.entries(lock.artifacts)) {
    if (!fs.existsSync(art.path)) {
      failures.push(`${name}: missing ${art.path}`)
      continue
    }
    const digest = sha256File(art.path)
    if (digest !== art.sha256) failures.push(`${name}: digest mismatch`)
  }
  return failures
}
