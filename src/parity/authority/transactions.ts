// Idempotency log for authoritative actions (F2). Each action ID records its result exactly once for the
// lifetime of one authority instance (session/checkpoint generation). A replay returns the recorded result
// and never mutates state again.

import type { ActionResult } from '../contracts'

export type TransactionLog = {
  get(actionId: string): ActionResult | undefined
  record(result: ActionResult): void
}

export function createTransactionLog (): TransactionLog {
  const results = new Map<string, ActionResult>()
  return {
    get: actionId => results.get(actionId),
    record (result) {
      if (results.has(result.id)) throw new Error(`duplicate-record:${result.id}`)
      results.set(result.id, result)
    },
  }
}
