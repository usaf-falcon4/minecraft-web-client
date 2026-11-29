// The living world: every creature on the server, moved, fed with decisions and kept in step with the players.
// This is the only part of the life system that talks to the server library. The rules themselves live in the pure files beside it.
import { Vec3 } from 'vec3'
import { Signals } from '../signals'
import { blockTags, creatureTags, defaultReactions, type ReactionWorld, type TagEvent } from '../tags/tags'
import { Cell, jump, newBody, rayBox, raycastBlocks, standingY, stepBody, type Body } from './body'
import { newMind, provoke, think, yawTowards, type Mind, type Target } from './brain'
import { CREATURES, creatureDef, creatureForEntity, isFoe, type CreatureDef, type ProjectileKind, type Team } from './catalog'
import { Net } from './net'
import { CAPS, groupSize, habitatOf, isNight, pickSpawn, type Habitat, type Place } from './spawning'
import { afterArmour, armourPoints, blastDamage, fallDamage } from './survival'
import { WorldView } from './view'

const DT = 0.05
/** Creatures further than this from every player stand still and cost nothing. */
const AWAKE_RANGE = 72
/** Wild creatures further than this from every player are let go. */
const DESPAWN_RANGE = 116
const MAX_WILD = 70
const ITEM_LIFETIME = 3 * 60 * 1000
const PROJECTILE_GRAVITY = 10

export interface Source {
  x: number
  z: number
  mob?: Mob
  player?: any
  /** What the death message says, for example "blown up by a Creeper". */
  cause?: string
  /** The hit does not throw its victim back. */
  still?: boolean
  /** How the hit landed, for the sound it makes. Blasts and the world itself leave this out. */
  how?: TagEvent
  /** The vehicle that did it, so its own blast does not count against it. */
  from?: Solid
}

/** Something big and solid that is not a creature or a block: a vehicle. Bullets, arrows and blasts ask these too. */
export interface Solid {
  team: Team
  /** How far along the ray it is hit, or undefined for a miss. */
  ray (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): number | undefined
  contains (x: number, y: number, z: number): boolean
  /** Takes a hit at a spot. `heavy` is a shell or a blast; anything else is small arms. */
  hit (x: number, y: number, z: number, damage: number, source: Source, heavy: boolean): void
}

export interface BulletShot {
  damage: number
  team: Team
  source: Source
  /** 1 is a rifle round. Glass breaks at 0.9 and up. */
  power?: number
  /** The solid thing that fired, so it cannot hit itself. */
  from?: Solid
}

export interface Mob {
  id: number
  entity: any
  def: CreatureDef
  team: Team
  body: Body
  mind: Mind
  hp: number
  yaw: number
  sent: { x: number, y: number, z: number }
  sentYaw: number
  pushX: number
  pushZ: number
  hurtCooldown: number
  fireTicks: number
  age: number
  watchers: any[]
  target?: Mob | { player: any }
  /** Stays when players walk away: garrisons, tamed animals, summoned creatures. */
  keep: boolean
  /** The player this unit walks with. */
  follow?: any
  /** The military site it belongs to. */
  site?: string
  dead: boolean
  fusing: boolean
  /** Tick when a shorn sheep has its wool back. */
  woolAt: number
}

interface Projectile {
  entity: any
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  ticksLeft: number
  damage: number
  /** How hard it lands: an arrow is 0.7, a bullet 1. */
  power: number
  team: Team
  owner: Mob
  sent: { x: number, y: number, z: number }
  yaw: number
}

export interface SpawnExtras {
  keep?: boolean
  team?: Team
  site?: string
  post?: Mind['post']
  rooted?: boolean
  yaw?: number
}

const isPlayerTarget = (target: Mob['target']): target is { player: any } => target !== undefined && 'player' in target

const uuid = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replaceAll('x', () => Math.floor(Math.random() * 16).toString(16))

/** Can creatures hunt this player? Builders in creative mode are left alone. */
export const canBeHurt = (player: any) => (player.gameMode === 0 || player.gameMode === 2) && player.health > 0

export class Life {
  readonly mobs: Mob[] = []
  readonly byEntityId = new Map<number, Mob>()
  readonly view: WorldView
  readonly net: Net
  readonly random = Math.random
  tickCount = 0
  monstersAllowed = true
  /** Night, or a thunderstorm dark enough for monsters. */
  dark = false
  /** A thunderstorm is overhead. */
  stormy = false
  /** Rain or snow is falling where the players are. */
  wet = false
  /** Storms shorten how far creatures see. */
  sightFactor = 1
  /** Called when a creature is killed (not when it is quietly let go). */
  onDeath: Array<(mob: Mob, source: Source | undefined) => void> = []
  /** Lets other systems make a player wince: `(player) => ticks of safety left`. */
  readonly playerCooldown = new WeakMap<object, number>()
  /** The biome name at a spot. Set by the plugin, because OpenCraft worlds know theirs exactly. */
  biomeAt: (x: number, y: number, z: number) => string
  /** Everything worth hearing or seeing: hits, blasts, shots. The sound and effects code listens here. */
  readonly signals = new Signals()
  /** What tagged things do when shot, struck, blasted or crushed. Add a reaction here to teach every such thing a new trick. */
  readonly reactions = defaultReactions()
  /** Vehicles and other big solid things. */
  readonly solids = new Set<Solid>()
  /** Players sitting inside something. They do not fall, drown or burn; `shield` decides what a hit on them does. */
  readonly riders = new WeakSet<object>()
  /** Takes a hit meant for a player. Returns true when the player is spared. */
  shield?: (player: any, amount: number, source: Source | undefined) => boolean
  /** Called for every blast, after creatures and players are hurt. */
  onBlast: Array<(x: number, y: number, z: number, radius: number, damage: number, source: Source) => void> = []
  /** What reactions may do to the world. Blasts wait a tick, so a chain of them cannot pile up inside one another. */
  readonly reactionWorld: ReactionWorld = {
    signal: signal => {
      this.signals.emit(signal)
    },
    breakBlock: (x, y, z) => {
      void this.serv.setBlock(this.serv.overworld, new Vec3(x, y, z), 0)
    },
    explode: (x, y, z, radius, damage) => {
      this.later.push(() => this.explode(x, y, z, radius, damage, true, { x, z, cause: 'blown up' }))
    },
  }

  private later: Array<() => void> = []
  private readonly projectiles: Projectile[] = []
  private readonly known = new Set<string>()
  private readonly itemEntityId: number | undefined

  constructor (readonly serv: any) {
    const { mcData } = serv
    this.view = new WorldView(serv.overworld, mcData)
    this.net = new Net(serv, this.signals)
    for (const def of CREATURES) {
      if (mcData.entitiesByName[def.entity]) this.known.add(def.key)
    }
    this.itemEntityId = mcData.entitiesByName.item?.id
    this.biomeAt = (x, y, z) => mcData.biomes?.[this.view.biomeId(Math.floor(x), Math.floor(y), Math.floor(z)) ?? -1]?.name ?? 'plains'
  }

  knows = (key: string) => this.known.has(key)

  get players (): any[] {
    return this.serv.players.filter((player: any) => player.world === this.serv.overworld && player.position)
  }

  // ---- Creatures ----

  /** Puts a creature in the world, standing at x, y, z. */
  spawn (key: string, x: number, y: number, z: number, extras: SpawnExtras = {}): Mob | undefined {
    const def = creatureDef(key)
    const type = def && this.serv.mcData.entitiesByName[def.entity]
    if (!def || !type) return undefined
    let entity: any
    try {
      entity = this.serv.initEntity('mob', type.id, this.serv.overworld, new Vec3(x, y, z))
    } catch {
      return undefined
    }
    entity.uuid = uuid()
    entity.name = type.name
    entity.velocity = new Vec3(0, 0, 0)
    entity.pitch = 0
    entity.headPitch = 0
    entity.yaw = extras.yaw ?? this.random() * 360
    entity.metadata = []
    if (def.hand) {
      const item = this.serv.mcData.itemsByName[def.hand]
      if (item) entity.equipment[0] = new this.serv.PrismarineItem(item.id, 1)
    }
    const mob = this.adopt(entity, def, extras)
    entity.updateAndSpawn()
    mob.watchers = this.watchersOf(mob)
    return mob
  }

  /** Gives stats, a body and a mind to an entity that already exists (from an egg or /summon). */
  adopt (entity: any, def: CreatureDef, extras: SpawnExtras = {}): Mob {
    // Without a size the server's own slow physics skips it; ours takes over.
    entity.size = undefined
    // The server library also gives spawned creatures its own mind. Only ours may run them.
    entity.ai = undefined
    // /summon hands over the player's own position object, and creatures move theirs in place.
    entity.position = entity.position.clone()
    entity.health = def.hp
    const { x, y, z } = entity.position
    const mind = newMind()
    mind.post = extras.post
    mind.rooted = extras.rooted
    const mob: Mob = {
      id: entity.id,
      entity,
      def,
      team: extras.team ?? def.team,
      body: newBody(x, y, z, def.width, def.height),
      mind,
      hp: def.hp,
      yaw: entity.yaw ?? 0,
      sent: { x, y, z },
      sentYaw: entity.yaw ?? 0,
      pushX: 0,
      pushZ: 0,
      hurtCooldown: 0,
      fireTicks: 0,
      age: 0,
      watchers: [],
      keep: extras.keep ?? false,
      site: extras.site,
      dead: false,
      fusing: false,
      woolAt: 0,
    }
    entity.openCraftMob = mob
    // The server library's own weapons, arrows and blasts land here.
    entity.takeDamage = ({ damage = 1, source }: { damage?: number, source?: any } = {}) => {
      this.hurt(mob, damage, this.sourceOf(source))
    }
    this.mobs.push(mob)
    this.byEntityId.set(mob.id, mob)
    return mob
  }

  /** Who the server library says did the damage, in our terms. */
  private sourceOf (attacker: any): Source | undefined {
    const position = attacker?.position
    if (!position) return undefined
    const player = attacker.type === 'player' ? attacker : undefined
    return { x: position.x, z: position.z, player, mob: attacker.openCraftMob }
  }

  /** Eggs and /summon make bare entities. This turns the ones we know into real creatures. */
  adoptStranger (entity: any) {
    // Our creatures only live in the overworld. Elsewhere the server library goes on running them.
    if (entity.openCraftMob || entity.type !== 'mob' || entity.world !== this.serv.overworld) return
    const def = creatureForEntity(entity.name)
    if (!def) return
    const mob = this.adopt(entity, def, { keep: true })
    mob.watchers = this.watchersOf(mob)
  }

  private forget (mob: Mob) {
    mob.dead = true
    this.byEntityId.delete(mob.id)
    const index = this.mobs.indexOf(mob)
    if (index !== -1) {
      this.mobs[index] = this.mobs.at(-1)!
      this.mobs.pop()
    }
  }

  /** Quietly takes a creature out of the world. */
  remove (mob: Mob) {
    if (mob.dead) return
    this.forget(mob)
    this.serv.destroyEntity(mob.entity)
  }

  private watchersOf (mob: Mob) {
    return this.players.filter(player => player.nearbyEntities.includes(mob.entity))
  }

  /** Damages a creature. Returns false when the hit did not count. */
  hurt (mob: Mob, amount: number, source: Source | undefined) {
    if (mob.dead || mob.hurtCooldown > 0 || amount <= 0) return false
    const { body, def } = mob
    mob.hurtCooldown = 10
    mob.hp -= amount
    mob.entity.health = mob.hp
    this.net.hurt(mob.watchers, mob.id)
    this.net.sound(`entity.${def.entity}.hurt`, body.x, body.y, body.z)
    if (source?.how) {
      this.reactions.touch({ kind: 'creature', tags: creatureTags(def.entity) }, source.how, { x: body.x, y: body.y + body.height * 0.6, z: body.z, power: 1 }, this.reactionWorld)
    }
    if (source) {
      const dx = body.x - source.x
      const dz = body.z - source.z
      const length = Math.hypot(dx, dz) || 1
      const heavy = def.hp >= 60 ? 0.3 : 1
      mob.pushX = dx / length * 7 * heavy
      mob.pushZ = dz / length * 7 * heavy
      if (body.onGround) {
        body.vy = 5 * heavy
        body.onGround = false
      }
      provoke(def, mob.mind, body, source.x, source.z, source.mob?.id ?? source.player?.id)
      // Anything that can fight turns on whoever hit it, unless they are on its side.
      if (def.attack) {
        if (source.mob && source.mob.team !== mob.team) mob.target = source.mob
        else if (source.player && mob.team !== 'ally' && canBeHurt(source.player)) mob.target = { player: source.player }
      }
    }
    if (mob.hp <= 0) this.kill(mob, source)
    return true
  }

  private kill (mob: Mob, source: Source | undefined) {
    const { body, def } = mob
    this.net.status(mob.watchers, mob.id, 3)
    this.net.sound(`entity.${def.entity}.death`, body.x, body.y, body.z)
    this.forget(mob)
    for (const { item, min, max, chance } of def.drops) {
      if (chance !== undefined && this.random() > chance) continue
      const count = min + Math.floor(this.random() * (max - min + 1))
      if (count > 0) this.dropItem(item, count, body.x, body.y + 0.4, body.z)
    }
    const killer = source?.player ?? source?.mob?.follow
    if (killer && def.xp > 0) killer.setXp?.(killer.xp + def.xp)
    for (const listener of this.onDeath) listener(mob, source)
    mob.entity.setTimeout(() => this.serv.destroyEntity(mob.entity), 500)
  }

  dropItem (itemName: string, count: number, x: number, y: number, z: number) {
    const item = this.serv.mcData.itemsByName[itemName]
    if (!item || this.itemEntityId === undefined) return
    try {
      this.serv.spawnObject(this.itemEntityId, this.serv.overworld, new Vec3(x, y, z), {
        velocity: new Vec3((this.random() - 0.5) * 3, 4, (this.random() - 0.5) * 3),
        itemId: item.id,
        itemCount: count,
        pickupTime: 600,
        deathTime: ITEM_LIFETIME,
      })
    } catch {
      // The world is full of entities; the drop is lost.
    }
  }

  // ---- Players ----

  /** Damages a player the way a creature or the world would. Returns false when the hit did not count. */
  hurtPlayer (player: any, amount: number, source: Source | undefined, armour = true) {
    if (!canBeHurt(player) || (this.playerCooldown.get(player) ?? 0) > 0 || amount <= 0) return false
    if (this.shield?.(player, amount, source)) return false
    this.playerCooldown.set(player, 10)
    if (source?.how) {
      const { x, y, z } = player.position
      this.reactions.touch({ kind: 'player' }, source.how, { x, y: y + 1, z, power: 1 }, this.reactionWorld)
    }
    let dealt = amount
    if (armour) {
      const { slots } = player.inventory
      dealt = afterArmour(amount, armourPoints([slots[5]?.name, slots[6]?.name, slots[7]?.name, slots[8]?.name]))
    }
    let velocity = new Vec3(0, 0, 0)
    if (source && !source.still) {
      const dx = player.position.x - source.x
      const dz = player.position.z - source.z
      const length = Math.hypot(dx, dz) || 1
      velocity = new Vec3(dx / length * 8, 6, dz / length * 8)
    }
    // Never below zero: the hearts bar and the death screen both expect an empty bar, not a negative one.
    player.takeDamage({ damage: Math.min(dealt, player.health), velocity, sound: 'entity.player.hurt' })
    if (player.health <= 0) {
      const cause = source?.cause ?? (source?.mob ? `slain by ${source.mob.def.label ?? source.mob.def.key.replaceAll('_', ' ')}` : 'killed')
      this.serv.broadcast(`${player.username} was ${cause}`)
    }
    return true
  }

  // ---- Fighting ----

  private shoot (mob: Mob, target: Target) {
    const { attack } = mob.def
    if (attack?.kind !== 'ranged') return
    const { body } = mob
    const fromY = body.y + body.height * 0.8
    const dx = target.x - body.x
    const dy = target.y + target.height * 0.6 - fromY
    const dz = target.z - body.z
    const distance = Math.hypot(dx, dy, dz) || 1
    const time = distance / attack.speed
    // A little spread, so a moving player can dodge and a still one is usually hit.
    const spread = () => (this.random() - 0.5) * 0.06 * attack.speed
    this.launch(attack.projectile, body.x + dx / distance * 0.6, fromY, body.z + dz / distance * 0.6, {
      vx: dx / time + spread(),
      vy: dy / time + PROJECTILE_GRAVITY * time / 2 + spread(),
      vz: dz / time + spread(),
      damage: attack.damage,
      power: attack.projectile === 'arrow' ? 0.7 : 1,
      owner: mob,
    })
    this.net.swing(mob.watchers, mob.id)
    this.net.sound(attack.projectile === 'arrow' ? 'entity.arrow.shoot' : attack.projectile === 'snowball' ? 'entity.snowball.throw' : 'entity.blaze.shoot', body.x, body.y, body.z, 0.7)
  }

  private launch (kind: ProjectileKind, x: number, y: number, z: number, shot: { vx: number, vy: number, vz: number, damage: number, power: number, owner: Mob }) {
    const type = this.serv.mcData.entitiesByName[kind] ?? this.serv.mcData.entitiesByName.arrow
    if (!type) return
    let entity: any
    try {
      entity = this.serv.initEntity('object', type.id, this.serv.overworld, new Vec3(x, y, z))
    } catch {
      return
    }
    const yaw = yawTowards(shot.vx, shot.vz)
    entity.uuid = uuid()
    entity.name = type.name
    entity.data = shot.owner.id + 1
    entity.velocity = new Vec3(shot.vx, shot.vy, shot.vz)
    entity.pitch = 0
    entity.headPitch = 0
    entity.yaw = yaw
    entity.metadata = []
    entity.updateAndSpawn()
    this.projectiles.push({ entity, x, y, z, vx: shot.vx, vy: shot.vy, vz: shot.vz, ticksLeft: 60, damage: shot.damage, power: shot.power, team: shot.owner.team, owner: shot.owner, sent: { x, y, z }, yaw })
  }

  private tickProjectiles (players: any[]) {
    const { projectiles, view } = this
    for (let index = projectiles.length - 1; index >= 0; index--) {
      const shot = projectiles[index]
      shot.vy -= PROJECTILE_GRAVITY * DT
      shot.x += shot.vx * DT
      shot.y += shot.vy * DT
      shot.z += shot.vz * DT
      let done = --shot.ticksLeft <= 0
      if (!done && view.cell(Math.floor(shot.x), Math.floor(shot.y), Math.floor(shot.z)) === Cell.Solid) {
        done = true
        this.touchBlock(Math.floor(shot.x), Math.floor(shot.y), Math.floor(shot.z), 'shot', shot.x - shot.vx * DT, shot.y - shot.vy * DT, shot.z - shot.vz * DT, shot.power)
      }
      const source: Source = { x: shot.x - shot.vx, z: shot.z - shot.vz, mob: shot.owner, how: 'shot', cause: `shot by ${shot.owner.def.label ?? shot.owner.def.key.replaceAll('_', ' ')}` }
      if (!done) {
        for (const solid of this.solids) {
          if (!isFoe(shot.team, solid.team) || !solid.contains(shot.x, shot.y, shot.z)) continue
          solid.hit(shot.x, shot.y, shot.z, shot.damage, source, false)
          done = true
          break
        }
      }
      if (!done && isFoe(shot.team, 'player')) {
        for (const player of players) {
          const { x, y, z } = player.position
          if (Math.abs(shot.x - x) < 0.6 && Math.abs(shot.z - z) < 0.6 && shot.y > y - 0.2 && shot.y < y + 2) {
            this.hurtPlayer(player, shot.damage, source)
            done = true
            break
          }
        }
      }
      if (!done) {
        for (const mob of this.mobs) {
          if (mob === shot.owner || !isFoe(shot.team, mob.team)) continue
          const { body } = mob
          const reach = body.width / 2 + 0.3
          if (Math.abs(shot.x - body.x) < reach && Math.abs(shot.z - body.z) < reach && shot.y > body.y - 0.2 && shot.y < body.y + body.height + 0.2) {
            this.hurt(mob, shot.damage, source)
            done = true
            break
          }
        }
      }
      if (done) {
        projectiles[index] = projectiles.at(-1)!
        projectiles.pop()
        this.serv.destroyEntity(shot.entity)
        continue
      }
      shot.entity.position.set(shot.x, shot.y, shot.z)
      this.net.move(players, shot.entity.id, shot.sent, shot.x, shot.y, shot.z, shot.yaw, false)
    }
  }

  /** The block at a spot reacts to being shot, struck, blasted or crushed, according to its tags. */
  touchBlock (bx: number, by: number, bz: number, event: TagEvent, x: number, y: number, z: number, power: number) {
    const state = this.view.stateAt(bx, by, bz)
    const name: string | undefined = state === undefined ? undefined : this.serv.mcData.blocksByStateId[state]?.name
    if (!name || name === 'air') return
    this.reactions.touch({ kind: 'block', name, x: bx, y: by, z: bz }, event, { x, y, z, power }, this.reactionWorld)
  }

  /**
   * A bullet: flies straight and lands at once. Hits the first block, creature, player or vehicle in its way
   * and returns where it stopped, so the shooter can draw the tracer.
   */
  bullet (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, range: number, shot: BulletShot) {
    const { view } = this
    const power = shot.power ?? 1
    const source: Source = { ...shot.source, how: 'shot' }
    const wall = raycastBlocks(view, ox, oy, oz, dx, dy, dz, range)
    let nearest = wall?.t ?? range
    let land: (() => void) | undefined
    if (wall) {
      land = () => {
        const back = Math.max(0, wall.t - 0.05)
        this.touchBlock(wall.x, wall.y, wall.z, 'shot', ox + dx * back, oy + dy * back, oz + dz * back, power)
      }
    }
    for (const mob of this.mobs) {
      if (mob === shot.source.mob || mob.team === shot.team) continue
      const { body } = mob
      const half = body.width / 2 + 0.1
      const t = rayBox(ox, oy, oz, dx, dy, dz, body.x - half, body.y, body.z - half, body.x + half, body.y + body.height, body.z + half)
      if (t === undefined || t >= nearest) continue
      nearest = t
      land = () => {
        this.hurt(mob, shot.damage, source)
      }
    }
    if (isFoe(shot.team, 'player')) {
      for (const player of this.players) {
        if (player === shot.source.player || !canBeHurt(player) || this.riders.has(player)) continue
        const { x, y, z } = player.position
        const t = rayBox(ox, oy, oz, dx, dy, dz, x - 0.4, y, z - 0.4, x + 0.4, y + 1.8, z + 0.4)
        if (t === undefined || t >= nearest) continue
        nearest = t
        land = () => {
          this.hurtPlayer(player, shot.damage, source)
        }
      }
    }
    for (const solid of this.solids) {
      if (solid === shot.from) continue
      const t = solid.ray(ox, oy, oz, dx, dy, dz, nearest)
      if (t === undefined || t >= nearest) continue
      nearest = t
      land = () => {
        solid.hit(ox + dx * t, oy + dy * t, oz + dz * t, shot.damage, source, false)
      }
    }
    land?.()
    return { x: ox + dx * nearest, y: oy + dy * nearest, z: oz + dz * nearest, distance: nearest, hit: land !== undefined }
  }

  /** A blast: hurts everything close, throws it back and, when `breaks` is set, digs a crater. */
  explode (x: number, y: number, z: number, radius: number, damage: number, breaks: boolean, source: Source) {
    const big = radius >= 4
    this.signals.emit({ sound: big ? 'explosion.big' : 'explosion', fx: big ? 'blast.big' : 'blast', x, y: y + 0.5, z, power: Math.max(0.6, Math.min(2, radius / 3)) })
    this.net.particles('explosion', x, y + 0.5, z, 8, radius / 2)
    this.net.sound('entity.generic.explode', x, y, z, 2)
    const reach = radius * 2
    for (const player of this.players) {
      const distance = player.position.distanceTo(new Vec3(x, y, z))
      if (distance < reach) this.hurtPlayer(player, blastDamage(damage, radius, distance), source)
    }
    // Backwards, because a creature that dies leaves the list.
    for (let index = this.mobs.length - 1; index >= 0; index--) {
      const mob = this.mobs[index]
      if (!mob || mob === source.mob) continue
      const distance = Math.hypot(mob.body.x - x, mob.body.y - y, mob.body.z - z)
      if (distance < reach) this.hurt(mob, blastDamage(damage, radius, distance), source)
    }
    for (const listener of this.onBlast) listener(x, y, z, radius, damage, source)
    if (!breaks) return
    const { blocksByStateId } = this.serv.mcData
    const edge = radius - 0.5
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (dx * dx + dy * dy * 1.6 + dz * dz > edge * edge + this.random() * 2) continue
          const bx = Math.floor(x) + dx
          const by = Math.floor(y) + dy
          const bz = Math.floor(z) + dz
          const state = this.view.stateAt(bx, by, bz)
          if (!state) continue
          const block = blocksByStateId[state]
          if (!block || block.hardness === null || block.hardness < 0 || block.resistance > 100 || block.name === 'water' || block.name === 'lava') continue
          if (this.reactions.reactsTo(blockTags(block.name), 'blast')) {
            this.reactions.touch({ kind: 'block', name: block.name, x: bx, y: by, z: bz }, 'blast', { x: bx + 0.5, y: by + 0.5, z: bz + 0.5, power: 1 }, this.reactionWorld)
            continue
          }
          void this.serv.setBlock(this.serv.overworld, new Vec3(bx, by, bz), 0)
        }
      }
    }
  }

  // ---- The tick ----

  tick () {
    this.tickCount++
    this.view.reset()
    const { players } = this
    if (players.length === 0) return
    if (this.later.length > 0) {
      const waiting = this.later
      this.later = []
      for (const act of waiting) act()
    }
    for (const player of players) {
      const cooldown = this.playerCooldown.get(player) ?? 0
      if (cooldown > 0) this.playerCooldown.set(player, cooldown - 1)
    }
    this.dark = this.stormy || isNight(this.serv.time ?? 0)
    for (let index = this.mobs.length - 1; index >= 0; index--) {
      const mob = this.mobs[index]
      if (mob) this.tickMob(mob, players)
    }
    if (this.projectiles.length > 0) this.tickProjectiles(players)
    if (this.tickCount % 20 === 7) {
      for (const player of players) this.populate(player)
    }
  }

  private pickTarget (mob: Mob, players: any[]) {
    const { body, def, mind } = mob
    if (!def.attack) {
      mob.target = undefined
      return
    }
    // Keep fighting whoever it is already fighting, while they are close and alive.
    const current = mob.target
    if (current) {
      const alive = isPlayerTarget(current) ? canBeHurt(current.player) : !current.dead
      const spot = isPlayerTarget(current) ? current.player.position : current.body
      if (!alive || Math.hypot(spot.x - body.x, spot.z - body.z) > Math.max(24, def.sight * 1.5)) mob.target = undefined
    }
    if (mind.provokedBy !== undefined && !mob.target) {
      const angryAt = this.byEntityId.get(mind.provokedBy)
      const player = players.find(candidate => candidate.id === mind.provokedBy)
      if (angryAt && !angryAt.dead) mob.target = angryAt
      else if (player && canBeHurt(player) && mob.team !== 'ally') mob.target = { player }
      else mind.provokedBy = undefined
    }
    if (def.temper !== 'hostile' && def.temper !== 'guard') return
    const sight = def.sight * this.sightFactor
    let best = mob.target ? Number.NEGATIVE_INFINITY : sight * sight
    if (isFoe(mob.team, 'player')) {
      for (const player of players) {
        if (!canBeHurt(player)) continue
        const d2 = (player.position.x - body.x) ** 2 + (player.position.y - body.y) ** 2 + (player.position.z - body.z) ** 2
        if (d2 < best) {
          best = d2
          mob.target = { player }
        }
      }
    }
    if (mob.team === 'wild') return
    for (const other of this.mobs) {
      if (other.team === mob.team || !isFoe(mob.team, other.team)) continue
      const d2 = (other.body.x - body.x) ** 2 + (other.body.y - body.y) ** 2 + (other.body.z - body.z) ** 2
      if (d2 < best) {
        best = d2
        mob.target = other
      }
    }
  }

  private tickMob (mob: Mob, players: any[]) {
    const { body, def, mind } = mob
    let nearest = Number.POSITIVE_INFINITY
    for (const player of players) {
      const d2 = (player.position.x - body.x) ** 2 + (player.position.z - body.z) ** 2
      if (d2 < nearest) nearest = d2
    }
    mob.age++
    // A spawner block marks its creatures just after they appear. They come and go like wild ones, so they do not pile up.
    // One that joined the Guard, such as a tamed wolf, stays.
    if (!mob.keep || (mob.entity.spawnerKey && mob.team !== 'ally')) {
      if (nearest > DESPAWN_RANGE * DESPAWN_RANGE || (mob.team === 'monster' && nearest > 48 * 48 && mob.age > 20 * 90 && this.random() < 0.002)) {
        this.remove(mob)
        return
      }
    }
    if (nearest > AWAKE_RANGE * AWAKE_RANGE || !this.view.loaded(body.x, body.z)) return
    if (mob.hurtCooldown > 0) mob.hurtCooldown--
    const beat = (this.tickCount + mob.id) % 10 === 0
    if (beat) {
      mob.watchers = this.watchersOf(mob)
      this.pickTarget(mob, players)
      if (mob.follow) this.keepUp(mob)
      this.feelTheWorld(mob)
      if (mob.dead) return
    }

    let target: Target | undefined
    const aim = mob.target
    if (aim) {
      if (isPlayerTarget(aim)) {
        const { position } = aim.player
        target = { id: aim.player.id, x: position.x, y: position.y, z: position.z, height: 1.8 }
      } else if (aim.dead) {
        mob.target = undefined
      } else {
        target = { id: aim.id, x: aim.body.x, y: aim.body.y, z: aim.body.z, height: aim.body.height }
      }
    }

    const plan = think(def, mind, body, target, this.view, DT, this.random)
    const still = plan.vx === 0 && plan.vz === 0 && plan.vy === 0 && mob.pushX === 0 && mob.pushZ === 0 && body.onGround && !body.inWater && def.medium === 'land'
    if (!still || beat) {
      body.vx = plan.vx + mob.pushX
      body.vz = plan.vz + mob.pushZ
      mob.pushX = Math.abs(mob.pushX) < 0.3 ? 0 : mob.pushX * 0.8
      mob.pushZ = Math.abs(mob.pushZ) < 0.3 ? 0 : mob.pushZ * 0.8
      if (def.medium === 'air' || (def.medium === 'water' && body.inWater)) body.vy = plan.vy
      if (plan.jump) jump(body)
      const fell = stepBody(body, this.view, DT, def.medium)
      if (fell > 3 && def.medium === 'land' && def.entity !== 'chicken' && def.entity !== 'iron_golem') this.hurt(mob, fallDamage(fell), undefined)
      if (mob.dead) return
    }
    if (plan.yaw !== undefined) mob.yaw = plan.yaw

    if (mind.mode === 'fuse' !== mob.fusing) {
      mob.fusing = mind.mode === 'fuse'
      const state = this.net.metadata(16, 'int', mob.fusing ? 1 : -1)
      if (state && def.entity === 'creeper') {
        for (const watcher of mob.watchers) watcher.writePacket('entity_metadata', { entityId: mob.id, metadata: [state] })
      }
      if (mob.fusing) this.net.sound('entity.creeper.primed', body.x, body.y, body.z)
    }
    if (target && plan.strike && def.attack?.kind === 'melee') {
      const source: Source = { x: body.x, z: body.z, mob, how: 'struck' }
      this.net.swing(mob.watchers, mob.id)
      if (aim && isPlayerTarget(aim)) this.hurtPlayer(aim.player, def.attack.damage, source)
      else if (aim) this.hurt(aim, def.attack.damage, source)
    }
    if (target && plan.shoot) this.shoot(mob, target)
    if (plan.explode && def.attack?.kind === 'explode') {
      this.remove(mob)
      this.explode(body.x, body.y + 0.5, body.z, def.attack.radius, def.attack.damage, true, { x: body.x, z: body.z, mob, cause: 'blown up by a Creeper' })
      return
    }

    const moved = Math.abs(body.x - mob.sent.x) + Math.abs(body.y - mob.sent.y) + Math.abs(body.z - mob.sent.z) > 0.01
    const turned = Math.abs(mob.yaw - mob.sentYaw) > 3
    if ((moved || turned) && (nearest < 40 * 40 || this.tickCount % 3 === 0)) {
      const { entity } = mob
      entity.position.set(body.x, body.y, body.z)
      entity.yaw = mob.yaw
      entity.onGround = body.onGround
      if (entity.position.distanceTo(entity.lastPositionPlayersUpdated) > 2) {
        entity.updateAndSpawn()
        mob.watchers = this.watchersOf(mob)
      }
      this.net.move(mob.watchers, mob.id, mob.sent, body.x, body.y, body.z, mob.yaw, body.onGround)
      mob.sentYaw = mob.yaw
    }
  }

  /** Twice a second: fire, lava, cactus, sunlight and fish out of water. */
  private feelTheWorld (mob: Mob) {
    const { body, def } = mob
    const second = (this.tickCount + mob.id) % 20 === 0
    if (body.inLava) {
      this.hurt(mob, 4, undefined)
      this.ignite(mob, 160)
    } else if (body.touchingHarm) {
      this.hurt(mob, 1, undefined)
    }
    if (def.medium === 'water' && !body.inWater && second) this.hurt(mob, 1, undefined)
    if (mob.fireTicks > 0) {
      mob.fireTicks -= 10
      const doused = body.inWater || (this.wet && this.view.skyLight(Math.floor(body.x), Math.floor(body.y + body.height), Math.floor(body.z)) === 15)
      if (doused || mob.fireTicks <= 0) {
        mob.fireTicks = 0
        this.net.burning(mob.watchers, mob.id, false)
      } else if (second) {
        this.hurt(mob, 1, undefined)
      }
    } else if (second && def.burnsInSun && !this.dark && !this.wet && !body.inWater
      && this.view.skyLight(Math.floor(body.x), Math.floor(body.y + body.height), Math.floor(body.z)) === 15) {
      this.ignite(mob, 160)
    }
  }

  ignite (mob: Mob, ticks: number) {
    if (mob.dead) return
    if (mob.fireTicks <= 0) this.net.burning(mob.watchers, mob.id, true)
    mob.fireTicks = Math.max(mob.fireTicks, ticks)
  }

  /** A unit that walks with a player: stay close, catch up, and jump to them if left far behind. */
  private keepUp (mob: Mob) {
    const leader = mob.follow
    if (!leader.position || !this.serv.players.includes(leader)) {
      mob.follow = undefined
      return
    }
    const { body, mind } = mob
    const { x, y, z } = leader.position
    mind.post = { x, z, leash: 30 }
    const distance = Math.hypot(x - body.x, z - body.z)
    if (distance > 36) {
      const landing = standingY(this.view, x + 1.5, y + 2, z + 1.5, 6) ?? y
      body.x = x + 1.5
      body.y = landing
      body.z = z + 1.5
      body.vy = 0
      body.fallFrom = landing
    } else if (distance > 6 && !mob.target) {
      mind.mode = 'wander'
      mind.hurry = true
      mind.goalX = x
      mind.goalY = y
      mind.goalZ = z
      mind.timer = 2
    } else {
      mind.hurry = false
    }
  }

  // ---- Filling the world ----

  /** Where a creature could stand or swim in this column: the first thing under the open sky that is not a tree. */
  private surfaceSpot (x: number, z: number, fromY: number): { y: number, place: Place } | undefined {
    const { view } = this
    const { blocksByStateId } = this.serv.mcData
    for (let y = fromY; y > fromY - 160; y--) {
      const here = view.cell(x, y, z)
      if (here === Cell.Open) continue
      if (here === Cell.Water) {
        // Find how deep it is and pick a spot inside.
        let floor = y
        while (floor > y - 24 && view.cell(x, floor - 1, z) === Cell.Water) floor--
        return y - floor >= 2 ? { y: floor + Math.floor(this.random() * (y - floor)), place: 'water' } : undefined
      }
      if (here !== Cell.Solid) return undefined
      const name: string = blocksByStateId[view.stateAt(x, y, z) ?? 0]?.name ?? ''
      if (name.endsWith('_leaves') || name.endsWith('_log') || name.includes('mushroom_block')) continue
      return view.cell(x, y + 1, z) === Cell.Open && view.cell(x, y + 2, z) === Cell.Open ? { y: y + 1, place: 'surface' } : undefined
    }
    return undefined
  }

  private caveSpot (x: number, z: number, surface: number): { y: number, place: Place } | undefined {
    if (surface < 24) return undefined
    const { view } = this
    let y = 6 + Math.floor(this.random() * (surface - 16))
    for (let step = 0; step < 14 && y > 2; step++, y--) {
      if (view.cell(x, y, z) === Cell.Open && view.cell(x, y + 1, z) === Cell.Open && view.cell(x, y - 1, z) === Cell.Solid) {
        return view.skyLight(x, y, z) <= 7 ? { y, place: 'cave' } : undefined
      }
    }
    return undefined
  }

  private populate (player: any) {
    let animals = 0
    let monsters = 0
    let fish = 0
    let wild = 0
    const { x: px, y: py, z: pz } = player.position
    for (const mob of this.mobs) {
      if (mob.keep) continue
      wild++
      if (Math.abs(mob.body.x - px) > 96 || Math.abs(mob.body.z - pz) > 96) continue
      if (mob.team === 'wild') {
        if (mob.def.medium === 'water') fish++
        else animals++
      } else {
        monsters++
      }
    }
    if (wild >= MAX_WILD) return
    for (let attempt = 0; attempt < 3; attempt++) {
      const wantMonster = attempt === 0 ? this.monstersAllowed && monsters < CAPS.monsters : false
      if (!wantMonster && attempt === 0) continue
      const underground = wantMonster && this.random() < (this.dark ? 0.3 : 0.8)
      const angle = this.random() * Math.PI * 2
      const far = underground ? 10 + this.random() * 30 : 26 + this.random() * 34
      const x = Math.floor(px + Math.cos(angle) * far)
      const z = Math.floor(pz + Math.sin(angle) * far)
      if (!this.view.loaded(x, z)) continue
      const top = this.surfaceSpot(x, z, Math.min(250, Math.floor(py) + 70))
      if (!top) continue
      const spot = underground ? this.caveSpot(x, z, top.y) : top
      if (!spot) continue
      if (!wantMonster) {
        if (spot.place === 'water' ? fish >= CAPS.fish : animals >= CAPS.animals) continue
        // Animals trickle in; the world should not fill up the moment you arrive.
        if (this.random() > 0.5) continue
      }
      const habitat: Habitat = habitatOf(this.biomeAt(x, spot.y, z))
      const chosen = pickSpawn({ habitat, place: spot.place, dark: this.dark, monsters: this.monstersAllowed }, wantMonster, this.knows, this.random)
      if (!chosen) continue
      const size = groupSize(chosen, this.random)
      for (let member = 0; member < size; member++) {
        const mx = x + (member === 0 ? 0 : Math.floor((this.random() - 0.5) * 7))
        const mz = z + (member === 0 ? 0 : Math.floor((this.random() - 0.5) * 7))
        let my: number | undefined = spot.y
        if (spot.place === 'water') {
          if (this.view.cell(mx, my, mz) !== Cell.Water) continue
        } else {
          my = standingY(this.view, mx, spot.y + 2, mz, 5)
          if (my === undefined || this.view.cell(mx, my + 1, mz) !== Cell.Open) continue
        }
        this.spawn(chosen.creature, mx + 0.5, my, mz + 0.5)
      }
      if (wantMonster) monsters += size
      else if (spot.place === 'water') fish += size
      else animals += size
    }
  }
}

