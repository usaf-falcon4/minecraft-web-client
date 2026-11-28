import { packageManifestSchema } from '../../schema'
import { sha256 } from '../../util'
import type { CheckModule, RawFailure } from '../types'

export const provenance: CheckModule = {
  id: 'provenance',
  tier: 'exact',
  dimension: 'provenance',
  description: 'Every asset carries source/compiled digests that match the ledger and output bytes, plus a rights status; the manifest validates against its schema.',
  run (ctx) {
    const { manifest, files } = ctx.build()
    const failures: RawFailure[] = []
    const parsed = packageManifestSchema.safeParse(manifest)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) failures.push({ subject: `manifest:${issue.path.join('.')}`, message: issue.message })
    }
    for (const asset of manifest.assets) {
      const ledgerRow = ctx.ledger.get(asset.aliases.sourcePath)
      if (!ledgerRow) failures.push({ subject: asset.id, message: 'source path missing from ledger' })
      else if (ledgerRow.sha256 !== asset.sourceSha256) failures.push({ subject: asset.id, message: `sourceSha256 ${asset.sourceSha256} != ledger ${ledgerRow.sha256}` })
      const output = files.get(asset.path)
      if (!output) failures.push({ subject: asset.id, message: `output file ${asset.path} missing from package` })
      else if (sha256(output) !== asset.compiledSha256) failures.push({ subject: asset.id, message: 'compiledSha256 does not match package bytes' })
      if (!asset.rights?.status) failures.push({ subject: asset.id, message: 'missing rights status' })
    }
    if (!/^[\da-f]{64}$/.test(ctx.job.selection.containerSha256)) failures.push({ subject: 'container', message: 'job has no container sha256' })
    return { denominator: manifest.assets.length + 2, failures }
  },
}
