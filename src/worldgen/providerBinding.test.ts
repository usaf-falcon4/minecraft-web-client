// One page can hold two local servers (a host who was kicked keeps serving its guests). Each noise generator has to ask
// the server it belongs to for datapacks, whenever it first generates. Uses the server library's real generator.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { bindDatapackProvider } from './providerBinding'

const generations = require('flying-squid/dist/lib/generations') as Record<string, (options: any) => any>
const { getRenamedData } = require('flying-squid/dist/blockRenames')

const provider = (name: string) => vi.fn(async (): Promise<string[]> => { throw new Error(`packs of ${name}`) })
const noise = (extra: Record<string, unknown>) => generations.noise!({ version: '1.18.2', seed: 1, minY: -64, worldHeight: 384, workers: 0, getRenamedData, ...extra })
const setGlobal = (value: unknown) => { (globalThis as any).__MC_WORLDGEN_DATAPACK_URL = value }

describe('noise generators and the datapacks of their server', () => {
  afterEach(() => { setGlobal(undefined) })

  it('asks the provider of its own server, also after another server replaced the global one', async () => {
    bindDatapackProvider(generations)
    bindDatapackProvider(generations)
    const first = provider('world A')
    const second = provider('world B')
    const overworld = noise({ worldgenProvider: first })
    const nether = noise({ worldgenProvider: first, dimension: 'nether' })
    const spawnOnly = noise({ worldgenProvider: first })
    setGlobal(second)

    await expect(overworld(0, 0)).rejects.toThrow('packs of world A')
    await expect(nether(0, 0)).rejects.toThrow('packs of world A')
    await expect(spawnOnly.spawnPosition()).rejects.toThrow('packs of world A')
    expect(second).not.toHaveBeenCalled()
    expect((globalThis as any).__MC_WORLDGEN_DATAPACK_URL).toBe(second)
    expect(typeof overworld.dispose).toBe('function')
  })

  it('leaves a generator without a provider on the global one', async () => {
    bindDatapackProvider(generations)
    const shared = provider('the page')
    setGlobal(shared)

    await expect(noise({})(0, 0)).rejects.toThrow('packs of the page')
  })
})
