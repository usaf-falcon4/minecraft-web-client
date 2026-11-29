import { describe, expect, test } from 'vitest'
import { buildSourcePacket } from '../../../scripts/parity/sourcePacket'

const encoder = new TextEncoder()

function fixtureReader (files: Record<string, string>) {
  const calls: string[] = []
  const readBytes = async (path: string) => {
    calls.push(path)
    const value = files[path]
    if (value === undefined) throw new Error(`missing:${path}`)
    return encoder.encode(value)
  }
  return { readBytes, calls }
}

describe('source-packet', () => {
  test('digest is independent of input order and sorted file keys are stable', async () => {
    const data = { 'a': 'alpha', 'b': 'beta' }
    const first = await buildSourcePacket(['a', 'b'], fixtureReader(data).readBytes)
    const reordered = await buildSourcePacket(['b', 'a'], fixtureReader(data).readBytes)

    expect(first.digest).toBe(reordered.digest)
    expect(Object.keys(first.files)).toEqual(['a', 'b'])
    expect(first.digest).toMatch(/^[\da-f]{64}$/)
  })

  test('changing one byte changes the digest', async () => {
    const original = await buildSourcePacket(['a', 'b'], fixtureReader({ a: 'alpha', b: 'beta' }).readBytes)
    const changed = await buildSourcePacket(['a', 'b'], fixtureReader({ a: 'alpha', b: 'betA' }).readBytes)

    expect(changed.digest).not.toBe(original.digest)
    expect(changed.files.a).toBe(original.files.a)
    expect(changed.files.b).not.toBe(original.files.b)
  })

  test('reads only through the supplied reader and never writes', async () => {
    const reader = fixtureReader({ 'dir/spaced name ü.json': '{}' })
    const packet = await buildSourcePacket(['dir/spaced name ü.json'], reader.readBytes)

    expect(reader.calls).toEqual(['dir/spaced name ü.json'])
    expect(Object.keys(packet.files)).toEqual(['dir/spaced name ü.json'])
  })

  test('rejects duplicate, traversal and absolute paths before reading', async () => {
    const reader = fixtureReader({ a: 'alpha' })

    await expect(buildSourcePacket(['a', 'a'], reader.readBytes)).rejects.toThrow('duplicate-path')
    await expect(buildSourcePacket(['../a'], reader.readBytes)).rejects.toThrow('invalid-path')
    await expect(buildSourcePacket(['/a'], reader.readBytes)).rejects.toThrow('invalid-path')
    expect(reader.calls).toEqual([])
  })

  test('normalizes backslashes and rejects empty, dot and control-character segments', async () => {
    const reader = fixtureReader({ 'dir/a.json': '{}' })
    const normalized = await buildSourcePacket(['dir\\a.json'], reader.readBytes)
    expect(Object.keys(normalized.files)).toEqual(['dir/a.json'])

    await expect(buildSourcePacket(['dir//a'], reader.readBytes)).rejects.toThrow('invalid-path')
    await expect(buildSourcePacket(['./a'], reader.readBytes)).rejects.toThrow('invalid-path')
    await expect(buildSourcePacket(['a\tb'], reader.readBytes)).rejects.toThrow('invalid-path')
    await expect(buildSourcePacket(['a\nb'], reader.readBytes)).rejects.toThrow('invalid-path')
    expect(reader.calls).toEqual(['dir/a.json'])
  })

  test('keeps a __proto__ path as an own entry in files and in the digest', async () => {
    // JSON.parse creates a real "__proto__" key; an object literal would set the prototype instead.
    const data: Record<string, string> = JSON.parse('{"__proto__":"x","b":"y"}')
    const packet = await buildSourcePacket(['__proto__', 'b'], fixtureReader(data).readBytes)

    expect(Object.keys(packet.files)).toEqual(['__proto__', 'b'])
    expect(Object.getPrototypeOf(packet.files)).toBe(Object.prototype)
  })
})
