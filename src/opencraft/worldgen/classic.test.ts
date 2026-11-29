import { describe, expect, it } from 'vitest'
import { classicSeed, keepsClassicTerrain } from './classic'
import { legacySeed, toSeedNumber } from './noise'

const old = (seed: number) => BigInt(seed) << 32n

describe('seeds from the server library', () => {
  it('reads an older saved seed as the number it was, negative ones too', () => {
    for (const seed of [1, 123_456_789, 2_147_483_647, -5]) {
      expect(legacySeed(old(seed))).toBe(seed)
      expect(toSeedNumber(old(seed))).toBe(seed)
      expect(classicSeed(old(seed))).toBe(seed)
    }
  })

  it('reads a small 64-bit seed like the same number', () => {
    for (const seed of [0, 42, -42]) {
      expect(toSeedNumber(BigInt(seed))).toBe(toSeedNumber(seed))
      expect(classicSeed(BigInt(seed))).toBe(seed)
    }
  })

  it('leaves large new seeds as they were handled', () => {
    const large = 8_091_867_987_493_326_313n
    expect(legacySeed(large)).toBeUndefined()
    expect(toSeedNumber(large)).toBe(toSeedNumber(String(large)))
  })
})

describe('which saved worlds stay Classic', () => {
  it('keeps older worlds, and anything the library would leave empty', () => {
    expect(keepsClassicTerrain('default', old(7), 'noise')).toBe(true)
    expect(keepsClassicTerrain('largeBiomes', old(7), 'noise')).toBe(true)
    expect(keepsClassicTerrain('default', 7n, 'empty')).toBe(true)
  })

  it('leaves vanilla-like, empty, flat and other known worlds alone', () => {
    expect(keepsClassicTerrain('default', 8_091_867_987_493_326_313n, 'noise')).toBe(false)
    expect(keepsClassicTerrain('noise', old(7), 'noise')).toBe(false)
    expect(keepsClassicTerrain('empty', old(7), 'empty')).toBe(false)
    expect(keepsClassicTerrain('flat', old(7), 'superflat')).toBe(false)
    expect(keepsClassicTerrain('opencraft', old(7), 'opencraft')).toBe(false)
    expect(keepsClassicTerrain(undefined, old(7), 'empty')).toBe(false)
  })
})
