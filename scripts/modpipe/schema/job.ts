import { z } from 'zod'
import { SCHEMA_VERSION, checkDimensionSchema, checkTierSchema, extractKindSchema, packKeySchema, rightsStatusSchema, sha256Schema } from './common'

export const jobStatusSchema = z.enum(['open', 'extracted', 'validated', 'built', 'in-review', 'accepted', 'rejected', 'closed'])
export type JobStatus = z.infer<typeof jobStatusSchema>

export const acceptanceCheckSchema = z.object({
  id: z.string(),
  tier: checkTierSchema,
  dimension: checkDimensionSchema,
  tolerance: z.string().optional().describe('Required for conformant checks; frozen at job creation'),
})
export type AcceptanceCheck = z.infer<typeof acceptanceCheckSchema>

export const selectionEntrySchema = z.object({
  path: z.string(),
  sha256: sha256Schema,
  bytes: z.number().int().nonnegative(),
  kind: z.string(),
})
export type SelectionEntry = z.infer<typeof selectionEntrySchema>

export const jobSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: z.string().regex(/^\d{8}-[\da-z-]+$/, 'expected YYYYMMDD-slug'),
  title: z.string(),
  createdAt: z.string(),
  status: jobStatusSchema,
  requirementIds: z.array(z.string()),
  ownedScope: z.array(z.string()),
  pack: packKeySchema,
  selection: z.object({
    container: z.string(),
    containerSha256: sha256Schema,
    kinds: z.array(extractKindSchema).min(1),
    include: z.array(z.string()),
    limit: z.number().int().positive().optional(),
    entries: z.array(selectionEntrySchema),
  }),
  denominator: z.number().int().nonnegative().describe('Frozen selection size; never shrinks without a logged scope change'),
  scopeChanges: z.array(z.object({ at: z.string(), from: z.number().int(), to: z.number().int(), reason: z.string(), approvedBy: z.string() })),
  acceptance: z.object({
    checks: z.array(acceptanceCheckSchema),
    digest: sha256Schema.describe('sha256 of the checks array at creation'),
    changes: z.array(z.object({ at: z.string(), reason: z.string(), approvedBy: z.string(), newDigest: sha256Schema })),
  }),
  precedence: z.array(z.object({ path: z.string(), winner: z.string(), reason: z.string() })),
  rightsDefault: rightsStatusSchema,
  package: z.object({ id: z.string(), version: z.string() }),
})
export type Job = z.infer<typeof jobSchema>
