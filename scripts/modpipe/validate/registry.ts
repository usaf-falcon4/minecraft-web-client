import type { AcceptanceCheck } from '../schema'
import { createAcceptanceIntegrity } from './checks/acceptance'
import { animationDossier } from './checks/dossier'
import { blockstates } from './checks/blockstates'
import { counts } from './checks/counts'
import { determinism } from './checks/determinism'
import { formats } from './checks/formats'
import { identity } from './checks/identity'
import { importDigest } from './checks/importDigest'
import { javaGenerated } from './checks/javaGenerated'
import { layout } from './checks/layout'
import { metadata } from './checks/metadata'
import { objBindings } from './checks/objBindings'
import { overlaps } from './checks/overlaps'
import { provenance } from './checks/provenance'
import { references } from './checks/references'
import type { CheckModule } from './types'

const exactChecks: CheckModule[] = [importDigest, counts, references, blockstates, metadata, formats, identity, provenance, overlaps, determinism, layout]

const acceptanceIntegrity = createAcceptanceIntegrity(exactChecks)

export const CHECKS: CheckModule[] = [acceptanceIntegrity, ...exactChecks, javaGenerated, animationDossier, objBindings]

/** Acceptance block written into every new job; frozen by digest at creation. */
/** The checks a job created at `now` freezes: a check with a later `since` did not exist yet. */
export const defaultAcceptanceChecks = (now = new Date()): AcceptanceCheck[] => CHECKS
  .filter(check => !check.since || check.since <= now.toISOString())
  .map(check => ({ id: check.id, tier: check.tier, dimension: check.dimension }))
