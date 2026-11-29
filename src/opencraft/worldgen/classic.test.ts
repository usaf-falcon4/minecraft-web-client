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

  it('builds OpenCraft worlds made since the upgrade from the same number as when they were made', () => {
    // Typed seeds, small or large, were hashed as text.
    for (const seed of [0n, 123n, -42n, 99_162_322n, 8_091_867_987_493_326_313n]) {
      expect(legacySeed(seed)).toBeUndefined()
      expect(toSeedNumber(seed)).toBe(toSeedNumber(String(seed)))
    }
  })

  it('gives Classic a 32-bit seed as typed, and the high word of a longer one', () => {
    for (const seed of [0, 42, -42]) expect(classicSeed(BigInt(seed))).toBe(seed)
    // A saved Java world stored as [high, low] was built from `high`.
    expect(classicSeed((-77n << 32n) | 12_345n)).toBe(-77)
  })
})

describe('which saved worlds stay Classic', () => {
  it('keeps older worlds, and anything the library would leave empty', () => {
    expect(keepsClassicTerrain('default', old(7), 'noise')).toBe(true)
    expect(keepsClassicTerrain('largeBiomes', old(7), 'noise')).toBe(true)
    expect(keepsClassicTerrain('default', 7n, 'empty')).toBe(true)
  })

  it('leaves vanilla-like, empty, flat and other known worlds alone', () => {
    // A typed seed of 0 is an ordinary seed.
    expect(keepsClassicTerrain('default', 0n, 'noise')).toBe(false)
    expect(keepsClassicTerrain('default', 8_091_867_987_493_326_313n, 'noise')).toBe(false)
    expect(keepsClassicTerrain('noise', old(7), 'noise')).toBe(false)
    expect(keepsClassicTerrain('empty', old(7), 'empty')).toBe(false)
    expect(keepsClassicTerrain('flat', old(7), 'superflat')).toBe(false)
    expect(keepsClassicTerrain('opencraft', old(7), 'opencraft')).toBe(false)
    expect(keepsClassicTerrain(undefined, old(7), 'empty')).toBe(false)
  })
})
