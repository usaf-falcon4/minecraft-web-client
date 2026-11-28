import { z } from 'zod'
import { SCHEMA_VERSION, assetRoleSchema, imageInfoSchema, layoutSchema, packKeySchema, rightsStatusSchema, sha256Schema } from './common'

export const canonicalIdSchema = z.string().regex(/^(voltz|cgb):(?:[\d_a-z-]+\/){2}[\w./-]+$/, 'expected <profile>:<namespace>/<role>/<path>')

export const manifestAssetSchema = z.object({
  id: canonicalIdSchema,
  role: assetRoleSchema,
  path: z.string().describe('Path inside the built package'),
  aliases: z.object({
    sourcePath: z.string().describe('Original path inside the source container'),
    resourceLocation: z.string().describe('Original namespace:path resource location'),
  }),
  sourceSha256: sha256Schema,
  compiledSha256: sha256Schema,
  bytes: z.number().int().nonnegative(),
  image: imageInfoSchema.optional(),
  animation: z.object({ frameCount: z.number().int().positive(), frametime: z.number().positive().optional() }).optional(),
  rights: z.object({ status: rightsStatusSchema, attribution: z.string().optional() }),
})
export type ManifestAsset = z.infer<typeof manifestAssetSchema>

export const packageManifestSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: z.string().regex(/^[\da-z][\d.a-z-]*$/),
  version: z.string().regex(/^\d+\.\d+\.\d+(-[\d.a-z-]+)?$/, 'expected semver'),
  profile: packKeySchema,
  minecraftVersion: z.string(),
  layout: layoutSchema,
  lifecycleClass: z.enum(['visual-static', 'data-static']),
  source: z.object({
    pack: packKeySchema,
    container: z.string(),
    containerSha256: sha256Schema,
    jobId: z.string(),
  }),
  namespaces: z.array(z.object({ source: z.string(), canonical: z.string() })),
  dependencies: z.array(z.object({ id: z.string(), version: z.string(), optional: z.boolean() })),
  assets: z.array(manifestAssetSchema),
})
export type PackageManifest = z.infer<typeof packageManifestSchema>

export const buildInfoSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  packageId: z.string(),
  version: z.string(),
  jobId: z.string(),
  buildDigest: sha256Schema,
  files: z.array(z.object({ path: z.string(), sha256: sha256Schema, bytes: z.number().int().nonnegative() })),
})
export type BuildInfo = z.infer<typeof buildInfoSchema>
