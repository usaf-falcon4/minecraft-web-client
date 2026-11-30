import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { runWebScenario } from './webScenarioRunner'

const temps: string[] = []
afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('runWebScenario', () => {
  it('writes the same step ids and DONE marker as the Java side expects', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'web-scenario-'))
    temps.push(dir)
    const scenario = path.join(dir, 'scenario.json')
    fs.writeFileSync(scenario, JSON.stringify({
      schema: 'mcref-scenario-v1',
      steps: [
        { id: 'step-a', recordTicks: 10, record: ['entity-motion'] },
        { id: 'step-b', recordTicks: 5, record: ['sound-events'] },
      ],
      compare: { heldOutFraction: 0.5, maxAbsError: 0.25 },
    }))
    const out = path.join(dir, 'out')
    const bundle = await runWebScenario(scenario, {
      async runStep (step) {
        return {
          motion: step.record?.includes('entity-motion') ? [{ tick: 0, values: { x: 1 } }] : undefined,
          events: step.record?.includes('sound-events') ? [{ tick: 0, id: 'test:sound' }] : undefined,
        }
      },
    }, out)
    expect(bundle.steps.map(s => s.id)).toEqual(['step-a', 'step-b'])
    expect(fs.existsSync(path.join(out, 'DONE'))).toBe(true)
    expect(bundle.compare.maxAbsError).toBe(0.25)
  })
})
