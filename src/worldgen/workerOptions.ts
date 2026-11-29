import { CLASSIC_GENERATOR } from '../opencraft/worldgen/classic'
import { createWorldgenWorker } from './workerFactory'
import { currentDeviceInfo, lowMemoryWorldgenWorkers } from './lowMemoryDevice'

/** names meaning the Classic generator (Create World sends `default`); flying-squid on its own would use the noise generator for them */
const CLASSIC_GENERATION_ALIASES = new Set(['default', 'diamond_square'])

/**
 * Chunk generation of the noise generator runs in Web Workers (otherwise it blocks the main thread: ~100-600 ms per chunk).
 * Single file builds can't emit a separate worker script, so they keep generating in-process.
 * Every server gets the worker factory: a saved world takes its generator from level.dat, which the server reads later (opening one from the
 * world list asks for the default generator). Only the noise generator starts workers.
 * `generation.options.workers`: number of workers (default min(4, cores - 1), 1 on iOS and low memory Android, see lowMemoryDevice.ts), 0 = in-process.
 */
export const withWorldgenWorkers = (serverOptions) => {
  const rawGen = serverOptions.generation
  const gen = rawGen && CLASSIC_GENERATION_ALIASES.has(rawGen.name) ? { ...rawGen, name: CLASSIC_GENERATOR } : rawGen
  if (gen !== rawGen) serverOptions = { ...serverOptions, generation: gen }
  if (process.env.SINGLE_FILE_BUILD === 'true' || typeof Worker === 'undefined') return serverOptions
  // debugging override: ?worldgenWorkers=N (0 = generate on the main thread)
  const override = new URLSearchParams(globalThis.location?.search ?? '').get('worldgenWorkers')
  const configured: number | undefined = override === null ? gen?.options?.workers : Number(override)
  const workers = configured ?? lowMemoryWorldgenWorkers(currentDeviceInfo())
  if (!gen) return serverOptions
  const workerFactory = gen.options?.workerFactory ?? createWorldgenWorker
  return { ...serverOptions, generation: { ...gen, options: { ...gen.options, workers, workerFactory } } }
}
