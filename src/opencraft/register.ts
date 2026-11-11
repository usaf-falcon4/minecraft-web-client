// Adds OpenCraft's own world generator and game rules to the single-player server.
// The server library keeps its generators and plugins in plain lists, so they can be added before a server starts.
import { Vec3 } from 'vec3'
import { lifePlugin, quietFallPlugin } from './life/plugin'
import { OPENCRAFT_GENERATOR, openCraftGeneration, type OpenCraftGenerator } from './worldgen'

const generations = require('flying-squid/dist/lib/generations') as Record<string, (options: any) => OpenCraftGenerator>
const { builtinPlugins } = require('flying-squid/dist/lib/modules') as { builtinPlugins: Record<string, unknown> }

/** The OpenCraft world behind a running server, when its overworld was made by the OpenCraft generator. */
export const openCraftWorldOf = (serv: any) => (serv.overworldOriginalGenerator as OpenCraftGenerator | undefined)?.openCraft

const worldPlugin = {
  server (serv: any) {
    serv.once('pluginsReady', () => {
      const world = openCraftWorldOf(serv)
      if (!world || serv.spawnPoint) return
      // The same seed always gives the same spot, so a world keeps its spawn point when it is opened again.
      const spawn = world.findSpawn()
      serv.spawnPoint = new Vec3(spawn.x + 0.5, spawn.y, spawn.z + 0.5)
    })
  },
}

export const registerOpenCraft = () => {
  generations[OPENCRAFT_GENERATOR] ??= openCraftGeneration(options => generations.diamond_square(options))
  builtinPlugins.opencraftWorld ??= worldPlugin
  // Creatures, survival, weather and the war run in every single-player world, old or new.
  builtinPlugins.opencraftLife ??= lifePlugin(openCraftWorldOf)
  // The life system handles falls itself, so the server's own slower check is switched off.
  builtinPlugins.fallDamange = quietFallPlugin
}
