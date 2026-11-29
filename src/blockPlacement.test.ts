// The built-in server turns a click with a block item into a state number. A value the block does not allow (the
// click's `bottom` for a door, whose halves are `upper` and `lower`) must not move that number: the player got the
// block before the door in the list (a bamboo sign for an oak door facing north), or a door facing another way. A
// requested `false` must count too: coral placed on dry land was waterlogged, its default. A block that replaces water,
// or a block full of it, stays under water.
import { EventEmitter } from 'events'
import MinecraftData from 'minecraft-data'
import PrismarineBlock from 'prismarine-block'
import { Vec3 } from 'vec3'
import { describe, expect, it } from 'vitest'

const placeBlock = require('flying-squid/dist/lib/modules/placeBlock')
const signs = require('flying-squid/dist/lib/modules/signs')

/** The block placement part of the server library, without a world behind it. */
const placementServer = (version: string) => {
  const mcData = MinecraftData(version) as any
  const ready: Array<() => void> = []
  const serv: any = {
    mcData,
    supportFeature: (feature: string) => mcData.supportFeature(feature),
    warn () {},
    playSound () {},
    on: (event: string, task: () => void) => event === 'asap' && ready.push(task),
  }
  placeBlock.server(serv, { version })
  // every item the server places a block for, so a test can see which sign items a version registers
  serv.registeredItems = []
  const { onItemPlace } = serv
  serv.onItemPlace = (name: string, ...rest: any[]) => {
    serv.registeredItems.push(name)
    return onItemPlace(name, ...rest)
  }
  signs.server(serv, { version })
  for (const task of ready) task()
  return serv
}

/** Every wood a sign or a hanging sign can be made of, up to the newest version (pale oak is 1.21.4). */
const SIGN_WOODS = ['oak', 'spruce', 'birch', 'acacia', 'jungle', 'dark_oak', 'crimson', 'warped', 'mangrove', 'bamboo', 'cherry', 'pale_oak']

const hasBlock = (version: string, name: string) => MinecraftData(version).blocksByName[name] !== undefined

/**
 * Every block the server sets when a player clicks a face with an item: the lower half of a door comes first, then the upper half.
 * `direction` 1 clicks the top of the ground, 2 a wall to the north. `replaced` stands where the block goes, `above` one block up.
 */
const clickOnGround = async (version: string, item: string, { playerZ = 3.5, replaced = 'air', above = 'air', direction = 1 } = {}) => {
  const serv = placementServer(version)
  const Block = PrismarineBlock(version) as any
  const placed: Array<{ position: Vec3, block: any }> = []
  const player: any = {
    _client: Object.assign(new EventEmitter(), { write () {} }),
    crouching: true,
    gameMode: 1,
    heldItemSlot: 0,
    position: new Vec3(0.5, 64, playerZ),
    inventory: { slots: { 36: { type: serv.mcData.itemsByName[item].id, count: 1 } } },
    world: {
      async getBlock (position: Vec3) {
        const name = position.y < 64 ? 'stone' : position.y === 64 ? replaced : above
        return Block.fromStateId(serv.mcData.blocksByName[name].defaultState, 0)
      },
    },
    emit () {},
    setBlock (position: Vec3, stateId: number) {
      placed.push({ position, block: Block.fromStateId(stateId, 0) })
    },
  }
  placeBlock.player(player, serv, { version })
  // the handler is async: awaiting it makes a crash fail the test, and a click that places nothing returns at once
  const [onBlockPlace] = player._client.listeners('block_place')
  await onBlockPlace({ direction, location: { x: 0, y: 63, z: 0 }, cursorY: 1 })
  return placed
}

describe('blocks placed on the built-in server', () => {
  for (const version of ['1.20.4', '1.21.4']) {
    it(`keeps the held block and every value it allows on ${version}`, () => {
      const serv = placementServer(version)
      const Block = PrismarineBlock(version) as any
      const wrong = new Set<string>()
      for (const item of serv.mcData.itemsArray) {
        const block = serv.mcData.blocksByName[item.name]
        if (!block?.states?.length) continue
        // a hanging sign hangs from a ceiling (direction 0) or sits on a wall (direction 2); on a block's top it is not placed
        const directions = item.name.endsWith('hanging_sign') ? [0, 2] : [1]
        // Values the click handler can ask for, away from water and in it.
        for (const direction of directions) {
          for (const facing of ['south', 'west', 'north', 'east']) {
            for (const half of ['top', 'bottom']) {
              for (const [rotation, axis, waterlogged] of [[0, 'x', false], [7, 'y', true], [15, 'z', false]] as const) {
                const properties = { rotation, facing, half, axis, waterlogged }
                // a wall hanging sign's facing comes from the wall it is clicked on, not from the requested value
                const { id: placedId, data } = serv.placeItem({ item: { type: item.id }, properties, direction, player: { _client: { write () {} } } })
                if (placedId === -1) continue
                // the wall click places the wall block, whose states are its own
                const placedBlock = direction === 2 ? serv.mcData.blocksByName[item.name.replace('hanging_sign', 'wall_hanging_sign')] : block
                const state = placedBlock.minStateId + data
                if (state < placedBlock.minStateId || state > placedBlock.maxStateId) {
                  wrong.add(`${item.name}: another block`)
                  continue
                }
                const placed = Block.fromStateId(state, 0).getProperties()
                for (const { name, values } of placedBlock.states) {
                  const asked = properties[name]
                  if (asked === undefined || (values && !values.includes(String(asked)))) continue
                  // a wall hanging sign is turned by the wall it is clicked on, so its requested facing does not hold
                  if (name === 'facing' && direction === 2 && item.name.endsWith('hanging_sign')) continue
                  if (String(placed[name]) !== String(asked)) wrong.add(`${item.name}: ${name}`)
                }
              }
            }
          }
        }
      }
      expect([...wrong]).toEqual([])
    })

    // where the player stands decides which way the door faces
    for (const [facing, playerZ] of [['north', -2.5], ['south', 3.5]] as const) {
      it(`puts the lower half of a door facing ${facing} where the player clicks on ${version}`, async () => {
        const [{ block: door }] = await clickOnGround(version, 'oak_door', { playerZ })
        expect(door.name).toBe('oak_door')
        expect(door.getProperties()).toMatchObject({ half: 'lower', facing })
      })
    }

    // a door or a tall plant is two blocks: the upper half goes above the lower one, with the same other properties
    for (const item of ['oak_door', 'spruce_door', 'tall_grass', 'sunflower', 'lilac', 'rose_bush', 'peony', 'large_fern']) {
      it(`places both halves of ${item} on ${version}`, async () => {
        const placed = await clickOnGround(version, item)
        expect(placed.map(({ position }) => position.y)).toEqual([64, 65])
        const [lower, upper] = placed.map(({ block }) => block)
        expect(lower.name).toBe(item)
        expect(upper.name).toBe(item)
        expect(lower.getProperties().half).toBe('lower')
        expect(upper.getProperties()).toEqual({ ...lower.getProperties(), half: 'upper' })
      })
    }

    it(`places no door when the space above it is taken on ${version}`, async () => {
      const placed = await clickOnGround(version, 'oak_door', { above: 'stone' })
      expect(placed).toEqual([])
    })

    // a standing and a wall sign of every wood the version has; a wood it lacks (crimson before 1.16) has no sign to place
    for (const wood of SIGN_WOODS.filter(wood => hasBlock(version, `${wood}_sign`))) {
      it(`places the ${wood} sign on the ground on ${version}`, async () => {
        const [{ block }] = await clickOnGround(version, `${wood}_sign`)
        expect(block.name).toBe(`${wood}_sign`)
      })

      it(`places the ${wood} sign on a wall on ${version}`, async () => {
        const [{ block }] = await clickOnGround(version, `${wood}_sign`, { direction: 2 })
        expect(block.name).toBe(`${wood}_wall_sign`)
        expect(block.getProperties().facing).toBe('north')
      })
    }

    // a hanging sign hangs from the block above it (the click on the underside, direction 0) or sits on a wall; the top is no place for it
    for (const wood of SIGN_WOODS.filter(wood => hasBlock(version, `${wood}_hanging_sign`))) {
      it(`hangs the ${wood} hanging sign from a ceiling on ${version}`, async () => {
        const [{ block }] = await clickOnGround(version, `${wood}_hanging_sign`, { direction: 0 })
        expect(block.name).toBe(`${wood}_hanging_sign`)
      })

      // the sign hangs from the wall it was clicked on: its two sides are the blocks across from each other along the wall
      for (const [direction, side] of [[2, 'north'], [3, 'south'], [4, 'west'], [5, 'east']] as const) {
        it(`hangs the ${wood} hanging sign on the wall clicked on the ${side} face on ${version}`, async () => {
          const [{ position, block }] = await clickOnGround(version, `${wood}_hanging_sign`, { direction })
          expect(block.name).toBe(`${wood}_wall_hanging_sign`)
          const facing = block.getProperties().facing as string
          // a sign clicked on a north or south face is turned east or west, and the reverse
          expect(['north', 'south'].includes(side) ? ['east', 'west'] : ['north', 'south']).toContain(facing)
          const sides = ['east', 'west'].includes(facing) ? [position.offset(0, 0, 1), position.offset(0, 0, -1)] : [position.offset(1, 0, 0), position.offset(-1, 0, 0)]
          expect(sides).toContainEqual(new Vec3(0, 63, 0))
        })
      }

      it(`places no ${wood} hanging sign on the top of a block on ${version}`, async () => {
        expect(await clickOnGround(version, `${wood}_hanging_sign`, { direction: 1 })).toEqual([])
      })
    }

    // the upper half of a two-half block is not waterlogged unless the block says so, whatever the lower half is in
    it(`places the upper half of small_dripleaf dry above water on ${version}`, async () => {
      const [lower, upper] = (await clickOnGround(version, 'small_dripleaf', { replaced: 'water' })).map(({ block }) => block)
      expect(lower.getProperties()).toMatchObject({ half: 'lower', waterlogged: true })
      expect(upper.getProperties()).toMatchObject({ half: 'upper', waterlogged: false })
    })

    it(`places both halves of small_dripleaf dry on dry ground on ${version}`, async () => {
      const [lower, upper] = (await clickOnGround(version, 'small_dripleaf')).map(({ block }) => block)
      expect(lower.getProperties()).toMatchObject({ half: 'lower', waterlogged: false })
      expect(upper.getProperties()).toMatchObject({ half: 'upper', waterlogged: false })
    })

    // tube_coral_fan is waterlogged by its own state, the others by what they are
    for (const replaced of ['water', 'bubble_column', 'seagrass', 'tall_seagrass', 'kelp', 'kelp_plant', 'tube_coral_fan']) {
      it(`keeps water around blocks placed into ${replaced} on ${version}`, async () => {
        const items = ['sea_pickle', 'tube_coral', 'oak_stairs']
        const blocks = await Promise.all(items.map(async item => (await clickOnGround(version, item, { replaced }))[0].block))
        expect(blocks.map(block => [block.name, block.getProperties().waterlogged])).toEqual(items.map(item => [item, true]))
      })
    }

    it(`places coral dry into air on ${version}`, async () => {
      const [{ block: coral }] = await clickOnGround(version, 'tube_coral')
      expect(coral.getProperties().waterlogged).toBe(false)
    })
  }
})

// the version guard: a version registers only the sign items whose blocks it has (crimson from 1.16, mangrove from 1.19, pale oak from 1.21.4)
describe('sign items registered on the built-in server', () => {
  for (const version of ['1.13.2', '1.14.4', '1.16.5', '1.19.4', '1.20.4', '1.21.4']) {
    it(`registers only the sign items ${version} has on ${version}`, () => {
      const serv = placementServer(version)
      const expected = serv.supportFeature('multiTypeSigns')
        ? SIGN_WOODS.flatMap(wood => [`${wood}_sign`, `${wood}_hanging_sign`]).filter(name => hasBlock(version, name))
        : ['sign']
      const registered = serv.registeredItems.filter((name: string) => name.endsWith('sign'))
      expect([...registered].sort((a, b) => a.localeCompare(b))).toEqual([...expected].sort((a, b) => a.localeCompare(b)))
    })
  }

  it('places a crimson sign on a wall on 1.16.5', async () => {
    const [{ block }] = await clickOnGround('1.16.5', 'crimson_sign', { direction: 2 })
    expect(block.name).toBe('crimson_wall_sign')
  })

  it('does not place a crimson sign on 1.14.4, which has no crimson wood', async () => {
    expect(hasBlock('1.14.4', 'crimson_sign')).toBe(false)
    expect(placementServer('1.14.4').registeredItems).not.toContain('crimson_sign')
  })

  it('places a sign on a wall on 1.13.2, where it is the one `sign` item', async () => {
    const [{ block }] = await clickOnGround('1.13.2', 'sign', { direction: 2 })
    expect(block.name).toBe('wall_sign')
  })
})

const digging = require('flying-squid/dist/lib/modules/digging')

/** The blocks that are two halves, lower and upper, which the server breaks as one. */
const TWO_HALF_BLOCKS = ['oak_door', 'sunflower', 'lilac', 'rose_bush', 'peony', 'tall_grass', 'large_fern', 'small_dripleaf', 'pitcher_plant', 'tall_seagrass']

/** The item ids one break of the block drops: its loot entries that this version has an item for. */
const lootOfOneBlock = (version: string, block: string) => {
  const mcData = MinecraftData(version) as any
  return mcData.blockLoot[block].drops
    .filter((drop: any) => mcData.itemsByName[drop.item])
    .map((drop: any) => mcData.itemsByName[drop.item].id)
}

/**
 * Digs one half of a two-half block at (0, 64, 0) and (0, 65, 0), with stone below. A survival player finishes the dig
 * (status 2); a creative player's start of a dig (status 0) breaks at once. Returns the world's block states afterwards
 * (0 is air) and the id of every item that dropped.
 */
const digHalf = async (version: string, block: string, half: 'lower' | 'upper', gameMode: 0 | 1) => {
  const mcData = MinecraftData(version) as any
  const Block = PrismarineBlock(version) as any
  const stateOf = (name: string, wantedHalf: string) => {
    const data = mcData.blocksByName[name]
    for (let state = data.minStateId; state <= data.maxStateId; state++) {
      if (Block.fromStateId(state, 0).getProperties().half === wantedHalf) return state
    }
    throw new Error(`${name} has no ${wantedHalf} state`)
  }
  const stone = mcData.blocksByName.stone.defaultState
  const key = (position: Vec3) => `${position.x},${position.y},${position.z}`
  const world = new Map<string, number>([
    [key(new Vec3(0, 64, 0)), stateOf(block, 'lower')],
    [key(new Vec3(0, 65, 0)), stateOf(block, 'upper')],
  ])
  const stateAt = (position: Vec3) => world.get(key(position)) ?? (position.y < 64 ? stone : 0)
  const drops: number[] = []
  const serv: any = {
    mcData,
    entityMaxId: 0,
    supportFeature: (feature: string) => mcData.supportFeature(feature),
    spawnObject (_type: number, _world: unknown, _position: Vec3, { itemId }: { itemId: number }) {
      drops.push(itemId)
    },
  }
  const pending: Array<Promise<unknown>> = []
  const player: any = {
    _client: Object.assign(new EventEmitter(), { write () {} }),
    gameMode,
    heldItemSlot: 0,
    position: new Vec3(0.5, 66, 2.5),
    inventory: { slots: {} },
    world: {
      async getBlock (position: Vec3) {
        return Block.fromStateId(stateAt(position), 0)
      },
      getLoadedColumnAt (position: Vec3) {
        return {
          getBlock: (relative: Vec3) => Block.fromStateId(stateAt(new Vec3((position.x & ~15) + relative.x, relative.y, (position.z & ~15) + relative.z)), 0),
        }
      },
    },
    // the break is run by the server's own handler: the promise is kept, so the test can wait for the whole break
    behavior (name: string, data: unknown, handler: (data: unknown) => unknown) {
      if (name === 'dug') pending.push(Promise.resolve(handler(data)))
    },
    async setBlock (position: Vec3, stateId: number) {
      world.set(key(position), stateId)
    },
    changeBlock (position: Vec3, stateId: number) {
      world.set(key(position), stateId)
    },
    damageHeldItem () {},
    sendBlock () {},
  }
  digging.player(player, serv, { version })
  const location = { x: 0, y: half === 'lower' ? 64 : 65, z: 0 }
  player._client.emit('block_dig', { location, status: gameMode === 1 ? 0 : 2, face: 1, sequence: 0 })
  await Promise.all(pending)
  return { world, drops }
}

describe('blocks broken on the built-in server', () => {
  for (const version of ['1.20.4', '1.21.4']) {
    for (const block of TWO_HALF_BLOCKS) {
      for (const half of ['lower', 'upper'] as const) {
        const other = half === 'lower' ? 'upper' : 'lower'
        const otherY = half === 'lower' ? 65 : 64

        it(`breaking the ${half} half of ${block} removes the ${other} half on ${version}`, async () => {
          const { world } = await digHalf(version, block, half, 0)
          expect(world.get(`0,${otherY},0`)).toBe(0)
        })

        it(`breaking the ${half} half of ${block} in survival drops the loot of one block, once, on ${version}`, async () => {
          const { drops } = await digHalf(version, block, half, 0)
          expect(drops).toEqual(lootOfOneBlock(version, block))
        })

        it(`breaking the ${half} half of ${block} in creative removes both halves and drops nothing on ${version}`, async () => {
          const { world, drops } = await digHalf(version, block, half, 1)
          expect(world.get('0,64,0')).toBe(0)
          expect(world.get('0,65,0')).toBe(0)
          expect(drops).toEqual([])
        })
      }
    }
  }
})
