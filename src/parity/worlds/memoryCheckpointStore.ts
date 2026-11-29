// In-memory CheckpointStore (F3). This is a test and contract adapter only: it verifies the commit protocol
// with failure injection. Acceptance against real browser storage (IndexedDB/BrowserFS, competing tabs) is a
// separate, still-open requirement and is not closed by this adapter.

import type { Checkpoint } from '../contracts'
import type { CheckpointStore } from './checkpointStore'

export type MemoryCheckpointStore = CheckpointStore & {
  /** Flips one byte of a stored file so tests can prove digest verification. */
  corrupt(path: string): void
}

export type MemoryCheckpointStoreOptions = {
  /** Lease epoch for a new disk. Ignored when opening an existing disk, whose lease holder is kept. */
  leaseEpoch: string
  /** Share files with another store instance, simulating a fresh process over the same disk. */
  disk?: MemoryCheckpointStore
  /** Fail the nth write made through this instance (1-based). */
  failWriteAt?: number
}

const pointerName = (world: string) => `${world}/CURRENT`

type Shared = { files: Map<string, Uint8Array>; leaseEpoch: string }

export function createMemoryCheckpointStore (options: MemoryCheckpointStoreOptions): MemoryCheckpointStore {
  // The lease belongs to the disk. A store opened over an existing disk keeps that disk's lease holder,
  // so a stale writer's own leaseEpoch option cannot grant it publish rights.
  const shared: Shared = options.disk ? diskShared(options.disk) : { files: new Map(), leaseEpoch: options.leaseEpoch }
  const { files } = shared
  let writes = 0

  const store: MemoryCheckpointStore = {
    async read (path) {
      const bytes = files.get(path)
      if (!bytes) throw new Error(`missing:${path}`)
      return new Uint8Array(bytes)
    },
    async write (path, bytes) {
      writes++
      if (options.failWriteAt === writes) throw new Error(`write-failed:${writes}`)
      files.set(path, new Uint8Array(bytes))
    },
    async list (prefix) {
      return [...files.keys()].filter(key => key.startsWith(prefix))
    },
    async flush () {},
    async publishIfCurrent (world, expectedGeneration, next: Checkpoint, writerEpoch) {
      if (writerEpoch !== shared.leaseEpoch) return false
      const current = files.get(pointerName(world))
      const currentGeneration = current ? (JSON.parse(new TextDecoder().decode(current)) as { generation: string }).generation : ''
      if (currentGeneration !== expectedGeneration) return false
      const pointer = { generation: next.id, manifestDigest: next.digest }
      files.set(pointerName(world), new TextEncoder().encode(JSON.stringify(pointer)))
      return true
    },
    corrupt (path) {
      const bytes = files.get(path)
      if (!bytes) throw new Error(`missing:${path}`)
      const copy = new Uint8Array(bytes)
      copy[0] = (copy[0] ?? 0) ^ 0xff
      files.set(path, copy)
    },
  }
  sharedState.set(store, shared)
  return store
}

const sharedState = new WeakMap<MemoryCheckpointStore, Shared>()

function diskShared (store: MemoryCheckpointStore): Shared {
  const shared = sharedState.get(store)
  if (!shared) throw new Error('disk-not-memory-store')
  return shared
}
