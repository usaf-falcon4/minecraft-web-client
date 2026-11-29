// Authoritative container actions (F2). Actions are validated completely before any slot changes, so a
// rejected action produces no mutation and no events. Replays of an action ID return the recorded result;
// an ID reused with different content is a conflict. Stack limits come from options supplied by the sealed
// source definition (the default of 64 is a placeholder for tests). Payload bytes are copied at every
// boundary, so callers cannot alter authority state through a reference.

import type { Action, ActionResult, ContainerState, Stack, StateEvent } from '../contracts'
import { actionFingerprint, createTransactionLog } from './transactions'

export type ContainerAuthorityOptions = {
  /** Maximum items per slot. Must be a positive safe integer. */
  maxStack?: number
  /** Deny by default: an action is applied only when this returns true. */
  authorize?: (actorId: string, containerId: string) => boolean
  /** Slot indices that cannot receive items, by container ID. */
  blockedSlots?: Record<string, number[]>
}

export type ContainerAuthority = {
  apply(action: Action): ActionResult
  read(containerId: string): ContainerState
}

type TransferPayload = { containerId: string; from: number; to: number; count: number }

function copyStack (stack: Stack): Stack {
  return { id: stack.id, count: stack.count, payload: new Uint8Array(stack.payload) }
}

function cloneContainer (state: ContainerState): ContainerState {
  return {
    id: state.id,
    revision: state.revision,
    slots: state.slots.map(stack => (stack ? copyStack(stack) : null)),
  }
}

function samePayload (a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  return a.every((byte, index) => byte === b[index])
}

function isSlotIndex (value: unknown, length: number): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) < length
}

export function createContainerAuthority (
  initial: ContainerState[],
  options: ContainerAuthorityOptions = {},
): ContainerAuthority {
  const maxStack = options.maxStack ?? 64
  if (!Number.isSafeInteger(maxStack) || maxStack <= 0) throw new Error('invalid-max-stack')
  const authorize = options.authorize ?? (() => false)
  const blockedSlots = options.blockedSlots ?? {}

  const containers = new Map<string, ContainerState>()
  for (const state of initial) {
    if (containers.has(state.id)) throw new Error(`duplicate-container:${state.id}`)
    if (!Number.isSafeInteger(state.revision) || state.revision < 0) throw new Error(`invalid-revision:${state.id}`)
    for (const stack of state.slots) {
      if (stack === null) continue
      if (
        typeof stack.id !== 'string' || stack.id === '' ||
        !Number.isSafeInteger(stack.count) || stack.count <= 0 || stack.count > maxStack ||
        !(stack.payload instanceof Uint8Array)
      ) {
        throw new Error(`invalid-stack:${state.id}`)
      }
    }
    containers.set(state.id, cloneContainer(state))
  }

  const log = createTransactionLog()

  function reject (action: Action, reason: string): ActionResult {
    const containerId = (action.payload as { containerId?: unknown } | null)?.containerId
    const current = typeof containerId === 'string' ? containers.get(containerId) : undefined
    return { id: action.id, accepted: false, revision: current?.revision ?? 0, events: [], reason }
  }

  function applyTransfer (action: Action): ActionResult {
    const payload = action.payload as Partial<TransferPayload> | null
    const container = payload && typeof payload.containerId === 'string' ? containers.get(payload.containerId) : undefined
    if (!payload || !container) return reject(action, 'unknown-container')
    if (typeof action.actorId !== 'string' || action.actorId === '') return reject(action, 'invalid-actor')
    if (!authorize(action.actorId, container.id)) return reject(action, 'unauthorized')
    if (action.expectedRevision !== container.revision) return reject(action, 'stale-revision')
    if (!Number.isSafeInteger(payload.count) || (payload.count!) <= 0) return reject(action, 'invalid-count')
    if (!isSlotIndex(payload.from, container.slots.length) || !isSlotIndex(payload.to, container.slots.length)) {
      return reject(action, 'invalid-slot')
    }
    if (payload.from === payload.to) return reject(action, 'invalid-slot')
    if ((blockedSlots[container.id] ?? []).includes(payload.to)) return reject(action, 'blocked-slot')

    const count = payload.count!
    const source = container.slots[payload.from]
    // Counts are validated as safe integers on entry, so plain comparisons are exact.
    if (!source || source.count < count) return reject(action, 'insufficient')

    const destination = container.slots[payload.to]
    if (destination && (destination.id !== source.id || !samePayload(destination.payload, source.payload))) {
      return reject(action, 'slot-mismatch')
    }
    const destinationCount = destination?.count ?? 0
    if (destinationCount + count > maxStack) return reject(action, 'capacity')

    // Validation passed: build the next slots, then commit them together.
    const slots = container.slots.map(stack => (stack ? copyStack(stack) : null))
    const remaining = source.count - count
    slots[payload.from] = remaining > 0 ? { ...copyStack(source), count: remaining } : null
    slots[payload.to] = { id: source.id, count: destinationCount + count, payload: new Uint8Array(source.payload) }

    const revision = container.revision + 1
    containers.set(container.id, { id: container.id, revision, slots })

    const event: StateEvent = {
      id: `${action.id}:moved`,
      sequence: 1,
      tick: 0,
      entityId: container.id,
      kind: 'transfer',
      payload: { from: payload.from, to: payload.to, count },
    }
    return { id: action.id, accepted: true, revision, events: [event] }
  }

  return {
    apply (action) {
      // Fingerprint before any mutation: an unserializable payload is rejected without committing anything.
      let fingerprint: string
      try {
        fingerprint = actionFingerprint(action)
      } catch {
        return reject(action, 'invalid-payload')
      }
      const lookup = log.lookup(action.id, fingerprint)
      if (lookup.kind === 'hit') return lookup.result
      if (lookup.kind === 'conflict') return reject(action, 'idempotency-conflict')

      const result = action.kind === 'transfer'
        ? applyTransfer(action)
        : reject(action, 'unsupported-kind')
      log.record(action.id, fingerprint, result)
      return result
    },
    read (containerId) {
      const container = containers.get(containerId)
      if (!container) throw new Error(`unknown-container:${containerId}`)
      return cloneContainer(container)
    },
  }
}
