// Registry of persistent state providers (F3). A checkpoint must contain exactly the registered providers:
// a provider that is mounted but not saved would silently lose state on reload.

export type ProviderRegistry = {
  register(providerId: string): void
  has(providerId: string): boolean
  list(): string[]
}

export function createProviderRegistry (): ProviderRegistry {
  const providers = new Set<string>()
  return {
    register (providerId) {
      if (providerId === '') throw new Error('invalid-provider')
      if (providers.has(providerId)) throw new Error(`duplicate-provider:${providerId}`)
      providers.add(providerId)
    },
    has: providerId => providers.has(providerId),
    list: () => [...providers].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
  }
}
