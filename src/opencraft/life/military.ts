// The war: the Crimson Legion holds the outposts, bunkers, towers and radars of an OpenCraft world,
// the Allied Guard holds the camps, and a site changes hands when its last defender falls.
import type { ColumnBuilder } from '../worldgen/column'
import { siteChance, type Site } from '../worldgen/sites'
import { Cell, clearLine, standingY } from './body'
import { creatureDef } from './catalog'
import { canBeHurt, type Life, type Mob, type Source } from './engine'

interface Slot {
  key: string
  dx: number
  dy: number
  dz: number
  rooted: boolean
  alive: boolean
  mob?: Mob
}

interface Coil {
  x: number
  y: number
  z: number
  charge: number
  dead: boolean
}

interface Garrison {
  site: Site
  slots: Slot[]
  awake: boolean
  captured: boolean
  coil?: Coil
}

const RAISE_RANGE = 76
const SLEEP_RANGE = 132
const COIL_RANGE = 12
const COIL_DAMAGE = 6
const SITE_NAMES: Partial<Record<Site['kind'], string>> = { outpost: 'Outpost', watchtower: 'Watchtower', bunker: 'Bunker', radar: 'Radar station', camp: 'Camp' }

/** What a unit costs to call in, in gold ingots. Gold ore fields are the war chest. */
export const UNIT_PRICES: Record<string, number> = { dog: 2, rifleman: 4, mech: 16 }

const keyOf = (site: Site) => `${site.x},${site.z}`

/** Who stands at each post of a site. */
export const rosterFor = (site: Site, posts: Array<[number, number, number]>): Slot[] => {
  let ground = 0
  return posts.map(([dx, dy, dz]) => {
    const rooted = dy >= 3
    let key: string
    if (site.side === 'ally') {
      key = ['rifleman', 'dog', 'engineer', 'rifleman'][ground++ % 4]
    } else if (rooted) {
      key = 'conscript'
    } else {
      const place = ground++
      if (site.kind === 'outpost' && place === 0) key = 'commander'
      else if (site.kind === 'outpost' && place === 5 && siteChance(site, 91) < 0.35) key = 'mammoth'
      else key = place % 2 === 1 || site.kind === 'bunker' ? 'trooper' : 'conscript'
    }
    return { key, dx, dy, dz, rooted, alive: true }
  })
}

/** Something else the army can sell: vehicles and weapons. Returns what to tell the buyer, or undefined when it cannot be delivered. */
export interface ShopItem {
  price: number
  label: string
  deliver (player: any): string | undefined
}

export class Military {
  /** Extra things `/army buy` sells, by the word the player types. */
  readonly shop = new Map<string, ShopItem>()
  /** Called when a site wakes up, goes back to sleep, or changes hands. */
  readonly onRaise: Array<(site: Site) => void> = []
  readonly onSleep: Array<(site: Site) => void> = []
  readonly onCapture: Array<(site: Site) => void> = []
  private readonly garrisons = new Map<string, Garrison>()

  constructor (private readonly life: Life, private readonly world: ColumnBuilder | undefined) {
    life.onDeath.push((mob, source) => this.fallen(mob, source))
  }

  get captured () {
    let count = 0
    for (const garrison of this.garrisons.values()) {
      if (garrison.captured) count++
    }
    return count
  }

  tick () {
    const { life, world } = this
    if (!world) return
    const { players, tickCount } = life
    if (tickCount % 20 === 3) {
      for (const player of players) {
        const { x, z } = player.position
        for (const site of world.sites.touching(x - RAISE_RANGE, z - RAISE_RANGE, x + RAISE_RANGE, z + RAISE_RANGE)) {
          if (site.side === 'nobody') continue
          let garrison = this.garrisons.get(keyOf(site))
          if (!garrison) {
            const plan = world.sites.plan(site)
            garrison = { site, slots: rosterFor(site, plan.posts), awake: false, captured: false }
            if (plan.coil && site.side === 'enemy') garrison.coil = { x: site.x + plan.coil[0], y: site.y + plan.coil[1], z: site.z + plan.coil[2], charge: 0, dead: false }
            this.garrisons.set(keyOf(site), garrison)
          }
          if (!garrison.awake) this.raise(garrison)
        }
      }
      for (const garrison of this.garrisons.values()) {
        if (!garrison.awake) continue
        const { site } = garrison
        if (players.every(player => Math.hypot(player.position.x - site.x, player.position.z - site.z) > SLEEP_RANGE)) this.sleep(garrison)
      }
    }
    if (tickCount % 5 === 1) {
      for (const garrison of this.garrisons.values()) {
        if (garrison.awake && garrison.coil && !garrison.coil.dead && !garrison.captured) this.tickCoil(garrison.coil, players)
      }
    }
  }

  private raise (garrison: Garrison) {
    const { life } = this
    const { site } = garrison
    const { view } = life
    for (const [cornerX, cornerZ] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (!view.loaded(site.x + cornerX * site.radius, site.z + cornerZ * site.radius)) return
    }
    garrison.awake = true
    for (const slot of garrison.slots) {
      if (slot.alive) this.post(garrison, slot)
    }
    for (const listener of this.onRaise) listener(garrison.site)
  }

  private post (garrison: Garrison, slot: Slot) {
    const { life } = this
    const { site } = garrison
    const x = site.x + slot.dx
    const z = site.z + slot.dz
    let y: number | undefined = site.y + slot.dy
    if (life.view.cell(x, y, z) !== Cell.Open || life.view.cell(x, y - 1, z) !== Cell.Solid) y = standingY(life.view, x, y + 2, z, 5)
    if (y === undefined) return
    slot.mob = life.spawn(slot.key, x + 0.5, y, z + 0.5, {
      keep: true,
      site: keyOf(site),
      rooted: slot.rooted,
      post: { x: x + 0.5, z: z + 0.5, leash: site.kind === 'bunker' ? 14 : 28 },
    })
  }

  /** Everyone goes home when no player is near. The dead stay dead. */
  private sleep (garrison: Garrison) {
    garrison.awake = false
    for (const listener of this.onSleep) listener(garrison.site)
    for (const slot of garrison.slots) {
      // A unit that walked off with a player has left this garrison for good.
      if (slot.mob?.follow) slot.alive = false
      else if (slot.mob && !slot.mob.dead) this.life.remove(slot.mob)
      slot.mob = undefined
    }
  }

  private fallen (mob: Mob, source: Source | undefined) {
    const garrison = mob.site === undefined ? undefined : this.garrisons.get(mob.site)
    if (!garrison) return
    for (const slot of garrison.slots) {
      if (slot.mob === mob) {
        slot.alive = false
        slot.mob = undefined
      }
    }
    if (garrison.site.side !== 'enemy' || garrison.captured || garrison.slots.some(slot => slot.alive)) return
    this.capture(garrison, source)
  }

  private capture (garrison: Garrison, source: Source | undefined) {
    const { life } = this
    const { site } = garrison
    garrison.captured = true
    const name = SITE_NAMES[site.kind] ?? 'Site'
    for (const player of life.players) {
      if (Math.hypot(player.position.x - site.x, player.position.z - site.z) < 110) player.chat(`${name} captured! The Allied Guard moves in.`)
    }
    life.net.sound('ui.toast.challenge_complete', site.x, site.y + 2, site.z, 1)
    life.dropItem('gold_ingot', 3 + Math.floor(life.random() * 4), site.x + 0.5, site.y + 2, site.z + 0.5)
    const winner = source?.player ?? source?.mob?.follow
    winner?.setXp?.(winner.xp + 25)
    // The ground posts get a new, friendly crew.
    const crew = ['rifleman', 'rifleman', 'dog']
    const ground = garrison.slots.filter(slot => !slot.rooted)
    garrison.slots = ground.slice(0, site.kind === 'outpost' ? 3 : 2).map((slot, index) => ({ ...slot, key: crew[index], alive: true, mob: undefined }))
    garrison.site = { ...site, side: 'ally' }
    for (const slot of garrison.slots) this.post(garrison, slot)
    for (const listener of this.onCapture) listener(garrison.site)
  }

  /** A Tesla coil hums, then strikes the nearest intruder it can see. Break its tip to silence it. */
  private tickCoil (coil: Coil, players: any[]) {
    const { life } = this
    const { view } = life
    const tip = view.stateAt(coil.x, coil.y, coil.z)
    if (tip === undefined) return
    if (life.serv.mcData.blocksByStateId[tip]?.name !== 'lightning_rod') {
      coil.dead = true
      for (const player of players) {
        if (Math.hypot(player.position.x - coil.x, player.position.z - coil.z) < 60) player.chat('The Tesla coil is destroyed.')
      }
      return
    }
    if (coil.charge < 0) {
      coil.charge += 5
      return
    }
    const fromX = coil.x + 0.5
    const fromY = coil.y + 1.2
    const fromZ = coil.z + 0.5
    let victim: { x: number, y: number, z: number, player?: any, mob?: Mob } | undefined
    let best = COIL_RANGE
    const consider = (x: number, y: number, z: number, who: { player?: any, mob?: Mob }) => {
      const distance = Math.hypot(x - fromX, y - fromY, z - fromZ)
      if (distance < best && clearLine(view, fromX, fromY, fromZ, x, y, z)) {
        best = distance
        victim = { x, y, z, ...who }
      }
    }
    for (const player of players) {
      if (canBeHurt(player)) consider(player.position.x, player.position.y + 1, player.position.z, { player })
    }
    for (const mob of life.mobs) {
      if (mob.team === 'ally') consider(mob.body.x, mob.body.y + mob.body.height / 2, mob.body.z, { mob })
    }
    if (!victim) {
      coil.charge = 0
      return
    }
    if (coil.charge === 0) life.net.sound('block.respawn_anchor.charge', fromX, fromY, fromZ, 1, 1.4)
    life.net.particles('electric_spark', fromX, fromY, fromZ, 6, 0.4)
    coil.charge += 5
    if (coil.charge < 30) return
    coil.charge = -40
    const { x, y, z, player, mob } = victim as { x: number, y: number, z: number, player?: any, mob?: Mob }
    const steps = Math.ceil(best * 1.5)
    for (let step = 1; step <= steps; step++) {
      const t = step / steps
      life.net.particles('electric_spark', fromX + (x - fromX) * t, fromY + (y - fromY) * t, fromZ + (z - fromZ) * t, 3, 0.08)
    }
    life.net.sound('entity.lightning_bolt.impact', x, y, z, 0.7, 1.6)
    const source: Source = { x: fromX, z: fromZ, cause: 'struck down by a Tesla coil' }
    if (player) life.hurtPlayer(player, COIL_DAMAGE, source)
    else if (mob) life.hurt(mob, COIL_DAMAGE, source)
  }

  // ---- Orders ----

  /** The `/army` command. Returns what to tell the player. */
  order (words: string[], player: any): string {
    const { life } = this
    const followers = life.mobs.filter(mob => mob.follow === player)
    switch (words[0]) {
      case 'call': {
        let joined = 0
        for (const mob of life.mobs) {
          if (mob.team !== 'ally' || mob.follow || !mob.def.attack) continue
          if (Math.hypot(mob.body.x - player.position.x, mob.body.z - player.position.z) > 60) continue
          mob.follow = player
          mob.keep = true
          joined++
        }
        return joined > 0 ? `${joined} of the Allied Guard fall in behind you.` : 'No free Allied Guard units are close enough to hear you.'
      }
      case 'hold': {
        for (const mob of followers) {
          mob.follow = undefined
          mob.mind.hurry = false
          mob.mind.post = { x: mob.body.x, z: mob.body.z, leash: 24 }
        }
        return followers.length > 0 ? `${followers.length} units hold this spot.` : 'Nobody is following you.'
      }
      case 'buy': {
        const extra = this.shop.get(words[1])
        if (extra) {
          if (player.gameMode !== 1 && !this.has(player, extra.price)) return `A ${extra.label} costs ${extra.price} gold ingots. Mine gold ore fields or take enemy sites to earn them.`
          const told = extra.deliver(player)
          if (told === undefined) return `There is no room for a ${extra.label} here. Find flatter, more open ground.`
          if (player.gameMode !== 1) this.pay(player, extra.price)
          return told
        }
        const price = UNIT_PRICES[words[1]]
        const def = creatureDef(words[1])
        if (!price || !def) return `You can buy: ${[...Object.entries(UNIT_PRICES), ...[...this.shop].map(([word, item]): [string, number] => [word, item.price])].map(([unit, cost]) => `${unit} (${cost} gold)`).join(', ')}.`
        if (followers.length >= 12) return 'Your squad is full. Twelve units is the most that can follow you.'
        if (player.gameMode !== 1 && !this.pay(player, price)) return `A ${def.label} costs ${price} gold ingots. Mine gold ore fields or take enemy sites to earn them.`
        const { x, y, z } = player.position
        const mob = life.spawn(def.key, x + 1.5, standingY(life.view, x + 1.5, y + 2, z + 1.5, 6) ?? y, z + 1.5, { keep: true })
        if (!mob) return 'There is no room for another unit right now.'
        mob.follow = player
        return `${def.label} reporting for duty.`
      }
      default:
        return [
          `Squad: ${followers.length} following you. Sites captured: ${this.captured}.`,
          '/army call - nearby Allied Guard units follow you',
          '/army hold - your squad holds this spot',
          `/army buy <${[...Object.keys(UNIT_PRICES), ...this.shop.keys()].join('|')}> - call in a unit for gold ingots`,
          'Right-click a unit to make it follow or hold.',
        ].join('\n')
    }
  }

  private has (player: any, price: number) {
    let have = 0
    for (const item of player.inventory.slots) {
      if (item?.name === 'gold_ingot') have += item.count
    }
    return have >= price
  }

  private pay (player: any, price: number) {
    const { slots } = player.inventory
    if (!this.has(player, price)) return false
    let owed = price
    for (let slot = 0; slot < slots.length && owed > 0; slot++) {
      const item = slots[slot]
      if (item?.name !== 'gold_ingot') continue
      const taken = Math.min(owed, item.count)
      owed -= taken
      item.count -= taken
      player.inventory.updateSlot(slot, item.count > 0 ? item : null)
    }
    return true
  }
}
