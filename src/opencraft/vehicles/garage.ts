// The garage: every vehicle in a running world. Drives them, fires their guns, takes their damage,
// and parks them at army sites. The driving rules are in drive.ts; this file connects them to the world.
import { Vec3 } from 'vec3'
import { Cell, clearLine, rayBox, raycastBlocks, standingY } from '../life/body'
import { isFoe, type Team } from '../life/catalog'
import { canBeHurt, type Life, type Solid, type Source } from '../life/engine'
import type { Military } from '../life/military'
import { blastDamage } from '../life/survival'
import type { SoundName } from '../signals'
import { blockTags } from '../tags/tags'
import { siteChance, type Site } from '../worldgen/sites'
import { kitStack } from '../kit/deploy'
import { VEHICLES, vehicleDef, type VehicleDef } from './catalog'
import { angleBetween, headingTowards, idleControls, newVehicle, restingHeight, stepVehicle, type Controls, type Terrain, type Vehicle } from './drive'

const DT = 0.05
const SHELL_GRAVITY = 10
const WRECK_TICKS = 20 * 45
/** Vehicles further than this from every player stand still and cost nothing. */
const AWAKE_RANGE = 90
const AI_SIGHT = 38
const RIFLE = { item: 'crossbow', damage: 5, range: 70, cooldownMs: 320 }

/** What is drawn each frame: where the vehicle was at the last tick, to glide from there to where it is now. */
export interface Pose {
  x: number
  y: number
  z: number
  heading: number
  turretYaw: number
  gunPitch: number
  pitch: number
  roll: number
}

export interface Unit {
  id: number
  def: VehicleDef
  state: Vehicle
  team: Team
  hp: number
  driver?: any
  /** The army site it is parked at. */
  site?: string
  /** Ticks left as a burning wreck. 0 while it works. */
  wreck: number
  solid: Solid
  before: Pose
  /** The enemy gunner's next look around, in ticks. */
  think: number
}

interface Shell {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  damage: number
  radius: number
  team: Team
  from: Unit
  ticksLeft: number
}

const poseOf = ({ gunPitch, heading, lift, pitch, roll, turretYaw, x, z }: Vehicle): Pose => ({ x, y: lift, z, heading, turretYaw, gunPitch, pitch, roll })
const siteKey = (site: Site) => `${site.x},${site.z}`

export class Garage {
  readonly units: Unit[] = []
  /** When the last tick ran, for drawing between ticks. */
  tickAt = 0
  private nextId = 1
  private readonly shells: Shell[] = []
  private readonly terrain: Terrain
  private readonly softStates: Uint8Array
  /** Sites whose vehicle is gone: destroyed, or driven away. */
  private readonly spent = new Set<string>()
  private readonly looks = new WeakMap<object, { yaw: number, pitch: number, lastShot: number }>()
  /** The vehicle a shell has just hit square on. It takes the whole shell, so the blast skips it. */
  private struck: Unit | undefined

  constructor (private readonly life: Life, military?: Military) {
    const { blocksArray } = life.serv.mcData
    let highest = 0
    for (const block of blocksArray) highest = Math.max(highest, block.maxStateId ?? block.id)
    this.softStates = new Uint8Array(highest + 1)
    for (const block of blocksArray) {
      if (!blockTags(block.name).includes('foliage')) continue
      for (let state = block.minStateId ?? block.id; state <= (block.maxStateId ?? block.id); state++) this.softStates[state] = 1
    }
    const { view } = life
    this.terrain = {
      cell: (x, y, z) => view.cell(x, y, z),
      soft: (x, y, z) => this.softStates[view.stateAt(x, y, z) ?? 0] === 1,
    }
    life.shield = (player, amount, source) => {
      const unit = this.driven(player)
      if (!unit) return false
      // Blasts reach the hull on their own; this is for claws, arrows and bullets aimed at the driver.
      if (source?.how) unit.solid.hit(unit.state.x, unit.state.y + unit.def.height * 0.6, unit.state.z, amount, source, false)
      return true
    }
    life.onBlast.push((x, y, z, radius, damage, source) => {
      for (let index = this.units.length - 1; index >= 0; index--) {
        const unit = this.units[index]
        if (unit.wreck > 0 || unit.solid === source.from || unit === this.struck) continue
        const { state } = unit
        const distance = Math.max(0, Math.hypot(state.x - x, state.y + unit.def.height / 2 - y, state.z - z) - unit.def.width / 2)
        const dealt = blastDamage(damage, radius, distance)
        if (dealt > 0) this.damage(unit, dealt, source)
      }
    })
    if (military) this.joinArmy(military)
  }

  // ---- Making and removing ----

  /** Parks a vehicle with its tracks on the ground at x, y, z. Undefined when it does not fit there. */
  spawn (key: string, x: number, y: number, z: number, heading = 0, team?: Team): Unit | undefined {
    const def = vehicleDef(key)
    if (!def) return undefined
    const state = newVehicle(def, x, y, z, heading)
    const unit: Unit = { id: this.nextId++, def, state, team: team ?? def.team, hp: def.hp, wreck: 0, solid: undefined as unknown as Solid, before: poseOf(state), think: 0 }
    unit.solid = this.solidFor(unit)
    this.units.push(unit)
    this.life.solids.add(unit.solid)
    return unit
  }

  /**
   * Finds open, level ground near a spot and parks a vehicle there. Looks further and further out, up to 14 blocks.
   * `clear` is a point the hull must stay off, such as the player who asked for it.
   */
  park (key: string, x: number, y: number, z: number, heading = 0, team?: Team, clear?: { x: number, z: number }): Unit | undefined {
    const def = vehicleDef(key)
    if (!def) return undefined
    const { view } = this.life
    for (let ring = 0; ring <= 14; ring += 2) {
      for (let step = 0; step < Math.max(1, ring * 4); step++) {
        const turn = ring === 0 ? 0 : step / (ring * 4) * Math.PI * 2
        const px = Math.floor(x + Math.cos(turn) * ring) + 0.5
        const pz = Math.floor(z + Math.sin(turn) * ring) + 0.5
        if (clear && Math.hypot(clear.x - px, clear.z - pz) < def.length / 2 + 1) continue
        // Not on top of another vehicle.
        if (this.units.some(unit => Math.hypot(unit.state.x - px, unit.state.z - pz) < (unit.def.length + def.length) / 2 + 0.5)) continue
        const ground = view.surfaceY(Math.floor(px), Math.floor(pz), Math.floor(y) + 8, Math.floor(y) - 24)
        if (!ground || ground.on !== Cell.Solid) continue
        const rest = restingHeight(def, this.terrain, px, ground.y, pz, heading)
        if (rest !== undefined) return this.spawn(key, px, rest, pz, heading, team)
      }
    }
    return undefined
  }

  remove (unit: Unit) {
    if (unit.driver) this.exit(unit.driver)
    this.life.solids.delete(unit.solid)
    const index = this.units.indexOf(unit)
    if (index !== -1) this.units.splice(index, 1)
  }

  // ---- Getting in and out ----

  driven (player: any) {
    return this.units.find(unit => unit.driver === player)
  }

  /** The closest vehicle this player could climb into. */
  nearest (player: any, reach = 5) {
    const { x, y, z } = player.position
    let best: Unit | undefined
    let bestDistance = reach
    for (const unit of this.units) {
      if (unit.wreck > 0 || unit.driver || unit.team !== 'ally') continue
      // Measured from the hull, not its middle, so a long tank is as easy to reach as a small jeep.
      const distance = Math.max(0, Math.hypot(unit.state.x - x, unit.state.y - y, unit.state.z - z) - unit.def.length / 2)
      if (distance < bestDistance) {
        bestDistance = distance
        best = unit
      }
    }
    return best
  }

  enter (player: any, unit: Unit) {
    if (unit.wreck > 0 || unit.driver || unit.team !== 'ally' || player.health <= 0 || this.driven(player)) return false
    unit.driver = player
    unit.state.controls = idleControls()
    if (unit.site) {
      // Driven away from its site, it is the player's now and will not be tidied up or handed out again.
      this.spent.add(unit.site)
      unit.site = undefined
    }
    this.life.riders.add(player)
    return true
  }

  exit (player: any) {
    const unit = this.driven(player)
    if (!unit) return false
    unit.driver = undefined
    unit.state.controls = idleControls()
    this.life.riders.delete(player)
    const { state } = unit
    const side = unit.def.width / 2 + 1.1
    const { view } = this.life
    // Step out to the left, then the right, then behind.
    for (const [across, along] of [[-side, 0], [side, 0], [0, -unit.def.length / 2 - 1.1]]) {
      const x = state.x - Math.sin(state.heading) * along + Math.cos(state.heading) * across
      const z = state.z - Math.cos(state.heading) * along - Math.sin(state.heading) * across
      const y = standingY(view, x, state.y + 2, z, 6)
      if (y === undefined) continue
      void player.teleport?.(new Vec3(x, y, z))
      return true
    }
    void player.teleport?.(new Vec3(state.x, state.y + unit.def.height + 0.2, state.z))
    return true
  }

  /** The driver's controls, sent from their screen every frame. */
  steer (player: any, controls: Controls) {
    const unit = this.driven(player)
    if (unit) unit.state.controls = controls
  }

  // ---- Hits ----

  private solidFor (unit: Unit): Solid {
    const { def, state } = unit
    const halfWidth = def.width / 2
    const halfLength = def.length / 2
    return {
      get team () {
        return unit.team
      },
      ray (ox, oy, oz, dx, dy, dz, max) {
        const sin = Math.sin(state.heading)
        const cos = Math.cos(state.heading)
        const rx = ox - state.x
        const rz = oz - state.z
        // Into the hull's own space: x across, y up, z along the nose.
        const t = rayBox(cos * rx - sin * rz, oy - state.y, -sin * rx - cos * rz, cos * dx - sin * dz, dy, -sin * dx - cos * dz, -halfWidth, 0, -halfLength, halfWidth, def.height, halfLength)
        return t === undefined || t > max ? undefined : t
      },
      contains (x, y, z) {
        if (y < state.y || y > state.y + def.height) return false
        const sin = Math.sin(state.heading)
        const cos = Math.cos(state.heading)
        const rx = x - state.x
        const rz = z - state.z
        return Math.abs(cos * rx - sin * rz) <= halfWidth && Math.abs(-sin * rx - cos * rz) <= halfLength
      },
      hit: (x, y, z, damage, source, heavy) => {
        this.life.reactions.touch({ kind: 'vehicle', tags: def.tags }, source.how ?? 'shot', { x, y, z, power: heavy ? 1.6 : 1 }, this.life.reactionWorld)
        if (unit.wreck === 0) this.damage(unit, heavy ? damage : damage * def.armour, source)
      },
    }
  }

  private damage (unit: Unit, amount: number, source: Source) {
    if (unit.wreck > 0) return
    unit.hp -= amount
    // An empty enemy tank turns its gun on whoever hit it.
    if (unit.team === 'enemy') unit.think = 0
    if (unit.hp <= 0) this.destroy(unit, source)
  }

  private destroy (unit: Unit, source: Source) {
    const { life } = this
    const { state } = unit
    const { driver } = unit
    unit.hp = 0
    unit.wreck = WRECK_TICKS
    unit.state.controls = idleControls()
    unit.state.speed = 0
    if (unit.site) this.spent.add(unit.site)
    if (driver) {
      this.exit(driver)
      life.hurtPlayer(driver, 8, { x: state.x, z: state.z, cause: `lost with their ${unit.def.label}` })
      driver.chat(`Your ${unit.def.label} is destroyed!`)
    }
    life.explode(state.x, state.y + 1, state.z, 4, 26, false, { x: state.x, z: state.z, cause: 'caught in an exploding vehicle', from: unit.solid })
    life.dropItem('iron_ingot', 2 + Math.floor(life.random() * 4), state.x, state.y + unit.def.height, state.z)
    const winner = source.player ?? source.mob?.follow
    if (winner && unit.team === 'enemy') {
      winner.setXp?.(winner.xp + 20)
      winner.chat(`${unit.def.label} destroyed!`)
    }
  }

  // ---- Shooting ----

  /** What a line of sight lands on first: a block, a creature or a vehicle. Used to point the gun where the driver looks. */
  lookTarget (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, ignore?: Unit) {
    const { life } = this
    let nearest = raycastBlocks(life.view, ox, oy, oz, dx, dy, dz, max)?.t ?? max
    for (const mob of life.mobs) {
      const { body } = mob
      const half = body.width / 2 + 0.2
      const t = rayBox(ox, oy, oz, dx, dy, dz, body.x - half, body.y, body.z - half, body.x + half, body.y + body.height, body.z + half)
      if (t !== undefined && t < nearest && t > 2) nearest = t
    }
    for (const unit of this.units) {
      if (unit === ignore) continue
      const t = unit.solid.ray(ox, oy, oz, dx, dy, dz, nearest)
      if (t !== undefined && t < nearest) nearest = t
    }
    return { x: ox + dx * nearest, y: oy + dy * nearest, z: oz + dz * nearest }
  }

  private sourceFor (unit: Unit): Source {
    const { state } = unit
    return { x: state.x, z: state.z, player: unit.driver, cause: `shot by a ${unit.def.label}`, from: unit.solid }
  }

  private fireGun (unit: Unit, x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    const gun = unit.def.machineGun
    if (!gun) return
    const length = Math.hypot(dx, dy, dz) || 1
    const end = this.life.bullet(x, y, z, dx / length, dy / length, dz / length, gun.range, { damage: gun.damage, team: unit.team, source: this.sourceFor(unit), from: unit.solid })
    this.life.signals.emit({ sound: 'machine-gun', fx: 'tracer', x, y, z, to: end })
  }

  private fireCannon (unit: Unit, x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    const { cannon } = unit.def
    if (!cannon) return
    this.shells.push({ x, y, z, vx: dx * cannon.speed, vy: dy * cannon.speed, vz: dz * cannon.speed, damage: cannon.damage, radius: cannon.radius, team: unit.team, from: unit, ticksLeft: 60 })
    this.life.signals.emit({ sound: 'cannon', fx: 'muzzle', x, y, z, power: 1.4 })
  }

  private tickShells () {
    const { life, shells } = this
    for (let index = shells.length - 1; index >= 0; index--) {
      const shell = shells[index]
      shell.vy -= SHELL_GRAVITY * DT
      const length = Math.hypot(shell.vx, shell.vy, shell.vz) * DT
      const dx = shell.vx * DT / length
      const dy = shell.vy * DT / length
      const dz = shell.vz * DT / length
      let nearest = raycastBlocks(life.view, shell.x, shell.y, shell.z, dx, dy, dz, length)?.t
      for (const mob of life.mobs) {
        if (!isFoe(shell.team, mob.team)) continue
        const { body } = mob
        const half = body.width / 2 + 0.2
        const t = rayBox(shell.x, shell.y, shell.z, dx, dy, dz, body.x - half, body.y, body.z - half, body.x + half, body.y + body.height, body.z + half)
        if (t !== undefined && t <= (nearest ?? length)) nearest = t
      }
      if (isFoe(shell.team, 'player')) {
        for (const player of life.players) {
          if (!canBeHurt(player) || life.riders.has(player)) continue
          const { x, y, z } = player.position
          const t = rayBox(shell.x, shell.y, shell.z, dx, dy, dz, x - 0.5, y, z - 0.5, x + 0.5, y + 1.8, z + 0.5)
          if (t !== undefined && t <= (nearest ?? length)) nearest = t
        }
      }
      let struck: Unit | undefined
      for (const unit of this.units) {
        if (unit === shell.from) continue
        const t = unit.solid.ray(shell.x, shell.y, shell.z, dx, dy, dz, nearest ?? length)
        if (t !== undefined && t <= (nearest ?? length)) {
          nearest = t
          struck = unit
        }
      }
      const reach = nearest ?? length
      const fromX = shell.x
      const fromY = shell.y
      const fromZ = shell.z
      shell.x += dx * reach
      shell.y += dy * reach
      shell.z += dz * reach
      life.signals.emit({ fx: 'tracer', x: fromX, y: fromY, z: fromZ, to: { x: shell.x, y: shell.y, z: shell.z }, power: 2 })
      if (nearest === undefined && --shell.ticksLeft > 0) continue
      shells[index] = shells.at(-1)!
      shells.pop()
      if (nearest === undefined) continue
      // Burst just short of what it hit, so the blast is not swallowed by the wall.
      const x = shell.x - dx * 0.4
      const y = shell.y - dy * 0.4
      const z = shell.z - dz * 0.4
      const source = this.sourceFor(shell.from)
      const blast: Source = { ...source, cause: `shelled by a ${shell.from.def.label}` }
      if (struck) {
        life.reactions.touch({ kind: 'vehicle', tags: struck.def.tags }, 'shot', { x, y, z, power: 1.8 }, life.reactionWorld)
        this.damage(struck, shell.damage, blast)
      }
      this.struck = struck
      life.explode(x, y, z, shell.radius, shell.damage, true, blast)
      this.struck = undefined
    }
  }

  /** A player on foot fires the rifle they hold. */
  private fireRifle (player: any) {
    const { life } = this
    if (player.health <= 0 || this.driven(player)) return
    const held = player.inventory.slots[36 + player.heldItemSlot]
    if (held?.name !== RIFLE.item) return
    const look = this.looks.get(player)
    const now = Date.now()
    if (!look || now - look.lastShot < RIFLE.cooldownMs) return
    look.lastShot = now
    // The game sends where the player looks in its own way: 0 is south, clockwise, and down is positive.
    const yaw = look.yaw * Math.PI / 180
    const pitch = look.pitch * Math.PI / 180
    const dx = -Math.sin(yaw) * Math.cos(pitch)
    const dy = -Math.sin(pitch)
    const dz = Math.cos(yaw) * Math.cos(pitch)
    const { x, y, z } = player.position
    const eye = y + 1.5
    const end = life.bullet(x, eye, z, dx, dy, dz, RIFLE.range, { damage: RIFLE.damage, team: 'ally', source: { x, z, player, cause: `shot by ${player.username}` } })
    life.signals.emit({ sound: 'rifle', fx: 'tracer', x: x + dx * 0.8, y: eye - 0.15 + dy * 0.8, z: z + dz * 0.8, to: end })
  }

  /** Listens to one player: where they look, and when they pull the trigger. */
  /** The heading a vehicle would have if it faced the way this player is looking. */
  facing (player: any) {
    return Math.PI - (this.looks.get(player)?.yaw ?? 0) * Math.PI / 180
  }

  hookPlayer (player: any) {
    const remember = ({ pitch, yaw }: { yaw?: number, pitch?: number } = {}) => {
      if (yaw === undefined || pitch === undefined) return
      const look = this.looks.get(player)
      if (look) {
        look.yaw = yaw
        look.pitch = pitch
      } else {
        this.looks.set(player, { yaw, pitch, lastShot: 0 })
      }
    }
    player._client.on('look', remember)
    player._client.on('position_look', remember)
    const trigger = () => {
      this.fireRifle(player)
    }
    player._client.on('use_item', trigger)
    player._client.on('block_place', trigger)
    player._client.on('use_entity', ({ mouse }: { mouse?: number } = {}) => {
      if (mouse !== 1) trigger()
    })
    player.on('disconnected', () => {
      this.exit(player)
    })
  }

  // ---- The tick ----

  tick () {
    const { life, units } = this
    const { players } = life
    this.tickAt = performance.now()
    for (let index = units.length - 1; index >= 0; index--) {
      const unit = units[index]
      const { state } = unit
      unit.before = poseOf(state)
      if (unit.wreck > 0) {
        if (--unit.wreck === 0) this.remove(unit)
        else if (unit.wreck % 6 === 0) life.signals.emit({ fx: 'smoke', x: state.x, y: state.y + unit.def.height, z: state.z, power: unit.wreck > WRECK_TICKS / 2 ? 1.5 : 0.8 })
        continue
      }
      const { driver } = unit
      if (driver && (driver.health <= 0 || !life.serv.players.includes(driver))) this.exit(driver)
      let near = false
      for (const player of players) {
        if (Math.abs(player.position.x - state.x) < AWAKE_RANGE && Math.abs(player.position.z - state.z) < AWAKE_RANGE) near = true
      }
      if (!near || !life.view.loaded(state.x, state.z)) continue
      if (unit.team === 'enemy') this.gunner(unit, players)
      const events = stepVehicle(state, this.terrain, DT, unit.driver !== undefined, life.random)
      for (const event of events) this.happen(unit, event)
      if (Math.abs(state.speed) > 2 && (life.tickCount + unit.id) % 2 === 0) this.runOver(unit)
    }
    if (this.shells.length > 0) this.tickShells()
  }

  private happen (unit: Unit, event: ReturnType<typeof stepVehicle>[number]) {
    const { life } = this
    const { def, state } = unit
    const say = (sound: SoundName, power = 1, pitch = 1) => {
      life.signals.emit({ sound, x: state.x, y: state.y + 1, z: state.z, power, pitch })
    }
    const voice = def.engine.voice === 'petrol' ? 1.5 : 1
    switch (event.type) {
      case 'engine.start':
        say('engine.start', 1, voice)
        break
      case 'engine.stop':
        say('engine.stop', 1, voice)
        break
      case 'engine.running':
        break
      case 'gear':
        say('gear', 0.5, voice)
        break
      case 'brake':
        say(def.drive === 'tracks' ? 'brake.tracks' : 'brake.wheels', Math.min(1.2, event.from / def.topSpeed + 0.2))
        break
      case 'halt':
        say('halt', Math.max(0.35, Math.min(1, event.from / def.topSpeed)), voice)
        break
      case 'bump':
        say('bump', 0.5 + event.power)
        break
      case 'land':
        say('bump', 1.2, 0.7)
        life.signals.emit({ fx: 'dust', x: state.x, y: state.y + 0.2, z: state.z, power: 1.5 })
        break
      case 'crush':
        life.touchBlock(event.x, event.y, event.z, 'crushed', event.x + 0.5, event.y + 0.5, event.z + 0.5, 1)
        break
      case 'cannon':
        this.fireCannon(unit, event.x, event.y, event.z, event.dx, event.dy, event.dz)
        break
      case 'gun':
        this.fireGun(unit, event.x, event.y, event.z, event.dx, event.dy, event.dz)
        break
      // No default
    }
  }

  private runOver (unit: Unit) {
    const { life } = this
    const { def, state } = unit
    const source: Source = { x: state.x, z: state.z, player: unit.driver, how: 'crushed', cause: `run over by a ${def.label}`, from: unit.solid }
    const hard = Math.abs(state.speed) / def.topSpeed
    for (let index = life.mobs.length - 1; index >= 0; index--) {
      const mob = life.mobs[index]
      const { body } = mob
      if (Math.abs(body.x - state.x) > def.length || Math.abs(body.z - state.z) > def.length) continue
      if (!unit.solid.contains(body.x, body.y + 0.5, body.z)) continue
      if (isFoe(unit.team, mob.team) && mob.team !== 'wild') {
        life.hurt(mob, (def.crushes ? 14 : 6) * hard, source)
      } else {
        // Friends and animals are shoved out of the way.
        const away = Math.hypot(body.x - state.x, body.z - state.z) || 1
        mob.pushX = (body.x - state.x) / away * 6
        mob.pushZ = (body.z - state.z) / away * 6
      }
    }
  }

  /** The crew of an enemy tank: it stays put, watches, and shells whatever of the Guard comes close. */
  private gunner (unit: Unit, players: any[]) {
    const { life } = this
    const { state } = unit
    const { controls } = state
    const eyeY = state.y + unit.def.turret.up
    if (--unit.think <= 0) {
      unit.think = 10
      let best = AI_SIGHT
      let aim: Controls['aim']
      const consider = (x: number, y: number, z: number) => {
        const distance = Math.hypot(x - state.x, z - state.z)
        if (distance >= best || distance < 4 || !clearLine(life.view, state.x, eyeY + 0.4, state.z, x, y, z)) return
        best = distance
        // Never a perfect shot: the first shell is a warning.
        aim = { x: x + (life.random() - 0.5) * 2.4, y, z: z + (life.random() - 0.5) * 2.4 }
      }
      for (const player of players) {
        const ride = this.driven(player)
        if (ride) consider(ride.state.x, ride.state.y + ride.def.height / 2, ride.state.z)
        else if (canBeHurt(player)) consider(player.position.x, player.position.y + 0.9, player.position.z)
      }
      for (const mob of life.mobs) {
        if (mob.team === 'ally') consider(mob.body.x, mob.body.y + mob.body.height / 2, mob.body.z)
      }
      for (const other of this.units) {
        if (other.team === 'ally' && other.wreck === 0 && !other.driver) consider(other.state.x, other.state.y + other.def.height / 2, other.state.z)
      }
      controls.aim = aim
    }
    const { aim } = controls
    controls.fire = aim !== undefined && Math.abs(angleBetween(state.turretYaw, headingTowards(aim.x - state.x, aim.z - state.z))) < 0.05
  }

  // ---- The army ----

  private joinArmy (military: Military) {
    for (const def of VEHICLES) {
      if (def.price <= 0) continue
      military.shop.set(def.key, {
        price: def.price,
        label: def.label,
        deliver: player => {
          const { x, y, z } = player.position
          const heading = this.facing(player)
          // Dropped a few blocks in front of the buyer, facing the same way.
          const unit = this.park(def.key, x - Math.sin(heading) * 6, y, z - Math.cos(heading) * 6, heading)
          return unit ? `${def.label} delivered. Walk up to it and press R to drive.` : undefined
        },
      })
    }
    military.shop.set('rifle', {
      price: 3,
      label: 'Guard Rifle',
      deliver: player => {
        const item = kitStack(this.life.serv, 'rifle')
        // Into the hand if it is empty, else the first free place on the bar, else the pack.
        const { slots } = player.inventory
        const inHand = 36 + player.heldItemSlot
        let free: number | undefined = slots[inHand] ? undefined : inHand
        for (let slot = 36; slot <= 44 && free === undefined; slot++) {
          if (!slots[slot]) free = slot
        }
        free ??= player.inventory.firstEmptyInventorySlot()
        if (!item || typeof free !== 'number') return undefined
        player.inventory.updateSlot(free, item)
        return 'Guard Rifle issued. Hold it and right-click to shoot.'
      },
    })
    military.onRaise.push(site => {
      const key = siteKey(site)
      if (this.spent.has(key) || this.units.some(unit => unit.site === key)) return
      let unit: Unit | undefined
      const away = site.radius + 6
      if (site.kind === 'outpost' && siteChance(site, 77) < 0.6) {
        // Parked outside the east wall, gun pointing away from the base.
        unit = this.park('legion_tank', site.x + away, site.y, site.z, -Math.PI / 2, site.side === 'enemy' ? 'enemy' : 'ally')
      } else if (site.kind === 'camp' && site.side === 'ally') {
        unit = this.park('jeep', site.x + away - 2, site.y, site.z, -Math.PI / 2)
      }
      if (unit) unit.site = key
    })
    military.onSleep.push(site => {
      const key = siteKey(site)
      for (let index = this.units.length - 1; index >= 0; index--) {
        const unit = this.units[index]
        if (unit.site === key && !unit.driver) this.remove(unit)
      }
    })
    military.onCapture.push(site => {
      const key = siteKey(site)
      for (const unit of this.units) {
        if (unit.site !== key || unit.wreck > 0) continue
        unit.team = 'ally'
        unit.state.controls = idleControls()
        for (const player of this.life.players) {
          if (Math.hypot(player.position.x - site.x, player.position.z - site.z) < 110) player.chat(`The ${unit.def.label} is yours. Walk up to it and press R to drive.`)
        }
      }
    })
  }

  /** The `/vehicle` command. */
  order (words: string[], player: any): string {
    switch (words[0]) {
      case 'spawn': {
        const def = vehicleDef(words[1] ?? '')
        if (!def) return `Vehicles: ${VEHICLES.map(vehicle => vehicle.key).join(', ')}.`
        const { x, y, z } = player.position
        const unit = this.park(def.key, x + 6, y, z, 0)
        return unit ? `${def.label} parked beside you.` : 'There is no room for it here. Find flatter, more open ground.'
      }
      case 'clear': {
        const count = this.units.length
        while (this.units.length > 0) this.remove(this.units[0])
        return `Removed ${count} vehicles.`
      }
      default:
        return `Vehicles in the world: ${this.units.length}. Try /vehicle spawn <${VEHICLES.map(vehicle => vehicle.key).join('|')}> or /vehicle clear. Press R next to one to drive.`
    }
  }
}
