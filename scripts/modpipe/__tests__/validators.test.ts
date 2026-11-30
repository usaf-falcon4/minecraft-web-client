import fs from 'fs'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createJob } from '../commands/job'
import { extractJob } from '../commands/extract'
import { validateJob } from '../commands/validateBuild'
import { loadJob, loadWaivers, saveJob } from '../jobs'
import type { Report } from '../schema'
import { extractRootFor, loadValidationContext, runChecks } from '../validate'
import { determinism } from '../validate/checks/determinism'
import { provenance } from '../validate/checks/provenance'
import { CONTAINER, createFixture, defaultEntries, makePng, type Fixture } from './fixture'

let fx: Fixture

const setupJob = async (entries = defaultEntries(), opts: Parameters<Fixture['writeJar']>[1] = {}, kinds: Array<'textures' | 'models' | 'blockstates' | 'lang'> = ['textures', 'models', 'blockstates', 'lang']) => {
  await fx.writeJar(entries, opts)
  const job = await createJob({ pack: 'create-guns-boats', container: CONTAINER, kinds, slug: `t-${Math.random().toString(36).slice(2, 8)}`, now: new Date('2026-11-28T00:00:00Z') })
  await extractJob(job.id)
  return job.id
}

const check = (report: Report, id: string) => {
  const found = report.checks.find(c => c.id === id)
  if (!found) throw new Error(`check ${id} missing from report`)
  return found
}

beforeEach(async () => {
  fx = await createFixture()
})
afterEach(() => fx.cleanup())

describe('positive path', () => {
  it('passes every exact check on a clean batch and keeps unknown tier visible', async () => {
    const jobId = await setupJob()
    const report = await validateJob(jobId)
    // Vacuous (denominator 0) is visible but not a failure; only `fail` blocks acceptance.
    const failing = report.checks.filter(c => c.tier === 'exact' && c.status === 'fail')
    expect(failing.map(c => `${c.id}: ${JSON.stringify(c.failures)}`)).toEqual([])
    expect(report.checks.some(c => c.status === 'vacuous')).toBe(true)
    expect(report.passed).toBe(true)
    expect(check(report, 'java-generated-content')).toMatchObject({ tier: 'unknown', status: 'fail', passed: 0 })
    expect(Object.values(report.objects).every(s => s === 'pass')).toBe(true)
  })
})

describe('negative paths: every validator fails on bad input', () => {
  it('import-digest: corrupted extracted bytes', async () => {
    const jobId = await setupJob()
    const job = loadJob(jobId)
    fs.writeFileSync(path.join(extractRootFor(job), 'assets/testmod/textures/block/widget.png'), 'corrupt')
    const report = await validateJob(jobId)
    expect(check(report, 'import-digest').status).toBe('fail')
    expect(report.passed).toBe(false)
  })

  it('import-digest: extra file not in the frozen selection', async () => {
    const jobId = await setupJob()
    fs.writeFileSync(path.join(extractRootFor(loadJob(jobId)), 'assets/testmod/textures/block/sneaky.png'), 'x')
    expect(check(await validateJob(jobId), 'import-digest').failures.some(f => f.subject.endsWith('sneaky.png'))).toBe(true)
  })

  it('counts: denominator silently shrunk', async () => {
    const jobId = await setupJob()
    const job = loadJob(jobId)
    saveJob({ ...job, selection: { ...job.selection, entries: job.selection.entries.slice(1) } })
    expect(check(await validateJob(jobId), 'counts').status).toBe('fail')
  })

  it('model-references: dangling parent', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/models/item/widget.json'] = JSON.stringify({ parent: 'testmod:block/does_not_exist' })
    const report = await validateJob(await setupJob(entries))
    const result = check(report, 'model-references')
    expect(result.status).toBe('fail')
    expect(result.failures[0]!.message).toContain('does not exist anywhere in the pack')
  })

  it('model-references: texture present in pack but outside the batch', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/models/block/widget.json'] = JSON.stringify({ parent: 'minecraft:block/cube_all', textures: { all: 'testmod:block/elsewhere' } })
    const jobId = await setupJob(entries, { extraLedger: [{ pack: 'create-guns-boats', container: 'mods/other.jar', path: 'assets/testmod/textures/block/elsewhere.png', kind: 'texture-or-image', bytes: 1, sha256: 'a'.repeat(64), category: 'mods' }] })
    const result = check(await validateJob(jobId), 'model-references')
    expect(result.failures[0]!.message).toContain('not in this batch')
  })

  it('model-references: missing texture', async () => {
    const entries = defaultEntries()
    delete entries['assets/testmod/textures/block/widget.png']
    expect(check(await validateJob(await setupJob(entries)), 'model-references').status).toBe('fail')
  })

  it('blockstate-models: variant points at a missing model', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/blockstates/widget.json'] = JSON.stringify({ variants: { '': { model: 'testmod:block/ghost' } } })
    expect(check(await validateJob(await setupJob(entries)), 'blockstate-models').status).toBe('fail')
  })

  it('asset-metadata: PNG dimensions disagree with the ledger', async () => {
    const jobId = await setupJob(defaultEntries(), { ledgerOverrides: { 'assets/testmod/textures/block/widget.png': { image: { width: 32, height: 16, bitDepth: 8, colorType: 6 } } } })
    expect(check(await validateJob(jobId), 'asset-metadata').failures.some(f => f.message.includes('width'))).toBe(true)
  })

  it('asset-metadata: behaviour sidecars pass and unknown sidecar keys fail', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/textures/block/widget.png.mcmeta'] = JSON.stringify({ fusion: { type: 'connecting' } })
    expect(check(await validateJob(await setupJob(entries)), 'asset-metadata').failures).toEqual([])
    const unknown = defaultEntries()
    unknown['assets/testmod/textures/block/widget.png.mcmeta'] = JSON.stringify({ mystery: {} })
    expect(check(await validateJob(await setupJob(unknown)), 'asset-metadata').failures.some(f => f.message.includes('unrecognised sidecar key'))).toBe(true)
  })

  it('asset-metadata: a modern 64x32 sheet is two frames, not an error', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/textures/block/widget_anim.png'] = makePng(64, 32, 3)
    entries['assets/testmod/textures/block/widget_anim.png.mcmeta'] = JSON.stringify({ animation: { frames: [0, 1] } })
    expect(check(await validateJob(await setupJob(entries)), 'asset-metadata').failures).toEqual([])
  })

  it('asset-metadata: mcmeta frame index out of range', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/textures/block/widget_anim.png.mcmeta'] = JSON.stringify({ animation: { frames: [0, 5] } })
    expect(check(await validateJob(await setupJob(entries)), 'asset-metadata').failures.some(f => f.message.includes('frame index 5'))).toBe(true)
  })

  it('asset-metadata: negative tintindex', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/models/block/widget.json'] = JSON.stringify({ parent: 'minecraft:block/cube_all', textures: { all: 'testmod:block/widget' }, elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces: { up: { texture: '#all', tintindex: -1 } } }] })
    expect(check(await validateJob(await setupJob(entries)), 'asset-metadata').failures.some(f => f.message.includes('tintindex'))).toBe(true)
  })

  it('identity: namespaces that collapse to the same canonical id (extract refuses, identity fails)', async () => {
    const entries = defaultEntries()
    entries['assets/TestMod/textures/block/widget.png'] = entries['assets/testmod/textures/block/widget.png']!
    await fx.writeJar(entries)
    const job = await createJob({ pack: 'create-guns-boats', container: CONTAINER, kinds: ['textures', 'models', 'blockstates', 'lang'], slug: 'case', now: new Date('2026-11-28T00:00:00Z') })
    await expect(extractJob(job.id)).rejects.toThrow(/case-insensitive path collision/)
    const result = check(await validateJob(job.id), 'identity')
    expect(result.status).toBe('fail')
    expect(result.failures.some(f => f.message.includes('duplicate id'))).toBe(true)
    expect(result.failures.some(f => f.message.includes('collapse to the same canonical namespace'))).toBe(true)
  })

  it('provenance: compiled digest that does not match package bytes', async () => {
    const jobId = await setupJob()
    const ctx = await loadValidationContext(loadJob(jobId), [])
    const realBuild = ctx.build
    ctx.build = () => {
      const built = realBuild()
      built.manifest.assets[0]!.compiledSha256 = 'b'.repeat(64)
      return built
    }
    const report = await runChecks(ctx, [provenance])
    expect(report.checks[0]!.status).toBe('fail')
  })

  it('overlap-precedence: shared path with no decision, then a decision naming another container', async () => {
    const jobId = await setupJob()
    fx.writeOverlaps([{ pack: 'create-guns-boats', path: 'assets/testmod/lang/en_us.json', containers: [CONTAINER, 'mods/other.jar'] }])
    expect(check(await validateJob(jobId), 'overlap-precedence').failures[0]!.message).toContain('no precedence decision')
    const job = loadJob(jobId)
    saveJob({ ...job, precedence: [{ path: 'assets/testmod/lang/en_us.json', winner: 'mods/other.jar', reason: 'other jar loads later' }] })
    expect(check(await validateJob(jobId), 'overlap-precedence').failures[0]!.message).toContain('remove this path')
  })

  it('determinism: a nondeterministic build is caught', async () => {
    const jobId = await setupJob()
    const ctx = await loadValidationContext(loadJob(jobId), [])
    const realBuild = ctx.build
    ctx.build = () => {
      const built = realBuild()
      built.buildInfo.buildDigest = Math.random().toString(16).slice(2).padEnd(64, '0').slice(0, 64)
      return built
    }
    expect((await runChecks(ctx, [determinism])).checks[0]!.status).toBe('fail')
  })

  it('layout: .lang file in a 1.13+ pack', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/lang/en_US.lang'] = 'block.widget=Widget'
    expect(check(await validateJob(await setupJob(entries)), 'layout').status).toBe('fail')
  })

  it('acceptance-integrity: tolerance/check changed after creation, and a dropped exact check', async () => {
    const jobId = await setupJob()
    const job = loadJob(jobId)
    saveJob({ ...job, acceptance: { ...job.acceptance, checks: job.acceptance.checks.filter(c => c.id !== 'determinism') } })
    const result = check(await validateJob(jobId), 'acceptance-integrity')
    expect(result.status).toBe('fail')
    expect(result.failures.map(f => f.message).join('\n')).toMatch(/changed without a recorded|missing from acceptance/)
  })

  it('acceptance-integrity: conformant check without tolerance fails and blocks', async () => {
    const jobId = await setupJob()
    const job = loadJob(jobId)
    saveJob({ ...job, acceptance: { ...job.acceptance, checks: [...job.acceptance.checks, { id: 'appearance-capture', tier: 'conformant', dimension: 'appearance' }] } })
    const report = await validateJob(jobId)
    expect(check(report, 'acceptance-integrity').failures.some(f => f.message.includes('no frozen tolerance'))).toBe(true)
    expect(check(report, 'appearance-capture').status).toBe('fail')
    expect(report.passed).toBe(false)
  })
})

describe('waivers', () => {
  it('only judge-approved waivers turn a failure into waived', async () => {
    const entries = defaultEntries()
    entries['assets/testmod/lang/en_US.lang'] = 'block.widget=Widget'
    const jobId = await setupJob(entries)
    const subject = 'assets/testmod/lang/en_US.lang'
    const { requestWaiver, approveWaiver } = await import('../commands/review')
    requestWaiver(jobId, 'layout', subject, 'legacy lang file intentionally kept for comparison', 'worker')
    expect(check(await validateJob(jobId), 'layout').status).toBe('fail')
    expect(() => approveWaiver(jobId, 0, 'worker')).toThrow(/cannot approve their own/)
    approveWaiver(jobId, 0, 'judge')
    expect(loadWaivers(jobId).waivers[0]!.approvedBy).toBe('judge')
    const report = await validateJob(jobId)
    expect(check(report, 'layout').status).toBe('waived')
    expect(report.objects['cgb:testmod/lang/en_US']).toBe('waived')
  })
})
