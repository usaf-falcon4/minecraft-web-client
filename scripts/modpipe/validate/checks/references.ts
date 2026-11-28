import path from 'path'
import { classifyResourcePath, rebaseResourcePath } from '../../ids'
import { parseLooseJson } from '../../util'
import { checkRef, isJson } from '../refs'
import type { CheckModule, RawFailure } from '../types'

interface JsonModel {
  parent?: string
  textures?: Record<string, string>
}

export const references: CheckModule = {
  id: 'model-references',
  tier: 'exact',
  dimension: 'references',
  description: 'Every JSON model parent and explicit texture, and every OBJ mtllib / MTL texture, resolves.',
  run (ctx) {
    const failures: RawFailure[] = []
    let denominator = 0
    for (const [sourcePath, bytes] of ctx.extracted) {
      const info = classifyResourcePath(sourcePath)
      if (!info) continue
      const layerPrefix = info.layer ? sourcePath.slice(0, sourcePath.length - rebaseResourcePath(sourcePath).inner.length) : ''
      if (info.role === 'model' && isJson(sourcePath)) {
        const model = parseLooseJson(bytes.toString('utf8')) as JsonModel | undefined
        denominator++
        if (!model || typeof model !== 'object') {
          failures.push({ subject: sourcePath, message: 'model is not valid JSON' })
          continue
        }
        if (model.parent && !model.parent.startsWith('builtin/')) {
          denominator++
          checkRef(ctx, failures, sourcePath, model.parent, 'models', layerPrefix)
        }
        for (const [key, value] of Object.entries(model.textures ?? {})) {
          if (typeof value !== 'string' || value.startsWith('#')) continue
          denominator++
          checkRef(ctx, failures, `${sourcePath}#${key}`, value, 'textures', layerPrefix)
        }
      }
      if (info.role === 'model-obj') {
        for (const line of bytes.toString('utf8').split(/\r?\n/)) {
          const match = /^mtllib\s+(.+)$/.exec(line.trim())
          if (!match) continue
          denominator++
          const mtlPath = path.posix.join(path.posix.dirname(sourcePath), match[1]!.trim())
          if (!ctx.extracted.has(mtlPath)) failures.push({ subject: sourcePath, message: `mtllib ${match[1]} (${mtlPath}) not in batch` })
        }
      }
      if (info.role === 'model-mtl') {
        for (const line of bytes.toString('utf8').split(/\r?\n/)) {
          const match = /^map_\w+\s+(.+)$/.exec(line.trim())
          if (!match) continue
          denominator++
          const texPath = path.posix.join(path.posix.dirname(sourcePath), match[1]!.trim())
          if (!ctx.extracted.has(texPath) && !ctx.packPathIndex.has(texPath)) failures.push({ subject: sourcePath, message: `MTL texture ${match[1]} not found` })
          else if (!ctx.extracted.has(texPath)) failures.push({ subject: sourcePath, message: `MTL texture ${match[1]} exists in the pack but is not in this batch` })
        }
      }
    }
    return { denominator, failures }
  },
}
