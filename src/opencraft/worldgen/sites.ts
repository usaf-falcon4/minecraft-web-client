// Military sites scattered over the world: enemy outposts, watchtowers, bunkers, ore fields, wrecks and ruins.
// A site is decided by the seed alone, so the chunk builder and the game rules (who guards it) always agree.
import { BIOMES } from './biomes'
import { AIR, blockCode } from './blocks'
import { chance2, hash2, randomStream } from './noise'
import { SEA_LEVEL, type Terrain } from './terrain'

export type SiteKind =
  | 'outpost' | 'watchtower' | 'bunker' | 'radar' | 'helipad' | 'camp'
  | 'ore_field' | 'gem_field' | 'tank_wreck' | 'ruin' | 'craters'

/** Who holds a site when the world is new. */
export type SiteSide = 'enemy' | 'ally' | 'nobody'

export interface Site {
  kind: SiteKind
  side: SiteSide
  /** Centre of the site, and the height of its floor. */
  x: number
  y: number
  z: number
  /** The site fits inside a square this far from the centre. */
  radius: number
  seed: number
}

export interface SitePlan {
  /** Groups of five numbers: dx, dy, dz, block code, and 1 when dy is measured from the ground under that block instead of the site floor. */
  blocks: Int32Array
  /** Built sites level the ground inside their square before the blocks are placed. */
  level: boolean
  /** Where a Tesla coil's tip is (dx, dy, dz), when the site has one. */
  coil?: [number, number, number]
  /** Where guards stand (dx, dy, dz). */
  posts: Array<[number, number, number]>
}

/** One site at most in every square of this many blocks. */
export const SITE_CELL = 144
const EDGE = 26

const RADIUS: Record<SiteKind, number> = {
  outpost: 10, watchtower: 3, bunker: 6, radar: 4, helipad: 6, camp: 6, ore_field: 10, gem_field: 7, tank_wreck: 5, ruin: 8, craters: 12,
}
const SIDE: Record<SiteKind, SiteSide> = {
  outpost: 'enemy', watchtower: 'enemy', bunker: 'enemy', radar: 'enemy', helipad: 'nobody', camp: 'ally', ore_field: 'nobody', gem_field: 'nobody', tank_wreck: 'nobody', ruin: 'nobody', craters: 'nobody',
}
/** Built sites need flat ground; the others follow the ground they find. */
const BUILT: Record<SiteKind, boolean> = {
  outpost: true, watchtower: true, bunker: true, radar: true, helipad: true, camp: true, ore_field: false, gem_field: false, tank_wreck: false, ruin: false, craters: false,
}

const COMMON: Array<[SiteKind, number]> = [
  ['ore_field', 3], ['gem_field', 0.6], ['watchtower', 2], ['outpost', 2], ['bunker', 1.4], ['radar', 1], ['helipad', 0.7], ['tank_wreck', 1], ['ruin', 1], ['camp', 1.3],
]
const IN_THE_SCAR: Array<[SiteKind, number]> = [
  ['ruin', 3], ['tank_wreck', 3], ['craters', 3], ['outpost', 2.5], ['bunker', 2], ['ore_field', 1.5], ['watchtower', 1],
]

const pick = <T>(table: Array<[T, number]>, roll: number) => {
  let total = 0
  for (const [, weight] of table) total += weight
  let left = roll * total
  for (const [value, weight] of table) {
    left -= weight
    if (left < 0) return value
  }
  return table[0][0]
}

const CONNECTING = /^(iron_bars|[a-z_]+_fence|glass_pane)$/

/** Collects the blocks of one site. Positions are relative to the site centre and floor. */
class Blueprint {
  private readonly cells = new Map<string, { dx: number, dy: number, dz: number, name: string, ground: boolean }>()
  coil?: [number, number, number]
  posts: Array<[number, number, number]> = []

  set (dx: number, dy: number, dz: number, name: string, ground = false) {
    this.cells.set(`${dx},${dy},${dz},${ground ? 1 : 0}`, { dx, dy, dz, name, ground })
  }

  fill (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, name: string) {
    for (let dx = x1; dx <= x2; dx++) for (let dy = y1; dy <= y2; dy++) for (let dz = z1; dz <= z2; dz++) this.set(dx, dy, dz, name)
  }

  /** The four walls of a box, without floor or roof. */
  walls (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, name: (dx: number, dy: number, dz: number) => string) {
    for (let dy = y1; dy <= y2; dy++) {
      for (let dx = x1; dx <= x2; dx++) {
        this.set(dx, dy, z1, name(dx, dy, z1))
        this.set(dx, dy, z2, name(dx, dy, z2))
      }
      for (let dz = z1; dz <= z2; dz++) {
        this.set(x1, dy, dz, name(x1, dy, dz))
        this.set(x2, dy, dz, name(x2, dy, dz))
      }
    }
  }

  private nameAt (dx: number, dy: number, dz: number) {
    return this.cells.get(`${dx},${dy},${dz},0`)?.name
  }

  finish (level: boolean): SitePlan {
    const blocks: number[] = []
    for (const cell of this.cells.values()) {
      let { name } = cell
      // Bars and fences join up with their neighbours, as they would if a player placed them.
      if (!cell.ground && CONNECTING.test(name)) {
        const joins: string[] = []
        for (const [side, sideX, sideZ] of [['north', 0, -1], ['south', 0, 1], ['west', -1, 0], ['east', 1, 0]] as const) {
          const neighbour = this.nameAt(cell.dx + sideX, cell.dy, cell.dz + sideZ)
          if (neighbour && neighbour !== 'air' && !/ladder|lantern|slab|torch/.test(neighbour)) joins.push(`${side}=true`)
        }
        if (joins.length > 0) name = `${name}[${joins.join(',')}]`
      }
      blocks.push(cell.dx, cell.dy, cell.dz, name === 'air' ? AIR : blockCode(name), cell.ground ? 1 : 0)
    }
    return { blocks: Int32Array.from(blocks), level, coil: this.coil, posts: this.posts }
  }
}

type Random = () => number
const between = (random: Random, low: number, high: number) => low + Math.floor(random() * (high - low + 1))
const worn = (random: Random) => {
  const roll = random()
  return roll < 0.18 ? 'cracked_stone_bricks' : (roll < 0.36 ? 'mossy_stone_bricks' : 'stone_bricks')
}

const teslaCoil = (plan: Blueprint, dx: number, dz: number) => {
  plan.set(dx, 1, dz, 'copper_block')
  plan.set(dx, 2, dz, 'copper_block')
  plan.set(dx, 3, dz, 'lightning_rod')
  plan.coil = [dx, 3, dz]
}

const flag = (plan: Blueprint, dx: number, dz: number, wool: string) => {
  for (let dy = 1; dy <= 7; dy++) plan.set(dx, dy, dz, 'oak_fence')
  plan.fill(dx + 1, 6, dz, dx + 3, 7, dz, wool)
}

const outpost = (plan: Blueprint, random: Random) => {
  const size = 9
  plan.fill(-size, 0, -size, size, 0, size, 'gravel')
  for (let i = 0; i < 60; i++) plan.set(between(random, -size, size), 0, between(random, -size, size), 'coarse_dirt')
  plan.walls(-size, 1, -size, size, 3, size, () => worn(random))
  // Gate in the south wall.
  plan.fill(-1, 1, size, 1, 2, size, 'air')
  // Corner towers.
  for (const cornerX of [-size, size - 1]) {
    for (const cornerZ of [-size, size - 1]) {
      plan.fill(cornerX, 1, cornerZ, cornerX + 1, 5, cornerZ + 1, 'stone_bricks')
      plan.posts.push([cornerX + (cornerX < 0 ? 1 : 0), 6, cornerZ + (cornerZ < 0 ? 1 : 0)])
    }
  }
  // Command hut.
  plan.walls(-4, 1, -7, 3, 4, -3, (_dx, dy) => (dy === 4 ? 'smooth_stone' : 'gray_concrete'))
  plan.fill(-4, 5, -7, 3, 5, -3, 'smooth_stone')
  plan.fill(-3, 1, -6, 2, 4, -4, 'air')
  plan.fill(0, 1, -3, 0, 2, -3, 'air')
  plan.set(-2, 2, -3, 'glass')
  plan.set(2, 2, -3, 'glass')
  plan.set(-3, 1, -6, 'crafting_table')
  plan.set(-2, 1, -6, 'furnace')
  plan.set(2, 1, -6, 'chest')
  // Supplies.
  plan.fill(-7, 1, 4, -6, 1, 6, 'barrel')
  plan.set(-7, 2, 5, 'barrel')
  plan.fill(-7, 1, 1, -7, 2, 2, 'hay_block')
  plan.set(6, 1, -2, 'target')
  flag(plan, 5, -6, 'red_wool')
  teslaCoil(plan, 5, 4)
  plan.posts.push([0, 1, 0], [-3, 1, 3], [3, 1, 0], [0, 1, 6], [-5, 1, -1], [4, 1, -1])
}

const watchtower = (plan: Blueprint) => {
  for (const legX of [-2, 2]) for (const legZ of [-2, 2]) plan.fill(legX, 1, legZ, legX, 8, legZ, 'spruce_log')
  plan.fill(0, 1, 0, 0, 8, 0, 'spruce_log')
  plan.fill(-2, 9, -2, 2, 9, 2, 'spruce_planks')
  plan.walls(-2, 10, -2, 2, 10, 2, () => 'spruce_fence')
  for (const postX of [-2, 2]) for (const postZ of [-2, 2]) plan.fill(postX, 11, postZ, postX, 12, postZ, 'spruce_fence')
  plan.fill(-2, 13, -2, 2, 13, 2, 'spruce_planks')
  // Ladder up the south side of the middle post, through a hole in the floor.
  plan.fill(0, 1, 1, 0, 9, 1, 'ladder[facing=south]')
  plan.set(0, 14, 0, 'lantern')
  plan.posts.push([1, 10, -1], [-1, 10, 0])
}

const bunker = (plan: Blueprint, random: Random) => {
  plan.fill(-5, -3, -4, 5, 2, 4, 'smooth_stone')
  plan.fill(-4, -2, -3, 4, 1, 3, 'air')
  plan.walls(-5, -2, -4, 5, 1, 4, (dx, dy, dz) => (dy === 1 && (dx + dz) % 2 === 0 && Math.abs(dx) < 5 === Math.abs(dz) < 4 ? 'smooth_stone' : 'gray_concrete'))
  // Firing slits just above the ground.
  for (let dx = -3; dx <= 3; dx += 2) {
    plan.set(dx, 1, -4, 'iron_bars')
    plan.set(dx, 1, 4, 'iron_bars')
  }
  for (let dz = -2; dz <= 2; dz += 2) {
    plan.set(-5, 1, dz, 'iron_bars')
    plan.set(5, 1, dz, 'iron_bars')
  }
  // Hatch in the roof with a ladder down.
  plan.set(3, 2, 2, 'air')
  plan.fill(3, -2, 2, 3, 1, 2, 'ladder[facing=north]')
  plan.set(-4, -2, -3, 'chest')
  plan.set(-3, -2, -3, 'crafting_table')
  plan.set(-2, -2, -3, 'furnace')
  plan.fill(-4, -2, 2, -4, -1, 3, 'barrel')
  plan.set(4, -2, -3, 'tnt')
  for (let i = 0; i < 10; i++) plan.set(between(random, -5, 5), 3, between(random, -4, 4), 'moss_carpet')
  plan.posts.push([0, -2, 0], [-2, -2, 1], [2, 3, -2])
}

const radar = (plan: Blueprint, random: Random) => {
  plan.fill(-3, 0, -3, 3, 0, 3, 'gravel')
  plan.walls(-2, 1, -2, 2, 3, 2, () => worn(random))
  plan.fill(-2, 4, -2, 2, 4, 2, 'smooth_stone')
  plan.fill(0, 1, 2, 0, 2, 2, 'air')
  plan.set(-1, 1, -1, 'redstone_block')
  plan.set(1, 1, -1, 'observer')
  plan.fill(0, 5, 0, 0, 13, 0, 'iron_bars')
  // The dish.
  plan.fill(-1, 14, 0, 1, 14, 0, 'white_concrete')
  plan.fill(-2, 15, 0, 2, 15, 0, 'white_concrete')
  plan.set(-3, 16, 0, 'white_concrete')
  plan.set(3, 16, 0, 'white_concrete')
  plan.set(0, 15, 1, 'iron_block')
  plan.set(0, 16, 1, 'red_wool')
  plan.posts.push([0, 1, 0], [3, 1, 3])
}

const helipad = (plan: Blueprint) => {
  plan.fill(-5, 0, -5, 5, 0, 5, 'gray_concrete')
  plan.walls(-5, 0, -5, 5, 0, 5, () => 'yellow_concrete')
  for (let dz = -2; dz <= 2; dz++) {
    plan.set(-2, 0, dz, 'white_concrete')
    plan.set(2, 0, dz, 'white_concrete')
  }
  plan.fill(-1, 0, 0, 1, 0, 0, 'white_concrete')
  for (const cornerX of [-5, 5]) for (const cornerZ of [-5, 5]) plan.set(cornerX, 1, cornerZ, 'lantern')
  plan.fill(-4, 1, -4, -3, 1, -4, 'barrel')
}

const camp = (plan: Blueprint) => {
  plan.fill(-5, 0, -5, 5, 0, 5, 'coarse_dirt')
  for (const tentX of [-4, 2]) {
    for (let dz = -4; dz <= -2; dz++) {
      plan.set(tentX, 1, dz, 'green_wool')
      plan.set(tentX + 2, 1, dz, 'green_wool')
      plan.set(tentX + 1, 2, dz, 'green_wool')
    }
    plan.set(tentX + 1, 1, -4, 'green_wool')
  }
  plan.set(0, 1, 1, 'campfire')
  plan.set(-2, 1, 3, 'crafting_table')
  plan.set(-3, 1, 3, 'chest')
  plan.fill(3, 1, 3, 4, 1, 3, 'hay_block')
  plan.set(4, 2, 3, 'lantern')
  flag(plan, -5, 4, 'green_wool')
  plan.posts.push([0, 1, 3], [2, 1, 0], [-2, 1, 0])
}

const oreField = (plan: Blueprint, random: Random, radius: number, gems: boolean) => {
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dz = -radius; dz <= radius; dz++) {
      const distance = Math.hypot(dx, dz) / radius
      if (distance > 0.75 + random() * 0.25) continue
      const roll = random()
      const rich = 1 - distance
      if (gems) {
        if (roll < 0.3 + rich * 0.3) plan.set(dx, 0, dz, roll < 0.06 ? 'diamond_ore' : (roll < 0.2 ? 'amethyst_block' : 'emerald_ore'), true)
        if (roll < 0.05) plan.set(dx, 1, dz, 'amethyst_block', true)
      } else {
        if (roll < 0.35 + rich * 0.4) plan.set(dx, 0, dz, roll < 0.07 ? 'raw_gold_block' : 'gold_ore', true)
        if (roll < 0.2 + rich * 0.3) plan.set(dx, -1, dz, 'gold_ore', true)
        if (roll < 0.03) plan.set(dx, 1, dz, 'raw_gold_block', true)
      }
    }
  }
}

const crater = (plan: Blueprint, random: Random, centreX: number, centreZ: number, radius: number) => {
  const deepest = Math.max(2, Math.round(radius * 0.55))
  for (let dx = -radius - 1; dx <= radius + 1; dx++) {
    for (let dz = -radius - 1; dz <= radius + 1; dz++) {
      const distance = Math.hypot(dx, dz) / radius
      if (distance > 1.15) continue
      if (distance > 1) {
        if (random() < 0.5) plan.set(centreX + dx, 1, centreZ + dz, 'coarse_dirt', true)
        continue
      }
      const depth = Math.round((1 - distance * distance) * deepest)
      for (let down = 0; down < depth; down++) plan.set(centreX + dx, -down, centreZ + dz, 'air', true)
      plan.set(centreX + dx, -depth, centreZ + dz, random() < 0.3 ? 'blackstone' : (random() < 0.5 ? 'cobblestone' : 'coarse_dirt'), true)
    }
  }
}

const tankWreck = (plan: Blueprint, random: Random) => {
  crater(plan, random, 3, -2, 2)
  // Tracks, hull, turret and gun of a knocked-out tank.
  plan.fill(-3, 1, -1, 2, 1, -1, 'black_concrete')
  plan.fill(-3, 1, 1, 2, 1, 1, 'black_concrete')
  plan.fill(-3, 1, 0, 2, 1, 0, 'gray_concrete')
  plan.fill(-2, 2, -1, 1, 2, 1, 'gray_concrete')
  plan.fill(-1, 3, 0, 0, 3, 0, 'iron_block')
  plan.fill(1, 3, 0, 3, 3, 0, 'iron_bars')
  for (let i = 0; i < 5; i++) plan.set(between(random, -3, 2), between(random, 1, 2), between(random, -1, 1), random() < 0.5 ? 'air' : 'blackstone')
  plan.set(-1, 4, 0, 'cobweb')
}

const ruin = (plan: Blueprint, random: Random) => {
  const wallCount = between(random, 3, 5)
  for (let wall = 0; wall < wallCount; wall++) {
    const alongX = random() < 0.5
    const startX = between(random, -6, 2)
    const startZ = between(random, -6, 2)
    const length = between(random, 4, 7)
    let height = between(random, 2, 4)
    for (let i = 0; i < length; i++) {
      height = Math.max(1, Math.min(5, height + between(random, -1, 1)))
      for (let dy = 1; dy <= height; dy++) {
        const window = dy === 2 && i % 3 === 1 && height > 2
        plan.set(startX + (alongX ? i : 0), dy, startZ + (alongX ? 0 : i), window ? 'iron_bars' : worn(random), true)
      }
    }
  }
  plan.set(0, 1, 0, 'barrel', true)
  plan.set(1, 1, 0, 'cobweb', true)
  crater(plan, random, between(random, -4, 4), between(random, 3, 5), 2)
}

const build = (site: Site): SitePlan => {
  const plan = new Blueprint()
  const random = randomStream(site.seed)
  switch (site.kind) {
    case 'outpost': outpost(plan, random); break
    case 'watchtower': watchtower(plan); break
    case 'bunker': bunker(plan, random); break
    case 'radar': radar(plan, random); break
    case 'helipad': helipad(plan); break
    case 'camp': camp(plan); break
    case 'ore_field': oreField(plan, random, site.radius, false); break
    case 'gem_field': oreField(plan, random, site.radius, true); break
    case 'tank_wreck': tankWreck(plan, random); break
    case 'ruin': ruin(plan, random); break
    case 'craters':
      for (let i = between(random, 3, 6); i > 0; i--) crater(plan, random, between(random, -7, 7), between(random, -7, 7), between(random, 2, 4))
      break
  }
  return plan.finish(BUILT[site.kind])
}

export class Sites {
  private readonly cells = new Map<string, Site | undefined>()
  private readonly plans = new Map<string, SitePlan>()
  private readonly placeSeed: number

  constructor (private readonly terrain: Terrain) {
    this.placeSeed = hash2(terrain.seed, 0x51_7E, 0x0C_AF)
  }

  /** The site in one square of the site grid, if the seed put one there. */
  inCell (cellX: number, cellZ: number): Site | undefined {
    const key = `${cellX},${cellZ}`
    if (this.cells.has(key)) return this.cells.get(key)
    const site = this.decide(cellX, cellZ)
    if (this.cells.size > 512) this.cells.clear()
    this.cells.set(key, site)
    return site
  }

  private decide (cellX: number, cellZ: number): Site | undefined {
    const seed = hash2(this.placeSeed, cellX, cellZ)
    const random = randomStream(seed)
    if (random() > 0.62) return undefined
    const x = cellX * SITE_CELL + EDGE + Math.floor(random() * (SITE_CELL - EDGE * 2))
    const z = cellZ * SITE_CELL + EDGE + Math.floor(random() * (SITE_CELL - EDGE * 2))
    const centre = this.terrain.sample(x, z)
    const biomeKey = BIOMES[centre.biome].key
    const kind = pick(biomeKey === 'wasteland' ? IN_THE_SCAR : COMMON, random())
    const side = SIDE[kind]
    // New players get a little room before they meet the enemy.
    if (side === 'enemy' && Math.hypot(x, z) < 120) return undefined
    const radius = RADIUS[kind]
    let lowest = centre.height
    let highest = centre.height
    for (const [cornerX, cornerZ] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const { height } = this.terrain.sample(x + cornerX * radius, z + cornerZ * radius)
      lowest = Math.min(lowest, height)
      highest = Math.max(highest, height)
    }
    if (lowest <= SEA_LEVEL || highest > 150) return undefined
    if (highest - lowest > (BUILT[kind] ? 5 : 9)) return undefined
    return { kind, side, x, y: centre.height, z, radius, seed }
  }

  /** Every site whose square touches the given area. */
  touching (minX: number, minZ: number, maxX: number, maxZ: number) {
    const found: Site[] = []
    for (let cellX = Math.floor(minX / SITE_CELL); cellX <= Math.floor(maxX / SITE_CELL); cellX++) {
      for (let cellZ = Math.floor(minZ / SITE_CELL); cellZ <= Math.floor(maxZ / SITE_CELL); cellZ++) {
        const site = this.inCell(cellX, cellZ)
        if (site && site.x + site.radius >= minX && site.x - site.radius <= maxX && site.z + site.radius >= minZ && site.z - site.radius <= maxZ) found.push(site)
      }
    }
    return found
  }

  /** True when a spot belongs to a site, so no tree or plant grows through it. */
  covers (x: number, z: number, margin = 1) {
    const site = this.inCell(Math.floor(x / SITE_CELL), Math.floor(z / SITE_CELL))
    return site !== undefined && Math.abs(x - site.x) <= site.radius + margin && Math.abs(z - site.z) <= site.radius + margin
  }

  plan (site: Site) {
    const key = `${site.x},${site.z}`
    let plan = this.plans.get(key)
    if (!plan) {
      plan = build(site)
      if (this.plans.size > 48) this.plans.clear()
      this.plans.set(key, plan)
    }
    return plan
  }
}

/** A repeatable 0 to 1 number for one block of a site, for rules that need the same answer as the builder. */
export const siteChance = (site: Site, salt: number) => chance2(site.seed, salt, 0)
