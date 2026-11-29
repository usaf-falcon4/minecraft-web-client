// World preflight and preparation (F4). The decision never writes. Preparation commits a verified checkpoint
// through the F3 protocol (commitCheckpoint) under a hidden root, or a migrated copy for older or read-only
// worlds, and reads it back before the world is opened. The source digest is computed from the bytes, not
// taken from the caller, and is rechecked before any write. A blocked plan cannot be prepared.

import type { CapabilityReport, Checkpoint, ResolvedGraph, WorldPreflight, WorldSnapshot } from '../contracts'
import { commitCheckpoint, type CheckpointStore } from './checkpointStore'
import { migrateWorldFiles } from './migrations'
import { createProviderRegistry } from './providerRegistry'

export type WorldSourceDescription = {
  schema: number
  version: string
  metadataValid: boolean
  readOnly: boolean
  files: Record<string, Uint8Array>
}

/** Reads a world's metadata and bytes without writing. Implementations never modify the source. */
export type WorldSource = {
  describe(path: string): Promise<WorldSourceDescription>
}

export type HostTarget = { version: string; schema: number }

const encoder = new TextEncoder()

async function sha256Hex (bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource)
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

/** Content digest over sorted names and exact bytes. Caller-reported digests are never trusted. */
export async function digestWorldFiles (files: Record<string, Uint8Array>): Promise<string> {
  const names = Object.keys(files).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const lines: string[] = []
  for (const name of names) lines.push(`${name}\t${await sha256Hex(files[name]!)}\n`)
  return sha256Hex(encoder.encode(lines.join('')))
}

function parentOf (path: string): string {
  const index = path.lastIndexOf('/')
  return index > 0 ? path.slice(0, index) : '.'
}

const emptyGraph: ResolvedGraph = { active: [], order: [], integrationIds: [], bundleDigests: [], retainedProviders: [] }

/**
 * Decides how a world may be opened. The store parameter is accepted for interface symmetry with
 * preparation; the decision itself writes nothing.
 */
export async function preflightWorld (
  sourcePath: string,
  _store: CheckpointStore,
  reports: CapabilityReport[],
  source: WorldSource,
  target: HostTarget,
): Promise<WorldPreflight> {
  const description = await source.describe(sourcePath)
  const digest = await digestWorldFiles(description.files)
  const reasons: string[] = []
  if (!description.metadataValid) reasons.push('malformed-metadata')
  if (description.schema > target.schema) reasons.push('unknown-schema')
  const supported = reports.some(report => report.id === 'native-world' && report.version === target.version && report.supported)
  if (!supported) reasons.push('unsupported-host-version')

  let mode: WorldPreflight['mode'] = 'blocked'
  if (reasons.length === 0) {
    mode = description.readOnly || description.schema < target.schema ? 'clone-migrate' : 'direct'
  }
  return {
    sourcePath,
    sourceDigest: digest,
    mode,
    targetVersion: mode === 'blocked' ? null : target.version,
    reasons,
  }
}

/**
 * Commits a verified checkpoint (or migration copy) under a hidden root and returns the path to open.
 * The original is never written: the store only receives paths under the hidden root. A failed write, a
 * failed publish, or a source that changed since the decision rejects the whole preparation.
 */
export async function prepareWorld (
  plan: WorldPreflight,
  store: CheckpointStore,
  source: WorldSource,
  target: HostTarget,
  writerEpoch: string,
): Promise<{ openPath: string; checkpoint: Checkpoint }> {
  if (plan.mode === 'blocked') throw new Error('preflight-blocked')

  const description = await source.describe(plan.sourcePath)
  if (await digestWorldFiles(description.files) !== plan.sourceDigest) throw new Error('source-changed')

  const parent = parentOf(plan.sourcePath)
  const hiddenRoot = plan.mode === 'direct'
    ? `${parent}/.checkpoints/${plan.sourceDigest}`
    : `${parent}/.copies/${plan.sourceDigest}`
  const files = plan.mode === 'clone-migrate'
    ? migrateWorldFiles(description.files, description.schema, target.schema)
    : description.files

  const registry = createProviderRegistry()
  for (const name of Object.keys(files)) registry.register(name)
  const snapshot: WorldSnapshot = {
    schema: 1,
    generation: crypto.randomUUID(),
    baseVersion: target.version,
    graph: emptyGraph,
    moduleVersions: {},
    providerBytes: files,
    opaqueBytes: {},
  }
  const checkpoint = await commitCheckpoint(hiddenRoot, snapshot, store, registry, writerEpoch)

  return {
    openPath: plan.mode === 'direct' ? plan.sourcePath : hiddenRoot,
    checkpoint: { ...checkpoint, worldPath: plan.sourcePath },
  }
}
