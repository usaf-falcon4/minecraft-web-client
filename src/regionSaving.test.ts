import { randomBytes } from 'crypto'
import { mkdtemp, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import RegionFile from 'prismarine-provider-anvil/src/region'

// patches/prismarine-provider-anvil: the writes of a region file run one after another, and one failed write made every later write to
// that file fail for the rest of the session. Carrying on after a failure also means a failed write must not give up the sectors that
// still hold a chunk.

const SECTOR = 4096

/** A chunk that compresses to about `bytes`: random content does not shrink. Its first byte tells chunks apart. */
const chunkOf = (mark: number, bytes: number) => {
  const content = [...new Int8Array(randomBytes(bytes))]
  content[0] = mark
  return { type: 'compound', name: '', value: { data: { type: 'byteArray', value: content } } }
}
const small = (mark: number) => chunkOf(mark, 100)
const twoSectors = (mark: number) => chunkOf(mark, SECTOR + 100)
const threeSectors = (mark: number) => chunkOf(mark, 2 * SECTOR + 100)
/** a region file stores at most 255 sectors for one chunk */
const oversized = () => chunkOf(0, 256 * SECTOR)

let folder: string
let path: string
const opened: any[] = []

/** `any`: the tests look inside the file object, past what the package's types describe */
const openRegion = async () => {
  const region: any = new (RegionFile as any)(path)
  opened.push(region)
  await region.initialize()
  return region
}

const stored = async (region: any, x: number) => {
  const chunk = await region.read(x, 0)
  return chunk && { mark: chunk.value.data.value[0], length: chunk.value.data.value.length }
}

/** Fails the next write of chunk content (offsets and timestamps are 4 bytes), after storing the first `kept` bytes of it. */
const failNextChunkWrite = (region: any, kept = 0) => {
  const write = region.file.write.bind(region.file)
  let armed = true
  region.file.write = async (buffer: Buffer, offset: number, length: number, position: number) => {
    const isChunk = length > 4 && buffer.some(byte => byte !== 0)
    if (!armed || !isChunk) return write(buffer, offset, length, position)
    armed = false
    if (kept) await write(buffer, offset, kept, position)
    throw new Error('storage is full')
  }
}

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'region-'))
  path = join(folder, 'r.0.0.mca')
})

afterEach(async () => {
  await Promise.all(opened.splice(0).map(async region => region.close().catch(() => {})))
  await rm(folder, { recursive: true, force: true })
})

describe('writing chunks to a region file', () => {
  test('a chunk that can never be written fails alone: the others in the file are written', async () => {
    const region = await openRegion()
    await region.write(0, 0, small(1))

    const results = await Promise.allSettled([
      region.write(0, 0, oversized()),
      region.write(1, 0, small(2))
    ])
    await expect(region.write(0, 0, oversized())).rejects.toThrow('maximum chunk size')
    await region.write(2, 0, small(3))

    expect(results.map(result => result.status)).toEqual(['rejected', 'fulfilled'])
    await region.close()
    const reopened = await openRegion()
    // the chunk that could not be written keeps the copy it had
    expect(await stored(reopened, 0)).toMatchObject({ mark: 1 })
    expect(await stored(reopened, 1)).toMatchObject({ mark: 2 })
    expect(await stored(reopened, 2)).toMatchObject({ mark: 3 })
  })

  test('a chunk that failed to move to the end of the file keeps its old copy, also after later writes', async () => {
    const region = await openRegion()
    await region.write(0, 0, small(1))
    await region.write(1, 0, small(2))

    failNextChunkWrite(region, 100)
    await expect(region.write(0, 0, twoSectors(3))).rejects.toThrow('storage is full')
    // a new chunk takes the first free sector: that must not be the one chunk 0 still uses
    await region.write(2, 0, small(4))

    expect(await stored(region, 0)).toEqual({ mark: 1, length: 100 })
    await region.write(0, 0, twoSectors(5))
    await region.close()
    const reopened = await openRegion()
    expect(await stored(reopened, 0)).toEqual({ mark: 5, length: SECTOR + 100 })
    expect(await stored(reopened, 1)).toMatchObject({ mark: 2 })
    expect(await stored(reopened, 2)).toMatchObject({ mark: 4 })
  })

  test('a chunk that failed to move into a free gap keeps its old copy in the file', async () => {
    const region = await openRegion()
    await region.write(0, 0, threeSectors(1))
    await region.write(1, 0, small(2))
    await region.write(0, 0, small(3)) // leaves free sectors in front of chunk 1
    const sectors = region.sectorFree.length

    failNextChunkWrite(region)
    await expect(region.write(1, 0, twoSectors(4))).rejects.toThrow('storage is full')
    expect(region.sectorFree.length).toBe(sectors) // it was going into the gap, not to the end of the file
    await region.write(2, 0, small(5))

    await region.close()
    const reopened = await openRegion()
    expect(await stored(reopened, 0)).toMatchObject({ mark: 3 })
    expect(await stored(reopened, 1)).toEqual({ mark: 2, length: 100 })
    expect(await stored(reopened, 2)).toMatchObject({ mark: 5 })
  })

  test('sectors a chunk moved out of are used again', async () => {
    const region = await openRegion()
    for (let round = 0; round < 6; round++) {
      // eslint-disable-next-line no-await-in-loop
      await region.write(0, 0, round % 2 ? twoSectors(round) : small(round))
    }

    // two header sectors, and room for one copy of one sector beside one copy of two
    expect(region.sectorFree.length).toBeLessThanOrEqual(2 + 1 + 2)
    expect(await stored(region, 0)).toMatchObject({ mark: 5 })
  })
})
