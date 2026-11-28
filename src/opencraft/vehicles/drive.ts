// How a vehicle moves: engine, gears, steering, climbing, falling, bumping into things, and aiming its gun.
// Pure rules: give it the blocks and the driver's controls and it works out the next twentieth of a second.
import { Cell, type Blocks } from '../life/body'
import type { VehicleDef } from './catalog'

export type EngineState = 'off' | 'starting' | 'running'

export interface Controls {
  /** 1 is full ahead, -1 is full reverse. */
  throttle: number
  /** 1 is hard left, -1 is hard right. */
  steer: number
  brake: boolean
  /** The spot the gunner is looking at. */
  aim?: { x: number, y: number, z: number }
  /** Main gun. */
  fire: boolean
  /** Machine gun. */
  gun: boolean
}

export interface Vehicle {
  def: VehicleDef
  x: number
  y: number
  z: number
  /** Which way the nose points, the way the game counts it: 0 is north, turning left counts up. In radians. */
  heading: number
  /** Blocks per second along the nose. Negative is backwards. */
  speed: number
  vy: number
  onGround: boolean
  /** The height to draw it at: follows `y`, but climbs a step smoothly instead of popping up. */
  lift: number
  engine: EngineState
  engineTimer: number
  gear: number
  /** 0 is ticking over, 1 is flat out. */
  rpm: number
  /** How hard the engine is working, 0 to 1. Changes its tone, not its note. */
  load: number
  /** Seconds left of a gear change, when the engine is let go for a moment. */
  shift: number
  /** Speed when the brakes went on. 0 when not braking. */
  brakingFrom: number
  turretYaw: number
  gunPitch: number
  reload: number
  gunTimer: number
  /** 1 just after the main gun fires, fading to 0: how far the barrel is kicked back. */
  recoil: number
  /** Nose up and lean, for drawing it on slopes. */
  pitch: number
  roll: number
  controls: Controls
}

export type DriveEvent =
  | { type: 'engine.start' | 'engine.running' | 'engine.stop' }
  | { type: 'gear', gear: number, up: boolean }
  /** The brakes bite at speed. */
  | { type: 'brake', from: number }
  /** It comes to rest. `from` is how fast it was braking from; 0 when it just rolled to a stop. */
  | { type: 'halt', from: number }
  | { type: 'bump', power: number }
  | { type: 'land', drop: number }
  | { type: 'crush', x: number, y: number, z: number }
  | { type: 'cannon' | 'gun', x: number, y: number, z: number, dx: number, dy: number, dz: number }

/** Blocks, plus which solid ones a heavy vehicle may drive straight through (leaves and bushes). */
export interface Terrain extends Blocks {
  soft? (x: number, y: number, z: number): boolean
}

const GRAVITY = 24
const MIN_GUN_PITCH = -0.17
const MAX_GUN_PITCH = 0.5
const SHELL_GRAVITY = 10

export const idleControls = (): Controls => ({ throttle: 0, steer: 0, brake: false, fire: false, gun: false })

export const newVehicle = (def: VehicleDef, x: number, y: number, z: number, heading = 0): Vehicle => ({
  def,
  x,
  y,
  z,
  heading,
  speed: 0,
  vy: 0,
  onGround: true,
  lift: y,
  engine: 'off',
  engineTimer: 0,
  gear: 0,
  rpm: 0,
  load: 0,
  shift: 0,
  brakingFrom: 0,
  turretYaw: heading,
  gunPitch: 0,
  reload: 0,
  gunTimer: 0,
  recoil: 0,
  pitch: 0,
  roll: 0,
  controls: idleControls(),
})

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const approach = (value: number, target: number, step: number) => (value < target ? Math.min(target, value + step) : Math.max(target, value - step))

/** The shortest way round from one angle to another, between -pi and pi. */
export const angleBetween = (from: number, to: number) => {
  let turn = (to - from) % (Math.PI * 2)
  if (turn > Math.PI) turn -= Math.PI * 2
  else if (turn < -Math.PI) turn += Math.PI * 2
  return turn
}

/** The heading that looks from the origin along (dx, dz). */
export const headingTowards = (dx: number, dz: number) => Math.atan2(-dx, -dz)

/** Throttle and steering that drive toward a spot. `arrived` means stop and hold. */
export const driveOrder = (heading: number, x: number, z: number, goalX: number, goalZ: number) => {
  const dx = goalX - x
  const dz = goalZ - z
  if (Math.hypot(dx, dz) < 5) return { throttle: 0, steer: 0, brake: true, arrived: true }
  const turn = angleBetween(heading, headingTowards(dx, dz))
  return {
    throttle: Math.abs(turn) < 0.7 ? 1 : 0.4,
    steer: Math.max(-1, Math.min(1, turn * 1.2)),
    brake: false,
    arrived: false,
  }
}

/** Where the gun points, as a direction. */
export const gunDirection = (vehicle: Vehicle) => {
  const cos = Math.cos(vehicle.gunPitch)
  return { dx: -Math.sin(vehicle.turretYaw) * cos, dy: Math.sin(vehicle.gunPitch), dz: -Math.cos(vehicle.turretYaw) * cos }
}

/** Sample points across the hull, about a block apart, as [across, along] from the middle. */
const footprints = new WeakMap<VehicleDef, Array<[number, number]>>()
const footprint = (def: VehicleDef) => {
  let points = footprints.get(def)
  if (!points) {
    points = []
    const halfWidth = def.width / 2 - 0.1
    const halfLength = def.length / 2 - 0.1
    const across = Math.max(2, Math.ceil(def.width) + 1)
    const along = Math.max(2, Math.ceil(def.length) + 1)
    for (let a = 0; a < across; a++) {
      for (let l = 0; l < along; l++) points.push([-halfWidth + 2 * halfWidth * a / (across - 1), -halfLength + 2 * halfLength * l / (along - 1)])
    }
    footprints.set(def, points)
  }
  return points
}

interface Footing {
  blocked: boolean
  /** The water here is deeper than a puddle. A boat can sit on it. A tank falls through it. */
  deep: boolean
  /** The height the hull would rest at. */
  ground: number
  /** The lowest ground under any part of the hull. */
  low: number
  front: number
  back: number
  left: number
  right: number
  crushed: Array<[number, number, number]>
}

/** Looks at the ground and the walls under and around the hull, if it stood at this spot facing this way. */
const footingAt = (vehicle: Vehicle, terrain: Terrain, x: number, z: number, heading: number): Footing => {
  const { def, y } = vehicle
  const sin = Math.sin(heading)
  const cos = Math.cos(heading)
  const feet = Math.floor(y + 0.001)
  const head = Math.floor(y + def.height - 0.05)
  const crushed: Array<[number, number, number]> = []
  const solidAt = (bx: number, by: number, bz: number) => {
    if (terrain.cell(bx, by, bz) !== Cell.Solid) return false
    if (def.crushes && terrain.soft?.(bx, by, bz)) {
      if (!crushed.some(([cx, cy, cz]) => cx === bx && cy === by && cz === bz)) crushed.push([bx, by, bz])
      return false
    }
    return true
  }
  const footing: Footing = { blocked: false, deep: false, ground: Number.NEGATIVE_INFINITY, low: Number.POSITIVE_INFINITY, front: 0, back: 0, left: 0, right: 0, crushed }
  let frontCount = 0
  let backCount = 0
  let leftCount = 0
  let rightCount = 0
  const columns: Array<[number, number]> = []
  for (const [across, along] of footprint(def)) {
    // Forward is (-sin, -cos); right of that is (cos, -sin).
    const bx = Math.floor(x - sin * along + cos * across)
    const bz = Math.floor(z - cos * along - sin * across)
    columns.push([bx, bz])
    for (let by = feet + 1; by <= head; by++) {
      if (solidAt(bx, by, bz)) {
        footing.blocked = true
        return footing
      }
    }
    // Far enough to reach the bottom of a lake under a hill, not only the next step.
    const reach = 48
    let ground = feet - reach
    if (solidAt(bx, feet, bz)) {
      ground = feet + 1
    } else {
      for (let by = feet - 1; by >= feet - reach; by--) {
        if (solidAt(bx, by, bz)) {
          ground = by + 1
          break
        }
      }
    }
    // A boat sits on the water. A tank or a car falls through it and rests on the bottom.
    if (def.drive === 'hull') {
      let top = Math.min(ground, feet)
      const limit = feet + 4
      while (top < limit && terrain.cell(bx, top, bz) === Cell.Water) top++
      if (terrain.cell(bx, top - 1, bz) === Cell.Water) ground = top
    } else if (terrain.cell(bx, ground, bz) === Cell.Water && terrain.cell(bx, ground + 1, bz) === Cell.Water) {
      footing.deep = true
    }
    if (ground > footing.ground) footing.ground = ground
    if (ground < footing.low) footing.low = ground
    if (along > 0.5) {
      footing.front += ground
      frontCount++
    } else if (along < -0.5) {
      footing.back += ground
      backCount++
    }
    if (across > 0.5) {
      footing.right += ground
      rightCount++
    } else if (across < -0.5) {
      footing.left += ground
      leftCount++
    }
  }
  footing.front /= frontCount || 1
  footing.back /= backCount || 1
  footing.left /= leftCount || 1
  footing.right /= rightCount || 1
  if (footing.ground > y + 0.001) {
    // Stepping up one block: the roof needs room one block higher too.
    const top = Math.floor(footing.ground + def.height - 0.05)
    for (const [bx, bz] of columns) {
      if (top > head && solidAt(bx, top, bz)) {
        footing.blocked = true
        return footing
      }
    }
  }
  return footing
}

/**
 * Could this vehicle be parked here? Returns the height it would rest at, or undefined when something is in the way,
 * the ground is too steep, or the spot is a lake. `y` is a first guess at the ground height.
 */
export const restingHeight = (def: VehicleDef, terrain: Terrain, x: number, y: number, z: number, heading: number) => {
  const vehicle = newVehicle(def, x, y, z, heading)
  // Settle onto the ground, as it would if it were dropped there.
  for (let settle = 0; settle < 3; settle++) {
    const footing = footingAt(vehicle, terrain, x, z, heading)
    if (footing.blocked || footing.deep || footing.ground - vehicle.y > 1 || vehicle.y - footing.ground > 4) return undefined
    // Level ground only: no corner hanging off a ledge, a tree top or the edge of a pit.
    if (footing.ground === vehicle.y) return footing.ground - footing.low <= 1 ? vehicle.y : undefined
    vehicle.y = footing.ground
  }
  return undefined
}

const stepEngine = (vehicle: Vehicle, crewed: boolean, dt: number, events: DriveEvent[]) => {
  const { def } = vehicle
  if (crewed && vehicle.engine === 'off') {
    vehicle.engine = 'starting'
    vehicle.engineTimer = def.engine.startSeconds
    events.push({ type: 'engine.start' })
  } else if (!crewed && vehicle.engine !== 'off') {
    vehicle.engine = 'off'
    events.push({ type: 'engine.stop' })
  } else if (vehicle.engine === 'starting') {
    vehicle.engineTimer -= dt
    if (vehicle.engineTimer <= 0) {
      vehicle.engine = 'running'
      events.push({ type: 'engine.running' })
    }
  }
}

/** Works out the gear and how fast the engine is turning, from the road speed and the driver's foot. */
const stepGearbox = (vehicle: Vehicle, pushing: boolean, dt: number, events: DriveEvent[]) => {
  const { def } = vehicle
  const { gears } = def.engine
  if (vehicle.engine !== 'running') {
    // The starter spins it a little; switched off, it runs down.
    vehicle.rpm = approach(vehicle.rpm, vehicle.engine === 'starting' ? 0.08 : 0, dt * 1.5)
    vehicle.load = approach(vehicle.load, 0, dt * 4)
    vehicle.gear = 0
    vehicle.shift = 0
    return
  }
  let within: number
  if (vehicle.speed < -0.05) {
    vehicle.gear = 0
    within = Math.min(1, -vehicle.speed / def.reverseSpeed)
  } else {
    const share = vehicle.speed / def.topSpeed
    const top = gears[vehicle.gear]
    const bottom = vehicle.gear > 0 ? gears[vehicle.gear - 1] : 0
    if (vehicle.shift > 0) {
      vehicle.shift -= dt
    } else if (pushing && vehicle.gear < gears.length - 1 && share > top * 0.97) {
      vehicle.gear++
      vehicle.shift = 0.26
      events.push({ type: 'gear', gear: vehicle.gear, up: true })
    } else if (vehicle.gear > 0 && share < bottom * 0.8) {
      vehicle.gear--
      vehicle.shift = 0.16
      events.push({ type: 'gear', gear: vehicle.gear, up: false })
    }
    // Each gear starts a little below where the last one ended, so the note drops at every change and climbs again.
    const from = (vehicle.gear > 0 ? gears[vehicle.gear - 1] : 0) * 0.55
    within = clamp((share - from) / (gears[vehicle.gear] - from), 0, 1)
  }
  const working = pushing && vehicle.shift <= 0
  const target = working ? Math.max(0.28, 0.16 + 0.84 * within) : Math.abs(vehicle.speed) > 0.3 ? 0.08 + 0.7 * within : 0
  vehicle.rpm = approach(vehicle.rpm, target, dt * (target > vehicle.rpm ? 2.6 : 3.4))
  vehicle.load = approach(vehicle.load, working ? 1 : 0.12, dt * 5)
}

const stepGun = (vehicle: Vehicle, dt: number, random: () => number, events: DriveEvent[]) => {
  const { controls, def } = vehicle
  const originY = vehicle.y + def.turret.up
  if (controls.aim) {
    const dx = controls.aim.x - vehicle.x
    const dy = controls.aim.y - originY
    const dz = controls.aim.z - vehicle.z
    const flat = Math.hypot(dx, dz)
    if (flat > 0.5) {
      vehicle.turretYaw += clamp(angleBetween(vehicle.turretYaw, headingTowards(dx, dz)), -def.turret.traverse * dt, def.turret.traverse * dt)
      // A shell drops as it flies, so the barrel is raised a little for far targets.
      const lob = def.cannon ? Math.asin(clamp(SHELL_GRAVITY * flat / def.cannon.speed ** 2, -1, 1)) / 2 : 0
      vehicle.gunPitch = approach(vehicle.gunPitch, clamp(Math.atan2(dy, flat) + lob, MIN_GUN_PITCH, MAX_GUN_PITCH), dt * 1.4)
    }
  }
  vehicle.reload = Math.max(0, vehicle.reload - dt)
  vehicle.gunTimer = Math.max(0, vehicle.gunTimer - dt)
  vehicle.recoil = Math.max(0, vehicle.recoil - dt * 2.5)
  const direction = gunDirection(vehicle)
  const muzzle = (length: number) => ({ x: vehicle.x + direction.dx * length, y: originY + direction.dy * length, z: vehicle.z + direction.dz * length })
  if (controls.fire && def.cannon && vehicle.reload <= 0) {
    vehicle.reload = def.cannon.reload
    vehicle.recoil = 1
    events.push({ type: 'cannon', ...muzzle(def.turret.barrel), ...direction })
  }
  if (def.machineGun && vehicle.gunTimer <= 0 && (controls.gun || (controls.fire && !def.cannon))) {
    vehicle.gunTimer = 1 / def.machineGun.perSecond
    const spread = () => (random() - 0.5) * 0.03
    events.push({ type: 'gun', ...muzzle(def.cannon ? 1.6 : def.turret.barrel), dx: direction.dx + spread(), dy: direction.dy + spread(), dz: direction.dz + spread() })
  }
}

/**
 * Moves a vehicle one step of `dt` seconds. `crewed` says someone is at the wheel, which starts the engine.
 * Returns what happened, for sounds and for the things that need the world (firing, crushing).
 */
/** An aircraft climbs once it is moving, levels off, and falls when the engine is off. */
const fly = (vehicle: Vehicle, terrain: Terrain, dt: number, running: boolean, turn: number, events: DriveEvent[]) => {
  const { def } = vehicle
  let air = 0
  const bx = Math.floor(vehicle.x)
  const bz = Math.floor(vehicle.z)
  for (let below = 1; below <= 16; below++) {
    if (terrain.cell(bx, Math.floor(vehicle.y) - below, bz) === Cell.Solid) break
    air++
  }
  if (!running) vehicle.vy -= GRAVITY * dt
  else if (Math.abs(vehicle.speed) > 6 && air < 12) vehicle.vy = 7
  else vehicle.vy = approach(vehicle.vy, 0, 30 * dt)

  const heading = vehicle.heading + turn
  const step = vehicle.speed * dt
  let x = vehicle.x - Math.sin(heading) * step
  let z = vehicle.z - Math.cos(heading) * step
  let y = vehicle.y + vehicle.vy * dt
  const blocked = terrain.cell(Math.floor(x), Math.floor(y), Math.floor(z)) === Cell.Solid
    || terrain.cell(Math.floor(x), Math.floor(y) + 1, Math.floor(z)) === Cell.Solid
  if (blocked) {
    if (vehicle.vy < 0) {
      const drop = -vehicle.vy
      vehicle.vy = 0
      vehicle.speed = 0
      vehicle.onGround = true
      y = Math.floor(y) + 1
      if (drop > 6) events.push({ type: 'land', drop })
    } else {
      vehicle.speed *= 0.2
      x = vehicle.x
      z = vehicle.z
      y = vehicle.y
    }
  } else {
    vehicle.onGround = air === 0
  }
  vehicle.x = x
  vehicle.y = y
  vehicle.z = z
  vehicle.heading = heading
  vehicle.lift = y
  vehicle.pitch = approach(vehicle.pitch, clamp(vehicle.vy / 20, -0.4, 0.35), dt * 2)
}

export const stepVehicle = (vehicle: Vehicle, terrain: Terrain, dt: number, crewed: boolean, random: () => number = Math.random): DriveEvent[] => {
  const events: DriveEvent[] = []
  const { controls, def } = vehicle
  stepEngine(vehicle, crewed, dt, events)
  const running = vehicle.engine === 'running'
  const throttle = running ? clamp(controls.throttle, -1, 1) : 0
  const before = vehicle.speed
  const moving = Math.abs(before) > 0.05
  // Pulling the stick against the way it rolls is braking, not driving.
  const against = throttle !== 0 && moving && Math.sign(throttle) !== Math.sign(before)
  const braking = controls.brake || against
  const pushing = throttle !== 0 && !braking

  if (braking) {
    if (vehicle.brakingFrom === 0 && Math.abs(before) > def.topSpeed * 0.3) events.push({ type: 'brake', from: Math.abs(before) })
    if (vehicle.brakingFrom === 0) vehicle.brakingFrom = Math.max(0.01, Math.abs(before))
    vehicle.speed = approach(before, 0, def.brake * dt)
  } else if (pushing && vehicle.shift <= 0) {
    const limit = throttle > 0 ? def.topSpeed * throttle : def.reverseSpeed * throttle
    // Strong off the line, weaker near the top.
    const pull = def.accel * (1 - 0.6 * Math.abs(before) / def.topSpeed)
    vehicle.speed = approach(before, limit, pull * dt)
  } else if (!pushing) {
    vehicle.speed = approach(before, 0, def.coast * dt)
  }
  if (moving && Math.abs(vehicle.speed) <= 0.05) {
    vehicle.speed = 0
    events.push({ type: 'halt', from: braking ? vehicle.brakingFrom : 0 })
  }
  if (!braking || vehicle.speed === 0) vehicle.brakingFrom = 0
  // In the water the hull is heavy: it can still creep, but it does not skip across the top.
  if (def.drive !== 'air' && def.drive !== 'hull') {
    const wet = terrain.cell(Math.floor(vehicle.x), Math.floor(vehicle.y + 0.4), Math.floor(vehicle.z)) === Cell.Water
    if (wet) {
      const crawl = def.topSpeed * 0.28
      if (vehicle.speed > crawl) vehicle.speed = approach(vehicle.speed, crawl, def.brake * dt)
      else if (vehicle.speed < -crawl) vehicle.speed = approach(vehicle.speed, -crawl, def.brake * dt)
    }
  }

  stepGearbox(vehicle, pushing, dt, events)

  // Steering. Tracks can spin on the spot; wheels only turn while rolling, and the other way in reverse.
  const steer = clamp(controls.steer, -1, 1)
  let turn = 0
  if (steer !== 0) {
    if (def.drive === 'tracks') turn = running ? steer * def.turnRate * dt * (vehicle.speed < -0.5 ? -1 : 1) : 0
    else turn = steer * def.turnRate * dt * clamp(vehicle.speed / 4, -1, 1)
  }

  const forward = vehicle.speed * dt
  if (def.drive === 'air') {
    fly(vehicle, terrain, dt, running, turn, events)
    stepGun(vehicle, dt, random, events)
    return events
  }
  if (forward !== 0 || turn !== 0 || !vehicle.onGround) {
    let heading = vehicle.heading + turn
    let x = vehicle.x - Math.sin(heading) * forward
    let z = vehicle.z - Math.cos(heading) * forward
    let footing = footingAt(vehicle, terrain, x, z, heading)
    if (footing.blocked && forward !== 0) {
      // Something is in the way: stop dead, but still let it turn.
      if (Math.abs(vehicle.speed) > 1.5) events.push({ type: 'bump', power: Math.min(1, Math.abs(vehicle.speed) / def.topSpeed) })
      vehicle.speed = 0
      vehicle.brakingFrom = 0
      x = vehicle.x
      z = vehicle.z
      footing = footingAt(vehicle, terrain, x, z, heading)
    }
    if (footing.blocked) {
      heading = vehicle.heading
      footing = footingAt(vehicle, terrain, x, z, heading)
    }
    if (!footing.blocked) {
      vehicle.x = x
      vehicle.z = z
      vehicle.heading = heading
      for (const [cx, cy, cz] of footing.crushed) events.push({ type: 'crush', x: cx, y: cy, z: cz })
      if (footing.crushed.length > 0) vehicle.speed *= 0.9
      if (footing.ground > vehicle.y) {
        // Up a step. It costs a little speed.
        vehicle.y = footing.ground
        vehicle.vy = 0
        vehicle.onGround = true
        vehicle.speed *= 0.92
      } else if (footing.ground < vehicle.y) {
        vehicle.vy -= GRAVITY * dt
        const next = vehicle.y + vehicle.vy * dt
        if (next <= footing.ground) {
          const drop = -vehicle.vy
          vehicle.y = footing.ground
          vehicle.vy = 0
          if (!vehicle.onGround && drop > 6) events.push({ type: 'land', drop })
          vehicle.onGround = true
        } else {
          vehicle.y = next
          vehicle.onGround = false
        }
      } else {
        vehicle.vy = 0
        vehicle.onGround = true
      }
      const pitch = clamp(Math.atan2(footing.front - footing.back, def.length * 0.7), -0.5, 0.5)
      const roll = clamp(Math.atan2(footing.right - footing.left, def.width * 0.7), -0.4, 0.4)
      vehicle.pitch = approach(vehicle.pitch, pitch, dt * 1.6)
      vehicle.roll = approach(vehicle.roll, roll, dt * 1.6)
    }
  }
  // Drawn height: glide up steps, drop with the hull.
  vehicle.lift = vehicle.lift < vehicle.y ? Math.min(vehicle.y, vehicle.lift + Math.max(3, Math.abs(vehicle.speed) * 1.4) * dt) : vehicle.y

  stepGun(vehicle, dt, random, events)
  return events
}

/**
 * The sound an engine makes right now, as numbers a synthesiser can play.
 * `note` is the pitch in beats a second, and it is what makes speeding up sound like speeding up.
 */
export const engineTone = (vehicle: Pick<Vehicle, 'def' | 'engine' | 'rpm' | 'load' | 'speed'>) => {
  const { def, engine, load, rpm } = vehicle
  const { idleHz, topHz } = def.engine
  const note = idleHz + (topHz - idleHz) * rpm
  const road = Math.min(1, Math.abs(vehicle.speed) / def.topSpeed)
  if (engine === 'off') return { note, volume: 0, bite: 0, whine: 0, road }
  return {
    note,
    // Louder when it works, never silent while it runs.
    volume: engine === 'starting' ? 0.3 : 0.4 + 0.25 * rpm + 0.35 * load,
    // How harsh it sounds: smooth when coasting, raspy under load.
    bite: 0.25 + 0.75 * load * (0.5 + 0.5 * rpm),
    // The high whistle of the turbo or the gears, which only shows up at speed.
    whine: rpm * rpm * (0.4 + 0.6 * load),
    // Tracks clattering or tyres humming.
    road,
  }
}
