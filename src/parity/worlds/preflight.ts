// World preflight and preparation (F4). The decision never writes. Preparation writes only to hidden copy or
// checkpoint paths and verifies every file by reading it back before the world is opened. A blocked plan
// cannot be prepared, so a failed preflight never starts the host.

import type { CapabilityReport, Checkpoint, WorldPreflight } from '../contracts'
import type { CheckpointStore } from './checkpointStore'
import { migrateWorldFiles } from './migrations'

export type WorldSourceDescription = {
  digest: string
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

function parentOf (path: string): string {
  const index = path.lastIndexOf('/')
  return index > 0 ? path.slice(0, index) : '.'
}

function sameBytes (a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index])
}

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
    sourceDigest: description.digest,
    mode,
    targetVersion: mode === 'blocked' ? null : target.version,
    reasons,
  }
}

/**
 * Writes a verified checkpoint or migration copy and returns the path to open. The original is never written.
 * A failed write, or a read-back that differs, rejects the whole preparation.
 */
export async function prepareWorld (
  plan: WorldPreflight,
  store: CheckpointStore,
  source: WorldSource,
  target: HostTarget,
): Promise<{ openPath: string; checkpoint: Checkpoint }> {
  if (plan.mode === 'blocked') throw new Error('preflight-blocked')

  const description = await source.describe(plan.sourcePath)
  if (description.digest !== plan.sourceDigest) throw new Error('source-changed')

  const parent = parentOf(plan.sourcePath)
  const hidden = plan.mode === 'direct'
    ? `${parent}/.checkpoints/${plan.sourceDigest}`
    : `${parent}/.copies/${plan.sourceDigest}`
  const files = plan.mode === 'clone-migrate'
    ? migrateWorldFiles(description.files, description.schema, target.schema)
    : description.files

  for (const [name, bytes] of Object.entries(files)) {
    const path = `${hidden}/${name}`
    await store.write(path, bytes)
    const readBack = await store.read(path)
    if (!sameBytes(readBack, bytes)) throw new Error(`verify-failed:${name}`)
  }
  await store.flush()

  return {
    openPath: plan.mode === 'direct' ? plan.sourcePath : hidden,
    checkpoint: { id: plan.sourceDigest, worldPath: plan.sourcePath, digest: plan.sourceDigest, committed: true },
  }
}
