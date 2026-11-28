import { PACK_LAYOUT, PACK_MINECRAFT, canonicalId, canonicalNamespace, classifyResourcePath, resourceLocation } from './ids'
import { readPngHeader } from './png'
import type { BuildInfo, Job, ManifestAsset, PackageManifest } from './schema'
import { SCHEMA_VERSION } from './schema'
import { parseLooseJson, sha256, stableStringify } from './util'

export interface BuiltPackage {
  manifest: PackageManifest
  buildInfo: BuildInfo
  /** Package-relative path -> bytes, including manifest.json. build.json is derived from these. */
  files: Map<string, Buffer>
}

const mcmetaFrameInfo = (mcmeta: Buffer, png: Buffer | undefined) => {
  const parsed = parseLooseJson(mcmeta.toString('utf8')) as { animation?: { frametime?: number, frames?: unknown[] } } | undefined
  const header = png ? readPngHeader(png) : undefined
  if (!parsed?.animation || !header) return undefined
  const strips = header.width > 0 && header.height % header.width === 0 ? header.height / header.width : 1
  const frameCount = parsed.animation.frames?.length ?? strips
  return { frameCount: Math.max(1, frameCount), ...(parsed.animation.frametime ? { frametime: parsed.animation.frametime } : {}) }
}

/**
 * Builds a package fully in memory. Output depends only on the job and extracted bytes (no clocks, no randomness),
 * so two runs must yield the same build digest; the determinism check relies on that.
 */
export const buildPackageInMemory = (job: Job, extracted: Map<string, Buffer>, attribution?: string): BuiltPackage => {
  const assets: ManifestAsset[] = []
  const files = new Map<string, Buffer>()
  const namespaces = new Map<string, string>()

  for (const sourcePath of [...extracted.keys()].sort()) {
    const info = classifyResourcePath(sourcePath)
    if (!info) continue
    const bytes = extracted.get(sourcePath)!
    const packagePath = sourcePath
    files.set(packagePath, bytes)
    namespaces.set(info.namespace, canonicalNamespace(info.namespace))
    const image = info.role === 'texture' ? readPngHeader(bytes) : undefined
    const animation = info.role === 'texture-animation' ? mcmetaFrameInfo(bytes, extracted.get(sourcePath.replace(/\.mcmeta$/i, ''))) : undefined
    assets.push({
      id: canonicalId(job.pack, info),
      role: info.role,
      path: packagePath,
      aliases: { sourcePath, resourceLocation: resourceLocation(info) },
      sourceSha256: job.selection.entries.find(e => e.path === sourcePath)?.sha256 ?? sha256(bytes),
      compiledSha256: sha256(bytes),
      bytes: bytes.length,
      ...(image ? { image } : {}),
      ...(animation ? { animation } : {}),
      rights: { status: job.rightsDefault, ...(attribution ? { attribution } : {}) },
    })
  }

  const manifest: PackageManifest = {
    schemaVersion: SCHEMA_VERSION,
    id: job.package.id,
    version: job.package.version,
    profile: job.pack,
    minecraftVersion: PACK_MINECRAFT[job.pack],
    layout: PACK_LAYOUT[job.pack],
    lifecycleClass: assets.every(a => ['recipe', 'loot', 'tag'].includes(a.role)) ? 'data-static' : 'visual-static',
    source: { pack: job.pack, container: job.selection.container, containerSha256: job.selection.containerSha256, jobId: job.id },
    namespaces: [...namespaces].sort(([a], [b]) => a.localeCompare(b)).map(([source, canonical]) => ({ source, canonical })),
    dependencies: [],
    assets,
  }
  files.set('manifest.json', Buffer.from(stableStringify(manifest), 'utf8'))

  const fileList = [...files.keys()].sort().map(p => ({ path: p, sha256: sha256(files.get(p)!), bytes: files.get(p)!.length }))
  const buildDigest = sha256(fileList.map(f => `${f.path}\0${f.sha256}\n`).join(''))
  const buildInfo: BuildInfo = { schemaVersion: SCHEMA_VERSION, packageId: job.package.id, version: job.package.version, jobId: job.id, buildDigest, files: fileList }
  return { manifest, buildInfo, files }
}
