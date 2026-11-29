// level.dat holds far more than the built-in server writes: spawn point, difficulty, world settings, mod data. A save
// must keep what the server does not own, in worlds made by the game as much as in its own.
import fs from 'fs'
import { createRequire } from 'module'
import os from 'os'
import path from 'path'
import zlib from 'zlib'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { createMCServer } = require('flying-squid/dist')
const { builtinPlugins } = require('flying-squid/dist/lib/modules')
const nbt = createRequire(require.resolve('flying-squid/dist'))('prismarine-nbt')
const defaults = require('./defaultLocalServerOptions')

// The console logger takes over the terminal and breaks once a first server has closed.
const quiet = () => {}
builtinPlugins.log = {
  server (serv: any) {
    Object.assign(serv, { log: quiet, info: quiet, warn: quiet, err: quiet, _logBuffer: [], _errorBuffer: [] })
  },
}

const VERSION = '1.21.4'
const originalReadFile = fs.promises.readFile

const cleanUp: Array<() => unknown> = []
afterEach(async () => {
  vi.restoreAllMocks()
  // in order: a server closes before its world folder goes
  for (const task of cleanUp.splice(0).reverse()) await task() // eslint-disable-line no-await-in-loop
})

const tag = (type: string, value: unknown) => ({ type, value })
const compound = (value: Record<string, unknown>) => tag('compound', value)

/** What the game (and a mod loader, beside `Data`) puts in level.dat, mostly nothing the server knows. */
const gameLevelDat = () => ({
  type: 'compound',
  name: '',
  value: {
    Data: compound({
      LevelName: tag('string', 'From the game'),
      Version: compound({ Id: tag('int', 4189), Name: tag('string', VERSION), Series: tag('string', 'main'), Snapshot: tag('byte', 0) }),
      DataVersion: tag('int', 4189),
      RandomSeed: tag('long', [0, 42]),
      DayTime: tag('long', [0, 1000]),
      Time: tag('long', [0, 123_456]),
      LastPlayed: tag('long', [300, 5]),
      SpawnX: tag('int', 5),
      SpawnY: tag('int', 70),
      SpawnZ: tag('int', -9),
      SpawnAngle: tag('float', 90),
      hardcore: tag('byte', 1),
      Difficulty: tag('byte', 3),
      GameType: tag('int', 1),
      BorderSize: tag('double', 5000),
      GameRules: compound({ keepInventory: tag('string', 'true'), spawnRadius: tag('string', '10') }),
      WorldGenSettings: compound({
        seed: tag('long', [7, -7]),
        dimensions: compound({ 'minecraft:overworld': compound({ type: tag('string', 'minecraft:overworld') }) }),
      }),
      DataPacks: compound({ Enabled: tag('list', { type: 'string', value: ['vanilla'] }), Disabled: tag('list', { type: 'end', value: [] }) }),
      ScheduledEvents: tag('list', { type: 'end', value: [] }),
      ints: tag('intArray', [1, -2]),
      bytes: tag('byteArray', [3, -4]),
      longs: tag('longArray', [[5, -6]]),
      Player: compound({ XpTotal: tag('int', 99) }),
    }),
    fml: compound({ ModList: tag('list', { type: 'compound', value: [{ ModId: tag('string', 'voltz') }] }) }),
  },
})

/** The entries a save may change. `Player` is left out: playerdata/ holds it. */
const OWNED = new Set(['LevelName', 'Version', 'RandomSeed', 'DayTime', 'LastPlayed', 'GameRules', 'generatorName', 'version', 'allowCommands', 'Player'])
const keptEntries = (level: any) => ({
  beside: level.value.fml,
  version: level.value.Data.value.Version,
  data: Object.fromEntries(Object.entries(level.value.Data.value).filter(([name]) => !OWNED.has(name))),
})

const worldFolder = (levelDat: Buffer) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'level-data-'))
  cleanUp.push(() => fs.rmSync(folder, { recursive: true, force: true }))
  fs.writeFileSync(path.join(folder, 'level.dat'), levelDat)
  return folder
}

const gameWorld = () => worldFolder(zlib.gzipSync(nbt.writeUncompressed(gameLevelDat())))

const readRaw = async (folder: string) => (await nbt.parse(await originalReadFile(path.join(folder, 'level.dat')), 'big')).parsed

const open = async (folder: string) => {
  const server = createMCServer({
    ...defaults, port: 0, version: VERSION, worldFolder: folder, pluginsFolder: false, plugins: {}, logging: false, savingInterval: false,
    generation: { name: 'superflat', options: { seed: '42' } },
  })
  cleanUp.push(async () => server.quit())
  await new Promise<void>(resolve => { server.once('pluginsReady', () => resolve()) })
  return server
}

describe('level.dat entries the server does not own', () => {
  it('are kept through saves, while the owned ones follow the server', async () => {
    const folder = gameWorld()
    const server = await open(folder)

    server.time = 6000
    await server.writeLevelDat()
    // the player save puts the player into level.dat; the next save of the level takes it out again, as playerdata/ is newer
    server.players.push({ save: async () => compound({ XpTotal: tag('int', 7) }) })
    cleanUp.push(() => server.players.pop())
    await server.savePlayersSingleplayer()
    expect((await readRaw(folder)).value.Data.value.Player.value.XpTotal.value).toBe(7)
    server.time = 7000
    await server.writeLevelDat()

    const saved = await readRaw(folder)
    expect(keptEntries(saved)).toEqual(keptEntries(gameLevelDat()))
    const data = saved.value.Data.value
    expect(data.Player).toBeUndefined()
    expect(data.DayTime.value).toEqual([0, 7000])
    expect(data.LastPlayed.value[0]).toBeGreaterThan(300)
    expect(data.GameRules).toEqual((gameLevelDat().value.Data.value as Record<string, unknown>).GameRules)
  }, 60_000)

  it('are kept when a later save finds level.dat empty, damaged or gone', async () => {
    const folder = gameWorld()
    const file = path.join(folder, 'level.dat')
    const server = await open(folder)
    await server.writeLevelDat()

    for (const damage of [() => fs.writeFileSync(file, ''), () => fs.writeFileSync(file, 'half a file'), () => fs.rmSync(file)]) {
      damage()
      await server.writeLevelDat() // eslint-disable-line no-await-in-loop
      expect(keptEntries(await readRaw(folder))).toEqual(keptEntries(gameLevelDat())) // eslint-disable-line no-await-in-loop
    }
  }, 60_000)

  it('stay in a copy when a level.dat that cannot be read is replaced', async () => {
    const damaged = zlib.gzipSync(nbt.writeUncompressed(gameLevelDat())).subarray(0, 60)
    const folder = worldFolder(damaged)
    // the server writes a level.dat for a world without a readable one as soon as it starts
    await open(folder)
    // generous: it checks that the write happens, and a loaded machine takes its time
    await vi.waitFor(async () => { await readRaw(folder) }, 30_000)

    const copies = fs.readdirSync(folder).filter(name => name.startsWith('level.dat_unreadable'))
    expect(copies).toHaveLength(1)
    expect(fs.readFileSync(path.join(folder, copies[0]))).toEqual(damaged)
  }, 60_000)

  it('are not overwritten when storage fails to read them', async () => {
    const folder = gameWorld()
    const server = await open(folder)
    vi.spyOn(fs.promises, 'readFile').mockImplementation(async (file: any, options?: any) => {
      if (String(file).endsWith('level.dat')) throw Object.assign(new Error('storage is not answering'), { code: 'EIO' })
      return originalReadFile(file, options) as any
    })

    await expect(server.writeLevelDat()).rejects.toThrow('storage is not answering')

    expect(await readRaw(folder)).toEqual(expect.objectContaining({ value: gameLevelDat().value }))
  }, 60_000)
})
