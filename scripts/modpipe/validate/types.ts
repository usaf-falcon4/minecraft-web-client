import type { ArchiveResourceRow, OverlapRow } from '../ledger'
import type { CheckDimension, CheckTier, Dossier, Job, Waiver } from '../schema'
import type { BuiltPackage } from '../build'
import type { ClassHint } from '../classes'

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
  /** Classes in the container whose names suggest they build, draw or animate geometry; read from the source container. */
  classHints: ClassHint[]
  /** The job's animation-dossier.json, or why it could not be read. Both undefined when the file does not exist. */
  dossier: { dossier?: Dossier, dossierError?: string }
  approvedWaivers: Waiver[]
  build: () => BuiltPackage
}

export interface RawFailure {
  subject: string
  message: string
}

export interface CheckModule {
  id: string
  /**
   * ISO time the check was introduced. Jobs created earlier never declared it, so it is neither required of them nor run for them;
   * without this, adding a check would retroactively fail every closed job's acceptance-integrity.
   */
  since?: string
  tier: CheckTier
  dimension: CheckDimension
  description: string
  run: (ctx: ValidationContext) => Promise<{ denominator: number, failures: RawFailure[] }> | { denominator: number, failures: RawFailure[] }
}
