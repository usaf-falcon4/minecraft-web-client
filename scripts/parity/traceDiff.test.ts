import { describe, expect, it } from 'vitest'
import { diffEvents, diffGrid, diffPose, diffSeries, parseMotionJsonl, parseSoundJsonl } from './traceDiff'

describe('diffSeries held-out scoring', () => {
  it('passes when held-out half stays within frozen tolerance', () => {
    const ref = Array.from({ length: 10 }, (_, i) => ({ tick: i, values: { x: i } }))
    const cand = Array.from({ length: 10 }, (_, i) => ({ tick: i, values: { x: i + 0.1 } }))
    const result = diffSeries(ref, cand, { maxAbsError: 0.2, heldOutFraction: 0.5 })
    expect(result.passed).toBe(true)
    expect(result.channels[0]!.heldOutSamples).toBe(5)
    expect(result.channels[0]!.heldOutMaxAbsError).toBeCloseTo(0.1)
  })

  it('fails when held-out error exceeds frozen tolerance even if fit looks fine', () => {
    const ref = Array.from({ length: 10 }, (_, i) => ({ tick: i, values: { x: 0 } }))
    const cand = Array.from({ length: 10 }, (_, i) => ({ tick: i, values: { x: i < 5 ? 0 : 5 } }))
    const result = diffSeries(ref, cand, { maxAbsError: 1, heldOutFraction: 0.5 })
    expect(result.passed).toBe(false)
    expect(result.channels[0]!.heldOutMaxAbsError).toBe(5)
  })
})

describe('diffPose / events / grid', () => {
  it('diffs bone arrays as pose channels', () => {
    const ref = [{ tick: 0, bones: { head: [0, 0, 0] } }, { tick: 1, bones: { head: [1, 0, 0] } }]
    const cand = [{ tick: 0, bones: { head: [0, 0, 0] } }, { tick: 1, bones: { head: [1.05, 0, 0] } }]
    const result = diffPose(ref, cand, { maxAbsError: 0.1, heldOutFraction: 0.5 })
    expect(result.kind).toBe('pose')
    expect(result.passed).toBe(true)
  })

  it('requires matching event ids on the held-out half', () => {
    const ref = [{ tick: 1, id: 'a' }, { tick: 2, id: 'b' }, { tick: 3, id: 'c' }, { tick: 4, id: 'd' }]
    const ok = diffEvents(ref, ref, { maxAbsError: 0, heldOutFraction: 0.5 })
    expect(ok.passed).toBe(true)
    const bad = diffEvents(ref, [{ tick: 1, id: 'a' }, { tick: 2, id: 'b' }, { tick: 3, id: 'x' }, { tick: 4, id: 'd' }], { maxAbsError: 0, heldOutFraction: 0.5 })
    expect(bad.passed).toBe(false)
  })

  it('diffs grids on a held-out key half', () => {
    const ref = { a: 1, b: 2, c: 3, d: 4 }
    const cand = { a: 1, b: 2, c: 3, d: 9 }
    const result = diffGrid(ref, cand, { maxAbsError: 0, heldOutFraction: 0.5 })
    expect(result.passed).toBe(false)
  })
})

describe('jsonl parsers', () => {
  it('parses motion and sound captures', () => {
    const motion = parseMotionJsonl('{"schema":"motion-v1"}\n{"tick":1,"x":1,"y":2,"z":3,"vx":0,"vy":0,"vz":0,"yaw":0,"pitch":0}\n')
    expect(motion[0]!.values.x).toBe(1)
    const sounds = parseSoundJsonl('{"schema":"sound-v1"}\n{"tick":3,"id":"minecraft:block.stone.place","x":0,"y":0,"z":0,"volume":1,"pitch":1}\n')
    expect(sounds[0]!.id).toContain('stone')
  })
})
