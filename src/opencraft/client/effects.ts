// Sparks, splinters, smoke and blasts: small square particles drawn in the world, in the game's blocky style.
// All of them share one object and one draw call, however many are flying.
import * as THREE from 'three'
import type { FxName, Signal } from '../signals'

const MAX = 1400

interface Look {
  count: number
  /** Colours to pick from, as [red, green, blue] from 0 to 1. */
  colours: Array<[number, number, number]>
  /** Blocks per second outward, and how much of it is straight up. */
  speed: number
  up?: number
  /** Seconds. */
  life: number
  size: number
  /** 1 falls like a stone, 0 hangs, below 0 rises like smoke. */
  gravity?: number
  /** How quickly it slows down. */
  drag?: number
  /** Grows this many times bigger over its life. */
  grow?: number
  /** Shines: drawn at full brightness however dark it is. */
  glow?: boolean
  /** How far from the centre they start. */
  spread?: number
}

const LOOKS: Record<Exclude<FxName, 'tracer' | 'blast' | 'blast.big' | 'muzzle'>, Look> = {
  sparks: { count: 12, colours: [[1, 0.95, 0.6], [1, 0.75, 0.25], [1, 1, 1]], speed: 7, up: 0.4, life: 0.35, size: 0.07, gravity: 1, glow: true },
  splinters: { count: 9, colours: [[0.55, 0.38, 0.2], [0.42, 0.29, 0.15], [0.7, 0.55, 0.34]], speed: 4, up: 0.5, life: 0.6, size: 0.09, gravity: 1 },
  leaves: { count: 10, colours: [[0.25, 0.5, 0.17], [0.34, 0.62, 0.22], [0.18, 0.4, 0.14]], speed: 2.4, up: 0.5, life: 1.3, size: 0.11, gravity: 0.25, drag: 2.5 },
  dust: { count: 9, colours: [[0.55, 0.45, 0.33], [0.46, 0.38, 0.28]], speed: 2.2, up: 0.7, life: 0.9, size: 0.16, gravity: 0.1, drag: 3, grow: 2 },
  grit: { count: 10, colours: [[0.86, 0.8, 0.6], [0.78, 0.71, 0.5]], speed: 3, up: 0.7, life: 0.6, size: 0.08, gravity: 1 },
  shards: { count: 12, colours: [[0.85, 0.95, 1], [0.7, 0.88, 0.95], [1, 1, 1]], speed: 4.5, up: 0.3, life: 0.7, size: 0.07, gravity: 1, glow: true },
  puff: { count: 6, colours: [[0.55, 0.08, 0.08], [0.4, 0.05, 0.05]], speed: 2, up: 0.5, life: 0.4, size: 0.08, gravity: 0.8 },
  chips: { count: 8, colours: [[0.6, 0.6, 0.6], [0.45, 0.45, 0.46], [0.75, 0.75, 0.73]], speed: 4, up: 0.5, life: 0.55, size: 0.08, gravity: 1 },
  splash: { count: 12, colours: [[0.6, 0.78, 1], [0.85, 0.93, 1]], speed: 3.5, up: 1.4, life: 0.6, size: 0.09, gravity: 1 },
  flakes: { count: 9, colours: [[1, 1, 1], [0.88, 0.93, 1]], speed: 2.5, up: 0.7, life: 0.7, size: 0.09, gravity: 0.5, drag: 2 },
  fluff: { count: 6, colours: [[0.95, 0.95, 0.95], [0.8, 0.8, 0.82]], speed: 1.6, up: 0.6, life: 0.9, size: 0.1, gravity: 0.15, drag: 3 },
  smoke: { count: 3, colours: [[0.12, 0.12, 0.12], [0.2, 0.19, 0.18], [0.07, 0.07, 0.07]], speed: 0.7, up: 0.2, life: 2.6, size: 0.4, gravity: -0.16, drag: 0.6, grow: 2.6, spread: 0.6 },
  hearts: { count: 6, colours: [[1, 0.3, 0.45], [1, 0.5, 0.6]], speed: 0.8, up: 1, life: 1, size: 0.14, gravity: -0.1, glow: true, spread: 0.4 },
  zap: { count: 7, colours: [[0.6, 0.9, 1], [1, 1, 1], [0.4, 0.7, 1]], speed: 3, life: 0.18, size: 0.08, gravity: 0, glow: true, spread: 0.2 },
}

const FIRE: Look = { count: 34, colours: [[1, 0.85, 0.35], [1, 0.55, 0.12], [1, 0.3, 0.05], [1, 1, 0.8]], speed: 9, up: 0.5, life: 0.45, size: 0.45, gravity: -0.1, drag: 4, grow: 1.8, glow: true, spread: 0.5 }
const BLAST_SMOKE: Look = { count: 22, colours: [[0.1, 0.1, 0.1], [0.22, 0.2, 0.18], [0.32, 0.3, 0.28]], speed: 3.5, up: 0.8, life: 2.2, size: 0.6, gravity: -0.12, drag: 1.6, grow: 2.4, spread: 0.8 }
const DEBRIS: Look = { count: 22, colours: [[0.3, 0.25, 0.2], [0.45, 0.42, 0.4], [0.2, 0.2, 0.2]], speed: 11, up: 1.2, life: 1.4, size: 0.12, gravity: 1 }
const FLASH: Look = { count: 14, colours: [[1, 0.95, 0.6], [1, 0.7, 0.2], [1, 1, 1]], speed: 5, life: 0.12, size: 0.3, gravity: 0, drag: 6, glow: true, spread: 0.15 }
const GUN_SMOKE: Look = { count: 8, colours: [[0.5, 0.5, 0.5], [0.35, 0.35, 0.35]], speed: 2.5, up: 0.3, life: 1.1, size: 0.35, gravity: -0.05, drag: 2.5, grow: 2.5, spread: 0.3 }

const VERTEX = `
attribute float size;
attribute vec4 tint;
uniform float scale;
varying vec4 vTint;
void main() {
  vTint = tint;
  vec4 seen = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * scale / max(0.1, -seen.z);
  gl_Position = projectionMatrix * seen;
}`

const FRAGMENT = `
varying vec4 vTint;
void main() {
  gl_FragColor = vTint;
}`

export class Effects {
  readonly object: THREE.Points
  /** How many effects have been shown, by name. For checking the game without eyes. */
  readonly shown: Partial<Record<FxName, number>> = {}
  /** The world spot the object sits at. Particles are placed from here, so their numbers stay small and exact. */
  anchor = { x: 0, y: 0, z: 0 }
  private alive = 0
  private readonly position = new Float32Array(MAX * 3)
  private readonly tint = new Float32Array(MAX * 4)
  private readonly size = new Float32Array(MAX)
  private readonly velocity = new Float32Array(MAX * 3)
  // age, life, gravity, drag, start size, growth, light
  private readonly facts = new Float32Array(MAX * 7)
  private readonly geometry = new THREE.BufferGeometry()
  private readonly material: THREE.ShaderMaterial
  /** 0 is night, 1 is full day. Smoke and dust are dimmed by it; sparks and fire are not. */
  daylight = 1

  constructor () {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3))
    this.geometry.setAttribute('tint', new THREE.BufferAttribute(this.tint, 4))
    this.geometry.setAttribute('size', new THREE.BufferAttribute(this.size, 1))
    this.geometry.setDrawRange(0, 0)
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { scale: { value: 600 } }, transparent: true, depthWrite: false })
    this.object = new THREE.Points(this.geometry, this.material)
    this.object.frustumCulled = false
    this.object.renderOrder = 5
    this.object.name = 'opencraft-effects'
  }

  get count () {
    return this.alive
  }

  private add (x: number, y: number, z: number, vx: number, vy: number, vz: number, look: Look, scale = 1, life = look.life) {
    if (this.alive >= MAX) return
    const index = this.alive++
    const [red, green, blue] = look.colours[Math.floor(Math.random() * look.colours.length)]
    const light = look.glow ? 1 : 0
    this.position.set([x - this.anchor.x, y - this.anchor.y, z - this.anchor.z], index * 3)
    this.velocity.set([vx, vy, vz], index * 3)
    this.tint.set([red, green, blue, 1], index * 4)
    this.size[index] = look.size * scale
    this.facts.set([0, life * (0.7 + Math.random() * 0.6), look.gravity ?? 1, look.drag ?? 0.4, look.size * scale, look.grow ?? 1, light], index * 7)
  }

  private burst (look: Look, x: number, y: number, z: number, power = 1, scale = 1) {
    const count = Math.max(1, Math.round(look.count * Math.min(2.5, power)))
    const spread = (look.spread ?? 0.05) * scale
    for (let made = 0; made < count; made++) {
      // A random direction, evenly spread over a ball.
      const turn = Math.random() * Math.PI * 2
      const rise = Math.random() * 2 - 1
      const flat = Math.sqrt(1 - rise * rise)
      const speed = look.speed * (0.3 + Math.random() * 0.7) * Math.sqrt(scale)
      this.add(
        x + Math.cos(turn) * flat * spread,
        y + rise * spread,
        z + Math.sin(turn) * flat * spread,
        Math.cos(turn) * flat * speed,
        rise * speed + (look.up ?? 0) * look.speed * 0.5,
        Math.sin(turn) * flat * speed,
        look,
        scale,
      )
    }
  }

  /** Shows what a signal looks like. */
  show ({ fx, power = 1, to, x, y, z }: Signal) {
    if (!fx) return
    this.shown[fx] = (this.shown[fx] ?? 0) + 1
    if (this.alive === 0) this.anchor = { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) }
    switch (fx) {
      case 'blast':
      case 'blast.big': {
        const scale = (fx === 'blast.big' ? 1.8 : 1) * Math.max(0.7, Math.min(1.6, power))
        this.burst(FIRE, x, y, z, scale, scale)
        this.burst(BLAST_SMOKE, x, y + 0.3, z, scale, scale)
        this.burst(DEBRIS, x, y, z, scale)
        break
      }
      case 'muzzle':
        this.burst(FLASH, x, y, z, power, power)
        this.burst(GUN_SMOKE, x, y, z, power)
        break
      case 'tracer': {
        if (!to) break
        // A dotted streak along the bullet's path, gone almost at once.
        const length = Math.hypot(to.x - x, to.y - y, to.z - z)
        const dots = Math.min(40, Math.ceil(length / 1.6))
        const look: Look = { count: 1, colours: [[1, 0.92, 0.55]], speed: 0, life: 0.07, size: 0.06 * power, gravity: 0, glow: true }
        for (let dot = 0; dot < dots; dot++) {
          const along = (dot + Math.random()) / dots
          this.add(x + (to.x - x) * along, y + (to.y - y) * along, z + (to.z - z) * along, 0, 0, 0, look, 1, 0.05 + along * 0.06)
        }
        break
      }
      default:
        this.burst(LOOKS[fx], x, y, z, power)
    }
  }

  /** Moves every particle on by `dt` seconds. `viewHeight` and `fov` keep their size right on any screen. */
  update (dt: number, viewHeight: number, fovDegrees: number) {
    const { facts, position, size, tint, velocity } = this
    this.material.uniforms.scale.value = viewHeight / (2 * Math.tan(fovDegrees * Math.PI / 360))
    let index = 0
    while (index < this.alive) {
      const fact = index * 7
      const age = facts[fact] + dt
      const life = facts[fact + 1]
      if (age >= life) {
        // Fill the gap with the last one.
        const last = --this.alive
        if (last !== index) {
          position.copyWithin(index * 3, last * 3, last * 3 + 3)
          velocity.copyWithin(index * 3, last * 3, last * 3 + 3)
          tint.copyWithin(index * 4, last * 4, last * 4 + 4)
          facts.copyWithin(fact, last * 7, last * 7 + 7)
          size[index] = size[last]
        }
        continue
      }
      facts[fact] = age
      const slow = Math.max(0, 1 - facts[fact + 3] * dt)
      const at = index * 3
      velocity[at] *= slow
      velocity[at + 1] = velocity[at + 1] * slow - 16 * facts[fact + 2] * dt
      velocity[at + 2] *= slow
      position[at] += velocity[at] * dt
      position[at + 1] += velocity[at + 1] * dt
      position[at + 2] += velocity[at + 2] * dt
      const done = age / life
      size[index] = facts[fact + 4] * (1 + (facts[fact + 5] - 1) * done)
      // Fades out over the last third of its life.
      tint[index * 4 + 3] = (done > 0.66 ? (1 - done) * 3 : 1) * (facts[fact + 6] === 1 ? 1 : 0.35 + 0.65 * this.daylight)
      index++
    }
    this.geometry.setDrawRange(0, this.alive)
    this.geometry.attributes.position.needsUpdate = true
    this.geometry.attributes.tint.needsUpdate = true
    this.geometry.attributes.size.needsUpdate = true
  }
}
