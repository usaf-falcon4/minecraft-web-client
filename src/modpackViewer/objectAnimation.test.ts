import { describe, expect, it } from 'vitest'
import { animationTimeAt } from './objectAnimation'

describe('object preview animation time', () => {
  it('evaluates speed and loop from an absolute recording clock', () => {
    expect(animationTimeAt(1.5, 2, 4, true)).toBe(3)
    expect(animationTimeAt(2.5, 2, 4, true)).toBe(1)
    expect(animationTimeAt(2.5, 2, 4, false)).toBe(4)
  })
  it('keeps the loop endpoint and static clips bounded', () => {
    expect(animationTimeAt(4, 1, 4, true)).toBe(0)
    expect(animationTimeAt(3, 1, 0, true)).toBe(0)
  })
  it('rejects malformed times rather than propagating invalid poses', () => {
    for (const values of [[NaN, 1, 4], [0, Infinity, 4], [-1, 1, 4], [1, -1, 4], [1, 1, -1]]) {
      expect(() => animationTimeAt(values[0]!, values[1]!, values[2]!, true)).toThrow()
    }
  })
})
