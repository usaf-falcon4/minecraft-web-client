import { dirname } from 'path'

/**
 * Adds Node's `mkdir(path, { recursive: true })` to the BrowserFS `fs`, which reads the second argument as a mode only: the call
 * failed with ENOENT when a parent was missing (`DIM-1/region` of a new world, so the nether and the end had no storage) and with
 * EEXIST when the folder was already there (the local server then skipped the write that followed it).
 */
export const addRecursiveMkdir = (fs: any) => {
  const mkdir = fs.mkdir.bind(fs)
  const call = async (method: (...args: any[]) => void, ...args: any[]) => new Promise<any>((resolve, reject) => {
    method(...args, (err, result) => (err ? reject(err) : resolve(result)))
  })
  const statIfExists = async (path: string) => call(fs.stat.bind(fs), path).catch(err => {
    if (err.code === 'ENOENT') return undefined
    throw err
  })

  const makeWithParents = async (path: string, mode: number) => {
    const stats = await statIfExists(path)
    // nothing to write, so this also succeeds on read-only mounts
    if (stats?.isDirectory()) return
    const parent = dirname(path)
    if (!stats && parent !== path) await makeWithParents(parent, mode)
    try {
      await call(mkdir, path, mode)
    } catch (err) {
      // another call may have created it in the meantime
      if (err.code !== 'EEXIST' || !(await statIfExists(path))?.isDirectory()) throw err
    }
  }

  fs.mkdir = (path: string, ...args: any[]) => {
    const [options, callback] = args
    if (!options?.recursive) {
      mkdir(path, ...args)
      return
    }
    void makeWithParents(path, options.mode ?? 0o777).then(() => callback(null), callback)
  }
}
