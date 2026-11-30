import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const lockPath = () => process.env.MCREF_LOCK ?? path.join(os.tmpdir(), 'mcref-single-instance.lock')

export interface LockHandle {
  path: string
  release: () => void
}

/** Enforce a single reference client at a time across agents. */
export const acquireLock = (pid = process.pid): LockHandle => {
  const file = lockPath()
  if (fs.existsSync(file)) {
    const existing = fs.readFileSync(file, 'utf8').trim()
    throw new Error(`mcref lock held by pid ${existing} (${file}); stop the other run first`)
  }
  fs.writeFileSync(file, `${pid}\n`, { flag: 'wx' })
  return {
    path: file,
    release () {
      try {
        if (fs.existsSync(file) && fs.readFileSync(file, 'utf8').trim() === String(pid)) fs.unlinkSync(file)
      } catch { /* ignore */ }
    },
  }
}
