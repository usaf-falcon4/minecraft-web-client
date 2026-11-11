import { describe, expect, it } from 'vitest'
import ChunkLoader from 'prismarine-chunk'
import MinecraftData from 'minecraft-data'
import { Vec3 } from 'vec3'
import { VersionedStore } from 'mc-assets/dist/versionedStore'
import { CameraCollisionBlockCache } from 'minecraft-renderer/src/three/cameraCollisionBlockCache'
import { fastIngestColumn, installPerformancePatches, originalIngestColumn } from './performancePatches'

const sectionsOf = (cache: CameraCollisionBlockCache) => {
  const { sections } = cache as unknown as { sections: Map<string, Uint32Array> }
  return [...sections.entries()].map(([key, bits]) => [key, [...bits]] as const).sort(([a], [b]) => a.localeCompare(b))
}

// Small repeatable random numbers, so a failure can be reproduced.
const randomNumbers = (seed: number) => () => {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
  return seed / 2_147_483_648
}

const makeColumn = (version: string, minY: number, worldHeight: number) => {
  const Chunk = ChunkLoader(version) as any
  const mcData = MinecraftData(version)
  const chunk = new Chunk({ minY, worldHeight })
  const random = randomNumbers(42)
  const blocks = ['stone', 'dirt', 'water', 'oak_leaves', 'glass', 'torch', 'oak_stairs', 'air']
    .map(name => mcData.blocksByName[name])
    .filter(Boolean)
  const top = minY + worldHeight
  for (let y = minY; y < top; y++) {
    // Leave whole sections empty so the cache has sections to skip.
    if (Math.floor(y / 16) % 3 === 0) continue
    for (let z = 0; z < 16; z++) {
      for (let x = 0; x < 16; x++) {
        if (random() < 0.4) continue
        const block = blocks[Math.floor(random() * blocks.length)]
        chunk.setBlockStateId(new Vec3(x, y, z), block.defaultState ?? block.id << 4)
      }
    }
  }
  return chunk.toJson()
}

describe('fastIngestColumn', () => {
  const cases = [
    { version: '1.21.4', minY: -64, worldHeight: 384, bounds: [-64, 320] },
    { version: '1.16.5', minY: 0, worldHeight: 256, bounds: [0, 256] },
  ] as const

  for (const { version, minY, worldHeight, bounds } of cases) {
    it(`matches the package for ${version}`, () => {
      const column = makeColumn(version, minY, worldHeight)
      for (const [chunkX, chunkZ] of [[0, 0], [-32, 48], [160, -16]]) {
        const expected = new CameraCollisionBlockCache(version)
        const actual = new CameraCollisionBlockCache(version)
        expected.setWorldBounds(bounds[0], bounds[1])
        actual.setWorldBounds(bounds[0], bounds[1])
        originalIngestColumn.call(expected, chunkX, chunkZ, column)
        fastIngestColumn.call(actual as any, chunkX, chunkZ, column)
        expect(sectionsOf(expected).length).toBeGreaterThan(0)
        expect(sectionsOf(actual)).toEqual(sectionsOf(expected))
      }
    })
  }

  it('adds to sections that already hold blocks', () => {
    const column = makeColumn('1.21.4', -64, 384)
    const expected = new CameraCollisionBlockCache('1.21.4')
    const actual = new CameraCollisionBlockCache('1.21.4')
    for (const cache of [expected, actual]) {
      cache.setWorldBounds(-64, 320)
      cache.setBlockStateId(3, 20, 5, MinecraftData('1.21.4').blocksByName.stone.defaultState)
    }
    originalIngestColumn.call(expected, 0, 0, column)
    fastIngestColumn.call(actual as any, 0, 0, column)
    expect(sectionsOf(actual)).toEqual(sectionsOf(expected))
    expect(actual.isSolidBlock(3, 20, 5)).toBe(true)
  })

  it('falls back to the package when the column is off the chunk grid', () => {
    const column = makeColumn('1.21.4', -64, 384)
    const expected = new CameraCollisionBlockCache('1.21.4')
    const actual = new CameraCollisionBlockCache('1.21.4')
    expected.setWorldBounds(-64, 320)
    actual.setWorldBounds(-64, 320)
    originalIngestColumn.call(expected, 5, -3, column)
    fastIngestColumn.call(actual as any, 5, -3, column)
    expect(sectionsOf(actual)).toEqual(sectionsOf(expected))
  })
})

describe('versioned store cache', () => {
  // The store expects versions from newest to oldest.
  const stoneByVersion = [['1.21.4', 'newest'], ['1.16.5', 'middle'], ['1.8.8', 'oldest']]
  const fill = (store: VersionedStore) => {
    for (const [version, value] of stoneByVersion) store.push(version, 'stone', value)
  }

  it('gives the same answers as the package', () => {
    const versions = ['1.7.10', '1.8.8', '1.12.2', '1.16.5', '1.18', '1.21.4', '1.30']
    const plain = new VersionedStore()
    fill(plain)
    const before = versions.map(version => plain.get(version, 'stone'))
    const sortedBefore = [...plain.versionsSorted]

    installPerformancePatches()
    const patched = new VersionedStore()
    fill(patched)
    expect(versions.map(version => patched.get(version, 'stone'))).toEqual(before)
    expect(versions.map(version => plain.get(version, 'stone'))).toEqual(before)
    expect([...patched.versionsSorted]).toEqual(sortedBefore)
  })

  it('notices versions added or replaced after a lookup', () => {
    installPerformancePatches()
    const store = new VersionedStore()
    fill(store)
    expect(store.get('1.12.2', 'stone')).toBe('middle')
    store.push('1.13', 'stone', 'flattening')
    expect(store.versionsSorted).toContain('1.13')
    expect(store.get('1.12.2', 'stone')).toBe('flattening')

    store.loadData({ latest: { stone: 'only' } })
    expect(store.versionsSorted).toEqual(['latest'])
    expect(store.get('1.12.2', 'stone')).toBe('only')
  })
})
