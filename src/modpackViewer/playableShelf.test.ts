import { describe, expect, it } from 'vitest'
import { demoPlayableEntries, loadPlayablePreview } from './playableShelf'

describe('playable shelf', () => {
  const entries = demoPlayableEntries()

  it('lists the ladder from a cube through a traced chest and keeps the untraced chest out of the world', () => {
    expect(entries.map(entry => [entry.playableKind, entry.playableStatus])).toEqual([
      ['cube', 'in-game'],
      ['sound', 'in-game'],
      ['skin', 'in-game'],
      ['effect', 'in-game'],
      ['logic', 'needs-trace'],
      ['logic', 'in-game'],
    ])
  })

  it('previews each in-game kind and refuses the object that has no trace', () => {
    const cube = loadPlayablePreview(entries[0])
    expect(cube.representation).toMatch(/Textured cube/)
    cube.dispose()
    expect(loadPlayablePreview(entries[1]).representation).toMatch(/Sound event/)
    expect(loadPlayablePreview(entries[2]).representation).toMatch(/Player skin/)
    const effect = loadPlayablePreview(entries[3])
    effect.sampleAt('spark', 0.5)
    expect(effect.object.rotation.y).toBe(0.5)
    effect.dispose()
    expect(() => loadPlayablePreview(entries[4])).toThrow(/No Java trace/)
    expect(loadPlayablePreview(entries[5]).representation).toMatch(/Fixture trace/)
  })
})
