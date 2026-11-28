/**
 * Texture animation maths shared by the validator, the package build, the viewer and capture.
 * Pure on purpose: no node or browser imports, so `src/modpackViewer` can import it too.
 *
 * Frame sizing follows the game that reads the file:
 * - modern (1.13+): `width`/`height` in the `animation` object set the frame size; when both are absent the frame is
 *   `min(imageWidth, imageHeight)` square, so a 64x32 sheet holds two frames side by side. Frames fill the sheet row by row.
 * - legacy (1.7.10): frames are squares as wide as the image, stacked vertically; `width`/`height` are not read.
 */

export type AnimationGeneration = 'legacy-1.7' | 'modern-1.13+'

export interface McmetaAnimation {
  frametime?: unknown
  interpolate?: unknown
  width?: unknown
  height?: unknown
  frames?: unknown
}

export interface FrameLayout {
  frameWidth: number
  frameHeight: number
  columns: number
  rows: number
  /** Distinct frames in the sheet (not the playback sequence length). */
  sheetFrames: number
}

export interface SequenceEntry { index: number, time: number }

export interface AnimationPlan {
  layout: FrameLayout
  /** Playback order with per-entry durations in game ticks. */
  sequence: SequenceEntry[]
  totalTicks: number
  interpolate: boolean
}

export type PlanResult = { ok: true, plan: AnimationPlan } | { ok: false, errors: string[] }

const isPositiveInt = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0

export const frameLayout = (imageWidth: number, imageHeight: number, animation: McmetaAnimation, generation: AnimationGeneration): { ok: true, layout: FrameLayout } | { ok: false, error: string } => {
  let frameWidth: number
  let frameHeight: number
  if (generation === 'legacy-1.7') {
    frameWidth = imageWidth
    frameHeight = imageWidth
  } else {
    const { width, height } = animation
    if (width !== undefined && !isPositiveInt(width)) return { ok: false, error: `animation.width ${JSON.stringify(width)} is not a positive integer` }
    if (height !== undefined && !isPositiveInt(height)) return { ok: false, error: `animation.height ${JSON.stringify(height)} is not a positive integer` }
    // Only one side given: the other spans the image. Neither given: a square of the smaller image side.
    const side = Math.min(imageWidth, imageHeight)
    const neitherGiven = width === undefined && height === undefined
    frameWidth = width ?? (neitherGiven ? side : imageWidth)
    frameHeight = height ?? (neitherGiven ? side : imageHeight)
  }
  if (frameWidth <= 0 || frameHeight <= 0 || imageWidth % frameWidth !== 0 || imageHeight % frameHeight !== 0) {
    return { ok: false, error: `image ${imageWidth}x${imageHeight} is not a whole number of ${frameWidth}x${frameHeight} frames` }
  }
  const columns = imageWidth / frameWidth
  const rows = imageHeight / frameHeight
  return { ok: true, layout: { frameWidth, frameHeight, columns, rows, sheetFrames: columns * rows } }
}

/** Validates an `animation` object against its image and returns the playback plan, or every problem found. */
export const planAnimation = (imageWidth: number, imageHeight: number, animation: McmetaAnimation, generation: AnimationGeneration): PlanResult => {
  const errors: string[] = []
  const laid = frameLayout(imageWidth, imageHeight, animation, generation)
  if (!laid.ok) return { ok: false, errors: [laid.error] }
  const { layout } = laid

  if (animation.frametime !== undefined && !isPositiveInt(animation.frametime)) errors.push(`frametime ${JSON.stringify(animation.frametime)} is not a positive integer`)
  if (animation.interpolate !== undefined && typeof animation.interpolate !== 'boolean') errors.push(`interpolate ${JSON.stringify(animation.interpolate)} is not a boolean`)
  const defaultTime = isPositiveInt(animation.frametime) ? animation.frametime : 1

  const sequence: SequenceEntry[] = []
  if (animation.frames === undefined) {
    for (let index = 0; index < layout.sheetFrames; index++) sequence.push({ index, time: defaultTime })
  } else if (!Array.isArray(animation.frames) || animation.frames.length === 0) {
    errors.push('frames must be a non-empty array')
  } else {
    for (const frame of animation.frames as unknown[]) {
      const object = typeof frame === 'object' && frame !== null ? frame as { index?: unknown, time?: unknown } : undefined
      const index = object ? object.index : frame
      const time = object && object.time !== undefined ? object.time : defaultTime
      if (!Number.isInteger(index) || (index as number) < 0 || (index as number) >= layout.sheetFrames) {
        errors.push(`frame index ${JSON.stringify(index)} out of range 0..${layout.sheetFrames - 1}`)
        continue
      }
      if (!isPositiveInt(time)) {
        errors.push(`frame time ${JSON.stringify(time)} is not a positive integer`)
        continue
      }
      sequence.push({ index: index as number, time })
    }
  }
  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, plan: { layout, sequence, totalTicks: sequence.reduce((sum, entry) => sum + entry.time, 0), interpolate: animation.interpolate === true } }
}

export interface FrameState {
  /** Sheet frame shown at this tick. */
  index: number
  /** With `interpolate`, the next frame to blend towards and how far (0..1); otherwise undefined. */
  blend?: { next: number, amount: number }
  /** Position in the sequence, for diagnostics and loop-seam checks. */
  entry: number
}

/** Deterministic state at a game tick; the animation is a pure function of the tick and loops after `totalTicks`. */
export const frameAtTick = (plan: AnimationPlan, tick: number): FrameState => {
  const t = ((Math.floor(tick) % plan.totalTicks) + plan.totalTicks) % plan.totalTicks
  let elapsed = 0
  for (const [entry, { index, time }] of plan.sequence.entries()) {
    if (t < elapsed + time) {
      if (!plan.interpolate) return { index, entry }
      const next = plan.sequence[(entry + 1) % plan.sequence.length]!.index
      return { index, entry, blend: { next, amount: (t - elapsed) / time } }
    }
    elapsed += time
  }
  return { index: plan.sequence[0]!.index, entry: 0 }
}

/** Ticks at which the visible frame changes, starting at 0; used to pick capture points. */
export const entryStartTicks = (plan: AnimationPlan) => {
  const ticks: number[] = []
  let elapsed = 0
  for (const { time } of plan.sequence) {
    ticks.push(elapsed)
    elapsed += time
  }
  return ticks
}

/** Source rectangle of a sheet frame. */
export const frameRect = (layout: FrameLayout, index: number) => ({
  x: (index % layout.columns) * layout.frameWidth,
  y: Math.floor(index / layout.columns) * layout.frameHeight,
  width: layout.frameWidth,
  height: layout.frameHeight,
})

/**
 * Top-level keys seen in `.png.mcmeta` sidecars across the pinned packs. `behavior` marks keys that change how a texture
 * is drawn at runtime (connected textures, glow masks, colour ramps); static extraction cannot reproduce those, so they stay unknown-tier.
 */
export const SIDECAR_KEYS: Readonly<Record<string, { kind: string, behavior: boolean }>> = {
  animation: { kind: 'animation', behavior: false },
  texture: { kind: 'texture-flags', behavior: false },
  villager: { kind: 'villager', behavior: false },
  gui: { kind: 'gui', behavior: false },
  fusion: { kind: 'fusion', behavior: true },
  glowsections: { kind: 'glow-sections', behavior: true },
  colors: { kind: 'color-ramp', behavior: true },
  liminals: { kind: 'shader-texture-flags', behavior: true },
  void_worm: { kind: 'void-worm', behavior: true },
}

export interface SidecarInfo {
  /** Joined kinds, e.g. `animation` or `fusion`; `unknown:<key>` for keys we have never seen. */
  kind: string
  unknownKeys: string[]
  behaviorKinds: string[]
  hasAnimation: boolean
}

export const classifySidecar = (parsed: unknown): SidecarInfo | undefined => {
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return undefined
  const keys: string[] = Object.keys(parsed)
  const kinds: string[] = []
  const unknownKeys: string[] = []
  const behaviorKinds: string[] = []
  for (const key of keys) {
    const known = SIDECAR_KEYS[key]
    if (!known) {
      unknownKeys.push(key)
      kinds.push(`unknown:${key}`)
      continue
    }
    kinds.push(known.kind)
    if (known.behavior) behaviorKinds.push(known.kind)
  }
  return { kind: kinds.join('+') || 'empty', unknownKeys, behaviorKinds, hasAnimation: keys.includes('animation') }
}
