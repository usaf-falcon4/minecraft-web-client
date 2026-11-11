// Turns the plain arrays of a built column into the game's chunk format.
// Writing block by block through the chunk's own methods is slow, so whole 16-block-high sections are packed at once.
import { BIOMES, type BiomeDef } from './biomes'
import { AIR, type BlockLookup } from './blocks'
import type { ColumnData } from './column'

// The chunk library has no types for its insides.
type ChunkClass = new (options?: any) => any

export interface BiomeRegistry { biomesByName: Record<string, { id: number } | undefined> }

const bitsFor = (count: number) => 32 - Math.clz32(Math.max(1, count - 1))

/** Packs small numbers into the 64-bit words the game uses, where a value never straddles two words. */
const pack = (words: Uint32Array, values: ArrayLike<number>, count: number, bits: number) => {
  const perWord = Math.floor(64 / bits)
  let word = 0
  let slot = 0
  for (let i = 0; i < count; i++) {
    const value = values[i]
    const shift = slot * bits
    if (shift >= 32) {
      words[word + 1] |= value << (shift - 32)
    } else {
      words[word] |= value << shift
      if (shift + bits > 32) words[word + 1] |= value >>> (32 - shift)
    }
    if (++slot === perWord) {
      slot = 0
      word += 2
    }
  }
}

/** The game's biome number for each of our biomes: the newest name this game version knows. */
export const biomeIds = (registry: BiomeRegistry) => (BIOMES as readonly BiomeDef[]).map(biome => {
  for (const name of biome.vanilla) {
    const known = registry.biomesByName[name]
    if (known) return known.id
  }
  return registry.biomesByName.plains?.id ?? 0
})

export interface ChunkWriterOptions {
  Chunk: ChunkClass
  lookup: BlockLookup
  registry: BiomeRegistry
  minY: number
  worldHeight: number
}

export const createChunkWriter = ({ Chunk, lookup, registry, minY, worldHeight }: ChunkWriterOptions) => {
  const ids = biomeIds(registry)
  const sectionCount = worldHeight >> 4
  /** The section that holds height 0. */
  const firstSection = (0 - minY) >> 4

  // Borrow the building blocks from a chunk the library made itself, so they always match the library in use.
  const probe = new Chunk({ minY, worldHeight })
  const firstBlocks = probe.sections?.[0]
  const fast = Boolean(firstBlocks?.data && probe.biomes?.[0]?.data && probe.skyLightMask && Array.isArray(probe.skyLightSections) && typeof firstBlocks.data.set === 'function')

  /** Slow and simple: used for game versions whose chunks are stored another way, and to check the fast writer. */
  const writeSimply = (data: ColumnData) => {
    const chunk = new Chunk({ minY, worldHeight })
    const position = { x: 0, y: 0, z: 0 }
    const top = Math.min(minY + worldHeight - 1, 255)
    for (let z = 0; z < 16; z++) {
      position.z = z
      for (let x = 0; x < 16; x++) {
        position.x = x
        // One biome for each 4 by 4 patch, taken from the middle of the patch.
        const biome = ids[data.biomes[(((z & 12) | 2) << 4) | (x & 12) | 2]]
        for (let y = minY; y < minY + worldHeight; y++) {
          position.y = y
          chunk.setBiome(position, biome)
          if (y < 0 || y > top) {
            chunk.setSkyLight(position, 15)
            continue
          }
          const index = (y << 8) | (z << 4) | x
          const block = data.blocks[index]
          if (block !== AIR) chunk.setBlockStateId(position, lookup.stateId(block))
          chunk.setSkyLight(position, data.skyLight[index])
        }
      }
    }
    return chunk
  }
  if (!fast) return { write: writeSimply, writeSimply, fast }

  const Section = firstBlocks.constructor
  const BiomeSection = probe.biomes[0].constructor
  const BitArray = probe.skyLightMask.constructor
  const Palette = firstBlocks.data.set(0, 1).constructor
  const { noSizePrefix } = firstBlocks
  const { maxBitsPerBlock } = probe

  const paletteSlot = new Int16Array(1024).fill(-1)
  const cells = new Uint16Array(4096)
  const lights = new Uint8Array(4096)
  const biomeCells = new Uint8Array(64)
  const remembered: number[] = []

  const write = (data: ColumnData) => {
    const sections: any[] = []
    const biomes: any[] = []
    const skyLightSections: any[] = Array.from({ length: sectionCount + 2 }, () => null)
    const skyLightMask = new BitArray({ bitsPerValue: 1, capacity: sectionCount + 2 })

    // Biomes are stored for every 4 by 4 by 4 cube. Ours do not change with height.
    const biomePalette: number[] = []
    for (let cellZ = 0; cellZ < 4; cellZ++) {
      for (let cellX = 0; cellX < 4; cellX++) {
        const id = ids[data.biomes[((cellZ * 4 + 2) << 4) | (cellX * 4 + 2)]]
        let slot = biomePalette.indexOf(id)
        if (slot === -1) slot = biomePalette.push(id) - 1
        for (let cellY = 0; cellY < 4; cellY++) biomeCells[(cellY << 4) | (cellZ << 2) | cellX] = slot
      }
    }
    const biomeBits = bitsFor(biomePalette.length)

    for (let section = 0; section < sectionCount; section++) {
      // Biomes
      if (biomePalette.length === 1) {
        biomes.push(new BiomeSection({ noSizePrefix, singleValue: biomePalette[0] }))
      } else if (biomeBits <= 3) {
        const packed = new BitArray({ bitsPerValue: biomeBits, capacity: 64 })
        pack(packed.data, biomeCells, 64, biomeBits)
        biomes.push(new BiomeSection({ noSizePrefix, data: new Palette({ noSizePrefix, data: packed, palette: [...biomePalette], maxBits: 3, maxBitsPerBlock: probe.maxBitsPerBiome }) }))
      } else {
        // More than eight biomes meet in this chunk, which is rare: let the library work out the storage.
        const biomeSection = new BiomeSection({ noSizePrefix, singleValue: biomePalette[0] })
        const position = { x: 0, y: 0, z: 0 }
        for (let cell = 0; cell < 64; cell++) {
          position.x = cell & 3
          position.z = (cell >> 2) & 3
          position.y = cell >> 4
          biomeSection.set(position, biomePalette[biomeCells[cell]])
        }
        biomes.push(biomeSection)
      }

      // Light: everything outside the built heights is open sky.
      const light = new BitArray({ bitsPerValue: 4, capacity: 4096 })
      skyLightSections[section + 1] = light
      skyLightMask.set(section + 1, 1)
      const firstY = (section - firstSection) << 4
      if (firstY < 0 || firstY > data.top) {
        light.data.fill(0xFF_FF_FF_FF)
        sections.push(new Section({ noSizePrefix, maxBitsPerBlock }))
        continue
      }
      const start = firstY << 8
      pack(light.data, data.skyLight.subarray(start, start + 4096), 4096, 4)

      // Blocks
      const palette: number[] = []
      let solid = 0
      const blocks = data.blocks.subarray(start, start + 4096)
      let last = -1
      let lastSlot = 0
      for (let i = 0; i < 4096; i++) {
        const block = blocks[i]
        if (block !== last) {
          last = block
          lastSlot = block < paletteSlot.length ? paletteSlot[block] : -1
          if (lastSlot === -1) {
            const state = lookup.stateId(block)
            lastSlot = palette.indexOf(state)
            if (lastSlot === -1) lastSlot = palette.push(state) - 1
            if (block < paletteSlot.length) {
              paletteSlot[block] = lastSlot
              remembered.push(block)
            }
          }
        }
        cells[i] = lastSlot
        if (palette[lastSlot] !== 0) solid++
      }
      for (const block of remembered) paletteSlot[block] = -1
      remembered.length = 0

      if (palette.length === 1) {
        sections.push(new Section({ noSizePrefix, maxBitsPerBlock, singleValue: palette[0] }))
        continue
      }
      const bits = Math.max(4, bitsFor(palette.length))
      if (bits <= 8) {
        const packed = new BitArray({ bitsPerValue: bits, capacity: 4096 })
        pack(packed.data, cells, 4096, bits)
        sections.push(new Section({ noSizePrefix, solidBlockCount: solid, data: new Palette({ noSizePrefix, data: packed, palette, maxBits: 8, maxBitsPerBlock }) }))
      } else {
        // More than 256 kinds of block in one section: let the library work out the storage.
        const full = new Section({ noSizePrefix, maxBitsPerBlock })
        const position = { x: 0, y: 0, z: 0 }
        for (let i = 0; i < 4096; i++) {
          if (palette[cells[i]] === 0) continue
          position.x = i & 15
          position.z = (i >> 4) & 15
          position.y = i >> 8
          full.set(position, palette[cells[i]])
        }
        sections.push(full)
      }
    }

    return new Chunk({ minY, worldHeight, sections, biomes, skyLightSections, skyLightMask })
  }

  return { write, writeSimply, fast }
}
