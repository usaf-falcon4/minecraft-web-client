// How a creature decides what to do each moment: stroll, chase, keep its distance, run away, light its fuse.
// Pure: it reads the creature, what it can see and the blocks around it, and answers with one plan.
import { Cell, clearLine, standingY, type Blocks, type Body } from './body'
import type { CreatureDef } from './catalog'

export interface Mind {
  mode: 'idle' | 'wander' | 'chase' | 'flee' | 'fuse'
  goalX: number
  goalY: number
  goalZ: number
  /** Seconds left of the current stroll, rest or panic. */
  timer: number
  /** Seconds until it may attack again. */
  cooldown: number
  /** Seconds the fuse has burned. */
  fuse: number
  /** Seconds it has pushed against a wall. */
  stuck: number
  /** Seconds left of stepping sideways around something, signed by side. */
  sidestep: number
  /** Who made a peaceful creature angry. */
  provokedBy?: number
  /** A guard's post. It does not chase further than `leash` from here. */
  post?: { x: number, z: number, leash: number }
  /** Stands its ground, like a guard on a tower: it turns and shoots but never walks. */
  rooted?: boolean
  /** Walks at full speed to its goal instead of strolling. */
  hurry?: boolean
}

export interface Target {
  id: number
  x: number
  y: number
  z: number
  height: number
}

export interface Plan {
  vx: number
  vy: number
  vz: number
  jump: boolean
  /** Degrees, Minecraft style: 0 looks south (+z), 90 looks west (-x). */
  yaw: number | undefined
  strike: boolean
  shoot: boolean
  explode: boolean
}

export type Random = () => number

export const newMind = (): Mind => ({ mode: 'idle', goalX: 0, goalY: 0, goalZ: 0, timer: 1, cooldown: 0, fuse: 0, stuck: 0, sidestep: 0 })

export const yawTowards = (dx: number, dz: number) => Math.atan2(-dx, dz) * 180 / Math.PI

const STROLL = 0.45
const PANIC = 1.5
const FUSE_START = 3
const FUSE_GIVE_UP = 6.5

/** A hit landed on this creature. Peaceful ones run, proud ones remember who did it. */
export const provoke = (def: CreatureDef, mind: Mind, body: Body, fromX: number, fromZ: number, attackerId: number | undefined) => {
  if (def.temper === 'passive' || !def.attack) {
    const dx = body.x - fromX
    const dz = body.z - fromZ
    const length = Math.hypot(dx, dz) || 1
    mind.mode = 'flee'
    mind.timer = 5
    mind.goalX = body.x + dx / length * 14
    mind.goalZ = body.z + dz / length * 14
    mind.goalY = body.y
    return
  }
  if (attackerId !== undefined) mind.provokedBy = attackerId
}

const pickStroll = (def: CreatureDef, mind: Mind, body: Body, blocks: Blocks, random: Random) => {
  const centreX = mind.post?.x ?? body.x
  const centreZ = mind.post?.z ?? body.z
  const reach = mind.post ? 5 : 8
  for (let attempt = 0; attempt < 4; attempt++) {
    const x = centreX + (random() * 2 - 1) * reach
    const z = centreZ + (random() * 2 - 1) * reach
    let { y } = body
    if (def.medium === 'water') {
      y = body.y + (random() * 2 - 1) * 3
      if (blocks.cell(Math.floor(x), Math.floor(y), Math.floor(z)) !== Cell.Water) continue
    } else if (def.medium === 'air') {
      const ground = standingY(blocks, x, body.y + 2, z, 14)
      y = ground === undefined ? body.y : ground + 2 + random() * 6
      if (blocks.cell(Math.floor(x), Math.floor(y), Math.floor(z)) !== Cell.Open) continue
    }
    mind.mode = 'wander'
    mind.goalX = x
    mind.goalY = y
    mind.goalZ = z
    mind.timer = 3 + random() * 4
    return
  }
  mind.mode = 'idle'
  mind.timer = 1 + random() * 2
}

/** True when the next step would walk a land animal off a cliff or into water or lava. */
const unsafeAhead = (body: Body, blocks: Blocks, dirX: number, dirZ: number) => {
  const reach = body.width / 2 + 0.7
  return standingY(blocks, body.x + dirX * reach, body.y + 1, body.z + dirZ * reach, 4) === undefined
}

/** One decision. `dt` is in seconds. Changes `mind`; the caller moves the body with the returned plan. */
export const think = (def: CreatureDef, mind: Mind, body: Body, target: Target | undefined, blocks: Blocks, dt: number, random: Random): Plan => {
  const plan: Plan = { vx: 0, vy: 0, vz: 0, jump: false, yaw: undefined, strike: false, shoot: false, explode: false }
  mind.cooldown = Math.max(0, mind.cooldown - dt)
  mind.timer -= dt
  const threeD = def.medium !== 'land' && (def.medium === 'air' || body.inWater)

  const head = (goalX: number, goalY: number, goalZ: number, speed: number) => {
    let dx = goalX - body.x
    let dz = goalZ - body.z
    const flat = Math.hypot(dx, dz)
    if (flat < 0.05) return flat
    dx /= flat
    dz /= flat
    plan.yaw = yawTowards(dx, dz)
    if (mind.sidestep !== 0) {
      // Walk around the thing in the way for a moment.
      const side = Math.sign(mind.sidestep)
      const turnedX = -dz * side
      dz = dx * side
      dx = turnedX
      mind.sidestep = Math.abs(mind.sidestep) <= dt ? 0 : mind.sidestep - side * dt
    }
    plan.vx = dx * speed
    plan.vz = dz * speed
    if (threeD) plan.vy = Math.max(-speed, Math.min(speed, (goalY - body.y) * 2))
    return flat
  }

  if (mind.mode === 'flee' && mind.timer > 0) {
    head(mind.goalX, mind.goalY, mind.goalZ, def.speed * PANIC)
  } else if (target && def.attack && (!mind.post || Math.hypot(target.x - mind.post.x, target.z - mind.post.z) <= mind.post.leash)) {
    const { attack } = def
    const dx = target.x - body.x
    const dz = target.z - body.z
    const flat = Math.hypot(dx, dz)
    const distance = Math.hypot(flat, target.y - body.y)
    if (mind.mode !== 'fuse') mind.mode = 'chase'
    plan.yaw = yawTowards(dx, dz)
    switch (attack.kind) {
      case 'melee': {
        const touch = attack.reach + (body.width + 0.6) / 2
        if (flat > touch * 0.7) head(target.x, target.y, target.z, def.speed)
        if (distance <= touch && Math.abs(target.y - body.y) < Math.max(body.height, target.height) + 0.5 && mind.cooldown <= 0) {
          plan.strike = true
          mind.cooldown = attack.cooldown
        }
        break
      }
      case 'ranged': {
        const eye = body.y + body.height * 0.85
        const sees = distance <= attack.range && clearLine(blocks, body.x, eye, body.z, target.x, target.y + target.height * 0.7, target.z)
        if (!sees) head(target.x, target.y, target.z, def.speed)
        else if (flat < 4) head(body.x - dx, body.y, body.z - dz, def.speed * 0.6)
        if (sees) {
          plan.yaw = yawTowards(dx, dz)
          if (mind.cooldown <= 0) {
            plan.shoot = true
            mind.cooldown = attack.cooldown
          }
        }
        break
      }
      case 'explode': {
        if (mind.mode === 'fuse') {
          mind.fuse += dt
          if (distance > FUSE_GIVE_UP) {
            mind.mode = 'chase'
            mind.fuse = 0
          } else if (mind.fuse >= attack.fuse) {
            plan.explode = true
          }
        } else if (distance <= FUSE_START) {
          mind.mode = 'fuse'
          mind.fuse = 0
        } else {
          head(target.x, target.y, target.z, def.speed)
        }
        break
      }
      // No default
    }
  } else {
    if (mind.mode === 'chase' || mind.mode === 'fuse' || mind.mode === 'flee') {
      mind.mode = 'idle'
      mind.timer = 0.5 + random()
      mind.fuse = 0
    }
    if (mind.timer <= 0) {
      if (mind.mode === 'wander' || random() < 0.35) {
        mind.mode = 'idle'
        mind.timer = 2 + random() * 5
      } else {
        pickStroll(def, mind, body, blocks, random)
      }
    }
    if (mind.mode === 'wander') {
      const left = head(mind.goalX, mind.goalY, mind.goalZ, def.speed * (mind.hurry ? 1 : STROLL))
      if (left < 0.4) mind.timer = 0
    }
  }

  if (mind.rooted) {
    plan.vx = 0
    plan.vy = 0
    plan.vz = 0
  }
  const moving = plan.vx !== 0 || plan.vz !== 0
  if (moving && def.medium === 'land') {
    const speed = Math.hypot(plan.vx, plan.vz)
    if (mind.mode !== 'chase' && unsafeAhead(body, blocks, plan.vx / speed, plan.vz / speed)) {
      plan.vx = 0
      plan.vz = 0
      mind.timer = 0
      if (mind.mode === 'wander') mind.mode = 'idle'
    } else if (body.blocked) {
      plan.jump = true
      mind.stuck += dt
      if (mind.stuck > 0.9) {
        mind.stuck = 0
        mind.sidestep = random() < 0.5 ? 0.8 : -0.8
      }
    } else {
      mind.stuck = Math.max(0, mind.stuck - dt * 0.5)
    }
  } else if (moving && body.blocked) {
    // Swimmers and flyers just pick somewhere else.
    mind.timer = 0
  }
  return plan
}
