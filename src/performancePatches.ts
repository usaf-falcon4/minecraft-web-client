// Faster versions of two hot spots that live inside dependencies.
//
// The packages stay untouched: each patch swaps one method at startup and keeps the same results.
// performancePatches.test.ts compares the patched and original behaviour. Remove a patch once the
// package ships the same fix.
import { VersionedStore } from 'mc-assets/dist/versionedStore'
import { CameraCollisionBlockCache } from 'minecraft-renderer/src/three/cameraCollisionBlockCache'
import { isStateIdSolidForCameraCollision } from 'minecraft-renderer/src/three/cameraCollisionSolidity'
import { Vec3 } from 'vec3'

const SECTION_SIZE = 16
const WORDS_PER_SECTION = 128

type CollisionCacheInternals = {
  sections: Map<string, Uint32Array>
  Chunk: { fromJson: (json: unknown) => { getBlockStateId: (pos: Vec3) => number } }
  solidityTable: Uint8Array
  worldMinY: number
  worldMaxY: number
}

export const originalIngestColumn: (chunkX: number, chunkZ: number, chunkJson: unknown) => void = CameraCollisionBlockCache.prototype.ingestColumn

/**
 * Records which blocks of a new chunk column stop the third-person camera.
 * Runs on the main thread for every chunk that loads. The package builds a text key for every solid block
 * (about 50,000 per column); a column only ever touches one section per 16 blocks of height, so this looks
 * each section up once.
 */
export function fastIngestColumn (this: CollisionCacheInternals, chunkX: number, chunkZ: number, chunkJson: unknown) {
  // The shortcut needs the column on the 16-block grid, which is how the renderer always calls it.
  if (chunkX % SECTION_SIZE !== 0 || chunkZ % SECTION_SIZE !== 0 || this.worldMinY % SECTION_SIZE !== 0) {
    originalIngestColumn.call(this, chunkX, chunkZ, chunkJson)
    return
  }

  const chunk = this.Chunk.fromJson(chunkJson)
  const { sections, solidityTable, worldMaxY } = this
  const pos = new Vec3(0, 0, 0)
  for (let sectionY = this.worldMinY; sectionY < worldMaxY; sectionY += SECTION_SIZE) {
    const key = `${chunkX},${sectionY},${chunkZ}`
    let bits = sections.get(key)
    const sectionTop = Math.min(sectionY + SECTION_SIZE, worldMaxY)
    for (let y = sectionY; y < sectionTop; y++) {
      pos.y = y
      const layerStart = (y - sectionY) * 256
      for (let z = 0; z < SECTION_SIZE; z++) {
        pos.z = z
        for (let x = 0; x < SECTION_SIZE; x++) {
          pos.x = x
          const stateId = chunk.getBlockStateId(pos) || 0
          if (!isStateIdSolidForCameraCollision(stateId, solidityTable)) continue
          if (!bits) {
            bits = new Uint32Array(WORDS_PER_SECTION)
            sections.set(key, bits)
          }
          const index = x + z * SECTION_SIZE + layerStart
          bits[index >>> 5] |= 1 << (index & 31)
        }
      }
    }
  }
}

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
  CameraCollisionBlockCache.prototype.ingestColumn = fastIngestColumn as typeof CameraCollisionBlockCache.prototype.ingestColumn
  cacheVersionedStoreLookups()
}
