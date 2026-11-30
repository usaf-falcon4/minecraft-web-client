import { execFileSync } from 'node:child_process'
import process from 'node:process'

export interface StopResult {
  stopped: number
  forceStopped: number
  saveMayBeIncomplete: boolean
  message: string
}

/** Find Java processes whose command line includes client.args (reference client pattern). */
export const listReferencePids = (): number[] => {
  if (process.platform === 'win32') {
    try {
      const out = execFileSync(
        'powershell.exe',
        ['-NoProfile', '-Command',
          `Get-CimInstance Win32_Process -Filter "Name = 'java.exe'" | Where-Object { $_.CommandLine -match 'client\\.args' } | ForEach-Object { $_.ProcessId }`],
        { encoding: 'utf8', windowsHide: true },
      )
      return out.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(Number).filter(n => Number.isFinite(n))
    } catch {
      return []
    }
  }
  try {
    const out = execFileSync('ps', ['-eo', 'pid,args'], { encoding: 'utf8' })
    return out.split(/\n/).filter(line => /client\.args/.test(line)).map(line => Number(line.trim().split(/\s+/)[0])).filter(n => Number.isFinite(n))
  } catch {
    return []
  }
}

const tryKill = (pid: number, force: boolean) => {
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', force ? ['/PID', String(pid), '/F'] : ['/PID', String(pid)], { stdio: 'ignore', windowsHide: true })
    } else {
      process.kill(pid, force ? 'SIGKILL' : 'SIGTERM')
    }
    return true
  } catch {
    return false
  }
}

const sleep = (ms: number) => {
  try {
    execFileSync(process.execPath, ['-e', `setTimeout(() => {}, ${ms})`], { stdio: 'ignore', windowsHide: true, timeout: ms + 1000 })
  } catch {
    const end = Date.now() + ms
    while (Date.now() < end) { /* spin */ }
  }
}

/**
 * Graceful close of every reference client, then force-stop after timeout.
 * Reports when the save may be incomplete.
 */
export const stopInstances = (timeoutSeconds = 45): StopResult => {
  const initial = listReferencePids()
  if (initial.length === 0) {
    return { stopped: 0, forceStopped: 0, saveMayBeIncomplete: false, message: 'no reference instance running' }
  }
  for (const pid of initial) tryKill(pid, false)

  const deadline = Date.now() + timeoutSeconds * 1000
  while (Date.now() < deadline && listReferencePids().length > 0) sleep(1000)

  const left = listReferencePids()
  let forceStopped = 0
  for (const pid of left) {
    if (tryKill(pid, true)) forceStopped++
  }
  if (forceStopped > 0) {
    return {
      stopped: initial.length,
      forceStopped,
      saveMayBeIncomplete: true,
      message: `graceful close timed out; force-stopped ${forceStopped} instance(s) (save may be incomplete)`,
    }
  }
  return {
    stopped: initial.length,
    forceStopped: 0,
    saveMayBeIncomplete: false,
    message: 'instance closed gracefully',
  }
}
