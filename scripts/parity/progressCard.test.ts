import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { buildProgressCard, progressCardFromJob } from './progressCard'

const temps: string[] = []
afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('progressCard', () => {
  it('summarizes selected/converted/registered/accepted counts', () => {
    const card = buildProgressCard({
      source: 'mods/example.jar',
      selectedIds: ['a', 'b', 'c'],
      convertedCount: 3,
      registeredCount: 2,
      acceptedCount: 1,
      behaviorAxes: ['appearance'],
      evidenceLinks: [],
      blockers: ['movement authority'],
    })
    expect(card.summary).toContain('3 selected')
    expect(card.summary).toContain('1 accepted')
    expect(card.blockers).toEqual(['movement authority'])
  })

  it('reads selection size from job.json', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'card-'))
    temps.push(dir)
    const job = path.join(dir, 'job.json')
    fs.writeFileSync(job, JSON.stringify({
      id: '20261129-example',
      pack: 'create-guns-boats',
      selection: { container: 'mods/x.jar', entries: [{ path: 'a' }, { path: 'b' }] },
    }))
    const card = progressCardFromJob(job, { registeredCount: 1, acceptedCount: 0 })
    expect(card.selected).toBe(2)
    expect(card.mod).toBe('create-guns-boats')
  })
})
