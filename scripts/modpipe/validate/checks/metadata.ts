import { classifyResourcePath } from '../../ids'
import { readPngHeader } from '../../png'
import { parseLooseJson } from '../../util'
import type { CheckModule, RawFailure } from '../types'

export const metadata: CheckModule = {
  id: 'asset-metadata',
  tier: 'exact',
  dimension: 'metadata',
  description: 'PNG dimensions/bit depth/color type match the ledger; .mcmeta animations are well formed; tint indices are valid.',
  run (ctx) {
    const failures: RawFailure[] = []
    let denominator = 0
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
      if (role === 'texture-animation') {
        denominator++
        const meta = parseLooseJson(bytes.toString('utf8')) as { animation?: { frametime?: unknown, frames?: unknown[] } } | undefined
        const png = ctx.extracted.get(sourcePath.replace(/\.mcmeta$/i, ''))
        const header = png ? readPngHeader(png) : undefined
        if (!meta?.animation || typeof meta.animation !== 'object') {
          failures.push({ subject: sourcePath, message: '.mcmeta has no animation object' })
          continue
        }
        if (!header) {
          failures.push({ subject: sourcePath, message: 'companion PNG is not in the batch' })
          continue
        }
        const strips = header.height % header.width === 0 ? header.height / header.width : 0
        if (!strips) failures.push({ subject: sourcePath, message: `PNG ${header.width}x${header.height} is not a vertical strip of square frames` })
        if (meta.animation.frametime !== undefined && !(Number.isInteger(meta.animation.frametime) && (meta.animation.frametime as number) > 0)) {
          failures.push({ subject: sourcePath, message: `frametime ${String(meta.animation.frametime)} is not a positive integer` })
        }
        for (const frame of meta.animation.frames ?? []) {
          const index = typeof frame === 'object' && frame !== null ? (frame as { index?: unknown }).index : frame
          if (!Number.isInteger(index) || (index as number) < 0 || (strips && (index as number) >= strips)) {
            failures.push({ subject: sourcePath, message: `frame index ${JSON.stringify(index)} out of range 0..${strips - 1}` })
          }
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
