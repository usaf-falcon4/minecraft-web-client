import { describe, expect, test } from 'vitest'
import type { CapabilityReport } from '../contracts'
import { createMemoryCheckpointStore } from './memoryCheckpointStore'
import { preflightWorld, prepareWorld, type WorldSource } from './preflight'

const encoder = new TextEncoder()
const target = { version: '1.21.4', schema: 2 }
const supportedReport: CapabilityReport = {
  id: 'native-world',
  version: '1.21.4',
  supported: true,
  fixtureIds: ['test:fixture'],
  failures: [],
  evidenceDigests: [],
}

function sourceWith (meta: { schema: number; version: string; metadataValid?: boolean; readOnly?: boolean }) {
  const files: Record<string, Uint8Array> = {
    'level.dat': encoder.encode(JSON.stringify(meta)),
    'playerdata/player.dat': encoder.encode('embedded-player'),
    'region/r.0.0.mca': new Uint8Array([0, 255, 7]),
  }
  const writes: string[] = []
  const source: WorldSource = {
    describe: async () => ({
      schema: meta.schema,
      version: meta.version,
      metadataValid: meta.metadataValid ?? true,
      readOnly: meta.readOnly ?? false,
      files,
    }),
  }
  const snapshotOriginal = () => Object.fromEntries(Object.entries(files).map(([k, v]) => [k, [...v]]))
  return { source, files, writes, snapshotOriginal }
}

describe('world-preflight', () => {
  test('a compatible world opens in place after a verified checkpoint, leaving the original untouched', async () => {
    const world = sourceWith({ schema: 2, version: '1.21.4' })
    const before = world.snapshotOriginal()
    const store = createMemoryCheckpointStore({ leaseEpoch: 'e1' })

    const plan = await preflightWorld('saves/world', store, [supportedReport], world.source, target)
    expect(plan.mode).toBe('direct')
    const prepared = await prepareWorld(plan, store, world.source, target, 'e1')

    expect(prepared.openPath).toBe('saves/world')
    expect(prepared.checkpoint.committed).toBe(true)
    expect(world.snapshotOriginal()).toEqual(before)
  })

  test('migration writes only a unique hidden copy, and the original is never mutated', async () => {
    const world = sourceWith({ schema: 1, version: '1.20.1' })
    const before = world.snapshotOriginal()
    const store = createMemoryCheckpointStore({ leaseEpoch: 'e1' })

    const plan = await preflightWorld('saves/world', store, [supportedReport], world.source, target)
    expect(plan.mode).toBe('clone-migrate')
    const prepared = await prepareWorld(plan, store, world.source, target, 'e1')

    expect(prepared.openPath).not.toBe('saves/world')
    expect(prepared.openPath.startsWith('saves/.copies/')).toBe(true)
    expect(world.snapshotOriginal()).toEqual(before)
  })

  test('unknown schema, malformed metadata and unsupported host versions are blocked before any write', async () => {
    const store = createMemoryCheckpointStore({ leaseEpoch: 'e1' })
    const future = sourceWith({ schema: 99, version: '1.21.4' })
    const malformed = sourceWith({ schema: 2, version: '1.21.4', metadataValid: false })
    const unsupported = sourceWith({ schema: 2, version: '1.21.4' })

    expect((await preflightWorld('a', store, [supportedReport], future.source, target)).mode).toBe('blocked')
    expect((await preflightWorld('b', store, [supportedReport], malformed.source, target)).mode).toBe('blocked')
    expect((await preflightWorld('c', store, [], unsupported.source, target)).mode).toBe('blocked')

    const blocked = await preflightWorld('a', store, [supportedReport], future.source, target)
    expect(blocked.reasons).toContain('unknown-schema')
    await expect(prepareWorld(blocked, store, future.source, target, 'e1')).rejects.toThrow('preflight-blocked')
    expect(await store.list('')).toEqual([])
  })

  test('a read-only source is copied and migrated, never written in place', async () => {
    const world = sourceWith({ schema: 1, version: '1.20.1', readOnly: true })
    const before = world.snapshotOriginal()
    const store = createMemoryCheckpointStore({ leaseEpoch: 'e1' })

    const plan = await preflightWorld('zip://world', store, [supportedReport], world.source, target)
    const prepared = await prepareWorld(plan, store, world.source, target, 'e1')

    expect(plan.mode).toBe('clone-migrate')
    expect(prepared.openPath).not.toBe('zip://world')
    expect(world.snapshotOriginal()).toEqual(before)
  })

  test('a quota failure during the copy rejects the open and leaves the original intact', async () => {
    const world = sourceWith({ schema: 1, version: '1.20.1' })
    const before = world.snapshotOriginal()
    const failing = createMemoryCheckpointStore({ leaseEpoch: 'e1', failWriteAt: 2 })

    const plan = await preflightWorld('saves/world', failing, [supportedReport], world.source, target)
    await expect(prepareWorld(plan, failing, world.source, target, 'e1')).rejects.toThrow()
    expect(world.snapshotOriginal()).toEqual(before)
  })

  test('a source changed after the decision is refused by content digest, not by a caller-reported label', async () => {
    const world = sourceWith({ schema: 2, version: '1.21.4' })
    const store = createMemoryCheckpointStore({ leaseEpoch: 'e1' })
    const plan = await preflightWorld('saves/world', store, [supportedReport], world.source, target)

    world.files['region/r.0.0.mca'] = new Uint8Array([9, 9, 9])

    await expect(prepareWorld(plan, store, world.source, target, 'e1')).rejects.toThrow('source-changed')
    expect(await store.list('')).toEqual([])
  })

  test('preparation writes nothing under the original world path', async () => {
    const world = sourceWith({ schema: 1, version: '1.20.1' })
    const store = createMemoryCheckpointStore({ leaseEpoch: 'e1' })
    const plan = await preflightWorld('saves/world', store, [supportedReport], world.source, target)

    await prepareWorld(plan, store, world.source, target, 'e1')

    expect(await store.list('saves/world')).toEqual([])
    expect((await store.list('saves/.copies/')).length).toBeGreaterThan(0)
  })
})
