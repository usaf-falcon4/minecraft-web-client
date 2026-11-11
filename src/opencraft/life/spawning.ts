// Which creatures live where, and when they show up.
// Works from the biome's name, so it fits OpenCraft worlds and the classic ones.
import type { Random } from './brain'

export type Habitat =
  | 'ocean' | 'frozen_ocean' | 'river' | 'beach' | 'plains' | 'forest' | 'dark_forest' | 'swamp' | 'taiga' | 'snow'
  | 'savanna' | 'jungle' | 'desert' | 'badlands' | 'mountain' | 'mushroom' | 'wasteland'

export type Place = 'surface' | 'cave' | 'water'

export interface SpawnRule {
  creature: string
  weight: number
  group: [number, number]
}

const HABITAT_WORDS: Array<[string, Habitat]> = [
  ['wasteland', 'wasteland'],
  ['mushroom', 'mushroom'],
  ['frozen_ocean', 'frozen_ocean'],
  ['ocean', 'ocean'],
  ['river', 'river'],
  ['beach', 'beach'],
  ['shore', 'beach'],
  ['dark_forest', 'dark_forest'],
  ['swamp', 'swamp'],
  ['jungle', 'jungle'],
  ['savanna', 'savanna'],
  ['badlands', 'badlands'],
  ['desert', 'desert'],
  ['snowy_taiga', 'snow'],
  ['taiga', 'taiga'],
  ['grove', 'forest'],
  ['snowy', 'snow'],
  ['ice', 'snow'],
  ['frozen', 'snow'],
  ['peaks', 'mountain'],
  ['hills', 'mountain'],
  ['slopes', 'mountain'],
  ['meadow', 'plains'],
  ['forest', 'forest'],
]

export const habitatOf = (biomeName: string): Habitat => {
  for (const [word, habitat] of HABITAT_WORDS) {
    if (biomeName.includes(word)) return habitat
  }
  return 'plains'
}

const rule = (creature: string, weight: number, min = 1, max = 1): SpawnRule => ({ creature, weight, group: [min, max] })

const FARM = [rule('cow', 8, 2, 4), rule('sheep', 10, 2, 4), rule('pig', 8, 2, 4), rule('chicken', 8, 2, 4)]

const ANIMALS: Record<Habitat, SpawnRule[]> = {
  plains: [...FARM, rule('horse', 5, 2, 5), rule('rabbit', 3, 1, 3)],
  forest: [...FARM, rule('wolf', 4, 2, 4), rule('fox', 3, 1, 2), rule('rabbit', 3, 1, 3)],
  dark_forest: [rule('pig', 6, 2, 4), rule('wolf', 5, 2, 4), rule('fox', 3, 1, 2), rule('bat', 2, 1, 2)],
  swamp: [rule('frog', 8, 2, 4), rule('pig', 4, 1, 3), rule('chicken', 4, 1, 3), rule('turtle', 2, 1, 2)],
  taiga: [rule('wolf', 8, 2, 4), rule('fox', 8, 1, 3), rule('rabbit', 4, 2, 3), rule('sheep', 6, 2, 4)],
  snow: [rule('polar_bear', 4, 1, 2), rule('rabbit', 8, 2, 3), rule('fox', 5, 1, 2), rule('wolf', 3, 2, 3)],
  savanna: [rule('horse', 6, 2, 5), rule('llama', 6, 2, 4), rule('armadillo', 5, 1, 3), rule('cow', 6, 2, 4), rule('sheep', 5, 2, 4)],
  jungle: [rule('parrot', 10, 1, 3), rule('ocelot', 6, 1, 2), rule('panda', 5, 1, 2), rule('chicken', 6, 2, 4), rule('pig', 4, 2, 3)],
  desert: [rule('rabbit', 8, 2, 3), rule('camel', 4, 1, 2), rule('armadillo', 3, 1, 2)],
  badlands: [rule('armadillo', 6, 1, 3), rule('rabbit', 4, 1, 3), rule('llama', 3, 2, 3)],
  mountain: [rule('goat', 10, 1, 3), rule('llama', 5, 2, 4), rule('sheep', 5, 2, 3), rule('rabbit', 3, 1, 2)],
  mushroom: [rule('mooshroom', 10, 3, 6)],
  beach: [rule('turtle', 8, 1, 3), rule('chicken', 3, 1, 2), rule('rabbit', 2, 1, 2)],
  river: [rule('frog', 3, 1, 2), rule('chicken', 3, 1, 2)],
  ocean: [],
  frozen_ocean: [rule('polar_bear', 6, 1, 2)],
  wasteland: [rule('rabbit', 2, 1, 2)],
}

const FISH: Record<string, SpawnRule[]> = {
  ocean: [rule('cod', 10, 3, 6), rule('salmon', 4, 2, 4), rule('tropical_fish', 5, 3, 6), rule('squid', 6, 1, 3), rule('glow_squid', 2, 1, 2), rule('dolphin', 3, 1, 2)],
  frozen_ocean: [rule('salmon', 10, 2, 4), rule('cod', 6, 2, 4), rule('squid', 3, 1, 2)],
  river: [rule('salmon', 10, 1, 4), rule('cod', 3, 1, 3), rule('squid', 1, 1, 2)],
  swamp: [rule('cod', 4, 1, 3), rule('axolotl', 3, 1, 2)],
  other: [rule('cod', 6, 1, 3), rule('salmon', 4, 1, 3)],
}

const NIGHT = [rule('zombie', 10, 1, 3), rule('skeleton', 9, 1, 2), rule('creeper', 8), rule('spider', 8, 1, 2), rule('enderman', 1), rule('witch', 1)]

const MONSTERS: Partial<Record<Habitat, SpawnRule[]>> = {
  desert: [rule('husk', 12, 1, 3), rule('skeleton', 8, 1, 2), rule('creeper', 8), rule('spider', 6, 1, 2)],
  badlands: [rule('husk', 8, 1, 3), rule('skeleton', 10, 1, 2), rule('creeper', 8), rule('spider', 6, 1, 2)],
  snow: [rule('stray', 12, 1, 2), rule('zombie', 8, 1, 3), rule('creeper', 6), rule('spider', 6, 1, 2)],
  swamp: [rule('slime', 10, 1, 3), rule('witch', 4), rule('zombie', 8, 1, 3), rule('skeleton', 6, 1, 2), rule('creeper', 6)],
  dark_forest: [rule('spider', 12, 1, 3), rule('zombie', 10, 2, 4), rule('skeleton', 8, 1, 2), rule('creeper', 8), rule('witch', 3), rule('enderman', 2)],
  mushroom: [],
  // The Scar is the Legion's ground: its patrols replace the usual night creatures.
  wasteland: [rule('conscript', 10, 2, 3), rule('trooper', 6, 1, 2), rule('zombie', 6, 1, 3), rule('skeleton', 6, 1, 2), rule('creeper', 5)],
}

const CAVE = [rule('zombie', 10, 1, 2), rule('skeleton', 9, 1, 2), rule('creeper', 7), rule('spider', 7), rule('cave_spider', 4, 1, 3), rule('silverfish', 2, 1, 3), rule('enderman', 1)]
const CAVE_LIFE = [rule('bat', 8, 1, 3)]

const NIGHT_WATER = [rule('drowned', 10, 1, 2)]

export interface SpawnSpot {
  habitat: Habitat
  place: Place
  /** It is night, or a thunderstorm has turned day into dusk. */
  dark: boolean
  /** Monsters only come when the world is not peaceful. */
  monsters: boolean
}

/** The lists a spot can draw from: `[peaceful rules, monster rules]`. */
export const rulesFor = ({ habitat, place }: Pick<SpawnSpot, 'habitat' | 'place'>): [SpawnRule[], SpawnRule[]] => {
  switch (place) {
    case 'water': return [FISH[habitat] ?? FISH.other, NIGHT_WATER]
    case 'cave': return [CAVE_LIFE, CAVE]
    default: return [ANIMALS[habitat], MONSTERS[habitat] ?? NIGHT]
  }
}

const weighted = (rules: SpawnRule[], known: (creature: string) => boolean, random: Random) => {
  const usable = rules.filter(entry => known(entry.creature))
  let total = 0
  for (const entry of usable) total += entry.weight
  if (total === 0) return undefined
  let roll = random() * total
  for (const entry of usable) {
    roll -= entry.weight
    if (roll < 0) return entry
  }
  return usable.at(-1)
}

/** Picks what should appear at a spot, or nothing. `wantMonster` chooses between the two lists. */
export const pickSpawn = (spot: SpawnSpot, wantMonster: boolean, known: (creature: string) => boolean, random: Random) => {
  const [peaceful, monsters] = rulesFor(spot)
  if (wantMonster) {
    if (!spot.monsters) return undefined
    // Cave monsters come at any hour. Surface and sea monsters wait for the dark.
    return spot.dark || spot.place === 'cave' ? weighted(monsters, known, random) : undefined
  }
  return weighted(peaceful, known, random)
}

export const groupSize = (entry: SpawnRule, random: Random) => entry.group[0] + Math.floor(random() * (entry.group[1] - entry.group[0] + 1))

/** Minecraft's clock: 0 is sunrise, 13000 to 23000 is night. */
export const isNight = (time: number) => {
  const hour = ((time % 24_000) + 24_000) % 24_000
  return hour >= 13_000 && hour < 23_000
}

/** How many of each kind may live near one player. */
export const CAPS = { animals: 14, monsters: 12, fish: 8 } as const
