import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { planDedicatedServer, planGameTestServer } from './gameTestRunner'
import { buildReferenceLock, verifyReferenceLock } from './referenceLock'
import { chunkToRegion, readRegionChunkBytes, readRegionIndex, regionFileName } from './regionRead'
import { planVanillaOracle } from './vanillaOracle'

const temps: string[] = []
const tmp = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'worldresearch-'))
  temps.push(dir)
  return dir
}
afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('referenceLock', () => {
  it('hashes artifacts and verifies them', () => {
    const dir = tmp()
    const jar = path.join(dir, 'server.jar')
    fs.writeFileSync(jar, 'fake-jar')
    const lock = buildReferenceLock({ target: 'vanilla-1.21.4', artifacts: { serverJar: jar } })
    expect(lock.artifacts.serverJar?.sha256).toBe(createHash('sha256').update('fake-jar').digest('hex'))
    expect(verifyReferenceLock(lock)).toEqual([])
    fs.writeFileSync(jar, 'changed')
    expect(verifyReferenceLock(lock).length).toBe(1)
  })
})

describe('regionRead', () => {
  it('indexes and decompresses a synthetic region chunk', () => {
    const dir = tmp()
    const file = path.join(dir, regionFileName(0, 0))
    const header = Buffer.alloc(8192)
    // chunk 0,0 at sector 2, 1 sector
    header[0] = 0
    header[1] = 0
    header[2] = 2
    header[3] = 1
    const nbt = Buffer.from([0x0a, 0x00, 0x00, 0x00]) // empty compound-ish
    const compressed = zlib.deflateSync(nbt)
    const sector = Buffer.alloc(4096)
    sector.writeUInt32BE(compressed.length + 1, 0)
    sector[4] = 2 // zlib
    compressed.copy(sector, 5)
    // Sectors 0–1 are the 8 KiB header; chunk payload begins at sector 2 (byte 8192).
    fs.writeFileSync(file, Buffer.concat([header, sector]))

    const index = readRegionIndex(file)
    expect(index.chunks).toEqual([expect.objectContaining({ x: 0, z: 0, offsetSectors: 2 })])
    const bytes = readRegionChunkBytes(file, 0, 0)
    expect(bytes?.equals(nbt)).toBe(true)
    expect(chunkToRegion(33, -1)).toEqual({ regionX: 1, regionZ: -1, localX: 1, localZ: 31 })
  })
})

describe('oracle plans', () => {
  it('builds vanilla and gametest plans without executing', () => {
    const dir = tmp()
    const java = process.execPath
    const jar = path.join(dir, 'server.jar')
    fs.writeFileSync(jar, 'x')
    const vanilla = planVanillaOracle({ javaExe: java, serverJar: jar, workDir: path.join(dir, 'work') })
    expect(vanilla.dataGenArgs).toContain('--reports')
    const gt = planGameTestServer({ gradlew: 'gradlew.bat', modProjectDir: dir })
    expect(gt.kind).toBe('runGameTestServer')
    const ded = planDedicatedServer({ javaExe: java, serverJar: jar, workDir: path.join(dir, 'ded') })
    expect(fs.existsSync(path.join(dir, 'ded', 'eula.txt'))).toBe(true)
    expect(ded.command.at(-1)).toBe('nogui')
  })
})
