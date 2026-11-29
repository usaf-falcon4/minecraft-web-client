// Opens saved and new worlds on the real server library, to keep their terrain the same across library upgrades.
import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { registerOpenCraft } from './register'
import { ColumnBuilder } from './worldgen/column'

const { createMCServer } = require('flying-squid/dist')
const { writeLevelDat } = require('flying-squid/dist/levelDat')
const generations = require('flying-squid/dist/lib/generations')
const { builtinPlugins } = require('flying-squid/dist/lib/modules')
const diamondSquare = require('../shims/diamondSquare')
const defaults = require('../defaultLocalServerOptions')

// The console logger takes over the terminal and breaks once a first server has closed.
const quiet = () => {}
builtinPlugins.log = {
  server (serv: any) {
    Object.assign(serv, { log: quiet, info: quiet, warn: quiet, err: quiet, _logBuffer: [], _errorBuffer: [] })
  },
}

const OLD_SEED = 123_456_789

const cleanUp: Array<() => unknown> = []
afterEach(async () => {
  for (const task of cleanUp.splice(0).reverse()) await task()
})

/** A world folder as saved before the upgrade: the seed is the pair [n, 0]. */
const savedWorld = async (generatorName: string, version: string) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'opencraft-world-'))
  cleanUp.push(() => fs.rmSync(folder, { recursive: true, force: true }))
  await writeLevelDat(path.join(folder, 'level.dat'), {
    RandomSeed: [OLD_SEED, 0], Version: { Name: version }, generatorName, LevelName: 'old', allowCommands: 1, time: 0, GameRules: {},
  })
  return folder
}

const open = async (version: string, generator: string, worldFolder?: string, seed?: number | string) => {
  registerOpenCraft()
  const server = createMCServer({
    ...defaults,
    port: 0,
    version,
    worldFolder,
    pluginsFolder: false,
    plugins: {},
    logging: false,
    generation: { name: generator, options: { seed } },
  })
  cleanUp.push(async () => server.quit())
  await new Promise<void>(resolve => { server.once('pluginsReady', () => resolve()) })
  return server
}

const chunkOf = async (generate: any) => JSON.stringify((await generate(3, -2)).toJson())

const oldClassicChunk = async (version: string) => {
  const tall = version.startsWith('1.18')
  const { getRenamedData } = require('flying-squid/dist/blockRenames')
  return chunkOf(diamondSquare({ version, seed: OLD_SEED, worldHeight: tall ? 384 : 256, minY: tall ? -64 : 0, getRenamedData }))
}

describe('worlds on the server library', () => {
  for (const version of ['1.16.5', '1.18.2']) {
    for (const savedName of ['default', 'diamond_square']) {
      it(`keeps the terrain of a saved ${savedName} world on ${version}`, async () => {
        const server = await open(version, 'opencraft', await savedWorld(savedName, version))
        expect(server.overworld.generatorName).toBe('classic')
        expect(await chunkOf(server.overworldOriginalGenerator)).toBe(await oldClassicChunk(version))
      }, 60_000)
    }
  }

  it('starts an OpenCraft world older than 1.18 on the Classic generator', async () => {
    const server = await open('1.16.5', 'opencraft', undefined, OLD_SEED)
    expect(await chunkOf(server.overworldOriginalGenerator)).toBe(await oldClassicChunk('1.16.5'))
  }, 60_000)

  it('builds a saved random-seed OpenCraft world from the same number as before', async () => {
    const server = await open('1.18.2', 'opencraft', await savedWorld('opencraft', '1.18.2'))
    const world = server.overworldOriginalGenerator.openCraft as ColumnBuilder
    expect(world.terrain.seed).toBe(OLD_SEED)
  }, 60_000)

  it('saves a new world whose seed fills both words, and reopens it unchanged', async () => {
    // Both 32-bit halves have their top bit set.
    const seed = '-1234567890123'
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'opencraft-world-'))
    cleanUp.push(() => fs.rmSync(folder, { recursive: true, force: true }))
    const first = await open('1.18.2', 'classic', folder, seed)
    await first.writeLevelDat()
    await first.quit()
    cleanUp.pop()
    const again = await open('1.18.2', 'opencraft', folder)
    expect(again.overworld.generatorName).toBe('classic')
    expect(again.seed).toBe(BigInt(seed))
  }, 60_000)

  it('reopens a new noise world as noise, also with a seed that looks like an older save', async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'opencraft-world-'))
    cleanUp.push(() => fs.rmSync(folder, { recursive: true, force: true }))
    // An empty low word is how older saves stored their seed.
    const seed = String(7n << 32n)
    const first = await open('1.18.2', 'noise', folder, seed)
    await first.writeLevelDat()
    await first.quit()
    cleanUp.pop()
    const again = await open('1.18.2', 'opencraft', folder)
    expect(again.overworld.generatorName).toBe('noise')
    expect(again.seed).toBe(BigInt(seed))
  }, 60_000)

  it('gives the Nether of an older world the number its seed was', async () => {
    registerOpenCraft()
    const chunk = async (seed: unknown) => chunkOf(generations.nether({ version: '1.16.5', seed, worldHeight: 256, minY: 0 }))
    expect(await chunk(BigInt(OLD_SEED) << 32n)).toBe(await chunk(OLD_SEED))
  }, 60_000)
})
