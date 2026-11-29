import { describe, expect, it } from 'vitest'
import { demoSplitAt } from './graphicsDemo'

describe('10-second graphics comparison', () => {
  it('shows normal and traced endpoints before returning to a split comparison', () => {
    expect(demoSplitAt(0)).toBe(1)
    expect(demoSplitAt(1)).toBe(1)
    expect(demoSplitAt(3)).toBeCloseTo(0.5)
    expect(demoSplitAt(5)).toBe(0)
    expect(demoSplitAt(6)).toBe(0)
    expect(demoSplitAt(7.5)).toBeCloseTo(0.5)
    expect(demoSplitAt(10)).toBe(0.5)
    expect(demoSplitAt(12)).toBe(0.5)
  })
})
