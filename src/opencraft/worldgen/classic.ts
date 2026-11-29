// The simple generator behind "Classic" worlds, and behind OpenCraft worlds older than 1.18.
// The server library no longer ships it, and sends its old names to the newer noise generator instead.
import { legacySeed } from './noise'

/** The name saved in a new Classic world's level file. It must differ from the names the server library redirects. */
export const CLASSIC_GENERATOR = 'classic'

type Generator = (chunkX: number, chunkZ: number) => any

// The app's copy of the diamond-square package: block for block the same terrain.
const diamondSquare = require('../../shims/diamondSquare') as (options: any) => Generator

/**
 * The generator takes a number, as before the server library switched to 64-bit seeds. A 32-bit seed is used as
 * it is. Of a longer one it takes the high word, which is all the older library read from a saved world.
 */
export const classicSeed = (seed: unknown) => {
  if (typeof seed !== 'bigint') return seed
  return Number(seed === BigInt.asIntN(32, seed) ? seed : BigInt.asIntN(32, seed >> 32n))
}

export const classicGeneration = (options: any): Generator => diamondSquare({ ...options, seed: classicSeed(options.seed) })

/**
 * Should a saved world go on using the Classic generator? True when the library chose another one for a world
 * that this generator built: any such world before 1.18 (the library would leave new chunks empty), and
 * later ones whose seed is still stored the old way.
 */
export const keepsClassicTerrain = (savedName: unknown, seed: unknown, chosen: string) => {
  if (typeof savedName !== 'string' || savedName === 'noise' || savedName === 'empty') return false
  return chosen === 'empty' || (chosen === 'noise' && (seed === 0n || legacySeed(seed) !== undefined))
}
