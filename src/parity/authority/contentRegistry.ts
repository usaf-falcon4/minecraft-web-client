// Durable content identity registry (F1). Identities are logical strings; unknown IDs are reported as
// unknown and never substituted with a vanilla or other placeholder. Registration is all-or-nothing.
// Every registration gets its own token, so a handle removes only the entries it added, even when the
// same owner registers more than once. Aliases whose target disappears are removed, never rebound.

import { createAliasIndex } from './aliasIndex'

export type ContentResolution = { id: string; known: boolean }

export type OwnedHandle = { ownerId: string; release(): Promise<void> }

export type ContentRegistry = {
  register(ownerId: string, ids: string[], aliases: Record<string, string>): OwnedHandle
  resolve(id: string): ContentResolution
  list(): string[]
}

export function createContentRegistry (): ContentRegistry {
  const owners = new Map<string, { ownerId: string; token: number }>() // canonical id → registration
  const aliases = createAliasIndex()
  let nextToken = 1

  return {
    register (ownerId, ids, aliasMap) {
      if (ownerId === '') throw new Error('invalid-owner')

      const batch = new Set<string>()
      for (const id of ids) {
        if (id === '' || batch.has(id) || owners.has(id) || aliases.get(id)) {
          throw new Error(`id-conflict:${id}`)
        }
        batch.add(id)
      }

      for (const [alias, target] of Object.entries(aliasMap)) {
        if (aliases.get(alias) || owners.has(alias) || batch.has(alias)) {
          throw new Error(`alias-conflict:${alias}`)
        }
        if (!batch.has(target) && !owners.has(target)) throw new Error(`alias-target-missing:${target}`)
      }

      // Validation passed: commit under one token for this registration.
      const token = nextToken++
      for (const id of ids) owners.set(id, { ownerId, token })
      for (const [alias, target] of Object.entries(aliasMap)) aliases.set(alias, { target, token })

      let released = false
      return {
        ownerId,
        async release () {
          if (!released) {
            released = true
            for (const [id, registration] of owners) {
              if (registration.token === token) owners.delete(id)
            }
            aliases.removeToken(token)
            aliases.removeDangling(target => owners.has(target))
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
