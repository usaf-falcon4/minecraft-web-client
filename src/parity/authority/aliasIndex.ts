// Alias index for content IDs (F1). Each alias maps to exactly one canonical ID and records the owner
// that added it, so releasing a module removes only its own aliases.

export type AliasEntry = { target: string; ownerId: string }

export type AliasIndex = {
  get(alias: string): AliasEntry | undefined
  entries(): Array<[string, AliasEntry]>
  set(alias: string, entry: AliasEntry): void
  removeOwner(ownerId: string): void
}

export function createAliasIndex (): AliasIndex {
  const aliases = new Map<string, AliasEntry>()
  return {
    get: alias => aliases.get(alias),
    entries: () => [...aliases.entries()],
    set (alias, entry) {
      aliases.set(alias, entry)
    },
    removeOwner (ownerId) {
      for (const [alias, entry] of aliases) {
        if (entry.ownerId === ownerId) aliases.delete(alias)
      }
    },
  }
}
