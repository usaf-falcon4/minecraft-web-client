import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { buildDispatchPacket } from './dispatch'
import { acquireLease, releaseLease, staleLeases } from './leases'
import { validateStateMarkdown } from './validateState'
import { planWorktree } from './worktree'

const temps: string[] = []
afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('validateStateMarkdown', () => {
  it('requires template headings and fields', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-'))
    temps.push(dir)
    const file = path.join(dir, 'STATE.md')
    fs.writeFileSync(file, '# incomplete\n')
    expect(validateStateMarkdown(file).ok).toBe(false)
    fs.writeFileSync(file, [
      '## Identity and authority',
      '- Project ID / goal: demo',
      '- Spec / plan / roadmap: x',
      '- Harness / orchestrator owner: me',
      '- Authorization scope, issue and date: none',
      '- Project branch / baseline SHA / current SHA: main / abc / abc',
      '## Task and milestone ledger',
      '## Project review gates',
      '## Blockers and resources',
      '- Finding ledger: `FINDINGS.md`',
      '## Release and continuation',
      '- **NEXT:** stop',
    ].join('\n'))
    expect(validateStateMarkdown(file).ok).toBe(true)
  })
})

describe('leases and dispatch', () => {
  it('enforces exclusive file leases and emits dispatch packets', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'leases-'))
    temps.push(dir)
    acquireLease(dir, { path: 'src/a.ts', owner: 'alice', task: 't1' })
    expect(() => acquireLease(dir, { path: 'src/a.ts', owner: 'bob', task: 't2' })).toThrow(/lease conflict/)
    releaseLease(dir, 'src/a.ts', 'alice')
    acquireLease(dir, { path: 'src/a.ts', owner: 'bob', task: 't2' })
    expect(staleLeases(dir, 0).length).toBeGreaterThan(0)
    const packet = buildDispatchPacket({
      project: 'p1',
      task: 't2',
      agent: 'reference-capturer',
      worktree: '.worktrees/p1',
      branch: 'codex/task/p1-t2',
      entryFile: 'docs/x.md',
      stopCondition: 'DONE written',
    })
    expect(packet.schema).toBe('workbench-dispatch-v1')
  })
})

describe('planWorktree', () => {
  it('keeps paths under .worktrees/', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-'))
    temps.push(root)
    const plan = planWorktree({ projectRoot: root, name: 'p1-foundations' })
    expect(plan.worktreePath.replace(/\\/g, '/')).toContain('/.worktrees/p1-foundations')
    expect(plan.branch).toBe('codex/feature/p1-foundations')
  })
})
