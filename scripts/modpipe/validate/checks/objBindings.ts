import { classifyResourcePath } from '../../ids'
import type { CheckModule, RawFailure } from '../types'

/**
 * Unknown-tier: OBJ models with no mtllib line (or no resolvable texture binding via MTL) are listed so
 * missing material links stay visible. Exact resolution of declared mtllib paths remains model-references.
 */
export const objBindings: CheckModule = {
  id: 'obj-material-bindings',
  since: '2026-11-30T00:00:00.000Z',
  tier: 'unknown',
  dimension: 'references',
  description: 'Lists OBJ models that have no mtllib directive, so missing material/texture bindings stay visible.',
  run (ctx) {
    const failures: RawFailure[] = []
    let denominator = 0
    for (const [sourcePath, bytes] of ctx.extracted) {
      const info = classifyResourcePath(sourcePath)
      if (!info || info.role !== 'model-obj') continue
      denominator++
      const text = bytes.toString('utf8')
      const hasMtllib = text.split(/\r?\n/).some(line => /^mtllib\s+\S+/.test(line.trim()))
      if (!hasMtllib) {
        failures.push({ subject: sourcePath, message: 'OBJ has no mtllib directive; texture binding is unknown' })
      }
    }
    return { denominator, failures }
  },
}
