export type DatapackProvider = () => Promise<string[]>

const BOUND = Symbol.for('mc-worldgen.provider-bound')

/**
 * flying-squid's noise generator takes its datapacks from one global, read when it first generates. A page can hold two
 * servers (a host who was kicked keeps serving guests), so each generator whose options carry `worldgenProvider` has that
 * provider in the global while it is being asked for something. The read happens synchronously inside the call.
 * `worldgenProvider` is part of the generation options, which the server passes on to every dimension.
 */
export const bindDatapackProvider = (generations: Record<string, any>) => {
  const original = generations.noise
  if (original[BOUND]) return
  generations.noise = Object.assign((options: { worldgenProvider?: DatapackProvider }) => {
    const generate = original(options)
    const provider = options.worldgenProvider
    if (!provider) return generate
    const withOwnProvider = (method: (...args: any[]) => any) => (...args: any[]) => {
      const scope = globalThis as any
      const previous = scope.__MC_WORLDGEN_DATAPACK_URL
      scope.__MC_WORLDGEN_DATAPACK_URL = provider
      try {
        return method(...args)
      } finally {
        scope.__MC_WORLDGEN_DATAPACK_URL = previous
      }
    }
    return Object.assign(withOwnProvider(generate), generate, {
      strongholds: withOwnProvider(generate.strongholds),
      spawnPosition: withOwnProvider(generate.spawnPosition)
    })
  }, { [BOUND]: true })
}
