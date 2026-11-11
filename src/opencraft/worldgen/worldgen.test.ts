import { describe, expect, it } from 'vitest'
import ChunkLoader from 'prismarine-chunk'
import MinecraftData from 'minecraft-data'
import { BIOMES } from './biomes'
import { AIR, BlockLookup, blockCode, blockName, stateWithProperties } from './blocks'
import { createChunkWriter } from './chunkWriter'
import { ColumnBuilder } from './column'
import { SITE_CELL, Sites } from './sites'
import { SEA_LEVEL, Terrain } from './terrain'
import { openCraftGeneration } from './index'

const builderFor = (seed: number, version = '1.18.2') => {
  const lookup = new BlockLookup(MinecraftData(version) as any)
  return { lookup, builder: new ColumnBuilder(seed, block => lookup.lightFilter(block)) }
}

const copy = (builder: ColumnBuilder, chunkX: number, chunkZ: number) => {
  const data = builder.build(chunkX, chunkZ)
  return { blocks: new Uint16Array(data.blocks), skyLight: new Uint8Array(data.skyLight), biomes: new Uint8Array(data.biomes), ground: new Int16Array(data.ground), top: data.top }
}

const WATER = blockCode('water')
const names = (pattern: RegExp) => (block: number) => pattern.test(blockName(block))
const falls = names(/^(sand|red_sand|gravel)$/)
const trunk = names(/_log(\[|$)/)
const leaves = names(/_leaves$/)

describe('OpenCraft world generator', () => {
  it('builds the same chunk from the same seed, whatever was built before', () => {
    const first = builderFor(4242).builder
    const second = builderFor(4242).builder
    const other = builderFor(4243).builder
    const wanted = copy(first, 3, -7)
    for (const [x, z] of [[0, 0], [40, 2], [-9, 15], [3, -6]]) second.build(x, z)
    const again = copy(second, 3, -7)
    expect(again.blocks).toEqual(wanted.blocks)
    expect(again.skyLight).toEqual(wanted.skyLight)
    expect(again.biomes).toEqual(wanted.biomes)
    expect(copy(other, 3, -7).blocks).not.toEqual(wanted.blocks)
  })

  it('keeps the basic rules of the world in every chunk', () => {
    const { builder } = builderFor(99)
    for (let chunkX = -6; chunkX < 6; chunkX++) {
      for (let chunkZ = -6; chunkZ < 6; chunkZ++) {
        const { blocks, skyLight, ground, top } = builder.build(chunkX * 7, chunkZ * 5)
        for (let column = 0; column < 256; column++) {
          expect(blockName(blocks[column])).toBe('bedrock')
          for (let y = 1; y <= top; y++) {
            const index = (y << 8) | column
            const block = blocks[index]
            if (block === WATER) expect(y).toBeLessThanOrEqual(SEA_LEVEL)
            // Nothing that would fall hangs over a hole.
            if (falls(block)) expect(blocks[index - 256]).not.toBe(AIR)
            expect(skyLight[index]).toBeGreaterThanOrEqual(5)
          }
          // Open sky above the highest block.
          expect(skyLight[(Math.min(255, top + 1) << 8) | column]).toBe(15)
          expect(ground[column]).toBeGreaterThan(0)
        }
      }
    }
  })

  it('grows whole trees across chunk borders', () => {
    const { builder } = builderFor(31_337)
    // Find a stretch of forest that is wide enough for trees on both sides of a border.
    const forest = BIOMES.findIndex(biome => biome.key === 'forest')
    let found: [number, number] | undefined
    for (let step = 0; step < 4000 && !found; step++) {
      const x = (step % 63) * 48 - 1500
      const z = Math.floor(step / 63) * 48 - 1500
      if ([-40, -20, 0, 20, 40].every(shift => builder.terrain.sample(x + shift, z).biome === forest && builder.terrain.sample(x, z + shift).biome === forest)) found = [x >> 4, z >> 4]
    }
    expect(found).toBeDefined()
    const [chunkX, chunkZ] = found!
    const west = copy(builder, chunkX, chunkZ)
    const east = copy(builder, chunkX + 1, chunkZ)

    // Every leaf on the west side of the border must belong to a tree: a trunk or more leaves next to it,
    // counting the blocks just across the border.
    let borderLeaves = 0
    let loose = 0
    for (let y = 1; y < 255; y++) {
      for (let z = 1; z < 15; z++) {
        const index = (y << 8) | (z << 4) | 15
        if (!leaves(west.blocks[index])) continue
        borderLeaves++
        const around = [west.blocks[index - 1], east.blocks[index - 15], west.blocks[index - 16], west.blocks[index + 16], west.blocks[index - 256], west.blocks[index + 256]]
        if (!around.some(block => leaves(block) || trunk(block))) loose++
      }
    }
    expect(borderLeaves).toBeGreaterThan(0)
    expect(loose).toBe(0)

    // And a tree whose trunk stands right at the border hangs leaves into the next chunk.
    let crossing = 0
    for (let y = 1; y < 255; y++) {
      for (let z = 0; z < 16; z++) {
        if (leaves(west.blocks[(y << 8) | (z << 4) | 15]) && leaves(east.blocks[(y << 8) | (z << 4)])) crossing++
      }
    }
    expect(crossing).toBeGreaterThan(0)
  })

  it.each(['1.18.2', '1.19.4', '1.20.4', '1.21.4'])('writes the same chunk the slow, simple way and the fast way (%s)', version => {
    const mcData = MinecraftData(version) as any
    const { lookup, builder } = builderFor(2024, version)
    const writer = createChunkWriter({ Chunk: ChunkLoader(version) as any, lookup, registry: mcData, minY: -64, worldHeight: 384 })
    expect(writer.fast).toBe(true)
    for (const [chunkX, chunkZ] of [[0, 0], [-55, 41], [90, 90]]) {
      const data = builder.build(chunkX, chunkZ)
      const quick = writer.write(data)
      const simple = writer.writeSimply(data)
      // The two store their block lists in a different order, so compare what they hold, block by block.
      const position = { x: 0, y: 0, z: 0 }
      let different = 0
      for (position.y = -64; position.y < 320; position.y++) {
        for (position.z = 0; position.z < 16; position.z++) {
          for (position.x = 0; position.x < 16; position.x++) {
            if (quick.getBlockStateId(position) !== simple.getBlockStateId(position) || quick.getSkyLight(position) !== simple.getSkyLight(position) || quick.getBiome(position) !== simple.getBiome(position)) different++
          }
        }
      }
      expect(different).toBe(0)
      expect(quick.dumpLight()).toEqual(simple.dumpLight())
      for (let section = 0; section < 24; section++) expect(quick.sections[section].solidBlockCount).toBe(simple.sections[section].solidBlockCount)
      // Reading back gives the blocks that were built.
      for (let i = 0; i < 400; i++) {
        position.x = (i * 7) & 15
        position.z = (i * 13) & 15
        position.y = (i * 37) % (data.top + 2)
        const index = (position.y << 8) | (position.z << 4) | position.x
        expect(quick.getBlockStateId(position)).toBe(lookup.stateId(data.blocks[index]))
        expect(quick.getSkyLight(position)).toBe(data.skyLight[index])
      }
      // The packet the server sends can be read back by the game.
      const reread = new (ChunkLoader(version) as any)({ minY: -64, worldHeight: 384 })
      reread.load(quick.dump())
      for (let i = 0; i < 400; i++) {
        position.x = (i * 5) & 15
        position.z = (i * 11) & 15
        position.y = (i * 29) % (data.top + 2)
        expect(reread.getBlockStateId(position)).toBe(quick.getBlockStateId(position))
        expect(reread.getBiome(position)).toBe(quick.getBiome(position))
      }
      // The chunk survives being sent to the renderer and back.
      const restored = (ChunkLoader(version) as any).fromJson(quick.toJson())
      expect(Buffer.compare(restored.dump(), quick.dump())).toBe(0)
    }
  })

  it('finds a block for every name in every supported game version', () => {
    for (const version of ['1.18.2', '1.20.4', '1.21.4']) {
      const mcData = MinecraftData(version) as any
      const { lookup, builder } = builderFor(7, version)
      for (let i = 0; i < 40; i++) builder.build(i * 31 - 600, i * 17 - 300)
      const missing: string[] = []
      for (let block = 1; blockName(block) !== undefined; block++) {
        const name = blockName(block)
        const state = lookup.stateId(block)
        if (state === 0 && !['pink_petals', 'moss_carpet'].includes(name)) missing.push(name)
        if (state !== 0) expect(mcData.blocksByStateId[state]).toBeDefined()
      }
      expect(missing).toEqual([])
    }
  })

  it('reads block properties into the right state', () => {
    const mcData = MinecraftData('1.18.2') as any
    const log = mcData.blocksByName.oak_log
    expect(stateWithProperties(log, { axis: 'x' })).toBe(log.minStateId)
    expect(stateWithProperties(log, { axis: 'z' })).toBe(log.minStateId + 2)
    const grass = mcData.blocksByName.grass_block
    expect(stateWithProperties(grass, { snowy: 'true' })).toBe(grass.minStateId)
    expect(stateWithProperties(grass, {})).toBe(grass.defaultState)
  })

  it('places military sites the same way every time, and keeps enemies away from the first spawn', () => {
    const first = new Sites(new Terrain(555))
    const second = new Sites(new Terrain(555))
    let count = 0
    for (let cellX = -12; cellX < 12; cellX++) {
      for (let cellZ = -12; cellZ < 12; cellZ++) {
        const site = first.inCell(cellX, cellZ)
        expect(second.inCell(cellX, cellZ)).toEqual(site)
        if (!site) continue
        count++
        expect(Math.floor(site.x / SITE_CELL)).toBe(cellX)
        expect(Math.floor((site.x - site.radius) / SITE_CELL)).toBe(cellX)
        expect(Math.floor((site.x + site.radius) / SITE_CELL)).toBe(cellX)
        expect(site.y).toBeGreaterThan(SEA_LEVEL)
        if (site.side === 'enemy') expect(Math.hypot(site.x, site.z)).toBeGreaterThanOrEqual(120)
        expect(first.plan(site).blocks.length % 5).toBe(0)
      }
    }
    expect(count).toBeGreaterThan(60)
  })

  it('starts new players on dry, open ground', () => {
    for (const seed of [1, 2, 3, 12_345, -99]) {
      const { builder } = builderFor(seed)
      const spawn = builder.findSpawn()
      expect(spawn.y).toBeGreaterThan(SEA_LEVEL)
      expect(Math.hypot(spawn.x, spawn.z)).toBeLessThan(330)
      const data = builder.build(spawn.x >> 4, spawn.z >> 4)
      const column = ((spawn.z & 15) << 4) | (spawn.x & 15)
      expect(data.blocks[((spawn.y - 1) << 8) | column]).not.toBe(AIR)
      expect(data.blocks[((spawn.y + 1) << 8) | column]).toBe(AIR)
      // Open ground: nothing close by stands more than a step above or below.
      for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
        expect(Math.abs(builder.terrain.sample(spawn.x + dx, spawn.z + dz).height - (spawn.y - 1))).toBeLessThanOrEqual(1)
      }
    }
  })

  it('makes chunks for the server, fast enough to keep the game smooth', () => {
    const generate = openCraftGeneration(() => { throw new Error('unexpected fallback') })({ version: '1.18.2', seed: 'opencraft', minY: -64, worldHeight: 384 })
    expect(generate.openCraft).toBeDefined()
    for (let i = 0; i < 40; i++) generate(i, 200)
    const started = performance.now()
    for (let x = 0; x < 12; x++) {
      for (let z = 0; z < 12; z++) generate(x - 6, z - 6)
    }
    const each = (performance.now() - started) / 144
    // Measured at about 2 ms; the wide margin only catches a real slowdown.
    expect(each).toBeLessThan(12)
    const chunk = generate(0, 0) as any
    expect(chunk.getBlockStateId({ x: 0, y: 0, z: 0 })).toBe((MinecraftData('1.18.2') as any).blocksByName.bedrock.defaultState)
  })

  it('leaves older game versions to the old generator', () => {
    const old = () => 'old chunk'
    const generate = openCraftGeneration(() => old)({ version: '1.16.5', seed: 1 })
    expect(generate).toBe(old)
  })
})
