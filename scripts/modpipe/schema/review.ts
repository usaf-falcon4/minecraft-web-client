import { z } from 'zod'
import { SCHEMA_VERSION, sha256Schema } from './common'

export const waiverSchema = z.object({
  checkId: z.string(),
  subject: z.string().optional().describe('Omit to waive every failure of the check'),
  reason: z.string().min(10),
  requestedBy: z.string(),
  approvedBy: z.string().optional().describe('Set only by the judge (modpack-verifier)'),
  approvedAt: z.string().optional(),
})
export type Waiver = z.infer<typeof waiverSchema>

export const waiversFileSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  waivers: z.array(waiverSchema),
})
export type WaiversFile = z.infer<typeof waiversFileSchema>

export const findingCategorySchema = z.enum([
  'digest-drift',
  'missing-reference',
  'scope-drift',
  'identity',
  'metadata-mismatch',
  'precedence-unresolved',
  'rights',
  'tolerance-change',
  'nondeterminism',
  'evidence-missing',
  'tooling-gap',
  'process',
  'visual',
  'other',
])
export type FindingCategory = z.infer<typeof findingCategorySchema>

export const reviewSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  jobId: z.string(),
  reviewer: z.string(),
  reviewedAt: z.string(),
  verdict: z.enum(['accept', 'reject']),
  validateRerun: z.object({ passed: z.boolean(), reportSha256: sha256Schema }),
  spotChecks: z.array(z.object({ subject: z.string(), method: z.string(), result: z.enum(['match', 'mismatch']) })),
  findings: z.array(z.object({
    severity: z.enum(['blocker', 'major', 'minor']),
    category: findingCategorySchema,
    subject: z.string(),
    message: z.string(),
  })),
  approvedWaivers: z.array(z.string()).describe('checkId[:subject] keys approved in waivers.json'),
})
export type Review = z.infer<typeof reviewSchema>
