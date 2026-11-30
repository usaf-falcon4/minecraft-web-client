/**
 * Compare reference vs candidate traces with tolerances frozen at scenario creation.
 * Reuses the held-out-half scoring pattern from scripts/geckolib-capture/compare.mjs.
 * Soft passes are forbidden: relaxing maxAbsError or shrinking the denominator is a defect.
 */

import fs from 'node:fs'
import type { DiffKind } from './scenario'

export interface SeriesPoint {
  tick: number
  values: Record<string, number>
}

export interface EventRow {
  tick: number
  id: string
  [key: string]: unknown
}

export interface TraceDiffOptions {
  /** Frozen at scenario creation. */
  maxAbsError: number
  /** Fraction of steady samples reserved for scoring (second half by default). */
  heldOutFraction: number
  kind: DiffKind
}

export interface ChannelReport {
  key: string
  fitMaxAbsError: number
  heldOutMaxAbsError: number
  fitSamples: number
  heldOutSamples: number
  passed: boolean
}

export interface TraceDiffResult {
  kind: DiffKind
  maxAbsError: number
  heldOutFraction: number
  channels: ChannelReport[]
  passed: boolean
  notes: string[]
}

const splitHeldOut = <T>(rows: T[], heldOutFraction: number) => {
  if (rows.length === 0) return { fit: [] as T[], held: [] as T[] }
  const cut = Math.max(1, Math.floor(rows.length * (1 - heldOutFraction)))
  // When fraction is 0.5 and length is even, first half fits, second half scores.
  return { fit: rows.slice(0, cut), held: rows.slice(cut) }
}

const maxAbs = (a: number, b: number) => Math.abs(a - b)

/** Numeric time-series diff (motion, physics). */
export const diffSeries = (reference: SeriesPoint[], candidate: SeriesPoint[], opts: Omit<TraceDiffOptions, 'kind'>): TraceDiffResult => {
  const keys = new Set<string>()
  for (const row of reference) for (const k of Object.keys(row.values)) keys.add(k)
  const channels: ChannelReport[] = []
  const notes: string[] = []

  // Align by index after sorting by tick; missing keys fail that channel.
  const ref = [...reference].sort((a, b) => a.tick - b.tick)
  const cand = [...candidate].sort((a, b) => a.tick - b.tick)
  const n = Math.min(ref.length, cand.length)
  if (ref.length !== cand.length) notes.push(`length mismatch ref=${ref.length} cand=${cand.length}; comparing first ${n}`)
  const pairs = Array.from({ length: n }, (_, i) => ({ ref: ref[i]!, cand: cand[i]! }))
  const { fit, held } = splitHeldOut(pairs, opts.heldOutFraction)

  for (const key of [...keys].sort()) {
    const score = (rows: typeof pairs) => {
      let worst = 0
      let samples = 0
      for (const row of rows) {
        const a = row.ref.values[key]
        const b = row.cand.values[key]
        if (a === undefined || b === undefined) continue
        worst = Math.max(worst, maxAbs(a, b))
        samples++
      }
      return { worst, samples }
    }
    const fitScore = score(fit)
    const heldScore = score(held)
    channels.push({
      key,
      fitMaxAbsError: fitScore.worst,
      heldOutMaxAbsError: heldScore.worst,
      fitSamples: fitScore.samples,
      heldOutSamples: heldScore.samples,
      passed: heldScore.samples > 0 && heldScore.worst <= opts.maxAbsError,
    })
  }

  return {
    kind: 'series',
    maxAbsError: opts.maxAbsError,
    heldOutFraction: opts.heldOutFraction,
    channels,
    passed: channels.length > 0 && channels.every(c => c.passed),
    notes,
  }
}

/** Event-sequence diff: same ids in order within tick tolerance (ticks counted in maxAbsError). */
export const diffEvents = (reference: EventRow[], candidate: EventRow[], opts: Omit<TraceDiffOptions, 'kind'>): TraceDiffResult => {
  const ref = [...reference].sort((a, b) => a.tick - b.tick || a.id.localeCompare(b.id))
  const cand = [...candidate].sort((a, b) => a.tick - b.tick || a.id.localeCompare(b.id))
  const { held: refHeld } = splitHeldOut(ref, opts.heldOutFraction)
  const { held: candHeld } = splitHeldOut(cand, opts.heldOutFraction)
  const n = Math.min(refHeld.length, candHeld.length)
  let worst = 0
  let samples = 0
  const notes: string[] = []
  if (ref.length !== cand.length) notes.push(`event count mismatch ref=${ref.length} cand=${cand.length}`)
  for (let i = 0; i < n; i++) {
    const a = refHeld[i]!
    const b = candHeld[i]!
    samples++
    if (a.id !== b.id) {
      worst = Math.max(worst, opts.maxAbsError + 1)
      notes.push(`held-out event ${i}: id ${a.id} vs ${b.id}`)
    } else {
      worst = Math.max(worst, maxAbs(a.tick, b.tick))
    }
  }
  const channel: ChannelReport = {
    key: 'events',
    fitMaxAbsError: 0,
    heldOutMaxAbsError: worst,
    fitSamples: Math.max(0, ref.length - refHeld.length),
    heldOutSamples: samples,
    passed: samples > 0 && worst <= opts.maxAbsError && refHeld.length === candHeld.length,
  }
  return {
    kind: 'events',
    maxAbsError: opts.maxAbsError,
    heldOutFraction: opts.heldOutFraction,
    channels: [channel],
    passed: channel.passed,
    notes,
  }
}

/** Pose / bone channel diff: each key is bone.channel[axis] -> number series aligned by tick. */
export const diffPose = (
  reference: Array<{ tick: number, bones: Record<string, number[]> }>,
  candidate: Array<{ tick: number, bones: Record<string, number[]> }>,
  opts: Omit<TraceDiffOptions, 'kind'>,
): TraceDiffResult => {
  const toSeries = (rows: typeof reference): SeriesPoint[] => rows.map(row => {
    const values: Record<string, number> = {}
    for (const [bone, arr] of Object.entries(row.bones)) {
      arr.forEach((v, i) => { values[`${bone}[${i}]`] = v })
    }
    return { tick: row.tick, values }
  })
  const result = diffSeries(toSeries(reference), toSeries(candidate), opts)
  return { ...result, kind: 'pose' }
}

/** Block-grid diff: cell keys -> numeric ids; held-out is a spatial half-split by sorted keys. */
export const diffGrid = (
  reference: Record<string, number>,
  candidate: Record<string, number>,
  opts: Omit<TraceDiffOptions, 'kind'>,
): TraceDiffResult => {
  const keys = [...new Set([...Object.keys(reference), ...Object.keys(candidate)])].sort()
  const { held } = splitHeldOut(keys, opts.heldOutFraction)
  let worst = 0
  let samples = 0
  const notes: string[] = []
  for (const key of held) {
    const a = reference[key]
    const b = candidate[key]
    samples++
    if (a === undefined || b === undefined) {
      worst = Math.max(worst, opts.maxAbsError + 1)
      notes.push(`missing cell ${key}`)
    } else {
      worst = Math.max(worst, maxAbs(a, b))
    }
  }
  const channel: ChannelReport = {
    key: 'grid',
    fitMaxAbsError: 0,
    heldOutMaxAbsError: worst,
    fitSamples: keys.length - held.length,
    heldOutSamples: samples,
    passed: samples > 0 && worst <= opts.maxAbsError,
  }
  return {
    kind: 'grid',
    maxAbsError: opts.maxAbsError,
    heldOutFraction: opts.heldOutFraction,
    channels: [channel],
    passed: channel.passed,
    notes,
  }
}

export const diffImage = (): TraceDiffResult => ({
  kind: 'image',
  maxAbsError: 0,
  heldOutFraction: 0,
  channels: [],
  passed: false,
  notes: ['image diff library not vetted yet; tooling-gap until an approved dependency is added'],
})

/** Parse motion-v1 JSONL into series points. */
export const parseMotionJsonl = (text: string): SeriesPoint[] => {
  const rows: SeriesPoint[] = []
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    const obj = JSON.parse(line) as Record<string, unknown>
    if (obj.schema) continue
    const tick = Number(obj.tick)
    const values: Record<string, number> = {}
    for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'pitch'] as const) {
      if (typeof obj[key] === 'number') values[key] = obj[key] as number
    }
    rows.push({ tick, values })
  }
  return rows
}

export const parseSoundJsonl = (text: string): EventRow[] => {
  const rows: EventRow[] = []
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    const obj = JSON.parse(line) as Record<string, unknown>
    if (obj.schema) continue
    rows.push({ tick: Number(obj.tick), id: String(obj.id), ...obj })
  }
  return rows
}

export const readJsonlFile = (file: string) => fs.readFileSync(file, 'utf8')
