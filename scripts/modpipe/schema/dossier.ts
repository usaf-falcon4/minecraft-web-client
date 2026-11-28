import { z } from 'zod'
import { SCHEMA_VERSION } from './common'

export const dossierFamilySchema = z.enum(['player', 'mob', 'machine', 'vehicle', 'structure', 'effect', 'ui', 'item', 'other'])
export const dossierMotionSchema = z.enum(['animated', 'static', 'code-driven', 'unknown'])
export const dossierEvidenceKindSchema = z.enum(['jar-file', 'java-class', 'capture', 'video', 'docs'])

/** Facts the tool read from the extracted file. The worker never edits these; `modpipe dossier sync` rewrites them. */
export const dossierDetectedSchema = z.object({
  format: z.string().describe('How the file was read, e.g. mqo, geckolib-animation, geckolib-geo, mcheli-definition'),
  parts: z.array(z.string()).describe('Named parts the file declares: MQO objects, geometry bones, animated bones, or AddPart* definition keys'),
  clips: z.array(z.string()).describe('Animation names the file declares'),
})

export const dossierClipSchema = z.object({
  name: z.string().min(1),
  loop: z.enum(['loop', 'once', 'hold', 'unknown']),
  lengthTicks: z.number().int().positive().optional(),
  note: z.string().optional(),
})

export const dossierStateSchema = z.object({
  name: z.string().min(1),
  trigger: z.string().min(1).describe('What puts the object in this state (input, AI goal, block state, power, damage...)'),
  clip: z.string().optional().describe('Clip played in this state; must be one of the entry clips'),
  next: z.array(z.string()).describe('State names this state can move to'),
})

export const dossierEventSchema = z.object({
  name: z.string().min(1),
  tick: z.number().int().min(0).optional(),
  effect: z.enum(['sound', 'particle', 'damage', 'spawn', 'other']),
  detail: z.string().min(1),
})

export const dossierEvidenceSchema = z.object({
  kind: dossierEvidenceKindSchema,
  ref: z.string().min(1).describe('JAR path, class name, capture file, video URL or doc path'),
  note: z.string().optional(),
})

/**
 * One animated or behavior-bearing asset. `todo` is the generated skeleton, `recorded` is the worker's judgment from
 * static data (runtime behavior still needs a reference capture), `not-applicable` carries a reason the judge must confirm.
 */
export const dossierEntrySchema = z.object({
  assetId: z.string().min(1),
  status: z.enum(['todo', 'recorded', 'not-applicable']),
  reason: z.string().optional().describe('Required for not-applicable'),
  detected: dossierDetectedSchema,
  family: dossierFamilySchema.optional(),
  motion: dossierMotionSchema.optional(),
  parts: z.array(z.string()).describe('Moving parts the worker says animate; must be among detected.parts when the file declares any'),
  clips: z.array(dossierClipSchema),
  states: z.array(dossierStateSchema),
  events: z.array(dossierEventSchema),
  evidence: z.array(dossierEvidenceSchema),
  notes: z.string().optional(),
})
export type DossierEntry = z.infer<typeof dossierEntrySchema>
export type DossierDetected = z.infer<typeof dossierDetectedSchema>

export const dossierSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  jobId: z.string(),
  entries: z.array(dossierEntrySchema),
})
export type Dossier = z.infer<typeof dossierSchema>
