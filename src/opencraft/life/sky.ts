// Runs the weather on a live server: changes the sky, tells each player what it means where they stand,
// and throws lightning during thunderstorms.
import { Vec3 } from 'vec3'
import type { Life } from './engine'
import { habitatOf } from './spawning'
import { firstWeather, isWet, localWeather, nextWeather, sightIn, weatherNotice, type LocalWeather, type Sky, type Weather } from './weather'

// The game-event numbers of the Minecraft protocol.
const RAIN_STARTS = 1
const RAIN_STOPS = 2
const LIGHTNING_DAMAGE = 5

export class SkyDriver {
  weather: Weather
  private readonly shown = new WeakMap<object, LocalWeather>()

  constructor (private readonly life: Life) {
    this.weather = firstWeather(life.random)
  }

  /** Changes the weather now. `ticks` is how long it lasts. */
  set (sky: Sky, ticks?: number) {
    this.weather = ticks === undefined ? { ...nextWeather(sky === 'clear' ? 'rain' : 'clear', this.life.random), sky } : { sky, ticksLeft: ticks }
    this.life.stormy = sky === 'thunder'
  }

  tick () {
    const { life } = this
    if (--this.weather.ticksLeft <= 0) {
      this.weather = nextWeather(this.weather.sky, life.random)
      life.stormy = this.weather.sky === 'thunder'
    }
    if (life.tickCount % 40 === 11) this.tellPlayers()
    if (this.weather.sky === 'thunder' && life.random() < 0.006) this.strike()
  }

  /** Each player sees the weather of the biome they stand in: no rain falls on a desert. */
  private tellPlayers () {
    const { life } = this
    let wet = false
    let sight = 1
    for (const player of life.players) {
      const { x, y, z } = player.position
      const local = localWeather(this.weather.sky, habitatOf(life.biomeAt(x, y, z)))
      wet ||= isWet(local)
      sight = Math.min(sight, sightIn(local))
      const before = this.shown.get(player) ?? 'clear'
      if (before === local) continue
      this.shown.set(player, local)
      if (isWet(before) !== isWet(local)) player.writePacket('game_state_change', { reason: isWet(local) ? RAIN_STARTS : RAIN_STOPS, gameMode: 0 })
      player.chat(weatherNotice(local))
    }
    life.wet = wet
    life.sightFactor = sight
  }

  private strike () {
    const { life } = this
    const { players, view } = life
    const player = players[Math.floor(life.random() * players.length)]
    if (!player) return
    const x = Math.floor(player.position.x + (life.random() - 0.5) * 80)
    const z = Math.floor(player.position.z + (life.random() - 0.5) * 80)
    if (!view.loaded(x, z)) return
    const ground = view.surfaceY(x, z, Math.min(300, Math.floor(player.position.y) + 90))
    if (!ground) return
    const { y } = ground
    const bolt = life.serv.mcData.entitiesByName.lightning_bolt
    if (bolt) {
      try {
        const entity = life.serv.initEntity('object', bolt.id, life.serv.overworld, new Vec3(x + 0.5, y, z + 0.5))
        entity.uuid = '00000000-0000-4000-8000-000000000000'
        entity.name = bolt.name
        entity.data = 0
        entity.velocity = new Vec3(0, 0, 0)
        entity.pitch = 0
        entity.headPitch = 0
        entity.yaw = 0
        entity.metadata = []
        entity.updateAndSpawn()
        entity.setTimeout(() => life.serv.destroyEntity(entity), 500)
      } catch {
        // No room for the flash; the thunder still sounds.
      }
    }
    life.net.particles('flash', x + 0.5, y + 1, z + 0.5, 1, 0)
    life.net.sound('entity.lightning_bolt.thunder', x, y, z, 8, 0.9)
    const source = { x: x + 0.5, z: z + 0.5, cause: 'struck by lightning' }
    for (const victim of players) {
      if (Math.hypot(victim.position.x - x, victim.position.z - z) < 3 && Math.abs(victim.position.y - y) < 4) life.hurtPlayer(victim, LIGHTNING_DAMAGE, source)
    }
    for (let index = life.mobs.length - 1; index >= 0; index--) {
      const mob = life.mobs[index]
      if (Math.hypot(mob.body.x - x, mob.body.z - z) < 3 && Math.abs(mob.body.y - y) < 4) {
        life.hurt(mob, LIGHTNING_DAMAGE, source)
        life.ignite(mob, 100)
      }
    }
  }
}
