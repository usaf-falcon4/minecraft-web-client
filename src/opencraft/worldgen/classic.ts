// The simple generator behind "Classic" worlds, and behind OpenCraft worlds older than 1.18.
// The server library no longer ships it, and sends its old names to the newer noise generator instead.
import { legacySeed, toSeedNumber } from './noise'

/** The name saved in a new Classic world's level file. It must differ from the names the server library redirects. */
export const CLASSIC_GENERATOR = 'classic'

type Generator = (chunkX: number, chunkZ: number) => any

// The app's copy of the diamond-square package: block for block the same terrain.
const diamondSquare = require('../../shims/diamondSquare') as (options: any) => Generator

/** The generator takes a number or text, as the server library passed before it switched to 64-bit seeds. */
export const classicSeed = (seed: unknown) => {
  if (typeof seed !== 'bigint') return seed
  const fits = legacySeed(seed) !== undefined || seed === BigInt.asIntN(32, seed)
  return fits ? toSeedNumber(seed) : String(seed)
}

export const classicGeneration = (options: any): Generator => diamondSquare({ ...options, seed: classicSeed(options.seed) })

/**
 * Should a saved world go on using the Classic generator? True when the library chose another one for a world
 * that this generator built: any such world before 1.18 (the library would leave new chunks empty), and
 * later ones whose seed is still stored the old way.
 */
export const keepsClassicTerrain = (savedName: unknown, seed: unknown, chosen: string) => {
  if (typeof savedName !== 'string' || savedName === 'noise' || savedName === 'empty') return false
  return chosen === 'empty' || (chosen === 'noise' && legacySeed(seed) !== undefined)
}
