import fs from 'node:fs'
import path from 'node:path'
import { frozenCompare, loadScenario, type Scenario } from './scenario'
import type { EventRow, SeriesPoint } from './traceDiff'

export interface WebTraceBundle {
  schema: 'web-trace-v1'
  scenarioPath: string
  producedAt: string
  steps: Array<{
    id: string
    motion?: SeriesPoint[]
    events?: EventRow[]
    notes: string[]
  }>
  compare: ReturnType<typeof frozenCompare>
}

/**
 * Execute the web-side twin of a scenario against a page-bound host session.
 * The injector is provided by the Playwright test so this module stays free of browser imports.
 */
export type HostSession = {
  /** Run one scenario action in the live web client; return optional motion/event samples. */
  runStep: (step: Scenario['steps'][number]) => Promise<{ motion?: SeriesPoint[], events?: EventRow[], notes?: string[] }>
}

export const runWebScenario = async (scenarioPath: string, host: HostSession, outDir: string): Promise<WebTraceBundle> => {
  const scenario = loadScenario(scenarioPath)
  fs.mkdirSync(outDir, { recursive: true })
  const bundle: WebTraceBundle = {
    schema: 'web-trace-v1',
    scenarioPath: path.resolve(scenarioPath),
    producedAt: new Date().toISOString(),
    steps: [],
    compare: frozenCompare(scenario),
  }
  for (const step of scenario.steps) {
    const result = await host.runStep(step)
    const entry = {
      id: step.id,
      motion: result.motion,
      events: result.events,
      notes: result.notes ?? [],
    }
    bundle.steps.push(entry)
    fs.writeFileSync(path.join(outDir, `${step.id}.web.json`), JSON.stringify(entry, null, 2) + '\n')
  }
  fs.writeFileSync(path.join(outDir, 'web-trace.json'), JSON.stringify(bundle, null, 2) + '\n')
  fs.writeFileSync(path.join(outDir, 'DONE'), 'ok\n')
  return bundle
}
