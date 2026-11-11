// The server side of the OpenCraft item list: holding one of its items and using it on the ground puts the real
// thing there, the way a block item places a block.
import { standingY } from '../life/body'
import type { Life } from '../life/engine'
import { vehicleDef } from '../vehicles/catalog'
import type { Garage } from '../vehicles/garage'
import { kitEntry, kitKeyOf, kitNbt, type KitEntry } from './kit'

/** The most creatures and vehicles a world holds before the depot says no. Keeps the game smooth. */
const MOST_CREATURES = 150
const MOST_VEHICLES = 24
const GAP_MS = 220
/** Blocks kept free between the player and the back of a vehicle they put down. */
const ROOM_AHEAD = 2.5

/** The block next to the face that was clicked: down, up, north, south, west, east. */
const FACES: Array<[number, number, number]> = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]]

/** Makes the item for an entry, ready to go in a player's inventory. Undefined when this world has no such item. */
export const kitStack = (serv: any, key: string, count = 1) => {
  const entry = kitEntry(key)
  const carrier = entry && serv.mcData.itemsByName[entry.carrier]
  if (!entry || !carrier) return undefined
  const item = new serv.PrismarineItem(carrier.id, count)
  item.nbt = kitNbt(entry)
  return item
}

export class Depot {
  private readonly lastUse = new WeakMap<object, number>()

  constructor (private readonly life: Life, private readonly garage: Garage) {}

  hookPlayer (player: any) {
    player._client.on('block_place', ({ direction, hand = 0, location }: { direction?: number, hand?: number, location?: { x: number, y: number, z: number } } = {}) => {
      if (hand !== 0 || !location || direction === undefined) return
      const face = FACES[direction]
      // Spectators and adventurers cannot place blocks either.
      if (!face || player.gameMode >= 2) return
      const slot = 36 + player.heldItemSlot
      const held = player.inventory.slots[slot]
      const entry = kitEntry(kitKeyOf(held?.nbt))
      if (!entry || entry.kind === 'weapon') return
      const now = Date.now()
      if (now - (this.lastUse.get(player) ?? 0) < GAP_MS) return
      this.lastUse.set(player, now)
      const problem = this.place(player, entry, location.x + face[0], location.y + face[1], location.z + face[2])
      if (problem) {
        player.chat(problem)
        return
      }
      if (player.gameMode !== 0) return
      // In survival it is used up, like a block.
      held.count--
      player.inventory.updateSlot(slot, held.count > 0 ? held : null)
    })
  }

  /** Puts the real thing at this block. Returns what went wrong, or undefined when it worked. */
  place (player: any, entry: KitEntry, x: number, y: number, z: number): string | undefined {
    const { garage, life } = this
    const heading = garage.facing(player)
    if (entry.kind === 'vehicle') {
      if (garage.units.length >= MOST_VEHICLES) return `There are already ${MOST_VEHICLES} vehicles. Use /vehicle clear to make room.`
      const def = vehicleDef(entry.key)
      if (!def) return `This world has no ${entry.label}.`
      // It faces the way the player looks. A spot too close is pushed forward, so it never lands on the player.
      const forwardX = -Math.sin(heading)
      const forwardZ = -Math.cos(heading)
      const from = player.position
      const short = def.length / 2 + ROOM_AHEAD - ((x + 0.5 - from.x) * forwardX + (z + 0.5 - from.z) * forwardZ)
      const push = Math.max(0, short)
      const unit = garage.park(entry.key, x + 0.5 + forwardX * push, y, z + 0.5 + forwardZ * push, heading, entry.side, from)
      return unit ? undefined : `There is no room for a ${entry.label} here. Find flatter, more open ground.`
    }
    if (life.mobs.length >= MOST_CREATURES) return `There are already ${MOST_CREATURES} creatures nearby. Use /life clear to make room.`
    const feet = standingY(life.view, x + 0.5, y + 1, z + 0.5, 4) ?? y
    // It guards the spot it was put down on. A Guard unit follows when it is right-clicked.
    const mob = life.spawn(entry.key, x + 0.5, feet, z + 0.5, { keep: true, post: { x: x + 0.5, z: z + 0.5, leash: 16 } })
    return mob ? undefined : `A ${entry.label} cannot stand here.`
  }
}
