// The OpenCraft section of the item list: vehicles, soldiers and weapons that are picked and put down like blocks.
// Each one rides on an ordinary Minecraft item, which carries its name and a tag saying what it really is.
import { creatureDef } from '../life/catalog'
import { VEHICLES } from '../vehicles/catalog'

export type KitKind = 'vehicle' | 'soldier' | 'weapon'

export interface KitEntry {
  key: string
  label: string
  kind: KitKind
  side: 'ally' | 'enemy'
  /** The Minecraft item that carries it. Each entry has its own, so the list can tell them apart. */
  carrier: string
}

/** The name of the tag on the item that says which entry it is. */
export const KIT_TAG = 'OpenCraft'

const VEHICLE_CARRIERS: Record<string, string> = { tank: 'furnace_minecart', jeep: 'minecart', legion_tank: 'tnt_minecart' }
/** Soldiers, in the order they are listed, with the item that carries each. */
const SOLDIER_CARRIERS: Array<[string, string]> = [
  ['rifleman', 'name_tag'],
  ['dog', 'bone'],
  ['mech', 'iron_ingot'],
  ['engineer', 'iron_pickaxe'],
  ['conscript', 'arrow'],
  ['trooper', 'iron_axe'],
  ['commander', 'blaze_rod'],
  ['mammoth', 'saddle'],
]

const build = (): KitEntry[] => {
  const entries: KitEntry[] = []
  const soldiers = (side: 'ally' | 'enemy') => {
    for (const [key, carrier] of SOLDIER_CARRIERS) {
      const def = creatureDef(key)
      if (def?.team === side) entries.push({ key, label: def.label ?? key, kind: 'soldier', side, carrier })
    }
  }
  const vehicles = (side: 'ally' | 'enemy') => {
    for (const def of VEHICLES) {
      const carrier = VEHICLE_CARRIERS[def.key]
      if (carrier && def.team === side) entries.push({ key: def.key, label: def.label, kind: 'vehicle', side, carrier })
    }
  }
  // The Guard first, then the Legion, so each side sits together in the list.
  vehicles('ally')
  entries.push({ key: 'rifle', label: 'Guard Rifle', kind: 'weapon', side: 'ally', carrier: 'crossbow' })
  soldiers('ally')
  vehicles('enemy')
  soldiers('enemy')
  return entries
}

export const KIT: KitEntry[] = build()

const byKey = new Map(KIT.map(entry => [entry.key, entry]))

export const kitEntry = (key: string | undefined) => (key === undefined ? undefined : byKey.get(key))

/** The data stored on the carrier item: the name shown to the player, and the tag. */
export const kitNbt = (entry: KitEntry) => ({
  type: 'compound' as const,
  name: '',
  value: {
    display: { type: 'compound' as const, value: { Name: { type: 'string' as const, value: JSON.stringify({ text: entry.label, italic: false }) } } },
    [KIT_TAG]: { type: 'string' as const, value: entry.key },
  },
})

/** Reads the tag back from an item's data. Undefined for ordinary items. */
export const kitKeyOf = (nbt: unknown): string | undefined => {
  const tag = (nbt as { value?: Record<string, { value?: unknown } | undefined> } | null | undefined)?.value?.[KIT_TAG]?.value
  return typeof tag === 'string' && byKey.has(tag) ? tag : undefined
}
