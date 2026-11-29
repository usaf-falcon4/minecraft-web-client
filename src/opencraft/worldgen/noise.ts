// Repeatable random numbers and smooth noise for the OpenCraft world generator.
// Everything here depends only on its inputs, so the same seed always builds the same world.

/** Wraps a number into the signed 32-bit range, like the hashing below expects. */
export const int32 = (value: number) => Math.imul(value, 1)

/** Scrambles three whole numbers and a seed into an unsigned 32-bit number. */
export const hash3 = (seed: number, x: number, y: number, z: number) => {
  let h = seed ^ Math.imul(x, 0x85_EB_CA_6B) ^ Math.imul(y, 0xC2_B2_AE_35) ^ Math.imul(z, 0x27_D4_EB_2F)
  h = Math.imul(h ^ (h >>> 15), 0x2C_1B_3C_6D)
  h = Math.imul(h ^ (h >>> 12), 0x29_7A_2D_39)
  return (h ^ (h >>> 15)) >>> 0
}

export const hash2 = (seed: number, x: number, z: number) => hash3(seed, x, 0x5F_35_6B, z)

/** A number from 0 (included) to 1 (excluded) for a place in the world. */
export const chance2 = (seed: number, x: number, z: number) => hash2(seed, x, z) / 4_294_967_296

export const chance3 = (seed: number, x: number, y: number, z: number) => hash3(seed, x, y, z) / 4_294_967_296

/**
 * Older saves store the seed `n` as the pair [n, 0]. The server library now reads that pair as one 64-bit number, `n << 32`.
 * Returns `n` for such a seed, and nothing for any other value.
 */
export const legacySeed = (seed: unknown) => {
  if (typeof seed !== 'bigint' || seed === 0n || BigInt.asUintN(32, seed) !== 0n) return
  return Number(BigInt.asIntN(32, seed >> 32n))
}

/** Turns a text or number seed into a 32-bit number. */
export const toSeedNumber = (seed: unknown) => {
  // Older saves come back as `n << 32`. Any other bigint, 0 included, is hashed as text below: worlds made since
  // the server library switched to bigints were built that way. (An older save that drew exactly 0, about one in
  // two billion, cannot be told apart from a typed 0.)
  const old = legacySeed(seed)
  if (old !== undefined) return old
  if (typeof seed === 'number' && Number.isFinite(seed)) return int32(Math.trunc(seed))
  let h = 0x81_1C_9D_C5
  for (const char of String(seed)) h = Math.imul(h ^ (char.codePointAt(0) ?? 0), 0x01_00_01_93)
  return int32(h)
}

/** A stream of repeatable random numbers from 0 to 1. */
export const randomStream = (seed: number) => {
  let state = int32(seed)
  return () => {
    state = int32(state + 0x6D_2B_79_F5)
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export const clamp = (value: number, low: number, high: number) => (value < low ? low : Math.min(value, high))

/** 0 below `low`, 1 above `high`, and a smooth ramp between. */
export const smoothstep = (low: number, high: number, value: number) => {
  const t = clamp((value - low) / (high - low), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Classic gradient ("Perlin") noise. Values run from about -1 to 1. */
export class Noise {
  private readonly perm = new Uint8Array(512)

  constructor (seed: number) {
    const random = randomStream(seed)
    const order = new Uint8Array(256)
    for (let i = 0; i < 256; i++) order[i] = i
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      const swap = order[i]
      order[i] = order[j]
      order[j] = swap
    }
    for (let i = 0; i < 512; i++) this.perm[i] = order[i & 255]
  }

  noise2 (x: number, y: number) {
    const { perm } = this
    const floorX = Math.floor(x)
    const floorY = Math.floor(y)
    const cellX = floorX & 255
    const cellY = floorY & 255
    const fx = x - floorX
    const fy = y - floorY
    const u = fade(fx)
    const v = fade(fy)
    const a = perm[cellX] + cellY
    const b = perm[cellX + 1] + cellY
    const n00 = grad2(perm[a], fx, fy)
    const n10 = grad2(perm[b], fx - 1, fy)
    const n01 = grad2(perm[a + 1], fx, fy - 1)
    const n11 = grad2(perm[b + 1], fx - 1, fy - 1)
    return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v) * 1.5
  }

  noise3 (x: number, y: number, z: number) {
    const { perm } = this
    const floorX = Math.floor(x)
    const floorY = Math.floor(y)
    const floorZ = Math.floor(z)
    const cellX = floorX & 255
    const cellY = floorY & 255
    const cellZ = floorZ & 255
    const fx = x - floorX
    const fy = y - floorY
    const fz = z - floorZ
    const u = fade(fx)
    const v = fade(fy)
    const w = fade(fz)
    const a = perm[cellX] + cellY
    const aa = perm[a] + cellZ
    const ab = perm[a + 1] + cellZ
    const b = perm[cellX + 1] + cellY
    const ba = perm[b] + cellZ
    const bb = perm[b + 1] + cellZ
    return lerp(
      lerp(
        lerp(grad3(perm[aa], fx, fy, fz), grad3(perm[ba], fx - 1, fy, fz), u),
        lerp(grad3(perm[ab], fx, fy - 1, fz), grad3(perm[bb], fx - 1, fy - 1, fz), u),
        v
      ),
      lerp(
        lerp(grad3(perm[aa + 1], fx, fy, fz - 1), grad3(perm[ba + 1], fx - 1, fy, fz - 1), u),
        lerp(grad3(perm[ab + 1], fx, fy - 1, fz - 1), grad3(perm[bb + 1], fx - 1, fy - 1, fz - 1), u),
        v
      ),
      w
    )
  }

  /** Several layers of noise added together: broad shapes plus finer detail. Values run from about -1 to 1. */
  fbm2 (x: number, y: number, octaves: number) {
    let total = 0
    let amplitude = 1
    let range = 0
    for (let i = 0; i < octaves; i++) {
      total += this.noise2(x, y) * amplitude
      range += amplitude
      amplitude *= 0.5
      x = x * 2 + 17.3
      y = y * 2 - 9.1
    }
    return total / range
  }
}

const grad2 = (hash: number, x: number, y: number) => {
  switch (hash & 7) {
    case 0: return x + y
    case 1: return x - y
    case 2: return -x + y
    case 3: return -x - y
    case 4: return x
    case 5: return -x
    case 6: return y
    default: return -y
  }
}

const grad3 = (hash: number, x: number, y: number, z: number) => {
  const h = hash & 15
  const u = h < 8 ? x : y
  const v = h < 4 ? y : (h === 12 || h === 14 ? x : z)
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v)
}
