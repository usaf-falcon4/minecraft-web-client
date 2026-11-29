// Faster versions of hot spots that live inside dependencies.
//
// The packages stay untouched: each patch swaps one method at startup and keeps the same results.
// performancePatches.test.ts compares the patched and original behaviour. Remove a patch once the
// package ships the same fix.
//
// The CameraCollisionBlockCache ingestColumn shortcut was removed when minecraft-renderer 0.1.149
// replaced Chunk.fromJson with parseColumn/fillSectionStates (same win, in-package).
import { VersionedStore } from 'mc-assets/dist/versionedStore'

const versionNumbers = new Map<string, number>()
const sortedVersions = new WeakMap<object, { signature: string, versions: string[] }>()

/**
 * Asset lookups by game version sorted the whole version list, and re-parsed every version name, on each
 * call. Building the inventory icons makes thousands of lookups. The list only changes when a version is
 * added, so remember it until then.
 */
const cacheVersionedStoreLookups = () => {
  const prototype = VersionedStore.prototype as unknown as {
    semverToNumber: (version: string) => number
    data: Record<string, unknown>
  }

  const { semverToNumber } = prototype
  prototype.semverToNumber = function (version) {
    let number = versionNumbers.get(version)
    if (number === undefined) {
      number = semverToNumber.call(this, version)
      versionNumbers.set(version, number)
    }
    return number
  }

  const sortVersions = Object.getOwnPropertyDescriptor(prototype, 'versionsSorted')?.get
  if (!sortVersions) return
  Object.defineProperty(prototype, 'versionsSorted', {
    configurable: true,
    get (this: typeof prototype) {
      const signature = Object.keys(this.data).join('\n')
      const cached = sortedVersions.get(this)
      if (cached?.signature === signature) return cached.versions
      const versions: string[] = sortVersions.call(this)
      sortedVersions.set(this, { signature, versions })
      return versions
    }
  })
}

let installed = false
export const installPerformancePatches = () => {
  if (installed) return
  installed = true
  cacheVersionedStoreLookups()
}
