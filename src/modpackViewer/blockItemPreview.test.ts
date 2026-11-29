import { describe, expect, it } from 'vitest'
import { atlasModelParts, tintSpritePixels } from './blockItemPreview'

describe('real block model atlas mapping', () => {
  it('preserves authored stair elements and variant rotation while remapping face UVs', () => {
    const element = { from: [0, 0, 0], to: [16, 8, 16], faces: { north: { texture: 'block/oak_planks', uv: [0, 8, 16, 16], rotation: 90 } } }
    const parts = atlasModelParts([[{ x: 90, y: 180, elements: [element] }]] as any, new Map([['block/oak_planks', { u: 0.25, v: 0.5, su: 0.25, sv: 0.25 }]]))
    expect(parts[0]![0]).toMatchObject({ x: 90, y: 180, elements: [{ from: [0, 0, 0], to: [16, 8, 16], faces: { north: { rotation: 90, texture: { u: 0.25, v: 0.625, su: 0.25, sv: 0.125 } } } }] })
    expect(element.faces.north.texture).toBe('block/oak_planks')
  })
  it('rejects missing textures rather than inserting placeholder coverage', () => {
    expect(() => atlasModelParts([[{ elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces: { up: { texture: 'missing' } } }] }]] as any, new Map())).toThrow(/texture/i)
  })
  it('applies authored item tint without changing texture coverage', () => {
    const pixels = new Uint8ClampedArray([255, 255, 255, 128, 80, 90, 100, 0])
    tintSpritePixels(pixels, 0xff_00_00)
    expect([...pixels]).toEqual([255, 0, 0, 128, 80, 0, 0, 0])
  })
})
