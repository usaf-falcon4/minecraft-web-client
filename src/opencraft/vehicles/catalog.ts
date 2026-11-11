// Every vehicle OpenCraft can put in a world. Pure data: sizes, speeds, armour, guns and how the engine sounds.
import type { Team } from '../life/catalog'
import type { Tag } from '../tags/tags'

export interface EngineDef {
  /** diesel is a deep, slow rumble; petrol is a brighter buzz. */
  voice: 'diesel' | 'petrol'
  /** The note of the engine ticking over, and flat out, in beats a second. */
  idleHz: number
  topHz: number
  /** The top of each gear, as a share of the vehicle's top speed. The engine climbs through each one, then drops back. */
  gears: number[]
  /** How long the starter turns before the engine catches. */
  startSeconds: number
}

export interface CannonDef {
  damage: number
  /** Blast size in blocks. */
  radius: number
  /** Seconds between shells. */
  reload: number
  /** Blocks per second. */
  speed: number
}

export interface MachineGunDef {
  damage: number
  perSecond: number
  range: number
}

export interface VehicleDef {
  key: string
  label: string
  team: Team
  hp: number
  width: number
  length: number
  height: number
  drive: 'tracks' | 'wheels'
  /** Blocks per second. */
  topSpeed: number
  reverseSpeed: number
  /** Blocks per second gained each second, from a standstill. */
  accel: number
  brake: number
  /** How fast it slows with no foot on anything. */
  coast: number
  /** Turns per second, in radians. Tracks can turn on the spot. */
  turnRate: number
  /** The share of small-arms damage that gets through the hull. Shells and blasts always count in full. */
  armour: number
  /** Heavy enough to flatten leaves and bushes. */
  crushes: boolean
  engine: EngineDef
  /** Height of the turret ring above the ground, and the barrel's length from it. */
  turret: { up: number, barrel: number, traverse: number }
  cannon?: CannonDef
  machineGun?: MachineGunDef
  /** Where the driver's eyes are, from the middle of the hull. */
  seat: { up: number, back: number }
  /** How far behind and above the camera follows. */
  camera: { distance: number, height: number }
  /** Gold ingots to call one in. */
  price: number
  tags: readonly Tag[]
}

const TANK: VehicleDef = {
  key: 'tank',
  label: 'Guard Battle Tank',
  team: 'ally',
  hp: 220,
  width: 3.2,
  length: 5.6,
  height: 2.5,
  drive: 'tracks',
  topSpeed: 8.5,
  reverseSpeed: 4,
  accel: 3.2,
  brake: 12,
  coast: 3,
  turnRate: 0.9,
  armour: 0.15,
  crushes: true,
  engine: { voice: 'diesel', idleHz: 36, topHz: 118, gears: [0.24, 0.48, 0.74, 1], startSeconds: 1.4 },
  turret: { up: 1.75, barrel: 3.6, traverse: 1.1 },
  cannon: { damage: 46, radius: 3, reload: 2.6, speed: 90 },
  machineGun: { damage: 4, perSecond: 9, range: 70 },
  seat: { up: 1.9, back: 0.4 },
  camera: { distance: 9.5, height: 3.6 },
  price: 24,
  tags: ['armored-metal', 'vehicle'],
}

export const VEHICLES: VehicleDef[] = [
  TANK,
  {
    ...TANK,
    key: 'legion_tank',
    label: 'Legion Heavy Tank',
    team: 'enemy',
    hp: 260,
    topSpeed: 7,
    cannon: { damage: 40, radius: 3, reload: 3.4, speed: 80 },
    engine: { voice: 'diesel', idleHz: 30, topHz: 100, gears: [0.26, 0.52, 0.78, 1], startSeconds: 1.8 },
    price: 0,
  },
  {
    key: 'jeep',
    label: 'Guard Scout Jeep',
    team: 'ally',
    hp: 70,
    width: 2,
    length: 3.6,
    height: 1.7,
    drive: 'wheels',
    topSpeed: 15,
    reverseSpeed: 6,
    accel: 7.5,
    brake: 18,
    coast: 4,
    turnRate: 1.7,
    armour: 0.6,
    crushes: false,
    engine: { voice: 'petrol', idleHz: 34, topHz: 165, gears: [0.2, 0.38, 0.6, 0.8, 1], startSeconds: 0.9 },
    turret: { up: 1.55, barrel: 1.3, traverse: 3 },
    machineGun: { damage: 4, perSecond: 8, range: 60 },
    seat: { up: 1.35, back: 0.2 },
    camera: { distance: 6.5, height: 2.6 },
    price: 8,
    tags: ['thin-metal', 'vehicle'],
  },
]

const byKey = new Map(VEHICLES.map(def => [def.key, def]))

export const vehicleDef = (key: string) => byKey.get(key)
