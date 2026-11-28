import fs from 'fs'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { classHints } from '../classes'
import { coverageReport } from '../commands/coverage'
import { createJob } from '../commands/job'
import { extractJob } from '../commands/extract'
import { validateJob } from '../commands/validateBuild'
import { loadJob, saveJob } from '../jobs'
import { looseFilesDigest } from '../ledger'
import type { Report } from '../schema'
import { extractRootFor } from '../validate'
import { sha256 } from '../util'
import { CONTAINER, createFixture, defaultEntries, type Fixture } from './fixture'

let fx: Fixture

beforeEach(async () => {
  fx = await createFixture('voltz')
})
afterEach(() => fx.cleanup())

const GOOD_MQO = [
  'Metasequoia Document',
  'Format Text Ver 1.0',
  'Object "body" {',
  '\tvisible 15',
  '\tvertex 3 {',
  '\t\t0 0 0',
  '\t\t1 0 0',
  '\t\t0 1 0',
  '\t}',
  '\tface 1 {',
  '\t\t3 V(0 1 2)',
  '\t}',
  '}',
  'Eof',
].join('\n')
const BAD_MQO = GOOD_MQO.replace('V(0 1 2)', 'V(0 1 5)')

const check = (report: Report, id: string) => report.checks.find(c => c.id === id)

const setup = async (entries: Record<string, Buffer | string>, now: Date) => {
  await fx.writeJar(entries)
  const job = await createJob({ pack: 'voltz', container: CONTAINER, kinds: ['models', 'particles'], slug: `t-${Math.random().toString(36).slice(2, 8)}`, now })
  await extractJob(job.id)
  return job.id
}

const AFTER = new Date('2026-11-29T00:00:00Z')
const BEFORE = new Date('2026-11-28T00:00:00Z')

describe('classHints', () => {
  it('lists model, renderer and animation classes once per outer class and skips plumbing', () => {
    const hints = classHints([
      'com/x/WidgetRenderer.class',
      'com/x/WidgetRenderer$1.class',
      'com/x/ModelPiggy.class',
      'com/x/RotorModel.class',
      'com/x/MixinRenderer.class',
      'com/x/GuiModelPicker.class',
      'com/x/Block.class',
      'assets/x/models/a.json',
    ])
    expect(hints).toEqual([
      { path: 'com/x/ModelPiggy.class', category: 'model' },
      { path: 'com/x/RotorModel.class', category: 'animation' },
      { path: 'com/x/WidgetRenderer.class', category: 'renderer' },
    ])
  })
})

describe('java-generated-content', () => {
  it('lists each model, renderer and animation class as its own unknown item plus one for behavior', async () => {
    const entries = defaultEntries()
    entries['com/example/render/WidgetRenderer.class'] = Buffer.from([0xCA, 0xFE, 0xBA, 0xBE])
    entries['com/example/model/WidgetModel$1.class'] = Buffer.from([0xCA, 0xFE, 0xBA, 0xBE])
    entries['com/example/SpinAnimation.class'] = Buffer.from([0xCA, 0xFE, 0xBA, 0xBE])
    entries['com/example/MixinFoo.class'] = Buffer.from([0xCA, 0xFE, 0xBA, 0xBE])
    const report = await validateJob(await setup(entries, BEFORE))
    const result = check(report, 'java-generated-content')!
    expect(result).toMatchObject({ tier: 'unknown', status: 'fail', passed: 0 })
    expect(result.denominator).toBe(3 + 1)
    expect(result.failures.map(f => f.subject)).toEqual([
      `${CONTAINER}!com/example/SpinAnimation.class`,
      `${CONTAINER}!com/example/model/WidgetModel.class`,
      `${CONTAINER}!com/example/render/WidgetRenderer.class`,
      CONTAINER,
    ])
  })
})

describe('format-wellformed', () => {
  it('passes valid MQO and particle files', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/models/block/body.mqo'] = GOOD_MQO
    entries['assets/testmod/particles/spark.json'] = '{}'
    const report = await validateJob(await setup(entries, AFTER))
    expect(check(report, 'format-wellformed')).toMatchObject({ tier: 'exact', status: 'pass', denominator: 2, passed: 2 })
  })

  it('fails a face index outside its vertices and a particle that is not an object', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/models/block/body.mqo'] = BAD_MQO
    entries['assets/testmod/particles/spark.json'] = '[]'
    const report = await validateJob(await setup(entries, AFTER))
    const result = check(report, 'format-wellformed')!
    expect(result.status).toBe('fail')
    expect(result.failures.map(f => f.message).sort()).toEqual([
      'model-mqo object "body" has a face index outside its 3 vertices',
      'particle is not a JSON object',
    ])
    expect(report.passed).toBe(false)
  })

  it('does not run for a job created before the check existed, so closed jobs stay closed', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/models/block/body.mqo'] = BAD_MQO
    const jobId = await setup(entries, BEFORE)
    const job = loadJob(jobId)
    expect(job.acceptance.checks.some(c => c.id === 'format-wellformed')).toBe(false)
    const report = await validateJob(jobId)
    expect(check(report, 'format-wellformed')).toBeUndefined()
    expect(check(report, 'acceptance-integrity')!.status).toBe('pass')
  })

  it('is required by acceptance-integrity for a new job: dropping it from the frozen list fails', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/models/block/body.mqo'] = GOOD_MQO
    const jobId = await setup(entries, AFTER)
    const job = loadJob(jobId)
    expect(job.acceptance.checks.some(c => c.id === 'format-wellformed')).toBe(true)
    saveJob({ ...job, acceptance: { ...job.acceptance, checks: job.acceptance.checks.filter(c => c.id !== 'format-wellformed') } })
    expect(check(await validateJob(jobId), 'acceptance-integrity')!.status).toBe('fail')
  })
})

describe('coverage', () => {
  it('separates classified, ignorable and unclassified files and names what is still invisible', async () => {
    const row = (p: string) => ({ pack: 'voltz', container: 'loose-files', path: p, kind: 'other-resource', bytes: 1, sha256: 'a'.repeat(64), category: 'mods' })
    await fx.writeJar(defaultEntries(), {
      extraLedger: [
        row('mods/mcheli/assets/mcheli/helicopters/uh-1.txt'),
        row('mods/mcheli/assets/mcheli/models/uh-1.mqo'),
        row('mods/somemod/docs/readme.md'),
        row('mods/somemod/assets/somemod/advancements/root.json'),
      ],
    })
    const report = await coverageReport('voltz', { container: 'loose-files' })
    expect(report.classified).toBe(2)
    expect(report.byRole).toMatchObject({ definition: 1, 'model-mqo': 1 })
    expect(report.unclassified).toBeGreaterThanOrEqual(1)
    expect(report.unclassifiedBuckets.map(bucket => bucket.example)).toContain('mods/somemod/assets/somemod/advancements/root.json')
  })
})

describe('loose-files containers', () => {
  const writeLoose = async (files: Record<string, string>) => {
    const rows = Object.entries(files).map(([p, text]) => {
      const abs = path.join(fx.sourceRoot, p)
      fs.mkdirSync(path.dirname(abs), { recursive: true })
      fs.writeFileSync(abs, text)
      return { pack: 'voltz', container: 'loose-files', path: p, kind: 'other-resource', bytes: Buffer.byteLength(text), sha256: sha256(Buffer.from(text)), category: 'mods' }
    })
    return fx.writeJar(defaultEntries(), { extraLedger: rows })
  }

  it('freezes a digest of the loose ledger rows and extracts hash-verified files', async () => {
    await writeLoose({ 'mods/mcheli/assets/mcheli/helicopters/uh-1.txt': 'DisplayName = UH-1\nMaxHp = 40\n' })
    const digest = await looseFilesDigest('voltz')
    expect(digest).toMatch(/^[\da-f]{64}$/)
    const job = await createJob({ pack: 'voltz', container: 'loose-files', kinds: ['definitions'], slug: 'heli', now: AFTER })
    expect(job.selection.containerSha256).toBe(digest)
    expect(job.selection.entries.map(e => e.path)).toEqual(['mods/mcheli/assets/mcheli/helicopters/uh-1.txt'])
    expect(job.package.id).toBe('voltz.heli')
    await extractJob(job.id)
    const report = await validateJob(job.id)
    expect(check(report, 'format-wellformed')).toMatchObject({ status: 'pass', denominator: 1 })
    expect(report.passed).toBe(true)
    // The definitions are interpreted by a mod jar that is not in this container, so the unknown tier must not pass vacuously.
    expect(check(report, 'java-generated-content')).toMatchObject({ tier: 'unknown', status: 'fail', denominator: 1, passed: 0 })
  })

  it('extract refuses when the loose ledger changed after the job froze its digest', async () => {
    await writeLoose({ 'mods/mcheli/assets/mcheli/helicopters/uh-1.txt': 'DisplayName = UH-1\n' })
    const job = await createJob({ pack: 'voltz', container: 'loose-files', kinds: ['definitions'], slug: 'heli', now: AFTER })
    await writeLoose({
      'mods/mcheli/assets/mcheli/helicopters/uh-1.txt': 'DisplayName = UH-1\n',
      'mods/mcheli/assets/mcheli/helicopters/extra.txt': 'DisplayName = Extra\n',
    })
    await expect(extractJob(job.id)).rejects.toThrow()
  })

  it('fails the format check for a definition line that is not Key = value', async () => {
    await writeLoose({ 'mods/mcheli/assets/mcheli/helicopters/bad.txt': 'DisplayName = Bad\nthis is not valid\n' })
    const job = await createJob({ pack: 'voltz', container: 'loose-files', kinds: ['definitions'], slug: 'bad', now: AFTER })
    await extractJob(job.id)
    expect(extractRootFor(loadJob(job.id))).toBeTruthy()
    const result = check(await validateJob(job.id), 'format-wellformed')!
    expect(result.status).toBe('fail')
    expect(result.failures[0]!.message).toContain('definition line without "="')
  })
})
