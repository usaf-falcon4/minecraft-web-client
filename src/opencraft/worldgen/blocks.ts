// Blocks the world generator places, as small numbers ("codes") so chunks can be built in plain arrays.
// A name can carry properties, for example `tall_grass[half=upper]` or `iron_bars[east=true,west=true]`.

const names: string[] = []
const codes = new Map<string, number>()

/** The code for a block name. New names get the next free code. */
export const blockCode = (name: string) => {
  let code = codes.get(name)
  if (code === undefined) {
    code = names.length
    names.push(name)
    codes.set(name, code)
  }
  return code
}

export const blockName = (code: number) => names[code]

export const AIR = blockCode('air')

/** Used when a game version does not have a block yet. A chain is followed until a block exists. */
const OLDER_VERSION_STAND_INS: Record<string, string> = {
  short_grass: 'grass',
  mud: 'dirt',
  cherry_log: 'birch_log',
  cherry_leaves: 'flowering_azalea_leaves',
  pink_petals: 'air',
  mangrove_log: 'jungle_log',
  mangrove_leaves: 'jungle_leaves',
  mangrove_roots: 'jungle_log',
  flowering_azalea_leaves: 'oak_leaves',
  azalea_leaves: 'oak_leaves',
  moss_block: 'mossy_cobblestone',
  moss_carpet: 'air',
  deepslate: 'stone',
  tuff: 'andesite',
  calcite: 'diorite',
  copper_ore: 'iron_ore',
  raw_gold_block: 'gold_block',
  raw_iron_block: 'iron_block',
  raw_copper_block: 'iron_block',
  copper_block: 'iron_block',
  cut_copper: 'iron_block',
  lightning_rod: 'iron_bars',
  amethyst_block: 'purple_stained_glass',
  powder_snow: 'snow_block',
  deepslate_coal_ore: 'coal_ore',
  deepslate_iron_ore: 'iron_ore',
  deepslate_copper_ore: 'iron_ore',
  deepslate_gold_ore: 'gold_ore',
  deepslate_redstone_ore: 'redstone_ore',
  deepslate_lapis_ore: 'lapis_ore',
  deepslate_diamond_ore: 'diamond_ore',
  blackstone: 'cobblestone',
  basalt: 'stone',
  target: 'hay_block',
  barrel: 'chest',
  lantern: 'glowstone',
  sweet_berry_bush: 'dead_bush',
  bamboo: 'sugar_cane',
  cornflower: 'blue_orchid',
  lily_of_the_valley: 'azure_bluet',
}

interface StateProperty { name: string, type: string, num_values: number, values?: unknown[] }
interface BlockData {
  minStateId?: number
  defaultState?: number
  states?: StateProperty[]
  filterLight?: number
  transparent?: boolean
  boundingBox?: string
}
export interface BlockRegistry { blocksByName: Record<string, BlockData | undefined> }

const parseName = (full: string) => {
  const bracket = full.indexOf('[')
  if (bracket === -1) return { name: full, properties: undefined }
  const properties: Record<string, string> = {}
  for (const pair of full.slice(bracket + 1, -1).split(',')) {
    const [key, value] = pair.split('=')
    properties[key] = value
  }
  return { name: full.slice(0, bracket), properties }
}

const valueIndex = (property: StateProperty, value: string) => {
  if (property.values) {
    const index = property.values.map(String).indexOf(value)
    return index === -1 ? undefined : index
  }
  if (property.type === 'bool') return value === 'true' ? 0 : 1
  const number = Number(value)
  return Number.isInteger(number) && number >= 0 && number < property.num_values ? number : undefined
}

/** The state number for a block with some properties changed from its default state. */
export const stateWithProperties = (block: BlockData, properties: Record<string, string>) => {
  const states = block.states ?? []
  const minStateId = block.minStateId ?? 0
  let offset = (block.defaultState ?? minStateId) - minStateId
  // The first property is the most significant "digit" of the state number.
  let weight = 1
  for (let i = states.length - 1; i >= 0; i--) {
    const property = states[i]
    const wanted = properties[property.name]
    if (wanted !== undefined) {
      const index = valueIndex(property, wanted)
      if (index !== undefined) {
        const current = Math.floor(offset / weight) % property.num_values
        offset += (index - current) * weight
      }
    }
    weight *= property.num_values
  }
  return minStateId + offset
}

/** Turns block codes into the state numbers of one game version, and knows how much light each block stops. */
export class BlockLookup {
  private stateIds = new Int32Array(256).fill(-1)
  private lightFilters = new Uint8Array(256)

  constructor (private readonly registry: BlockRegistry) {}

  private resolve (code: number) {
    if (code >= this.stateIds.length) {
      const stateIds = new Int32Array(Math.max(code + 1, this.stateIds.length * 2)).fill(-1)
      stateIds.set(this.stateIds)
      const lightFilters = new Uint8Array(stateIds.length)
      lightFilters.set(this.lightFilters)
      this.stateIds = stateIds
      this.lightFilters = lightFilters
    }
    const { name, properties } = parseName(names[code])
    let block: BlockData | undefined
    let current: string | undefined = name
    for (let hop = 0; hop < 4 && current && !block; hop++) {
      block = this.registry.blocksByName[current]
      if (!block) current = OLDER_VERSION_STAND_INS[current]
    }
    // Properties only make sense on the block they were written for.
    const usable = block && current === name ? properties : undefined
    const stateId = block ? (usable ? stateWithProperties(block, usable) : block.defaultState ?? block.minStateId ?? 0) : 0
    this.stateIds[code] = stateId
    this.lightFilters[code] = stateId === 0 || !block ? 0 : block.filterLight ?? (block.transparent ? 0 : 15)
    return stateId
  }

  stateId (code: number) {
    const known = code < this.stateIds.length ? this.stateIds[code] : -1
    return known === -1 ? this.resolve(code) : known
  }

  /** 0 lets sky light through unchanged, 15 stops it. */
  lightFilter (code: number) {
    this.stateId(code)
    return this.lightFilters[code]
  }
}
