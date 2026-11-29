import { describe, expect, test } from 'vitest'
import type { Action, ContainerState } from '../contracts'
import { createContainerAuthority } from './containers'

const empty = new Uint8Array()

function initial (): ContainerState[] {
  return [{ id: 'chest', revision: 0, slots: [{ id: 'test:copper', count: 7, payload: empty }, null] }]
}

function counts (state: ContainerState) {
  return state.slots.map(stack => stack?.count ?? 0)
}

function transfer (id: string, expectedRevision: number, count: number, actorId = 'player', from = 0, to = 1): Action {
  return { id, actorId, expectedRevision, kind: 'transfer', payload: { containerId: 'chest', from, to, count } }
}

const allowPlayer = (actorId: string) => actorId === 'player'

describe('container-transactions', () => {
  test('applies one transfer, replays it idempotently, and rejects stale, invalid and unauthorized actions without mutation', () => {
    const authority = createContainerAuthority(initial(), { authorize: allowPlayer })

    const first = authority.apply(transfer('a1', 0, 3))
    expect(first.accepted).toBe(true)
    expect(counts(authority.read('chest'))).toEqual([4, 3])
    expect(authority.read('chest').revision).toBe(1)

    const replay = authority.apply(transfer('a1', 0, 3))
    expect(replay).toEqual(first)
    expect(counts(authority.read('chest'))).toEqual([4, 3])

    const stale = authority.apply(transfer('a2', 0, 1))
    expect(stale.accepted).toBe(false)
    expect(stale.reason).toBe('stale-revision')
    expect(stale.events).toEqual([])

    const negative = authority.apply(transfer('a3', 1, -1))
    expect(negative.reason).toBe('invalid-count')

    const fractional = authority.apply(transfer('a4', 1, 1.5))
    expect(fractional.reason).toBe('invalid-count')

    const intruder = authority.apply(transfer('a5', 1, 1, 'intruder'))
    expect(intruder.accepted).toBe(false)
    expect(intruder.reason).toBe('unauthorized')

    const after = authority.read('chest')
    expect(after.revision).toBe(1)
    expect(counts(after).reduce((sum, n) => sum + n, 0)).toBe(7)
  })

  test('denies by default when no authorization policy is supplied', () => {
    const authority = createContainerAuthority(initial())

    const result = authority.apply(transfer('d1', 0, 3))

    expect(result.reason).toBe('unauthorized')
    expect(counts(authority.read('chest'))).toEqual([7, 0])
  })

  test('rejects a transfer into a blocked slot without mutating either slot', () => {
    const authority = createContainerAuthority(initial(), { authorize: allowPlayer, blockedSlots: { chest: [1] } })

    const blocked = authority.apply(transfer('b1', 0, 3))

    expect(blocked.accepted).toBe(false)
    expect(blocked.reason).toBe('blocked-slot')
    expect(counts(authority.read('chest'))).toEqual([7, 0])
  })

  test('does not move more than the destination stack limit allows', () => {
    const authority = createContainerAuthority(
      [{ id: 'chest', revision: 0, slots: [{ id: 'test:copper', count: 4, payload: empty }, { id: 'test:copper', count: 2, payload: empty }] }],
      { maxStack: 4, authorize: allowPlayer },
    )

    const over = authority.apply(transfer('c1', 0, 3))

    expect(over.accepted).toBe(false)
    expect(over.reason).toBe('capacity')
    expect(counts(authority.read('chest'))).toEqual([4, 2])
  })

  test('rejects non-finite counts, and an initial stack whose count is not a safe integer', () => {
    const authority = createContainerAuthority(initial(), { authorize: allowPlayer })

    expect(authority.apply(transfer('n1', 0, Number.NaN)).reason).toBe('invalid-count')
    expect(authority.apply(transfer('n2', 0, Number.POSITIVE_INFINITY)).reason).toBe('invalid-count')
    expect(counts(authority.read('chest'))).toEqual([7, 0])

    expect(() => createContainerAuthority(
      [{ id: 'chest', revision: 0, slots: [{ id: 'test:copper', count: Number.POSITIVE_INFINITY, payload: empty }, null] }],
      { authorize: allowPlayer },
    )).toThrow('invalid-stack')
  })

  test('rejects insufficient source, out-of-range slots, and merges across different items or payloads', () => {
    const authority = createContainerAuthority(
      [{ id: 'chest', revision: 0, slots: [
        { id: 'test:copper', count: 2, payload: new Uint8Array([1]) },
        { id: 'test:iron', count: 1, payload: new Uint8Array([1]) },
        { id: 'test:copper', count: 1, payload: new Uint8Array([2]) },
      ] }],
      { authorize: allowPlayer },
    )

    expect(authority.apply(transfer('i1', 0, 5, 'player', 0, 2)).reason).toBe('insufficient')
    expect(authority.apply(transfer('s1', 0, 1, 'player', 0, 9)).reason).toBe('invalid-slot')
    expect(authority.apply(transfer('x1', 0, 1, 'player', 0, 0)).reason).toBe('invalid-slot')
    expect(authority.apply(transfer('m1', 0, 1, 'player', 0, 1)).reason).toBe('slot-mismatch')
    expect(authority.apply(transfer('m2', 0, 1, 'player', 0, 2)).reason).toBe('slot-mismatch')
    expect(authority.read('chest').revision).toBe(0)
  })

  test('reusing an action ID with different content is a conflict that never applies', () => {
    const authority = createContainerAuthority(initial(), { authorize: allowPlayer })
    const original = authority.apply(transfer('a1', 0, 3))

    const conflicting = authority.apply(transfer('a1', 1, 1))

    expect(conflicting.accepted).toBe(false)
    expect(conflicting.reason).toBe('idempotency-conflict')
    expect(counts(authority.read('chest'))).toEqual([4, 3])
    expect(authority.apply(transfer('a1', 0, 3))).toEqual(original)
  })

  test('returned results and read snapshots are copies that cannot alter authority state or replays', () => {
    const payload = new Uint8Array([5])
    const authority = createContainerAuthority(
      [{ id: 'chest', revision: 0, slots: [{ id: 'test:copper', count: 7, payload }, null] }],
      { authorize: allowPlayer },
    )
    payload[0] = 9 // mutation of the caller's buffer after construction

    const result = authority.apply(transfer('a1', 0, 3))
    result.accepted = false
    result.events.length = 0

    const snapshot = authority.read('chest')
    expect(snapshot.slots[0]?.payload[0]).toBe(5)
    snapshot.slots[0]!.payload[0] = 1
    snapshot.revision = 99

    expect(authority.read('chest').revision).toBe(1)
    expect(authority.read('chest').slots[0]?.payload[0]).toBe(5)
    const replay = authority.apply(transfer('a1', 0, 3))
    expect(replay.accepted).toBe(true)
    expect(replay.events).toHaveLength(1)
  })

  test('nested event payloads in a result cannot rewrite a replay', () => {
    const authority = createContainerAuthority(initial(), { authorize: allowPlayer })
    const first = authority.apply(transfer('p1', 0, 3))

    ;(first.events[0]!.payload as { count: number }).count = 999
    const replay = authority.apply(transfer('p1', 0, 3))

    expect((replay.events[0]!.payload as { count: number }).count).toBe(3)
  })

  test('equivalent payloads with different key order are the same action, not a conflict', () => {
    const authority = createContainerAuthority(initial(), { authorize: allowPlayer })
    const original = authority.apply(transfer('k1', 0, 3))
    const reordered: Action = {
      id: 'k1',
      actorId: 'player',
      expectedRevision: 0,
      kind: 'transfer',
      payload: { count: 3, to: 1, from: 0, containerId: 'chest' },
    }

    expect(authority.apply(reordered)).toEqual(original)
    expect(counts(authority.read('chest'))).toEqual([4, 3])
  })

  test('a payload that cannot be fingerprinted is rejected before any mutation and does not consume the ID', () => {
    const authority = createContainerAuthority(initial(), { authorize: allowPlayer })
    const cyclic = transfer('c9', 0, 3) as Action & { payload: Record<string, unknown> }
    cyclic.payload.self = cyclic.payload

    const rejected = authority.apply(cyclic)

    expect(rejected.accepted).toBe(false)
    expect(rejected.reason).toBe('invalid-payload')
    expect(authority.read('chest').revision).toBe(0)
    expect(counts(authority.read('chest'))).toEqual([7, 0])
    expect(authority.apply(transfer('c9', 0, 3)).accepted).toBe(true)
  })
})
