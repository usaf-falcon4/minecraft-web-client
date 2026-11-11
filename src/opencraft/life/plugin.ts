// Plugs the life system into the single-player server: creatures, survival, weather and the war.
import { Depot } from '../kit/deploy'
import type { ColumnBuilder } from '../worldgen/column'
import { Garage } from '../vehicles/garage'
import { biomeDef } from '../worldgen/biomes'
import { standingY } from './body'
import { CREATURES } from './catalog'
import { Life } from './engine'
import { Military } from './military'
import { hookPlayer, tickPlayer } from './players'
import { SkyDriver } from './sky'
import type { Sky } from './weather'

/** Room for creatures, their drops and their arrows. The server's own limit of 100 was meant for a bare world. */
const MAX_ENTITIES = 700

const startLife = (serv: any, world: ColumnBuilder | undefined) => {
  const life = new Life(serv)
  if (world) life.biomeAt = (x, _y, z) => biomeDef(world.terrain.sample(Math.floor(x), Math.floor(z)).biome).key
  const military = new Military(life, world)
  const sky = new SkyDriver(life)
  const garage = new Garage(life, military)
  serv.openCraftGarage = garage
  serv.openCraftDepot = new Depot(life, garage)
  serv.openCraftLife = life
  serv.openCraftMilitary = military
  serv.openCraftSky = sky

  const spawnMob = serv.spawnMob.bind(serv)
  serv.spawnMob = (...args: unknown[]) => {
    const entity = spawnMob(...args)
    life.adoptStranger(entity)
    return entity
  }

  let failures = 0
  serv.on('tick', () => {
    // One bad tick must never stop the game, and a broken system must not spam errors forever.
    if (failures > 20) return
    try {
      life.tick()
      for (const player of life.players) tickPlayer(life, player)
      military.tick()
      garage.tick()
      sky.tick()
    } catch (error) {
      failures++
      console.error('[opencraft life]', error)
    }
  })
  return { life, military, sky }
}

const addCommands = (serv: any) => {
  serv.commands.add({
    base: 'army',
    info: 'Command the Allied Guard',
    usage: '/army [call|hold|buy <unit>]',
    onlyPlayer: true,
    parse: (text: string) => text.trim().split(/\s+/),
    action (words: string[], ctx: any) {
      const military: Military | undefined = serv.openCraftMilitary
      for (const line of (military?.order(words, ctx.player) ?? 'The world is still waking up.').split('\n')) ctx.player.chat(line)
    },
  })
  serv.commands.add({
    base: 'vehicle',
    info: 'Tanks and jeeps',
    usage: '/vehicle [spawn <vehicle>|clear]',
    onlyPlayer: true,
    op: true,
    parse: (text: string) => text.trim().split(/\s+/),
    action (words: string[], ctx: any) {
      const garage: Garage | undefined = serv.openCraftGarage
      return garage?.order(words, ctx.player) ?? 'The world is still waking up.'
    },
  })
  serv.commands.add({
    base: 'life',
    info: 'Creatures of the world',
    usage: '/life [monsters on|off] [spawn <creature> [count]] [clear] [list]',
    onlyPlayer: true,
    op: true,
    parse: (text: string) => text.trim().split(/\s+/),
    action (words: string[], ctx: any) {
      const life: Life | undefined = serv.openCraftLife
      if (!life) return 'The world is still waking up.'
      const { player } = ctx
      switch (words[0]) {
        case 'monsters': {
          life.monstersAllowed = words[1] !== 'off'
          if (!life.monstersAllowed) {
            for (let index = life.mobs.length - 1; index >= 0; index--) {
              const mob = life.mobs[index]
              if (mob.team === 'monster' && !mob.keep) life.remove(mob)
            }
          }
          return life.monstersAllowed ? 'Monsters come out at night again.' : 'Monsters are switched off.'
        }
        case 'spawn': {
          const count = Math.max(1, Math.min(20, Number(words[2]) || 1))
          const { x, y, z } = player.position
          let made = 0
          for (let index = 0; index < count; index++) {
            const sx = x + 2 + (index % 5) * 1.2
            const sz = z + 2 + Math.floor(index / 5) * 1.2
            if (life.spawn(words[1], sx, standingY(life.view, sx, y + 3, sz, 8) ?? y, sz, { keep: true })) made++
          }
          return made > 0 ? `Spawned ${made} ${words[1]}.` : `Cannot spawn "${words[1]}" here. Try /life list.`
        }
        case 'clear': {
          const count = life.mobs.length
          while (life.mobs.length > 0) life.remove(life.mobs[0])
          return `Removed ${count} creatures.`
        }
        case 'list':
          return CREATURES.filter(def => life.knows(def.key)).map(def => def.key).join(', ')
        default: {
          const counts: Record<string, number> = {}
          for (const mob of life.mobs) counts[mob.team] = (counts[mob.team] ?? 0) + 1
          return `Creatures: ${life.mobs.length} (animals ${counts.wild ?? 0}, monsters ${counts.monster ?? 0}, Legion ${counts.enemy ?? 0}, Guard ${counts.ally ?? 0}). Try /life list, /life spawn <creature>, /life monsters off.`
        }
      }
    },
  })
  serv.commands.add({
    base: 'weather',
    info: 'Sets the weather.',
    usage: '/weather <clear|rain|thunder> [seconds]',
    op: true,
    parse (text: string) {
      const [sky, seconds] = text.trim().split(/\s+/)
      return ['clear', 'rain', 'thunder'].includes(sky) ? { sky, seconds: Number(seconds) || undefined } : false
    },
    action ({ sky, seconds }: { sky: Sky, seconds?: number }) {
      const driver: SkyDriver | undefined = serv.openCraftSky
      driver?.set(sky, seconds === undefined ? undefined : Math.round(seconds * 20))
      return `The weather turns to ${sky}.`
    },
  })
}

/** The server plugin. `worldOf` finds the OpenCraft world behind a server, when there is one. */
export const lifePlugin = (worldOf: (serv: any) => ColumnBuilder | undefined) => ({
  server (serv: any, options: any) {
    options['max-entities'] = Math.max(options['max-entities'] ?? 0, MAX_ENTITIES)
    addCommands(serv)
    serv.once('pluginsReady', () => {
      if (!serv.overworld) return
      startLife(serv, worldOf(serv))
    })
  },
  player (player: any, serv: any) {
    // Players see creatures out to here. Further ones are asleep anyway.
    player.viewDistance = 100
    hookPlayer(player, serv)
    const garage: Garage | undefined = serv.openCraftGarage
    garage?.hookPlayer(player)
    const depot: Depot | undefined = serv.openCraftDepot
    depot?.hookPlayer(player)
    // After a teleport the server library waits for a confirmation this game never sends, and ignores every
    // later move: the player looks fine on screen but is frozen for the server. The game does answer a teleport
    // by reporting the new position, so that report is taken as the confirmation.
    player.teleport = async (position: any) => {
      const moved = await player.sendPosition(position, false, true)
      if (!moved) return
      player.pendingTeleport = { position: position.clone(), teleportId: (player.lastTeleportId ?? 0) + 1 }
      player.sendSelfPosition()
    }
    const confirmTeleport = ({ x, y, z }: { x?: number, y?: number, z?: number } = {}) => {
      const waiting = player.pendingTeleport?.position
      if (waiting && x !== undefined && y !== undefined && z !== undefined && Math.abs(x - waiting.x) + Math.abs(y - waiting.y) + Math.abs(z - waiting.z) < 0.1) {
        player.pendingTeleport = undefined
      }
    }
    player._client.prependListener('position', confirmTeleport)
    player._client.prependListener('position_look', confirmTeleport)
  },
})

/** Falls are handled by the life system, in step with everything else. This keeps the old setting alive for other code. */
export const quietFallPlugin = {
  player (player: any) {
    player.enableFallDamage ??= true
  },
}
