import { EventEmitter } from 'events'
import { describe, expect, it } from 'vitest'
import MinecraftData from 'minecraft-data'
import PrismarineItem from 'prismarine-item'
import { Vec3 } from 'vec3'
import { BIOMES } from '../worldgen/biomes'
import { Cell, clearLine, collides, jump, newBody, standingY, stepBody, type Blocks, type CellKind } from './body'
import { newMind, provoke, think, yawTowards } from './brain'
import { CREATURES, creatureDef, isFoe } from './catalog'
import { Life } from './engine'
import { rosterFor, UNIT_PRICES } from './military'
import { Net } from './net'
import { hookPlayer, tickPlayer } from './players'
import { groupSize, habitatOf, isNight, pickSpawn, rulesFor, type Habitat, type Place } from './spawning'
import { afterArmour, armourPoints, blastDamage, eat, fallDamage, FOODS, freshVitals, tickVitals, weaponDamage } from './survival'
import { WorldView } from './view'
import { isWet, localWeather, nextWeather, sightIn } from './weather'

const DT = 0.05

/** A flat world: solid at and below y 63, with a few extra cells set by hand. */
const flat = (extra: Record<string, CellKind> = {}): Blocks => ({
  cell: (x, y, z) => extra[`${x},${y},${z}`] ?? (y <= 63 ? Cell.Solid : Cell.Open),
})

const seeded = (seed = 1) => () => {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
  return seed / 2_147_483_648
}

const def = (key: string) => {
  const found = creatureDef(key)
  if (!found) throw new Error(`no creature ${key}`)
  return found
}

describe('creature bodies', () => {
  it('fall, land on the ground and report how far they fell', () => {
    const body = newBody(0.5, 74, 0.5, 0.6, 1.8)
    let fell = 0
    for (let tick = 0; tick < 60; tick++) fell = Math.max(fell, stepBody(body, flat(), DT, 'land'))
    expect(body.y).toBe(64)
    expect(body.onGround).toBe(true)
    expect(fell).toBeCloseTo(10, 0)
  })

  it('are stopped by walls and can jump a single step', () => {
    const wall = flat({ '2,64,0': Cell.Solid })
    const body = newBody(0.5, 64, 0.5, 0.6, 1.8)
    for (let tick = 0; tick < 40; tick++) {
      body.vx = 4
      stepBody(body, wall, DT, 'land')
    }
    expect(body.blocked).toBe(true)
    expect(body.x).toBeLessThan(1.71)
    for (let tick = 0; tick < 40; tick++) {
      body.vx = 4
      if (body.blocked) jump(body)
      stepBody(body, wall, DT, 'land')
    }
    expect(body.x).toBeGreaterThan(3)
    expect(collides(wall, 2.5, 64, 0.5, 0.6, 1.8)).toBe(true)
  })

  it('float in water and know when they touch lava or cactus', () => {
    const pond: Record<string, CellKind> = {}
    for (let y = 60; y <= 63; y++) pond[`0,${y},0`] = Cell.Water
    const body = newBody(0.5, 61, 0.5, 0.6, 1.8)
    for (let tick = 0; tick < 60; tick++) stepBody(body, flat(pond), DT, 'land')
    expect(body.inWater).toBe(true)
    // It floats chest-deep instead of standing on the water.
    expect(body.y).toBeGreaterThan(62)
    expect(body.y).toBeLessThan(63.4)
    const hot = newBody(0.5, 64, 0.5, 0.6, 1.8)
    stepBody(hot, flat({ '0,64,0': Cell.Lava }), DT, 'land')
    expect(hot.inLava).toBe(true)
    const pricked = newBody(0.5, 64, 0.5, 0.6, 1.8)
    stepBody(pricked, flat({ '0,64,0': Cell.Harm }), DT, 'land')
    expect(pricked.touchingHarm).toBe(true)
  })

  it('find ground to stand on and see through open air only', () => {
    expect(standingY(flat(), 0.5, 70, 0.5, 8)).toBe(64)
    expect(standingY(flat(), 0.5, 80, 0.5, 4)).toBeUndefined()
    expect(standingY(flat({ '0,63,0': Cell.Water }), 0.5, 66, 0.5)).toBeUndefined()
    expect(clearLine(flat(), 0, 65, 0, 10, 65, 0)).toBe(true)
    expect(clearLine(flat({ '5,65,0': Cell.Solid }), 0, 65.5, 0.5, 10, 65.5, 0.5)).toBe(false)
  })
})

describe('creature minds', () => {
  const run = (key: string, ticks: number, setup: { blocks?: Blocks, target?: { x: number, y: number, z: number }, startX?: number }) => {
    const creature = def(key)
    const blocks = setup.blocks ?? flat()
    const body = newBody(setup.startX ?? 0.5, 64, 0.5, creature.width, creature.height)
    const mind = newMind()
    const random = seeded(7)
    const seen = { strikes: 0, shots: 0, exploded: false }
    for (let tick = 0; tick < ticks; tick++) {
      const target = setup.target ? { id: 1, height: 1.8, ...setup.target } : undefined
      const plan = think(creature, mind, body, target, blocks, DT, random)
      body.vx = plan.vx
      body.vz = plan.vz
      if (plan.jump) jump(body)
      stepBody(body, blocks, DT, creature.medium)
      if (plan.strike) seen.strikes++
      if (plan.shoot) seen.shots++
      if (plan.explode) seen.exploded = true
    }
    return { body, mind, seen }
  }

  it('a zombie walks up to its target and hits about once a second', () => {
    const { body, seen } = run('zombie', 200, { target: { x: 12.5, y: 64, z: 0.5 } })
    expect(Math.abs(body.x - 12.5)).toBeLessThan(2.2)
    expect(seen.strikes).toBeGreaterThanOrEqual(5)
    expect(seen.strikes).toBeLessThanOrEqual(9)
  })

  it('a skeleton shoots from a distance, but not through a wall', () => {
    const open = run('skeleton', 120, { target: { x: 10.5, y: 64, z: 0.5 } })
    expect(open.seen.shots).toBeGreaterThanOrEqual(2)
    expect(Math.abs(open.body.x - 10.5)).toBeGreaterThan(3.5)
    const wall: Record<string, CellKind> = {}
    for (let y = 64; y <= 70; y++) {
      for (let z = -8; z <= 8; z++) wall[`5,${y},${z}`] = Cell.Solid
    }
    expect(run('skeleton', 20, { blocks: flat(wall), target: { x: 10.5, y: 64, z: 0.5 } }).seen.shots).toBe(0)
  })

  it('a creeper lights its fuse beside the target and gives up if the target runs', () => {
    expect(run('creeper', 200, { target: { x: 8.5, y: 64, z: 0.5 } }).seen.exploded).toBe(true)
    const creature = def('creeper')
    const body = newBody(0.5, 64, 0.5, creature.width, creature.height)
    const mind = newMind()
    think(creature, mind, body, { id: 1, x: 2.5, y: 64, z: 0.5, height: 1.8 }, flat(), DT, seeded())
    expect(mind.mode).toBe('fuse')
    think(creature, mind, body, { id: 1, x: 12.5, y: 64, z: 0.5, height: 1.8 }, flat(), DT, seeded())
    expect(mind.mode).toBe('chase')
    expect(mind.fuse).toBe(0)
  })

  it('a cow runs from whoever hits it, and a wolf remembers them', () => {
    const cow = def('cow')
    const body = newBody(0.5, 64, 0.5, cow.width, cow.height)
    const mind = newMind()
    provoke(cow, mind, body, 3.5, 0.5, 9)
    const plan = think(cow, mind, body, undefined, flat(), DT, seeded())
    expect(mind.mode).toBe('flee')
    expect(plan.vx).toBeLessThan(-4)
    const wolfMind = newMind()
    provoke(def('wolf'), wolfMind, body, 3.5, 0.5, 9)
    expect(wolfMind.provokedBy).toBe(9)
    expect(wolfMind.mode).toBe('idle')
  })

  it('strolling animals never walk off a cliff or into water', () => {
    // A small island: ground only where |x| and |z| are under 5, a deep drop all around.
    const island: Blocks = { cell: (x, y, z) => (y <= 63 && Math.abs(x) < 5 && Math.abs(z) < 5 ? Cell.Solid : (y <= 40 ? Cell.Water : Cell.Open)) }
    for (const seed of [1, 2, 3, 4, 5]) {
      const sheep = def('sheep')
      const body = newBody(0.5, 64, 0.5, sheep.width, sheep.height)
      const mind = newMind()
      const random = seeded(seed)
      for (let tick = 0; tick < 4000; tick++) {
        const plan = think(sheep, mind, body, undefined, island, DT, random)
        body.vx = plan.vx
        body.vz = plan.vz
        if (plan.jump) jump(body)
        stepBody(body, island, DT, 'land')
      }
      expect(body.y).toBe(64)
    }
  })

  it('a tower guard shoots but stays at its post, and a guard ignores targets beyond its leash', () => {
    const conscript = def('conscript')
    const body = newBody(0.5, 64, 0.5, conscript.width, conscript.height)
    const mind = newMind()
    mind.rooted = true
    let shots = 0
    for (let tick = 0; tick < 200; tick++) {
      const plan = think(conscript, mind, body, { id: 1, x: 30.5, y: 64, z: 0.5, height: 1.8 }, flat(), DT, seeded())
      expect(plan.vx).toBe(0)
      if (plan.shoot) shots++
    }
    expect(shots).toBe(0)
    const leashed = newMind()
    leashed.post = { x: 0.5, z: 0.5, leash: 10 }
    const plan = think(def('trooper'), leashed, body, { id: 1, x: 20.5, y: 64, z: 0.5, height: 1.8 }, flat(), DT, seeded())
    expect(leashed.mode).not.toBe('chase')
    expect(plan.strike).toBe(false)
  })

  it('turns to face where it is going', () => {
    expect(yawTowards(0, 1)).toBeCloseTo(0)
    expect(yawTowards(-1, 0)).toBeCloseTo(90)
    expect(Math.abs(yawTowards(0, -1))).toBeCloseTo(180)
    expect(yawTowards(1, 0)).toBeCloseTo(-90)
  })
})

describe('creature catalog', () => {
  const data = MinecraftData('1.18.2')
  const newer = MinecraftData('1.21.4')

  it('uses entities, drops and held items the game really has', () => {
    for (const creature of CREATURES) {
      expect(newer.entitiesByName[creature.entity], creature.key).toBeDefined()
      expect(creature.hp).toBeGreaterThan(0)
      expect(creature.speed).toBeGreaterThan(0)
      for (const { item, min, max } of creature.drops) {
        expect(newer.itemsByName[item], `${creature.key} drops ${item}`).toBeDefined()
        expect(max).toBeGreaterThanOrEqual(min)
      }
      if (creature.hand) expect(data.itemsByName[creature.hand], creature.hand).toBeDefined()
    }
    // The few creatures that came after 1.18 are simply left out of older worlds.
    const missing = CREATURES.filter(creature => !data.entitiesByName[creature.entity]).map(creature => creature.key)
    expect(missing.sort()).toEqual(['armadillo', 'camel', 'frog'])
  })

  it('gives every unit you can buy a price, a name and a weapon', () => {
    for (const key of Object.keys(UNIT_PRICES)) {
      const unit = def(key)
      expect(unit.team).toBe('ally')
      expect(unit.label).toBeTruthy()
      expect(unit.attack).toBeDefined()
    }
  })

  it('sets the two armies and the monsters against each other', () => {
    expect(isFoe('monster', 'player')).toBe(true)
    expect(isFoe('enemy', 'ally')).toBe(true)
    expect(isFoe('ally', 'enemy')).toBe(true)
    expect(isFoe('ally', 'monster')).toBe(true)
    expect(isFoe('ally', 'player')).toBe(false)
    expect(isFoe('wild', 'player')).toBe(false)
    expect(isFoe('enemy', 'monster')).toBe(false)
  })
})

describe('spawning', () => {
  const known = (key: string) => creatureDef(key) !== undefined

  it('gives every OpenCraft biome a habitat with its own animals', () => {
    const habitats = new Set<Habitat>()
    for (const biome of BIOMES) habitats.add(habitatOf(biome.key))
    expect(habitats.size).toBeGreaterThanOrEqual(15)
    expect(habitatOf('snowy_taiga')).toBe('snow')
    expect(habitatOf('old_growth_taiga')).toBe('taiga')
    expect(habitatOf('jagged_peaks')).toBe('mountain')
    expect(habitatOf('cherry_grove')).toBe('forest')
    expect(habitatOf('wasteland')).toBe('wasteland')
    expect(habitatOf('deep_ocean')).toBe('ocean')
    for (const habitat of habitats) {
      for (const place of ['surface', 'cave', 'water'] as Place[]) {
        for (const list of rulesFor({ habitat, place })) {
          for (const entry of list) expect(known(entry.creature), `${habitat} ${entry.creature}`).toBe(true)
        }
      }
    }
  })

  it('keeps surface monsters for the dark and lets cave monsters out at any hour', () => {
    const random = seeded(3)
    const day = { habitat: 'plains' as Habitat, place: 'surface' as Place, dark: false, monsters: true }
    expect(pickSpawn(day, true, known, random)).toBeUndefined()
    expect(pickSpawn({ ...day, dark: true }, true, known, random)).toBeDefined()
    expect(pickSpawn({ ...day, place: 'cave' }, true, known, random)).toBeDefined()
    expect(pickSpawn({ ...day, dark: true, monsters: false }, true, known, random)).toBeUndefined()
    const animal = pickSpawn(day, false, known, random)
    expect(creatureDef(animal!.creature)?.team).toBe('wild')
    expect(pickSpawn({ ...day, habitat: 'desert', dark: true }, true, key => key === 'husk', random)?.creature).toBe('husk')
    expect(pickSpawn({ ...day, habitat: 'ocean', place: 'water' }, false, known, random)?.creature).toMatch(/cod|salmon|tropical_fish|squid|dolphin/)
  })

  it('rolls group sizes inside their limits and knows night from day', () => {
    const random = seeded(5)
    for (let roll = 0; roll < 50; roll++) {
      const size = groupSize({ creature: 'cow', weight: 1, group: [2, 4] }, random)
      expect(size).toBeGreaterThanOrEqual(2)
      expect(size).toBeLessThanOrEqual(4)
    }
    expect(isNight(1000)).toBe(false)
    expect(isNight(13_000)).toBe(true)
    expect(isNight(22_999 + 24_000)).toBe(true)
    expect(isNight(23_500)).toBe(false)
  })
})

describe('survival rules', () => {
  const still = { moved: 0, sprinting: false, jumped: false, headUnderwater: false }

  it('sprinting makes you hungry and a full stomach heals you', () => {
    const vitals = freshVitals()
    for (let tick = 0; tick < 20 * 120; tick++) tickVitals(vitals, { ...still, moved: 0.28, sprinting: true })
    expect(vitals.saturation).toBe(0)
    expect(vitals.food).toBeLessThan(20)
    expect(vitals.food).toBeGreaterThan(8)
    const hurt = { ...freshVitals(), health: 10 }
    for (let tick = 0; tick < 20 * 10; tick++) tickVitals(hurt, still)
    expect(hurt.health).toBeGreaterThan(12)
  })

  it('starving hurts but never kills, and drowning takes two points a second', () => {
    const starving = { ...freshVitals(), food: 0, saturation: 0, health: 4 }
    let dealt = 0
    for (let tick = 0; tick < 20 * 60; tick++) {
      const { damage } = tickVitals(starving, still)
      if (damage) {
        starving.health -= damage.amount
        dealt += damage.amount
      }
    }
    expect(starving.health).toBe(1)
    expect(dealt).toBe(3)
    const diver = freshVitals()
    let drowned = 0
    for (let tick = 0; tick < 20 * 20; tick++) drowned += tickVitals(diver, { ...still, headUnderwater: true }).damage?.amount ?? 0
    // 16 seconds of breath, then a hit each second.
    expect(drowned).toBe(10)
    for (let tick = 0; tick < 100; tick++) tickVitals(diver, still)
    expect(diver.air).toBe(300)
  })

  it('food, armour, weapons, falls and blasts are worth what they should be', () => {
    const vitals = { ...freshVitals(), food: 10, saturation: 0 }
    eat(vitals, FOODS.cooked_beef)
    expect(vitals.food).toBe(18)
    expect(vitals.saturation).toBe(12.8)
    eat(vitals, FOODS.bread)
    expect(vitals.food).toBe(20)
    expect(vitals.saturation).toBeLessThanOrEqual(20)
    const items = MinecraftData('1.18.2').itemsByName
    for (const name of Object.keys(FOODS)) expect(items[name], name).toBeDefined()

    expect(armourPoints(['diamond_helmet', 'diamond_chestplate', 'diamond_leggings', 'diamond_boots'])).toBe(20)
    expect(armourPoints(['iron_helmet', undefined, 'leather_leggings', 'golden_boots'])).toBe(5)
    expect(armourPoints(['carved_pumpkin', 'elytra'])).toBe(0)
    expect(afterArmour(10, 20)).toBeCloseTo(2)
    expect(afterArmour(10, 0)).toBe(10)

    expect(weaponDamage(undefined)).toBe(1)
    expect(weaponDamage('dirt')).toBe(1)
    expect(weaponDamage('wooden_sword')).toBe(4)
    expect(weaponDamage('diamond_sword')).toBe(7)
    expect(weaponDamage('netherite_sword')).toBe(8)
    expect(weaponDamage('iron_axe')).toBe(9)
    expect(weaponDamage('netherite_axe')).toBe(10)
    expect(weaponDamage('stone_pickaxe')).toBe(3)

    expect(fallDamage(3)).toBe(0)
    expect(fallDamage(4)).toBe(1)
    expect(fallDamage(23)).toBe(20)
    expect(blastDamage(22, 3, 0)).toBe(22)
    expect(blastDamage(22, 3, 6)).toBe(0)
    expect(blastDamage(22, 3, 3)).toBeLessThan(8)
  })
})

describe('weather', () => {
  it('takes turns between clear skies and storms, and looks different in each land', () => {
    const random = seeded(2)
    let storms = 0
    let thunder = 0
    let sky = nextWeather('rain', random)
    expect(sky.sky).toBe('clear')
    for (let turn = 0; turn < 200; turn++) {
      const before = sky.sky
      sky = nextWeather(before, random)
      expect(sky.ticksLeft).toBeGreaterThan(20 * 60)
      expect(sky.sky === 'clear').toBe(before !== 'clear')
      if (sky.sky !== 'clear') storms++
      if (sky.sky === 'thunder') thunder++
    }
    expect(storms).toBe(100)
    expect(thunder).toBeGreaterThan(15)
    expect(thunder).toBeLessThan(55)

    expect(localWeather('clear', 'desert')).toBe('clear')
    expect(localWeather('rain', 'desert')).toBe('sandstorm')
    expect(localWeather('rain', 'snow')).toBe('snow')
    expect(localWeather('thunder', 'snow')).toBe('blizzard')
    expect(localWeather('rain', 'wasteland')).toBe('ash storm')
    expect(localWeather('thunder', 'forest')).toBe('thunderstorm')
    expect(isWet('sandstorm')).toBe(false)
    expect(isWet('snow')).toBe(true)
    expect(sightIn('blizzard')).toBeLessThan(sightIn('rain'))
  })
})

describe('the war', () => {
  it('mans an outpost with a commander, troopers and rooted tower guards', () => {
    const site = { kind: 'outpost' as const, side: 'enemy' as const, x: 0, y: 70, z: 0, radius: 12, seed: 99 }
    const posts: Array<[number, number, number]> = [[-9, 6, -9], [9, 6, -9], [-9, 6, 9], [9, 6, 9], [0, 1, 0], [-3, 1, 3], [3, 1, 0], [0, 1, 6], [-5, 1, -1], [4, 1, -1]]
    const roster = rosterFor(site, posts)
    expect(roster.slice(0, 4).every(slot => slot.key === 'conscript' && slot.rooted)).toBe(true)
    expect(roster[4].key).toBe('commander')
    expect(roster.filter(slot => slot.key === 'trooper').length).toBeGreaterThanOrEqual(2)
    expect(roster.every(slot => creatureDef(slot.key)?.team === 'enemy')).toBe(true)
    const camp = rosterFor({ ...site, kind: 'camp', side: 'ally' }, [[0, 1, 3], [2, 1, 0], [-2, 1, 0]])
    expect(camp.map(slot => slot.key)).toEqual(['rifleman', 'dog', 'engineer'])
  })
})

// ---- The engine, run against a small pretend server ----

const pretendServer = (version = '1.18.2') => {
  const mcData = MinecraftData(version) as any
  const Item = PrismarineItem(version)
  const stone = mcData.blocksByName.stone.defaultState
  const water = mcData.blocksByName.water.defaultState
  const edits = new Map<string, number>()
  const column = {
    getBlockStateId: ({ x, y, z }: { x: number, y: number, z: number }) => edits.get(`${x},${y},${z}`) ?? (y <= 63 ? stone : 0),
    getSkyLight: ({ y }: { y: number }) => (y > 63 ? 15 : 0),
    getBiome: () => mcData.biomesByName.plains.id,
  }
  const packets: Array<{ name: string, data: any }> = []
  const dropped: Array<{ itemId: number, itemCount: number }> = []
  const said: string[] = []
  const serv: any = new EventEmitter()
  Object.assign(serv, {
    mcData,
    PrismarineItem: Item,
    entities: {} as Record<number, any>,
    players: [] as any[],
    time: 6000,
    entityMaxId: 10,
    overworld: { getLoadedColumn: (chunkX: number, chunkZ: number) => (Math.abs(chunkX) < 8 && Math.abs(chunkZ) < 8 ? column : undefined) },
    supportFeature: (feature: string) => mcData.supportFeature(feature),
    broadcast: (text: string) => said.push(text),
    async setBlock (_world: unknown, position: Vec3, state: number) {
      edits.set(`${position.x & 15},${position.y},${position.z & 15}`, state)
    },
    destroyEntity (entity: any) {
      delete serv.entities[entity.id]
      entity.destroyed = true
    },
    spawnObject (_type: number, _world: unknown, _position: Vec3, { itemId, itemCount }: { itemId: number, itemCount: number }) {
      dropped.push({ itemId, itemCount })
    },
    initEntity (type: string, entityType: number, world: unknown, position: Vec3) {
      const entity: any = new EventEmitter()
      Object.assign(entity, {
        id: ++serv.entityMaxId,
        world,
        type,
        entityType,
        position,
        lastPositionPlayersUpdated: position.clone(),
        equipment: [],
        nearbyEntities: [],
        updateAndSpawn () {
          entity.lastPositionPlayersUpdated = entity.position.clone()
        },
        setTimeout: (run: () => void) => run(),
      })
      serv.entities[entity.id] = entity
      return entity
    },
  })
  const addPlayer = (x: number, z: number, gameMode = 0) => {
    const player: any = new EventEmitter()
    Object.assign(player, {
      id: 1,
      username: 'tester',
      world: serv.overworld,
      position: new Vec3(x, 64, z),
      onGround: true,
      gameMode,
      health: 20,
      food: 20,
      foodSaturation: 5,
      xp: 0,
      heldItemSlot: 0,
      inventory: { slots: [] as any[], updateSlot () {}, firstEmptyInventorySlot: () => 9 },
      nearbyEntities: { includes: () => true },
      writePacket: (name: string, data: unknown) => packets.push({ name, data }),
      chat: (text: string) => said.push(text),
      setXp (xp: number) {
        player.xp = xp
      },
      updateHealth (health: number) {
        player.health = health
      },
      updateFood (food: number) {
        player.food = food
      },
      takeDamage ({ damage }: { damage: number }) {
        player.health -= damage
      },
    })
    serv.players.push(player)
    return player
  }
  const setCell = (x: number, y: number, z: number, name: string) => edits.set(`${x & 15},${y},${z & 15}`, mcData.blocksByName[name].defaultState)
  return { serv, mcData, packets, dropped, said, addPlayer, setCell, water }
}

describe('alongside the server library', () => {
  const setUp = () => {
    const pretend = pretendServer()
    const life = new Life(pretend.serv)
    pretend.serv.openCraftLife = life
    const player = pretend.addPlayer(0.5, 0.5)
    const worn: number[] = []
    player.type = 'player'
    player._client = new EventEmitter()
    player.behavior = require('flying-squid/dist/lib/behavior').default(player)
    player.damageHeldItem = (points: number) => worn.push(points)
    require('flying-squid/dist/lib/modules/pvp').player(player, pretend.serv)
    hookPlayer(player, pretend.serv)
    const zombie = life.spawn('zombie', 2.5, 64, 0.5)!
    zombie.entity.type = 'mob'
    zombie.body.onGround = true
    return { ...pretend, life, player, zombie, worn }
  }

  it('lets one click land once, with our damage and reaction', async () => {
    const { player, zombie, worn } = setUp()
    player._client.emit('use_entity', { mouse: 1, target: zombie.id })
    await new Promise(resolve => { setTimeout(resolve, 0) })
    expect(zombie.hp).toBe(zombie.def.hp - weaponDamage(undefined))
    expect(zombie.pushX).toBeGreaterThan(0)
    expect(zombie.target).toEqual({ player })
    expect(worn).toEqual([])
  })

  it('knows who did damage the library dealt, such as with an arrow', () => {
    const { player, zombie } = setUp()
    zombie.entity.takeDamage({ damage: zombie.def.hp, source: player })
    expect(zombie.dead).toBe(true)
    expect(player.xp).toBe(zombie.def.xp)
  })

  it('takes over a summoned creature without its library mind or the summoner\'s position', () => {
    const { serv, mcData, life, player } = setUp()
    // The library's /summon passes the player's position itself.
    const entity = serv.initEntity('mob', mcData.entitiesByName.zombie.id, serv.overworld, player.position)
    entity.name = 'zombie'
    entity.ai = { kind: 'melee' }
    life.adoptStranger(entity)
    expect(entity.openCraftMob).toBeDefined()
    expect(entity.ai).toBeUndefined()
    entity.position.set(30.5, 64, 30.5)
    expect(player.position).toEqual(new Vec3(0.5, 64, 0.5))
  })

  it('leaves creatures outside the overworld to the library', () => {
    const { serv, mcData, life } = setUp()
    const entity = serv.initEntity('mob', mcData.entitiesByName.zombie.id, {}, new Vec3(4.5, 64, 4.5))
    entity.name = 'zombie'
    entity.ai = { kind: 'melee' }
    life.adoptStranger(entity)
    expect(entity.openCraftMob).toBeUndefined()
    expect(entity.ai).toEqual({ kind: 'melee' })
  })

  it('lets a spawner\'s creature go when everyone is far away, but keeps a summoned one', () => {
    const { serv, mcData, life, player } = setUp()
    const adopt = () => {
      const entity = serv.initEntity('mob', mcData.entitiesByName.zombie.id, serv.overworld, new Vec3(4.5, 64, 4.5))
      entity.name = 'zombie'
      life.adoptStranger(entity)
      return entity
    }
    const summoned = adopt()
    const spawned = adopt()
    spawned.spawnerKey = 'overworld:1,2,3'
    // Tamed, then told to hold its spot.
    const claimed = adopt()
    claimed.spawnerKey = 'overworld:1,2,3'
    claimed.openCraftMob.team = 'ally'
    player.position = new Vec3(500.5, 64, 500.5)
    life.tick()
    expect(spawned.openCraftMob.dead).toBe(true)
    expect(summoned.openCraftMob.dead).toBe(false)
    expect(claimed.openCraftMob.dead).toBe(false)
  })
})

describe('the living world', () => {
  it('reads blocks into simple cells', () => {
    const { serv, mcData, setCell } = pretendServer()
    setCell(1, 64, 1, 'water')
    setCell(2, 64, 1, 'cactus')
    setCell(3, 64, 1, 'snow')
    setCell(4, 64, 1, 'lava')
    setCell(5, 64, 1, 'oak_leaves')
    const view = new WorldView(serv.overworld, mcData)
    expect(view.cell(0, 63, 0)).toBe(Cell.Solid)
    expect(view.cell(0, 64, 0)).toBe(Cell.Open)
    expect(view.cell(1, 64, 1)).toBe(Cell.Water)
    expect(view.cell(2, 64, 1)).toBe(Cell.Harm)
    expect(view.cell(3, 64, 1)).toBe(Cell.Open)
    expect(view.cell(4, 64, 1)).toBe(Cell.Lava)
    expect(view.cell(5, 64, 1)).toBe(Cell.Solid)
    expect(view.cell(500, 64, 500)).toBe(Cell.Solid)
    expect(view.loaded(500, 500)).toBe(false)
    expect(view.surfaceY(0, 0, 100)).toEqual({ y: 64, on: Cell.Solid })
  })

  it('a zombie hunts a survival player, and the player can kill it for drops and xp', () => {
    const { serv, addPlayer, dropped, packets } = pretendServer()
    const player = addPlayer(0.5, 0.5)
    const life = new Life(serv)
    serv.time = 18_000
    const zombie = life.spawn('zombie', 10.5, 64, 0.5)!
    expect(zombie.hp).toBe(20)
    for (let tick = 0; tick < 100; tick++) life.tick()
    expect(Math.hypot(zombie.body.x - 0.5, zombie.body.z - 0.5)).toBeLessThan(2.5)
    expect(player.health).toBeLessThan(20)
    expect(packets.some(packet => packet.name === 'entity_move_look' && packet.data.entityId === zombie.id)).toBe(true)

    let hits = 0
    while (!zombie.dead && hits < 30) {
      for (let tick = 0; tick < 11; tick++) life.tick()
      if (life.hurt(zombie, 7, { x: player.position.x, z: player.position.z, player })) hits++
    }
    expect(hits).toBe(3)
    expect(zombie.dead).toBe(true)
    expect(zombie.entity.destroyed).toBe(true)
    expect(life.mobs).not.toContain(zombie)
    expect(player.xp).toBe(5)
    expect(packets.some(packet => packet.name === 'entity_status' && packet.data.entityStatus === 3)).toBe(true)
    expect(dropped.every(item => item.itemCount > 0)).toBe(true)
  })

  it('leaves creative builders alone and burns the undead at sunrise', () => {
    const { serv, addPlayer } = pretendServer()
    const player = addPlayer(0.5, 0.5, 1)
    const life = new Life(serv)
    serv.time = 18_000
    const zombie = life.spawn('zombie', 6.5, 64, 0.5)!
    for (let tick = 0; tick < 100; tick++) life.tick()
    expect(player.health).toBe(20)
    expect(zombie.target).toBeUndefined()
    serv.time = 2000
    for (let tick = 0; tick < 20 * 40 && !zombie.dead; tick++) life.tick()
    expect(zombie.dead).toBe(true)
  })

  it('skeletons shoot arrows that hurt, and armour softens the blow', () => {
    const { serv, addPlayer, mcData } = pretendServer()
    const player = addPlayer(0.5, 0.5)
    const life = new Life(serv)
    serv.time = 18_000
    life.spawn('skeleton', 9.5, 64, 0.5)
    for (let tick = 0; tick < 200; tick++) life.tick()
    const bare = 20 - player.health
    expect(bare).toBeGreaterThanOrEqual(3)

    const armoured = pretendServer()
    const knight = armoured.addPlayer(0.5, 0.5)
    for (const [slot, name] of [[5, 'diamond_helmet'], [6, 'diamond_chestplate'], [7, 'diamond_leggings'], [8, 'diamond_boots']] as Array<[number, string]>) {
      knight.inventory.slots[slot] = { name, type: mcData.itemsByName[name].id }
    }
    const safer = new Life(armoured.serv)
    safer.hurtPlayer(knight, 10, { x: 5, z: 5 })
    expect(knight.health).toBeCloseTo(18)
    // A second hit in the same instant does not count.
    expect(safer.hurtPlayer(knight, 10, { x: 5, z: 5 })).toBe(false)
  })

  it('a creeper blows up, hurting the player and digging a crater', () => {
    const { serv, addPlayer } = pretendServer()
    const player = addPlayer(0.5, 0.5)
    const life = new Life(serv)
    serv.time = 18_000
    const creeper = life.spawn('creeper', 8.5, 64, 0.5)!
    for (let tick = 0; tick < 200 && !creeper.dead; tick++) life.tick()
    expect(creeper.dead).toBe(true)
    expect(player.health).toBeLessThan(18)
    life.view.reset()
    let dug = 0
    for (let x = -4; x <= 6; x++) {
      for (let z = -4; z <= 4; z++) {
        if (life.view.cell(x, 63, z) === Cell.Open) dug++
      }
    }
    expect(dug).toBeGreaterThan(3)
  })

  it('allied units fight the Legion, and wild animals are let go when the player leaves', () => {
    const { serv, addPlayer } = pretendServer()
    const player = addPlayer(0.5, 0.5, 1)
    const life = new Life(serv)
    const mech = life.spawn('mech', 2.5, 64, 0.5, { keep: true })!
    const conscript = life.spawn('conscript', 12.5, 64, 0.5, { keep: true })!
    const cow = life.spawn('cow', 4.5, 64, 6.5)!
    for (let tick = 0; tick < 600 && !conscript.dead; tick++) life.tick()
    expect(conscript.dead).toBe(true)
    expect(mech.dead).toBe(false)
    expect(mech.hp).toBeLessThanOrEqual(100)
    player.position = new Vec3(60.5, 64, 60.5)
    life.tick()
    expect(cow.dead).toBe(false)
    player.position = new Vec3(100.5, 64, 300.5)
    life.tick()
    expect(cow.dead).toBe(true)
    expect(mech.dead).toBe(false)
  })

  it('fills an empty land with animals by day and monsters by night, up to its limits', () => {
    const { serv, addPlayer } = pretendServer()
    addPlayer(0.5, 0.5, 1)
    const life = new Life(serv)
    for (let tick = 0; tick < 20 * 240; tick++) life.tick()
    const animals = life.mobs.filter(mob => mob.team === 'wild').length
    expect(animals).toBeGreaterThan(5)
    expect(animals).toBeLessThanOrEqual(22)
    expect(life.mobs.filter(mob => mob.team === 'monster')).toHaveLength(0)
    expect(life.mobs.every(mob => mob.body.y === 64 || !mob.body.onGround)).toBe(true)
    serv.time = 18_000
    for (let tick = 0; tick < 20 * 120; tick++) life.tick()
    const monsters = life.mobs.filter(mob => mob.team === 'monster').length
    expect(monsters).toBeGreaterThan(3)
    expect(monsters).toBeLessThanOrEqual(18)
    life.monstersAllowed = false
    const before = life.mobs.filter(mob => mob.team === 'monster').length
    for (let tick = 0; tick < 20 * 30; tick++) life.tick()
    expect(life.mobs.filter(mob => mob.team === 'monster').length).toBeLessThanOrEqual(before)
  })

  it('makes a player hungry, lets them drown and hurts them when they fall', () => {
    const { serv, addPlayer, setCell, packets } = pretendServer()
    const player = addPlayer(0.5, 0.5)
    const life = new Life(serv)
    const tick = () => {
      life.tick()
      tickPlayer(life, player)
    }
    // A fall of ten blocks.
    player.onGround = false
    for (let y = 74; y > 64; y -= 0.5) {
      player.position = new Vec3(0.5, y, 0.5)
      tick()
    }
    player.position = new Vec3(0.5, 64, 0.5)
    player.onGround = true
    tick()
    expect(player.health).toBeLessThanOrEqual(14)
    expect(player.health).toBeGreaterThanOrEqual(12)
    // Head under water for twenty seconds, too hungry to heal.
    player.health = 20
    player.food = 10
    setCell(0, 64, 0, 'water')
    setCell(0, 65, 0, 'water')
    for (let step = 0; step < 20 * 20; step++) tick()
    expect(player.health).toBeLessThan(15)
    expect(packets.some(packet => packet.name === 'entity_metadata' && packet.data.entityId === player.id)).toBe(true)
    // Creative players feel none of it.
    player.gameMode = 1
    player.health = 20
    for (let step = 0; step < 20 * 20; step++) tick()
    expect(player.health).toBe(20)
  })

  it('writes movement in a shape each version understands', () => {
    for (const version of ['1.18.2', '1.20.4', '1.21.4']) {
      const { serv } = pretendServer(version)
      const net = new Net(serv)
      const air = net.metadata(1, 'int', 300)
      expect(air, version).toBeDefined()
      expect(typeof air!.type).toBe(version === '1.18.2' ? 'number' : 'string')
      const sent: any[] = []
      const watcher = { writePacket: (name: string, data: unknown) => sent.push({ name, data }) }
      const seen = { x: 0, y: 64, z: 0 }
      net.move([watcher], 5, seen, 0.3, 64, 0, 90, true)
      expect(sent[0].name).toBe('entity_move_look')
      expect(sent[0].data.dX).toBe(Math.round(0.3 * 4096))
      expect(sent[0].data.yaw).toBe(64)
      expect(seen.x).toBeCloseTo(0.3, 3)
      net.move([watcher], 5, seen, 40, 64, 0, 0, true)
      expect(sent.at(-2).name).toBe('entity_teleport')
      expect(seen.x).toBe(40)
    }
  })
})
