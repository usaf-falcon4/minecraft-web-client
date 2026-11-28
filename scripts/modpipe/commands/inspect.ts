import { classifyResourcePath } from '../ids'
import { openContainer } from '../jar'
import { getInventoryPack, getInventoryPackage, getSourceRoot, loadContainerResources } from '../ledger'
import type { PackKey } from '../schema'
import { sha256 } from '../util'

export interface InspectResult {
  container: string
  containerSha256: { ledger?: string, actual?: string, match: boolean | undefined }
  namespaces: string[]
  byKind: Record<string, number>
  byRole: Record<string, number>
  ledgerEntries: number
  drift: { missingFromContainer: string[], shaMismatch: Array<{ path: string, ledger: string, actual: string }>, extraInContainer: string[] }
}

const IGNORED_EXTRA = /\.class$|\/$/

/** Re-reads a container and compares every non-class entry with the ledger. Read-only. */
export const inspectContainer = async (pack: PackKey, container: string): Promise<InspectResult> => {
  const rows = await loadContainerResources(pack, container)
  if (rows.length === 0) throw new Error(`no ledger rows for ${pack} container ${container}`)
  const opened = await openContainer(getSourceRoot(pack), container)
  const ledgerSha = container.includes('!/') ? undefined : getInventoryPackage(pack, container)?.sha256
  const actualSha = opened.sha256Source ? sha256(opened.sha256Source) : undefined

  const byKind: Record<string, number> = {}
  const byRole: Record<string, number> = {}
  const namespaces = new Set<string>()
  const drift: InspectResult['drift'] = { missingFromContainer: [], shaMismatch: [], extraInContainer: [] }
  const ledgerPaths = new Set<string>()

  for (const row of rows) {
    ledgerPaths.add(row.path)
    byKind[row.kind] = (byKind[row.kind] ?? 0) + 1
    const info = classifyResourcePath(row.path)
    if (info) {
      byRole[info.role] = (byRole[info.role] ?? 0) + 1
      namespaces.add(info.namespace)
    }
    const entry = opened.get(row.path)
    if (!entry) {
      drift.missingFromContainer.push(row.path)
      continue
    }
    const actual = sha256(await entry.read())
    if (actual !== row.sha256) drift.shaMismatch.push({ path: row.path, ledger: row.sha256, actual })
  }
  for (const entry of opened.list()) {
    if (!IGNORED_EXTRA.test(entry.path) && !ledgerPaths.has(entry.path) && !entry.path.toLowerCase().endsWith('.jar')) drift.extraInContainer.push(entry.path)
  }

  return {
    container,
    containerSha256: { ledger: ledgerSha, actual: actualSha, match: ledgerSha && actualSha ? ledgerSha === actualSha : undefined },
    namespaces: [...namespaces].sort(),
    byKind,
    byRole,
    ledgerEntries: rows.length,
    drift,
  }
}

export const listPackContainers = (pack: PackKey) => getInventoryPack(pack).packages
  .map(p => ({ path: p.path, resources: p.resourceCount, namespaces: p.namespaces, mods: p.mods.map(m => m.name ?? m.modid).filter(Boolean) }))
  .sort((a, b) => a.path.localeCompare(b.path))
