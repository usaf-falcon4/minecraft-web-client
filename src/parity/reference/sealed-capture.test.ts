import { createHash } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import type { Capture } from '../contracts'
import { sealCapture } from '../../../scripts/parity/sealCapture'

const encoder = new TextEncoder()
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

const pages: Record<string, Uint8Array> = {
  'registry/blocks.jsonl': encoder.encode('{"id":"minecraft:stone"}\n'),
  'recipes/press.json': encoder.encode('{"type":"create:pressing"}'),
}

function capture (overrides: Partial<Capture> = {}): Capture {
  return {
    schema: 1,
    source: 'create-guns-boats',
    sourceDigest: sha256(encoder.encode('source')),
    configDigest: sha256(encoder.encode('config')),
    complete: true,
    registry: { 'minecraft:stone': 1 },
    observations: { 'fixture:press-basic': { seed: 20_261_128 } },
    files: Object.fromEntries(Object.entries(pages).map(([path, bytes]) => [path, sha256(bytes)])),
    ...overrides,
  }
}

function reader (source: Record<string, Uint8Array>) {
  const reads: string[] = []
  const readBytes = async (path: string) => {
    reads.push(path)
    const bytes = source[path]
    if (!bytes) throw new Error(`no such page:${path}`)
    return new Uint8Array(bytes)
  }
  return { readBytes, reads }
}

describe('sealed-capture', () => {
  test('a complete capture seals to a digest and lists its fixtures', async () => {
    const { readBytes } = reader(pages)

    const complete = await sealCapture(capture(), readBytes)

    expect(complete.fixtureIds.length).toBeGreaterThan(0)
    expect(complete.digest).toMatch(/^[\da-f]{64}$/)
  })

  test('an incomplete capture or a missing page is refused as incomplete', async () => {
    const { readBytes } = reader(pages)
    await expect(sealCapture(capture({ complete: false }), readBytes)).rejects.toThrow('incomplete-capture')

    const withMissing = capture({ files: { ...capture().files, 'recipes/missing.json': sha256(encoder.encode('x')) } })
    await expect(sealCapture(withMissing, readBytes)).rejects.toThrow('incomplete-capture')
  })

  test('a page whose bytes differ from the recorded digest is refused', async () => {
    const changed = { ...pages, 'recipes/press.json': encoder.encode('{"type":"create:pressing","x":1}') }
    const { readBytes } = reader(changed)

    await expect(sealCapture(capture(), readBytes)).rejects.toThrow('digest-mismatch')
  })

  test('sealing only reads the source; the source bytes are unchanged afterwards', async () => {
    const before = Object.fromEntries(Object.entries(pages).map(([k, v]) => [k, [...v]]))
    const { readBytes, reads } = reader(pages)

    await sealCapture(capture(), readBytes)

    expect(reads.sort()).toEqual(Object.keys(pages).sort())
    expect(Object.fromEntries(Object.entries(pages).map(([k, v]) => [k, [...v]]))).toEqual(before)
  })
})
