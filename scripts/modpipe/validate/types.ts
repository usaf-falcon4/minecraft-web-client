import type { ArchiveResourceRow, OverlapRow } from '../ledger'
import type { CheckDimension, CheckTier, Job, Waiver } from '../schema'
import type { BuiltPackage } from '../build'

export interface ValidationContext {
  job: Job
  /** Source path -> bytes read back from the extract directory. */
  extracted: Map<string, Buffer>
  /** Files in the extract directory that are not in the frozen selection. */
  extraFiles: string[]
  /** Ledger rows for the job's container, keyed by path. */
  ledger: Map<string, ArchiveResourceRow>
  /** Every path in the pack -> containers holding it; distinguishes "outside this batch" from "missing". */
  packPathIndex: Map<string, string[]>
  overlaps: OverlapRow[]
  /** Whether the source container holds Java classes (content may be code-generated). */
  containerHasClasses: boolean
  approvedWaivers: Waiver[]
  build: () => BuiltPackage
}

export interface RawFailure {
  subject: string
  message: string
}

export interface CheckModule {
  id: string
  tier: CheckTier
  dimension: CheckDimension
  description: string
  run: (ctx: ValidationContext) => Promise<{ denominator: number, failures: RawFailure[] }> | { denominator: number, failures: RawFailure[] }
}
