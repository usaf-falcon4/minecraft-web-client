// Typed action channel (F5). Every inbound action is decoded and validated before it reaches the authority.
// Malformed bytes are rejected here, so they can never reach a mutation path.

import type { Action } from '../contracts'

const decoder = new TextDecoder()

export function decodeAction (bytes: Uint8Array): Action {
  let value: unknown
  try {
    value = JSON.parse(decoder.decode(bytes))
  } catch {
    throw new Error('malformed-action:not-json')
  }
  if (typeof value !== 'object' || value === null) throw new Error('malformed-action:not-object')
  const candidate = value as Record<string, unknown>
  if (typeof candidate.id !== 'string' || candidate.id === '') throw new Error('malformed-action:id')
  if (typeof candidate.actorId !== 'string') throw new Error('malformed-action:actor')
  if (!Number.isSafeInteger(candidate.expectedRevision) || (candidate.expectedRevision as number) < 0) {
    throw new Error('malformed-action:expectedRevision')
  }
  if (typeof candidate.kind !== 'string') throw new Error('malformed-action:kind')
  if (!('payload' in candidate)) throw new Error('malformed-action:payload')
  return {
    id: candidate.id,
    actorId: candidate.actorId,
    expectedRevision: candidate.expectedRevision as number,
    kind: candidate.kind,
    payload: candidate.payload,
  }
}
