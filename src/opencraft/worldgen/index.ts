// The OpenCraft world generator in the shape the single-player server expects:
// give it the world's options once, then ask it for chunks.
import PrismarineChunk from 'prismarine-chunk'
import PrismarineRegistry from 'prismarine-registry'
import { BlockLookup, type BlockRegistry } from './blocks'
import { createChunkWriter, type BiomeRegistry } from './chunkWriter'
import { ColumnBuilder } from './column'
import { toSeedNumber } from './noise'

/** The name saved in a world's level file, and offered when a world is created. */
export const OPENCRAFT_GENERATOR = 'opencraft'

export interface GenerationOptions {
  version: string
  seed?: unknown
  minY?: number
  worldHeight?: number
}

export interface OpenCraftGenerator {
  (chunkX: number, chunkZ: number): unknown
  /** The world behind the chunks: land shape, biomes and military sites. Missing when an older game version fell back to the old generator. */
  openCraft?: ColumnBuilder
}

/** Game versions before 1.18 store chunks another way; those keep the old generator. */
export const supportsOpenCraftWorld = (version: string) => {
  const registry = PrismarineRegistry(version) as unknown as { supportFeature: (feature: string) => boolean }
  return registry.supportFeature('tallWorld')
}

export const openCraftGeneration = (fallback: (options: GenerationOptions) => OpenCraftGenerator) => (options: GenerationOptions): OpenCraftGenerator => {
  const { version } = options
  if (!supportsOpenCraftWorld(version)) return fallback(options)
  const registry = PrismarineRegistry(version) as unknown as BlockRegistry & BiomeRegistry
  const lookup = new BlockLookup(registry)
  const builder = new ColumnBuilder(toSeedNumber(options.seed ?? 0), block => lookup.lightFilter(block))
  const writer = createChunkWriter({
    Chunk: PrismarineChunk(version) as unknown as new (options?: unknown) => unknown,
    lookup,
    registry,
    minY: options.minY ?? -64,
    worldHeight: options.worldHeight ?? 384,
  })
  if (!writer.fast) return fallback(options)
  const generate: OpenCraftGenerator = (chunkX, chunkZ) => writer.write(builder.build(chunkX, chunkZ))
  generate.openCraft = builder
  return generate
}
