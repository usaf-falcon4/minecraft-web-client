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
  for (const task of ready) task()
  return serv
}

/** The block the server sets when a player clicks the top face of the ground with an item, where `replaced` stands now. */
const clickOnGround = async (version: string, item: string, { playerZ = 3.5, replaced = 'air' } = {}) => {
  const serv = placementServer(version)
  const Block = PrismarineBlock(version) as any
  let place: (stateId: number) => void
  const placed = new Promise<number>(resolve => {
    place = resolve
  })
  const player: any = {
    _client: new EventEmitter(),
    crouching: true,
    gameMode: 1,
    heldItemSlot: 0,
    position: new Vec3(0.5, 64, playerZ),
    inventory: { slots: { 36: { type: serv.mcData.itemsByName[item].id, count: 1 } } },
    world: { getBlock: async (position: Vec3) => Block.fromStateId(serv.mcData.blocksByName[position.y < 64 ? 'stone' : replaced].defaultState, 0) },
    emit () {},
    setBlock (_position: Vec3, stateId: number) {
      place(stateId)
    },
  }
  placeBlock.player(player, serv, { version })
  player._client.emit('block_place', { direction: 1, location: { x: 0, y: 63, z: 0 }, cursorY: 1 })
  return Block.fromStateId(await placed, 0)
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
              const { data } = serv.placeItem({ item: { type: item.id }, properties })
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
        const door = await clickOnGround(version, 'oak_door', { playerZ })
        expect(door.name).toBe('oak_door')
        expect(door.getProperties()).toMatchObject({ half: 'lower', facing })
      })
    }

    // tube_coral_fan is waterlogged by its own state, the others by what they are
    for (const replaced of ['water', 'bubble_column', 'seagrass', 'tall_seagrass', 'kelp', 'kelp_plant', 'tube_coral_fan']) {
      it(`keeps water around blocks placed into ${replaced} on ${version}`, async () => {
        const items = ['sea_pickle', 'tube_coral', 'oak_stairs']
        const blocks = await Promise.all(items.map(async item => clickOnGround(version, item, { replaced })))
        expect(blocks.map(block => [block.name, block.getProperties().waterlogged])).toEqual(items.map(item => [item, true]))
      })
    }

    it(`places coral dry into air on ${version}`, async () => {
      const coral = await clickOnGround(version, 'tube_coral')
      expect(coral.getProperties().waterlogged).toBe(false)
    })
  }
})
