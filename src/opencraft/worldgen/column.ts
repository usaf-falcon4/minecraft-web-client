// Builds one 16 by 16 column of the world as plain arrays: ground, caves, ores, military sites, trees, plants, snow and light.
// The result depends only on the seed and the chunk position, and it never reads a neighbouring chunk,
// so chunks can be made in any order and still fit together.
import { BIOMES, type BiomeDef, type TreeKind } from './biomes'
import { AIR, blockCode, blockName } from './blocks'
import { Noise, chance2, chance3, hash2, int32, randomStream } from './noise'
import { type Site, Sites } from './sites'
import { MAX_BUILD_Y, SEA_LEVEL, Terrain, type ColumnSample } from './terrain'
import { TREE_REACH, growTree, growsInWater, type Canvas } from './trees'

export interface ColumnData {
  /** Block codes for heights 0 to 255, at `(y << 8) | (z << 4) | x`. */
  blocks: Uint16Array
  /** Sky light from 0 to 15, at the same positions. */
  skyLight: Uint8Array
  /** The biome of every column, at `(z << 4) | x`. */
  biomes: Uint8Array
  /** Height of the ground in every column, at `(z << 4) | x`. */
  ground: Int16Array
  /** The highest height that holds a block. */
  top: number
}

const code = blockCode
const STONE = code('stone')
const DEEPSLATE = code('deepslate')
const BEDROCK = code('bedrock')
const WATER = code('water')
const LAVA = code('lava')
const DIRT = code('dirt')
const GRASS_BLOCK = code('grass_block')
const SNOWY_GRASS_BLOCK = code('grass_block[snowy=true]')
const PODZOL = code('podzol')
const COARSE_DIRT = code('coarse_dirt')
const MYCELIUM = code('mycelium')
const SAND = code('sand')
const RED_SAND = code('red_sand')
const SANDSTONE = code('sandstone')
const GRAVEL = code('gravel')
const CLAY = code('clay')
const ANDESITE = code('andesite')
const CALCITE = code('calcite')
const BLACKSTONE = code('blackstone')
const BASALT = code('basalt')
const SNOW_BLOCK = code('snow_block')
const SNOW = code('snow')
const ICE = code('ice')
const COBBLESTONE = code('cobblestone')
const CACTUS = code('cactus')
const SUGAR_CANE = code('sugar_cane')
const KELP = code('kelp')
const KELP_PLANT = code('kelp_plant')

/** Coloured layers of the badlands cliffs, from the bottom up, repeating. */
const BADLANDS_BANDS = [
  'terracotta', 'orange_terracotta', 'orange_terracotta', 'yellow_terracotta', 'orange_terracotta', 'red_terracotta', 'terracotta', 'white_terracotta',
  'orange_terracotta', 'brown_terracotta', 'orange_terracotta', 'light_gray_terracotta', 'red_terracotta', 'orange_terracotta', 'terracotta', 'yellow_terracotta',
].map(code)

interface Ore { ore: number, deep: number, veins: number, size: number, low: number, high: number, blob?: boolean, mountain?: boolean }
const ore = (name: string, veins: number, size: number, low: number, high: number): Ore => ({ ore: code(`${name}_ore`), deep: code(`deepslate_${name}_ore`), veins, size, low, high })
const blob = (name: string, veins: number, size: number, low: number, high: number): Ore => ({ ore: code(name), deep: code(name), veins, size, low, high, blob: true })
const ORES: Ore[] = [
  blob('dirt', 2, 12, 24, 130),
  blob('gravel', 2, 12, 4, 110),
  blob('andesite', 2, 14, 4, 100),
  blob('diorite', 2, 14, 4, 100),
  blob('granite', 2, 14, 4, 100),
  blob('tuff', 1, 14, 2, 14),
  ore('coal', 16, 10, 20, 140),
  ore('iron', 14, 6, 4, 72),
  ore('copper', 8, 8, 24, 96),
  ore('gold', 3, 6, 4, 34),
  ore('redstone', 5, 6, 2, 18),
  ore('lapis', 2, 5, 4, 34),
  ore('diamond', 2, 5, 2, 16),
  { ...ore('emerald', 4, 1, 70, 190), mountain: true },
]

/** The ground around a spawn point is compared at these steps away. */
const FLAT_CHECK: Array<[number, number]> = [[2, 0], [-2, 0], [0, 2], [0, -2], [4, 4], [-4, 4], [4, -4], [-4, -4]]
const TALL_PLANTS = new Set(['tall_grass', 'large_fern', 'sunflower', 'lilac', 'rose_bush', 'peony', 'tall_seagrass'])
const WIDE_TREES = new Set<TreeKind>(['mega_spruce', 'mega_jungle', 'dark_oak'])

// What a block is, for the rules below.
const KNOWN = 1
const REPLACEABLE = 2
const GREEN = 4
const SANDY = 8
const HARD = 16
const FALLS = 32
const LEAVES = 64

const baseName = (name: string) => {
  const bracket = name.indexOf('[')
  return bracket === -1 ? name : name.slice(0, bracket)
}

const smallPlants = new Set(['vine', 'snow', 'kelp_plant', 'bamboo', 'sugar_cane'])
for (const biome of BIOMES as readonly BiomeDef[]) {
  for (const [name] of [...biome.plants, ...biome.waterPlants ?? []]) smallPlants.add(baseName(name))
}
smallPlants.delete('pumpkin')
smallPlants.delete('melon')
smallPlants.delete('cactus')

const flagsOf = (name: string) => {
  if (name === 'air' || name === 'water') return KNOWN | REPLACEABLE
  if (name.endsWith('_leaves')) return KNOWN | REPLACEABLE | LEAVES
  if (smallPlants.has(name)) return KNOWN | REPLACEABLE
  if (name === 'lava') return KNOWN
  if (['grass_block', 'dirt', 'podzol', 'coarse_dirt', 'mud', 'mycelium', 'moss_block'].includes(name)) return KNOWN | GREEN
  if (name === 'sand' || name === 'red_sand') return KNOWN | SANDY | FALLS
  if (name === 'gravel') return KNOWN | HARD | FALLS
  return KNOWN | HARD
}

interface Plant { low: number, high: number, chance: number, soil: number, kind: 'plain' | 'tall' | 'cactus' | 'seagrass' | 'kelp' | 'lily_pad' }

const plantOf = ([name, chance]: readonly [string, number]): Plant => {
  const plain = baseName(name)
  if (TALL_PLANTS.has(plain)) return { low: code(`${plain}[half=lower]`), high: code(`${plain}[half=upper]`), chance, soil: GREEN, kind: 'tall' }
  let soil = GREEN
  let kind: Plant['kind'] = 'plain'
  if (plain === 'cactus') {
    soil = SANDY
    kind = 'cactus'
  } else if (plain === 'dead_bush') {
    soil = GREEN | SANDY | HARD
  } else if (plain.endsWith('mushroom') || plain === 'cobweb' || plain === 'moss_carpet') {
    soil = GREEN | HARD
  } else if (plain === 'kelp' || plain === 'seagrass' || plain === 'lily_pad') {
    kind = plain
  }
  return { low: code(name), high: AIR, chance, soil, kind }
}

const LAND_PLANTS = (BIOMES as readonly BiomeDef[]).map(biome => biome.plants.map(plantOf))
const WATER_PLANTS = (BIOMES as readonly BiomeDef[]).map(biome => (biome.waterPlants ?? []).map(plantOf))
const TOP_CODES = (BIOMES as readonly BiomeDef[]).map(biome => code(biome.top))
const FILLER_CODES = (BIOMES as readonly BiomeDef[]).map(biome => code(biome.filler))
const TREE_TOTALS = (BIOMES as readonly BiomeDef[]).map(biome => biome.trees.reduce((total, [, weight]) => total + weight, 0))

/** Light that reaches even the deepest cave, so players can always see a little. */
const DIM = 5
const LAVA_LEVEL = 9
const TUNNEL = 0.0062
const CAVERN = 0.5
const GRID = 18
const LATTICE_LAYERS = (MAX_BUILD_Y >> 2) + 2
/** How far the block index moves for a step west, east, north, south, down and up. */
const NEIGHBOUR_STEPS = [-1, 1, -16, 16, -256, 256]

export class ColumnBuilder {
  readonly terrain: Terrain
  readonly sites: Sites

  private readonly data: ColumnData = {
    blocks: new Uint16Array(65_536),
    skyLight: new Uint8Array(65_536),
    biomes: new Uint8Array(256),
    ground: new Int16Array(256),
    top: 0,
  }

  private readonly caveA: Noise
  private readonly caveB: Noise
  private readonly caveC: Noise
  private readonly patchNoise: Noise
  private readonly groveNoise: Noise
  private readonly surfaceSeed: number
  private readonly oreSeed: number
  private readonly treeSeed: number
  private readonly plantSeed: number

  private readonly gridHeights = new Int16Array(GRID * GRID)
  private readonly samples: ColumnSample[] = []
  /** 1 where a military site owns the column, 2 where the site also levelled the ground. */
  private readonly owned = new Uint8Array(256)
  private readonly snowy = new Uint8Array(256)
  private readonly lattice = new Float64Array(LATTICE_LAYERS * 25 * 3)
  private readonly columnA = new Float64Array(LATTICE_LAYERS)
  private readonly columnB = new Float64Array(LATTICE_LAYERS)
  private readonly columnC = new Float64Array(LATTICE_LAYERS)
  private readonly corners = new Float64Array(24)
  private readonly openTop = new Int16Array(256)
  private readonly coverTop = new Int16Array(256)
  private readonly queue = new Int32Array(65_536)
  private flags = new Uint8Array(512)
  private filters = new Uint8Array(512)
  private originX = 0
  private originZ = 0
  private readonly canvas: Canvas

  /** `lightFilter` tells how much sky light a block stops: 0 for none, 15 for all of it. */
  constructor (seed: number, private readonly lightFilter: (code: number) => number) {
    this.terrain = new Terrain(seed)
    this.sites = new Sites(this.terrain)
    let next = seed ^ 0x3C_6E_F3_72
    const fresh = () => {
      next = int32(Math.imul(next ^ 0x9E_37_79_B9, 0x85_EB_CA_6B) + 0x6A_09_E6_67)
      return next
    }
    this.caveA = new Noise(fresh())
    this.caveB = new Noise(fresh())
    this.caveC = new Noise(fresh())
    this.patchNoise = new Noise(fresh())
    this.groveNoise = new Noise(fresh())
    this.surfaceSeed = fresh()
    this.oreSeed = fresh()
    this.treeSeed = fresh()
    this.plantSeed = fresh()

    const { blocks } = this.data
    const place = (x: number, y: number, z: number, block: number, onlyAir: boolean) => {
      const localX = x - this.originX
      const localZ = z - this.originZ
      if (localX < 0 || localX > 15 || localZ < 0 || localZ > 15 || y < 1 || y > MAX_BUILD_Y) return
      const index = (y << 8) | (localZ << 4) | localX
      const there = blocks[index]
      if (there === AIR || (!onlyAir && (this.flag(there) & REPLACEABLE) !== 0)) blocks[index] = block
    }
    this.canvas = {
      solid: (x, y, z, block) => place(x, y, z, block, false),
      light: (x, y, z, block) => place(x, y, z, block, true),
    }
  }

  private flag (block: number) {
    if (block >= this.flags.length) this.grow(block)
    let flags = this.flags[block]
    if (flags === 0) {
      flags = flagsOf(baseName(blockName(block)))
      this.flags[block] = flags
      this.filters[block] = this.lightFilter(block)
    }
    return flags
  }

  private filter (block: number) {
    if (block >= this.flags.length || this.flags[block] === 0) this.flag(block)
    return this.filters[block]
  }

  private grow (block: number) {
    const size = Math.max(block + 1, this.flags.length * 2)
    const flags = new Uint8Array(size)
    flags.set(this.flags)
    this.flags = flags
    const filters = new Uint8Array(size)
    filters.set(this.filters)
    this.filters = filters
  }

  /**
   * Builds the chunk at the given chunk position.
   * The same arrays are reused by the next call, so copy what you need to keep.
   */
  build (chunkX: number, chunkZ: number): ColumnData {
    const { data } = this
    const originX = chunkX * 16
    const originZ = chunkZ * 16
    this.originX = originX
    this.originZ = originZ
    data.blocks.fill(AIR)
    data.skyLight.fill(15)
    this.owned.fill(0)

    let highest = 0
    for (let gridZ = 0; gridZ < GRID; gridZ++) {
      for (let gridX = 0; gridX < GRID; gridX++) {
        const sample = this.terrain.sample(originX + gridX - 1, originZ + gridZ - 1)
        this.gridHeights[gridZ * GRID + gridX] = sample.height
        if (gridX >= 1 && gridX <= 16 && gridZ >= 1 && gridZ <= 16) {
          const column = ((gridZ - 1) << 4) | (gridX - 1)
          this.samples[column] = sample
          data.biomes[column] = sample.biome
          data.ground[column] = sample.height
          if (sample.height > highest) highest = sample.height
        }
      }
    }

    const sites = this.sites.touching(originX, originZ, originX + 15, originZ + 15)
    for (const site of sites) {
      const level = this.sites.plan(site).level ? 2 : 1
      for (let z = Math.max(0, site.z - site.radius - originZ); z <= Math.min(15, site.z + site.radius - originZ); z++) {
        for (let x = Math.max(0, site.x - site.radius - originX); x <= Math.min(15, site.x + site.radius - originX); x++) this.owned[(z << 4) | x] = level
      }
    }

    for (let z = 0; z < 16; z++) {
      for (let x = 0; x < 16; x++) this.layGround(x, z)
    }
    this.carveCaves(highest)
    this.scatterOres(chunkX, chunkZ, highest)
    for (const site of sites) this.buildSite(site)
    this.growTrees()
    for (let z = 0; z < 16; z++) {
      for (let x = 0; x < 16; x++) this.growPlants(x, z)
    }
    let top = this.findTop(Math.min(MAX_BUILD_Y, highest + 48))
    top = this.layIceAndSnow(top)
    this.spreadLight(top)
    data.top = top
    return data
  }

  private slopeAt (x: number, z: number) {
    const grid = this.gridHeights
    const at = (z + 1) * GRID + x + 1
    const height = grid[at]
    return Math.max(Math.abs(grid[at - 1] - height), Math.abs(grid[at + 1] - height), Math.abs(grid[at - GRID] - height), Math.abs(grid[at + GRID] - height))
  }

  /** Bedrock, stone, the biome's top layers and water for one column. */
  private layGround (x: number, z: number) {
    const { blocks } = this.data
    const column = (z << 4) | x
    const worldX = this.originX + x
    const worldZ = this.originZ + z
    const sample = this.samples[column]
    const { height } = sample
    const { key } = BIOMES[sample.biome]
    const roll = chance2(this.surfaceSeed, worldX, worldZ)
    const patch = this.patchNoise.noise2(worldX / 22, worldZ / 22)
    const slope = this.slopeAt(x, z)

    const deep = 10 + Math.floor(roll * 5)
    blocks[column] = BEDROCK
    for (let y = 1; y <= height; y++) blocks[(y << 8) | column] = y < deep ? DEEPSLATE : STONE
    for (let y = 1; y <= 3; y++) {
      if (chance3(this.surfaceSeed, worldX, y, worldZ) < 1 - y * 0.25) blocks[(y << 8) | column] = BEDROCK
    }

    if (key === 'badlands') {
      const shift = Math.floor(sample.variety * 5) + 32
      for (let down = 0; down < 16 && height - down > 4; down++) blocks[((height - down) << 8) | column] = BADLANDS_BANDS[(height - down + shift) & 15]
      if (height < 72 && slope < 2) {
        blocks[(height << 8) | column] = RED_SAND
        blocks[((height - 1) << 8) | column] = RED_SAND
      }
    } else {
      let top = TOP_CODES[sample.biome]
      let filler = FILLER_CODES[sample.biome]
      let depth = 3 + Math.floor(roll * 2)
      let under = STONE
      let underDepth = 0
      switch (key) {
        case 'desert':
          depth = 4
          under = SANDSTONE
          underDepth = 5
          if (slope >= 3) top = SANDSTONE
          break
        case 'beach':
        case 'palm_beach':
        case 'snowy_beach':
          under = SANDSTONE
          underDepth = 2
          break
        case 'ocean':
        case 'warm_ocean':
        case 'river':
          if (patch > 0.38) top = filler = GRAVEL
          else if (patch < -0.48) top = filler = CLAY
          break
        case 'deep_ocean':
        case 'frozen_ocean':
        case 'frozen_river':
          if (patch > 0.42) top = filler = SAND
          break
        case 'stony_shore':
          if (patch > 0.3) top = GRAVEL
          else if (patch < -0.4) top = filler = ANDESITE
          break
        case 'stony_peaks':
          if (patch > 0.35) top = filler = CALCITE
          else if (patch < -0.4) top = filler = ANDESITE
          break
        case 'jagged_peaks':
        case 'snowy_slopes':
        case 'grove':
          if (key === 'jagged_peaks') {
            filler = SNOW_BLOCK
            depth = 2
          }
          if (slope >= 4) top = filler = STONE
          break
        case 'windswept_hills':
          if (patch > 0.36 || slope >= 3) top = filler = STONE
          else if (patch < -0.45) top = filler = GRAVEL
          break
        case 'old_growth_taiga':
          if (roll < 0.12) top = COARSE_DIRT
          break
        case 'savanna':
          if (roll < 0.04) top = COARSE_DIRT
          break
        case 'wasteland':
          if (patch > 0.36) top = GRAVEL
          else if (patch < -0.42) top = roll < 0.5 ? BLACKSTONE : BASALT
          else if (roll < 0.14) top = DIRT
          break
        default:
      }
      if (top === GRASS_BLOCK || top === PODZOL || top === COARSE_DIRT || top === MYCELIUM) {
        if (height < SEA_LEVEL) {
          // The floor of lakes and pools.
          if (height >= SEA_LEVEL - 2 && patch > 0.1) top = SAND
          else if (patch < -0.4) top = CLAY
          else top = patch > 0.34 ? GRAVEL : DIRT
        } else if (slope >= 3) {
          // Cliffs show bare rock.
          top = filler = STONE
        }
      }
      blocks[(height << 8) | column] = top
      for (let down = 1; down <= depth + underDepth && height - down > 4; down++) blocks[((height - down) << 8) | column] = down <= depth ? filler : under
    }

    for (let y = height + 1; y <= SEA_LEVEL; y++) blocks[(y << 8) | column] = WATER
  }

  /** The three cave fields at one corner of the cave lattice. */
  private caveFields (x: number, y: number, z: number, into: Float64Array, at: number) {
    into[at] = this.caveA.noise3(x / 54, y / 30, z / 54)
    into[at + 1] = this.caveB.noise3(x / 54 + 31.7, y / 30, z / 54 - 12.4)
    into[at + 2] = this.caveC.noise3(x / 76, y / 44, z / 76)
  }

  private isOpen (tunnelA: number, tunnelB: number, cavern: number, y: number, depth: number) {
    // Tunnels narrow as they near the surface, so only small openings break the ground.
    const narrowing = depth >= 8 ? 1 : 0.35 + depth * 0.08
    if (tunnelA * tunnelA + tunnelB * tunnelB < TUNNEL * narrowing) return true
    return depth >= 6 && y < 58 && cavern > CAVERN + Math.max(0, y - 34) * 0.012
  }

  /** Would the cave noise open this spot? Gives the same answer as the chunk builder, for spots in any chunk. */
  private caveOpensAt (x: number, y: number, z: number, depth: number) {
    const { corners } = this
    const baseX = Math.floor(x / 4) * 4
    const baseY = (y >> 2) * 4
    const baseZ = Math.floor(z / 4) * 4
    for (let i = 0; i < 8; i++) this.caveFields(baseX + (i & 1) * 4, baseY + (i >> 2) * 4, baseZ + ((i >> 1) & 1) * 4, corners, i * 3)
    const blendX = (x - baseX) / 4
    const blendZ = (z - baseZ) / 4
    const blendY = (y & 3) / 4
    const fields = [0, 0, 0]
    for (let field = 0; field < 3; field++) {
      const lowNear = corners[field] + (corners[3 + field] - corners[field]) * blendX
      const lowFar = corners[6 + field] + (corners[9 + field] - corners[6 + field]) * blendX
      const highNear = corners[12 + field] + (corners[15 + field] - corners[12 + field]) * blendX
      const highFar = corners[18 + field] + (corners[21 + field] - corners[18 + field]) * blendX
      const low = lowNear + (lowFar - lowNear) * blendZ
      const high = highNear + (highFar - highNear) * blendZ
      fields[field] = low + (high - low) * blendY
    }
    return this.isOpen(fields[0], fields[1], fields[2], y, depth)
  }

  private carveCaves (highest: number) {
    const { blocks } = this.data
    const { lattice, columnA, columnB, columnC, gridHeights } = this
    const layers = (highest >> 2) + 2
    for (let layer = 0; layer < layers; layer++) {
      for (let cornerZ = 0; cornerZ < 5; cornerZ++) {
        for (let cornerX = 0; cornerX < 5; cornerX++) {
          this.caveFields(this.originX + cornerX * 4, layer * 4, this.originZ + cornerZ * 4, lattice, ((layer * 5 + cornerZ) * 5 + cornerX) * 3)
        }
      }
    }

    for (let z = 0; z < 16; z++) {
      for (let x = 0; x < 16; x++) {
        const column = (z << 4) | x
        const at = (z + 1) * GRID + x + 1
        const height = gridHeights[at]
        // Keep caves away from water, which would otherwise hang in the air beside them.
        let limit = height < SEA_LEVEL + 4 ? height - 8 : height
        const lowest = Math.min(height, gridHeights[at - 1], gridHeights[at + 1], gridHeights[at - GRID], gridHeights[at + GRID])
        if (lowest < SEA_LEVEL) limit = Math.min(limit, lowest - 4)
        if (this.owned[column] === 2) limit = Math.min(limit, height - 12)
        if (limit < 1) continue

        const blendX = (x & 3) / 4
        const blendZ = (z & 3) / 4
        const columnLayers = (limit >> 2) + 2
        for (let layer = 0; layer < columnLayers; layer++) {
          const near = ((layer * 5 + (z >> 2)) * 5 + (x >> 2)) * 3
          const far = near + 15
          for (let field = 0; field < 3; field++) {
            const lowNear = lattice[near + field] + (lattice[near + 3 + field] - lattice[near + field]) * blendX
            const lowFar = lattice[far + field] + (lattice[far + 3 + field] - lattice[far + field]) * blendX
            const value = lowNear + (lowFar - lowNear) * blendZ
            if (field === 0) columnA[layer] = value
            else if (field === 1) columnB[layer] = value
            else columnC[layer] = value
          }
        }

        for (let y = 1; y <= limit; y++) {
          const layer = y >> 2
          const blendY = (y & 3) / 4
          const tunnelA = columnA[layer] + (columnA[layer + 1] - columnA[layer]) * blendY
          const tunnelB = columnB[layer] + (columnB[layer + 1] - columnB[layer]) * blendY
          const cavern = columnC[layer] + (columnC[layer + 1] - columnC[layer]) * blendY
          if (!this.isOpen(tunnelA, tunnelB, cavern, y, height - y)) continue
          const index = (y << 8) | column
          const there = blocks[index]
          // Sand and gravel would fall into the hole, so leave them and whatever holds them up.
          if (there === BEDROCK || there === AIR || (this.flag(there) & FALLS) !== 0 || (this.flag(blocks[index + 256]) & FALLS) !== 0) continue
          blocks[index] = y <= LAVA_LEVEL ? LAVA : AIR
        }
      }
    }
  }

  private scatterOres (chunkX: number, chunkZ: number, highest: number) {
    const { blocks } = this.data
    const random = randomStream(hash2(this.oreSeed, chunkX, chunkZ))
    for (const kind of ORES) {
      if (kind.mountain && highest < 100) continue
      for (let vein = 0; vein < kind.veins; vein++) {
        let x = 1 + Math.floor(random() * 14)
        let z = 1 + Math.floor(random() * 14)
        let y = kind.low + Math.floor(random() * (kind.high - kind.low))
        if (y > highest) continue
        for (let step = 0; step < kind.size; step++) {
          const reach = kind.blob ? 1 : 0
          for (let dy = 0; dy <= reach; dy++) {
            for (let dz = 0; dz <= reach; dz++) {
              for (let dx = 0; dx <= reach; dx++) {
                if (x + dx > 15 || z + dz > 15) continue
                const index = ((y + dy) << 8) | ((z + dz) << 4) | (x + dx)
                const there = blocks[index]
                if (there !== STONE && there !== DEEPSLATE) continue
                // Gravel would fall into a cave below it.
                if (kind.ore === GRAVEL && (blocks[index - 256] === AIR || blocks[index - 256] === LAVA)) continue
                if (there === STONE) blocks[index] = kind.ore
                else if (there === DEEPSLATE && !kind.blob) blocks[index] = kind.deep
              }
            }
          }
          switch (Math.floor(random() * 6)) {
            case 0: x = Math.min(15, x + 1); break
            case 1: x = Math.max(0, x - 1); break
            case 2: z = Math.min(15, z + 1); break
            case 3: z = Math.max(0, z - 1); break
            case 4: y = Math.min(MAX_BUILD_Y - 2, y + 1); break
            default: y = Math.max(1, y - 1)
          }
        }
      }
    }
  }

  private buildSite (site: Site) {
    const { blocks, ground } = this.data
    const plan = this.sites.plan(site)
    const localX = site.x - this.originX
    const localZ = site.z - this.originZ

    if (plan.level) {
      for (let z = Math.max(0, localZ - site.radius); z <= Math.min(15, localZ + site.radius); z++) {
        for (let x = Math.max(0, localX - site.radius); x <= Math.min(15, localX + site.radius); x++) {
          const column = (z << 4) | x
          const height = ground[column]
          for (let y = site.y + 1; y <= height; y++) blocks[(y << 8) | column] = AIR
          for (let y = Math.min(height, site.y - 1); y < site.y; y++) blocks[(y << 8) | column] = COBBLESTONE
          for (let y = site.y - 6; y < site.y - 1; y++) {
            if (blocks[(y << 8) | column] === AIR) blocks[(y << 8) | column] = COBBLESTONE
          }
          blocks[(site.y << 8) | column] = COARSE_DIRT
          ground[column] = site.y
        }
      }
    }

    const parts = plan.blocks
    for (let i = 0; i < parts.length; i += 5) {
      const x = localX + parts[i]
      const z = localZ + parts[i + 2]
      if (x < 0 || x > 15 || z < 0 || z > 15) continue
      const column = (z << 4) | x
      const y = (parts[i + 4] === 1 ? this.gridHeights[(z + 1) * GRID + x + 1] : site.y) + parts[i + 1]
      if (y < 2 || y > MAX_BUILD_Y) continue
      blocks[(y << 8) | column] = parts[i + 3]
    }
  }

  private growTrees () {
    const { terrain, canvas, treeSeed } = this
    const firstX = Math.floor((this.originX - TREE_REACH) / 4)
    const lastX = Math.floor((this.originX + 15 + TREE_REACH) / 4)
    const firstZ = Math.floor((this.originZ - TREE_REACH) / 4)
    const lastZ = Math.floor((this.originZ + 15 + TREE_REACH) / 4)
    for (let cellZ = firstZ; cellZ <= lastZ; cellZ++) {
      for (let cellX = firstX; cellX <= lastX; cellX++) {
        const spot = hash2(treeSeed, cellX, cellZ)
        const x = cellX * 4 + (spot & 3)
        const z = cellZ * 4 + ((spot >> 2) & 3)
        const sample = terrain.sample(x, z)
        const biome: BiomeDef = BIOMES[sample.biome]
        if (biome.treeChance === 0) continue
        // Groves and clearings: trees bunch up in some places and thin out in others.
        const grove = this.groveNoise.noise2(x / 48, z / 48)
        const chance = biome.treeChance * (grove > 0.35 ? 1.6 : (grove < -0.35 ? 0.35 : 1))
        if (((spot >>> 8) & 0xFF_FF) / 65_536 >= chance) continue

        let pick = ((spot >>> 24) / 256) * TREE_TOTALS[sample.biome]
        let kind = biome.trees[0][0]
        for (const [candidate, weight] of biome.trees) {
          pick -= weight
          if (pick < 0) {
            kind = candidate
            break
          }
        }

        let { height } = sample
        if (height < SEA_LEVEL && !(growsInWater(kind) && height >= SEA_LEVEL - 3)) continue
        const east = terrain.sample(x + 1, z).height
        const south = terrain.sample(x, z + 1).height
        const steepest = Math.max(Math.abs(east - height), Math.abs(south - height), Math.abs(terrain.sample(x - 1, z).height - height), Math.abs(terrain.sample(x, z - 1).height - height))
        if (steepest >= 3) continue
        if (this.sites.covers(x, z, 3)) continue
        if (this.caveOpensAt(x, height, z, 0) || this.caveOpensAt(x, height - 1, z, 1)) continue
        // Wide trunks stand on the lowest of their four corners.
        if (WIDE_TREES.has(kind)) height = Math.min(height, east, south, terrain.sample(x + 1, z + 1).height)

        growTree(kind, canvas, x, height + 1, z, randomStream(hash2(treeSeed ^ 0x5B_D1_E9_95, x, z)), biome.frozen === true || sample.temperature < -0.15)
      }
    }
  }

  private growPlants (x: number, z: number) {
    const { blocks, ground } = this.data
    const column = (z << 4) | x
    const sample = this.samples[column]
    const biome: BiomeDef = BIOMES[sample.biome]
    const { height } = sample
    // High, cold ground gets snow even where the biome is not a frozen one.
    const snowy = biome.frozen === true || (height > 104 && sample.temperature < -0.26)
    this.snowy[column] = snowy ? 1 : 0
    if (this.owned[column] !== 0 || ground[column] !== height) return
    const worldX = this.originX + x
    const worldZ = this.originZ + z
    const above = ((height + 1) << 8) | column
    let roll = chance2(this.plantSeed, worldX, worldZ)

    if (height < SEA_LEVEL) {
      if (blocks[above] !== WATER) return
      const depth = SEA_LEVEL - height
      for (const plant of WATER_PLANTS[sample.biome]) {
        if (roll >= plant.chance) {
          roll -= plant.chance
          continue
        }
        if (plant.kind === 'lily_pad') {
          if (!snowy && blocks[((SEA_LEVEL + 1) << 8) | column] === AIR) blocks[((SEA_LEVEL + 1) << 8) | column] = plant.low
        } else if (plant.kind === 'kelp') {
          if (depth < 4) return
          const length = 1 + Math.floor(chance2(this.plantSeed ^ 0x2F, worldX, worldZ) * (depth - 2))
          for (let up = 0; up < length; up++) blocks[above + (up << 8)] = KELP_PLANT
          blocks[above + (length << 8)] = KELP
        } else if (plant.high === AIR) {
          blocks[above] = plant.low
        } else if (depth >= 3) {
          blocks[above] = plant.low
          blocks[above + 256] = plant.high
        }
        return
      }
      return
    }

    if (blocks[above] !== AIR) return
    const soil = this.flag(blocks[above - 256])
    if (snowy) return

    // Sugar cane on the banks, right beside the water.
    if (height === SEA_LEVEL && (soil & (GREEN | SANDY)) !== 0 && roll > 0.9) {
      const at = (z + 1) * GRID + x + 1
      const grid = this.gridHeights
      if (grid[at - 1] < SEA_LEVEL || grid[at + 1] < SEA_LEVEL || grid[at - GRID] < SEA_LEVEL || grid[at + GRID] < SEA_LEVEL) {
        const tall = 1 + Math.floor((roll - 0.9) * 30)
        for (let up = 0; up < tall; up++) blocks[above + (up << 8)] = SUGAR_CANE
        return
      }
    }

    // Plants grow in patches: thick in some places and thin in others.
    const patch = 1 + this.groveNoise.noise2(worldX / 17 + 400, worldZ / 17) * 0.9
    for (const plant of LAND_PLANTS[sample.biome]) {
      const chance = plant.chance * patch
      if (roll >= chance) {
        roll -= chance
        continue
      }
      if ((soil & plant.soil) === 0) return
      if (plant.kind === 'tall') {
        if (blocks[above + 256] !== AIR) return
        blocks[above] = plant.low
        blocks[above + 256] = plant.high
      } else if (plant.kind === 'cactus') {
        // A cactus needs open air on all four sides.
        if ((x > 0 && blocks[above - 1] !== AIR) || (x < 15 && blocks[above + 1] !== AIR) || (z > 0 && blocks[above - 16] !== AIR) || (z < 15 && blocks[above + 16] !== AIR)) return
        const tall = 1 + Math.floor(chance2(this.plantSeed ^ 0x2F, worldX, worldZ) * 3)
        for (let up = 0; up < tall; up++) blocks[above + (up << 8)] = CACTUS
      } else {
        blocks[above] = plant.low
      }
      return
    }
  }

  private findTop (from: number) {
    const { blocks } = this.data
    for (let y = from; y > 0; y--) {
      const start = y << 8
      for (let i = start; i < start + 256; i++) {
        if (blocks[i] !== AIR) return y
      }
    }
    return 0
  }

  /** Freezes the water and lays snow in cold places. Returns the new highest block. */
  private layIceAndSnow (top: number) {
    const { blocks, ground } = this.data
    let newTop = top
    for (let column = 0; column < 256; column++) {
      if (this.snowy[column] === 0) continue
      const worldX = this.originX + (column & 15)
      const worldZ = this.originZ + (column >> 4)

      // Snow on whatever is highest: the ground, a treetop or a roof.
      let y = top
      while (y > 0 && blocks[(y << 8) | column] === AIR) y--
      const index = (y << 8) | column
      const there = blocks[index]
      if (there === WATER) {
        // The open sea keeps a few holes in the ice.
        const biome: BiomeDef = BIOMES[this.samples[column].biome]
        if (biome.key !== 'frozen_ocean' || this.patchNoise.noise2(worldX / 14 + 90, worldZ / 14) < 0.42) blocks[index] = ICE
      } else if (y < MAX_BUILD_Y && (this.filter(there) >= 15 || (this.flag(there) & LEAVES) !== 0)) {
        blocks[index + 256] = SNOW
        if (there === GRASS_BLOCK) blocks[index] = SNOWY_GRASS_BLOCK
        if (y + 1 > newTop) newTop = y + 1
      }

      // And on the ground under the trees.
      const height = ground[column]
      const floor = (height << 8) | column
      if (this.owned[column] === 0 && height < y && height >= SEA_LEVEL && blocks[floor + 256] === AIR && this.filter(blocks[floor]) >= 15) {
        blocks[floor + 256] = SNOW
        if (blocks[floor] === GRASS_BLOCK) blocks[floor] = SNOWY_GRASS_BLOCK
      }
    }
    return newTop
  }

  /**
   * Sky light. Open air is fully lit, light fades through leaves and water and seeps a little way sideways into caves.
   * Solid ground near the surface also carries light, so a hole dug by a player is not pitch black
   * (the game server does not work out new light when blocks change).
   */
  private spreadLight (top: number) {
    const { blocks, skyLight } = this.data
    const { openTop, coverTop, queue } = this

    for (let column = 0; column < 256; column++) {
      let light = 15
      let open = -1
      let cover = -1
      for (let y = top; y >= 0; y--) {
        const index = (y << 8) | column
        const there = blocks[index]
        if (there === AIR) {
          skyLight[index] = light
          continue
        }
        const stops = this.filter(there)
        if (stops > 0 && cover === -1) cover = y
        if (stops >= 15) {
          if (open === -1) open = y
          light = 0
          const depth = open - y
          skyLight[index] = depth < 5 ? 15 - depth * 2 : DIM
        } else {
          light = light > stops ? light - stops : 0
          skyLight[index] = light
        }
      }
      openTop[column] = open
      coverTop[column] = cover
    }

    // Light seeps sideways and down from lit cells into darker ones, losing one level for each step.
    let waiting = 0
    for (let column = 0; column < 256; column++) {
      const x = column & 15
      const z = column >> 4
      let reach = -1
      if (x > 0) reach = Math.max(reach, coverTop[column - 1])
      if (x < 15) reach = Math.max(reach, coverTop[column + 1])
      if (z > 0) reach = Math.max(reach, coverTop[column - 16])
      if (z < 15) reach = Math.max(reach, coverTop[column + 16])
      for (let y = Math.min(top, reach); y > openTop[column]; y--) {
        if (skyLight[(y << 8) | column] > 1 && waiting < queue.length) queue[waiting++] = (y << 8) | column
      }
    }
    while (waiting > 0) {
      const index = queue[--waiting]
      const light = skyLight[index]
      const x = index & 15
      const z = (index >> 4) & 15
      const y = index >> 8
      for (let side = 0; side < 6; side++) {
        // West, east, north, south, down, up: skip the sides that would leave the chunk.
        if ((side === 0 && x === 0) || (side === 1 && x === 15) || (side === 2 && z === 0) || (side === 3 && z === 15) || (side === 4 && y <= 1) || (side === 5 && y >= top)) continue
        const next = index + NEIGHBOUR_STEPS[side]
        const there = blocks[next]
        const stops = there === AIR ? 0 : this.filter(there)
        if (stops >= 15) continue
        const passed = light - 1 - stops
        if (passed > skyLight[next]) {
          skyLight[next] = passed
          if (passed > 1 && waiting < queue.length) queue[waiting++] = next
        }
      }
    }

    const end = (top + 1) << 8
    for (let index = 0; index < end; index++) {
      if (skyLight[index] < DIM) skyLight[index] = DIM
    }
  }

  /** A safe place for a new player: dry, fairly flat ground near the middle of the world, clear of trees and military sites. */
  findSpawn () {
    for (let ring = 0; ring < 40; ring++) {
      for (let step = 0; step < Math.max(1, ring * 8); step++) {
        const angle = (step / Math.max(1, ring * 8)) * Math.PI * 2
        const x = Math.round(Math.cos(angle) * ring * 8)
        const z = Math.round(Math.sin(angle) * ring * 8)
        const sample = this.terrain.sample(x, z)
        if (sample.height < SEA_LEVEL + 1 || sample.height > 110) continue
        const { key } = BIOMES[sample.biome]
        if (key === 'wasteland' || key === 'river' || this.sites.covers(x, z, 8)) continue
        // Open ground, not a ledge or a pit on a hillside.
        if (FLAT_CHECK.some(([dx, dz]) => Math.abs(this.terrain.sample(x + dx, z + dz).height - sample.height) > 1)) continue
        const data = this.build(Math.floor(x / 16), Math.floor(z / 16))
        const column = ((z & 15) << 4) | (x & 15)
        const floor = (sample.height << 8) | column
        if (this.filter(data.blocks[floor]) < 15) continue
        let clear = true
        for (let up = 1; up <= 12 && clear; up++) {
          const there = data.blocks[floor + (up << 8)]
          clear = there === AIR || (up === 1 && (this.flag(there) & (REPLACEABLE | LEAVES)) === REPLACEABLE && there !== WATER)
        }
        if (clear) return { x, y: sample.height + 1, z }
      }
    }
    return { x: 0, y: this.terrain.sample(0, 0).height + 2, z: 0 }
  }
}
