// Explicit runtime session for the current local host (F5). The session owns one authority, registers exactly
// one listener on the host server, reports accepted results to subscribers, and releases everything on dispose.
// The synthetic FakeServer stands in for the real host until the game-integration step is authorized and run.

import type { Action, ActionResult, ContainerState, ResolvedGraph, RuntimeSession } from '../contracts'
import { createContainerAuthority, type ContainerAuthorityOptions } from './containers'
import { decodeAction } from './actionChannel'

export type FakeServer = {
  addListener(listener: (data: unknown) => void): () => void
  listenerCount(): number
  deliver(data: unknown): void
}

export type HostSessionOptions = ContainerAuthorityOptions & { containers: ContainerState[] }

// Omits the contract's WorldSnapshot-returning snapshot(): this session reports revisions synchronously.
export type ParityRuntimeSession = Omit<RuntimeSession, 'snapshot'> & {
  subscribe(listener: (event: { revision: number; result: ActionResult }) => void): () => void
  snapshot(): { graph: ResolvedGraph; revisions: Record<string, number> }
}

export async function attachParityHost (
  server: FakeServer,
  graph: ResolvedGraph,
  options: HostSessionOptions,
): Promise<ParityRuntimeSession> {
  const { containers, ...authorityOptions } = options
  const authority = createContainerAuthority(containers, authorityOptions)
  const subscribers = new Set<(event: { revision: number; result: ActionResult }) => void>()
  let loaded = true

  const apply = async (action: Action): Promise<ActionResult> => {
    if (!loaded) throw new Error('session-unloaded')
    const result = authority.apply(action)
    if (result.accepted) {
      for (const subscriber of subscribers) subscriber({ revision: result.revision, result })
    }
    return result
  }

  const unlisten = server.addListener(data => {
    try {
      const action = decodeAction(data as Uint8Array)
      void apply(action)
    } catch {
      // Malformed inbound data is dropped at the channel; it never reaches the authority.
    }
  })

  return {
    apply,
    snapshot: () => ({
      graph,
      revisions: Object.fromEntries(containers.map(state => [state.id, authority.read(state.id).revision])),
    }),
    subscribe (listener) {
      subscribers.add(listener)
      return () => { subscribers.delete(listener) }
    },
    async dispose () {
      if (!loaded) return
      loaded = false
      unlisten()
      subscribers.clear()
    },
  }
}
