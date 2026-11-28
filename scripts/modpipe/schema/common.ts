import { z } from 'zod'

export const SCHEMA_VERSION = 1 as const

export const packKeySchema = z.enum(['voltz', 'create-guns-boats'])
export type PackKey = z.infer<typeof packKeySchema>

export const sha256Schema = z.string().regex(/^[\da-f]{64}$/, 'expected lowercase hex sha256')

export const checkTierSchema = z.enum(['exact', 'conformant', 'unknown'])
export type CheckTier = z.infer<typeof checkTierSchema>

export const checkDimensionSchema = z.enum([
  'import',
  'counts',
  'references',
  'identity',
  'metadata',
  'provenance',
  'overlaps',
  'determinism',
  'layout',
  'acceptance',
  'appearance',
  'behavior',
])
export type CheckDimension = z.infer<typeof checkDimensionSchema>

export const assetRoleSchema = z.enum([
  'texture',
  'texture-mcmeta',
  'model',
  'model-obj',
  'model-mtl',
  'model-mqo',
  'model-tcn',
  'model-meta',
  'blockstate',
  'sound',
  'sound-index',
  'lang',
  'recipe',
  'loot',
  'tag',
  'particle',
  'animation',
  'geo-model',
  'definition',
  'ponder',
  'shader',
])
export type AssetRole = z.infer<typeof assetRoleSchema>

export const extractKindSchema = z.enum(['textures', 'models', 'blockstates', 'sounds', 'lang', 'recipes', 'loot', 'tags', 'animations', 'particles', 'definitions', 'ponder', 'shaders'])
export type ExtractKind = z.infer<typeof extractKindSchema>

export const rightsStatusSchema = z.enum(['unresolved', 'permitted', 'restricted', 'replaced'])
export type RightsStatus = z.infer<typeof rightsStatusSchema>

export const layoutSchema = z.enum(['legacy-1.7', 'modern-1.13+'])
export type Layout = z.infer<typeof layoutSchema>

export const imageInfoSchema = z.object({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  bitDepth: z.number().int().positive(),
  colorType: z.number().int().nonnegative(),
})
export type ImageInfo = z.infer<typeof imageInfoSchema>
