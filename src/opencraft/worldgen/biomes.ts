// The lands of an OpenCraft world: what the ground is made of and what grows there.
// Creatures are chosen by the game's own biome name (`vanilla`), so they also work in worlds made before this generator.

export type TreeKind =
  | 'oak' | 'big_oak' | 'birch' | 'tall_birch' | 'spruce' | 'pine' | 'mega_spruce' | 'jungle' | 'mega_jungle' | 'jungle_bush'
  | 'acacia' | 'dark_oak' | 'cherry' | 'mangrove' | 'swamp_oak' | 'palm' | 'dead' | 'burnt' | 'red_mushroom' | 'brown_mushroom'
  | 'ice_spike' | 'boulder' | 'fallen_log' | 'bamboo_clump' | 'termite_mound'

export interface BiomeDef {
  key: string
  /** Game biome names, newest first. The first one the game version knows is used for colours, rain and snow. */
  vanilla: string[]
  /** Top block, and the few blocks under it. */
  top: string
  filler: string
  /** Covered with snow, and water freezes. */
  frozen?: boolean
  /** Chance that a 4 by 4 patch of ground starts a tree (or other large feature). */
  treeChance: number
  trees: Array<[TreeKind, number]>
  /** Small plants, with the chance for each ground block. */
  plants: Array<[string, number]>
  /** Plants that sit in or on water, with the chance for each water column. */
  waterPlants?: Array<[string, number]>
}

const def = (biome: BiomeDef) => biome

const oceanPlants: Array<[string, number]> = [['seagrass', 0.1], ['tall_seagrass', 0.03], ['kelp', 0.035]]

export const BIOMES = [
  def({ key: 'ocean', vanilla: ['ocean'], top: 'sand', filler: 'sand', treeChance: 0, trees: [], plants: [], waterPlants: oceanPlants }),
  def({ key: 'deep_ocean', vanilla: ['deep_ocean'], top: 'gravel', filler: 'gravel', treeChance: 0, trees: [], plants: [], waterPlants: [['kelp', 0.06], ['seagrass', 0.04]] }),
  def({ key: 'warm_ocean', vanilla: ['warm_ocean', 'lukewarm_ocean', 'ocean'], top: 'sand', filler: 'sand', treeChance: 0, trees: [], plants: [], waterPlants: [['seagrass', 0.22], ['tall_seagrass', 0.06]] }),
  def({ key: 'frozen_ocean', vanilla: ['frozen_ocean'], top: 'gravel', filler: 'gravel', frozen: true, treeChance: 0, trees: [], plants: [] }),
  def({ key: 'river', vanilla: ['river'], top: 'sand', filler: 'gravel', treeChance: 0, trees: [], plants: [], waterPlants: [['seagrass', 0.12]] }),
  def({ key: 'frozen_river', vanilla: ['frozen_river'], top: 'gravel', filler: 'gravel', frozen: true, treeChance: 0, trees: [], plants: [] }),
  def({ key: 'beach', vanilla: ['beach'], top: 'sand', filler: 'sand', treeChance: 0, trees: [], plants: [] }),
  def({ key: 'palm_beach', vanilla: ['beach'], top: 'sand', filler: 'sand', treeChance: 0.07, trees: [['palm', 1]], plants: [['dead_bush', 0.004]] }),
  def({ key: 'snowy_beach', vanilla: ['snowy_beach'], top: 'sand', filler: 'sand', frozen: true, treeChance: 0, trees: [], plants: [] }),
  def({ key: 'stony_shore', vanilla: ['stony_shore'], top: 'stone', filler: 'stone', treeChance: 0, trees: [], plants: [] }),
  def({
    key: 'plains',
    vanilla: ['plains'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.012,
    trees: [['oak', 5], ['big_oak', 1], ['fallen_log', 0.5]],
    plants: [['short_grass', 0.28], ['tall_grass', 0.03], ['dandelion', 0.01], ['poppy', 0.008], ['azure_bluet', 0.004], ['oxeye_daisy', 0.004], ['cornflower', 0.003], ['pumpkin', 0.0006]],
  }),
  def({
    key: 'sunflower_plains',
    vanilla: ['sunflower_plains'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.008,
    trees: [['oak', 1]],
    plants: [['short_grass', 0.25], ['sunflower', 0.045], ['tall_grass', 0.03], ['dandelion', 0.01]],
  }),
  def({
    key: 'forest',
    vanilla: ['forest'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.5,
    trees: [['oak', 7], ['birch', 2], ['big_oak', 0.6], ['fallen_log', 0.3]],
    plants: [['short_grass', 0.12], ['poppy', 0.006], ['dandelion', 0.006], ['lilac', 0.004], ['rose_bush', 0.003], ['peony', 0.003], ['lily_of_the_valley', 0.004], ['brown_mushroom', 0.002], ['red_mushroom', 0.002]],
  }),
  def({
    key: 'flower_forest',
    vanilla: ['flower_forest'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.25,
    trees: [['oak', 5], ['birch', 4]],
    plants: [['short_grass', 0.1], ['allium', 0.03], ['red_tulip', 0.025], ['orange_tulip', 0.025], ['white_tulip', 0.025], ['pink_tulip', 0.025], ['oxeye_daisy', 0.03], ['cornflower', 0.03], ['lily_of_the_valley', 0.02], ['poppy', 0.03], ['dandelion', 0.03], ['lilac', 0.015], ['rose_bush', 0.015], ['peony', 0.015]],
  }),
  def({
    key: 'birch_forest',
    vanilla: ['birch_forest'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.5,
    trees: [['birch', 8], ['tall_birch', 2], ['fallen_log', 0.2]],
    plants: [['short_grass', 0.14], ['lily_of_the_valley', 0.006], ['dandelion', 0.005], ['lilac', 0.004]],
  }),
  def({
    key: 'dark_forest',
    vanilla: ['dark_forest'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.8,
    trees: [['dark_oak', 8], ['oak', 1], ['red_mushroom', 0.5], ['brown_mushroom', 0.5]],
    plants: [['short_grass', 0.1], ['brown_mushroom', 0.012], ['red_mushroom', 0.012], ['rose_bush', 0.004], ['fern', 0.03]],
  }),
  def({
    key: 'swamp',
    vanilla: ['swamp'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.2,
    trees: [['swamp_oak', 1]],
    plants: [['short_grass', 0.2], ['blue_orchid', 0.012], ['brown_mushroom', 0.01], ['dead_bush', 0.003], ['fern', 0.03]],
    waterPlants: [['lily_pad', 0.1], ['seagrass', 0.15]],
  }),
  def({
    key: 'mangrove_swamp',
    vanilla: ['mangrove_swamp', 'swamp'],
    top: 'mud',
    filler: 'mud',
    treeChance: 0.5,
    trees: [['mangrove', 1]],
    plants: [['moss_carpet', 0.06], ['short_grass', 0.05], ['fern', 0.03]],
    waterPlants: [['lily_pad', 0.05], ['seagrass', 0.2]],
  }),
  def({
    key: 'taiga',
    vanilla: ['taiga'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.5,
    trees: [['spruce', 8], ['pine', 2], ['fallen_log', 0.2]],
    plants: [['fern', 0.12], ['short_grass', 0.06], ['large_fern', 0.03], ['sweet_berry_bush[age=3]', 0.012], ['brown_mushroom', 0.003]],
  }),
  def({
    key: 'old_growth_taiga',
    vanilla: ['old_growth_spruce_taiga', 'old_growth_pine_taiga', 'taiga'],
    top: 'podzol',
    filler: 'dirt',
    treeChance: 0.42,
    trees: [['mega_spruce', 3], ['spruce', 4], ['pine', 3], ['boulder', 0.5], ['fallen_log', 0.3]],
    plants: [['fern', 0.15], ['large_fern', 0.05], ['brown_mushroom', 0.012], ['red_mushroom', 0.008], ['dead_bush', 0.004], ['sweet_berry_bush[age=3]', 0.006]],
  }),
  def({ key: 'snowy_plains', vanilla: ['snowy_plains'], top: 'grass_block', filler: 'dirt', frozen: true, treeChance: 0.015, trees: [['spruce', 1]], plants: [] }),
  def({ key: 'snowy_taiga', vanilla: ['snowy_taiga'], top: 'grass_block', filler: 'dirt', frozen: true, treeChance: 0.42, trees: [['spruce', 8], ['pine', 2]], plants: [] }),
  def({ key: 'ice_spikes', vanilla: ['ice_spikes'], top: 'snow_block', filler: 'snow_block', frozen: true, treeChance: 0.14, trees: [['ice_spike', 1]], plants: [] }),
  def({
    key: 'savanna',
    vanilla: ['savanna'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.055,
    trees: [['acacia', 9], ['oak', 1], ['termite_mound', 0.6]],
    plants: [['short_grass', 0.5], ['tall_grass', 0.12]],
  }),
  def({
    key: 'jungle',
    vanilla: ['jungle'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.75,
    trees: [['jungle', 6], ['jungle_bush', 4], ['mega_jungle', 1.2]],
    plants: [['short_grass', 0.3], ['fern', 0.15], ['large_fern', 0.05], ['melon', 0.004], ['blue_orchid', 0.004]],
  }),
  def({
    key: 'bamboo_jungle',
    vanilla: ['bamboo_jungle', 'jungle'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.6,
    trees: [['bamboo_clump', 6], ['jungle', 2], ['jungle_bush', 1], ['mega_jungle', 0.5]],
    plants: [['short_grass', 0.25], ['fern', 0.12], ['large_fern', 0.04]],
  }),
  def({ key: 'desert', vanilla: ['desert'], top: 'sand', filler: 'sand', treeChance: 0, trees: [], plants: [['cactus', 0.005], ['dead_bush', 0.012]] }),
  def({ key: 'badlands', vanilla: ['badlands'], top: 'red_sand', filler: 'orange_terracotta', treeChance: 0, trees: [], plants: [['cactus', 0.002], ['dead_bush', 0.015]] }),
  def({
    key: 'meadow',
    vanilla: ['meadow', 'plains'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.006,
    trees: [['big_oak', 1], ['birch', 1]],
    plants: [['short_grass', 0.3], ['tall_grass', 0.15], ['dandelion', 0.04], ['poppy', 0.03], ['allium', 0.03], ['azure_bluet', 0.04], ['cornflower', 0.04], ['oxeye_daisy', 0.04]],
  }),
  def({
    key: 'cherry_grove',
    vanilla: ['cherry_grove', 'meadow', 'plains'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.3,
    trees: [['cherry', 1]],
    plants: [['pink_petals', 0.3], ['short_grass', 0.2], ['tall_grass', 0.03]],
  }),
  def({ key: 'grove', vanilla: ['grove', 'snowy_taiga'], top: 'snow_block', filler: 'dirt', frozen: true, treeChance: 0.4, trees: [['spruce', 6], ['pine', 3]], plants: [] }),
  def({ key: 'snowy_slopes', vanilla: ['snowy_slopes', 'snowy_plains'], top: 'snow_block', filler: 'snow_block', frozen: true, treeChance: 0, trees: [], plants: [] }),
  def({ key: 'jagged_peaks', vanilla: ['jagged_peaks', 'frozen_peaks', 'snowy_plains'], top: 'snow_block', filler: 'stone', frozen: true, treeChance: 0, trees: [], plants: [] }),
  def({ key: 'stony_peaks', vanilla: ['stony_peaks', 'windswept_hills'], top: 'stone', filler: 'stone', treeChance: 0, trees: [], plants: [] }),
  def({
    key: 'windswept_hills',
    vanilla: ['windswept_hills'],
    top: 'grass_block',
    filler: 'dirt',
    treeChance: 0.05,
    trees: [['spruce', 3], ['oak', 2], ['boulder', 1]],
    plants: [['short_grass', 0.1], ['fern', 0.02]],
  }),
  def({
    key: 'mushroom_fields',
    vanilla: ['mushroom_fields'],
    top: 'mycelium',
    filler: 'dirt',
    treeChance: 0.1,
    trees: [['red_mushroom', 1], ['brown_mushroom', 1]],
    plants: [['red_mushroom', 0.03], ['brown_mushroom', 0.03]],
  }),
  // The Scar: an old battlefield. Burnt trees, craters and wrecks; soldiers of both sides roam here.
  def({
    key: 'wasteland',
    vanilla: ['windswept_gravelly_hills', 'windswept_hills'],
    top: 'coarse_dirt',
    filler: 'dirt',
    treeChance: 0.1,
    trees: [['burnt', 5], ['dead', 3], ['fallen_log', 1]],
    plants: [['dead_bush', 0.035], ['short_grass', 0.02], ['cobweb', 0.0015]],
  }),
] as const satisfies readonly BiomeDef[]

export type BiomeKey = typeof BIOMES[number]['key']

const indexByKey = new Map<string, number>(BIOMES.map((biome, index) => [biome.key, index]))

export const biomeIndex = (key: BiomeKey) => indexByKey.get(key)!

export const biomeDef = (index: number): BiomeDef => BIOMES[index]
