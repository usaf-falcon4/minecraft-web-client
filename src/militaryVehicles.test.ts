import { describe, expect, it } from 'vitest'
import { abramsDisplayBlueprint } from './militaryVehicles'

describe('militaryVehicles', () => {
  it('tank display uses unique bounded blocks with contrasting tracks', () => {
    const blocks = abramsDisplayBlueprint()
    expect(blocks.length).toBeGreaterThan(50)
    expect(blocks.length).toBeLessThan(200)
    expect(new Set(blocks.map(({ x, y, z }) => `${x},${y},${z}`)).size).toBe(blocks.length)
    expect(blocks.every(({ x, y, z }) => x >= 0 && x <= 9 && y >= 0 && y <= 3 && z >= 0 && z <= 4)).toBe(true)
    expect(blocks.some(({ block }) => block === 'black_concrete')).toBe(true)
    expect(blocks.some(({ block }) => block === 'green_terracotta')).toBe(true)
  })
})
