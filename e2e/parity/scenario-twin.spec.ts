import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { runWebScenario } from '../../scripts/parity/webScenarioRunner'

/**
 * Web twin of an mcref scenario: same scenario.json, same DONE/traces contract.
 * Until host-session action hooks are registered in the served game, steps record
 * a structured stub note so the harness wiring stays green and agents can extend runStep.
 */
test('scenario twin writes web-trace bundle beside the served game', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto('/', { waitUntil: 'load' })
  await page.waitForTimeout(1000)
  await expect(page.locator('body')).toBeVisible()

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-twin-'))
  const scenario = path.join(dir, 'scenario.json')
  fs.writeFileSync(scenario, JSON.stringify({
    schema: 'mcref-scenario-v1',
    steps: [{ id: 'smoke-motion', recordTicks: 4, record: ['entity-motion'] }],
    compare: { heldOutFraction: 0.5, maxAbsError: 1 },
  }))
  const out = path.join(dir, 'out')

  const bundle = await runWebScenario(scenario, {
    async runStep (step) {
      // Probe that the page is alive; real host adapters replace this with bot/player state samples.
      const title = await page.title()
      return {
        motion: [{ tick: 0, values: { x: 0, y: 0, z: 0 } }],
        notes: [`pageTitle=${title}`, `step=${step.id}`, 'host-session adapter stub'],
      }
    },
  }, out)

  expect(bundle.steps).toHaveLength(1)
  expect(fs.existsSync(path.join(out, 'web-trace.json'))).toBe(true)
  expect(fs.existsSync(path.join(out, 'DONE'))).toBe(true)
  expect(pageErrors).toEqual([])
})
