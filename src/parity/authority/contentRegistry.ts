// Durable content identity registry (F1). Identities are logical strings; unknown IDs are reported as
// unknown and never substituted with a vanilla or other placeholder. Registration is all-or-nothing and
// each handle releases only the entries its owner added.

import { createAliasIndex } from './aliasIndex'

export type ContentResolution = { id: string; known: boolean }

export type OwnedHandle = { ownerId: string; release(): Promise<void> }

export type ContentRegistry = {
  register(ownerId: string, ids: string[], aliases: Record<string, string>): OwnedHandle
  resolve(id: string): ContentResolution
  list(): string[]
}

export function createContentRegistry (): ContentRegistry {
  const owners = new Map<string, string>() // canonical id → ownerId
  const aliases = createAliasIndex()

  return {
    register (ownerId, ids, aliasMap) {
      if (ownerId === '') throw new Error('invalid-owner')

      const batch = new Set<string>()
      for (const id of ids) {
        if (id === '' || batch.has(id) || owners.has(id)) throw new Error(`id-conflict:${id}`)
        batch.add(id)
      }

      for (const [alias, target] of Object.entries(aliasMap)) {
        if (aliases.get(alias) || owners.has(alias) || batch.has(alias)) {
          throw new Error(`alias-conflict:${alias}`)
        }
        if (!batch.has(target) && !owners.has(target)) throw new Error(`alias-target-missing:${target}`)
      }

      // Validation passed: commit.
      for (const id of ids) owners.set(id, ownerId)
      for (const [alias, target] of Object.entries(aliasMap)) aliases.set(alias, { target, ownerId })

      let released = false
      return {
        ownerId,
        async release () {
          if (!released) {
            released = true
            for (const [id, owner] of owners) {
              if (owner === ownerId) owners.delete(id)
            }
            aliases.removeOwner(ownerId)
          }

        },
      }
    },

    resolve (id) {
      const alias = aliases.get(id)
      if (alias && owners.has(alias.target)) return { id: alias.target, known: true }
      if (owners.has(id)) return { id, known: true }
      return { id, known: false }
    },

    list () {
      return [...owners.keys()].sort()
    },
  }
}
