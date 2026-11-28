import fs from 'fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { dossierNew, dossierStatus, dossierSync } from '../commands/dossier'
import { createJob, submitHandoff } from '../commands/job'
import { extractJob } from '../commands/extract'
import { buildJob, validateJob } from '../commands/validateBuild'
import { PLACEHOLDER, jobFiles } from '../jobs'
import { dossierSchema, type Dossier, type DossierEntry } from '../schema'
import { CONTAINER, createFixture, defaultEntries, type Fixture } from './fixture'

let fx: Fixture
beforeEach(async () => {
  fx = await createFixture()
})
afterEach(() => fx.cleanup())

const AFTER = new Date('2026-11-29T00:00:00Z')

const SPIN_ANIMATION = JSON.stringify({
  format_version: '1.8.0',
  animations: {
    'animation.spin.idle': { loop: true, animation_length: 2, bones: { rotor: { rotation: [0, 0, 0] }, tail: { rotation: [0, 0, 0] } } },
    'animation.spin.fire': { animation_length: 0.5, bones: { rotor: { rotation: [0, 90, 0] } } },
  },
})
const SPIN_GEO = JSON.stringify({ 'format_version': '1.12.0', 'minecraft:geometry': [{ description: { identifier: 'geometry.spin' }, bones: [{ name: 'body' }, { name: 'rotor', parent: 'body' }, { name: 'tail', parent: 'body' }] }] })
const MQO = ['Metasequoia Document', 'Format Text Ver 1.0', 'Object "blade" {', '\tvertex 3 {', '\t\t0 0 0', '\t\t1 0 0', '\t\t0 1 0', '\t}', '\tface 1 {', '\t\t3 V(0 1 2)', '\t}', '}', 'Eof'].join('\n')

const setup = async (extra: Record<string, string> = {}, now = AFTER) => {
  await fx.writeJar({
    ...defaultEntries(),
    'assets/testmod/animations/spin.animation.json': SPIN_ANIMATION,
    'assets/testmod/geo/spin.geo.json': SPIN_GEO,
    'assets/testmod/models/block/blade.mqo': MQO,
    ...extra,
  })
  const job = await createJob({ pack: 'create-guns-boats', container: CONTAINER, kinds: ['textures', 'models', 'blockstates', 'lang', 'animations'], slug: 'dossier', now })
  await extractJob(job.id)
  return job.id
}

const readDossier = (jobId: string): Dossier => dossierSchema.parse(JSON.parse(fs.readFileSync(jobFiles(jobId).dossier, 'utf8')))
const writeDossier = (jobId: string, dossier: Dossier) => fs.writeFileSync(jobFiles(jobId).dossier, JSON.stringify(dossier, undefined, 2))
const editEntry = (jobId: string, match: string, patch: Partial<DossierEntry>) => {
  const dossier = readDossier(jobId)
  writeDossier(jobId, { ...dossier, entries: dossier.entries.map(entry => (entry.assetId.includes(match) ? { ...entry, ...patch } : entry)) })
}

const recordAll = (jobId: string) => {
  const dossier = readDossier(jobId)
  writeDossier(jobId, {
    ...dossier,
    entries: dossier.entries.map(entry => ({
      ...entry,
      status: 'recorded' as const,
      family: 'machine' as const,
      motion: entry.detected.clips.length > 0 ? 'animated' as const : 'static' as const,
      parts: entry.detected.parts.slice(0, 1),
      clips: entry.detected.clips.slice(0, 1).map(name => ({ name, loop: 'loop' as const })),
      states: entry.detected.clips.length > 0 ? [{ name: 'idle', trigger: 'always on', clip: entry.detected.clips[0], next: [] }] : [],
      evidence: [{ kind: 'jar-file' as const, ref: 'assets/testmod/animations/spin.animation.json' }],
    })),
  })
}

describe('animation dossier', () => {
  it('creates a todo skeleton with tool-detected parts and clips, and refuses to overwrite it', async () => {
    const jobId = await setup()
    expect(dossierNew(jobId).entries).toBe(3)
    const dossier = readDossier(jobId)
    const byFormat = Object.fromEntries(dossier.entries.map(entry => [entry.detected.format, entry]))
    expect(byFormat.mqo!.detected.parts).toEqual(['blade'])
    expect(byFormat['geckolib-geo']!.detected.parts).toEqual(['body', 'rotor', 'tail'])
    expect(byFormat['geckolib-animation']!.detected).toMatchObject({ clips: ['animation.spin.idle', 'animation.spin.fire'], parts: ['rotor', 'tail'] })
    expect(dossier.entries.every(entry => entry.status === 'todo')).toBe(true)
    expect(() => dossierNew(jobId)).toThrow(/already exists/)
  })

  it('refuses a dossier for a job with nothing animated', async () => {
    await fx.writeJar(defaultEntries())
    const job = await createJob({ pack: 'create-guns-boats', container: CONTAINER, kinds: ['textures'], slug: 'plain', now: AFTER })
    await extractJob(job.id)
    expect(() => dossierNew(job.id)).toThrow(/no animated or behavior assets/)
    expect(dossierStatus(job.id).required).toBe(false)
  })

  it('lists every asset in the unknown-tier report and never passes any of them', async () => {
    const jobId = await setup()
    const missing = (await validateJob(jobId)).checks.find(c => c.id === 'animation-dossier')!
    expect(missing).toMatchObject({ tier: 'unknown', status: 'fail', denominator: 3, passed: 0 })
    expect(missing.failures.every(f => f.message.includes('no dossier entry'))).toBe(true)

    dossierNew(jobId)
    recordAll(jobId)
    const recorded = (await validateJob(jobId)).checks.find(c => c.id === 'animation-dossier')!
    expect(recorded).toMatchObject({ denominator: 3, passed: 0 })
    expect(recorded.failures.every(f => f.message.includes('recorded from static data'))).toBe(true)

    editEntry(jobId, 'blade', { status: 'not-applicable', reason: 'static prop with no moving parts' })
    const judged = (await validateJob(jobId)).checks.find(c => c.id === 'animation-dossier')!
    expect(judged.failures.find(f => f.subject.includes('blade'))!.message).toContain('the judge must confirm')
    expect(judged.passed).toBe(0)
  })

  it('does not run for a job created before the dossier existed', async () => {
    const jobId = await setup({}, new Date('2026-11-28T00:00:00Z'))
    expect((await validateJob(jobId)).checks.find(c => c.id === 'animation-dossier')).toBeUndefined()
  })

  it('rejects judgment that contradicts the bytes', async () => {
    const jobId = await setup()
    dossierNew(jobId)
    recordAll(jobId)
    expect(dossierStatus(jobId).problems).toEqual([])

    editEntry(jobId, 'animation/spin', { parts: ['wing'], clips: [{ name: 'animation.spin.missing', loop: 'loop' }] })
    const messages = dossierStatus(jobId).problems.map(p => p.message)
    expect(messages).toContain('parts not declared by the file: wing')
    expect(messages).toContain('clips not declared by the file: animation.spin.missing')

    recordAll(jobId)
    const dossier = readDossier(jobId)
    writeDossier(jobId, { ...dossier, entries: dossier.entries.map(entry => (entry.assetId.includes('blade') ? { ...entry, detected: { ...entry.detected, parts: ['invented'] } } : entry)) })
    expect(dossierStatus(jobId).problems.map(p => p.message).join(' ')).toContain('tool-owned')
  })

  it('checks state graph references and the evidence a code-driven claim needs', async () => {
    const jobId = await setup()
    dossierNew(jobId)
    recordAll(jobId)
    editEntry(jobId, 'animation/spin', { states: [{ name: 'run', trigger: 'input', clip: 'animation.spin.fire', next: ['nowhere'] }] })
    expect(dossierStatus(jobId).problems.map(p => p.message).join(' ')).toContain('moves to unknown states: nowhere')
    editEntry(jobId, 'animation/spin', { states: [{ name: 'run', trigger: 'input', clip: 'ghost', next: [] }] })
    expect(dossierStatus(jobId).problems.map(p => p.message).join(' ')).toContain('plays clip "ghost" which is not in clips')

    recordAll(jobId)
    editEntry(jobId, 'blade', { motion: 'code-driven' })
    expect(dossierStatus(jobId).problems.map(p => p.message)).toContain('code-driven entry needs java-class evidence')
    editEntry(jobId, 'blade', { motion: 'code-driven', evidence: [{ kind: 'java-class', ref: 'com/example/BladeRenderer.class' }] })
    expect(dossierStatus(jobId).problems).toEqual([])
  })

  it('sync keeps recorded judgment, adds new assets and reports stale ones', async () => {
    const jobId = await setup()
    dossierNew(jobId)
    recordAll(jobId)
    const dossier = readDossier(jobId)
    writeDossier(jobId, { ...dossier, entries: [...dossier.entries.slice(1), { ...dossier.entries[0]!, assetId: 'cgb:testmod/animation/gone' }] })
    const { added, stale } = dossierSync(jobId)
    expect(added).toHaveLength(1)
    expect(stale).toEqual(['cgb:testmod/animation/gone'])
    expect(readDossier(jobId).entries.filter(entry => entry.status === 'recorded')).toHaveLength(3)
    expect(dossierStatus(jobId).problems.some(p => p.message.includes('not an animated or behavior asset'))).toBe(true)
  })

  it('blocks handoff until the dossier is complete and valid', async () => {
    const jobId = await setup()
    await buildJob(jobId)
    const files = jobFiles(jobId)
    fs.writeFileSync(files.handoff, fs.readFileSync(files.handoff, 'utf8').replaceAll(PLACEHOLDER, 'filled'), 'utf8')
    expect(() => submitHandoff(jobId)).toThrow(/animation dossier is incomplete/)
    dossierNew(jobId)
    expect(() => submitHandoff(jobId)).toThrow(/still a todo skeleton/)
    recordAll(jobId)
    submitHandoff(jobId)
  })
})
