import type { AssetRole, ExtractKind, Layout, PackKey } from './schema'

export const PROFILE_PREFIX: Record<PackKey, 'voltz' | 'cgb'> = {
  'voltz': 'voltz',
  'create-guns-boats': 'cgb',
}

export const PACK_LAYOUT: Record<PackKey, Layout> = {
  'voltz': 'legacy-1.7',
  'create-guns-boats': 'modern-1.13+',
}

export const PACK_MINECRAFT: Record<PackKey, string> = {
  'voltz': '1.7.10',
  'create-guns-boats': '1.19.2',
}

export interface ResourcePathInfo {
  scope: 'assets' | 'data'
  namespace: string
  role: AssetRole
  /** Path under the namespace with the role folder removed and the extension kept, e.g. `items/saw.png`. */
  subPath: string
}

const KIND_ROLES: Record<ExtractKind, AssetRole[]> = {
  textures: ['texture', 'texture-animation'],
  models: ['model', 'model-obj', 'model-mtl'],
  blockstates: ['blockstate'],
  sounds: ['sound', 'sound-index'],
  lang: ['lang'],
  recipes: ['recipe'],
  loot: ['loot'],
  tags: ['tag'],
}

export const rolesForKinds = (kinds: ExtractKind[]) => new Set(kinds.flatMap(kind => KIND_ROLES[kind]))

/** Classifies a resource path inside a container. Returns undefined for paths outside assets/ and data/ or with unknown roles. */
export const classifyResourcePath = (resourcePath: string): ResourcePathInfo | undefined => {
  const match = /^(assets|data)\/([^/]+)\/(.+)$/.exec(resourcePath)
  if (!match) return undefined
  const [, scope, namespace, rest] = match as unknown as [string, 'assets' | 'data', string, string]
  const lower = rest.toLowerCase()
  const strip = (folder: string) => rest.slice(folder.length + 1)

  if (scope === 'assets') {
    if (lower === 'sounds.json') return { scope, namespace, role: 'sound-index', subPath: rest }
    if (lower.startsWith('textures/')) {
      if (lower.endsWith('.png.mcmeta')) return { scope, namespace, role: 'texture-animation', subPath: strip('textures') }
      if (lower.endsWith('.png')) return { scope, namespace, role: 'texture', subPath: strip('textures') }
    }
    if (lower.startsWith('models/')) {
      if (lower.endsWith('.json')) return { scope, namespace, role: 'model', subPath: strip('models') }
      if (lower.endsWith('.obj')) return { scope, namespace, role: 'model-obj', subPath: strip('models') }
      if (lower.endsWith('.mtl')) return { scope, namespace, role: 'model-mtl', subPath: strip('models') }
    }
    if (lower.startsWith('blockstates/') && lower.endsWith('.json')) return { scope, namespace, role: 'blockstate', subPath: strip('blockstates') }
    if (lower.startsWith('sounds/') && lower.endsWith('.ogg')) return { scope, namespace, role: 'sound', subPath: strip('sounds') }
    if (lower.startsWith('lang/') && (lower.endsWith('.lang') || lower.endsWith('.json'))) return { scope, namespace, role: 'lang', subPath: strip('lang') }
    return undefined
  }
  if (lower.startsWith('recipes/') && lower.endsWith('.json')) return { scope, namespace, role: 'recipe', subPath: strip('recipes') }
  if (lower.startsWith('loot_tables/') && lower.endsWith('.json')) return { scope, namespace, role: 'loot', subPath: strip('loot_tables') }
  if (lower.startsWith('tags/') && lower.endsWith('.json')) return { scope, namespace, role: 'tag', subPath: strip('tags') }
  return undefined
}

const stripExtension = (subPath: string) => subPath.replace(/\.png\.mcmeta$/i, '.mcmeta').replace(/\.[^./]+$/, '')

export const canonicalNamespace = (namespace: string) => namespace.toLowerCase().replaceAll(/[^\d_a-z-]/g, '_')

/** `<profile>:<namespace>/<role>/<path-without-extension>`; derived from the resource path, never from labels. */
export const canonicalId = (pack: PackKey, info: ResourcePathInfo) => `${PROFILE_PREFIX[pack]}:${canonicalNamespace(info.namespace)}/${info.role}/${stripExtension(info.subPath)}`

export const resourceLocation = (info: ResourcePathInfo) => `${info.namespace}:${stripExtension(info.subPath)}`

/** Model/texture reference such as `ns:block/stone` or `block/stone` resolved to a container path. */
export const referenceToPath = (ref: string, folder: 'models' | 'textures', extension: string) => {
  const [namespace, refPath] = ref.includes(':') ? ref.split(':', 2) as [string, string] : ['minecraft', ref]
  return { namespace, path: `assets/${namespace}/${folder}/${refPath}${extension}` }
}
