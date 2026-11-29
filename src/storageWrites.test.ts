import { promisify } from 'util'
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { createStoredHandle, findUnstoredHandle, replaceFile, storePendingWrites } from './storageWrites'

/** sizes of everything committed to storage, in order */
let puts: number[] = []
/** runs right after storage took a copy of what is being stored */
let afterPut: ((size: number) => void) | undefined

/** while true, the browser has no room: it aborts a transaction that wrote something, after all its requests succeeded */
let storageFull = false

/**
 * The part of IndexedDB BrowserFS uses, in memory: saved worlds live on its async key-value file system. Transactions behave as in a
 * browser where that matters here: what one writes appears all at once when it completes, and nobody else sees it before. (A browser
 * lets readers run side by side; running every transaction after the one before it is an order it may also choose.)
 */
const memoryIndexedDB = () => {
  const data = new Map<string, ArrayBuffer>()
  const waiting: Array<() => void> = []

  const transaction = () => {
    const requests: Array<{ request: any, run: () => unknown }> = []
    const changes = new Map<string, ArrayBuffer | undefined>()
    let aborted = false
    const ask = (run: () => unknown) => {
      const request: any = {}
      requests.push({ request, run })
      return request
    }
    const put = (value: ArrayBuffer, key: string) => ask(() => {
      puts.push(value.byteLength)
      changes.set(key, structuredClone(value)) // IndexedDB copies what it stores
      afterPut?.(value.byteLength)
    })
    const store = {
      get: (key: string) => ask(() => (changes.has(key) ? changes.get(key) : data.get(key))),
      put,
      add: put,
      delete: (key: string) => ask(() => { changes.set(key, undefined) }),
    }
    const tx: any = {
      objectStore: () => store,
      abort () { aborted = true }
    }
    // one request at a time; a success handler may ask for more, and the transaction ends when none is left
    const step = () => {
      const next = aborted ? undefined : requests.shift()
      if (next) {
        next.request.onsuccess({ target: { result: next.run() } })
        setTimeout(step)
        return
      }
      if (!aborted && storageFull && changes.size) {
        tx.error = new DOMException('no room', 'QuotaExceededError')
        aborted = true
      }
      if (!aborted) {
        for (const [key, value] of changes) {
          if (value) data.set(key, value)
          else data.delete(key)
        }
      }
      if (aborted) tx.onabort?.()
      else tx.oncomplete?.()
      waiting.shift()
      if (waiting.length) setTimeout(waiting[0]!)
    }
    waiting.push(step)
    if (waiting.length === 1) setTimeout(step)
    return tx
  }

  const db = {
    objectStoreNames: { contains: () => true },
    transaction,
  }
  return {
    open () {
      const request: any = {}
      setTimeout(() => request.onsuccess({ target: { result: db } }))
      return request
    }
  }
}

let fs: any
const run = async (method: string, ...args: any[]) => promisify(fs[method])(...args) as Promise<any>
const read = async (path: string) => String(await run('readFile', path, 'utf8'))
/** inode records are small and constant: file contents in these tests are told apart by their size */
const CONTENT = 1000

beforeAll(async () => {
  // the library reads the global when it is loaded
  ;(globalThis as any).indexedDB = memoryIndexedDB()
  // the build the app bundles; the package has no entry point node can resolve
  const browserfs = await import('browserfs/dist/browserfs.mjs')
  await browserfs.configureAsync({ fs: 'MountableFileSystem', options: { '/data': { fs: 'IndexedDB' } } })
  fs = browserfs.BFSRequire('fs')
})

beforeEach(() => {
  puts = []
  afterPut = undefined
  storageFull = false
})

describe('replacing a saved file', () => {
  test('stores the new content without ever storing the file empty', async () => {
    await replaceFile(fs, '/data/level.dat', 'a'.repeat(CONTENT * 2))
    puts = []

    await replaceFile(fs, '/data/level.dat', 'b'.repeat(CONTENT))

    expect(puts).not.toContain(0)
    expect(puts.filter(size => size >= CONTENT)).toEqual([CONTENT])
    expect(await read('/data/level.dat')).toBe('b'.repeat(CONTENT))
  })

  test('grows a file, empties it and creates a missing one', async () => {
    await replaceFile(fs, '/data/player.dat', 'short')
    expect(await read('/data/player.dat')).toBe('short')
    await replaceFile(fs, '/data/player.dat', Buffer.from('much longer content'))
    expect(await read('/data/player.dat')).toBe('much longer content')
    await replaceFile(fs, '/data/player.dat', '')
    expect(await read('/data/player.dat')).toBe('')
  })

  test('reports that storage is full and keeps the old content', async () => {
    await replaceFile(fs, '/data/full.dat', 'old')
    storageFull = true

    await expect(replaceFile(fs, '/data/full.dat', 'new content')).rejects.toMatchObject({ code: 'ENOSPC' })

    storageFull = false
    expect(await read('/data/full.dat')).toBe('old')
  })

  test('fails like a plain write when the folder is missing', async () => {
    await expect(replaceFile(fs, '/data/missing/level.dat', 'x')).rejects.toMatchObject({ code: 'ENOENT' })
  })
})

describe('a file written in pieces', () => {
  const openRegion = async (path: string) => {
    const fd = await run('open', path, 'w+')
    const handle = createStoredHandle(path, fd, async () => run('fsync', fd))
    const write = async (text: string, position: number) => handle.write(async () => run('write', fd, Buffer.from(text), 0, text.length, position))
    return { handle, write, fd }
  }

  test('pieces are stored together, and the save waits for them', async () => {
    const { handle, write, fd } = await openRegion('/data/r.0.0.mca')
    puts = []

    await write('a'.repeat(CONTENT), 0)
    await write('b'.repeat(CONTENT), CONTENT)
    await write('c'.repeat(CONTENT), CONTENT * 2)

    // the open file knows its size before storage does: region files ask for it before growing
    expect(findUnstoredHandle('/data/r.0.0.mca')).toBe(handle)
    expect((await run('fstat', fd)).size).toBe(CONTENT * 3)
    await storePendingWrites()

    expect(puts.filter(size => size >= CONTENT)).toEqual([CONTENT * 3])
    expect(findUnstoredHandle('/data/r.0.0.mca')).toBeUndefined()
    expect(await read('/data/r.0.0.mca')).toBe('a'.repeat(CONTENT) + 'b'.repeat(CONTENT) + 'c'.repeat(CONTENT))
  })

  test('a piece written while the file is being stored reaches storage too', async () => {
    const { handle, write } = await openRegion('/data/r.1.0.mca')
    await write('o'.repeat(CONTENT), 0)

    let writing: Promise<unknown> | undefined
    afterPut = size => {
      if (size === CONTENT) writing ??= write('n'.repeat(CONTENT), 0)
    }
    await handle.store()
    await writing
    await storePendingWrites()

    expect(await read('/data/r.1.0.mca')).toBe('n'.repeat(CONTENT))
  })

  test('is stored by itself shortly after a write', async () => {
    const { write } = await openRegion('/data/r.2.0.mca')
    await write('chunk', 0)
    // Generous: it checks that storing happens unprompted, and a loaded machine runs the timer late.
    await vi.waitFor(async () => { expect(await read('/data/r.2.0.mca')).toBe('chunk') }, { timeout: 20_000 })
  }, 30_000)

  test('a failed store fails the save, and the next save stores the content', async () => {
    const fd = await run('open', '/data/r.3.0.mca', 'w+')
    let full = true
    const handle = createStoredHandle('/data/r.3.0.mca', fd, async () => {
      if (full) throw new Error('quota exceeded')
      return run('fsync', fd)
    })
    await handle.write(async () => run('write', fd, Buffer.from('chunk'), 0, 5, 0))

    await expect(storePendingWrites()).rejects.toThrow('quota exceeded')
    full = false
    await storePendingWrites()

    expect(await read('/data/r.3.0.mca')).toBe('chunk')
  })

  // BrowserFS reported a store as done before its transaction was, so a save could succeed with nothing stored
  test('a store the browser aborts for lack of space fails the save, and the next save stores the content', async () => {
    const { write } = await openRegion('/data/r.4.0.mca')
    await write('chunk', 0)
    storageFull = true

    await expect(storePendingWrites()).rejects.toMatchObject({ code: 'ENOSPC' })
    expect(findUnstoredHandle('/data/r.4.0.mca')).toBeDefined()

    storageFull = false
    await storePendingWrites()
    expect(await read('/data/r.4.0.mca')).toBe('chunk')
  })
})
