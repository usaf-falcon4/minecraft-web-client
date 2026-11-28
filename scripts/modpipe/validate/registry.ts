import type { AcceptanceCheck } from '../schema'
import { createAcceptanceIntegrity } from './checks/acceptance'
import { blockstates } from './checks/blockstates'
import { counts } from './checks/counts'
import { determinism } from './checks/determinism'
import { identity } from './checks/identity'
import { importDigest } from './checks/importDigest'
import { javaGenerated } from './checks/javaGenerated'
import { layout } from './checks/layout'
import { metadata } from './checks/metadata'
import { overlaps } from './checks/overlaps'
import { provenance } from './checks/provenance'
import { references } from './checks/references'
import type { CheckModule } from './types'

const exactChecks: CheckModule[] = [importDigest, counts, references, blockstates, metadata, identity, provenance, overlaps, determinism, layout]

const acceptanceIntegrity = createAcceptanceIntegrity(exactChecks)

export const CHECKS: CheckModule[] = [acceptanceIntegrity, ...exactChecks, javaGenerated]

/** Acceptance block written into every new job; frozen by digest at creation. */
export const defaultAcceptanceChecks = (): AcceptanceCheck[] => CHECKS.map(check => ({ id: check.id, tier: check.tier, dimension: check.dimension }))
