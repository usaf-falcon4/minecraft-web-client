import { createHash } from 'crypto'
import fs from 'fs'
import os from 'os'
import path from 'path'
import readline from 'readline'
import { paths } from '../paths'
import type { ImageInfo, PackKey } from '../schema'
import { readJson } from '../util'

export interface ArchiveResourceRow {
  pack: PackKey
  container: string
  path: string
  kind: string
  bytes: number
  sha256: string
  category: string
  image?: ImageInfo
}

export interface InventoryPackage {
  path: string
  bytes: number
  sha256: string
  enabledByFilename: boolean
  category: string
  entryKinds: Record<string, number>
  namespaces: string[]
  resourceCount: number
  mods: Array<{ modid?: string, name?: string, version?: string }>
}

export interface InventoryPack {
  sourceRoot: string
  manifestName: string
  manifestVersion: string
  minecraft: { version: string }
  packages: InventoryPackage[]
}

export interface OverlapRow {
  pack: PackKey
  path: string
  containers: string[]
  note?: string
}

/** Streams a JSONL file, yielding parsed rows that pass `filter`. The archive ledger is ~32 MB, so it is never loaded whole. */
export async function *streamJsonl<T> (file: string, filter?: (row: T) => boolean): AsyncGenerator<T> {
  const rl = readline.createInterface({ input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity })
  for await (const line of rl) {
    if (!line.trim()) continue
    const row = JSON.parse(line) as T
    if (!filter || filter(row)) yield row
  }
}

export const archiveResourcesFile = () => path.join(paths.evidenceDir, 'archive-resources.jsonl')

export const loadContainerResources = async (pack: PackKey, container: string) => {
  const rows: ArchiveResourceRow[] = []
  for await (const row of streamJsonl<ArchiveResourceRow>(archiveResourcesFile(), r => r.pack === pack && r.container === container)) rows.push(row)
  return rows
}

/**
 * Loose files have no archive to hash, so their "container sha256" is a digest of the ledger's whole `loose-files` row set
 * (sorted `path\0sha256` lines). It pins the ledger; every extracted file is still hash-verified against the real file.
 */
export const looseFilesDigest = async (pack: PackKey) => {
  const rows = await loadContainerResources(pack, 'loose-files')
  if (rows.length === 0) throw new Error(`no loose-files rows in the ledger for ${pack}`)
  return createHash('sha256').update(rows.map(r => `${r.path}\0${r.sha256}\n`).sort().join('')).digest('hex')
}

/** Index of every resource path in a pack, used to tell "missing from pack" apart from "not in this batch". */
export const loadPackPathIndex = async (pack: PackKey) => {
  const index = new Map<string, string[]>()
  for await (const row of streamJsonl<ArchiveResourceRow>(archiveResourcesFile(), r => r.pack === pack)) {
    const list = index.get(row.path) ?? []
    list.push(row.container)
    index.set(row.path, list)
  }
  return index
}

let inventoryCache: { packs: Record<PackKey, InventoryPack> } | undefined
export const loadInventory = () => {
  inventoryCache ??= readJson(path.join(paths.evidenceDir, 'inventory.json'))
  return inventoryCache!
}

export const getInventoryPack = (pack: PackKey) => {
  const entry = loadInventory().packs[pack]
  if (!entry) throw new Error(`pack ${pack} not found in inventory.json`)
  return entry
}

export const getInventoryPackage = (pack: PackKey, container: string) => getInventoryPack(pack).packages.find(p => p.path === container)

/** The ledger records install folders as `~/...` so it names no particular user. */
export const expandHome = (dir: string) => (dir.startsWith('~/') ? path.join(os.homedir(), dir.slice(2)) : dir)

/** Source root for a pack; overridable per pack with MODPIPE_ROOT_VOLTZ / MODPIPE_ROOT_CREATE_GUNS_BOATS. */
export const getSourceRoot = (pack: PackKey) => {
  const envName = `MODPIPE_ROOT_${pack.toUpperCase().replaceAll('-', '_')}`
  return process.env[envName] ?? expandHome(getInventoryPack(pack).sourceRoot)
}

export const loadOverlaps = (pack: PackKey) => {
  const rows = readJson<OverlapRow[]>(path.join(paths.evidenceDir, 'overlapping-resource-paths.json'))
  return rows.filter(r => r.pack === pack)
}

export const resetLedgerCache = () => {
  inventoryCache = undefined
}
