import { describe, expect, it } from 'vitest'
import { intersectDemoBox } from './graphicsDemoScene'

describe('analytic demo box intersections', () => {
  const min = [-1, -1, -1] as const
  const max = [1, 1, 1] as const

  it('finds the first surface in front of the camera', () => {
    expect(intersectDemoBox([0, 0, 4], [0, 0, -1], min, max)).toBe(3)
  })

  it('uses the exit surface when a reflected ray starts inside', () => {
    expect(intersectDemoBox([0, 0, 0], [1, 0, 0], min, max)).toBe(1)
  })

  it('rejects a parallel ray outside a slab and geometry behind the ray', () => {
    expect(intersectDemoBox([2, 0, 4], [0, 0, -1], min, max)).toBeNull()
    expect(intersectDemoBox([0, 0, 4], [0, 0, 1], min, max)).toBeNull()
  })
})
