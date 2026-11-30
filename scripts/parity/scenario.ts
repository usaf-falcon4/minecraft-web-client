import fs from 'node:fs'

export type RecorderKind = 'geckolib-bones' | 'entity-motion' | 'sound-events' | 'block-digest' | 'screenshot'
export type DiffKind = 'pose' | 'series' | 'events' | 'grid' | 'image'

export interface ScenarioStep {
  id: string
  entity?: string
  clip?: string
  transitionTicks?: number
  recordTicks: number
  fromClip?: string | null
  record?: RecorderKind[]
  tolerances?: Record<string, number>
  actions?: Array<{ op: string, args?: Record<string, unknown> }>
}

export interface Scenario {
  schema?: 'mcref-scenario-v1'
  world?: {
    name?: string
    seed?: string | number
    flat?: boolean
    cheats?: boolean
    gamemode?: string
    gamerules?: Record<string, string | number | boolean>
  }
  setup?: Array<{ op: string, args?: Record<string, unknown> }>
  steps: ScenarioStep[]
  compare?: {
    heldOutFraction?: number
    maxAbsError?: number
    kinds?: DiffKind[]
  }
}

/** Load a scenario or legacy GeckoLib queue JSON. */
export const loadScenario = (file: string): Scenario => {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Scenario
  if (!Array.isArray(raw.steps) || raw.steps.length === 0) throw new Error(`scenario has no steps: ${file}`)
  for (const [i, step] of raw.steps.entries()) {
    if (!step.id) throw new Error(`step ${i} missing id`)
    if (!(step.recordTicks > 0)) throw new Error(`step ${step.id} needs recordTicks > 0`)
  }
  return raw
}

export const frozenCompare = (scenario: Scenario) => ({
  heldOutFraction: scenario.compare?.heldOutFraction ?? 0.5,
  maxAbsError: scenario.compare?.maxAbsError ?? 0.5,
  kinds: scenario.compare?.kinds ?? (['pose', 'series', 'events'] as DiffKind[]),
})
