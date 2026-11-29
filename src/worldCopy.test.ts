import { mkdir, mkdtemp, readFile, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { copyWorldFile, listWorldFiles, nearestRegionsFirst } from './worldCopy'

// the app's `path` is the posix one, whatever system it runs on
vi.mock('path', async () => {
  const { posix } = await vi.importActual<typeof import('path')>('path')
  return { ...posix, default: posix }
})

let folder: string

const make = async (path: string) => {
  await mkdir(path.slice(0, path.lastIndexOf('/')), { recursive: true })
  await writeFile(path, `content of ${path}`)
}

beforeEach(async () => {
  folder = (await mkdtemp(`${tmpdir()}/world-copy-`)).replaceAll('\\', '/')
})

afterEach(async () => {
  await rm(folder, { recursive: true, force: true })
})

describe('copying a world', () => {
  test('copies every file of the listed files and folders, however deep, as files', async () => {
    const world = `${folder}/world`
    const files = [
      'level.dat',
      'region/r.0.0.mca',
      'playerdata/player.dat',
      'Warp files/home.yml',
      'mc-worldgen/data/biomes/plains.json'
    ]
    for (const file of files) {
      // eslint-disable-next-line no-await-in-loop
      await make(`${world}/${file}`)
    }
    await make(`${world}/region/notes.txt`)
    await make(`${world}/not-listed/file`)
    const roots = ['region', 'level.dat', 'playerdata', 'Warp files', 'icon.png', 'mc-worldgen']

    const listed = await listWorldFiles(world, roots)
    const copy = `${folder}/saved/copy`
    await Promise.all(listed.map(async file => copyWorldFile(world, copy, file)))

    expect(listed.sort()).toEqual([...files].sort())
    for (const file of files) {
      // eslint-disable-next-line no-await-in-loop
      expect(await readFile(`${copy}/${file}`, 'utf8')).toBe(`content of ${world}/${file}`)
    }
  })

  // the order used to be a spiral around region 0,0 sized by the player's distance to the files: elsewhere the copy failed
  test('copies the regions nearest to the player first and drops none, wherever the player is', () => {
    const files = ['region/r.0.0.mca', 'region/r.5.-1.mca', 'region/r.3.0.mca']

    expect(nearestRegionsFirst(files, { x: 5, z: 0 })).toEqual(['region/r.5.-1.mca', 'region/r.3.0.mca', 'region/r.0.0.mca'])
    expect(nearestRegionsFirst([], { x: 5, z: 0 })).toEqual([])
  })
})
