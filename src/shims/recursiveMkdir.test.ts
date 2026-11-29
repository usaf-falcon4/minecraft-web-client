import { promisify } from 'util'
import { beforeAll, describe, expect, test } from 'vitest'
import { addRecursiveMkdir } from './recursiveMkdir'

/** The part of IndexedDB BrowserFS uses, in memory: the world folders live on its async key-value file system. */
const memoryIndexedDB = () => {
  const data = new Map<string, ArrayBuffer>()
  const request = (run: () => any) => {
    const req: any = {}
    setTimeout(() => {
      let result: any
      try {
        result = run()
      } catch {
        req.onerror({ preventDefault () {} })
        return
      }
      req.onsuccess({ target: { result } })
    })
    return req
  }
  const store = {
    get: (key: string) => request(() => data.get(key)),
    put: (value: ArrayBuffer, key: string) => request(() => { data.set(key, value) }),
    add: (value: ArrayBuffer, key: string) => request(() => {
      if (data.has(key)) throw new Error('key exists')
      data.set(key, value)
    }),
    delete: (key: string) => request(() => { data.delete(key) }),
  }
  const db = {
    objectStoreNames: { contains: () => true },
    transaction: () => ({ objectStore: () => store, abort () {} }),
  }
  return { open: () => request(() => db) }
}

let fs: any
const run = async (method: string, ...args: any[]) => promisify(fs[method]).apply(fs, args)

beforeAll(async () => {
  // the library reads the global when it is loaded
  ;(globalThis as any).indexedDB = memoryIndexedDB()
  // the build the app bundles; the package has no entry point node can resolve
  const browserfs = await import('browserfs/dist/browserfs.mjs')
  await browserfs.configureAsync({ fs: 'MountableFileSystem', options: { '/data': { fs: 'IndexedDB' } } })
  fs = browserfs.BFSRequire('fs')
  addRecursiveMkdir(fs)
  await run('mkdir', '/data/world', { recursive: true })
})

describe('world folders in browser storage', () => {
  test('the nether and end region folders are created with their missing parents', async () => {
    // one after the other: this stand-in does not isolate transactions like IndexedDB does
    await run('mkdir', '/data/world/DIM-1/region', { recursive: true })
    await run('mkdir', '/data/world/DIM1/region', { recursive: true })
    await run('writeFile', '/data/world/DIM-1/region/r.0.0.mca', 'nether')
    expect(await run('readFile', '/data/world/DIM-1/region/r.0.0.mca', 'utf8')).toBe('nether')
    expect(await run('readdir', '/data/world/DIM1')).toEqual(['region'])
  })

  test('recursive mkdir accepts an existing folder but not a file in its place', async () => {
    await run('mkdir', '/data/world/playerdata', { recursive: true })
    await run('writeFile', '/data/world/playerdata/player.json', '{}')
    await run('mkdir', '/data/world/playerdata', { recursive: true })
    expect(await run('readdir', '/data/world/playerdata')).toEqual(['player.json'])
    await expect(run('mkdir', '/data/world/playerdata/player.json', { recursive: true })).rejects.toMatchObject({ code: 'EEXIST' })
  })

  // patches/browserfs: these threw "reading 'toStats'" inside the library and never called back
  test.each([
    ['mkdir', ['/data/world/missing/region']],
    ['unlink', ['/data/world/missing/level.dat']],
    ['rename', ['/data/world/missing/level.dat', '/data/world/level.dat']],
  ])('%s under a missing folder fails with ENOENT', async (method, args) => {
    await expect(run(method, ...args)).rejects.toMatchObject({ code: 'ENOENT' })
  })
})
