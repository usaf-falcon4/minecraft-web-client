// Authoritative container actions (F2). Actions are validated completely before any slot changes, so a
// rejected action produces no mutation and no events. Replays of an action ID return the recorded result.
// Stack limits come from options supplied by the sealed source definition (default 64 is a placeholder
// for tests; real limits must be supplied by the caller).

import type { Action, ActionResult, ContainerState, Stack, StateEvent } from '../contracts'
import { createTransactionLog } from './transactions'

export type ContainerAuthorityOptions = {
  maxStack?: number
  authorize?: (actorId: string, containerId: string) => boolean
  /** Slot indices that cannot receive items, by container ID. */
  blockedSlots?: Record<string, number[]>
}

export type ContainerAuthority = {
  apply(action: Action): ActionResult
  read(containerId: string): ContainerState
}

type TransferPayload = { containerId: string; from: number; to: number; count: number }

function cloneContainer (state: ContainerState): ContainerState {
  return {
    id: state.id,
    revision: state.revision,
    slots: state.slots.map(stack => (stack ? { ...stack } : null)),
  }
}

function isSlotIndex (value: unknown, length: number): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < length
}

export function createContainerAuthority (
  initial: ContainerState[],
  options: ContainerAuthorityOptions = {},
): ContainerAuthority {
  const maxStack = options.maxStack ?? 64
  const authorize = options.authorize ?? (() => true)
  const blockedSlots = options.blockedSlots ?? {}

  const containers = new Map<string, ContainerState>()
  for (const state of initial) {
    if (containers.has(state.id)) throw new Error(`duplicate-container:${state.id}`)
    if (!Number.isInteger(state.revision) || state.revision < 0) throw new Error(`invalid-revision:${state.id}`)
    containers.set(state.id, cloneContainer(state))
  }

  const log = createTransactionLog()

  function reject (action: Action, reason: string): ActionResult {
    const current = containers.get((action.payload as { containerId?: string })?.containerId ?? '')
    return { id: action.id, accepted: false, revision: current?.revision ?? 0, events: [], reason }
  }

  function applyTransfer (action: Action): ActionResult {
    const payload = action.payload as Partial<TransferPayload> | null
    const container = payload && typeof payload.containerId === 'string' ? containers.get(payload.containerId) : undefined
    if (!payload || !container) return reject(action, 'unknown-container')
    if (!authorize(action.actorId, container.id)) return reject(action, 'unauthorized')
    if (action.expectedRevision !== container.revision) return reject(action, 'stale-revision')
    if (!Number.isInteger(payload.count) || (payload.count!) <= 0) return reject(action, 'invalid-count')
    if (!isSlotIndex(payload.from, container.slots.length) || !isSlotIndex(payload.to, container.slots.length)) {
      return reject(action, 'invalid-slot')
    }
    if (payload.from === payload.to) return reject(action, 'invalid-slot')
    if ((blockedSlots[container.id] ?? []).includes(payload.to)) return reject(action, 'blocked-slot')

    const count = payload.count!
    const source = container.slots[payload.from]
    if (!source || source.count < count) return reject(action, 'insufficient')

    const destination = container.slots[payload.to]
    if (destination && destination.id !== source.id) return reject(action, 'slot-mismatch')
    const destinationCount = destination?.count ?? 0
    if (destinationCount + count > maxStack) return reject(action, 'capacity')

    // Validation passed: build the next slots, then commit them together.
    const slots = container.slots.map(stack => (stack ? { ...stack } : null))
    const remaining = source.count - count
    slots[payload.from] = remaining > 0 ? { ...source, count: remaining } : null
    slots[payload.to] = { id: source.id, count: destinationCount + count, payload: source.payload }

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
      const recorded = log.get(action.id)
      if (recorded) return recorded

      const result = action.kind === 'transfer'
        ? applyTransfer(action)
        : reject(action, 'unsupported-kind')
      log.record(result)
      return result
    },
    read (containerId) {
      const container = containers.get(containerId)
      if (!container) throw new Error(`unknown-container:${containerId}`)
      return cloneContainer(container)
    },
  }
}
