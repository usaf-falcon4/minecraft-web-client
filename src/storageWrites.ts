/**
 * Writes to browser storage. BrowserFS on IndexedDB keeps an open file in memory and stores the whole file on every sync.
 */
import { promisify } from 'util'

/**
 * Replaces the content of a file in one commit. BrowserFS's own writeFile stores the file empty first and the content after, so a page
 * that closes in between (a quit, a reload, a tab killed by the system) leaves it empty: a world with an empty level.dat does not load.
 */
export const replaceFile = async (fs: any, path: string, data: Uint8Array | string, encoding: BufferEncoding = 'utf8') => {
  const content = typeof data === 'string' ? Buffer.from(data, encoding) : Buffer.isBuffer(data) ? data : Buffer.from(data)
  let fd: number
  try {
    fd = await promisify(fs.open)(path, 'r+')
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
    // a new file: there is nothing to lose
    return promisify(fs.writeFile)(path, content)
  }
  try {
    if (content.length) await promisify(fs.write)(fd, content, 0, content.length, 0)
    await promisify(fs.ftruncate)(fd, content.length)
  } finally {
    await promisify(fs.close)(fd) // stores the file
  }
}

/** changes of a file written in pieces are collected for this long before they are stored together */
const STORE_DELAY_MS = 100

export type StoredHandle = ReturnType<typeof createStoredHandle>

const unstored = new Set<StoredHandle>()

/**
 * Stores a file that stays open and is written in pieces (region files). Storing it after every piece copies the whole file several
 * times per chunk, so pieces are collected and stored together. Writes and stores run one after another: BrowserFS forgets that a file
 * changed when it was written while being stored.
 */
export const createStoredHandle = (path: string, fd: number, sync: () => Promise<unknown>) => {
  let queue: Promise<unknown> = Promise.resolve()
  let changed = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const enqueue = async <T> (task: () => Promise<T>) => {
    const result = queue.then(task)
    queue = result.catch(() => {})
    return result
  }
  const handle = {
    path,
    fd,
    /** whether storage is behind the open file */
    get changed () {
      return changed
    },
    async write<T> (task: () => Promise<T>) {
      return enqueue(async () => {
        const result = await task()
        changed = true
        unstored.add(handle)
        timer ??= setTimeout(() => {
          handle.store().catch(err => console.warn(`Could not store ${path}`, err))
        }, STORE_DELAY_MS)
        return result
      })
    },
    /** Resolves once everything written so far is in storage. */
    async store () {
      clearTimeout(timer)
      timer = undefined
      return enqueue(async () => {
        if (!changed) return
        await sync()
        changed = false
        unstored.delete(handle)
      })
    }
  }
  return handle
}

/** The open file at this path that storage is behind on, if there is one. */
export const findUnstoredHandle = (path: string) => [...unstored].find(handle => handle.path === path)

/** Resolves once everything written to open files is in storage. A save is only complete after this. */
export const storePendingWrites = async () => {
  // a failure is reported only once no other file is still being stored
  const results = await Promise.allSettled([...unstored].map(async handle => handle.store()))
  const failed = results.find(result => result.status === 'rejected')
  if (failed) throw failed.reason
}
