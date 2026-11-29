// Adds OpenCraft's own world generator and game rules to the single-player server.
// The server library keeps its generators and plugins in plain lists, so they can be added before a server starts.
import { Vec3 } from 'vec3'
import { bindDatapackProvider } from '../worldgen/providerBinding'
import { WORLD_LAYERS_DIR } from '../worldgen/worldLayers'
import { lifePlugin, quietFallPlugin } from './life/plugin'
import { OPENCRAFT_GENERATOR, openCraftGeneration, type OpenCraftGenerator } from './worldgen'
import { CLASSIC_GENERATOR, classicGeneration, keepsClassicTerrain } from './worldgen/classic'
import { legacySeed } from './worldgen/noise'

const generations = require('flying-squid/dist/lib/generations') as Record<string, (options: any) => OpenCraftGenerator>
const { builtinPlugins } = require('flying-squid/dist/lib/modules') as { builtinPlugins: Record<string, unknown> }
const levelDat = require('flying-squid/dist/levelDat') as { numberToLongArray: (value: number | bigint) => number[] }
const { usedServerPathsV1 } = require('flying-squid/dist/lib/modules/world') as { usedServerPathsV1: string[] }

/** The OpenCraft world behind a running server, when its overworld was made by the OpenCraft generator. */
export const openCraftWorldOf = (serv: any) => (serv.overworldOriginalGenerator as OpenCraftGenerator | undefined)?.openCraft

/**
 * The library saves a noise world as `default`, the name older Classic worlds have, so one whose seed looks like theirs
 * (its low 32 bits empty) would reopen as Classic. A new one is saved as `noise`.
 */
const saveAsNoise = (serv: any) => {
  const write = serv.writeLevelDat
  serv.writeLevelDat = async () => {
    // set here, not earlier: the library takes a world without level data for a new one and writes its level.dat at once
    serv.levelData = { ...serv.levelData, generatorName: 'noise' }
    return write()
  }
}

const worldPlugin = {
  server (serv: any, options: any) {
    // Sent after the saved level has been read and before the generator is picked by `options.generation.name`.
    serv.once('seed', (seed: unknown) => {
      const { generation } = options
      if (!generation) return
      if (keepsClassicTerrain(serv.levelData?.generatorName, seed, generation.name)) generation.name = CLASSIC_GENERATOR
      else if (generation.name === 'noise' && !serv.levelData) saveAsNoise(serv)
    })
    serv.once('pluginsReady', () => {
      const world = openCraftWorldOf(serv)
      if (!world || serv.spawnPoint) return
      // The same seed always gives the same spot, so a world keeps its spawn point when it is opened again.
      const spawn = world.findSpawn()
      serv.spawnPoint = new Vec3(spawn.x + 0.5, spawn.y, spawn.z + 0.5)
    })
  },
}

/** The Nether of an older save was built from the number its seed used to be. */
const keepOldNether = () => {
  if (generations[CLASSIC_GENERATOR]) return
  const { nether } = generations
  generations.nether = options => nether({ ...options, seed: legacySeed(options.seed) ?? options.seed })
}

/**
 * level.dat holds a long as two signed 32-bit words. The library leaves the low word unsigned, so for about half
 * of all seeds the save fails, and the world later reopens without its seed or generator.
 */
const writeSignedLongs = () => {
  levelDat.numberToLongArray = value => {
    const long = BigInt(value)
    return [Number(BigInt.asIntN(32, long >> 32n)), Number(BigInt.asIntN(32, long))]
  }
}

/** Saving a copy of a world takes only the paths listed here, and a noise world needs its datapacks to stay the same. */
const copyWorldDatapacks = () => {
  if (!usedServerPathsV1.includes(WORLD_LAYERS_DIR)) usedServerPathsV1.push(WORLD_LAYERS_DIR)
}

export const registerOpenCraft = () => {
  copyWorldDatapacks()
  bindDatapackProvider(generations)
  writeSignedLongs()
  keepOldNether()
  generations[CLASSIC_GENERATOR] ??= classicGeneration
  generations[OPENCRAFT_GENERATOR] ??= openCraftGeneration(classicGeneration)
  builtinPlugins.opencraftWorld ??= worldPlugin
  // Creatures, survival, weather and the war run in every single-player world, old or new.
  builtinPlugins.opencraftLife ??= lifePlugin(openCraftWorldOf)
  // The life system handles falls itself, so the server's own slower check is switched off.
  builtinPlugins.fallDamange = quietFallPlugin
}
