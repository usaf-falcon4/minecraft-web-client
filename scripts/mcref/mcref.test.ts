import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { collectRun } from './collect'
import { acquireLock } from './lock'
import { parsePackId } from './packs'
import { pinWindow } from './prepare'
import { runScenario } from './run'

const temps: string[] = []
const tmp = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcref-test-'))
  temps.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('parsePackId', () => {
  it('accepts known packs and rejects others', () => {
    expect(parsePackId('create')).toBe('create')
    expect(parsePackId('voltz')).toBe('voltz')
    expect(parsePackId('vanilla-1.21.4')).toBe('vanilla-1.21.4')
    expect(() => parsePackId('bedrock')).toThrow(/unknown pack/)
  })
})

describe('pinWindow', () => {
  it('writes override width and height into options.txt', () => {
    const game = path.join(tmp(), 'game')
    fs.mkdirSync(game, { recursive: true })
    pinWindow(game, 1280, 720)
    const text = fs.readFileSync(path.join(game, 'options.txt'), 'utf8')
    expect(text).toContain('overrideWidth:1280')
    expect(text).toContain('overrideHeight:720')
    expect(text).toContain('fullscreen:false')
  })
})

describe('acquireLock', () => {
  it('refuses a second lock while the first is held', () => {
    const prev = process.env.MCREF_LOCK
    process.env.MCREF_LOCK = path.join(tmp(), 'lock')
    const first = acquireLock(111)
    expect(() => acquireLock(222)).toThrow(/lock held/)
    first.release()
    const second = acquireLock(222)
    second.release()
    process.env.MCREF_LOCK = prev
  })
})

describe('collectRun', () => {
  it('copies manifest, logs and traces into the collect directory', () => {
    const runDir = tmp()
    const game = path.join(runDir, 'game')
    fs.mkdirSync(path.join(game, 'logs'), { recursive: true })
    fs.writeFileSync(path.join(runDir, 'mcref-manifest.json'), '{"schema":"mcref-manifest-v1"}\n')
    fs.writeFileSync(path.join(game, 'logs', 'latest.log'), 'hello\n')
    const traces = path.join(tmp(), 'traces')
    fs.mkdirSync(traces)
    fs.writeFileSync(path.join(traces, 'DONE'), 'ok\n')
    const out = path.join(tmp(), 'collect')
    const result = collectRun(runDir, out, traces)
    expect(fs.existsSync(path.join(out, 'mcref-manifest.json'))).toBe(true)
    expect(fs.existsSync(path.join(out, 'logs', 'latest.log'))).toBe(true)
    expect(fs.existsSync(path.join(out, 'traces', 'DONE'))).toBe(true)
    expect(result.copied).toContain('collect.json')
  })
})

describe('runScenario dry-run', () => {
  it('writes JVM props and returns ok without starting Java', async () => {
    const prev = process.env.MCREF_LOCK
    process.env.MCREF_LOCK = path.join(tmp(), 'lock-run')
    const runDir = tmp()
    const game = path.join(runDir, 'game')
    fs.mkdirSync(game, { recursive: true })
    fs.writeFileSync(path.join(runDir, 'client.args'), '"java"\n')
    fs.writeFileSync(path.join(runDir, 'mcref-manifest.json'), JSON.stringify({
      schema: 'mcref-manifest-v1',
      packId: 'create',
      createdAt: new Date().toISOString(),
      runDir,
      gameDir: game,
      javaExe: process.execPath,
      width: 1280,
      height: 720,
      modDigests: {},
      sourceNote: 'test',
    }))
    const scenario = path.join(tmp(), 'scenario.json')
    fs.writeFileSync(scenario, '{"steps":[]}\n')
    const out = path.join(tmp(), 'out')
    const result = await runScenario({ runDir, scenarioPath: scenario, outDir: out, dryRun: true })
    expect(result.ok).toBe(true)
    expect(result.exitCode).toBe(0)
    expect(fs.existsSync(path.join(runDir, 'mcref.jvm.props'))).toBe(true)
    const props = fs.readFileSync(path.join(runDir, 'mcref.jvm.props'), 'utf8')
    expect(props).toContain('geckolibcapture.queue=')
    expect(props).toContain('geckolibcapture.out=')
    process.env.MCREF_LOCK = prev
  })
})
