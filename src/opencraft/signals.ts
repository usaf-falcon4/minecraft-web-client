// Signals: "something happened here that players should hear or see".
// The game rules send them; the sound and effects code on the screen side listens.
// Nothing in this file touches audio or graphics, so the rules stay testable on their own.

/** What a thing is made of, as far as hitting it goes. Also used as tags on blocks, creatures and vehicles. */
export const MATERIALS = ['thin-metal', 'armored-metal', 'wood', 'foliage', 'stone', 'earth', 'sand', 'glass', 'flesh', 'bone', 'water', 'snow', 'cloth'] as const
export type Material = typeof MATERIALS[number]

export type SoundName =
  | `hit.${Material}`
  | 'bell' | 'glass.break'
  | 'explosion' | 'explosion.big'
  | 'cannon' | 'machine-gun' | 'rifle' | 'bow' | 'fireball'
  | 'thunder' | 'zap' | 'charge'
  | 'engine.start' | 'engine.stop' | 'brake.tracks' | 'brake.wheels' | 'halt' | 'bump' | 'gear'
  | 'fanfare'

export type FxName =
  | 'sparks' | 'splinters' | 'leaves' | 'dust' | 'grit' | 'shards' | 'puff' | 'chips' | 'splash' | 'flakes' | 'fluff'
  | 'blast' | 'blast.big' | 'smoke' | 'muzzle' | 'hearts' | 'zap' | 'tracer'

export interface Signal {
  sound?: SoundName
  fx?: FxName
  x: number
  y: number
  z: number
  /** How strong: 1 is normal, 0.3 is faint, 2 is huge. */
  power?: number
  /** Plays the sound higher (above 1) or lower (below 1). */
  pitch?: number
  /** Where a tracer ends. */
  to?: { x: number, y: number, z: number }
}

export type SignalListener = (signal: Signal) => void

export class Signals {
  private readonly listeners = new Set<SignalListener>()

  /** Starts listening. Call the returned function to stop. */
  on (listener: SignalListener) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  emit (signal: Signal) {
    for (const listener of this.listeners) listener(signal)
  }
}

/** The effect that goes with hitting each material. */
export const HIT_FX: Record<Material, FxName> = {
  'thin-metal': 'sparks',
  'armored-metal': 'sparks',
  wood: 'splinters',
  foliage: 'leaves',
  stone: 'chips',
  earth: 'dust',
  sand: 'grit',
  glass: 'shards',
  flesh: 'puff',
  bone: 'chips',
  water: 'splash',
  snow: 'flakes',
  cloth: 'fluff',
}

// The creature rules already name Minecraft sounds and particles. These tables give the ones we can make ourselves.
const SOUND_FOR: Array<[RegExp, SoundName, number?]> = [
  [/^entity\.arrow\.shoot$/, 'bow'],
  [/^entity\.snowball\.throw$/, 'rifle', 0.7],
  [/^entity\.blaze\.shoot$/, 'fireball'],
  [/^entity\.lightning_bolt\.thunder$/, 'thunder'],
  [/^entity\.lightning_bolt\.impact$/, 'zap'],
  [/^block\.respawn_anchor\.charge$/, 'charge'],
  [/^ui\.toast\.challenge_complete$/, 'fanfare'],
]

const FX_FOR: Record<string, FxName> = {
  electric_spark: 'zap',
  heart: 'hearts',
  smoke: 'smoke',
}

export const signalForSound = (name: string, x: number, y: number, z: number, volume = 1, pitch = 1): Signal | undefined => {
  for (const [pattern, sound, scale] of SOUND_FOR) {
    if (pattern.test(name)) return { sound, x, y, z, power: Math.min(2, volume) * (scale ?? 1), pitch }
  }
  return undefined
}

export const signalForParticles = (name: string, x: number, y: number, z: number): Signal | undefined => {
  const fx = FX_FOR[name]
  return fx ? { fx, x, y, z } : undefined
}

/** How far each kind of sound carries, in blocks. */
export const soundRange = (sound: SoundName) => {
  if (sound === 'explosion.big' || sound === 'thunder') return 220
  if (sound === 'explosion' || sound === 'cannon') return 160
  if (sound === 'machine-gun' || sound === 'rifle') return 110
  if (sound.startsWith('engine') || sound === 'bell' || sound === 'fanfare') return 70
  return 48
}

export interface Listener {
  x: number
  y: number
  z: number
  /** Where the listener faces, as the game stores it: 0 looks north, turning left counts up. In radians. */
  yaw: number
}

/** Sound travels about this many blocks a second, so far blasts arrive late. */
const SPEED_OF_SOUND = 340

/** How a sound at a spot reaches a listener: how loud, how far left or right, and how late. */
export const hearing = (listener: Listener, x: number, y: number, z: number, range: number) => {
  const dx = x - listener.x
  const dy = y - listener.y
  const dz = z - listener.z
  const distance = Math.hypot(dx, dy, dz)
  if (distance >= range) return { gain: 0, pan: 0, delay: 0 }
  // Full volume up close, then a smooth fall to nothing at the edge of the range.
  const near = 3
  const fade = distance <= near ? 1 : near / distance
  const edge = 1 - (distance / range) ** 2
  // Right of the listener is +1. Facing north (-z), east (+x) is on the right.
  const rightX = Math.cos(listener.yaw)
  const rightZ = -Math.sin(listener.yaw)
  const flat = Math.hypot(dx, dz)
  const pan = flat < 0.5 ? 0 : Math.max(-1, Math.min(1, (dx * rightX + dz * rightZ) / flat)) * 0.8
  return { gain: fade * edge, pan, delay: distance / SPEED_OF_SOUND }
}
