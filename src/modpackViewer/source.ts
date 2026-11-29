import type { BuildInfo, PackageManifest, Report } from '../../scripts/modpipe/schema'

export interface ViewerPackage {
  dir: string
  manifest: PackageManifest
  build?: BuildInfo
  job?: { status: string, verdict?: string }
  report?: Report
}

export interface CaptureRecord {
  file: string
  sha256: string
  buildDigest?: string
}

export interface ViewerSource {
  kind: 'dev-server' | 'file-system'
  packages: ViewerPackage[]
  file (packageDir: string, filePath: string): Promise<Blob | undefined>
  /** Vanilla references resolve only through the dev server; the file-system fallback reports them as unresolved. */
  vanillaModel (name: string): Promise<unknown>
  vanillaTexture (name: string): Promise<Blob | undefined>
  capture?: (request: { jobId: string, objectId: string, packageRef: string, view: string, pngBase64: string, settings: Record<string, unknown> }) => Promise<CaptureRecord>
}

const fetchOk = async (url: string) => {
  const res = await fetch(url, { cache: 'no-store' })
  return res.ok ? res : undefined
}

const encodePath = (filePath: string) => filePath.split('/').map(encodeURIComponent).join('/')

export const connectDevServer = async (): Promise<ViewerSource | undefined> => {
  const res = await fetchOk('/__modpack/index.json').catch(() => undefined)
  if (!res?.headers.get('Content-Type')?.includes('json')) return undefined
  const { packages } = await res.json() as { packages: ViewerPackage[] }
  return {
    kind: 'dev-server',
    packages,
    async file (packageDir, filePath) {
      return (await fetchOk(`/__modpack/packages/${encodeURIComponent(packageDir)}/${encodePath(filePath)}`))?.blob()
    },
    async vanillaModel (name) {
      return (await fetchOk(`/__modpack/vanilla/model/${encodePath(name)}.json`))?.json()
    },
    async vanillaTexture (name) {
      return (await fetchOk(`/__modpack/vanilla/texture/${encodePath(name)}.png`))?.blob()
    },
    async capture (request) {
      const res = await fetch('/__modpack/capture', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request) })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? `capture failed (${res.status})`)
      return body
    },
  }
}

type DirHandle = FileSystemDirectoryHandle & { values (): AsyncIterable<FileSystemHandle> }

const getFile = async (root: FileSystemDirectoryHandle, filePath: string) => {
  const parts = filePath.split('/')
  let dir = root
  try {
    for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part)
    return await (await dir.getFileHandle(parts.at(-1)!)).getFile()
  } catch {
    return undefined
  }
}

const readJsonFile = async <T>(root: FileSystemDirectoryHandle, filePath: string) => {
  const file = await getFile(root, filePath)
  return file ? JSON.parse(await file.text()) as T : undefined
}

/** Fallback when no dev server is running: the user picks either one package folder or `.modpack-work/packages`. */
export const openFileSystemSource = async (): Promise<ViewerSource> => {
  const picker = (window as unknown as { showDirectoryPicker?: () => Promise<DirHandle> }).showDirectoryPicker
  if (!picker) throw new Error('This browser has no File System Access API; run `pnpm start` and use the dev server instead.')
  const root = await picker()
  const handles = new Map<string, FileSystemDirectoryHandle>()
  const packages: ViewerPackage[] = []
  const addPackage = async (dir: string, handle: FileSystemDirectoryHandle) => {
    const manifest = await readJsonFile<PackageManifest>(handle, 'manifest.json')
    if (!manifest) return
    handles.set(dir, handle)
    packages.push({ dir, manifest, build: await readJsonFile<BuildInfo>(handle, 'build.json') })
  }
  await addPackage(root.name, root)
  if (packages.length === 0) {
    for await (const entry of root.values()) {
      if (entry.kind === 'directory') await addPackage(entry.name, entry as FileSystemDirectoryHandle)
    }
  }
  if (packages.length === 0) throw new Error(`${root.name} has no manifest.json and no package folders`)
  packages.sort((a, b) => a.dir.localeCompare(b.dir))
  return {
    kind: 'file-system',
    packages,
    async file (packageDir, filePath) {
      const handle = handles.get(packageDir)
      return handle ? getFile(handle, filePath) : undefined
    },
    async vanillaModel () {
      return undefined
    },
    async vanillaTexture () {
      return undefined
    },
  }
}
