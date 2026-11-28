import { classifyResourcePath } from '../../ids'
import { parseLooseJson } from '../../util'
import { checkRef } from '../refs'
import type { CheckModule, RawFailure } from '../types'

type ModelRef = { model?: string } | Array<{ model?: string }>

const modelsOf = (value: ModelRef | undefined) => (Array.isArray(value) ? value : value ? [value] : []).map(v => v?.model).filter((m): m is string => typeof m === 'string')

export const blockstates: CheckModule = {
  id: 'blockstate-models',
  tier: 'exact',
  dimension: 'references',
  description: 'Every blockstate variant and multipart apply resolves to a model in the batch or vanilla.',
  run (ctx) {
    const failures: RawFailure[] = []
    let denominator = 0
    for (const [sourcePath, bytes] of ctx.extracted) {
      if (classifyResourcePath(sourcePath)?.role !== 'blockstate') continue
      const state = parseLooseJson(bytes.toString('utf8')) as { variants?: Record<string, ModelRef>, multipart?: Array<{ apply?: ModelRef }> } | undefined
      denominator++
      if (!state || (!state.variants && !state.multipart)) {
        failures.push({ subject: sourcePath, message: 'blockstate has neither variants nor multipart' })
        continue
      }
      const refs = [
        ...Object.entries(state.variants ?? {}).flatMap(([variant, value]) => modelsOf(value).map(model => ({ subject: `${sourcePath}[${variant}]`, model }))),
        ...(state.multipart ?? []).flatMap((part, i) => modelsOf(part.apply).map(model => ({ subject: `${sourcePath}[multipart ${i}]`, model }))),
      ]
      if (refs.length === 0) failures.push({ subject: sourcePath, message: 'blockstate references no models' })
      for (const { subject, model } of refs) {
        denominator++
        checkRef(ctx, failures, subject, model, 'models')
      }
    }
    return { denominator, failures }
  },
}
