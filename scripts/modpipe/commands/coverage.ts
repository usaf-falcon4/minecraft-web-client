import { classifyResourcePath } from '../ids'
import { archiveResourcesFile, streamJsonl } from '../ledger'
import type { ArchiveResourceRow } from '../ledger'
import type { PackKey } from '../schema'

export interface CoverageBucket {
  /** `assets/*\/<folder> (.ext)`, `data/*\/<folder> (.ext)` or `<top-level>/ (.ext)`. */
  bucket: string
  count: number
  example: string
}

export interface CoverageReport {
  pack: PackKey
  container?: string
  totalFiles: number
  /** Files that classify into a role and can be extracted by a job. */
  classified: number
  byRole: Record<string, number>
  /** Metadata and native code that is not a game asset by rule (META-INF, licences, mcmod.info, ...). */
  ignorable: number
  /** Everything else: content the pipeline cannot select or validate yet. This is the number to drive down. */
  unclassified: number
  unclassifiedBuckets: CoverageBucket[]
}

/** Files that are packaging metadata or native code, not content. Kept deliberately short so real gaps stay visible. */
const IGNORABLE = [
  /^meta-inf\//i,
  /^(mcmod\.info|pack\.mcmeta|pack\.png|icon\.png|logo\.png|version\.properties|vers\.prop|cofh_at\.cfg)$/i,
  /^licen[cs]e/i,
  /^\.cache\//i,
  /^kotlin\//i,
  /\.(so|dll|dylib|jnilib|sha1|kotlin_module|kotlin_metadata)$/i,
]

export const isIgnorable = (resourcePath: string) => IGNORABLE.some(pattern => pattern.test(resourcePath))

/** Groups an unclassified path by its role-like folder and extension so a handful of buckets explain thousands of files. */
export const coverageBucket = (resourcePath: string) => {
  const ext = /\.([^./]+)$/.exec(resourcePath.toLowerCase())?.[1] ?? 'noext'
  const scoped = /^(assets|data)\/[^/]+\/([^/]+)\/.+/.exec(resourcePath)
  if (scoped) return `${scoped[1]}/*/${scoped[2]} (.${ext})`
  const loose = /^mods\/[^/]+\/(assets|data)\/[^/]+\/([^/]+)\/.+/.exec(resourcePath)
  if (loose) return `mods/*/${loose[1]}/*/${loose[2]} (.${ext})`
  const embedded = /^(resourcepacks|datapacks|packs)\/[^/]+\/(assets|data)\/[^/]+\/([^/]+)\//.exec(resourcePath)
  if (embedded) return `${embedded[1]}/*/${embedded[2]}/*/${embedded[3]} (.${ext})`
  return `${resourcePath.split('/')[0]}/ (.${ext})`
}

/** Streams the archive ledger once and tallies classified, ignorable and unclassified files. Read-only. */
export const coverageReport = async (pack: PackKey, opts: { container?: string, top?: number } = {}): Promise<CoverageReport> => {
  const byRole: Record<string, number> = {}
  const buckets = new Map<string, CoverageBucket>()
  let totalFiles = 0
  let classified = 0
  let ignorable = 0
  let unclassified = 0
  for await (const row of streamJsonl<ArchiveResourceRow>(archiveResourcesFile(), r => r.pack === pack && (!opts.container || r.container === opts.container))) {
    totalFiles++
    const info = classifyResourcePath(row.path)
    if (info) {
      classified++
      byRole[info.role] = (byRole[info.role] ?? 0) + 1
    } else if (isIgnorable(row.path)) {
      ignorable++
    } else {
      unclassified++
      const bucket = coverageBucket(row.path)
      const entry = buckets.get(bucket) ?? { bucket, count: 0, example: row.path }
      entry.count++
      buckets.set(bucket, entry)
    }
  }
  const sorted = [...buckets.values()].sort((a, b) => b.count - a.count || a.bucket.localeCompare(b.bucket))
  return { pack, container: opts.container, totalFiles, classified, byRole, ignorable, unclassified, unclassifiedBuckets: opts.top ? sorted.slice(0, opts.top) : sorted }
}
