import { canonicalId, canonicalNamespace, classifyResourcePath } from '../../ids'
import { canonicalIdSchema } from '../../schema'
import type { CheckModule, RawFailure } from '../types'

export const identity: CheckModule = {
  id: 'identity',
  tier: 'exact',
  dimension: 'identity',
  description: 'Canonical IDs are profile-qualified, unique, path-derived and aliased to the original resource.',
  run (ctx) {
    const { manifest } = ctx.build()
    const failures: RawFailure[] = []
    const seen = new Map<string, string>()
    const namespaceSources = new Map<string, Set<string>>()
    for (const asset of manifest.assets) {
      if (!canonicalIdSchema.safeParse(asset.id).success) failures.push({ subject: asset.id, message: 'id does not match <profile>:<namespace>/<role>/<path>' })
      const prior = seen.get(asset.id)
      if (prior) failures.push({ subject: asset.id, message: `duplicate id for ${prior} and ${asset.aliases.sourcePath}` })
      seen.set(asset.id, asset.aliases.sourcePath)
      if (!asset.aliases.sourcePath || !asset.aliases.resourceLocation) failures.push({ subject: asset.id, message: 'missing alias to original resource' })
      if (!ctx.job.selection.entries.some(e => e.path === asset.aliases.sourcePath)) failures.push({ subject: asset.id, message: 'alias sourcePath is not a selected ledger path' })
    }
    for (const ns of manifest.namespaces) {
      const set = namespaceSources.get(ns.canonical) ?? new Set()
      set.add(ns.source)
      namespaceSources.set(ns.canonical, set)
    }
    // The frozen selection is checked independently of disk: case-variant paths collapse on case-insensitive filesystems before the manifest sees them.
    const selectionIds = new Map<string, string>()
    for (const entry of ctx.job.selection.entries) {
      const info = classifyResourcePath(entry.path)
      if (!info) continue
      const id = canonicalId(ctx.job.pack, info)
      const prior = selectionIds.get(id)
      if (prior && !failures.some(f => f.subject === id)) failures.push({ subject: id, message: `duplicate id for ${prior} and ${entry.path}` })
      selectionIds.set(id, entry.path)
      const set = namespaceSources.get(canonicalNamespace(info.namespace)) ?? new Set()
      set.add(info.namespace)
      namespaceSources.set(canonicalNamespace(info.namespace), set)
    }
    for (const [canonical, sources] of namespaceSources) {
      if (sources.size > 1) failures.push({ subject: canonical, message: `namespaces ${[...sources].join(', ')} collapse to the same canonical namespace` })
    }
    return { denominator: manifest.assets.length + manifest.namespaces.length + ctx.job.selection.entries.length, failures }
  },
}
