// Idempotency log for authoritative actions (F2). Each action ID is bound to a canonical fingerprint of its
// actor, expected revision, kind and payload for the lifetime of one authority instance (session/checkpoint
// generation). An identical replay returns a deep copy of the recorded result and never mutates state.
// Reusing an ID with a different fingerprint is a conflict and is never applied. Equivalent payloads that
// differ only in property order share a fingerprint.

import type { Action, ActionResult } from '../contracts'

export type LogLookup =
  | { kind: 'miss' }
  | { kind: 'hit'; result: ActionResult }
  | { kind: 'conflict' }

export type TransactionLog = {
  lookup(actionId: string, fingerprint: string): LogLookup
  record(actionId: string, fingerprint: string, result: ActionResult): void
}

function cloneResult (result: ActionResult): ActionResult {
  return {
    id: result.id,
    accepted: result.accepted,
    revision: result.revision,
    events: structuredClone(result.events),
    ...(result.reason === undefined ? {} : { reason: result.reason }),
  }
}

/** Canonical JSON: object keys sorted recursively. Throws on cycles and values JSON cannot represent. */
function canonical (value: unknown, seen: Set<object>): string {
  if (value === undefined) return 'null'
  if (value === null || typeof value !== 'object') {
    // Non-finite numbers are represented, not rejected, so validation can report invalid-count with a reason.
    if (typeof value === 'number' && !Number.isFinite(value)) return `num:${String(value)}`
    if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') {
      throw new TypeError('unserializable-value')
    }
    return JSON.stringify(value)
  }
  if (seen.has(value)) throw new Error('cyclic-payload')
  seen.add(value)
  try {
    if (value instanceof Uint8Array) return `bytes:${[...value].join(',')}`
    if (Array.isArray(value)) return `[${value.map(item => canonical(item, seen)).join(',')}]`
    const entries = Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).map(key => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key], seen)}`)
    return `{${entries.join(',')}}`
  } finally {
    seen.delete(value)
  }
}

/** Stable fingerprint of the fields that define an action's identity. Throws if it cannot be computed. */
export function actionFingerprint (action: Action): string {
  return canonical([action.actorId, action.expectedRevision, action.kind, action.payload ?? null], new Set())
}

export function createTransactionLog (): TransactionLog {
  const entries = new Map<string, { fingerprint: string; result: ActionResult }>()
  return {
    lookup (actionId, fingerprint) {
      const entry = entries.get(actionId)
      if (!entry) return { kind: 'miss' }
      if (entry.fingerprint !== fingerprint) return { kind: 'conflict' }
      return { kind: 'hit', result: cloneResult(entry.result) }
    },
    record (actionId, fingerprint, result) {
      if (entries.has(actionId)) throw new Error(`duplicate-record:${actionId}`)
      entries.set(actionId, { fingerprint, result: cloneResult(result) })
    },
  }
}
