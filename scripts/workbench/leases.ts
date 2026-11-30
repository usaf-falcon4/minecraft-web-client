import fs from 'node:fs'
import path from 'node:path'

export interface FileLease {
  path: string
  owner: string
  task: string
  acquiredAt: string
  heartbeatAt: string
}

export interface LeaseLedger {
  schema: 'workbench-leases-v1'
  project: string
  leases: FileLease[]
}

const ledgerPath = (workbenchDir: string) => path.join(workbenchDir, 'leases.json')

export const loadLeases = (workbenchDir: string): LeaseLedger => {
  const file = ledgerPath(workbenchDir)
  if (!fs.existsSync(file)) {
    return { schema: 'workbench-leases-v1', project: path.basename(workbenchDir), leases: [] }
  }
  return JSON.parse(fs.readFileSync(file, 'utf8')) as LeaseLedger
}

export const saveLeases = (workbenchDir: string, ledger: LeaseLedger) => {
  fs.mkdirSync(workbenchDir, { recursive: true })
  fs.writeFileSync(ledgerPath(workbenchDir), JSON.stringify(ledger, null, 2) + '\n', 'utf8')
}

export const acquireLease = (workbenchDir: string, opts: { path: string, owner: string, task: string }): FileLease => {
  const ledger = loadLeases(workbenchDir)
  const existing = ledger.leases.find(l => l.path === opts.path && l.owner !== opts.owner)
  if (existing) throw new Error(`lease conflict on ${opts.path}: held by ${existing.owner} (${existing.task})`)
  const now = new Date().toISOString()
  const lease: FileLease = { path: opts.path, owner: opts.owner, task: opts.task, acquiredAt: now, heartbeatAt: now }
  ledger.leases = [...ledger.leases.filter(l => !(l.path === opts.path && l.owner === opts.owner)), lease]
  saveLeases(workbenchDir, ledger)
  return lease
}

export const releaseLease = (workbenchDir: string, filePath: string, owner: string) => {
  const ledger = loadLeases(workbenchDir)
  ledger.leases = ledger.leases.filter(l => !(l.path === filePath && l.owner === owner))
  saveLeases(workbenchDir, ledger)
}

/** Flag leases whose heartbeat is older than maxAgeMs. */
export const staleLeases = (workbenchDir: string, maxAgeMs: number, now = Date.now()): FileLease[] => {
  const ledger = loadLeases(workbenchDir)
  return ledger.leases.filter(l => now - Date.parse(l.heartbeatAt) >= maxAgeMs)
}
