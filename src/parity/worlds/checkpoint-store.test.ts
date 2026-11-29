import { describe, expect, test } from 'vitest'
import type { ResolvedGraph, WorldSnapshot } from '../contracts'
import { commitCheckpoint, recoverCheckpoint } from './checkpointStore'
import { createMemoryCheckpointStore } from './memoryCheckpointStore'
import { createProviderRegistry } from './providerRegistry'

const graph: ResolvedGraph = { active: ['test:core'], order: ['test:core'], integrationIds: [], bundleDigests: [], retainedProviders: [] }
const providers = ['test:overworld', 'test:nether', 'test:player', 'test:entities']

function snapshot (generation: string, marker: number): WorldSnapshot {
  return {
    schema: 1,
    generation,
    baseVersion: '1.0.0',
    graph,
    moduleVersions: { 'test:core': '1.0.0' },
    providerBytes: {
      'test:overworld': new Uint8Array([marker, 1]),
      'test:nether': new Uint8Array([marker, 2]),
      'test:player': new Uint8Array([marker, 3]),
      'test:entities': new Uint8Array([marker, 4]),
    },
    opaqueBytes: { 'test:unknown': new Uint8Array([0, 255, 7]) },
  }
}

function registry () {
  const reg = createProviderRegistry()
  for (const id of providers) reg.register(id)
  return reg
}

describe('checkpoint-store', () => {
  test('commits a complete generation and recovers it through a fresh store instance, keeping unknown bytes', async () => {
    const disk = createMemoryCheckpointStore({ leaseEpoch: 'epoch-1' })
    const reg = registry()
    const first = snapshot('gen-1', 1)

    await commitCheckpoint('world', first, disk, reg, 'epoch-1')

    const recovered = await recoverCheckpoint('world', createMemoryCheckpointStore({ leaseEpoch: 'epoch-1', disk }))
    expect(recovered.opaqueBytes['test:unknown']).toEqual(new Uint8Array([0, 255, 7]))
    expect(Object.keys(recovered.providerBytes).sort()).toEqual([...providers].sort())
    expect(recovered.generation).toBe('gen-1')
    expect(recovered.providerBytes['test:nether']).toEqual(new Uint8Array([1, 2]))
  })

  test('a failed write at any boundary leaves the last committed generation as the only visible one', async () => {
    const disk = createMemoryCheckpointStore({ leaseEpoch: 'epoch-1' })
    const reg = registry()
    await commitCheckpoint('world', snapshot('gen-1', 1), disk, reg, 'epoch-1')

    // A generation writes 4 providers + 1 opaque + manifest = 6 files; fail each in turn.
    for (let failAt = 1; failAt <= 6; failAt++) {
      const failing = createMemoryCheckpointStore({ leaseEpoch: 'epoch-1', disk, failWriteAt: failAt })
      await expect(commitCheckpoint('world', snapshot(`gen-${failAt + 1}`, 9), failing, reg, 'epoch-1'))
        .rejects.toThrow()
      const recovered = await recoverCheckpoint('world', createMemoryCheckpointStore({ leaseEpoch: 'epoch-1', disk }))
      expect(recovered.generation).toBe('gen-1')
      expect(recovered.providerBytes['test:overworld']).toEqual(new Uint8Array([1, 1]))
    }
  })

  test('a publish that loses the pointer race is rejected and recovery still returns the prior generation', async () => {
    const disk = createMemoryCheckpointStore({ leaseEpoch: 'epoch-1' })
    const reg = registry()
    await commitCheckpoint('world', snapshot('gen-1', 1), disk, reg, 'epoch-1')

    // The lease moves to a new holder; the old holder's epoch must no longer publish.
    disk.takeover('epoch-2')
    const stale = createMemoryCheckpointStore({ leaseEpoch: 'epoch-1', disk })
    await expect(commitCheckpoint('world', snapshot('gen-2', 5), stale, reg, 'epoch-1'))
      .rejects.toThrow('publish-conflict')

    const recovered = await recoverCheckpoint('world', createMemoryCheckpointStore({ leaseEpoch: 'epoch-1', disk }))
    expect(recovered.generation).toBe('gen-1')
    expect(recovered.providerBytes['test:overworld']).toEqual(new Uint8Array([1, 1]))
  })

  test('a generation id that already has files is refused and never overwrites the visible generation', async () => {
    const disk = createMemoryCheckpointStore({ leaseEpoch: 'epoch-1' })
    const reg = registry()
    await commitCheckpoint('world', snapshot('gen-1', 1), disk, reg, 'epoch-1')

    await expect(commitCheckpoint('world', snapshot('gen-1', 7), disk, reg, 'epoch-1'))
      .rejects.toThrow('generation-exists')

    const recovered = await recoverCheckpoint('world', disk)
    expect(recovered.providerBytes['test:overworld']).toEqual(new Uint8Array([1, 1]))
  })

  test('a publish that fails before the pointer is written leaves the prior generation visible', async () => {
    const disk = createMemoryCheckpointStore({ leaseEpoch: 'epoch-1' })
    const reg = registry()
    await commitCheckpoint('world', snapshot('gen-1', 1), disk, reg, 'epoch-1')

    const failing = createMemoryCheckpointStore({ leaseEpoch: 'epoch-1', disk, failPublishAt: 1 })
    await expect(commitCheckpoint('world', snapshot('gen-2', 5), failing, reg, 'epoch-1'))
      .rejects.toThrow('publish-failed')

    const recovered = await recoverCheckpoint('world', disk)
    expect(recovered.generation).toBe('gen-1')
  })

  test('a non-missing pointer read error is surfaced, not reported as no checkpoint', async () => {
    const disk = createMemoryCheckpointStore({ leaseEpoch: 'epoch-1' })
    await commitCheckpoint('world', snapshot('gen-1', 1), disk, registry(), 'epoch-1')
    const broken = { ...disk, async read () { throw new Error('io-error') } }

    await expect(recoverCheckpoint('world', broken)).rejects.toThrow('io-error')
  })

  test('tampered bytes fail digest verification instead of loading', async () => {
    const disk = createMemoryCheckpointStore({ leaseEpoch: 'epoch-1' })
    await commitCheckpoint('world', snapshot('gen-1', 1), disk, registry(), 'epoch-1')

    disk.corrupt('world/gen/gen-1/providers/test%3Anether')

    await expect(recoverCheckpoint('world', createMemoryCheckpointStore({ leaseEpoch: 'epoch-1', disk })))
      .rejects.toThrow('digest-mismatch')
  })

  test('refuses to commit a snapshot whose provider set does not match the registry', async () => {
    const disk = createMemoryCheckpointStore({ leaseEpoch: 'epoch-1' })
    const partial = createProviderRegistry()
    partial.register('test:overworld')

    await expect(commitCheckpoint('world', snapshot('gen-1', 1), disk, partial, 'epoch-1'))
      .rejects.toThrow('provider-set-mismatch')
  })
})
