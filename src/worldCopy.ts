import fs from 'fs'
import { dirname, join } from 'path'
import { mkdirRecursive } from './mkdirRecursive'

/**
 * The files of a world, as paths relative to its folder, found at or anywhere under `rootPaths`. Of the `region` folder only the
 * region files count. A root that does not exist is skipped; anything else that cannot be read fails, so no copy is silently
 * incomplete.
 */
export const listWorldFiles = async (worldFolder: string, rootPaths: readonly string[]) => {
  const files: string[] = []
  const add = async (path: string, isRoot = false) => {
    let stats
    try {
      stats = await fs.promises.stat(join(worldFolder, path))
    } catch (err) {
      if (isRoot && err.code === 'ENOENT') return
      throw err
    }
    if (!stats.isDirectory()) {
      files.push(path)
      return
    }
    const names = await fs.promises.readdir(join(worldFolder, path))
    await Promise.all(names.map(async name => add(join(path, name))))
  }
  await Promise.all(rootPaths.map(async root => add(root, true)))
  return files.filter(file => !file.startsWith('region/') || file.endsWith('.mca'))
}

/** Copies one file of a world to the same place in another folder, creating the folders it is in. */
export const copyWorldFile = async (worldFolder: string, targetFolder: string, file: string) => {
  const target = join(targetFolder, file)
  await mkdirRecursive(dirname(target))
  await fs.promises.writeFile(target, await fs.promises.readFile(join(worldFolder, file)) as any)
}

/** Region files (`.../r.<x>.<z>.mca`) ordered by their distance from a region, so those around the player are copied first. */
export const nearestRegionsFirst = (files: readonly string[], center: { x: number, z: number }) => {
  const distance = (file: string) => {
    const [x, z] = file.split('/').at(-1)!.split('.').slice(1, 3).map(Number)
    return Math.max(Math.abs(x - center.x), Math.abs(z - center.z))
  }
  return [...files].sort((a, b) => distance(a) - distance(b))
}
