import { EventEmitter } from 'events'
import { describe, expect, it } from 'vitest'
import MinecraftData from 'minecraft-data'
import PrismarineItem from 'prismarine-item'
import { Cell } from '../life/body'
import { creatureDef } from '../life/catalog'
import { vehicleDef } from '../vehicles/catalog'
import { Depot, kitStack } from './deploy'
import { KIT, kitEntry, kitKeyOf, kitNbt } from './kit'

const VERSION = '1.18'
const mcData = MinecraftData(VERSION)
const serv = { mcData, PrismarineItem: PrismarineItem(VERSION) }

/** A player holding one item, a garage and a world that remember what was asked of them. */
const scene = (key: string | undefined, gameMode = 1, standingZ = 60.5) => {
  const client = new EventEmitter()
  const held = key === undefined ? new serv.PrismarineItem(mcData.itemsByName.minecart.id, 1) : kitStack(serv, key)
  const slots: any[] = []
  slots[36] = held
  const said: string[] = []
  const player = {
    _client: client,
    gameMode,
    heldItemSlot: 0,
    // Looking north (towards smaller z) from somewhere south of the spot that is clicked.
    position: { x: 10.5, y: 64, z: standingZ },
    inventory: { slots, updateSlot (slot: number, item: unknown) { slots[slot] = item } },
    chat: (text: string) => said.push(text),
  }
  const parked: Array<{ key: string, x: number, y: number, z: number, heading: number, team?: string }> = []
  const spawned: Array<{ key: string, x: number, y: number, z: number, extras: any }> = []
  const garage = {
    units: [] as unknown[],
    room: true,
    facing: () => 0,
    park (unit: string, x: number, y: number, z: number, heading: number, team?: string, _clear?: unknown) {
      if (!this.room) return undefined
      parked.push({ key: unit, x, y, z, heading, team })
      this.units.push(unit)
      return {}
    },
  }
  const life = {
    mobs: [] as unknown[],
    view: { cell: (_x: number, y: number) => (y <= 63 ? Cell.Solid : Cell.Open) },
    spawn (unit: string, x: number, y: number, z: number, extras: unknown) {
      spawned.push({ key: unit, x, y, z, extras })
      this.mobs.push(unit)
      return {}
    },
  }
  const depot = new Depot(life as any, garage as any)
  depot.hookPlayer(player)
  /** Uses the held item on the top of the ground block at (x, z). */
  const use = (x = 10, z = 20, direction = 1) => client.emit('block_place', { location: { x, y: 63, z }, direction, hand: 0 })
  return { garage, life, parked, player, said, slots, spawned, use }
}

describe('the OpenCraft item list', () => {
  it('lists the vehicles, the rifle and the soldiers of both sides, Guard first', () => {
    expect(KIT.map(entry => entry.key)).toEqual(['tank', 'jeep', 'rifle', 'rifleman', 'dog', 'mech', 'engineer', 'legion_tank', 'conscript', 'trooper', 'commander', 'mammoth'])
    for (const entry of KIT) {
      expect(entry.label.length).toBeGreaterThan(2)
      if (entry.kind === 'vehicle') expect(vehicleDef(entry.key)?.team).toBe(entry.side)
      if (entry.kind === 'soldier') expect(creatureDef(entry.key)?.team).toBe(entry.side)
    }
  })

  it('carries each entry on its own real item, never on a block', () => {
    const carriers = KIT.map(entry => entry.carrier)
    expect(new Set(carriers).size).toBe(carriers.length)
    for (const carrier of carriers) {
      expect(mcData.itemsByName[carrier], carrier).toBeDefined()
      expect(mcData.blocksByName[carrier], carrier).toBeUndefined()
    }
  })

  it('names and tags the item, and reads the tag back', () => {
    const tank = kitEntry('tank')!
    const nbt = kitNbt(tank)
    expect(JSON.parse(nbt.value.display.value.Name.value).text).toBe('Guard Battle Tank')
    expect(kitKeyOf(nbt)).toBe('tank')
    expect(kitKeyOf(undefined)).toBeUndefined()
    expect(kitKeyOf({ type: 'compound', value: { OpenCraft: { type: 'string', value: 'banana' } } })).toBeUndefined()
    const stack = kitStack(serv, 'tank')
    expect(stack.name).toBe('furnace_minecart')
    // The tag survives the trip between the game and its server.
    const Item = serv.PrismarineItem
    expect(kitKeyOf(Item.fromNotch(Item.toNotch(stack))?.nbt)).toBe('tank')
    expect(kitStack(serv, 'banana')).toBeUndefined()
  })
})

describe('putting things down', () => {
  it('parks a vehicle on the block that was clicked, facing the way the player looks', () => {
    const { parked, slots, use } = scene('tank')
    use()
    expect(parked).toEqual([{ key: 'tank', x: 10.5, y: 64, z: 20.5, heading: 0, team: 'ally' }])
    // In creative it is not used up.
    expect(slots[36].count).toBe(1)
  })

  it('pushes a vehicle forward when the spot is too close, so it never lands on the player', () => {
    const tank = vehicleDef('tank')!
    const { parked, use } = scene('tank', 1, 23.5)
    use()
    // Three blocks ahead was clicked; the back of the hull ends up two and a half blocks ahead instead.
    expect(parked[0].x).toBe(10.5)
    expect(parked[0].z).toBeCloseTo(23.5 - tank.length / 2 - 2.5)
  })

  it('puts a Legion tank down as an enemy', () => {
    const { parked, use } = scene('legion_tank')
    use()
    expect(parked[0]).toMatchObject({ key: 'legion_tank', team: 'enemy' })
  })

  it('stands a soldier on the ground, guarding that spot', () => {
    const { spawned, use } = scene('rifleman')
    use()
    expect(spawned).toHaveLength(1)
    expect(spawned[0]).toMatchObject({ key: 'rifleman', x: 10.5, y: 64, z: 20.5 })
    expect(spawned[0].extras).toMatchObject({ keep: true, post: { x: 10.5, z: 20.5, leash: 16 } })
  })

  it('puts it beside a wall when the side of a block is clicked', () => {
    const { spawned, use } = scene('dog')
    use(10, 20, 5)
    expect(spawned[0]).toMatchObject({ x: 11.5, z: 20.5 })
  })

  it('uses the item up in survival', () => {
    const { slots, use } = scene('jeep', 0)
    use()
    expect(slots[36]).toBeNull()
  })

  it('says why when there is no room, and keeps the item', () => {
    const { garage, parked, said, slots, use } = scene('tank', 0)
    garage.room = false
    use()
    expect(parked).toHaveLength(0)
    expect(said[0]).toContain('no room')
    expect(slots[36].count).toBe(1)
  })

  it('stops at the limits', () => {
    const vehicles = scene('jeep')
    vehicles.garage.units.length = 24
    vehicles.use()
    expect(vehicles.parked).toHaveLength(0)
    expect(vehicles.said[0]).toContain('already 24 vehicles')
    const soldiers = scene('dog')
    soldiers.life.mobs.length = 150
    soldiers.use()
    expect(soldiers.spawned).toHaveLength(0)
    expect(soldiers.said[0]).toContain('already 150 creatures')
  })

  it('leaves ordinary items, the rifle and spectators alone', () => {
    const plain = scene(undefined)
    plain.use()
    const rifle = scene('rifle')
    rifle.use()
    const watcher = scene('tank', 3)
    watcher.use()
    for (const { parked, said, spawned } of [plain, rifle, watcher]) {
      expect(parked).toHaveLength(0)
      expect(spawned).toHaveLength(0)
      expect(said).toHaveLength(0)
    }
  })

  it('ignores a second use in the same instant', () => {
    const { spawned, use } = scene('dog')
    use()
    use()
    expect(spawned).toHaveLength(1)
  })
})
