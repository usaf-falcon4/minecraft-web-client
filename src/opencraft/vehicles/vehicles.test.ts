import { describe, expect, it } from 'vitest'
import { Cell, rayBox, raycastBlocks, type CellKind } from '../life/body'
import { hearing, HIT_FX, MATERIALS, signalForParticles, signalForSound, Signals, soundRange, type Signal } from '../signals'
import { blockTags, creatureTags, defaultReactions, materialOf, type ReactionWorld } from '../tags/tags'
import { VEHICLES, vehicleDef } from './catalog'
import { angleBetween, driveOrder, engineTone, gunDirection, headingTowards, newVehicle, restingHeight, stepVehicle, type DriveEvent, type Terrain, type Vehicle } from './drive'

const DT = 0.05
const GROUND = 63

/** Flat ground with its top at y 64, plus any odd blocks given as "x,y,z". */
const flat = (extra: Record<string, CellKind> = {}, soft: string[] = []): Terrain => ({
  cell: (x, y, z) => extra[`${x},${y},${z}`] ?? (y <= GROUND ? Cell.Solid : Cell.Open),
  soft: (x, y, z) => soft.includes(`${x},${y},${z}`),
})

const tank = () => newVehicle(vehicleDef('tank')!, 0.5, 64, 0.5)
const jeep = () => newVehicle(vehicleDef('jeep')!, 0.5, 64, 0.5)

/** Runs a vehicle for some seconds and returns everything that happened. */
const run = (vehicle: Vehicle, terrain: Terrain, seconds: number, crewed = true) => {
  const events: DriveEvent[] = []
  for (let tick = 0; tick < Math.round(seconds / DT); tick++) events.push(...stepVehicle(vehicle, terrain, DT, crewed, () => 0.5))
  return events
}

const recorder = () => {
  const signals: Signal[] = []
  const broken: string[] = []
  const blasts: string[] = []
  const world: ReactionWorld = {
    signal: signal => signals.push(signal),
    breakBlock: (x, y, z) => broken.push(`${x},${y},${z}`),
    explode: (x, y, z) => blasts.push(`${x},${y},${z}`),
  }
  return { signals, broken, blasts, world }
}

describe('drive orders', () => {
  it('drives toward a spot ahead and stops when it is close', () => {
    const going = driveOrder(0, 0, 0, 0, -20)
    expect(going.arrived).toBe(false)
    expect(going.throttle).toBe(1)
    expect(Math.abs(going.steer)).toBeLessThan(0.2)
    expect(driveOrder(0, 0, 0, 0, -2).arrived).toBe(true)
  })
})

describe('tags', () => {
  it('knows what blocks are made of', () => {
    expect(blockTags('cauldron')).toContain('thin-metal')
    expect(blockTags('water_cauldron')).toContain('thin-metal')
    expect(blockTags('hopper')).toContain('thin-metal')
    expect(blockTags('iron_bars')).toContain('thin-metal')
    expect(blockTags('iron_block')).toContain('armored-metal')
    expect(blockTags('anvil')).toContain('armored-metal')
    expect(blockTags('oak_log')).toContain('wood')
    expect(blockTags('spruce_planks')).toContain('wood')
    expect(blockTags('oak_fence')).toContain('wood')
    expect(blockTags('chest')).toContain('wood')
    expect(blockTags('oak_leaves')).toContain('foliage')
    expect(blockTags('glass_pane')).toEqual(['glass', 'fragile'])
    expect(blockTags('tnt')).toContain('explosive')
    expect(blockTags('sand')).toContain('sand')
    expect(blockTags('grass_block')).toContain('earth')
    expect(blockTags('white_wool')).toContain('cloth')
    expect(blockTags('copper_ore')).toEqual(['stone'])
    expect(blockTags('cobblestone')).toEqual(['stone'])
    expect(blockTags('something_new')).toEqual(['stone'])
  })

  it('gives every block and creature one material', () => {
    for (const name of ['cauldron', 'iron_block', 'oak_log', 'oak_leaves', 'glass', 'tnt', 'stone', 'bell']) expect(materialOf(blockTags(name))).toBeDefined()
    expect(creatureTags('iron_golem')).toEqual(['armored-metal'])
    expect(creatureTags('skeleton')).toEqual(['bone'])
    expect(creatureTags('cow')).toEqual(['flesh'])
    for (const def of VEHICLES) expect(materialOf(def.tags)).toMatch(/metal/)
  })

  it('makes a different sound for a trashcan, a tank and a tree', () => {
    const reactions = defaultReactions()
    const { signals, world } = recorder()
    const touch = { x: 1, y: 2, z: 3, power: 1 }
    reactions.touch({ kind: 'block', name: 'cauldron', x: 1, y: 2, z: 3 }, 'shot', touch, world)
    reactions.touch({ kind: 'vehicle', tags: vehicleDef('tank')!.tags }, 'shot', touch, world)
    reactions.touch({ kind: 'block', name: 'oak_log', x: 1, y: 2, z: 3 }, 'shot', touch, world)
    reactions.touch({ kind: 'creature', tags: creatureTags('zombie') }, 'shot', touch, world)
    expect(signals.map(signal => signal.sound)).toEqual(['hit.thin-metal', 'hit.armored-metal', 'hit.wood', 'hit.flesh'])
    expect(signals.map(signal => signal.fx)).toEqual(['sparks', 'sparks', 'splinters', 'puff'])
  })

  it('breaks glass, rings bells and sets off TNT when shot', () => {
    const reactions = defaultReactions()
    const shot = recorder()
    reactions.touch({ kind: 'block', name: 'glass', x: 4, y: 5, z: 6 }, 'shot', { x: 4, y: 5, z: 6, power: 1 }, shot.world)
    expect(shot.broken).toEqual(['4,5,6'])
    expect(shot.signals.map(signal => signal.sound)).toEqual(['hit.glass', 'glass.break'])
    const arrow = recorder()
    reactions.touch({ kind: 'block', name: 'glass', x: 4, y: 5, z: 6 }, 'shot', { x: 4, y: 5, z: 6, power: 0.7 }, arrow.world)
    expect(arrow.broken).toEqual([])
    const bell = recorder()
    reactions.touch({ kind: 'block', name: 'bell', x: 0, y: 0, z: 0 }, 'shot', { x: 0, y: 0, z: 0, power: 1 }, bell.world)
    expect(bell.signals.map(signal => signal.sound)).toEqual(['hit.thin-metal', 'bell'])
    const tnt = recorder()
    reactions.touch({ kind: 'block', name: 'tnt', x: 7, y: 8, z: 9 }, 'shot', { x: 7, y: 8, z: 9, power: 1 }, tnt.world)
    expect(tnt.blasts).toEqual(['7.5,8.5,9.5'])
    expect(reactions.reactsTo(blockTags('tnt'), 'blast')).toBe(true)
    expect(reactions.reactsTo(blockTags('stone'), 'blast')).toBe(false)
  })

  it('lets a new reaction be added for a tag', () => {
    const reactions = defaultReactions()
    const { signals, world } = recorder()
    reactions.when('thin-metal', 'struck', (_thing, { x, y, z }) => world.signal({ sound: 'bell', x, y, z }))
    reactions.touch({ kind: 'block', name: 'hopper', x: 0, y: 0, z: 0 }, 'struck', { x: 0, y: 0, z: 0, power: 1 }, world)
    expect(signals.map(signal => signal.sound)).toEqual(['hit.thin-metal', 'bell'])
  })

  it('flattens leaves under a heavy vehicle', () => {
    const reactions = defaultReactions()
    const { broken, world } = recorder()
    reactions.touch({ kind: 'block', name: 'oak_leaves', x: 1, y: 65, z: 1 }, 'crushed', { x: 1, y: 65, z: 1, power: 1 }, world)
    reactions.touch({ kind: 'block', name: 'stone', x: 2, y: 65, z: 1 }, 'crushed', { x: 2, y: 65, z: 1, power: 1 }, world)
    expect(broken).toEqual(['1,65,1'])
  })
})

describe('signals', () => {
  it('has an effect for every material', () => {
    for (const material of MATERIALS) expect(HIT_FX[material]).toBeDefined()
  })

  it('tells listeners, until they stop listening', () => {
    const signals = new Signals()
    const heard: Signal[] = []
    const stop = signals.on(signal => heard.push(signal))
    signals.emit({ sound: 'cannon', x: 0, y: 0, z: 0 })
    stop()
    signals.emit({ sound: 'cannon', x: 0, y: 0, z: 0 })
    expect(heard).toHaveLength(1)
  })

  it('turns the creature rules\' Minecraft sounds into ones we can make', () => {
    expect(signalForSound('entity.arrow.shoot', 1, 2, 3)?.sound).toBe('bow')
    expect(signalForSound('entity.lightning_bolt.thunder', 1, 2, 3, 2)?.sound).toBe('thunder')
    expect(signalForSound('entity.cow.hurt', 1, 2, 3)).toBeUndefined()
    expect(signalForParticles('electric_spark', 1, 2, 3)?.fx).toBe('zap')
    expect(signalForParticles('explosion', 1, 2, 3)).toBeUndefined()
  })

  it('makes far sounds quieter, later and to one side', () => {
    const listener = { x: 0, y: 64, z: 0, yaw: 0 }
    const close = hearing(listener, 0, 64, -2, 100)
    const far = hearing(listener, 0, 64, -60, 100)
    expect(close.gain).toBeCloseTo(1, 1)
    expect(far.gain).toBeLessThan(0.1)
    expect(far.gain).toBeGreaterThan(0)
    expect(far.delay).toBeGreaterThan(close.delay)
    expect(hearing(listener, 0, 64, -150, 100).gain).toBe(0)
    // Facing north, east is on the right and west on the left.
    expect(hearing(listener, 20, 64, 0, 100).pan).toBeGreaterThan(0.5)
    expect(hearing(listener, -20, 64, 0, 100).pan).toBeLessThan(-0.5)
    // Turn to face east (a quarter turn right) and the same sound is straight ahead.
    expect(Math.abs(hearing({ ...listener, yaw: -Math.PI / 2 }, 20, 64, 0, 100).pan)).toBeLessThan(0.01)
    expect(soundRange('explosion.big')).toBeGreaterThan(soundRange('hit.wood'))
  })
})

describe('rays', () => {
  it('finds the first solid block along a line', () => {
    const wall = flat({ '5,65,0': Cell.Solid })
    const hit = raycastBlocks(wall, 0.5, 65.5, 0.5, 1, 0, 0, 20)
    expect(hit).toMatchObject({ x: 5, y: 65, z: 0 })
    expect(hit?.t).toBeCloseTo(4.5)
    expect(raycastBlocks(wall, 0.5, 65.5, 0.5, -1, 0, 0, 20)).toBeUndefined()
    expect(raycastBlocks(wall, 0.5, 65.5, 0.5, 1, 0, 0, 3)).toBeUndefined()
    expect(raycastBlocks(wall, 0.5, 66.5, 0.5, 0, -1, 0, 20)?.y).toBe(GROUND)
  })

  it('finds where a line enters a box', () => {
    expect(rayBox(0, 0.5, 0.5, 1, 0, 0, 4, 0, 0, 5, 1, 1)).toBeCloseTo(4)
    expect(rayBox(0, 2, 0.5, 1, 0, 0, 4, 0, 0, 5, 1, 1)).toBeUndefined()
    expect(rayBox(0, 0.5, 0.5, -1, 0, 0, 4, 0, 0, 5, 1, 1)).toBeUndefined()
    expect(rayBox(4.5, 0.5, 0.5, 1, 0, 0, 4, 0, 0, 5, 1, 1)).toBe(0)
  })
})

describe('driving', () => {
  it('starts the engine before it will move', () => {
    const vehicle = tank()
    vehicle.controls.throttle = 1
    const events = run(vehicle, flat(), 1)
    expect(events.map(event => event.type)).toEqual(['engine.start'])
    expect(vehicle.engine).toBe('starting')
    expect(vehicle.speed).toBe(0)
    expect(run(vehicle, flat(), 1).map(event => event.type)).toContain('engine.running')
    expect(vehicle.speed).toBeGreaterThan(0)
  })

  it('drives north when its heading is 0, and reaches top speed', () => {
    const vehicle = tank()
    vehicle.controls.throttle = 1
    run(vehicle, flat(), 12)
    expect(vehicle.z).toBeLessThan(-40)
    expect(vehicle.x).toBeCloseTo(0.5)
    expect(vehicle.speed).toBeCloseTo(vehicle.def.topSpeed, 0)
    expect(vehicle.gear).toBe(vehicle.def.engine.gears.length - 1)
  })

  it('climbs through the gears, and the engine note drops at each change', () => {
    const vehicle = jeep()
    vehicle.controls.throttle = 1
    const notes: number[] = []
    const changes: number[] = []
    for (let tick = 0; tick < 240; tick++) {
      const events = stepVehicle(vehicle, flat(), DT, true)
      if (events.some(event => event.type === 'gear')) changes.push(notes.length)
      notes.push(engineTone(vehicle).note)
    }
    expect(changes.length).toBe(vehicle.def.engine.gears.length - 1)
    for (const at of changes) {
      // Higher just before the change than half a second after it.
      expect(notes[at - 1]).toBeGreaterThan(notes[at + 8])
    }
    // And overall it ends far higher than it idles.
    expect(notes.at(-1)!).toBeGreaterThan(vehicle.def.engine.idleHz * 2)
  })

  it('sounds different idling, pulling and coasting', () => {
    const vehicle = tank()
    run(vehicle, flat(), 2)
    const idle = engineTone(vehicle)
    vehicle.controls.throttle = 1
    run(vehicle, flat(), 1)
    while (vehicle.shift > 0) run(vehicle, flat(), DT)
    const pulling = engineTone(vehicle)
    vehicle.controls.throttle = 0
    run(vehicle, flat(), 0.4)
    const coasting = engineTone(vehicle)
    expect(idle.volume).toBeGreaterThan(0)
    expect(pulling.note).toBeGreaterThan(idle.note)
    expect(pulling.volume).toBeGreaterThan(idle.volume)
    expect(pulling.bite).toBeGreaterThan(coasting.bite)
    expect(engineTone({ ...vehicle, engine: 'off' }).volume).toBe(0)
  })

  it('brakes with a squeal and settles with a stop sound', () => {
    const vehicle = tank()
    vehicle.controls.throttle = 1
    run(vehicle, flat(), 8)
    vehicle.controls.throttle = 0
    vehicle.controls.brake = true
    const events = run(vehicle, flat(), 2)
    const types = events.map(event => event.type)
    expect(types.filter(type => type === 'brake')).toHaveLength(1)
    expect(types.indexOf('brake')).toBeLessThan(types.indexOf('halt'))
    const halt = events.find(event => event.type === 'halt')
    expect(halt?.type === 'halt' && halt.from).toBeGreaterThan(5)
    expect(vehicle.speed).toBe(0)
  })

  it('rolls to a quiet stop when the driver lets go', () => {
    const vehicle = jeep()
    vehicle.controls.throttle = 1
    run(vehicle, flat(), 3)
    vehicle.controls.throttle = 0
    const events = run(vehicle, flat(), 6)
    expect(events.some(event => event.type === 'brake')).toBe(false)
    expect(events.find(event => event.type === 'halt')).toEqual({ type: 'halt', from: 0 })
  })

  it('switches the engine off when the driver gets out', () => {
    const vehicle = tank()
    run(vehicle, flat(), 2)
    expect(vehicle.engine).toBe('running')
    expect(run(vehicle, flat(), 0.1, false).map(event => event.type)).toEqual(['engine.stop'])
    expect(vehicle.engine).toBe('off')
  })

  it('turns a tank on the spot, but a jeep only while rolling', () => {
    const heavy = tank()
    heavy.controls.steer = 1
    run(heavy, flat(), 3)
    expect(heavy.heading).toBeGreaterThan(1)
    expect(Math.hypot(heavy.x - 0.5, heavy.z - 0.5)).toBeLessThan(0.01)
    const light = jeep()
    light.controls.steer = 1
    run(light, flat(), 3)
    expect(light.heading).toBe(0)
    light.controls.throttle = 1
    run(light, flat(), 3)
    expect(light.heading).toBeGreaterThan(1)
  })

  it('climbs a one-block step and stops at a two-block wall', () => {
    const step: Record<string, CellKind> = {}
    const wall: Record<string, CellKind> = {}
    for (let x = -4; x <= 4; x++) {
      for (let z = -120; z <= -10; z++) step[`${x},64,${z}`] = Cell.Solid
      wall[`${x},64,-10`] = Cell.Solid
      wall[`${x},65,-10`] = Cell.Solid
    }
    const climber = tank()
    climber.controls.throttle = 1
    run(climber, flat(step), 8)
    expect(climber.y).toBe(65)
    expect(climber.z).toBeLessThan(-14)
    const stuck = tank()
    stuck.controls.throttle = 1
    const events = run(stuck, flat(wall), 8)
    expect(stuck.y).toBe(64)
    expect(stuck.z).toBeGreaterThan(-9 + stuck.def.length / 2 - 0.5)
    expect(events.some(event => event.type === 'bump')).toBe(true)
  })

  it('drops off a ledge and lands', () => {
    const ledge: Terrain = { cell: (_x, y, z) => (y <= (z < -8 ? 59 : GROUND) ? Cell.Solid : Cell.Open) }
    const vehicle = jeep()
    vehicle.controls.throttle = 1
    const events = run(vehicle, ledge, 6)
    expect(vehicle.y).toBe(60)
    expect(vehicle.onGround).toBe(true)
    expect(events.some(event => event.type === 'land')).toBe(true)
  })

  it('drives off the bank and sinks to the bottom', () => {
    const lake: Terrain = { cell: (_x, y, z) => (z < -8 ? (y <= 60 ? Cell.Solid : y <= GROUND ? Cell.Water : Cell.Open) : (y <= GROUND ? Cell.Solid : Cell.Open)) }
    const vehicle = tank()
    vehicle.controls.throttle = 1
    run(vehicle, lake, 12)
    expect(vehicle.z).toBeLessThan(-12)
    expect(vehicle.y).toBe(61)
    expect(vehicle.onGround).toBe(true)
  })

  it('lets a tank flatten leaves, but not a jeep', () => {
    const hedge: Record<string, CellKind> = {}
    const soft: string[] = []
    for (let x = -4; x <= 4; x++) {
      for (let y = 64; y <= 66; y++) {
        hedge[`${x},${y},-10`] = Cell.Solid
        soft.push(`${x},${y},-10`)
      }
    }
    const heavy = tank()
    heavy.controls.throttle = 1
    const garden = flat(hedge, soft)
    let crushed = 0
    for (let tick = 0; tick < 120; tick++) {
      for (const event of stepVehicle(heavy, garden, DT, true)) {
        if (event.type !== 'crush') continue
        // The world takes a crushed block away.
        hedge[`${event.x},${event.y},${event.z}`] = Cell.Open
        crushed++
      }
    }
    expect(heavy.z).toBeLessThan(-14)
    expect(crushed).toBeGreaterThan(3)
    for (let x = -4; x <= 4; x++) {
      for (let y = 64; y <= 66; y++) hedge[`${x},${y},-10`] = Cell.Solid
    }
    const light = jeep()
    light.controls.throttle = 1
    run(light, flat(hedge, soft), 6)
    expect(light.z).toBeGreaterThan(-9)
  })

  it('swings the turret round to where the gunner looks, then fires', () => {
    const vehicle = tank()
    // East of the tank, level with the gun.
    vehicle.controls.aim = { x: 40.5, y: 64 + vehicle.def.turret.up, z: 0.5 }
    run(vehicle, flat(), 0.5)
    expect(vehicle.turretYaw).toBeLessThan(0)
    expect(vehicle.turretYaw).toBeGreaterThan(-Math.PI / 2)
    run(vehicle, flat(), 3)
    expect(vehicle.turretYaw).toBeCloseTo(-Math.PI / 2)
    expect(gunDirection(vehicle).dx).toBeGreaterThan(0.99)
    vehicle.controls.fire = true
    const events = run(vehicle, flat(), vehicle.def.cannon!.reload + 0.2)
    const shots = events.filter(event => event.type === 'cannon')
    expect(shots).toHaveLength(2)
    const [first] = shots
    expect(first.type === 'cannon' && first.x).toBeCloseTo(0.5 + vehicle.def.turret.barrel, 0)
    // The hull has not turned.
    expect(vehicle.heading).toBe(0)
  })

  it('fires the machine gun at its own steady rate', () => {
    const vehicle = jeep()
    vehicle.controls.aim = { x: 0.5, y: 65, z: -40 }
    vehicle.controls.fire = true
    const events = run(vehicle, flat(), 2)
    const shots = events.filter(event => event.type === 'gun').length
    expect(shots).toBeGreaterThanOrEqual(vehicle.def.machineGun!.perSecond * 2 - 3)
    expect(shots).toBeLessThanOrEqual(vehicle.def.machineGun!.perSecond * 2 + 1)
    expect(events.some(event => event.type === 'cannon')).toBe(false)
  })

  it('parks only on level, open ground', () => {
    const def = vehicleDef('tank')!
    expect(restingHeight(def, flat(), 0.5, 64, 0.5, 0)).toBe(64)
    // Dropped from a little above, it settles onto the ground.
    expect(restingHeight(def, flat(), 0.5, 66, 0.5, 0)).toBe(64)
    // Not balanced on a tree: one trunk under the hull with leaves all round it.
    const trunk: Record<string, CellKind> = {}
    const leaves: string[] = []
    for (let y = 64; y <= 68; y++) trunk[`0,${y},0`] = Cell.Solid
    for (let x = -3; x <= 3; x++) {
      for (let z = -4; z <= 4; z++) {
        if (x === 0 && z === 0) continue
        trunk[`${x},68,${z}`] = Cell.Solid
        leaves.push(`${x},68,${z}`)
      }
    }
    expect(restingHeight(def, flat(trunk, leaves), 0.5, 69, 0.5, 0)).toBeUndefined()
    // Not against a wall, and not in a lake.
    expect(restingHeight(def, flat({ '1,64,-1': Cell.Solid, '1,65,-1': Cell.Solid }), 0.5, 64, 0.5, 0)).toBeUndefined()
    const lake: Record<string, CellKind> = {}
    for (let x = -4; x <= 4; x++) {
      for (let z = -5; z <= 5; z++) {
        lake[`${x},63,${z}`] = Cell.Water
        lake[`${x},62,${z}`] = Cell.Water
      }
    }
    expect(restingHeight(def, flat(lake), 0.5, 62, 0.5, 0)).toBeUndefined()
  })

  it('measures turns the short way round', () => {
    expect(angleBetween(0.1, -0.1)).toBeCloseTo(-0.2)
    expect(angleBetween(3, -3)).toBeCloseTo(Math.PI * 2 - 6)
    expect(headingTowards(0, -1)).toBeCloseTo(0)
    expect(headingTowards(-1, 0)).toBeCloseTo(Math.PI / 2)
  })

  it('lifts the aircraft once it is moving, and floats a boat on water', () => {
    const craft = newVehicle(vehicleDef('aircraft')!, 0.5, 64, 0.5)
    craft.engine = 'running'
    craft.controls.throttle = 1
    run(craft, flat(), 3)
    expect(craft.y).toBeGreaterThan(70)
    const hull = newVehicle(vehicleDef('boat')!, 0.5, 63, 0.5)
    hull.engine = 'running'
    const lake: Record<string, CellKind> = {}
    for (let x = -6; x <= 6; x++) {
      for (let z = -8; z <= 8; z++) {
        for (let y = 58; y <= 62; y++) lake[`${x},${y},${z}`] = Cell.Water
      }
    }
    hull.controls.throttle = 1
    run(hull, flat(lake), 1)
    expect(hull.y).toBeGreaterThan(61)
    expect(hull.y).toBeLessThan(65)
    expect(vehicleDef('car')?.explodes).toBe(true)
    expect(vehicleDef('aircraft')?.blast.radius).toBeGreaterThan(vehicleDef('car')!.blast.radius)
  })
})
