// Every living thing OpenCraft can put in a world: animals, monsters and the two armies.
// Pure data. The server layer turns these into Minecraft entities the game already knows how to draw.

/** wild = animals, monster = night creatures, enemy = the Crimson Legion, ally = the Allied Guard. */
export type Team = 'wild' | 'monster' | 'enemy' | 'ally'
/** passive never fights, neutral fights back, hostile hunts, guard hunts but stays near its post. */
export type Temper = 'passive' | 'neutral' | 'hostile' | 'guard'
export type Medium = 'land' | 'water' | 'air'
export type ProjectileKind = 'arrow' | 'snowball' | 'small_fireball'

export type Attack =
  | { kind: 'melee', damage: number, reach: number, cooldown: number }
  | { kind: 'ranged', damage: number, range: number, cooldown: number, projectile: ProjectileKind, speed: number }
  | { kind: 'explode', damage: number, radius: number, fuse: number }

export interface Drop {
  item: string
  min: number
  max: number
  /** 0..1, how often this drop appears at all. */
  chance?: number
}

export interface CreatureDef {
  key: string
  /** The Minecraft entity used to draw it. */
  entity: string
  /** Name tag for army units. */
  label?: string
  team: Team
  temper: Temper
  medium: Medium
  hp: number
  width: number
  height: number
  /** Blocks per second when it means it. Strolling is half of this. */
  speed: number
  /** How far it notices things, in blocks. */
  sight: number
  attack?: Attack
  burnsInSun?: boolean
  /** The item it holds. */
  hand?: string
  drops: Drop[]
  xp: number
}

const melee = (damage: number, cooldown = 1, reach = 1.6): Attack => ({ kind: 'melee', damage, reach, cooldown })
const ranged = (projectile: ProjectileKind, damage: number, range: number, cooldown: number, speed = 26): Attack => ({ kind: 'ranged', damage, range, cooldown, projectile, speed })
const drop = (item: string, min = 1, max = 1, chance?: number): Drop => ({ item, min, max, chance })

type Shape = Pick<CreatureDef, 'hp' | 'width' | 'height' | 'speed'> & Partial<Pick<CreatureDef, 'sight' | 'attack' | 'burnsInSun' | 'xp' | 'label' | 'entity' | 'hand'>>

const creature = (team: Team, temper: Temper, medium: Medium) => (key: string, shape: Shape, ...drops: Drop[]): CreatureDef => ({
  key,
  entity: key,
  team,
  temper,
  medium,
  sight: team === 'wild' ? 10 : 18,
  xp: team === 'wild' ? 2 : 5,
  drops,
  ...shape,
})

const animal = creature('wild', 'passive', 'land')
const wary = creature('wild', 'neutral', 'land')
const swimmer = creature('wild', 'passive', 'water')
const flyer = creature('wild', 'passive', 'air')
const monster = creature('monster', 'hostile', 'land')
const legion = creature('enemy', 'guard', 'land')
const guard = creature('ally', 'guard', 'land')

export const CREATURES: CreatureDef[] = [
  // Farm and field animals
  animal('cow', { hp: 10, width: 0.9, height: 1.4, speed: 3.4 }, drop('beef', 1, 3), drop('leather', 0, 2)),
  animal('mooshroom', { hp: 10, width: 0.9, height: 1.4, speed: 3.4 }, drop('beef', 1, 3), drop('red_mushroom', 0, 2)),
  animal('pig', { hp: 10, width: 0.9, height: 0.9, speed: 3.6 }, drop('porkchop', 1, 3)),
  animal('sheep', { hp: 8, width: 0.9, height: 1.3, speed: 3.4 }, drop('mutton', 1, 2), drop('white_wool', 1, 1)),
  animal('chicken', { hp: 4, width: 0.4, height: 0.7, speed: 3.4 }, drop('chicken', 1, 1), drop('feather', 0, 2)),
  animal('rabbit', { hp: 3, width: 0.4, height: 0.5, speed: 5.2 }, drop('rabbit', 0, 1), drop('rabbit_hide', 0, 1)),
  animal('horse', { hp: 22, width: 1.4, height: 1.6, speed: 5.4 }, drop('leather', 0, 2)),
  animal('fox', { hp: 10, width: 0.6, height: 0.7, speed: 5.4 }),
  animal('ocelot', { hp: 10, width: 0.6, height: 0.7, speed: 5.4 }),
  animal('turtle', { hp: 30, width: 1.2, height: 0.4, speed: 2 }, drop('seagrass', 0, 2)),
  animal('frog', { hp: 10, width: 0.5, height: 0.5, speed: 4 }),
  animal('camel', { hp: 32, width: 1.7, height: 2.3, speed: 4 }),
  animal('armadillo', { hp: 12, width: 0.7, height: 0.65, speed: 3 }),
  // Animals that fight back
  wary('wolf', { hp: 8, width: 0.6, height: 0.85, speed: 5.6, attack: melee(3), sight: 14 }),
  wary('llama', { hp: 22, width: 0.9, height: 1.87, speed: 3.8, attack: melee(2) }, drop('leather', 0, 2)),
  wary('goat', { hp: 10, width: 0.9, height: 1.3, speed: 4.4, attack: melee(2, 1.6) }),
  wary('panda', { hp: 20, width: 1.3, height: 1.25, speed: 3, attack: melee(6, 1.4) }, drop('bamboo', 0, 2)),
  wary('polar_bear', { hp: 30, width: 1.4, height: 1.4, speed: 5, attack: melee(6, 1.2), sight: 14 }, drop('cod', 0, 2)),
  // Water life
  swimmer('cod', { hp: 3, width: 0.5, height: 0.3, speed: 2.6 }, drop('cod', 1, 1)),
  swimmer('salmon', { hp: 3, width: 0.7, height: 0.4, speed: 2.8 }, drop('salmon', 1, 1)),
  swimmer('tropical_fish', { hp: 3, width: 0.5, height: 0.4, speed: 2.6 }, drop('tropical_fish', 1, 1)),
  swimmer('squid', { hp: 10, width: 0.8, height: 0.8, speed: 2.2 }, drop('ink_sac', 1, 3)),
  swimmer('glow_squid', { hp: 10, width: 0.8, height: 0.8, speed: 2.2 }, drop('glow_ink_sac', 1, 3)),
  swimmer('dolphin', { hp: 10, width: 0.9, height: 0.6, speed: 5 }, drop('cod', 0, 1)),
  swimmer('axolotl', { hp: 14, width: 0.75, height: 0.42, speed: 3 }),
  // Sky life
  flyer('bat', { hp: 6, width: 0.5, height: 0.9, speed: 4 }),
  flyer('parrot', { hp: 6, width: 0.5, height: 0.9, speed: 4.4 }, drop('feather', 1, 2)),
  // Night creatures
  monster('zombie', { hp: 20, width: 0.6, height: 1.95, speed: 4.2, attack: melee(3), burnsInSun: true }, drop('rotten_flesh', 0, 2), drop('iron_ingot', 1, 1, 0.03)),
  monster('husk', { hp: 20, width: 0.6, height: 1.95, speed: 4.2, attack: melee(3) }, drop('rotten_flesh', 0, 2)),
  monster('zombie_villager', { hp: 20, width: 0.6, height: 1.95, speed: 4.2, attack: melee(3), burnsInSun: true }, drop('rotten_flesh', 0, 2)),
  monster('drowned', { hp: 20, width: 0.6, height: 1.95, speed: 4, attack: melee(3), burnsInSun: true }, drop('rotten_flesh', 0, 2), drop('copper_ingot', 1, 1, 0.11)),
  monster('skeleton', { hand: 'bow', hp: 20, width: 0.6, height: 1.99, speed: 4.4, attack: ranged('arrow', 3, 15, 2), burnsInSun: true }, drop('bone', 0, 2), drop('arrow', 0, 2)),
  monster('stray', { hand: 'bow', hp: 20, width: 0.6, height: 1.99, speed: 4.4, attack: ranged('arrow', 3, 15, 2), burnsInSun: true }, drop('bone', 0, 2), drop('arrow', 0, 2)),
  monster('creeper', { hp: 20, width: 0.6, height: 1.7, speed: 4.4, attack: { kind: 'explode', damage: 22, radius: 3, fuse: 1.5 } }, drop('gunpowder', 0, 2)),
  monster('spider', { hp: 16, width: 1.4, height: 0.9, speed: 5.4, attack: melee(2) }, drop('string', 0, 2), drop('spider_eye', 1, 1, 0.33)),
  monster('cave_spider', { hp: 12, width: 0.7, height: 0.5, speed: 5.4, attack: melee(2) }, drop('string', 0, 2)),
  monster('slime', { hp: 16, width: 1, height: 1, speed: 3, attack: melee(3, 1.2, 1.2) }, drop('slime_ball', 0, 2)),
  monster('witch', { hp: 26, width: 0.6, height: 1.95, speed: 4, attack: ranged('snowball', 4, 10, 3, 14) }, drop('glowstone_dust', 0, 2), drop('redstone', 0, 2), drop('sugar', 0, 2)),
  monster('silverfish', { hp: 8, width: 0.4, height: 0.3, speed: 4.4, attack: melee(1) }),
  monster('enderman', { hp: 40, width: 0.6, height: 2.9, speed: 5.4, attack: melee(7), xp: 5 }, drop('ender_pearl', 0, 1)),
  // The Crimson Legion: holds the outposts, bunkers and towers.
  legion('conscript', { entity: 'pillager', label: 'Legion Conscript', hand: 'crossbow', hp: 24, width: 0.6, height: 1.95, speed: 4.4, attack: ranged('arrow', 4, 16, 2.2), xp: 6 }, drop('arrow', 0, 2), drop('gold_nugget', 1, 4)),
  legion('trooper', { entity: 'vindicator', label: 'Shock Trooper', hand: 'iron_axe', hp: 24, width: 0.6, height: 1.95, speed: 5.2, attack: melee(7, 1.4), xp: 6 }, drop('gold_nugget', 2, 5), drop('emerald', 0, 1)),
  legion('commander', { entity: 'evoker', label: 'Legion Commander', hp: 40, width: 0.6, height: 1.95, speed: 4, attack: ranged('small_fireball', 6, 18, 3, 20), xp: 12 }, drop('gold_ingot', 1, 3), drop('emerald', 1, 2)),
  legion('mammoth', { entity: 'ravager', label: 'Mammoth Walker', hp: 100, width: 1.95, height: 2.2, speed: 4.2, attack: melee(12, 1.8, 2.4), xp: 25 }, drop('iron_ingot', 2, 5), drop('gold_ingot', 1, 3)),
  // The Allied Guard: fights beside the player.
  guard('rifleman', { entity: 'snow_golem', label: 'Guard Rifleman', hp: 24, width: 0.7, height: 1.9, speed: 4.4, attack: ranged('snowball', 4, 16, 1.6), xp: 0 }),
  guard('mech', { entity: 'iron_golem', label: 'Guardian Mech', hp: 100, width: 1.4, height: 2.7, speed: 4, attack: melee(14, 1.6, 2.4), xp: 0 }, drop('iron_ingot', 3, 5)),
  guard('dog', { entity: 'wolf', label: 'Attack Dog', hp: 20, width: 0.6, height: 0.85, speed: 6.4, attack: melee(4, 0.8), xp: 0 }),
  guard('engineer', { entity: 'villager', label: 'Engineer', hp: 20, width: 0.6, height: 1.95, speed: 4, xp: 0 }),
]

const byKey = new Map(CREATURES.map(def => [def.key, def]))

export const creatureDef = (key: string) => byKey.get(key)

/** The plain creature that stands for a Minecraft entity name, so eggs and /summon get real stats too. */
export const creatureForEntity = (entity: string) => {
  const own = byKey.get(entity)
  return own?.entity === entity ? own : undefined
}

/** Who a creature picks a fight with on sight. */
export const isFoe = (mine: Team, theirs: Team | 'player') => {
  switch (mine) {
    case 'monster': return theirs === 'player' || theirs === 'ally'
    case 'enemy': return theirs === 'player' || theirs === 'ally'
    case 'ally': return theirs === 'monster' || theirs === 'enemy'
    default: return false
  }
}
