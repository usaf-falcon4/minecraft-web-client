// Every OpenCraft sound is built here from tones and noise, so the game needs no sound files.
// One-shot sounds (a hit, a blast, a cannon) are small recipes. The engine is a voice that keeps running
// and is retuned every frame, which is what makes speeding up sound like speeding up.
import type { SoundName } from '../signals'
import type { EngineDef } from '../vehicles/catalog'

type Ctx = BaseAudioContext

let noiseBuffer: AudioBuffer | undefined
let noiseFor: Ctx | undefined

const noise = (ctx: Ctx) => {
  if (!noiseBuffer || noiseFor !== ctx) {
    const length = ctx.sampleRate * 2
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let index = 0; index < length; index++) data[index] = Math.random() * 2 - 1
    noiseFor = ctx
  }
  return noiseBuffer
}

interface Burst {
  /** Seconds after the sound starts. */
  at?: number
  duration: number
  gain: number
  filter?: BiquadFilterType
  freq?: number
  /** Slides the filter to this by the end. */
  freqEnd?: number
  q?: number
  /** Seconds to reach full volume. Short is a click, long is a swell. */
  attack?: number
  /** The share of its length it stays at full volume before dying away. 0 dies away at once, like a knock. */
  hold?: number
}

interface Tone {
  at?: number
  duration: number
  gain: number
  freq: number
  freqEnd?: number
  type?: OscillatorType
  attack?: number
  hold?: number
}

/** A recipe gets these two brushes, already aimed at the right speaker and start time. */
interface Brush {
  burst (spec: Burst): void
  tone (spec: Tone): void
  /** Sounds are never quite the same twice. */
  vary (amount?: number): number
}

const brushFor = (ctx: Ctx, out: AudioNode, start: number, pitch: number): Brush => ({
  burst ({ at = 0, attack = 0.002, duration, filter = 'lowpass', freq = 1000, freqEnd, gain, hold = 0, q = 0.7 }) {
    const t = start + at
    const source = ctx.createBufferSource()
    source.buffer = noise(ctx)
    source.loop = true
    const shape = ctx.createBiquadFilter()
    shape.type = filter
    shape.Q.value = q
    shape.frequency.setValueAtTime(freq * pitch, t)
    if (freqEnd !== undefined) shape.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd * pitch), t + duration)
    const level = ctx.createGain()
    level.gain.setValueAtTime(0.0001, t)
    level.gain.linearRampToValueAtTime(gain, t + attack)
    if (hold > 0) level.gain.setValueAtTime(gain, t + Math.max(attack, duration * hold))
    level.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    source.connect(shape).connect(level).connect(out)
    source.start(t, Math.random() * 1.5)
    source.stop(t + duration + 0.02)
  },
  tone ({ at = 0, attack = 0.002, duration, freq, freqEnd, gain, hold = 0, type = 'sine' }) {
    const t = start + at
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq * pitch, t)
    if (freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(10, freqEnd * pitch), t + duration)
    const level = ctx.createGain()
    level.gain.setValueAtTime(0.0001, t)
    level.gain.linearRampToValueAtTime(gain, t + attack)
    if (hold > 0) level.gain.setValueAtTime(gain, t + Math.max(attack, duration * hold))
    level.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(level).connect(out)
    osc.start(t)
    osc.stop(t + duration + 0.02)
  },
  vary: (amount = 0.08) => 1 + (Math.random() - 0.5) * 2 * amount,
})

/** A struck piece of metal rings at several notes that do not fit together. That clash is what says "metal". */
const ring = ({ tone, vary }: Brush, notes: number[], seconds: number, gain: number) => {
  const tune = vary(0.06)
  for (const [index, note] of notes.entries()) tone({ freq: note * tune * vary(0.01), duration: seconds * (1 - index * 0.13) * vary(0.2), gain: gain / (1 + index * 0.5) })
}

const blast = ({ burst, tone }: Brush, size: number) => {
  // The crack, the punch in the chest, then the long roll.
  burst({ duration: 0.05, gain: 0.9, filter: 'highpass', freq: 900 })
  tone({ freq: 95 / size, freqEnd: 28 / size, duration: 0.7 * size, gain: 1.1 })
  burst({ duration: 1.5 * size, gain: 0.9, freq: 1400, freqEnd: 90, attack: 0.01, hold: 0.12 })
  burst({ at: 0.08, duration: 0.9 * size, gain: 0.35, filter: 'bandpass', freq: 320, q: 0.6, attack: 0.05 })
}

const RECIPES: Record<SoundName, (brush: Brush) => void> = {
  // A bin, a pipe, a jeep door: thin metal is hollow, bright and short.
  'hit.thin-metal' (brush) {
    brush.burst({ duration: 0.03, gain: 0.5, filter: 'highpass', freq: 3200 })
    ring(brush, [1180, 1730, 2590, 3840, 5230], 0.24, 0.3)
    brush.tone({ freq: 410 * brush.vary(), duration: 0.12, gain: 0.25, type: 'triangle' })
  },
  // Tank plate: a heavy clang, and now and then the bullet whines away.
  'hit.armored-metal' (brush) {
    brush.burst({ duration: 0.035, gain: 0.55, filter: 'bandpass', freq: 2100, q: 0.8 })
    brush.tone({ freq: 120, freqEnd: 58, duration: 0.11, gain: 0.5 })
    ring(brush, [520, 834, 1371, 2112, 3050], 0.55, 0.34)
    if (Math.random() < 0.45) brush.tone({ at: 0.03, freq: 2600 * brush.vary(0.2), freqEnd: 800, duration: 0.42, gain: 0.07 })
  },
  'hit.wood' ({ burst, tone, vary }) {
    burst({ duration: 0.07, gain: 0.6, filter: 'bandpass', freq: 720 * vary(), q: 4 })
    tone({ freq: 230 * vary(), freqEnd: 140, duration: 0.08, gain: 0.4, type: 'triangle' })
  },
  'hit.foliage' ({ burst, vary }) {
    burst({ duration: 0.16, gain: 0.22, filter: 'highpass', freq: 2600 * vary(), attack: 0.02 })
    burst({ at: 0.05, duration: 0.12, gain: 0.12, filter: 'bandpass', freq: 5200, q: 1.5, attack: 0.02 })
  },
  'hit.stone' ({ burst, vary }) {
    burst({ duration: 0.04, gain: 0.55, filter: 'bandpass', freq: 1900 * vary(), q: 1 })
    burst({ duration: 0.08, gain: 0.4, freq: 520 })
    burst({ at: 0.06, duration: 0.14, gain: 0.08, filter: 'highpass', freq: 3000, attack: 0.03 })
  },
  'hit.earth' ({ burst, tone, vary }) {
    burst({ duration: 0.1, gain: 0.5, freq: 320 * vary() })
    tone({ freq: 92, freqEnd: 48, duration: 0.09, gain: 0.4 })
  },
  'hit.sand' ({ burst, vary }) {
    burst({ duration: 0.13, gain: 0.3, filter: 'bandpass', freq: 3100 * vary(), q: 0.6, attack: 0.008 })
  },
  'hit.glass' ({ burst, tone, vary }) {
    burst({ duration: 0.02, gain: 0.3, filter: 'highpass', freq: 5000 })
    for (const note of [2900, 4350, 6120]) tone({ freq: note * vary(0.05), duration: 0.09, gain: 0.16 })
  },
  'glass.break' ({ burst, tone, vary }) {
    burst({ duration: 0.3, gain: 0.35, filter: 'highpass', freq: 4200, attack: 0.004 })
    for (let piece = 0; piece < 9; piece++) tone({ at: Math.random() * 0.28, freq: 2400 + Math.random() * 5200, duration: 0.07 * vary(0.5), gain: 0.12 })
  },
  'hit.flesh' ({ burst, tone, vary }) {
    burst({ duration: 0.06, gain: 0.45, freq: 640 * vary() })
    tone({ freq: 150, freqEnd: 78, duration: 0.07, gain: 0.35 })
  },
  'hit.bone' ({ burst, tone, vary }) {
    burst({ duration: 0.035, gain: 0.4, filter: 'bandpass', freq: 1500 * vary(), q: 6 })
    tone({ freq: 880 * vary(), duration: 0.04, gain: 0.2, type: 'triangle' })
  },
  'hit.water' ({ burst, vary }) {
    burst({ duration: 0.28, gain: 0.4, filter: 'bandpass', freq: 1250 * vary(), freqEnd: 500, q: 0.8, attack: 0.01 })
    burst({ at: 0.04, duration: 0.3, gain: 0.15, filter: 'highpass', freq: 3600, attack: 0.04 })
  },
  'hit.snow' ({ burst, vary }) {
    burst({ duration: 0.07, gain: 0.28, filter: 'bandpass', freq: 2400 * vary(), q: 1.2, attack: 0.006 })
  },
  'hit.cloth' ({ burst, tone, vary }) {
    burst({ duration: 0.07, gain: 0.5, freq: 420 * vary() })
    tone({ freq: 150 * vary(), freqEnd: 90, duration: 0.07, gain: 0.25 })
  },
  bell (brush) {
    ring(brush, [660, 1318, 1954, 2836, 3920], 1.8, 0.3)
    brush.burst({ duration: 0.02, gain: 0.2, filter: 'highpass', freq: 3000 })
  },
  explosion (brush) {
    blast(brush, 1)
  },
  // A vehicle going up: bigger, lower, longer, with a second boom and bits raining down.
  'explosion.big' (brush) {
    blast(brush, 1.5)
    brush.tone({ at: 0.22, freq: 60, freqEnd: 22, duration: 1.2, gain: 0.7 })
    brush.burst({ at: 0.25, duration: 2.2, gain: 0.5, freq: 700, freqEnd: 70, attack: 0.08 })
    ring(brush, [310, 497, 781], 0.9, 0.12)
    for (let piece = 0; piece < 10; piece++) brush.burst({ at: 0.4 + Math.random() * 1.3, duration: 0.05, gain: 0.12, filter: 'bandpass', freq: 900 + Math.random() * 2600, q: 3 })
  },
  cannon ({ burst, tone }) {
    burst({ duration: 0.04, gain: 1, filter: 'highpass', freq: 500 })
    tone({ freq: 130, freqEnd: 34, duration: 0.4, gain: 1.1 })
    burst({ duration: 0.75, gain: 0.7, freq: 2600, freqEnd: 180, attack: 0.004 })
    tone({ at: 0.02, freq: 310, duration: 0.3, gain: 0.12, type: 'triangle' })
  },
  'machine-gun' ({ burst, tone, vary }) {
    burst({ duration: 0.06, gain: 0.6, filter: 'bandpass', freq: 1700 * vary(), q: 0.7 })
    tone({ freq: 185 * vary(), freqEnd: 88, duration: 0.055, gain: 0.5 })
    burst({ at: 0.03, duration: 0.12, gain: 0.12, freq: 900, attack: 0.01 })
  },
  rifle ({ burst, tone, vary }) {
    burst({ duration: 0.07, gain: 0.7, filter: 'highpass', freq: 850 * vary() })
    tone({ freq: 240, freqEnd: 105, duration: 0.07, gain: 0.5 })
    burst({ at: 0.04, duration: 0.3, gain: 0.16, freq: 1200, freqEnd: 300, attack: 0.02 })
  },
  bow ({ burst, tone, vary }) {
    tone({ freq: 190 * vary(), freqEnd: 150, duration: 0.11, gain: 0.3, type: 'triangle' })
    burst({ duration: 0.13, gain: 0.14, filter: 'highpass', freq: 2200, attack: 0.03 })
  },
  fireball ({ burst }) {
    burst({ duration: 0.45, gain: 0.4, filter: 'bandpass', freq: 380, freqEnd: 1500, q: 1.1, attack: 0.08 })
  },
  thunder ({ burst, tone }) {
    burst({ duration: 0.08, gain: 0.7, filter: 'highpass', freq: 1200 })
    tone({ freq: 70, freqEnd: 26, duration: 1.4, gain: 0.7 })
    for (let roll = 0; roll < 5; roll++) burst({ at: roll * 0.42 * (0.7 + Math.random() * 0.6), duration: 1.1, gain: 0.55 / (1 + roll * 0.4), freq: 420, freqEnd: 110, attack: 0.12 })
  },
  zap ({ burst, tone }) {
    tone({ freq: 1900, freqEnd: 240, duration: 0.2, gain: 0.2, type: 'sawtooth' })
    tone({ freq: 104, duration: 0.24, gain: 0.3, type: 'square' })
    burst({ duration: 0.2, gain: 0.3, filter: 'highpass', freq: 3800 })
  },
  charge ({ tone }) {
    tone({ freq: 210, freqEnd: 940, duration: 1.2, gain: 0.14, type: 'triangle', attack: 0.5 })
    tone({ freq: 104, duration: 1.2, gain: 0.1, type: 'square', attack: 0.6 })
  },
  // The starter motor turning the engine over: chug, chug, chug, then it catches.
  'engine.start' ({ burst, tone }) {
    for (let turn = 0; turn < 7; turn++) {
      const at = turn * 0.13
      tone({ at, freq: 96 + turn * 5, freqEnd: 70, duration: 0.11, gain: 0.5, type: 'sawtooth', attack: 0.01, hold: 0.5 })
      burst({ at, duration: 0.1, gain: 0.3, filter: 'bandpass', freq: 520, q: 2, attack: 0.01, hold: 0.5 })
    }
    tone({ freq: 380, freqEnd: 560, duration: 0.95, gain: 0.07, type: 'triangle', attack: 0.1, hold: 0.8 })
    burst({ at: 0.9, duration: 0.5, gain: 0.5, freq: 900, freqEnd: 260, attack: 0.03, hold: 0.3 })
  },
  // Switched off: it shudders to a stop, slower and slower, then the exhaust sighs.
  'engine.stop' ({ burst, tone }) {
    let at = 0
    for (let turn = 0; turn < 5; turn++) {
      tone({ at, freq: 92 - turn * 7, freqEnd: 56, duration: 0.14, gain: 0.5 / (1 + turn * 0.35), type: 'sawtooth', attack: 0.01, hold: 0.4 })
      at += 0.1 + turn * 0.045
    }
    burst({ at: 0.1, duration: 0.8, gain: 0.16, filter: 'highpass', freq: 3200, freqEnd: 1500, attack: 0.15, hold: 0.4 })
    tone({ at, freq: 300, duration: 0.25, gain: 0.05, type: 'triangle' })
  },
  // Steel tracks locking up: a squeal over a grind.
  'brake.tracks' ({ burst, tone, vary }) {
    tone({ freq: 1900 * vary(0.04), freqEnd: 1500, duration: 0.8, gain: 0.16, type: 'sawtooth', attack: 0.06, hold: 0.6 })
    tone({ freq: 2380 * vary(0.04), freqEnd: 1950, duration: 0.7, gain: 0.12, type: 'triangle', attack: 0.08, hold: 0.6 })
    burst({ duration: 0.85, gain: 0.6, filter: 'bandpass', freq: 340, freqEnd: 170, q: 1.4, attack: 0.04, hold: 0.6 })
  },
  // Tyres sliding on dirt.
  'brake.wheels' ({ burst, tone, vary }) {
    burst({ duration: 0.6, gain: 0.7, filter: 'bandpass', freq: 950 * vary(), freqEnd: 560, q: 2, attack: 0.03, hold: 0.6 })
    tone({ freq: 1250 * vary(0.05), freqEnd: 900, duration: 0.45, gain: 0.08, type: 'sawtooth', attack: 0.05, hold: 0.5 })
  },
  // Coming to rest: the hull rocks on its springs and the brakes let out their air.
  halt ({ burst, tone }) {
    tone({ freq: 74, freqEnd: 44, duration: 0.18, gain: 0.55 })
    tone({ at: 0.16, freq: 60, freqEnd: 42, duration: 0.14, gain: 0.22 })
    burst({ at: 0.05, duration: 0.5, gain: 0.3, filter: 'highpass', freq: 4200, freqEnd: 2600, attack: 0.02, hold: 0.35 })
    burst({ duration: 0.05, gain: 0.2, filter: 'bandpass', freq: 600, q: 2 })
  },
  bump (brush) {
    brush.burst({ duration: 0.16, gain: 0.7, freq: 520 })
    brush.tone({ freq: 84, freqEnd: 40, duration: 0.2, gain: 0.7 })
    ring(brush, [300, 471, 743], 0.22, 0.14)
  },
  gear ({ burst, tone }) {
    tone({ freq: 140, freqEnd: 90, duration: 0.05, gain: 0.4 })
    burst({ duration: 0.03, gain: 0.25, filter: 'bandpass', freq: 800, q: 2 })
  },
  fanfare ({ tone }) {
    for (const [index, note] of [523, 659, 784, 1047].entries()) tone({ at: index * 0.13, freq: note, duration: index === 3 ? 0.6 : 0.16, gain: 0.2, type: 'triangle', attack: 0.01 })
  },
}

/** How loud each sound is next to the others. */
const LEVELS: Partial<Record<SoundName, number>> = {
  explosion: 1,
  'explosion.big': 1.1,
  cannon: 0.95,
  thunder: 0.9,
  'machine-gun': 0.5,
  rifle: 0.55,
  'engine.start': 0.6,
  'engine.stop': 0.6,
  gear: 0.3,
  halt: 0.5,
  // Noise through a narrow filter comes out quiet, so these are turned up to sit beside the metal hits.
  'hit.stone': 1.8,
  'hit.sand': 1.4,
  'hit.snow': 1.4,
  'hit.bone': 1.6,
  'hit.cloth': 1.6,
}

/** Schedules one sound on any audio context. Also used to draw sounds to a buffer for checking them. */
export const scheduleSound = (ctx: Ctx, out: AudioNode, sound: SoundName, start: number, pitch = 1) => {
  RECIPES[sound](brushFor(ctx, out, start, pitch))
}

export const SOUND_NAMES = Object.keys(RECIPES)

/** The numbers an engine voice is retuned with. See `engineTone` in the driving rules. */
export interface EngineTone {
  note: number
  volume: number
  bite: number
  whine: number
  road: number
}

export interface EngineVoice {
  /** Retunes the engine now, or at a set time on the audio clock. */
  tune (tone: EngineTone, gain: number, pan: number, at?: number): void
  stop (): void
}

/**
 * A running engine. Three oscillators make the beat of the cylinders, noise chopped at the same beat makes the
 * exhaust rasp, a high tone is the turbo, and a second noise is the tracks or tyres on the ground.
 */
export const createEngineVoice = (ctx: Ctx, out: AudioNode, def: EngineDef, drive: 'tracks' | 'wheels'): EngineVoice => {
  const now = ctx.currentTime
  const diesel = def.voice === 'diesel'
  const level = ctx.createGain()
  level.gain.value = 0
  const panner = ctx.createStereoPanner()
  level.connect(panner).connect(out)

  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.Q.value = diesel ? 1.2 : 2
  tone.connect(level)

  const beat = ctx.createOscillator()
  beat.type = 'sawtooth'
  const sub = ctx.createOscillator()
  sub.type = diesel ? 'square' : 'triangle'
  const buzz = ctx.createOscillator()
  buzz.type = 'sawtooth'
  const beatGain = ctx.createGain()
  beatGain.gain.value = 0.5
  const subGain = ctx.createGain()
  subGain.gain.value = diesel ? 0.16 : 0.15
  const buzzGain = ctx.createGain()
  buzzGain.gain.value = 0.1
  beat.connect(beatGain).connect(tone)
  sub.connect(subGain).connect(tone)
  buzz.connect(buzzGain).connect(tone)

  // The exhaust: noise let through in pulses, in time with the cylinders.
  const rasp = ctx.createBufferSource()
  rasp.buffer = noise(ctx)
  rasp.loop = true
  const raspShape = ctx.createBiquadFilter()
  raspShape.type = 'bandpass'
  raspShape.Q.value = 0.8
  const raspGate = ctx.createGain()
  raspGate.gain.value = 0
  const raspDepth = ctx.createGain()
  raspDepth.gain.value = 0
  beat.connect(raspDepth).connect(raspGate.gain)
  rasp.connect(raspShape).connect(raspGate).connect(level)

  const whine = ctx.createOscillator()
  whine.type = 'triangle'
  const whineGain = ctx.createGain()
  whineGain.gain.value = 0
  whine.connect(whineGain).connect(level)

  // The ground: track links slapping down one after another, or tyres humming.
  const road = ctx.createBufferSource()
  road.buffer = noise(ctx)
  road.loop = true
  const roadShape = ctx.createBiquadFilter()
  roadShape.type = drive === 'tracks' ? 'bandpass' : 'lowpass'
  roadShape.frequency.value = drive === 'tracks' ? 950 : 420
  roadShape.Q.value = drive === 'tracks' ? 1.3 : 0.7
  const roadGate = ctx.createGain()
  roadGate.gain.value = 0
  const roadLevel = ctx.createGain()
  roadLevel.gain.value = 0
  const links = ctx.createOscillator()
  links.type = 'square'
  links.frequency.value = 4
  const linkDepth = ctx.createGain()
  linkDepth.gain.value = 0
  links.connect(linkDepth).connect(roadGate.gain)
  road.connect(roadShape).connect(roadGate).connect(roadLevel).connect(panner)

  for (const source of [beat, sub, buzz, whine, links]) source.start(now)
  rasp.start(now)
  road.start(now, 0.7)

  let stopped = false
  return {
    tune ({ bite, note, road: rolling, volume, whine: whistle }, gain, pan, t = ctx.currentTime) {
      if (stopped) return
      const set = (param: AudioParam, value: number, glide = 0.05) => {
        param.setTargetAtTime(value, t, glide)
      }
      set(beat.frequency, note)
      set(sub.frequency, note / 2)
      set(buzz.frequency, note * (diesel ? 2.01 : 3.02))
      set(buzzGain.gain, 0.06 + bite * 0.3)
      // Under load the filter opens and the engine gets its rasp. Coasting, it closes to a hum.
      set(tone.frequency, (diesel ? 150 : 320) + bite * (diesel ? 1300 : 2600) + note * 3)
      set(raspShape.frequency, note * (diesel ? 7 : 9) + 200)
      set(raspGate.gain, bite * 0.22)
      set(raspDepth.gain, bite * 0.22)
      set(whine.frequency, (diesel ? 520 : 900) + note * (diesel ? 26 : 14))
      set(whineGain.gain, whistle * (diesel ? 0.05 : 0.025))
      set(links.frequency, 1.5 + rolling * (drive === 'tracks' ? 26 : 0))
      set(roadGate.gain, drive === 'tracks' ? 0.5 : 1)
      set(linkDepth.gain, drive === 'tracks' ? 0.5 : 0)
      set(roadLevel.gain, rolling * (drive === 'tracks' ? 0.3 : 0.16) * gain, 0.1)
      set(level.gain, volume * gain * 0.5, 0.08)
      set(panner.pan, pan, 0.1)
    },
    stop () {
      if (stopped) return
      stopped = true
      const t = ctx.currentTime
      level.gain.setTargetAtTime(0, t, 0.12)
      roadLevel.gain.setTargetAtTime(0, t, 0.12)
      for (const source of [beat, sub, buzz, whine, links, rasp, road]) source.stop(t + 0.8)
    },
  }
}

/** The game's loudspeaker: one place where every sound ends up, with a volume knob and a limiter. */
export class Mixer {
  ctx: AudioContext | undefined
  /** How many sounds have been played, by name. For checking the game without ears. */
  readonly played: Partial<Record<SoundName, number>> = {}
  private master: GainNode | undefined
  private meter: AnalyserNode | undefined
  private readonly lastAt: Partial<Record<SoundName, number>> = {}

  /** Browsers only allow sound after the player has clicked, tapped or pressed a key. Call this from one of those. */
  wake () {
    if (!this.ctx) {
      const Make = window.AudioContext ?? (window as any).webkitAudioContext
      if (!Make) return
      const ctx: AudioContext = new Make()
      this.ctx = ctx
      this.master = ctx.createGain()
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -10
      limiter.knee.value = 8
      limiter.ratio.value = 12
      limiter.attack.value = 0.003
      limiter.release.value = 0.2
      this.meter = ctx.createAnalyser()
      this.meter.fftSize = 2048
      this.master.connect(limiter).connect(this.meter).connect(ctx.destination)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }

  get ready () {
    return this.ctx?.state === 'running'
  }

  get out () {
    return this.master
  }

  /** 0 to 1, from the game's volume setting. */
  setVolume (volume: number) {
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.05)
  }

  play (sound: SoundName, gain: number, pan = 0, delay = 0, pitch = 1) {
    this.played[sound] = (this.played[sound] ?? 0) + 1
    const { ctx, master } = this
    if (!ctx || !master || ctx.state !== 'running' || gain <= 0.003) return
    // Twenty of the same thing in one instant is just noise, and work.
    const start = ctx.currentTime + delay
    const last = this.lastAt[sound]
    if (last !== undefined && Math.abs(start - last) < 0.03) return
    this.lastAt[sound] = start
    const level = ctx.createGain()
    level.gain.value = gain * (LEVELS[sound] ?? 0.7)
    const panner = ctx.createStereoPanner()
    panner.pan.value = pan
    level.connect(panner).connect(master)
    scheduleSound(ctx, level, sound, start + 0.005, pitch)
    // Let go of the nodes once the sound is over.
    setTimeout(() => {
      level.disconnect()
      panner.disconnect()
    }, (delay + 4) * 1000)
  }

  engine (def: EngineDef, drive: 'tracks' | 'wheels') {
    return this.ctx && this.master && this.ctx.state === 'running' ? createEngineVoice(this.ctx, this.master, def, drive) : undefined
  }

  /** How loud the output is right now, 0 to 1. */
  level () {
    if (!this.meter) return 0
    const data = new Float32Array(this.meter.fftSize)
    this.meter.getFloatTimeDomainData(data)
    let sum = 0
    for (const sample of data) sum += sample * sample
    return Math.sqrt(sum / data.length)
  }
}

/** Draws one sound into a buffer instead of the speakers, at the level it is played at, to measure it. */
export const renderSound = async (sound: SoundName, seconds = 2.5, pitch = 1) => {
  const ctx = new OfflineAudioContext(1, Math.round(44_100 * seconds), 44_100)
  const level = ctx.createGain()
  level.gain.value = LEVELS[sound] ?? 0.7
  level.connect(ctx.destination)
  scheduleSound(ctx, level, sound, 0.01, pitch)
  return ctx.startRendering()
}

/** Draws an engine running through a list of tones, each held for `hold` seconds. */
export const renderEngine = async (def: EngineDef, drive: 'tracks' | 'wheels', tones: EngineTone[], hold = 0.5) => {
  const ctx = new OfflineAudioContext(1, Math.round(44_100 * hold * tones.length), 44_100)
  const voice = createEngineVoice(ctx, ctx.destination, def, drive)
  for (const [index, tone] of tones.entries()) voice.tune(tone, 1, 0, index * hold)
  return ctx.startRendering()
}
