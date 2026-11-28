import { sha256, stableStringify } from '../../util'
import type { AcceptanceCheck } from '../../schema'
import type { CheckModule, RawFailure } from '../types'

export const acceptanceDigest = (checks: AcceptanceCheck[]) => sha256(stableStringify(checks))

/** `requiredExactChecks` are the registered exact checks a job may never drop or downgrade. */
export const createAcceptanceIntegrity = (allExactChecks: Array<{ id: string, since?: string }>): CheckModule => ({
  id: 'acceptance-integrity',
  tier: 'exact',
  dimension: 'acceptance',
  description: 'The acceptance block is unchanged since creation (or every change is approved), no exact check was dropped or downgraded, and conformant checks carry a tolerance.',
  run (ctx) {
    const { acceptance } = ctx.job
    const requiredExactChecks = allExactChecks.filter(check => !check.since || check.since <= ctx.job.createdAt)
    const failures: RawFailure[] = []
    const current = acceptanceDigest(acceptance.checks)
    const lastChange = acceptance.changes.at(-1)
    const expected = lastChange ? lastChange.newDigest : acceptance.digest
    if (current !== expected) failures.push({ subject: 'acceptance.checks', message: `checks changed without a recorded, approved change (digest ${current} != ${expected})` })
    for (const change of acceptance.changes) {
      if (!change.approvedBy?.trim()) failures.push({ subject: `change ${change.at}`, message: 'acceptance change has no approver' })
    }
    for (const required of requiredExactChecks) {
      const declared = acceptance.checks.find(c => c.id === required.id)
      if (!declared) failures.push({ subject: required.id, message: 'required exact check missing from acceptance block' })
      else if (declared.tier !== 'exact') failures.push({ subject: required.id, message: `required exact check downgraded to ${declared.tier}` })
    }
    for (const check of acceptance.checks) {
      if (check.tier === 'conformant' && !check.tolerance?.trim()) failures.push({ subject: check.id, message: 'conformant check has no frozen tolerance' })
    }
    return { denominator: 2 + requiredExactChecks.length + acceptance.checks.length, failures }
  },
})
