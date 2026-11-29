import { createHash } from 'node:crypto'

export type SourceFileDigest = string

export type SourcePacket = {
  /** Normalized relative path → SHA-256 of the exact file bytes, sorted by path. */
  files: Record<string, SourceFileDigest>
  /** SHA-256 over the sorted `path<TAB>digest<LF>` lines; independent of input order. */
  digest: string
}

export type SourceByteReader = (path: string) => Promise<Uint8Array>

const sha256 = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex')

/**
 * Normalizes a relative source path to forward slashes. Rejects empty, absolute,
 * drive-qualified and traversal paths so a packet can only describe files under its root.
 */
export function normalizeSourcePath (input: string): string {
  const path = input.replaceAll('\\', '/')
  // Control characters (including tab and newline) would make the sorted manifest ambiguous.
  const hasControl = [...path].some(ch => ch.codePointAt(0)! < 0x20 || ch.codePointAt(0) === 0x7F)
  if (path === '' || path.startsWith('/') || /^[A-Za-z]:/.test(path) || hasControl) {
    throw new Error(`invalid-path:${input}`)
  }
  const segments = path.split('/')
  if (segments.some(segment => segment === '' || segment === '.' || segment === '..')) {
    throw new Error(`invalid-path:${input}`)
  }
  return segments.join('/')
}

/**
 * Builds a deterministic digest over exact bytes. It only reads through `readBytes`
 * and never writes. Paths are validated and checked for duplicates before any read.
 */
export async function buildSourcePacket (
  paths: string[],
  readBytes: SourceByteReader,
): Promise<SourcePacket> {
  const normalized = paths.map(normalizeSourcePath)
  const seen = new Set<string>()
  for (const path of normalized) {
    if (seen.has(path)) throw new Error(`duplicate-path:${path}`)
    seen.add(path)
  }

  const sorted = [...normalized].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const digests = await Promise.all(sorted.map(async path => sha256(await readBytes(path))))
  // Object.fromEntries defines own properties, so a path such as "__proto__" is kept.
  const files: Record<string, SourceFileDigest> = Object.fromEntries(
    sorted.map((path, index) => [path, digests[index]]),
  )

  const manifest = sorted.map((path, index) => `${path}\t${digests[index]}\n`).join('')
  return { files, digest: sha256(manifest) }
}
