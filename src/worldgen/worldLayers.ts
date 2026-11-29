// The datapack layers of one noise world, stored in `<world>/mc-worldgen/` so the world keeps generating the same terrain
// whatever is chosen on the device later, and carries its packs when it is copied or exported.
// `manifest.json` lists the layers, lowest priority first; each layer is stored as `<sha256>.zip`.
// Design: docs/superpowers/specs/2026-11-28-world-datapack-record-design.md
import { createHash } from 'crypto'
import path from 'path'

export const WORLD_LAYERS_DIR = 'mc-worldgen'

const MANIFEST = 'manifest.json'
const ROLES = ['vanilla', 'extension', 'extra'] as const

export type VanillaVariant = 'full' | 'slim'
export interface Overlay { role: 'extension' | 'extra', data: Uint8Array }
/** What this device would layer on top of vanilla right now. `uncertain`: a pack may exist but could not be checked. */
export interface CurrentLayers { overlays: Overlay[], uncertain: boolean }

interface RecordedLayer { role: typeof ROLES[number], sha256: string, bytes: number, variant?: VanillaVariant }

export interface LayerFs {
  readFile: (file: string) => Promise<Uint8Array>
  writeFile: (file: string, data: Uint8Array) => Promise<void>
  mkdir: (dir: string) => Promise<unknown>
  rename: (from: string, to: string) => Promise<void>
  readdir: (dir: string) => Promise<string[]>
  stat: (file: string) => Promise<{ isDirectory: () => boolean }>
}

export interface LayerSessionDeps {
  fs: LayerFs
  /** which vanilla pack this build ships */
  variant: VanillaVariant
  bundled: () => Promise<Uint8Array>
  current: () => Promise<CurrentLayers>
  notify: (message: string, isError: boolean) => void
}

export interface LayerWorld { worldFolder?: string, readOnly: boolean }

const digest = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')
const isMissing = (error: any) => error?.code === 'ENOENT'

const damaged = (reason: string) => new Error(`This world's worldgen datapack record is damaged: ${reason}. Restore its ${WORLD_LAYERS_DIR} folder to keep generating it.`)

const parseManifest = (json: string) => {
  let manifest: any
  try {
    manifest = JSON.parse(json)
  } catch {
    throw damaged('the manifest is not readable')
  }
  const layers = manifest?.layers as RecordedLayer[]
  if (manifest?.schema !== 1 || !Array.isArray(layers)) throw damaged('the manifest has an unknown format')
  const order = layers.map(layer => ROLES.indexOf(layer?.role))
  const valid = order[0] === 0 && order.every((position, i) => position >= 0 && (i === 0 || position > order[i - 1]!)) &&
    layers.every(layer => /^[\da-f]{64}$/.test(layer.sha256) && Number.isInteger(layer.bytes)) &&
    ['full', 'slim'].includes(layers[0]!.variant!)
  if (!valid) throw damaged('the manifest lists unexpected layers')
  return layers
}

const readRecord = async (fs: LayerFs, dir: string) => {
  let data: Uint8Array
  try {
    data = await fs.readFile(path.join(dir, MANIFEST))
  } catch (error) {
    if (isMissing(error)) return
    throw damaged(`the manifest cannot be read (${(error as Error).message})`)
  }
  return parseManifest(new TextDecoder().decode(data))
}

const loadRecorded = async (dir: string, layers: RecordedLayer[], { fs, variant, bundled }: LayerSessionDeps) => {
  return Promise.all(layers.map(async layer => {
    // The same variant stays matched to the generator code that ships with it.
    if (layer.role === 'vanilla' && layer.variant === variant) return bundled()
    let data: Uint8Array
    try {
      data = await fs.readFile(path.join(dir, `${layer.sha256}.zip`))
    } catch (error) {
      throw damaged(`the ${layer.role} pack cannot be read (${(error as Error).message})`)
    }
    if (data.length !== layer.bytes || digest(data) !== layer.sha256) throw damaged(`the ${layer.role} pack was altered`)
    return data
  }))
}

/** Whether any dimension has saved chunks. Anything unreadable counts as yes, the careful answer. */
const hasSavedChunks = async (fs: LayerFs, dir: string, depth = 0): Promise<boolean> => {
  let names: string[]
  try {
    names = await fs.readdir(dir)
  } catch (error) {
    return !isMissing(error)
  }
  for (const name of names) {
    if (name.endsWith('.mca')) return true
    const child = path.join(dir, name)
    // eslint-disable-next-line no-await-in-loop
    if (depth < 4 && (await fs.stat(child).then(s => s.isDirectory(), () => false)) && await hasSavedChunks(fs, child, depth + 1)) return true
  }
  return false
}

const writeRecord = async (fs: LayerFs, dir: string, variant: VanillaVariant, layers: Array<{ role: RecordedLayer['role'], data: Uint8Array }>) => {
  await fs.mkdir(path.dirname(dir)).catch(() => {})
  await fs.mkdir(dir).catch(error => { if (error?.code !== 'EEXIST') throw error })
  const records: RecordedLayer[] = []
  for (const { role, data } of layers) {
    const sha256 = digest(data)
    // Only reached without a manifest, so a file already here was left by an interrupted attempt.
    // eslint-disable-next-line no-await-in-loop
    await fs.writeFile(path.join(dir, `${sha256}.zip`), data)
    records.push({ role, sha256, bytes: data.length, ...role === 'vanilla' ? { variant } : {} })
  }
  // Last, and by rename: a manifest only ever names layers that are fully stored.
  const temporary = path.join(dir, `${MANIFEST}.tmp`)
  await fs.writeFile(temporary, new TextEncoder().encode(JSON.stringify({ schema: 1, layers: records }, undefined, 2)))
  await fs.rename(temporary, path.join(dir, MANIFEST))
  // The browser file system drops writes to a read-only mount without failing, so read the record back.
  if (!await readRecord(fs, dir)) throw new Error('the record was not stored')
}

const resolveLayers = async ({ worldFolder, readOnly }: LayerWorld, deps: LayerSessionDeps): Promise<Uint8Array[]> => {
  const { fs, variant, bundled, current, notify } = deps
  const dir = worldFolder === undefined ? undefined : path.join(worldFolder, WORLD_LAYERS_DIR)
  const record = dir === undefined ? undefined : await readRecord(fs, dir)
  if (record) return loadRecorded(dir!, record, deps)

  const [vanilla, { overlays, uncertain }] = await Promise.all([bundled(), current()])
  const layers = [vanilla, ...overlays.map(overlay => overlay.data)]
  if (dir === undefined || readOnly) return layers

  const existing = await hasSavedChunks(fs, worldFolder!)
  if (existing && uncertain) {
    notify('A worldgen datapack could not be checked, so this world was not fixed to its packs yet. Reopen it to try again.', true)
    return layers
  }
  try {
    await writeRecord(fs, dir, variant, [{ role: 'vanilla', data: vanilla }, ...overlays])
  } catch (error) {
    console.warn('could not record the worldgen datapacks of this world', error)
    notify('The worldgen datapacks of this world could not be saved with it, so new terrain follows your current packs.', true)
    return layers
  }
  if (existing) notify('This world now keeps its own worldgen datapacks. Changing your packs no longer changes it.', false)
  return layers
}

/** The layers for one run of the server: decided on the first request and then the same for every dimension. */
export const createLayerSession = (world: LayerWorld, deps: LayerSessionDeps) => {
  let layers: Promise<Uint8Array[]> | undefined
  return async () => {
    layers ??= resolveLayers(world, deps).catch(error => {
      deps.notify(`Terrain generation stopped: ${(error as Error).message} (worldgen datapack)`, true)
      throw error
    })
    return layers
  }
}
