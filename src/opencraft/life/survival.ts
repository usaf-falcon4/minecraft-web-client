// Survival rules for the player: hunger, healing, breath, armour and what a weapon is worth.
// Pure numbers, close to Minecraft's own, so they can be tested without a game running.

export interface Vitals {
  health: number
  food: number
  saturation: number
  /** Tiredness. Every 4 points costs one point of saturation, then food. */
  exhaustion: number
  /** Breath, in ticks. 300 is a full bar. */
  air: number
  healTimer: number
  starveTimer: number
}

export interface Activity {
  /** Blocks moved this tick, sideways. */
  moved: number
  sprinting: boolean
  jumped: boolean
  headUnderwater: boolean
}

export interface VitalsEvent {
  /** Hearts-worth of damage to deal (in half hearts), and why. */
  damage?: { amount: number, cause: 'starve' | 'drown' }
  changed: boolean
}

export const MAX_HEALTH = 20
export const MAX_FOOD = 20
export const MAX_AIR = 300

export const freshVitals = (): Vitals => ({ health: MAX_HEALTH, food: MAX_FOOD, saturation: 5, exhaustion: 0, air: MAX_AIR, healTimer: 0, starveTimer: 0 })

/** Advances one player by one tick (a 20th of a second). Changes `vitals` and says what else should happen. */
export const tickVitals = (vitals: Vitals, activity: Activity): VitalsEvent => {
  const event: VitalsEvent = { changed: false }
  const before = Math.ceil(vitals.health) * 100 + vitals.food

  vitals.exhaustion += activity.moved * (activity.sprinting ? 0.1 : 0.01)
  if (activity.jumped) vitals.exhaustion += activity.sprinting ? 0.2 : 0.05
  while (vitals.exhaustion >= 4) {
    vitals.exhaustion -= 4
    if (vitals.saturation > 0) vitals.saturation = Math.max(0, vitals.saturation - 1)
    else vitals.food = Math.max(0, vitals.food - 1)
  }

  if (vitals.health > 0 && vitals.health < MAX_HEALTH && vitals.food >= 18) {
    // A full stomach with saturation to spare heals fast; otherwise slowly.
    const quick = vitals.food >= MAX_FOOD && vitals.saturation > 0
    vitals.healTimer++
    if (vitals.healTimer >= (quick ? 10 : 80)) {
      vitals.healTimer = 0
      vitals.health = Math.min(MAX_HEALTH, vitals.health + 1)
      vitals.exhaustion += quick ? 3 : 6
    }
  } else {
    vitals.healTimer = 0
  }

  if (vitals.food <= 0) {
    vitals.starveTimer++
    if (vitals.starveTimer >= 80) {
      vitals.starveTimer = 0
      // Hunger alone never kills: it stops at half a heart.
      if (vitals.health > 1) event.damage = { amount: 1, cause: 'starve' }
    }
  } else {
    vitals.starveTimer = 0
  }

  const airBefore = vitals.air
  if (activity.headUnderwater) {
    vitals.air--
    if (vitals.air <= -20) {
      vitals.air = 0
      event.damage = { amount: 2, cause: 'drown' }
    }
  } else if (vitals.air < MAX_AIR) {
    vitals.air = Math.min(MAX_AIR, vitals.air + 4)
  }

  event.changed = before !== Math.ceil(vitals.health) * 100 + vitals.food || Math.ceil(airBefore / 30) !== Math.ceil(vitals.air / 30)
  return event
}

export interface Food {
  food: number
  saturation: number
}

const food = (points: number, saturation: number): Food => ({ food: points, saturation })

export const FOODS: Record<string, Food> = {
  apple: food(4, 2.4),
  baked_potato: food(5, 6),
  beef: food(3, 1.8),
  beetroot: food(1, 1.2),
  beetroot_soup: food(6, 7.2),
  bread: food(5, 6),
  carrot: food(3, 3.6),
  chicken: food(2, 1.2),
  cod: food(2, 0.4),
  cooked_beef: food(8, 12.8),
  cooked_chicken: food(6, 7.2),
  cooked_cod: food(5, 6),
  cooked_mutton: food(6, 9.6),
  cooked_porkchop: food(8, 12.8),
  cooked_rabbit: food(5, 6),
  cooked_salmon: food(6, 9.6),
  cookie: food(2, 0.4),
  dried_kelp: food(1, 0.6),
  glow_berries: food(2, 0.4),
  golden_apple: food(4, 9.6),
  golden_carrot: food(6, 14.4),
  honey_bottle: food(6, 1.2),
  melon_slice: food(2, 1.2),
  mushroom_stew: food(6, 7.2),
  mutton: food(2, 1.2),
  porkchop: food(3, 1.8),
  potato: food(1, 0.6),
  pumpkin_pie: food(8, 4.8),
  rabbit: food(3, 1.8),
  rabbit_stew: food(10, 12),
  rotten_flesh: food(4, 0.8),
  salmon: food(2, 0.4),
  sweet_berries: food(2, 0.4),
  tropical_fish: food(1, 0.2),
}

/** Eating: fills the food bar and tops up saturation, never past the food level. */
export const eat = (vitals: Vitals, item: Food) => {
  vitals.food = Math.min(MAX_FOOD, vitals.food + item.food)
  vitals.saturation = Math.min(vitals.food, vitals.saturation + item.saturation)
}

const TOOL_DAMAGE: Record<string, number> = { sword: 4, axe: 7, pickaxe: 2, shovel: 2.5, hoe: 1 }
const MATERIAL_BONUS: Record<string, number> = { wooden: 0, golden: 0, stone: 1, iron: 2, diamond: 3, netherite: 4 }

/** Damage of one hit with this item in hand. A bare hand does 1. */
export const weaponDamage = (itemName: string | undefined) => {
  if (!itemName) return 1
  if (itemName === 'trident') return 9
  const split = itemName.lastIndexOf('_')
  if (split === -1) return 1
  const base = TOOL_DAMAGE[itemName.slice(split + 1)]
  const bonus = MATERIAL_BONUS[itemName.slice(0, split)]
  if (base === undefined || bonus === undefined) return 1
  return itemName.endsWith('_axe') ? Math.min(10, base + Math.min(bonus, 2) + (bonus === 4 ? 1 : 0)) : base + bonus
}

const ARMOUR_PIECE: Record<string, number[]> = {
  // helmet, chestplate, leggings, boots
  leather: [1, 3, 2, 1],
  golden: [2, 5, 3, 1],
  chainmail: [2, 5, 4, 1],
  iron: [2, 6, 5, 2],
  diamond: [3, 8, 6, 3],
  netherite: [3, 8, 6, 3],
}
const ARMOUR_SLOT = ['helmet', 'chestplate', 'leggings', 'boots']

/** Armour points of everything worn. 20 is a full diamond set. */
export const armourPoints = (worn: Array<string | undefined>) => {
  let points = 0
  for (const itemName of worn) {
    if (!itemName) continue
    if (itemName === 'turtle_helmet') {
      points += 2
      continue
    }
    const split = itemName.lastIndexOf('_')
    const slot = ARMOUR_SLOT.indexOf(itemName.slice(split + 1))
    points += ARMOUR_PIECE[itemName.slice(0, split)]?.[slot] ?? 0
  }
  return points
}

/** Each armour point takes 4% off a hit, up to 80%. */
export const afterArmour = (damage: number, points: number) => damage * (1 - Math.min(20, Math.max(0, points)) * 0.04)

/** Falling hurts past three blocks: one point for each block more. */
export const fallDamage = (blocks: number) => Math.max(0, Math.ceil(blocks - 3))

/** How much a blast hurts at a distance: full at the centre, nothing at the edge of twice its radius. */
export const blastDamage = (damage: number, radius: number, distance: number) => {
  const reach = radius * 2
  if (distance >= reach) return 0
  const closeness = 1 - distance / reach
  return Math.max(1, Math.round(damage * closeness * closeness))
}
