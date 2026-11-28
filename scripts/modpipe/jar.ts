import fs from 'fs'
import path from 'path'
import JSZip from 'jszip'
import { safeJoin } from './paths'

export interface ContainerEntry {
  path: string
  read: () => Promise<Buffer>
}

/**
 * Opens a ledger container read-only. Supports top-level JARs (`mods/x.jar`), nested JARs (`mods/x.jar!/META-INF/jarjar/y.jar`)
 * and loose files (container `loose-files`, where entry paths are relative to the source root).
 */
export const openContainer = async (sourceRoot: string, container: string) => {
  if (container === 'loose-files') {
    return {
      sha256Source: undefined as Buffer | undefined,
      list: (): ContainerEntry[] => [],
      get (entryPath: string): ContainerEntry | undefined {
        const file = safeJoin(sourceRoot, entryPath)
        return fs.existsSync(file) ? { path: entryPath, read: async () => fs.readFileSync(file) } : undefined
      },
    }
  }

  const [outer, ...nested] = container.split('!/')
  let bytes = fs.readFileSync(safeJoin(sourceRoot, outer))
  let zip = await JSZip.loadAsync(bytes)
  for (const inner of nested) {
    const entry = zip.file(inner)
    if (!entry) throw new Error(`nested container not found: ${inner} in ${container}`)
    bytes = await entry.async('nodebuffer')
    zip = await JSZip.loadAsync(bytes)
  }

  const toEntry = (file: JSZip.JSZipObject): ContainerEntry => ({ path: file.name, read: async () => file.async('nodebuffer') })
  return {
    sha256Source: bytes,
    list: () => Object.values(zip.files).filter(f => !f.dir).map(toEntry),
    get (entryPath: string) {
      const file = zip.file(entryPath)
      return file ? toEntry(file) : undefined
    },
  }
}

export const containerSlug = (container: string) => container.replaceAll('!/', '__').split(/[/\\]/).map(part => part.replaceAll(/[^\w.-]/g, '_')).join(path.sep)
