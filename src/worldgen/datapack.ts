// Datapacks of the noise world generator (minecraft-worldgen):
//  - the bundled vanilla `data/` zip (built by `pnpm build-worldgen-datapack`; Mojang's data only),
//  - `gendata-ext.zip` next to the app (regular builds only, downloaded at build time, see rsbuild.config.ts; never part of single file builds),
//  - an optional pack the player loads themselves (a worldgen datapack .jar / .zip). It is stored in IndexedDB on this device and layered on top of vanilla;
//    it is never part of the app bundle (third-party datapacks usually do not allow redistribution).
// A saved world keeps the layers it was first generated with (worldLayers.ts); the choices here apply to worlds without them.
// The noise generator adapter (flying-squid `worldGenerations/noise.ts`) reads `globalThis.__MC_WORLDGEN_DATAPACK_URL`: a function returning the pack URLs (lowest priority first).
// The vanilla zip is emitted as a file (regular build) or inlined as a data: url (single file build), see the .zip rule in rsbuildSharedConfig.ts.
import fs from 'fs'
import { proxy } from 'valtio'
import { filterDatapack } from 'minecraft-worldgen/dist/data/pack'
// `generated/mc-worldgen-data.zip`, or `mc-worldgen-data-slim-structures.zip` (essential structures only) in the slim build (see the alias in rsbuildSharedConfig.ts)
import bundledUrl from 'worldgen-bundled-pack.zip'
import type { DatapackProvider } from './providerBinding'
import { createLayerSession, type CurrentLayers, type LayerFs, type LayerWorld, type Overlay } from './worldLayers'

export const worldgenPackState = proxy({
  /** `gendata-ext.zip` was found next to the app and is layered on top of vanilla for every new world */
  builtinExt: false,
  status: 'loading' as 'loading' | 'none' | 'loaded',
  name: '',
  files: 0,
  bytes: 0,
  error: ''
})

const DB = 'mc-worldgen'
const STORE = 'datapacks'
const KEY = 'extra'

const idb = async <T>(run: (store: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode = 'readonly') => new Promise<T>((resolve, reject) => {
  const open = indexedDB.open(DB, 1)
  open.onupgradeneeded = () => open.result.createObjectStore(STORE)
  open.onerror = () => reject(open.error)
  open.onsuccess = () => {
    const req = run(open.result.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }
})

interface StoredPack { name: string, files: number, data: Blob }
let extraPack: StoredPack | undefined
/** the stored pack could not be read, so there may be one */
let extraUnchecked = false

const setExtra = (pack: StoredPack | undefined) => {
  extraPack = pack
  extraUnchecked = false
  worldgenPackState.status = pack ? 'loaded' : 'none'
  worldgenPackState.name = pack?.name ?? ''
  worldgenPackState.files = pack?.files ?? 0
  worldgenPackState.bytes = pack?.data.size ?? 0
}

let builtinExtUrl: string | undefined
/** neither found nor clearly absent: offline, or the server failed */
let builtinExtUnchecked = false
const detectBuiltinExt = async () => {
  if (process.env.SINGLE_FILE_BUILD === 'true') return
  try {
    const url = new URL('gendata-ext.zip', globalThis.location?.href).href
    const res = await fetch(url, { method: 'HEAD' })
    // a dev server / SPA fallback answers 200 with html for unknown paths
    if (res.ok && !(res.headers.get('content-type') ?? '').includes('text/html')) {
      builtinExtUrl = url
      worldgenPackState.builtinExt = true
    } else if (!res.ok && res.status !== 404) {
      builtinExtUnchecked = true
    }
  } catch {
    builtinExtUnchecked = true
  }
}

const ready = (async () => {
  await detectBuiltinExt()
  try {
    setExtra(await idb<StoredPack | undefined>(s => s.get(KEY)))
  } catch (err) {
    console.warn('worldgen datapack storage unavailable', err)
    setExtra(undefined)
    extraUnchecked = true
  }
})()

const fetchPack = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`worldgen datapack fetch failed ${res.status}: ${url.slice(0, 120)}`)
  return new Uint8Array(await res.arrayBuffer())
}

const currentLayers = async (): Promise<CurrentLayers> => {
  await ready
  const overlays: Overlay[] = []
  if (builtinExtUrl) overlays.push({ role: 'extension', data: await fetchPack(builtinExtUrl) })
  if (extraPack) overlays.push({ role: 'extra', data: new Uint8Array(await extraPack.data.arrayBuffer()) })
  return { overlays, uncertain: builtinExtUnchecked || extraUnchecked }
}

const worldFs: LayerFs = {
  readFile: async file => fs.promises.readFile(file) as any,
  writeFile: async (file, data) => fs.promises.writeFile(file, Buffer.from(data) as any),
  mkdir: async dir => fs.promises.mkdir(dir),
  rename: async (from, to) => fs.promises.rename(from, to),
  readdir: async dir => fs.promises.readdir(dir) as any,
  stat: async file => fs.promises.stat(file) as any,
  unlink: async file => fs.promises.unlink(file)
}

const packUrl = (data: Uint8Array) => URL.createObjectURL(new Blob([data], { type: 'application/zip' }))

/** Web Locks exist only in secure contexts; without them the record is still checked again before it is written. */
const exclusive = async <T>(key: string, task: () => Promise<T>): Promise<T> => {
  return navigator.locks ? navigator.locks.request(`mc-worldgen:${key}`, task) : task()
}

/**
 * The datapack URLs of one local server, for its generation options (see providerBinding.ts). The URLs live as long as the
 * page: a replaced server can still be running and generating for guests.
 */
export const createWorldgenProvider = (world: LayerWorld): DatapackProvider => {
  const layers = createLayerSession(world, {
    fs: worldFs,
    variant: process.env.SLIM_BUILD === 'true' ? 'slim' : 'full',
    bundled: async () => fetchPack(bundledUrl),
    current: currentLayers,
    notify (message, isError) { globalThis.showNotification?.(message, '', isError) },
    exclusive
  })
  let urls: Promise<string[]> | undefined
  return async () => {
    urls ??= layers().then(list => list.map(data => packUrl(data)))
    return urls
  }
}

/**
 * URLs of the datapack zips, lowest priority first, for generators without a server of their own (the perf page): the
 * device's current packs, read after the stored pack is loaded.
 */
;(globalThis as any).__MC_WORLDGEN_DATAPACK_URL = async () => {
  const { overlays } = await currentLayers()
  return [bundledUrl, ...overlays.map(overlay => packUrl(overlay.data))]
}

/** reads a datapack (.jar / .zip) chosen by the player, keeps only what the generator reads and stores it on this device */
export const loadExtraDatapack = async (file: File) => {
  worldgenPackState.error = ''
  try {
    const { data, files } = filterDatapack(new Uint8Array(await file.arrayBuffer()))
    const pack: StoredPack = { name: file.name, files, data: new Blob([data], { type: 'application/zip' }) }
    await idb(s => s.put(pack, KEY), 'readwrite')
    setExtra(pack)
  } catch (err: any) {
    worldgenPackState.error = String(err?.message ?? err)
  }
}

export const removeExtraDatapack = async () => {
  await idb(s => s.delete(KEY), 'readwrite')
  setExtra(undefined)
  worldgenPackState.error = ''
}
