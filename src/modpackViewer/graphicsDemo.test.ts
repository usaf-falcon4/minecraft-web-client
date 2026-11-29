import { describe, expect, it } from 'vitest'
import { advanceFrameClock, demoSplitAt } from './graphicsDemo'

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

describe('playback frame targets', () => {
  it.each([30, 60] as const)('preserves timing remainder for a %i FPS target', target => {
    let last = -1000 / target
    let count = 0
    for (let now = 0; now < 1000; now += 16) {
      const frame = advanceFrameClock(now, last, target)
      if (frame !== null) { last = frame; count++ }
    }
    expect(count).toBeGreaterThanOrEqual(target - 1)
    expect(count).toBeLessThanOrEqual(target + 1)
  })

  it('does not impose an extra cap in browser-sync mode', () => {
    expect(advanceFrameClock(16, 0, false)).toBe(16)
  })
})
