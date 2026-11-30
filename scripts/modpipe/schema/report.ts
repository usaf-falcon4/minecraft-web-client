import { z } from 'zod'
import { SCHEMA_VERSION, checkDimensionSchema, checkTierSchema } from './common'

export const checkStatusSchema = z.enum(['pass', 'fail', 'waived', 'vacuous'])
export type CheckStatus = z.infer<typeof checkStatusSchema>

export const checkFailureSchema = z.object({
  subject: z.string(),
  message: z.string(),
  waived: z.boolean().optional(),
})
export type CheckFailure = z.infer<typeof checkFailureSchema>

export const checkResultSchema = z.object({
  id: z.string(),
  tier: checkTierSchema,
  dimension: checkDimensionSchema,
  denominator: z.number().int().nonnegative(),
  passed: z.number().int().nonnegative(),
  status: checkStatusSchema,
  failures: z.array(checkFailureSchema),
})
export type CheckResult = z.infer<typeof checkResultSchema>

export const reportSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  jobId: z.string(),
  generatedAt: z.string(),
  passed: z.boolean(),
  checks: z.array(checkResultSchema),
  scorecard: z.array(z.object({
    dimension: checkDimensionSchema,
    tier: checkTierSchema,
    passed: z.number().int().nonnegative(),
    denominator: z.number().int().nonnegative(),
    status: checkStatusSchema,
  })),
  objects: z.record(z.string(), checkStatusSchema).describe('Per canonical object status, used by the asset viewer'),
})
export type Report = z.infer<typeof reportSchema>
