import { classifyResourcePath, rolesForKinds } from './ids'
import type { ArchiveResourceRow } from './ledger'
import type { ExtractKind, SelectionEntry } from './schema'

/** `*` matches within one path segment, `**` across segments; patterns without wildcards are prefixes. */
export const globToRegExp = (pattern: string) => {
  if (!pattern.includes('*')) return new RegExp(`^${escapeRegExp(pattern)}`)
  const source = pattern.split('**').map(part => part.split('*').map(escapeRegExp).join('[^/]*')).join('.*')
  return new RegExp(`^${source}$`)
}

const escapeRegExp = (text: string) => text.replaceAll(/[$()+.?[\\\]^{|}]/g, '\\$&')

/** Deterministic selection from ledger rows: filter by kinds and include patterns, sort by path, then apply the limit. */
export const selectLedgerRows = (rows: ArchiveResourceRow[], kinds: ExtractKind[], include: string[], limit?: number) => {
  const roles = rolesForKinds(kinds)
  const patterns = include.map(globToRegExp)
  const matched = rows
    .filter(row => {
      const info = classifyResourcePath(row.path)
      if (!info || !roles.has(info.role)) return false
      return patterns.length === 0 || patterns.some(p => p.test(row.path))
    })
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  const entries: SelectionEntry[] = (limit ? matched.slice(0, limit) : matched).map(row => ({ path: row.path, sha256: row.sha256, bytes: row.bytes, kind: row.kind }))
  return { entries, totalMatched: matched.length }
}
