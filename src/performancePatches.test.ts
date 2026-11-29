import { describe, expect, it } from 'vitest'
import { VersionedStore } from 'mc-assets/dist/versionedStore'
import { installPerformancePatches } from './performancePatches'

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
