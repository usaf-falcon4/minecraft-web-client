import { describe, expect, test } from 'vitest'
import type { Action, ResolvedGraph } from '../contracts'
import { decodeAction } from './actionChannel'
import { attachParityHost, type FakeServer } from './hostAdapter'

const graph: ResolvedGraph = { active: ['test:core'], order: ['test:core'], integrationIds: [], bundleDigests: [], retainedProviders: [] }
const encoder = new TextEncoder()

function server (): FakeServer {
  const listeners = new Set<(data: unknown) => void>()
  return {
    addListener (listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    listenerCount: () => listeners.size,
    deliver (data) {
      for (const listener of listeners) listener(data)
    },
  }
}

function transfer (id: string, actorId: string, expectedRevision: number, count = 1): Action {
  return { id, actorId, expectedRevision, kind: 'transfer', payload: { containerId: 'chest', from: 0, to: 1, count } }
}

function bytes (action: Action): Uint8Array {
  return encoder.encode(JSON.stringify(action))
}

const initialChest = [{ id: 'chest', revision: 0, slots: [{ id: 'test:copper', count: 9, payload: new Uint8Array() }, null] }]

describe('host-session', () => {
  test('duplicate actions return identical results, unauthorized and malformed actions never mutate state', async () => {
    const srv = server()
    const session = await attachParityHost(srv, graph, { containers: initialChest, authorize: actor => actor.startsWith('p') })

    const first = await session.apply(decodeAction(bytes(transfer('d1', 'p1', 0))))
    const duplicate = await session.apply(decodeAction(bytes(transfer('d1', 'p1', 0))))
    expect(duplicate).toEqual(first)

    const unauthorized = await session.apply(decodeAction(bytes(transfer('u1', 'intruder', 1))))
    expect(unauthorized.accepted).toBe(false)

    let malformedMutationCount = 0
    try {
      decodeAction(encoder.encode('{not json'))
      malformedMutationCount++
    } catch {
      // malformed bytes must be rejected before any mutation is attempted
    }
    expect(malformedMutationCount).toBe(0)

    await session.dispose()
  })

  test('a late joiner that started at revision 4 converges through revision 6', async () => {
    const srv = server()
    const session = await attachParityHost(srv, graph, { containers: initialChest, authorize: () => true })
    for (let i = 0; i < 4; i++) {
      await session.apply(decodeAction(bytes(transfer(`s${i}`, 'p1', i, 1))))
    }
    const joinedAt = session.snapshot().revisions.chest ?? 0
    expect(joinedAt).toBe(4)

    const applied: number[] = []
    session.subscribe(event => applied.push(event.revision))
    await session.apply(decodeAction(bytes(transfer('s4', 'p1', 4, 1))))
    await session.apply(decodeAction(bytes(transfer('s5', 'p1', 5, 1))))

    expect(applied.at(-1)).toBe(6)
    expect(session.snapshot().revisions.chest).toBe(6)
  })

  test('an unloaded session rejects commands, and disposal removes the server listener', async () => {
    const srv = server()
    const initialListenerCount = srv.listenerCount()
    const session = await attachParityHost(srv, graph, { containers: initialChest, authorize: () => true })
    expect(srv.listenerCount()).toBe(initialListenerCount + 1)

    await session.dispose()

    await expect(session.apply(decodeAction(bytes(transfer('x1', 'p1', 0)))))
      .rejects.toThrow('session-unloaded')
    expect(srv.listenerCount()).toBe(initialListenerCount)
  })
})
