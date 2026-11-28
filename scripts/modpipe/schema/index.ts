import { dossierSchema } from './dossier'
import { jobSchema } from './job'
import { buildInfoSchema, packageManifestSchema } from './manifest'
import { reportSchema } from './report'
import { reviewSchema, waiversFileSchema } from './review'

export * from './common'
export * from './dossier'
export * from './job'
export * from './manifest'
export * from './report'
export * from './review'

export const exportedSchemas = {
  'manifest': packageManifestSchema,
  'build-info': buildInfoSchema,
  'job': jobSchema,
  'report': reportSchema,
  'waivers': waiversFileSchema,
  'review': reviewSchema,
  'animation-dossier': dossierSchema,
} as const
