// A noise world keeps the datapack layers it was generated with. Nothing chosen later on the device, and no other build
// of the app, may change the terrain of a world that has them.
import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createLayerSession, type CurrentLayers, type LayerSessionDeps, type VanillaVariant } from './worldLayers'

let world: string
beforeEach(() => { world = fs.mkdtempSync(path.join(os.tmpdir(), 'world-layers-')) })
afterEach(() => { fs.rmSync(world, { recursive: true, force: true }) })

const bytes = (text: string) => new TextEncoder().encode(text)
const text = (data: Uint8Array) => new TextDecoder().decode(data)
const record = () => path.join(world, 'mc-worldgen', 'manifest.json')
const recorded = () => JSON.parse(fs.readFileSync(record(), 'utf8')) as { layers: Array<{ role: string, sha256: string, bytes: number, variant?: string }> }
const addRegion = (dir = 'region') => {
  fs.mkdirSync(path.join(world, dir), { recursive: true })
  fs.writeFileSync(path.join(world, dir, 'r.0.0.mca'), 'chunks')
}

/** Stands in for Web Locks: one holder per key at a time, shared by every "tab" in a test. */
const turns = () => {
  const queues = new Map<string, Promise<unknown>>()
  return async <T>(key: string, task: () => Promise<T>) => {
    const turn = (queues.get(key) ?? Promise.resolve()).then(task)
    queues.set(key, turn.catch(() => {}))
    return turn
  }
}
const sharedLocks = turns()

interface Setup {
  vanilla?: string
  variant?: VanillaVariant
  extension?: string
  extra?: string
  uncertain?: boolean
  worldFolder?: string | null
  readOnly?: boolean
  fsOverride?: Partial<typeof fs.promises>
  /** `null`: a browser without Web Locks */
  exclusive?: LayerSessionDeps['exclusive'] | null
  /** runs while this device's current packs are being read */
  whileReading?: () => Promise<unknown>
}

/** One server session on a device with the given packs. Returns what the generator would load, and what the player was told. */
const open = async ({ vanilla = 'vanilla', variant = 'full', extension, extra, uncertain = false, worldFolder = world, readOnly = false, fsOverride, exclusive = sharedLocks, whileReading }: Setup = {}) => {
  const notices: Array<{ message: string, isError: boolean }> = []
  const current: CurrentLayers = {
    uncertain,
    overlays: [
      ...extension === undefined ? [] : [{ role: 'extension' as const, data: bytes(extension) }],
      ...extra === undefined ? [] : [{ role: 'extra' as const, data: bytes(extra) }],
    ]
  }
  const deps: LayerSessionDeps = {
    fs: { ...fs.promises, ...fsOverride } as any,
    variant,
    bundled: async () => bytes(vanilla),
    async current () {
      await whileReading?.()
      return current
    },
    notify: (message, isError) => notices.push({ message, isError }),
    exclusive: exclusive ?? undefined,
    settle: { attempts: 40, delayMs: 10 }
  }
  const session = createLayerSession({ worldFolder: worldFolder ?? undefined, readOnly }, deps)
  return { session, notices, layers: async () => (await session()).map(text) }
}

describe('a world keeps the datapack layers it was made with', () => {
  it('records the layers of a new world, without saying anything', async () => {
    const first = await open({ extension: 'ext-1', extra: 'pack-A' })

    expect(await first.layers()).toEqual(['vanilla', 'ext-1', 'pack-A'])
    expect(recorded().layers.map(l => [l.role, l.bytes, l.variant])).toEqual([['vanilla', 7, 'full'], ['extension', 5, undefined], ['extra', 6, undefined]])
    expect(first.notices).toEqual([])
  })

  it('ignores packs changed, removed or added on the device afterwards', async () => {
    await (await open({ extra: 'pack-A' })).layers()

    expect(await (await open({ extension: 'ext-new', extra: 'pack-B' })).layers()).toEqual(['vanilla', 'pack-A'])
    expect(await (await open()).layers()).toEqual(['vanilla', 'pack-A'])
  })

  it('uses this build\'s vanilla pack in the same variant, and the stored one in the other variant', async () => {
    await (await open({ vanilla: 'full-1', variant: 'full' })).layers()

    expect(await (await open({ vanilla: 'full-2', variant: 'full' })).layers()).toEqual(['full-2'])
    expect(await (await open({ vanilla: 'slim-2', variant: 'slim' })).layers()).toEqual(['full-1'])
  })

  it('tells the player once when an existing world gets its record', async () => {
    addRegion('DIM-1/region')

    const first = await open({ extra: 'pack-A' })
    await first.layers()
    const second = await open()
    await second.layers()

    expect(first.notices).toEqual([{ message: expect.stringContaining('keeps its own worldgen datapacks'), isError: false }])
    expect(second.notices).toEqual([])
  })

  it('does not fix an existing world to layers it could not check', async () => {
    addRegion()

    const unsure = await open({ uncertain: true })
    expect(await unsure.layers()).toEqual(['vanilla'])
    expect(fs.existsSync(record())).toBe(false)
    expect(unsure.notices).toEqual([{ message: expect.stringContaining('could not be checked'), isError: true }])
    expect(await (await open({ extension: 'ext-1' })).layers()).toEqual(['vanilla', 'ext-1'])
  })

  it('records a new world even when a layer could not be checked, so it does not change on the next visit', async () => {
    await (await open({ uncertain: true })).layers()

    expect(await (await open({ extension: 'ext-1' })).layers()).toEqual(['vanilla'])
  })

  it('writes nothing for a read-only world or a world without a folder, and still honours a record', async () => {
    await (await open({ readOnly: true, extra: 'pack-A' })).layers()
    await (await open({ worldFolder: null, extra: 'pack-A' })).layers()
    expect(fs.readdirSync(world)).toEqual([])

    await (await open({ extra: 'pack-A' })).layers()
    expect(await (await open({ readOnly: true, extra: 'pack-B' })).layers()).toEqual(['vanilla', 'pack-A'])
  })

  it('keeps one answer for the whole session, whenever a dimension asks', async () => {
    const readOnly = await open({ readOnly: true, extra: 'pack-A' })

    const [overworld, nether] = await Promise.all([readOnly.session(), readOnly.session()])

    expect(nether).toBe(overworld)
    expect(await readOnly.session()).toBe(overworld)
  })

  it('plays on without a record, and says so, when the record cannot be written', async () => {
    const full = await open({ extra: 'pack-A', fsOverride: { async writeFile () { throw Object.assign(new Error('quota exceeded'), { code: 'ENOSPC' }) } } })

    expect(await full.layers()).toEqual(['vanilla', 'pack-A'])
    expect(fs.existsSync(record())).toBe(false)
    expect(full.notices).toEqual([{ message: expect.stringContaining('could not be saved'), isError: true }])
  })

  it('says the record was not saved when writes are silently dropped', async () => {
    const dropped = await open({ extra: 'pack-A', fsOverride: { async writeFile () {}, async rename () {} } })

    expect(await dropped.layers()).toEqual(['vanilla', 'pack-A'])
    expect(dropped.notices).toEqual([{ message: expect.stringContaining('could not be saved'), isError: true }])
  })

  it('waits for storage that reports a write finished before it is', async () => {
    // The browser's folder access backend answers before the file is closed, and renames by copying.
    const later = async (file: string, data: Uint8Array) => {
      await fs.promises.writeFile(file, new Uint8Array(0))
      setTimeout(() => fs.writeFileSync(file, data), 40)
    }
    const slow = await open({ extra: 'pack-A', fsOverride: {
      writeFile: later as any,
      async rename (from, to) {
        await later(to as string, fs.readFileSync(from))
        fs.rmSync(from)
      }
    } })

    expect(await slow.layers()).toEqual(['vanilla', 'pack-A'])
    expect(slow.notices).toEqual([])
    expect(await (await open({ extra: 'pack-B' })).layers()).toEqual(['vanilla', 'pack-A'])
  })

  it('leaves no manifest behind when a layer never arrives whole', async () => {
    const truncating = await open({ extra: 'pack-A', fsOverride: {
      writeFile: (async (file: string, data: Uint8Array) => fs.promises.writeFile(file, data.slice(0, 3))) as any
    } })

    expect(await truncating.layers()).toEqual(['vanilla', 'pack-A'])
    expect(fs.existsSync(record())).toBe(false)
    expect(truncating.notices).toEqual([{ message: expect.stringContaining('could not be saved'), isError: true }])
  })

  it('uses the record another tab made while this one was still reading its packs', async () => {
    const late = await open({ extra: 'pack-B', whileReading: async () => (await open({ extra: 'pack-A' })).layers() })

    expect(await late.layers()).toEqual(['vanilla', 'pack-A'])
    expect(await (await open()).layers()).toEqual(['vanilla', 'pack-A'])
  })

  it('records one world at a time, so two tabs end up with the same layers', async () => {
    const locks = turns()
    const keys: string[] = []
    const exclusive = async <T>(key: string, task: () => Promise<T>) => {
      keys.push(key)
      return locks(key, task)
    }
    const [one, two] = await Promise.all([open({ extra: 'pack-A', exclusive }), open({ extra: 'pack-B', exclusive })])

    const [first, second] = await Promise.all([one.layers(), two.layers()])

    expect(second).toEqual(first)
    expect(new Set(keys)).toEqual(new Set([path.join(world, 'mc-worldgen')]))
  })

  it('makes a second tab wait for a manifest that is still being written', async () => {
    let other: Promise<string[]> | undefined
    const first = await open({ extra: 'pack-A', fsOverride: {
      async rename (from, to) {
        // The folder backend shows an empty file while it is still being filled.
        const content = fs.readFileSync(from)
        fs.writeFileSync(to, '')
        other = (await open({ extra: 'pack-B' })).layers()
        other.catch(() => {})
        await new Promise(resolve => {
          setTimeout(resolve, 30)
        })
        fs.writeFileSync(to, content)
        fs.rmSync(from)
      }
    } })

    expect(await first.layers()).toEqual(['vanilla', 'pack-A'])
    expect(await other).toEqual(['vanilla', 'pack-A'])
  })

  it('writes no record where tabs cannot take turns, says so, and still honours one', async () => {
    const insecure = await open({ extra: 'pack-A', exclusive: null })

    expect(await insecure.layers()).toEqual(['vanilla', 'pack-A'])
    expect(fs.readdirSync(world)).toEqual([])
    expect(insecure.notices).toEqual([{ message: expect.stringContaining('secure connection'), isError: true }])

    await (await open({ extra: 'pack-A' })).layers()
    expect(await (await open({ extra: 'pack-B', exclusive: null })).layers()).toEqual(['vanilla', 'pack-A'])
  })

  const halfRename = async (_from: unknown, to: unknown) => {
    fs.writeFileSync(to as string, '')
    throw Object.assign(new Error('disk full'), { code: 'ENOSPC' })
  }

  it('removes the half written manifest of a failed rename, so the world still opens', async () => {
    const failed = await open({ extra: 'pack-A', fsOverride: { rename: halfRename } })

    expect(await failed.layers()).toEqual(['vanilla', 'pack-A'])
    expect(fs.existsSync(record())).toBe(false)
    expect(failed.notices).toEqual([{ message: expect.stringContaining('could not be saved'), isError: true }])
    expect(await (await open({ extra: 'pack-A' })).layers()).toEqual(['vanilla', 'pack-A'])
  })

  it('removes its temporary manifest when a failed copy-rename leaves it behind', async () => {
    const copyThenFail = async (from: unknown, to: unknown) => {
      fs.copyFileSync(from as string, to as string)
      throw Object.assign(new Error('disk full'), { code: 'ENOSPC' })
    }
    const failed = await open({ extra: 'pack-A', fsOverride: { rename: copyThenFail as any } })

    expect(await failed.layers()).toEqual(['vanilla', 'pack-A'])
    expect(fs.readdirSync(path.join(world, 'mc-worldgen')).filter(f => f.endsWith('.tmp'))).toEqual([])
    // The copied manifest is whole, so the record it names stays and the next visit honours it.
    expect(await (await open({ extra: 'pack-B' })).layers()).toEqual(['vanilla', 'pack-A'])
  })

  it('removes its temporary manifest when it does not read back whole', async () => {
    const unreadable = await open({ extra: 'pack-A', fsOverride: {
      writeFile: (async (file: string, data: Uint8Array) => fs.promises.writeFile(file, String(file).endsWith('.tmp') ? data.slice(0, 3) : data)) as any
    } })

    expect(await unreadable.layers()).toEqual(['vanilla', 'pack-A'])
    expect(fs.existsSync(record())).toBe(false)
    expect(fs.readdirSync(path.join(world, 'mc-worldgen')).filter(f => f.endsWith('.tmp'))).toEqual([])
    expect(unreadable.notices).toEqual([{ message: expect.stringContaining('could not be saved'), isError: true }])
  })

  it('removes a temporary manifest left by a crash on the next visit, and the record still loads', async () => {
    await (await open({ extra: 'pack-A' })).layers()
    const stale = path.join(world, 'mc-worldgen', 'manifest.json.k3j9x2.tmp')
    fs.writeFileSync(stale, '{"schema":1,')

    expect(await (await open({ extra: 'pack-B' })).layers()).toEqual(['vanilla', 'pack-A'])
    expect(fs.existsSync(stale)).toBe(false)
    expect(recorded().layers).toHaveLength(2)
  })

  it('removes a temporary manifest left by a crash before a world is recorded, and records the world', async () => {
    fs.mkdirSync(path.join(world, 'mc-worldgen'))
    const stale = path.join(world, 'mc-worldgen', 'manifest.json.zz81.tmp')
    fs.writeFileSync(stale, '')

    expect(await (await open({ extra: 'pack-A' })).layers()).toEqual(['vanilla', 'pack-A'])
    expect(fs.existsSync(stale)).toBe(false)
    expect(await (await open({ extra: 'pack-B' })).layers()).toEqual(['vanilla', 'pack-A'])
  })

  it('keeps a temporary manifest in a read-only world and still loads the record', async () => {
    await (await open({ extra: 'pack-A' })).layers()
    const stale = path.join(world, 'mc-worldgen', 'manifest.json.k3j9x2.tmp')
    fs.writeFileSync(stale, '{"schema":1,')

    expect(await (await open({ extra: 'pack-B', readOnly: true })).layers()).toEqual(['vanilla', 'pack-A'])
    expect(fs.existsSync(stale)).toBe(true)
  })

  it('stops generating when a half written manifest cannot be removed', async () => {
    const stuck = await open({ extra: 'pack-A', fsOverride: { rename: halfRename, async unlink () { throw new Error('locked') } } })

    await expect(stuck.layers()).rejects.toThrow(/worldgen datapack record is damaged/i)
  })

  it('records again over files left by an interrupted attempt', async () => {
    await (await open({ extra: 'pack-A' })).layers()
    const extra = recorded().layers[1]!
    fs.rmSync(record())
    fs.writeFileSync(path.join(world, 'mc-worldgen', `${extra.sha256}.zip`), 'pa')

    await (await open({ extra: 'pack-A' })).layers()
    expect(await (await open()).layers()).toEqual(['vanilla', 'pack-A'])
  })
})

describe('a damaged record stops generation instead of using other packs', () => {
  const damage: Array<[string, (extraFile: string) => void]> = [
    ['a missing layer', file => fs.rmSync(file)],
    ['an altered layer', file => fs.writeFileSync(file, 'pack-Z')],
    ['unreadable json', () => fs.writeFileSync(record(), '{')],
    ['an unknown schema', () => fs.writeFileSync(record(), JSON.stringify({ schema: 2, layers: [] }))],
    ['a record without vanilla', () => fs.writeFileSync(record(), JSON.stringify({ schema: 1, layers: [] }))],
    ['a layer name that leaves the folder', () => fs.writeFileSync(record(), JSON.stringify({ schema: 1, layers: [{ role: 'vanilla', variant: 'full', bytes: 1, sha256: '../../level.dat' }] }))],
  ]

  it.each(damage)('rejects %s, tells the player and changes no file', async (_name, break_) => {
    await (await open({ extra: 'pack-A' })).layers()
    break_(path.join(world, 'mc-worldgen', `${recorded().layers[1]!.sha256}.zip`))
    const snapshot = () => fs.readdirSync(path.join(world, 'mc-worldgen')).map(f => [f, fs.readFileSync(path.join(world, 'mc-worldgen', f), 'utf8')])
    const before = snapshot()

    const broken = await open({ extra: 'pack-B' })
    await expect(broken.layers()).rejects.toThrow(/worldgen datapack record/i)
    await expect(broken.layers()).rejects.toThrow()

    expect(snapshot()).toEqual(before)
    expect(broken.notices).toEqual([{ message: expect.stringContaining('worldgen datapack'), isError: true }])
  })
})
