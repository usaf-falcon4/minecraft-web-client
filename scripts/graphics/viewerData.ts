import fs from 'fs'
import path from 'path'
import type { IncomingMessage, ServerResponse } from 'http'
import minecraftData from 'minecraft-data'
import prismarineBlock from 'prismarine-block'
import { AssetsParser, getLoadedBlockstatesStore, getLoadedModelsStore } from 'mc-assets'
import { getLoadedItemDefinitionsStore } from 'mc-assets/dist/stores'
import { getItemDefinition } from 'mc-assets/dist/itemDefinitions'
import type { BlockModel, ResolvedBlockModel } from 'mc-assets/dist/types'
import type { BlockItemModelResponse, CatalogResponse } from '../../src/modpackViewer/objectCatalog'

const VERSION = '1.21.4'
const MODEL_SOURCE = 'mc-assets bundled latest models and textures (not version-exact 1.21.4); default state/components'
const dist = path.dirname(require.resolve('mc-assets'))
const registry = minecraftData(VERSION)
const Block = prismarineBlock(VERSION)
const json = (file: string) => JSON.parse(fs.readFileSync(path.join(dist, file), 'utf8'))
let data: ReturnType<typeof loadData> | undefined
const loadData = () => {
  const models = json('blockStatesModels.json')
  return {
    parser: new AssetsParser(VERSION, getLoadedBlockstatesStore({ blockstates: { latest: models.blockstates.latest } }), getLoadedModelsStore({ models: { latest: models.models.latest } })),
    models: models.models.latest as Record<string, BlockModel>,
    definitions: getLoadedItemDefinitionsStore(json('itemDefinitions.json')),
    atlases: [
      { image: path.join(dist, 'blocksAtlasLatest.png'), atlas: json('blocksAtlases.json').latest, kind: 'block' },
      { image: path.join(dist, 'itemsAtlasLatest.png'), atlas: json('itemsAtlases.json').latest, kind: 'item' },
    ],
  }
}

export const getObjectCatalog = (): CatalogResponse => ({
  version: VERSION,
  modelSource: MODEL_SOURCE,
  entries: ([['block', registry.blocksArray], ['item', registry.itemsArray], ['entity', registry.entitiesArray]] as const)
    .flatMap(([kind, rows]) => rows.map(row => ({ kind, name: row.name, displayName: row.displayName ?? row.name }))),
})

/** Extract authored texture pixels from existing installed atlases. No files are copied into the project. */
const loadTexture = async (reference: string) => {
  data ??= loadData()
  const name = reference.replace(/^minecraft:/, '')
  const prefix = name.split('/')[0]
  const bare = name.replace(/^(blocks?|items?)\//, '')
  const candidates = [...data.atlases].sort((a, b) => Number(b.kind === prefix) - Number(a.kind === prefix))
  for (const { image, atlas } of candidates) {
    const entry = atlas.textures[name] ?? atlas.textures[bare]
    if (!entry) continue
    const sharp = (await import('sharp')).default
    const png = await sharp(image).extract({
      left: Math.round(entry.u * atlas.width), top: Math.round(entry.v * atlas.height),
      width: Math.round((entry.su ?? atlas.suSv) * atlas.width), height: Math.round((entry.sv ?? atlas.suSv) * atlas.height),
    }).png().toBuffer()
    return `data:image/png;base64,${png.toString('base64')}`
  }
  throw new Error(`Bundled latest texture ${reference} is unavailable`)
}

const flattenItem = (reference: string) => {
  data ??= loadData()
  let current: string | undefined = reference
  let elements: BlockModel['elements']
  let generated = false
  const textures: Record<string, string> = {}
  const seen = new Set<string>()
  while (current) {
    const name = current.replace(/^minecraft:/, '')
    if (seen.has(name) || seen.size >= 32) throw new Error(`Cyclic or excessive item parent chain: ${reference}`)
    seen.add(name)
    if (name === 'builtin/generated' || name === 'item/generated') { generated = true; break }
    if (name.startsWith('builtin/')) throw new Error(`Unsupported special item model ${name}`)
    const model = data.models[name]
    if (!model) throw new Error(`Bundled latest item model ${name} is unavailable`)
    elements ??= model.elements
    for (const [key, value] of Object.entries(model.textures ?? {})) { if (typeof value === 'string') textures[key] ??= value }
    current = model.parent
  }
  const resolveTexture = (ref: string) => {
    for (let i = 0; ref.includes('#') && i < 32; i++) {
      const key = ref.split('#')[1]
      if (!textures[key]) throw new Error(`Unresolved item texture ${ref}`)
      ref = textures[key]
    }
    if (ref.includes('#')) throw new Error(`Cyclic item texture ${ref}`)
    return ref
  }
  return { generated, textures: Object.fromEntries(Object.entries(textures).map(([key, value]) => [key, resolveTexture(value)])), elements: elements?.map(element => ({ ...element, faces: Object.fromEntries(Object.entries(element.faces).map(([key, face]) => [key, { ...face, texture: resolveTexture(face.texture) }])) })) }
}

export const getObjectModel = async (kind: 'block' | 'item', name: string): Promise<BlockItemModelResponse> => {
  if (!/^[a-z0-9_]{1,100}$/.test(name) || !(kind === 'block' ? registry.blocksByName : registry.itemsByName)[name]) throw new Error(`Unknown ${kind}: ${name}`)
  data ??= loadData()
  let parts: ResolvedBlockModel[][] | undefined
  let properties: BlockItemModelResponse['properties']
  let spriteLayers: string[] | undefined
  let spriteTints: Array<number | null> | undefined
  let tintNote = ''
  if (kind === 'block') {
    properties = Block.fromStateId(registry.blocksByName[name].defaultState, 0).getProperties()
    data.parser.issues = []
    // The false argument is essential: never use an arbitrary multipart/variant fallback.
    parts = data.parser.getAllResolvedModels({ name, properties }, false)
    if (!parts?.length || !parts.some(part => part[0]?.elements?.length)) throw new Error(`${name}: no authored default-state geometry (invisible or special renderer required)`)
    if (data.parser.issues.length) throw new Error(`${name}: ${data.parser.issues.join('; ')}`)
  } else {
    const definition = getItemDefinition(data.definitions, { version: VERSION, name, properties: { 'minecraft:display_context': 'ground', 'minecraft:time': 0, 'minecraft:compass': 0 } })
    if (!definition) throw new Error(`${name}: no bundled item definition`)
    if (definition.special || definition.model.includes('builtin/') || definition.model === 'minecraft:special') throw new Error(`${name}: special item renderer required (${definition.special?.type ?? definition.model})`)
    const flat = flattenItem(definition.model)
    if (definition.tints?.length) {
      spriteTints = definition.tints.map(raw => {
        const tint = raw as unknown as { value?: number, default?: number }
        const color = tint.value ?? tint.default
        return typeof color === 'number' && Number.isInteger(color) ? color & 0xff_ff_ff : null
      })
      tintNote = spriteTints.every(color => color !== null) ? '; authored default item tints applied' : '; partial: unsupported item tint channels remain untinted'
    }
    if (flat.generated && !flat.elements?.length) spriteLayers = Object.keys(flat.textures).filter(key => /^layer\d+$/.test(key)).sort().map(key => flat.textures[key])
    else if (flat.elements?.length) parts = [[{ modelName: definition.model, elements: flat.elements, textures: flat.textures }]]
    if (!parts && !spriteLayers?.length) throw new Error(`${name}: authored item geometry unavailable; special renderer required`)
  }
  // Choose the first authored weighted alternative deterministically, preserving all choices in the response.
  const references = new Set(spriteLayers ?? parts!.flat().flatMap(model => model.elements?.flatMap(element => Object.values(element.faces).map(face => face.texture)) ?? []))
  const textures = Object.fromEntries(await Promise.all([...references].map(async reference => [reference, await loadTexture(reference)])))
  if (parts && spriteTints) tintNote = '; partial: item model tint channels are not applied'
  return { parts, properties, spriteLayers, spriteTints, textures, representation: `${spriteLayers ? 'Authored item sprite, extruded 1/16 block' : 'Authored model geometry'}; ${MODEL_SOURCE}${properties ? `; state ${JSON.stringify(properties)}` : ''}${tintNote}` }
}

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

/** Registered only by development configuration. Requests are read-only and bounded to installed assets. */
export const graphicsViewerMiddleware = () => {
  let active = 0
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const graphics = req.url?.startsWith('/__graphics/') ?? false
    if (!graphics && !/^\/textures\/(?:1\.21\.4\/)?entity\//.test(req.url ?? '')) return next()
    if (req.method !== 'GET') { send(res, 405, { error: 'GET required' }); return }
    // The game loads entity textures in bursts through the same dev server, so only the graphics endpoints are limited.
    if ((req.url?.length ?? 0) > 512 || (graphics && active >= 8)) { send(res, 429, { error: 'Graphics request limit exceeded' }); return }
    if (graphics) active++
    void (async () => {
      try {
        const pathname = decodeURIComponent(new URL(req.url!, 'http://localhost').pathname)
        if (pathname === '/__graphics/catalog') { send(res, 200, getObjectCatalog()); return }
        if (pathname === '/__graphics/wolf-hd.png') {
          const file = path.resolve('.tmp/graphics-hd/wolf-hd.png')
          if (!fs.existsSync(file)) { send(res, 404, { error: 'Local HD wolf texture not installed' }); return }
          res.setHeader('Content-Type', 'image/png'); res.end(await fs.promises.readFile(file)); return
        }
        const model = /^\/__graphics\/model\/(block|item)\/([a-z0-9_]{1,100})$/.exec(pathname)
        if (model) { send(res, 200, await getObjectModel(model[1] as 'block' | 'item', model[2])); return }
        const entityPath = /^\/textures\/(?:1\.21\.4\/)?entity\/(.+)$/.exec(pathname)
        if (entityPath) {
          const relative = entityPath[1]!
          if (!/^[a-zA-Z0-9_/-]+\.png$/.test(relative) || relative.split('/').includes('..')) throw new Error('Invalid texture path')
          const root = path.resolve(dist, 'other-textures/latest/entity')
          const file = path.resolve(root, relative)
          if (!file.startsWith(root + path.sep)) throw new Error('Invalid texture path')
          // Not one of ours: the server behind this middleware may still have it.
          if (!fs.existsSync(file)) { next(); return }
          if (fs.statSync(file).size > 4 * 1024 * 1024) throw new Error('Entity texture unavailable')
          res.statusCode = 200
          res.setHeader('Content-Type', 'image/png')
          res.end(await fs.promises.readFile(file))
          return
        }
        send(res, 404, { error: 'Unknown graphics endpoint' })
      } catch (error) {
        send(res, 422, { error: error instanceof Error ? error.message : String(error) })
      } finally {
        if (graphics) active--
      }
    })()
  }
}
