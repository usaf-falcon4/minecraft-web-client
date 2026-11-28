import { selectLedgerRows } from '../../selection'
import type { CheckModule } from '../types'

export const counts: CheckModule = {
  id: 'counts',
  tier: 'exact',
  dimension: 'counts',
  description: 'Extracted count == selection count == frozen denominator == ledger re-selection.',
  run (ctx) {
    const { job } = ctx
    const failures = [] as Array<{ subject: string, message: string }>
    const lastScope = job.scopeChanges.at(-1)
    const expectedDenominator = lastScope ? lastScope.to : job.denominator
    if (lastScope && lastScope.to < lastScope.from && !lastScope.approvedBy) {
      failures.push({ subject: 'denominator', message: 'denominator was reduced without an approver' })
    }
    if (job.selection.entries.length !== expectedDenominator) {
      failures.push({ subject: 'denominator', message: `selection has ${job.selection.entries.length} entries, frozen denominator is ${expectedDenominator}` })
    }
    const extractedSelected = job.selection.entries.filter(e => ctx.extracted.has(e.path)).length
    if (extractedSelected !== job.selection.entries.length) {
      failures.push({ subject: 'extracted', message: `${extractedSelected} of ${job.selection.entries.length} selected entries extracted` })
    }
    const reselected = selectLedgerRows([...ctx.ledger.values()], job.selection.kinds, job.selection.include, job.selection.limit)
    const selectedPaths = job.selection.entries.map(e => e.path).join('\n')
    if (reselected.entries.map(e => e.path).join('\n') !== selectedPaths) {
      failures.push({ subject: 'ledger-reselection', message: `re-running the selection against the ledger yields ${reselected.entries.length} entries that differ from the frozen selection` })
    }
    return { denominator: 3, failures }
  },
}
