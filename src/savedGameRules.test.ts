// A world's game rules are text in level.dat. Opening and saving the world on the built-in server must not change them,
// and the day must run or stand still as the saved `doDaylightCycle` says.
import fs from 'fs'
import { createRequire } from 'module'
import os from 'os'
import path from 'path'
import zlib from 'zlib'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { createMCServer } = require('flying-squid/dist')
const { writeLevelDat } = require('flying-squid/dist/levelDat')
const { builtinPlugins } = require('flying-squid/dist/lib/modules')
const serverLibrary = createRequire(require.resolve('flying-squid/dist'))
const nbt = serverLibrary('prismarine-nbt')
const { level } = serverLibrary('prismarine-provider-anvil')
const defaults = require('./defaultLocalServerOptions')

// The console logger takes over the terminal and breaks once a first server has closed.
const quiet = () => {}
builtinPlugins.log = {
  server (serv: any) {
    Object.assign(serv, { log: quiet, info: quiet, warn: quiet, err: quiet, _logBuffer: [], _errorBuffer: [] })
  },
}

const VERSION = '1.21.4'

const cleanUp: Array<() => unknown> = []
afterEach(async () => {
  // in order: a server closes before its world folder goes
  for (const task of cleanUp.splice(0).reverse()) await task() // eslint-disable-line no-await-in-loop
})

/** A world folder whose level.dat holds `rules` the way the game writes them. */
const savedWorld = async (rules: Record<string, string>) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'game-rules-'))
  cleanUp.push(() => fs.rmSync(folder, { recursive: true, force: true }))
  const file = path.join(folder, 'level.dat')
  await writeLevelDat(file, { RandomSeed: [0, 1], Version: { Name: VERSION }, generatorName: 'flat', LevelName: 'rules', time: 1000 })
  const { parsed } = await nbt.parse(fs.readFileSync(file))
  parsed.value.Data.value.GameRules.value = Object.fromEntries(Object.entries(rules).map(([name, value]) => [name, { type: 'string', value }]))
  fs.writeFileSync(file, zlib.gzipSync(nbt.writeUncompressed(parsed)))
  return folder
}

const storedRules = async (folder: string) => (await level.readLevel(path.join(folder, 'level.dat'))).GameRules

const open = async (worldFolder: string) => {
  const server = createMCServer({
    ...defaults, port: 0, version: VERSION, worldFolder, pluginsFolder: false, plugins: {}, logging: false, generation: { name: 'superflat', options: {} },
  })
  cleanUp.push(async () => server.quit())
  await new Promise<void>(resolve => { server.once('pluginsReady', () => resolve()) })
  return server
}

/** One session with the world: open, save, close. */
const openAndSave = async (folder: string) => {
  const server = await open(folder)
  await server.writeLevelDat()
  await server.quit()
  cleanUp.pop()
  return server.gamerules
}

/** The tick on which the server moves the time of day. */
const passASecond = async (server: any) => {
  server.emit('tick', 0.05, 20)
  await new Promise(resolve => { setTimeout(resolve, 100) })
}

describe('game rules of a saved world', () => {
  it('are stored unchanged after the world is saved and opened again', async () => {
    const rules = { doDaylightCycle: 'false', keepInventory: 'true', mobGriefing: 'false', randomTickSpeed: '3', spawnRadius: '10' }
    const folder = await savedWorld(rules)
    await openAndSave(folder)
    expect(await storedRules(folder)).toEqual(rules)
    expect(await openAndSave(folder)).toMatchObject({ keepInventory: true, mobGriefing: false })
    expect(await storedRules(folder)).toEqual(rules)
  }, 60_000)

  it('runs the day in a world saved with the daylight cycle on', async () => {
    const server = await open(await savedWorld({ doDaylightCycle: 'true' }))
    await passASecond(server)
    await vi.waitFor(() => expect(server.time).toBeGreaterThan(1000))
  }, 60_000)

  it('stops the day in a world saved with the daylight cycle off, until the rule is turned on', async () => {
    const server = await open(await savedWorld({ doDaylightCycle: 'false' }))
    await passASecond(server)
    expect(server.time).toBe(1000)
    await server.handleCommand('gamerule doDaylightCycle true')
    await passASecond(server)
    await vi.waitFor(() => expect(server.time).toBeGreaterThan(1000))
  }, 60_000)
})
