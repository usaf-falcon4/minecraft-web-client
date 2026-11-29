import type { ResolvedBlockModel } from 'mc-assets/dist/types'

export interface ObjectEntry {
  kind: 'block' | 'item' | 'entity' | 'asset'
  name: string
  displayName: string
  packageDir?: string
  skinUrl?: string
}

export interface CatalogResponse {
  version: string
  modelSource: string
  entries: ObjectEntry[]
}

/** Only the default state/component selection is represented by this endpoint. */
export interface BlockItemModelResponse {
  representation: string
  properties?: Record<string, string | number | boolean>
  parts?: ResolvedBlockModel[][]
  spriteLayers?: string[]
  spriteTints?: Array<number | null>
  textures: Record<string, string>
}

export const fetchObjectCatalog = async (signal?: AbortSignal): Promise<CatalogResponse> => {
  const response = await fetch('/__graphics/catalog', { signal, cache: 'no-store' })
  if (!response.ok) throw new Error(`Object catalog unavailable (${response.status}); use the development server`)
  return response.json()
}

/** Filtering is a view over the complete inventory; it never edits its denominator. */
export const filterObjectCatalog = (entries: readonly ObjectEntry[], filter: { kind?: ObjectEntry['kind'], query?: string }) => {
  const query = (filter.query ?? '').trim().toLowerCase().replaceAll('_', ' ')
  return entries.filter(entry => (!filter.kind || entry.kind === filter.kind) &&
    (!query || `${entry.name.replaceAll('_', ' ')} ${entry.displayName}`.toLowerCase().includes(query)))
}
