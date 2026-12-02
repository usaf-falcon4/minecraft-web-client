import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { DEMO_PACKAGE, DEMO_SUBJECTS, FIXTURE_TEXT, bind, emptyWorld, register, runLadder } from '../slice'

describe('ingame slice ladder', () => {
  it('hashes the fixture strings that the demo package claims', () => {
    for (const [key, text] of Object.entries(FIXTURE_TEXT)) {
      const hash = createHash('sha256').update(text).digest('hex')
      expect(Object.values(DEMO_PACKAGE.files).concat(DEMO_SUBJECTS.flatMap(subject => subject.trace ? [subject.trace.digest] : []))).toContain(hash)
      expect(hash).toBe(createHash('sha256').update(FIXTURE_TEXT[key as keyof typeof FIXTURE_TEXT]).digest('hex'))
    }
  })

  it('puts the cube, sound, skin, effect, and traced chest in a world and stops the untraced chest', () => {
    const { world, replayed, cards } = runLadder()
    expect(cards.filter(card => card.status === 'in-game').map(card => card.id)).toEqual([
      'voltz:cube/copper-chest',
      'voltz:sound/chest-open',
      'voltz:skin/wide',
      'voltz:effect/spark',
      'voltz:logic/iron-chest-slots',
    ])
    expect(cards.find(card => card.id === 'voltz:logic/iron-chest')).toMatchObject({ status: 'needs-trace' })
    expect(world.placed.every(placed => !placed.inert)).toBe(true)
    expect(world.save?.placed.map(placed => placed.subjectId)).toEqual(world.placed.map(placed => placed.subjectId))
    expect(replayed.steps.at(-1)).toBe('replay')
    expect(replayed.placed.map(placed => placed.subjectId)).toEqual(world.placed.map(placed => placed.subjectId))
    const traced = world.placed.find(placed => placed.subjectId === 'voltz:logic/iron-chest-slots')
    expect(traced).toMatchObject({ slots: 45, fromJava: false })
  })

  it('refuses a package that does not contain the subject bytes', () => {
    const world = emptyWorld()
    const subject = DEMO_SUBJECTS[0]
    expect(() => bind(world, { id: 'empty', files: {} }, subject)).toThrow(/missing/)
  })

  it('refuses to register logic twice or without a trace', () => {
    const world = emptyWorld()
    const open = DEMO_SUBJECTS.find(subject => subject.id === 'voltz:logic/iron-chest')!
    bind(world, DEMO_PACKAGE, open)
    expect(() => register(world, open)).toThrow(/needs-trace/)
    const traced = DEMO_SUBJECTS.find(subject => subject.id === 'voltz:logic/iron-chest-slots')!
    register(world, traced)
    expect(() => register(world, traced)).toThrow(/duplicate/)
  })
})
