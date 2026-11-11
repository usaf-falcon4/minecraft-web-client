// Tags: short labels on things ("thin-metal", "fragile", "explosive") and the reactions that belong to each label.
// To make a new kind of thing behave like metal, give it the metal tag. To make every metal thing do something new,
// add one reaction here. Nothing else has to know.
import { HIT_FX, MATERIALS, type Material, type Signal } from '../signals'

export type Tag = Material | 'fragile' | 'explosive' | 'bell' | 'vehicle'

/** What can happen to a tagged thing. */
export type TagEvent = 'shot' | 'struck' | 'blast' | 'crushed'

export type Thing =
  | { kind: 'block', name: string, x: number, y: number, z: number }
  | { kind: 'creature', tags: readonly Tag[] }
  | { kind: 'vehicle', tags: readonly Tag[] }
  | { kind: 'player' }

/** Where it happened and how hard. Power 1 is a normal bullet. */
export interface Touch {
  x: number
  y: number
  z: number
  power: number
}

/** What a reaction is allowed to do to the world. */
export interface ReactionWorld {
  signal (signal: Signal): void
  breakBlock (x: number, y: number, z: number): void
  explode (x: number, y: number, z: number, radius: number, damage: number): void
}

export type Reaction = (thing: Thing, touch: Touch, world: ReactionWorld) => void

const WOODS = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'mangrove', 'cherry', 'bamboo', 'crimson', 'warped', 'pale_oak']
const WOOD_THINGS = new Set(['chest', 'trapped_chest', 'barrel', 'crafting_table', 'bookshelf', 'chiseled_bookshelf', 'ladder', 'composter', 'note_block', 'jukebox', 'loom', 'lectern', 'campfire', 'soul_campfire', 'scaffolding', 'beehive', 'bee_nest', 'cartography_table', 'fletching_table', 'smithing_table', 'torch', 'wall_torch', 'stripped_bamboo_block', 'bamboo_block'])
const THIN_METAL = new Set(['hopper', 'iron_bars', 'chain', 'iron_chain', 'lantern', 'soul_lantern', 'iron_door', 'iron_trapdoor', 'lightning_rod', 'brewing_stand', 'heavy_weighted_pressure_plate', 'light_weighted_pressure_plate', 'rail', 'powered_rail', 'detector_rail', 'activator_rail', 'bell', 'tripwire_hook', 'grindstone', 'stonecutter'])
const ARMOURED_METAL = new Set(['iron_block', 'gold_block', 'netherite_block', 'raw_iron_block', 'raw_gold_block', 'raw_copper_block', 'copper_block', 'anvil', 'chipped_anvil', 'damaged_anvil', 'blast_furnace', 'ancient_debris'])
const EARTH = new Set(['dirt', 'grass_block', 'podzol', 'mycelium', 'coarse_dirt', 'rooted_dirt', 'mud', 'clay', 'farmland', 'dirt_path', 'soul_soil', 'packed_mud'])
const SAND = new Set(['sand', 'red_sand', 'gravel', 'soul_sand', 'suspicious_sand', 'suspicious_gravel'])
const FOLIAGE = new Set(['short_grass', 'grass', 'tall_grass', 'fern', 'large_fern', 'vine', 'cactus', 'melon', 'pumpkin', 'carved_pumpkin', 'hay_block', 'moss_block', 'moss_carpet', 'kelp', 'kelp_plant', 'seagrass', 'tall_seagrass', 'sugar_cane', 'lily_pad', 'dead_bush', 'azalea', 'flowering_azalea', 'sweet_berry_bush', 'wheat', 'carrots', 'potatoes', 'beetroots', 'dandelion', 'poppy', 'sunflower', 'lilac', 'rose_bush', 'peony', 'cornflower', 'allium', 'azure_bluet', 'oxeye_daisy', 'blue_orchid', 'lily_of_the_valley', 'pink_petals', 'red_mushroom', 'brown_mushroom', 'red_mushroom_block', 'brown_mushroom_block', 'mushroom_stem', 'cocoa', 'sea_pickle', 'dried_kelp_block', 'bamboo_sapling', 'big_dripleaf', 'small_dripleaf', 'spore_blossom', 'glow_lichen', 'hanging_roots', 'mangrove_roots', 'mangrove_propagule'])

const computeBlockTags = (name: string): Tag[] => {
  if (name === 'tnt') return ['explosive', 'earth']
  if (name === 'water' || name === 'bubble_column') return ['water']
  if (name.endsWith('_leaves') || name.endsWith('_sapling') || name.endsWith('_tulip') || FOLIAGE.has(name)) return ['foliage']
  if (name.includes('glass')) return ['glass', 'fragile']
  if (name.endsWith('ice') || name === 'glowstone' || name === 'sea_lantern' || name === 'beacon') return ['glass']
  if (name.includes('cauldron') || name.includes('copper') && !name.endsWith('_ore') && name !== 'copper_block' && name !== 'raw_copper_block') return ['thin-metal']
  if (name === 'bell') return ['thin-metal', 'bell']
  if (THIN_METAL.has(name)) return ['thin-metal']
  if (ARMOURED_METAL.has(name)) return ['armored-metal']
  if (name.endsWith('_wool') || name.endsWith('_carpet') || name.endsWith('_bed') || name.endsWith('_banner')) return ['cloth']
  if (name === 'snow' || name === 'snow_block' || name === 'powder_snow') return ['snow']
  if (SAND.has(name) || name.endsWith('_concrete_powder')) return ['sand']
  if (EARTH.has(name)) return ['earth']
  if (WOOD_THINGS.has(name) || name.endsWith('_log') || name.endsWith('_wood') || name.endsWith('_planks') || name.endsWith('_stem') || name.endsWith('_hyphae')
    || WOODS.some(wood => name.startsWith(`${wood}_`) || name.startsWith(`stripped_${wood}_`))) return ['wood']
  return ['stone']
}

const blockTagCache = new Map<string, readonly Tag[]>()

/** The tags of a block, by its Minecraft name. Anything unknown counts as stone. */
export const blockTags = (name: string): readonly Tag[] => {
  let tags = blockTagCache.get(name)
  if (!tags) {
    tags = computeBlockTags(name)
    blockTagCache.set(name, tags)
  }
  return tags
}

const CREATURE_TAGS: Record<string, readonly Tag[]> = {
  iron_golem: ['armored-metal'],
  skeleton: ['bone'],
  stray: ['bone'],
  wither_skeleton: ['bone'],
  skeleton_horse: ['bone'],
  snow_golem: ['snow'],
  slime: ['water'],
  shulker: ['stone'],
}
const PLAYER_TAGS: readonly Tag[] = ['flesh']

/** The tags of a creature, by the Minecraft entity that draws it. Flesh unless it is listed above. */
export const creatureTags = (entity: string): readonly Tag[] => CREATURE_TAGS[entity] ?? PLAYER_TAGS

export const tagsOf = (thing: Thing): readonly Tag[] => {
  if (thing.kind === 'block') return blockTags(thing.name)
  if (thing.kind === 'player') return PLAYER_TAGS
  return thing.tags
}

export const materialOf = (tags: readonly Tag[]): Material | undefined => tags.find((tag): tag is Material => (MATERIALS as readonly string[]).includes(tag))

/** The list of "when a thing with this tag gets this done to it, do that". */
export class Reactions {
  private readonly table = new Map<string, Reaction[]>()

  when (tag: Tag, event: TagEvent, reaction: Reaction) {
    const key = `${tag}:${event}`
    const list = this.table.get(key)
    if (list) list.push(reaction)
    else this.table.set(key, [reaction])
    return this
  }

  /** Does anything react to this? Lets callers skip work for the many blocks that do not care. */
  reactsTo (tags: readonly Tag[], event: TagEvent) {
    return tags.some(tag => this.table.has(`${tag}:${event}`))
  }

  /** Something happened to a thing: run every reaction its tags have for it. */
  touch (thing: Thing, event: TagEvent, touch: Touch, world: ReactionWorld) {
    for (const tag of tagsOf(thing)) {
      const list = this.table.get(`${tag}:${event}`)
      if (!list) continue
      for (const reaction of list) reaction(thing, touch, world)
    }
  }
}

/** The reactions every world starts with. */
export const defaultReactions = () => {
  const reactions = new Reactions()
  for (const material of MATERIALS) {
    // Bullets and arrows: each material has its own sound and its own bits flying off.
    reactions.when(material, 'shot', (_thing, { x, y, z, power }, world) => {
      world.signal({ sound: `hit.${material}`, fx: HIT_FX[material], x, y, z, power })
    })
    // Fists, swords and bumpers: the same voice, quieter and lower.
    reactions.when(material, 'struck', (_thing, { x, y, z, power }, world) => {
      world.signal({ sound: `hit.${material}`, x, y, z, power: power * 0.6, pitch: 0.8 })
    })
  }
  reactions.when('bell', 'shot', (_thing, { x, y, z }, world) => {
    world.signal({ sound: 'bell', x, y, z })
  })
  reactions.when('fragile', 'shot', (thing, { x, y, z, power }, world) => {
    if (thing.kind !== 'block' || power < 0.9) return
    world.breakBlock(thing.x, thing.y, thing.z)
    world.signal({ sound: 'glass.break', fx: 'shards', x, y, z })
  })
  const setOff: Reaction = (thing, _touch, world) => {
    if (thing.kind !== 'block') return
    world.breakBlock(thing.x, thing.y, thing.z)
    world.explode(thing.x + 0.5, thing.y + 0.5, thing.z + 0.5, 3, 24)
  }
  reactions.when('explosive', 'shot', setOff)
  reactions.when('explosive', 'blast', setOff)
  // Heavy vehicles flatten plants and leaves.
  reactions.when('foliage', 'crushed', (thing, { x, y, z }, world) => {
    if (thing.kind !== 'block') return
    world.breakBlock(thing.x, thing.y, thing.z)
    world.signal({ sound: 'hit.foliage', fx: 'leaves', x, y, z, power: 0.7 })
  })
  reactions.when('flesh', 'crushed', (_thing, { x, y, z }, world) => {
    world.signal({ sound: 'hit.flesh', fx: 'puff', x, y, z, power: 1.2, pitch: 0.8 })
  })
  return reactions
}
