import { sha256 } from '../../util'
import type { CheckModule } from '../types'

export const importDigest: CheckModule = {
  id: 'import-digest',
  tier: 'exact',
  dimension: 'import',
  description: 'Every extracted byte matches the selection and ledger sha256; no missing or extra files.',
  run (ctx) {
    const failures = [] as Array<{ subject: string, message: string }>
    for (const entry of ctx.job.selection.entries) {
      const bytes = ctx.extracted.get(entry.path)
      if (!bytes) {
        failures.push({ subject: entry.path, message: 'selected entry missing from extract directory' })
        continue
      }
      const actual = sha256(bytes)
      if (actual !== entry.sha256) failures.push({ subject: entry.path, message: `sha256 ${actual} != selection ${entry.sha256}` })
      const ledgerRow = ctx.ledger.get(entry.path)
      if (!ledgerRow) failures.push({ subject: entry.path, message: 'entry not present in archive-resources ledger for this container' })
      else if (ledgerRow.sha256 !== actual) failures.push({ subject: entry.path, message: `sha256 ${actual} != ledger ${ledgerRow.sha256}` })
    }
    for (const extra of ctx.extraFiles) failures.push({ subject: extra, message: 'file in extract directory is not part of the frozen selection' })
    return { denominator: ctx.job.selection.entries.length + ctx.extraFiles.length, failures }
  },
}
