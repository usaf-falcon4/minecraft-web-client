import fs from 'node:fs'
import zlib from 'node:zlib'

/**
 * Minimal Anvil region (.mca) reader for ground-truth chunk presence and compressed NBT payloads.
 * Uses Node zlib only (no new dependency). Full NBT parse can use prismarine-nbt when callers need blocks.
 */

export interface RegionChunkLocation {
  x: number
  z: number
  offsetSectors: number
  sectorCount: number
  timestamp: number
}

export interface RegionIndex {
  file: string
  chunks: RegionChunkLocation[]
}

const readUInt24BE = (buf: Buffer, offset: number) => (buf[offset]! << 16) | (buf[offset + 1]! << 8) | buf[offset + 2]!

export const readRegionIndex = (file: string): RegionIndex => {
  const data = fs.readFileSync(file)
  if (data.length < 8192) throw new Error(`region too small: ${file}`)
  const chunks: RegionChunkLocation[] = []
  for (let i = 0; i < 1024; i++) {
    const off = i * 4
    const offsetSectors = readUInt24BE(data, off)
    const sectorCount = data[off + 3]!
    const timestamp = data.readUInt32BE(4096 + off)
    if (offsetSectors === 0 || sectorCount === 0) continue
    const x = i % 32
    const z = Math.floor(i / 32)
    chunks.push({ x, z, offsetSectors, sectorCount, timestamp })
  }
  return { file, chunks }
}

/** Returns decompressed chunk payload bytes (NBT), or null when empty. */
export const readRegionChunkBytes = (file: string, localX: number, localZ: number): Buffer | null => {
  const data = fs.readFileSync(file)
  const i = localX + localZ * 32
  const off = i * 4
  const offsetSectors = readUInt24BE(data, off)
  const sectorCount = data[off + 3]!
  if (offsetSectors === 0 || sectorCount === 0) return null
  const byteOffset = offsetSectors * 4096
  const length = data.readUInt32BE(byteOffset)
  const compression = data[byteOffset + 4]!
  const payload = data.subarray(byteOffset + 5, byteOffset + 4 + length)
  if (compression === 1) return zlib.gunzipSync(payload) // rarely used historically
  if (compression === 2) return zlib.inflateSync(payload)
  if (compression === 3) return Buffer.from(payload)
  throw new Error(`unsupported region compression ${compression}`)
}

export const regionFileName = (regionX: number, regionZ: number) => `r.${regionX}.${regionZ}.mca`

export const chunkToRegion = (chunkX: number, chunkZ: number) => ({
  regionX: Math.floor(chunkX / 32),
  regionZ: Math.floor(chunkZ / 32),
  localX: ((chunkX % 32) + 32) % 32,
  localZ: ((chunkZ % 32) + 32) % 32,
})
