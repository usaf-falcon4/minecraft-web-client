import { planAnimation, classifySidecar } from '../../animation'
import type { McmetaAnimation } from '../../animation'
import { PACK_LAYOUT, classifyResourcePath } from '../../ids'
import { readPngHeader } from '../../png'
import { parseLooseJson } from '../../util'
import type { CheckModule, RawFailure } from '../types'

export const metadata: CheckModule = {
  id: 'asset-metadata',
  tier: 'exact',
  dimension: 'metadata',
  description: 'PNG dimensions/bit depth/color type match the ledger; .mcmeta sidecars are well formed and every animation fits its sheet under the pack generation\'s frame rules; tint indices are valid.',
  run (ctx) {
    const failures: RawFailure[] = []
    let denominator = 0
    const generation = PACK_LAYOUT[ctx.job.pack]
    for (const [sourcePath, bytes] of ctx.extracted) {
      const role = classifyResourcePath(sourcePath)?.role
      if (role === 'texture') {
        denominator++
        const header = readPngHeader(bytes)
        const expected = ctx.ledger.get(sourcePath)?.image
        if (!header) { failures.push({ subject: sourcePath, message: 'not a valid PNG (missing signature or IHDR)' }) } else if (expected) {
          for (const key of ['width', 'height', 'bitDepth', 'colorType'] as const) {
            if (header[key] !== expected[key]) failures.push({ subject: sourcePath, message: `${key} ${header[key]} != ledger ${expected[key]}` })
          }
        } else { failures.push({ subject: sourcePath, message: 'ledger has no image metadata for this texture' }) }
      }
      if (role === 'texture-mcmeta') {
        denominator++
        const meta = parseLooseJson(bytes.toString('utf8'))
        const sidecar = classifySidecar(meta)
        if (!sidecar) {
          failures.push({ subject: sourcePath, message: '.mcmeta is not a JSON object' })
          continue
        }
        if (sidecar.unknownKeys.length > 0) failures.push({ subject: sourcePath, message: `unrecognised sidecar key(s) ${sidecar.unknownKeys.join(', ')}; review what they do, then add them to SIDECAR_KEYS` })
        const png = ctx.extracted.get(sourcePath.replace(/\.mcmeta$/i, ''))
        const header = png ? readPngHeader(png) : undefined
        if (!header) {
          failures.push({ subject: sourcePath, message: 'companion PNG is not in the batch' })
          continue
        }
        if (sidecar.hasAnimation) {
          const { animation } = meta as { animation?: unknown }
          if (typeof animation !== 'object' || animation === null) {
            failures.push({ subject: sourcePath, message: '.mcmeta animation is not an object' })
            continue
          }
          const planned = planAnimation(header.width, header.height, animation as McmetaAnimation, generation)
          if (!planned.ok) for (const error of planned.errors) failures.push({ subject: sourcePath, message: error })
        }
      }
      if (role === 'model' && sourcePath.endsWith('.json')) {
        const model = parseLooseJson(bytes.toString('utf8')) as { elements?: Array<{ faces?: Record<string, { tintindex?: unknown }> }> } | undefined
        const tinted = (model?.elements ?? []).flatMap(el => Object.entries(el.faces ?? {})).filter(([, face]) => face && 'tintindex' in face)
        if (tinted.length === 0) continue
        denominator++
        for (const [faceName, face] of tinted) {
          if (!Number.isInteger(face.tintindex) || (face.tintindex as number) < 0) failures.push({ subject: `${sourcePath}:${faceName}`, message: `tintindex ${JSON.stringify(face.tintindex)} is not a non-negative integer` })
        }
      }
    }
    return { denominator, failures }
  },
}
