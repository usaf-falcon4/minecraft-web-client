import fs from 'fs'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeJob, createJob, submitHandoff } from '../commands/job'
import { extractJob } from '../commands/extract'
import { buildJob } from '../commands/validateBuild'
import { reviewRerun, reviewVerify, spotCheck } from '../commands/review'
import { reflectJob } from '../commands/reflect'
import { exportSchemas } from '../commands/schema'
import { inspectContainer } from '../commands/inspect'
import { PLACEHOLDER, jobFiles, loadJob, saveJob } from '../jobs'
import { packageManifestSchema, SCHEMA_VERSION } from '../schema'
import { readJson, sha256, writeJson } from '../util'
import { CONTAINER, createFixture, defaultEntries, type Fixture } from './fixture'

let fx: Fixture
beforeEach(async () => {
  fx = await createFixture()
  await fx.writeJar(defaultEntries())
})
afterEach(() => fx.cleanup())

const newJob = async (rights?: 'permitted') => {
  const job = await createJob({ pack: 'create-guns-boats', container: CONTAINER, kinds: ['textures', 'models', 'blockstates', 'lang'], slug: 'flow', rights, now: new Date('2026-11-28T00:00:00Z') })
  await extractJob(job.id)
  return job.id
}

const fillPlaceholders = (file: string) => fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll(PLACEHOLDER, 'filled'), 'utf8')

describe('inspect', () => {
  it('reports zero drift for an untouched container and flags a tampered ledger', async () => {
    const clean = await inspectContainer('create-guns-boats', CONTAINER)
    expect(clean.containerSha256.match).toBe(true)
    expect(clean.drift).toEqual({ missingFromContainer: [], shaMismatch: [], extraInContainer: [] })
    await fx.writeJar(defaultEntries(), { ledgerOverrides: { 'assets/testmod/lang/en_us.json': { sha256: 'c'.repeat(64) } } })
    expect((await inspectContainer('create-guns-boats', CONTAINER)).drift.shaMismatch).toHaveLength(1)
  })
})

describe('build', () => {
  it('is deterministic on disk and writes a schema-valid manifest', async () => {
    const jobId = await newJob()
    const first = await buildJob(jobId)
    const firstFiles = fs.readFileSync(path.join(first.outDir, 'build.json'))
    const second = await buildJob(jobId)
    expect(second.buildDigest).toBe(first.buildDigest)
    expect(fs.readFileSync(path.join(second.outDir, 'build.json')).equals(firstFiles)).toBe(true)
    const manifest = packageManifestSchema.parse(readJson(path.join(first.outDir, 'manifest.json')))
    expect(manifest.assets.every(a => a.rights.status === 'unresolved')).toBe(true)
    const sidecar = manifest.assets.find(a => a.role === 'texture-mcmeta')
    expect(sidecar?.sidecar).toBe('animation')
    expect(sidecar?.animation).toEqual({ frameCount: 2, sequenceLength: 2, totalTicks: 4, frametime: 2, frameWidth: 16, frameHeight: 16 })
  })

  it('refuses --distributable while rights are unresolved, and allows it once permitted', async () => {
    await expect(buildJob(await newJob(), { distributable: true })).rejects.toThrow(/distributable refused/)
    fx.cleanup()
    fx = await createFixture()
    await fx.writeJar(defaultEntries())
    await expect(buildJob(await newJob('permitted'), { distributable: true })).resolves.toMatchObject({ assets: 7 })
  })

  it('refuses to build when validation fails', async () => {
    const jobId = await newJob()
    const job = loadJob(jobId)
    saveJob({ ...job, denominator: job.denominator + 1 })
    await expect(buildJob(jobId)).rejects.toThrow(/build refused/)
  })
})

describe('review spot-check', () => {
  it('matches a clean build reproducibly and flags a tampered package file', async () => {
    const jobId = await newJob()
    const { outDir } = await buildJob(jobId)
    const clean = await spotCheck(jobId, 4, 42)
    expect(clean.checks).toHaveLength(4)
    expect(clean.checks.every(c => c.result === 'match')).toBe(true)
    expect((await spotCheck(jobId, 4, 42)).checks.map(c => c.subject)).toEqual(clean.checks.map(c => c.subject))

    const all = await spotCheck(jobId, 100, 1)
    const target = all.checks[0]!.subject
    fs.writeFileSync(path.join(outDir, target), 'tampered')
    const tampered = (await spotCheck(jobId, 100, 1)).checks.find(c => c.subject === target)!
    expect(tampered.result).toBe('mismatch')
    expect(tampered.detail).toContain(`package=${sha256(Buffer.from('tampered')).slice(0, 12)}`)
  })
})

describe('worker/judge lifecycle', () => {
  it('enforces handoff -> independent review -> reflection -> close', async () => {
    const jobId = await newJob()
    const files = jobFiles(jobId)
    await buildJob(jobId)

    expect(() => submitHandoff(jobId)).toThrow(/placeholders/)
    fillPlaceholders(files.handoff)
    submitHandoff(jobId)
    expect(loadJob(jobId).status).toBe('in-review')

    const rerun = await reviewRerun(jobId)
    expect(rerun.passed).toBe(true)
    expect(fs.existsSync(files.report)).toBe(true)
    const baseReview = {
      schemaVersion: SCHEMA_VERSION,
      jobId,
      reviewer: 'judge',
      reviewedAt: '2026-11-28T00:00:00Z',
      verdict: 'accept' as const,
      validateRerun: { passed: true, reportSha256: rerun.reportSha256 },
      spotChecks: [] as Array<{ subject: string, method: string, result: 'match' | 'mismatch' }>,
      findings: [{ severity: 'minor' as const, category: 'process' as const, subject: 'handoff', message: 'handoff could list viewer URLs' }],
      approvedWaivers: [],
    }

    writeJson(files.review, baseReview)
    expect(() => reviewVerify(jobId)).toThrow(/spot check/)
    writeJson(files.review, { ...baseReview, validateRerun: { passed: true, reportSha256: sha256('tampered') }, spotChecks: [{ subject: 'widget.png', method: 'sha256 re-read', result: 'match' }] })
    expect(() => reviewVerify(jobId)).toThrow(/reportSha256/)
    writeJson(files.review, { ...baseReview, spotChecks: [{ subject: 'widget.png', method: 'sha256 re-read from JAR', result: 'match' }] })
    expect(reviewVerify(jobId)).toBe('accept')

    expect(() => closeJob(jobId)).toThrow(/review.md|reflection/)
    fillPlaceholders(files.reviewMd)
    expect(() => closeJob(jobId)).toThrow(/reflection/)

    const reflected = reflectJob(jobId)
    expect(reflected.needsEditing).toBe(true)
    expect(fs.readFileSync(files.reflection, 'utf8')).toContain('[process]')
    fs.writeFileSync(files.reflection, fs.readFileSync(files.reflection, 'utf8').replace(`## Proposed improvements\n<!-- One bullet per proposal: \`- [validator|cli|skill|agent|process] <change>\` -->\n${PLACEHOLDER}`, '## Proposed improvements\n- [skill] list viewer URLs in the handoff template').replaceAll(PLACEHOLDER, 'filled'), 'utf8')
    reflectJob(jobId)
    const lessons = fs.readFileSync(process.env.MODPIPE_LESSONS_FILE!, 'utf8')
    expect(lessons).toContain('| process |')
    expect(lessons).toContain('[skill] list viewer URLs')

    closeJob(jobId)
    expect(loadJob(jobId).status).toBe('closed')
  })

  it('a rejected review blocks close', async () => {
    const jobId = await newJob()
    const files = jobFiles(jobId)
    await buildJob(jobId)
    fillPlaceholders(files.handoff)
    submitHandoff(jobId)
    const rerun = await reviewRerun(jobId)
    writeJson(files.review, { schemaVersion: SCHEMA_VERSION, jobId, reviewer: 'judge', reviewedAt: 'now', verdict: 'reject', validateRerun: { passed: true, reportSha256: rerun.reportSha256 }, spotChecks: [], findings: [{ severity: 'blocker', category: 'visual', subject: 'widget', message: 'wrong color' }], approvedWaivers: [] })
    expect(reviewVerify(jobId)).toBe('reject')
    expect(() => closeJob(jobId)).toThrow(/only accepted jobs/)
  })
})

describe('schema export', () => {
  it('writes a JSON Schema per modpipe file type', () => {
    const files = exportSchemas(path.join(fx.root, 'schemas'))
    expect(files.map(f => path.basename(f)).sort()).toEqual(['animation-dossier.schema.json', 'build-info.schema.json', 'job.schema.json', 'manifest.schema.json', 'report.schema.json', 'review.schema.json', 'waivers.schema.json'])
    const manifest = readJson<{ properties: Record<string, unknown>, required: string[] }>(files.find(f => f.includes('manifest'))!)
    expect(manifest.required).toContain('assets')
  })
})
