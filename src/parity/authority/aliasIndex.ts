// Alias index for content IDs (F1). Each alias maps to one canonical ID and records the registration token
// that added it. Removal is by token (one handle's registration) or by dangling target (its target is gone),
// so an alias never silently rebinds to another owner's content.

export type AliasEntry = { target: string; token: number }

export type AliasIndex = {
  get(alias: string): AliasEntry | undefined
  set(alias: string, entry: AliasEntry): void
  removeToken(token: number): void
  removeDangling(isLive: (target: string) => boolean): void
}

export function createAliasIndex (): AliasIndex {
  const aliases = new Map<string, AliasEntry>()
  return {
    get: alias => aliases.get(alias),
    set (alias, entry) {
      aliases.set(alias, entry)
    },
    removeToken (token) {
      for (const [alias, entry] of aliases) {
        if (entry.token === token) aliases.delete(alias)
      }
    },
    removeDangling (isLive) {
      for (const [alias, entry] of aliases) {
        if (!isLive(entry.target)) aliases.delete(alias)
      }
    },
  }
}
