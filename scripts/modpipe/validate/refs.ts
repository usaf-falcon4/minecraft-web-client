import { referenceToPath } from '../ids'
import { vanillaModelExists, vanillaTextureExists } from '../vanilla'
import type { RawFailure, ValidationContext } from './types'

export type RefOutcome = { ok: true } | { ok: false, message: string }

/** Resolves a model/texture reference against the batch, then vanilla, and reports batch gaps separately from true misses. */
export const resolveReference = (ctx: ValidationContext, ref: string, folder: 'models' | 'textures'): RefOutcome => {
  const extension = folder === 'models' ? '.json' : '.png'
  const { namespace, path } = referenceToPath(ref, folder, extension)
  if (ctx.extracted.has(path)) return { ok: true }
  if (namespace === 'minecraft') {
    const refPath = ref.replace(/^minecraft:/, '')
    const exists = folder === 'models' ? vanillaModelExists(refPath) : vanillaTextureExists(refPath)
    return exists ? { ok: true } : { ok: false, message: `vanilla ${folder.slice(0, -1)} not found in mc-assets: ${ref}` }
  }
  const holders = ctx.packPathIndex.get(path)
  if (holders?.length) return { ok: false, message: `${ref} exists in the pack (${holders.join(', ')}) but is not in this batch; widen the selection` }
  return { ok: false, message: `${ref} does not exist anywhere in the pack ledger (${path})` }
}

export const checkRef = (ctx: ValidationContext, failures: RawFailure[], subject: string, ref: string, folder: 'models' | 'textures') => {
  const outcome = resolveReference(ctx, ref, folder)
  if (!outcome.ok) failures.push({ subject, message: outcome.message })
}

export const isJson = (path: string) => path.toLowerCase().endsWith('.json')
