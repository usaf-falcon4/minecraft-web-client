import fs from 'node:fs'
import path from 'node:path'

export interface ProgressCardInput {
  source: string
  mod?: string
  profile?: string
  selectedIds: string[]
  convertedCount: number
  registeredCount: number
  acceptedCount: number
  behaviorAxes: string[]
  evidenceLinks: string[]
  blockers: string[]
  nextBatch?: string
}

export interface ProgressCard {
  schema: 'parity-progress-card-v1'
  generatedAt: string
  source: string
  mod?: string
  profile?: string
  selected: number
  converted: number
  registered: number
  accepted: number
  behaviorAxes: string[]
  evidenceLinks: string[]
  blockers: string[]
  nextBatch?: string
  summary: string
}

/** Build the PROJECT-ORDER progress card so agents do not hand-count. */
export const buildProgressCard = (input: ProgressCardInput): ProgressCard => {
  const card: ProgressCard = {
    schema: 'parity-progress-card-v1',
    generatedAt: new Date().toISOString(),
    source: input.source,
    mod: input.mod,
    profile: input.profile,
    selected: input.selectedIds.length,
    converted: input.convertedCount,
    registered: input.registeredCount,
    accepted: input.acceptedCount,
    behaviorAxes: input.behaviorAxes,
    evidenceLinks: input.evidenceLinks,
    blockers: input.blockers,
    nextBatch: input.nextBatch,
    summary: `${input.selectedIds.length} selected; ${input.convertedCount} converted; ${input.registeredCount} registered; ${input.acceptedCount} accepted in-game; ${input.blockers.length} blocker(s).`,
  }
  return card
}

/** Prefer job.json selection size when present. */
export const progressCardFromJob = (jobPath: string, extras: Partial<ProgressCardInput> = {}): ProgressCard => {
  const job = JSON.parse(fs.readFileSync(jobPath, 'utf8')) as {
    id?: string
    pack?: string
    selection?: { entries?: Array<{ path: string }>, container?: string }
  }
  const selectedIds = (job.selection?.entries ?? []).map(e => e.path)
  return buildProgressCard({
    source: extras.source ?? job.selection?.container ?? job.id ?? path.basename(path.dirname(jobPath)),
    mod: extras.mod ?? job.pack,
    profile: extras.profile,
    selectedIds: extras.selectedIds ?? selectedIds,
    convertedCount: extras.convertedCount ?? selectedIds.length,
    registeredCount: extras.registeredCount ?? 0,
    acceptedCount: extras.acceptedCount ?? 0,
    behaviorAxes: extras.behaviorAxes ?? [],
    evidenceLinks: extras.evidenceLinks ?? [],
    blockers: extras.blockers ?? [],
    nextBatch: extras.nextBatch,
  })
}
