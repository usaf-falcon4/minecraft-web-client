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

function transfer (id: string, expectedRevision: number, count: number, actorId = 'player'): Action {
  return { id, actorId, expectedRevision, kind: 'transfer', payload: { containerId: 'chest', from: 0, to: 1, count } }
}

describe('container-transactions', () => {
  test('applies one transfer, replays it idempotently, and rejects stale, invalid and unauthorized actions without mutation', () => {
    const authority = createContainerAuthority(initial(), {
      authorize: actorId => actorId === 'player',
    })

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

    const negative = authority.apply(transfer('a3', 1, -1))
    expect(negative.accepted).toBe(false)
    expect(negative.reason).toBe('invalid-count')

    const fractional = authority.apply(transfer('a4', 1, 1.5))
    expect(fractional.accepted).toBe(false)
    expect(fractional.reason).toBe('invalid-count')

    const intruder = authority.apply(transfer('a5', 1, 1, 'intruder'))
    expect(intruder.accepted).toBe(false)
    expect(intruder.reason).toBe('unauthorized')

    const after = authority.read('chest')
    expect(after.revision).toBe(1)
    expect(counts(after).reduce((sum, n) => sum + n, 0)).toBe(7)
  })

  test('rejects a transfer into a blocked slot without mutating either slot', () => {
    const authority = createContainerAuthority(initial(), { blockedSlots: { chest: [1] } })

    const blocked = authority.apply(transfer('b1', 0, 3))

    expect(blocked.accepted).toBe(false)
    expect(blocked.reason).toBe('blocked-slot')
    expect(counts(authority.read('chest'))).toEqual([7, 0])
  })

  test('does not move more than the destination stack limit allows', () => {
    const authority = createContainerAuthority(
      [{ id: 'chest', revision: 0, slots: [{ id: 'test:copper', count: 7, payload: empty }, { id: 'test:copper', count: 2, payload: empty }] }],
      { maxStack: 4 },
    )

    const over = authority.apply(transfer('c1', 0, 3))

    expect(over.accepted).toBe(false)
    expect(over.reason).toBe('capacity')
    expect(counts(authority.read('chest'))).toEqual([7, 2])
  })
})
