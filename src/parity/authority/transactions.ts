// Idempotency log for authoritative actions (F2). Each action ID is bound to a fingerprint of its actor,
// expected revision, kind and payload for the lifetime of one authority instance (session/checkpoint
// generation). An identical replay returns a copy of the recorded result and never mutates state. Reusing
// an ID with a different fingerprint is a conflict and is never applied. Stored results are never exposed
// by reference, so callers cannot rewrite history.

import type { Action, ActionResult } from '../contracts'

export type LogLookup =
  | { kind: 'miss' }
  | { kind: 'hit'; result: ActionResult }
  | { kind: 'conflict' }

export type TransactionLog = {
  lookup(action: Action): LogLookup
  record(action: Action, result: ActionResult): void
}

function cloneResult (result: ActionResult): ActionResult {
  return {
    id: result.id,
    accepted: result.accepted,
    revision: result.revision,
    events: result.events.map(event => ({ ...event })),
    ...(result.reason === undefined ? {} : { reason: result.reason }),
  }
}

/** Stable fingerprint of the fields that define an action's identity. */
export function actionFingerprint (action: Action): string {
  return JSON.stringify([action.actorId, action.expectedRevision, action.kind, action.payload ?? null])
}

export function createTransactionLog (): TransactionLog {
  const entries = new Map<string, { fingerprint: string; result: ActionResult }>()
  return {
    lookup (action) {
      const entry = entries.get(action.id)
      if (!entry) return { kind: 'miss' }
      if (entry.fingerprint !== actionFingerprint(action)) return { kind: 'conflict' }
      return { kind: 'hit', result: cloneResult(entry.result) }
    },
    record (action, result) {
      if (entries.has(action.id)) throw new Error(`duplicate-record:${action.id}`)
      entries.set(action.id, { fingerprint: actionFingerprint(action), result: cloneResult(result) })
    },
  }
}
