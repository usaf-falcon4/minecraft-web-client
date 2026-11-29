// Runs the real server library on a temporary world folder, with level.dat writes slowed down so that overlapping ones show.
import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as nbt from 'prismarine-nbt'
import { registerLevelDatQueue } from './levelDatWriter'

const { createMCServer } = require('flying-squid/dist')
const { builtinPlugins } = require('flying-squid/dist/lib/modules')
const defaults = require('./defaultLocalServerOptions')

// The console logger takes over the terminal and breaks once a first server has closed.
const warnings: string[] = []
builtinPlugins.log = {
  server (serv: any) {
    const quiet = () => {}
    Object.assign(serv, { log: quiet, info: quiet, warn: (message: string) => warnings.push(message), err: quiet, _logBuffer: [], _errorBuffer: [] })
  },
}

const sleep = async (ms: number) => new Promise(resolve => { setTimeout(resolve, ms) })
const originalWriteFile = fs.promises.writeFile
const originalReadFile = fs.promises.readFile
const isLevelDat = (file: unknown) => String(file).endsWith('level.dat')

const cleanUp: Array<() => unknown> = []
afterEach(async () => {
  vi.restoreAllMocks()
  for (const task of cleanUp.splice(0).reverse()) await task()
  warnings.length = 0
})

const slowLevelDatWrites = () => {
  const writes = { started: 0, finished: 0, running: 0, mostAtOnce: 0, failNext: false }
  vi.spyOn(fs.promises, 'writeFile').mockImplementation(async (file: any, data: any, options?: any) => {
    if (!isLevelDat(file)) return originalWriteFile(file, data, options)
    writes.started++
    writes.mostAtOnce = Math.max(writes.mostAtOnce, ++writes.running)
    try {
      await sleep(50)
      if (writes.failNext) {
        writes.failNext = false
        throw new Error('storage is full')
      }
      await originalWriteFile(file, data, options)
      writes.finished++
    } finally {
      writes.running--
    }
  })
  return writes
}

const openNewWorld = async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'level-dat-'))
  cleanUp.push(() => fs.rmSync(folder, { recursive: true, force: true }))
  registerLevelDatQueue()
  const server = createMCServer({
    ...defaults,
    port: 0,
    version: '1.18.2',
    levelName: 'New World',
    worldFolder: folder,
    pluginsFolder: false,
    plugins: {},
    logging: false,
    savingInterval: false,
    generation: { name: 'superflat', options: { seed: '42' } },
  })
  cleanUp.push(async () => server.quit())
  await new Promise<void>(resolve => { server.once('pluginsReady', () => resolve()) })
  const readData = async () => {
    const { parsed } = await nbt.parse(await originalReadFile(path.join(folder, 'level.dat')))
    return nbt.simplify(parsed).Data
  }
  return { server, readData }
}

describe('level.dat of a running world', () => {
  it('is written by one writer at a time when the app saves a new world as it starts', async () => {
    const writes = slowLevelDatWrites()
    const { server, readData } = await openNewWorld()

    await server.writeLevelDat() // the app's first save
    await vi.waitFor(() => expect(writes.finished).toBe(2)) // and the library's own first write

    expect(writes.mostAtOnce).toBe(1)
    expect(warnings.filter(message => message.includes('level.dat'))).toEqual([])
    expect(await readData()).toMatchObject({
      LevelName: 'New World',
      Version: { Name: '1.18.2' },
      generatorName: 'flat',
      RandomSeed: [0, 42],
      GameRules: {},
      DayTime: expect.any(Array),
    })
  }, 60_000)

  it('is still written after a write failed', async () => {
    const writes = slowLevelDatWrites()
    const { server, readData } = await openNewWorld()
    await vi.waitFor(() => expect(writes.finished).toBe(1))

    writes.failNext = true
    const failed = server.writeLevelDat()
    const next = server.writeLevelDat()
    await expect(failed).rejects.toThrow('storage is full')
    await next

    expect(writes.finished).toBe(2)
    expect((await readData()).LevelName).toBe('New World')
  }, 60_000)

  it('keeps a write made while the player is being saved', async () => {
    const writes = slowLevelDatWrites()
    const { server, readData } = await openNewWorld()
    await vi.waitFor(() => expect(writes.finished).toBe(1))
    const player = { save: async () => ({ type: 'compound', value: { XpTotal: { type: 'int', value: 7 } } }) }
    server.players.push(player)
    cleanUp.push(() => { server.players.splice(server.players.indexOf(player), 1) })

    // the server's autosave writes between the player save reading level.dat and writing it back
    let autosave: Promise<void> | undefined
    vi.spyOn(fs.promises, 'readFile').mockImplementation(async (file: any, options?: any) => {
      const content = await originalReadFile(file, options)
      if (isLevelDat(file) && !autosave) {
        server.time = 6000
        autosave = server.writeLevelDat()
        await sleep(150)
      }
      return content as any
    })
    await server.savePlayersSingleplayer()
    await autosave

    expect(writes.mostAtOnce).toBe(1)
    const data = await readData()
    expect(data.DayTime).toEqual([0, 6000])
    // the library's level.dat write leaves the player out (playerdata/ holds it); it never carries an older one over
    expect(data.Player).toBeUndefined()
  }, 60_000)
})
