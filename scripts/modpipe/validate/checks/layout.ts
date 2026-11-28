import { PACK_LAYOUT, classifyResourcePath } from '../../ids'
import type { CheckModule, RawFailure } from '../types'

/** Layout markers that contradict the pack's Minecraft generation. A true exception needs an approved waiver, not a silent pass. */
export const layout: CheckModule = {
  id: 'layout',
  tier: 'exact',
  dimension: 'layout',
  description: 'Resource layout matches the pack generation (1.7.10 legacy vs 1.13+ modern).',
  run (ctx) {
    const expected = PACK_LAYOUT[ctx.job.pack]
    const failures: RawFailure[] = []
    for (const entry of ctx.job.selection.entries) {
      const info = classifyResourcePath(entry.path)
      if (!info) {
        failures.push({ subject: entry.path, message: 'path is not a recognised assets/ or data/ resource' })
        continue
      }
      const lower = entry.path.toLowerCase()
      if (expected === 'legacy-1.7') {
        if (info.role === 'lang' && lower.endsWith('.json')) failures.push({ subject: entry.path, message: 'JSON lang file in a 1.7.10 pack (expected .lang)' })
        if (info.role === 'blockstate') failures.push({ subject: entry.path, message: 'blockstate JSON in a 1.7.10 pack (vanilla 1.7.10 has no blockstates)' })
        if (info.scope === 'data') failures.push({ subject: entry.path, message: 'data/ resources do not exist in 1.7.10' })
      } else if (info.role === 'lang' && lower.endsWith('.lang')) {
        failures.push({ subject: entry.path, message: '.lang file in a 1.13+ pack (expected JSON lang)' })
      }
    }
    return { denominator: ctx.job.selection.entries.length, failures }
  },
}
