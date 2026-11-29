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

interface Setup {
  vanilla?: string
  variant?: VanillaVariant
  extension?: string
  extra?: string
  uncertain?: boolean
  worldFolder?: string | null
  readOnly?: boolean
  fsOverride?: Partial<typeof fs.promises>
}

/** One server session on a device with the given packs. Returns what the generator would load, and what the player was told. */
const open = async ({ vanilla = 'vanilla', variant = 'full', extension, extra, uncertain = false, worldFolder = world, readOnly = false, fsOverride }: Setup = {}) => {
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
    current: async () => current,
    notify: (message, isError) => notices.push({ message, isError })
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
