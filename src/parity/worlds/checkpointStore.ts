// Generation checkpoints for world state (F3). A generation's files are written first and verified by digest;
// a single pointer then publishes it. Recovery reads the pointer, verifies the manifest and every file, and
// returns the snapshot. A generation whose writes or publish did not complete is never visible.
// A generation id that already has files is refused, so a retry or a stale writer can never overwrite the
// visible generation. Digests use Web Crypto so the same code runs in the browser and under Node.

import type { Checkpoint, ResolvedGraph, WorldSnapshot } from '../contracts'
import type { ProviderRegistry } from './providerRegistry'

export type CheckpointStore = {
  read(path: string): Promise<Uint8Array>
  write(path: string, bytes: Uint8Array): Promise<void>
  list(prefix: string): Promise<string[]>
  flush(): Promise<void>
  /** Publishes `next` only if the current generation equals `expectedGeneration` and the writer holds the lease. */
  publishIfCurrent(world: string, expectedGeneration: string, next: Checkpoint, writerEpoch: string): Promise<boolean>
}

type ManifestFile = { kind: 'provider' | 'opaque'; id: string; path: string; digest: string }
type Manifest = {
  schema: 1
  generation: string
  baseVersion: string
  graph: ResolvedGraph
  moduleVersions: Record<string, string>
  files: ManifestFile[]
}
type Pointer = { generation: string; manifestDigest: string }

const encoder = new TextEncoder()
const decoder = new TextDecoder()

async function sha256Hex (bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource)
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

function generationDir (world: string, generation: string): string {
  return `${world}/gen/${encodeURIComponent(generation)}/`
}

function pointerPath (world: string): string {
  return `${world}/CURRENT`
}

/** A missing pointer is "no checkpoint yet". Any other read error (transient or corrupt storage) is surfaced. */
async function readPointer (store: CheckpointStore, world: string): Promise<Pointer | null> {
  let bytes: Uint8Array
  try {
    bytes = await store.read(pointerPath(world))
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('missing:')) return null
    throw error
  }
  return JSON.parse(decoder.decode(bytes)) as Pointer
}

function sameProviderSet (registered: string[], snapshotIds: string[]): boolean {
  const a = [...registered].sort()
  const b = [...snapshotIds].sort()
  return a.length === b.length && a.every((id, index) => id === b[index])
}

/** Writes an immutable generation and publishes it. Throws if any write, flush or publish does not complete. */
export async function commitCheckpoint (
  world: string,
  snapshot: WorldSnapshot,
  store: CheckpointStore,
  registry: ProviderRegistry,
  writerEpoch: string,
): Promise<Checkpoint> {
  if (!sameProviderSet(registry.list(), Object.keys(snapshot.providerBytes))) {
    throw new Error('provider-set-mismatch')
  }
  const dir = generationDir(world, snapshot.generation)
  if ((await store.list(dir)).length > 0) throw new Error('generation-exists')

  const files: ManifestFile[] = []
  for (const [id, bytes] of Object.entries(snapshot.providerBytes)) {
    const path = `${dir}providers/${encodeURIComponent(id)}`
    await store.write(path, bytes)
    files.push({ kind: 'provider', id, path, digest: await sha256Hex(bytes) })
  }
  for (const [id, bytes] of Object.entries(snapshot.opaqueBytes)) {
    const path = `${dir}opaque/${encodeURIComponent(id)}`
    await store.write(path, bytes)
    files.push({ kind: 'opaque', id, path, digest: await sha256Hex(bytes) })
  }

  const manifest: Manifest = {
    schema: 1,
    generation: snapshot.generation,
    baseVersion: snapshot.baseVersion,
    graph: snapshot.graph,
    moduleVersions: snapshot.moduleVersions,
    files,
  }
  const manifestBytes = encoder.encode(JSON.stringify(manifest))
  await store.write(`${dir}manifest.json`, manifestBytes)
  await store.flush()

  const manifestDigest = await sha256Hex(manifestBytes)
  const expected = (await readPointer(store, world))?.generation ?? ''
  const checkpoint: Checkpoint = { id: snapshot.generation, worldPath: world, digest: manifestDigest, committed: true }
  const published = await store.publishIfCurrent(world, expected, checkpoint, writerEpoch)
  if (!published) throw new Error('publish-conflict')
  return checkpoint
}

/** Loads the generation the pointer names, verifying the manifest and every file digest. */
export async function recoverCheckpoint (world: string, store: CheckpointStore): Promise<WorldSnapshot> {
  const pointer = await readPointer(store, world)
  if (!pointer) throw new Error('no-checkpoint')

  const manifestBytes = await store.read(`${generationDir(world, pointer.generation)}manifest.json`)
  if (await sha256Hex(manifestBytes) !== pointer.manifestDigest) throw new Error('digest-mismatch')
  const manifest = JSON.parse(decoder.decode(manifestBytes)) as Manifest

  const providerBytes: Record<string, Uint8Array> = {}
  const opaqueBytes: Record<string, Uint8Array> = {}
  for (const file of manifest.files) {
    const bytes = await store.read(file.path)
    if (await sha256Hex(bytes) !== file.digest) throw new Error(`digest-mismatch:${file.id}`)
    if (file.kind === 'provider') providerBytes[file.id] = bytes
    else opaqueBytes[file.id] = bytes
  }

  return {
    schema: 1,
    generation: manifest.generation,
    baseVersion: manifest.baseVersion,
    graph: manifest.graph,
    moduleVersions: manifest.moduleVersions,
    providerBytes,
    opaqueBytes,
  }
}
