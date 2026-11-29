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
  unlink: (file: string) => Promise<void>
}

export interface LayerSessionDeps {
  fs: LayerFs
  /** which vanilla pack this build ships */
  variant: VanillaVariant
  bundled: () => Promise<Uint8Array>
  current: () => Promise<CurrentLayers>
  notify: (message: string, isError: boolean) => void
  /** runs `task` with no other holder of `key` in any tab. Without it no record is written */
  exclusive?: <T>(key: string, task: () => Promise<T>) => Promise<T>
  /** how long to wait for a written file to read back whole; 10 s by default */
  settle?: { attempts: number, delayMs: number }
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

/**
 * Waits until the file reads back as written. Some browser storage reports a write finished before it is (folder access),
 * and writes to a read-only mount are dropped without failing.
 */
const confirmStored = async ({ fs, settle = { attempts: 100, delayMs: 100 } }: LayerSessionDeps, file: string, data: Uint8Array) => {
  const expected = digest(data)
  for (let attempt = 0; attempt < settle.attempts; attempt++) {
    // eslint-disable-next-line no-await-in-loop
    const stored = await fs.readFile(file).catch(() => undefined)
    if (stored?.length === data.length && digest(stored) === expected) return
    // eslint-disable-next-line no-await-in-loop
    await new Promise(resolve => {
      setTimeout(resolve, settle.delayMs)
    })
  }
  throw new Error(`${path.basename(file)} was not stored`)
}

const writeRecord = async (deps: LayerSessionDeps, dir: string, layers: Array<{ role: RecordedLayer['role'], data: Uint8Array }>) => {
  const { fs, variant } = deps
  await fs.mkdir(path.dirname(dir)).catch(() => {})
  await fs.mkdir(dir).catch(error => { if (error?.code !== 'EEXIST') throw error })
  const records: RecordedLayer[] = []
  for (const { role, data } of layers) {
    const sha256 = digest(data)
    // Only reached without a manifest, so a file already here was left by an interrupted attempt.
    const file = path.join(dir, `${sha256}.zip`)
    // eslint-disable-next-line no-await-in-loop
    await fs.writeFile(file, data)
    // eslint-disable-next-line no-await-in-loop
    await confirmStored(deps, file, data)
    records.push({ role, sha256, bytes: data.length, ...role === 'vanilla' ? { variant } : {} })
  }
  // Last, and by rename: a manifest only ever names layers that are fully stored.
  const manifest = new TextEncoder().encode(JSON.stringify({ schema: 1, layers: records }, undefined, 2))
  const temporary = path.join(dir, `${MANIFEST}.${Math.random().toString(36).slice(2)}.tmp`)
  try {
    await fs.writeFile(temporary, manifest)
    await confirmStored(deps, temporary, manifest)
    try {
      // The folder backend renames by copying, so a failure can leave the manifest empty or partly written.
      await fs.rename(temporary, path.join(dir, MANIFEST))
      await confirmStored(deps, path.join(dir, MANIFEST), manifest)
    } catch (error) {
      // A readable manifest stays. A broken one would block the world, so it goes.
      const readable = await readRecord(fs, dir).then(() => true, () => false)
      if (!readable) await fs.unlink(path.join(dir, MANIFEST)).catch(() => {})
      throw error
    }
  } finally {
    // Whatever failed, the temporary file goes: nothing reads it. After a good rename it is already gone, so this is a no-op.
    await fs.unlink(temporary).catch(() => {})
  }
}

const TEMPORARY_MANIFEST = /^manifest\.json\.[\da-z]*\.tmp$/

/** Removes temporary manifests left behind by a crash. Best-effort: a folder that cannot be read is left alone. Never touches manifest.json or the layer packs. */
const sweepTemporaries = async (fs: LayerFs, dir: string) => {
  const names = await fs.readdir(dir).catch(() => [] as string[])
  await Promise.all(names.filter(name => TEMPORARY_MANIFEST.test(name)).map(async name => fs.unlink(path.join(dir, name)).catch(() => {})))
}

const resolveLayers = async ({ worldFolder, readOnly }: LayerWorld, deps: LayerSessionDeps): Promise<Uint8Array[]> => {
  const { fs, bundled, current, notify, exclusive } = deps
  const dir = worldFolder === undefined ? undefined : path.join(worldFolder, WORLD_LAYERS_DIR)
  // Reading takes a turn too: another tab may be in the middle of writing the manifest.
  const readInTurn = async (recordDir: string) => (exclusive ? exclusive(recordDir, async () => readRecord(fs, recordDir)) : readRecord(fs, recordDir))
  const record = dir === undefined ? undefined : await readInTurn(dir)
  if (record) {
    // A record exists, so no tab is writing one now: any temporary manifest here was left by a crash.
    // A read-only world is never written, so its files stay as they are.
    if (!readOnly) await sweepTemporaries(fs, dir!)
    return loadRecorded(dir!, record, deps)
  }

  const [vanilla, { overlays, uncertain }] = await Promise.all([bundled(), current()])
  const layers = [vanilla, ...overlays.map(overlay => overlay.data)]
  if (dir === undefined || readOnly) return layers
  if (!exclusive) {
    // Without turns, two tabs could each record the world and the later one would replace what the first generates with.
    notify('This world cannot keep its worldgen datapacks without a secure connection (https or localhost). New terrain follows your current packs.', true)
    return layers
  }

  return exclusive(dir, async () => {
    // Another tab may have recorded this world while the packs above were being read.
    const made = await readRecord(fs, dir)
    if (made) return loadRecorded(dir, made, deps)

    // Being recorded now, inside the turn: temporary manifests here are from an earlier crash.
    await sweepTemporaries(fs, dir)
    const existing = await hasSavedChunks(fs, worldFolder!)
    if (existing && uncertain) {
      notify('A worldgen datapack could not be checked, so this world was not fixed to its packs yet. Reopen it to try again.', true)
      return layers
    }
    try {
      await writeRecord(deps, dir, [{ role: 'vanilla', data: vanilla }, ...overlays])
    } catch (error) {
      console.warn('could not record the worldgen datapacks of this world', error)
      // Throws, and so stops generation, if a broken manifest is still there: the next visit could not open the world.
      const left = await readRecord(fs, dir)
      if (left) return loadRecorded(dir, left, deps)
      notify('The worldgen datapacks of this world could not be saved with it, so new terrain follows your current packs.', true)
      return layers
    }
    if (existing) notify('This world now keeps its own worldgen datapacks. Changing your packs no longer changes it.', false)
    // What is on disk decides: it is what the next visit will load.
    return loadRecorded(dir, (await readRecord(fs, dir))!, deps)
  })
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
