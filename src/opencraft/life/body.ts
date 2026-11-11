// How a creature's body moves through blocks: gravity, walls, floors, water and jumping.
// Pure maths over a tiny view of the world, so it runs the same in tests and in the game.
import type { Medium } from './catalog'

/** What fills one block, as far as a body cares. Harm = hurts to touch: cactus, fire, magma, berry bushes. */
export const Cell = { Open: 0, Solid: 1, Water: 2, Lava: 3, Harm: 4 } as const
export type CellKind = typeof Cell[keyof typeof Cell]

export interface Blocks {
  /** What fills the block at these whole-number coordinates. Unknown places count as solid. */
  cell (x: number, y: number, z: number): CellKind
}

export interface Body {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  width: number
  height: number
  onGround: boolean
  inWater: boolean
  inLava: boolean
  /** The water or lava reaches its chest, so it floats instead of wading. */
  deep: boolean
  /** A wall stopped it this step. */
  blocked: boolean
  /** It is touching something that hurts. */
  touchingHarm: boolean
  /** The highest it has been since it last stood on something, for fall damage. */
  fallFrom: number
}

export const GRAVITY = 30
export const JUMP_SPEED = 9
const TERMINAL = 50
const SKIN = 0.001

export const newBody = (x: number, y: number, z: number, width: number, height: number): Body => ({
  x, y, z, vx: 0, vy: 0, vz: 0, width, height, onGround: false, inWater: false, inLava: false, deep: false, blocked: false, touchingHarm: false, fallFrom: y,
})

/** True when a body of this size at this spot would be inside a solid block. */
export const collides = (blocks: Blocks, x: number, y: number, z: number, width: number, height: number) => {
  const half = width / 2
  const minX = Math.floor(x - half + SKIN)
  const maxX = Math.floor(x + half - SKIN)
  const minY = Math.floor(y + SKIN)
  const maxY = Math.floor(y + height - SKIN)
  const minZ = Math.floor(z - half + SKIN)
  const maxZ = Math.floor(z + half - SKIN)
  for (let by = minY; by <= maxY; by++) {
    for (let bz = minZ; bz <= maxZ; bz++) {
      for (let bx = minX; bx <= maxX; bx++) {
        if (blocks.cell(bx, by, bz) === Cell.Solid) return true
      }
    }
  }
  return false
}

const feel = (body: Body, blocks: Blocks) => {
  const feet = blocks.cell(Math.floor(body.x), Math.floor(body.y + 0.1), Math.floor(body.z))
  const chest = blocks.cell(Math.floor(body.x), Math.floor(body.y + Math.min(body.height * 0.6, 1.1)), Math.floor(body.z))
  body.inWater = feet === Cell.Water || chest === Cell.Water
  body.deep = chest === Cell.Water || chest === Cell.Lava
  body.inLava = feet === Cell.Lava || chest === Cell.Lava
  body.touchingHarm = feet === Cell.Harm || chest === Cell.Harm
    || blocks.cell(Math.floor(body.x), Math.floor(body.y - 0.1), Math.floor(body.z)) === Cell.Harm
}

/**
 * Moves a body forward by `dt` seconds. Returns how far it fell if it just landed, otherwise 0.
 * `vx` and `vz` are what the creature wants; the body keeps `vy` itself.
 */
export const stepBody = (body: Body, blocks: Blocks, dt: number, medium: Medium) => {
  feel(body, blocks)
  const swims = medium === 'water' && body.inWater
  const flies = medium === 'air'
  if (!swims && !flies) {
    if (body.deep) {
      // Land animals bob up and paddle, chest-deep.
      body.vy = Math.max(Math.min(body.vy + 16 * dt, 2.2), -3)
    } else if (body.inWater || body.inLava) {
      body.vy = Math.max(body.vy - 6 * dt, -1.5)
    } else {
      body.vy = Math.max(body.vy - GRAVITY * dt, -TERMINAL)
    }
  }

  body.blocked = false
  const nextX = body.x + body.vx * dt
  if (collides(blocks, nextX, body.y, body.z, body.width, body.height)) {
    body.blocked = true
  } else {
    body.x = nextX
  }
  const nextZ = body.z + body.vz * dt
  if (collides(blocks, body.x, body.y, nextZ, body.width, body.height)) {
    body.blocked = true
  } else {
    body.z = nextZ
  }

  let landed = 0
  const nextY = body.y + body.vy * dt
  if (collides(blocks, body.x, nextY, body.z, body.width, body.height)) {
    if (body.vy < 0) {
      body.y = Math.floor(nextY + SKIN) + 1
      if (!body.onGround) landed = Math.max(0, body.fallFrom - body.y)
      body.onGround = true
      body.fallFrom = body.y
    }
    body.vy = 0
  } else {
    body.y = nextY
    body.onGround = false
    if (swims || flies || body.inWater || body.inLava) body.fallFrom = body.y
    else body.fallFrom = Math.max(body.fallFrom, body.y)
  }
  // A fish that leaves the water drops back in.
  if (medium === 'water' && !body.inWater) body.vy = Math.max(body.vy - GRAVITY * dt, -TERMINAL)
  return landed
}

/** Jumps if it is standing on something (or paddling). */
export const jump = (body: Body) => {
  if (body.onGround || body.inWater) {
    body.vy = body.inWater ? 5 : JUMP_SPEED
    body.onGround = false
  }
}

/** The y of the first open block above solid ground at this column, looking down from `fromY`. Undefined when there is none close. */
export const standingY = (blocks: Blocks, x: number, fromY: number, z: number, reach = 6) => {
  const bx = Math.floor(x)
  const bz = Math.floor(z)
  let y = Math.floor(fromY)
  for (let step = 0; step <= reach; step++, y--) {
    const here = blocks.cell(bx, y, bz)
    if (here === Cell.Solid) return blocks.cell(bx, y + 1, bz) === Cell.Solid ? undefined : y + 1
    if (here !== Cell.Open) return undefined
  }
  return undefined
}

/** True when nothing solid lies on the straight line between two points. */
export const clearLine = (blocks: Blocks, ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
  const dx = bx - ax
  const dy = by - ay
  const dz = bz - az
  const steps = Math.ceil(Math.hypot(dx, dy, dz) * 2)
  for (let step = 1; step < steps; step++) {
    const t = step / steps
    if (blocks.cell(Math.floor(ax + dx * t), Math.floor(ay + dy * t), Math.floor(az + dz * t)) === Cell.Solid) return false
  }
  return true
}

/** How far along a ray the first solid block is, and which block. Undefined when nothing solid lies within `max`. */
export const raycastBlocks = (blocks: Blocks, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number) => {
  let x = Math.floor(ox)
  let y = Math.floor(oy)
  let z = Math.floor(oz)
  const stepX = dx > 0 ? 1 : -1
  const stepY = dy > 0 ? 1 : -1
  const stepZ = dz > 0 ? 1 : -1
  const deltaX = dx === 0 ? Number.POSITIVE_INFINITY : Math.abs(1 / dx)
  const deltaY = dy === 0 ? Number.POSITIVE_INFINITY : Math.abs(1 / dy)
  const deltaZ = dz === 0 ? Number.POSITIVE_INFINITY : Math.abs(1 / dz)
  let nextX = dx === 0 ? Number.POSITIVE_INFINITY : (dx > 0 ? x + 1 - ox : ox - x) * deltaX
  let nextY = dy === 0 ? Number.POSITIVE_INFINITY : (dy > 0 ? y + 1 - oy : oy - y) * deltaY
  let nextZ = dz === 0 ? Number.POSITIVE_INFINITY : (dz > 0 ? z + 1 - oz : oz - z) * deltaZ
  let t = 0
  // Walks from block to block along the ray, always crossing the nearest wall next.
  for (let guard = 0; guard < 600 && t <= max; guard++) {
    if (blocks.cell(x, y, z) === Cell.Solid) return { t, x, y, z }
    if (nextX <= nextY && nextX <= nextZ) {
      t = nextX
      nextX += deltaX
      x += stepX
    } else if (nextY <= nextZ) {
      t = nextY
      nextY += deltaY
      y += stepY
    } else {
      t = nextZ
      nextZ += deltaZ
      z += stepZ
    }
  }
  return undefined
}

/** How far along a ray it enters a box, or undefined when it misses. A ray that starts inside counts as 0. */
export const rayBox = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number) => {
  let near = 0
  let far = Number.POSITIVE_INFINITY
  const axes = [[ox, dx, minX, maxX], [oy, dy, minY, maxY], [oz, dz, minZ, maxZ]]
  for (const [origin, direction, min, max] of axes) {
    if (direction === 0) {
      if (origin < min || origin > max) return undefined
      continue
    }
    const a = (min - origin) / direction
    const b = (max - origin) / direction
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
    if (near > far) return undefined
  }
  return near
}
