import path from 'path'
import { repoRoot } from './paths'
import { readJson } from './util'

const BUILTIN_MODELS = new Set(['builtin/generated', 'builtin/entity', 'builtin/missing', 'item/generated', 'item/handheld', 'item/handheld_rod', 'block/block', 'block/thin_block'])

let cache: { models: Set<string>, textures: Set<string> } | undefined

/** Vanilla model and texture names from the installed mc-assets package, used to resolve `minecraft:` references. */
export const loadVanillaIndex = () => {
  if (cache) return cache
  const dist = path.join(repoRoot, 'node_modules/mc-assets/dist')
  const models = new Set(BUILTIN_MODELS)
  const textures = new Set<string>()
  try {
    const store = readJson<{ models: Record<string, Record<string, unknown>> }>(path.join(dist, 'blockStatesModels.json'))
    for (const version of Object.values(store.models)) for (const key of Object.keys(version)) models.add(key)
    for (const atlasFile of ['blocksAtlases.json', 'itemsAtlases.json']) {
      const atlases = readJson<Record<string, { textures: Record<string, unknown> }>>(path.join(dist, atlasFile))
      for (const atlas of Object.values(atlases)) for (const key of Object.keys(atlas.textures)) textures.add(key)
    }
  } catch (err) {
    throw new Error(`mc-assets vanilla index unavailable (${err.message}); minecraft: references cannot be resolved`)
  }
  cache = { models, textures }
  return cache
}

export const vanillaModelExists = (refPath: string) => loadVanillaIndex().models.has(refPath)

export const vanillaTextureExists = (refPath: string) => {
  const { textures } = loadVanillaIndex()
  const bare = refPath.replace(/^(block|blocks|item|items)\//, '')
  return textures.has(refPath) || textures.has(bare)
}
