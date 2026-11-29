// What the life system does for each player: hunger, breath, falls, eating, hitting creatures and using them.
import { Cell } from './body'
import { creatureDef } from './catalog'
import { canBeHurt, type Life, type Mob } from './engine'
import { eat, fallDamage, FOODS, freshVitals, MAX_AIR, tickVitals, weaponDamage, type Vitals } from './survival'

interface PlayerState {
  vitals: Vitals
  lastX: number
  lastY: number
  lastZ: number
  wasOnGround: boolean
  fallFrom: number
  sprinting: boolean
  eating?: { slot: number, name: string, ticksLeft: number }
  lastAttack: number
  lastUse: number
  shownAir: number
}

const EAT_TICKS = 32
const REACH = 6

const states = new WeakMap<object, PlayerState>()

const stateOf = (player: any): PlayerState => {
  let state = states.get(player)
  if (!state) {
    const { x = 0, y = 0, z = 0 } = player.position ?? {}
    state = { vitals: freshVitals(), lastX: x, lastY: y, lastZ: z, wasOnGround: true, fallFrom: y, sprinting: false, lastAttack: 0, lastUse: 0, shownAir: 20 }
    states.set(player, state)
  }
  return state
}

const heldItem = (player: any) => player.inventory.slots[36 + player.heldItemSlot]

const makeItem = (player: any, name: string) => {
  const serv = player.openCraftServer
  const item = serv?.mcData.itemsByName[name]
  return item ? new serv.PrismarineItem(item.id, 1) : undefined
}

const give = (player: any, item: unknown) => {
  const free = player.inventory.firstEmptyInventorySlot()
  if (typeof free === 'number') player.inventory.updateSlot(free, item)
}

/** Uses up one of the item in hand, and hands over what it turned into. Builders in creative mode keep theirs. */
const useUpHeld = (player: any, replaceWith?: string) => {
  const slot = 36 + player.heldItemSlot
  const item = player.inventory.slots[slot]
  if (!item) return
  const replacement = replaceWith ? makeItem(player, replaceWith) : undefined
  if (player.gameMode === 1) {
    if (replacement) give(player, replacement)
    return
  }
  item.count--
  if (item.count > 0) {
    player.inventory.updateSlot(slot, item)
    if (replacement) give(player, replacement)
  } else {
    player.inventory.updateSlot(slot, replacement ?? null)
  }
}
const say = (player: any, text: string) => {
  player.chat(text)
}

const interact = (life: Life, player: any, mob: Mob) => {
  const held = heldItem(player)?.name as string | undefined
  const { body, def } = mob
  if (mob.team === 'ally') {
    if (mob.follow === player) {
      mob.follow = undefined
      mob.mind.hurry = false
      mob.mind.post = { x: body.x, z: body.z, leash: 24 }
      say(player, `${def.label} holds this spot.`)
    } else {
      mob.follow = player
      mob.keep = true
      say(player, `${def.label} is following you.`)
    }
    life.net.particles('happy_villager', body.x, body.y + body.height, body.z, 6)
    return
  }
  switch (def.entity) {
    case 'sheep': {
      if (held !== 'shears') return
      if (life.tickCount < mob.woolAt) {
        say(player, 'This sheep has no wool yet.')
        return
      }
      mob.woolAt = life.tickCount + 20 * 90
      life.dropItem('white_wool', 1 + Math.floor(life.random() * 3), body.x, body.y + 1, body.z)
      life.net.sound('entity.sheep.shear', body.x, body.y, body.z)
      break
    }
    case 'cow':
    case 'mooshroom': {
      if (held === 'bucket') {
        useUpHeld(player, 'milk_bucket')
        life.net.sound('entity.cow.milk', body.x, body.y, body.z)
      } else if (held === 'bowl' && def.entity === 'mooshroom') {
        useUpHeld(player, 'mushroom_stew')
      }
      break
    }
    case 'wolf': {
      if (held !== 'bone') return
      useUpHeld(player)
      const dog = creatureDef('dog')
      if (dog && life.random() < 0.4) {
        // A tamed wolf joins the Allied Guard as an attack dog.
        mob.def = dog
        mob.team = 'ally'
        mob.keep = true
        mob.follow = player
        mob.hp = dog.hp
        mob.target = undefined
        mob.mind.provokedBy = undefined
        life.net.particles('heart', body.x, body.y + 1, body.z, 7)
        say(player, 'The wolf is now your Attack Dog.')
      } else {
        life.net.particles('smoke', body.x, body.y + 1, body.z, 7)
      }
      break
    }
    // No default
  }
}

/** Wires one player's clicks and key presses into the life system. */
export const hookPlayer = (player: any, serv: any) => {
  player.openCraftServer = serv
  player.food ??= 20
  player.foodSaturation ??= 5
  const life = (): Life | undefined => serv.openCraftLife

  // The server library would also strike our creatures, with its own damage and wear on the tool, and its hit
  // would land first. The click is handled below instead.
  player.on('attack_cancel', (attack: { attackedEntity?: any }, cancel: () => void) => {
    if (attack.attackedEntity?.openCraftMob) cancel()
  })

  player._client.on('use_entity', ({ mouse, target }: { mouse?: number, target?: number } = {}) => {
    const world = life()
    const mob = target === undefined ? undefined : world?.byEntityId.get(target)
    if (!world || !mob || player.health <= 0) return
    const { position } = player
    if (Math.hypot(position.x - mob.body.x, position.y - mob.body.y, position.z - mob.body.z) > REACH + mob.body.width) return
    const state = stateOf(player)
    const now = Date.now()
    if (mouse === 1) {
      if (now - state.lastAttack < 200) return
      state.lastAttack = now
      state.vitals.exhaustion += 0.1
      world.hurt(mob, weaponDamage(heldItem(player)?.name), { x: position.x, z: position.z, player, how: 'struck' })
    } else {
      if (now - state.lastUse < 350) return
      state.lastUse = now
      interact(world, player, mob)
    }
  })

  player._client.on('entity_action', ({ actionId }: { actionId?: number } = {}) => {
    if (actionId === 3) stateOf(player).sprinting = true
    else if (actionId === 4) stateOf(player).sprinting = false
  })

  player._client.on('use_item', () => {
    const item = heldItem(player)
    if (!item || !FOODS[item.name] || !canBeHurt(player)) return
    const state = stateOf(player)
    if ((player.food ?? 20) >= 20 && item.name !== 'golden_apple') return
    state.eating ??= { slot: player.heldItemSlot, name: item.name, ticksLeft: EAT_TICKS }
  })
  const stopEating = () => {
    stateOf(player).eating = undefined
  }
  player._client.on('held_item_slot', stopEating)
  player._client.on('block_dig', ({ status }: { status?: number } = {}) => {
    if (status === 5) stopEating()
  })

  player.on('requestRespawn', () => {
    const state = stateOf(player)
    state.vitals = freshVitals()
    state.eating = undefined
    state.fallFrom = player.position.y
    player.foodSaturation = 5
    player.updateFood(20)
    life()?.net.air(player, player.id, MAX_AIR)
  })
}

/** One tick of survival for one player. */
export const tickPlayer = (life: Life, player: any) => {
  const state = stateOf(player)
  const { x, y, z } = player.position
  const dx = x - state.lastX
  const dy = y - state.lastY
  const dz = z - state.lastZ
  state.lastX = x
  state.lastY = y
  state.lastZ = z
  const onGround = Boolean(player.onGround)
  const { wasOnGround } = state
  state.wasOnGround = onGround
  // Inside a vehicle the hull takes the falls, the water and the fire.
  if (!canBeHurt(player) || life.riders.has(player)) {
    state.fallFrom = y
    state.eating = undefined
    return
  }
  const { view } = life
  const bx = Math.floor(x)
  const bz = Math.floor(z)
  const feet = view.cell(bx, Math.floor(y + 0.1), bz)
  const swimming = feet === Cell.Water || feet === Cell.Lava
  const jumped = Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 8

  // Falling: only a real drop counts, not a ladder, water or a teleport.
  if (jumped || swimming || player.flying) {
    state.fallFrom = y
  } else if (onGround) {
    const fell = state.fallFrom - y
    state.fallFrom = y
    if (!wasOnGround && fell > 3) life.hurtPlayer(player, fallDamage(fell), { x, z, cause: 'flattened by a long fall', still: true }, false)
  } else if (dy > -0.3) {
    // Climbing, or coming down slowly on a ladder or vine.
    state.fallFrom = y
  } else {
    state.fallFrom = Math.max(state.fallFrom, y)
  }
  const { vitals } = state
  vitals.health = player.health
  vitals.food = player.food ?? 20
  vitals.saturation = player.foodSaturation ?? 5
  const event = tickVitals(vitals, {
    moved: jumped ? 0 : Math.hypot(dx, dz),
    sprinting: state.sprinting,
    jumped: wasOnGround && !onGround && dy > 0,
    headUnderwater: view.cell(bx, Math.floor(y + 1.62), bz) === Cell.Water,
  })
  player.foodSaturation = vitals.saturation
  if (vitals.food !== player.food) player.updateFood(vitals.food)
  if (vitals.health !== player.health) player.updateHealth(vitals.health)
  if (event.damage) {
    life.hurtPlayer(player, event.damage.amount, { x, z, still: true, cause: event.damage.cause === 'drown' ? 'lost under the water' : 'starved' }, false)
  }
  const bubbles = Math.round(Math.max(0, vitals.air) / 15)
  if (bubbles !== state.shownAir) {
    state.shownAir = bubbles
    life.net.air(player, player.id, vitals.air)
  }

  if (life.tickCount % 5 === 0) {
    const chest = view.cell(bx, Math.floor(y + 1), bz)
    if (feet === Cell.Lava || chest === Cell.Lava) life.hurtPlayer(player, 4, { x, z, still: true, cause: 'burned by lava' })
    else if (feet === Cell.Harm || chest === Cell.Harm || view.cell(bx, Math.floor(y - 0.1), bz) === Cell.Harm) life.hurtPlayer(player, 1, { x, z, still: true, cause: 'pricked to death' })
    else if (y < -80) life.hurtPlayer(player, 4, { x, z, still: true, cause: 'lost to the void' }, false)
  }

  const { eating } = state
  if (eating) {
    const item = heldItem(player)
    if (player.heldItemSlot !== eating.slot || item?.name !== eating.name) {
      state.eating = undefined
    } else if (--eating.ticksLeft <= 0) {
      state.eating = undefined
      eat(vitals, FOODS[eating.name])
      useUpHeld(player)
      player.foodSaturation = vitals.saturation
      player.updateFood(vitals.food)
      player.writePacket('entity_status', { entityId: player.id, entityStatus: 9 })
      life.net.sound('entity.player.burp', x, y, z, 0.6)
    } else if (eating.ticksLeft % 6 === 0) {
      life.net.sound('entity.generic.eat', x, y, z, 0.6)
    }
  }
}
