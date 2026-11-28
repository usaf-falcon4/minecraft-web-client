import { dossierAssets, entryProblems } from '../../dossier'
import type { CheckModule, RawFailure } from '../types'

/**
 * Unknown tier: lists every animated or behavior asset (GeckoLib animations and geometry, MQO and Techne models, MCHeli
 * definitions, particles, Ponder scenes, .cgmmeta) with the state of its dossier entry. Static files cannot prove how an
 * object moves at runtime, so nothing here counts as passing, not even a fully recorded entry or a judged not-applicable one.
 */
/** Jobs created before this instant predate the dossier: they neither list it in the report nor need it to hand off. */
export const DOSSIER_SINCE = '2026-11-28T23:30:00.000Z'

export const animationDossier: CheckModule = {
  id: 'animation-dossier',
  since: DOSSIER_SINCE,
  tier: 'unknown',
  dimension: 'behavior',
  description: 'Animated and behavior-bearing assets are listed with their dossier state; runtime motion, timing and triggers always need a reference capture.',
  run (ctx) {
    const assets = dossierAssets(ctx.job.pack, ctx.extracted)
    if (assets.length === 0) return { denominator: 0, failures: [] }
    const failures: RawFailure[] = []
    const { dossier, dossierError } = ctx.dossier
    if (dossierError) failures.push({ subject: 'animation-dossier.json', message: dossierError })
    for (const asset of assets) {
      const entry = dossier?.entries.find(candidate => candidate.assetId === asset.id)
      if (!entry) {
        failures.push({ subject: asset.id, message: `${asset.role} has no dossier entry; run \`modpipe dossier new --job ${ctx.job.id}\`` })
        continue
      }
      const problems = entryProblems(entry, asset)
      if (problems.length > 0) {
        failures.push({ subject: asset.id, message: `dossier entry invalid: ${problems.join('; ')}` })
      } else if (entry.status === 'todo') {
        failures.push({ subject: asset.id, message: `${asset.role} dossier entry not recorded yet` })
      } else if (entry.status === 'not-applicable') {
        failures.push({ subject: asset.id, message: `marked not applicable (${entry.reason}); the judge must confirm` })
      } else {
        failures.push({ subject: asset.id, message: `recorded from static data (${entry.motion}); runtime motion, timing and triggers still need a reference capture` })
      }
    }
    return { denominator: assets.length + (dossierError ? 1 : 0), failures }
  },
}
