// The built-in server turns a click with a block item into a state number. A value the block does not allow (the
// click's `bottom` for a door, whose halves are `upper` and `lower`) must not move that number: the player got the
// block before the door in the list (a bamboo sign for an oak door facing north), or a door facing another way. A
// requested `false` must count too: coral placed on dry land was waterlogged, its default. A block that replaces water,
// or a block full of it, stays under water.
import { EventEmitter } from 'events'
import MinecraftData from 'minecraft-data'
import PrismarineBlock from 'prismarine-block'
import { Vec3 } from 'vec3'
import { describe, expect, it, vi } from 'vitest'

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
  signs.server(serv, { version })
  for (const task of ready) task()
  return serv
}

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
  player._client.emit('block_place', { direction, location: { x: 0, y: 63, z: 0 }, cursorY: 1 })
  await vi.waitFor(() => expect(placed.length).toBeGreaterThan(0))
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
        // Values the click handler can ask for, away from water and in it.
        for (const facing of ['south', 'west', 'north', 'east']) {
          for (const half of ['top', 'bottom']) {
            for (const [rotation, axis, waterlogged] of [[0, 'x', false], [7, 'y', true], [15, 'z', false]] as const) {
              const properties = { rotation, facing, half, axis, waterlogged }
              const { data } = serv.placeItem({ item: { type: item.id }, properties, direction: 1, player: { _client: { write () {} } } })
              const state = block.minStateId + data
              if (state < block.minStateId || state > block.maxStateId) {
                wrong.add(`${item.name}: another block`)
                continue
              }
              const placed = Block.fromStateId(state, 0).getProperties()
              for (const { name, values } of block.states) {
                const asked = properties[name]
                if (asked === undefined || (values && !values.includes(String(asked)))) continue
                if (String(placed[name]) !== String(asked)) wrong.add(`${item.name}: ${name}`)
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
      const placed = await clickOnGround(version, 'oak_door', { above: 'stone' }).catch(() => [])
      expect(placed).toEqual([])
    })

    // a wall sign and a standing sign of every wood are that wood's blocks on 1.20.4 and later, where `sign` no longer exists
    for (const wood of ['oak', 'spruce', 'birch', 'acacia', 'jungle', 'dark_oak']) {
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
