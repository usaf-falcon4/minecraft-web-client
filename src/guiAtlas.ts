// Inventory icon atlas for 3D-looking items (stairs, fences, chests, ...).
//
// This replaces generateGuiAtlas from minecraft-renderer/src/lib/guiRenderer.ts. That version turned every
// rendered icon into a PNG data URL and decoded it again, one browser task per icon, which cost about a
// second of every world load. Here each icon is copied straight from the WebGL canvas onto a sprite sheet.
// The icon list, render settings and atlas layout are the same as upstream.
import { BlockModel, Identifier, ItemModel, ItemRenderer, ItemStack, NbtString, TextureAtlas, type ItemRendererResources } from 'deepslate'
import { makeTextureAtlas } from 'mc-assets/dist/atlasCreator'
import type { AppViewer } from 'minecraft-renderer/src'
import { getNonFullBlocksModels } from 'minecraft-renderer/src/lib/guiRenderer'

const RENDER_SIZE = 64
/** Longest stretch of icon rendering before the browser gets a turn to paint the loading screen. */
const MAX_BLOCKING_MS = 12

type IconModel = {
  elements?: Array<{ faces: Record<string, { texture: string }> }>
  tints?: unknown
}

type IconSheet = {
  canvas: HTMLCanvasElement
  /** Top-left pixel of each icon on the sheet. */
  slots: Record<string, { x: number, y: number }>
}

const letBrowserPaint = async () => {
  const { scheduler } = globalThis as { scheduler?: { yield?: () => Promise<void> } }
  if (scheduler?.yield) return scheduler.yield()
  return new Promise<void>(resolve => {
    setTimeout(resolve, 0)
  })
}

const renderIconSheet = async (appViewer: AppViewer, models: Record<string, IconModel>, isItems: boolean): Promise<IconSheet> => {
  const { resourcesManager } = appViewer
  const currentResources = resourcesManager.currentResources!
  const sourceAtlasImage = isItems ? currentResources.itemsAtlasImage : currentResources.blocksAtlasImage
  const sourceCanvas = document.createElement('canvas')
  sourceCanvas.width = sourceAtlasImage.width
  sourceCanvas.height = sourceAtlasImage.height
  const sourceContext = sourceCanvas.getContext('2d')!
  sourceContext.imageSmoothingEnabled = false
  sourceContext.drawImage(sourceAtlasImage, 0, 0)

  const atlasParser = isItems ? resourcesManager.itemsAtlasParser : resourcesManager.blocksAtlasParser
  const { latest } = atlasParser.atlas
  const textureAtlas = new TextureAtlas(
    sourceContext.getImageData(0, 0, sourceAtlasImage.width, sourceAtlasImage.height),
    Object.fromEntries(
      Object.entries(latest.textures).map(([key, value]) => {
        const uv: [number, number, number, number] = [value.u, value.v, value.u + (value.su ?? latest.suSv), value.v + (value.sv ?? latest.suSv)]
        return [key, uv]
      })
    )
  )

  const previewId = Identifier.parse('preview:preview')
  let textureWasRequested = false
  let currentModel: IconModel | undefined
  const resources: ItemRendererResources = {
    getBlockModel (id) {
      return id.equals(previewId) ? BlockModel.fromJson(currentModel ?? {}) : null
    },
    getTextureUV (texture) {
      textureWasRequested = true
      return textureAtlas.getTextureUV(
        texture.toString().replace('minecraft:', '').replace('block/', '').replace('item/', '').replace('blocks/', '').replace('items/', '') as any
      )
    },
    getTextureAtlas () {
      return textureAtlas.getTextureAtlas()
    },
    getItemComponents () {
      return new Map()
    },
    getItemModel (id) {
      if (!id.equals(previewId)) return null
      return ItemModel.fromJson({
        type: 'minecraft:model',
        model: previewId.toString(),
        base: previewId.toString(),
        tints: currentModel?.tints
      })
    }
  }

  const renderCanvas = document.createElement('canvas')
  renderCanvas.width = RENDER_SIZE
  renderCanvas.height = RENDER_SIZE
  // preserveDrawingBuffer keeps the finished icon readable until it is copied to the sheet.
  const gl = renderCanvas.getContext('webgl2', { preserveDrawingBuffer: true })
  if (!gl) {
    throw new Error('Cannot get WebGL2 context')
  }

  const names = Object.keys(models)
  const columns = Math.max(1, Math.ceil(Math.sqrt(names.length)))
  const sheet = document.createElement('canvas')
  sheet.width = columns * RENDER_SIZE
  sheet.height = columns * RENDER_SIZE
  const sheetContext = sheet.getContext('2d')!
  sheetContext.imageSmoothingEnabled = false
  const slots: IconSheet['slots'] = {}
  let usedSlots = 0

  const item = new ItemStack(previewId, 1, new Map(Object.entries({ 'minecraft:item_model': new NbtString(previewId.toString()) })))
  const renderer = new ItemRenderer(gl, item, resources, { display_context: 'gui' })
  const missingTextures = new Set<string>()
  let lastPause = performance.now()
  try {
    for (const name of names) {
      const model = models[name]
      if (!model) continue
      for (const element of model.elements ?? []) {
        for (const [faceName, face] of Object.entries(element.faces)) {
          if (!face.texture.startsWith('#')) continue
          missingTextures.add(`${name} ${faceName}: ${face.texture}`)
          face.texture = 'block/unknown'
        }
      }

      textureWasRequested = false
      currentModel = model
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
      renderer.setItem(item, { display_context: 'gui' })
      renderer.drawItem()
      if (!textureWasRequested) continue

      const x = (usedSlots % columns) * RENDER_SIZE
      const y = Math.floor(usedSlots / columns) * RENDER_SIZE
      usedSlots++
      sheetContext.drawImage(renderCanvas, x, y)
      slots[name] = { x, y }

      if (performance.now() - lastPause > MAX_BLOCKING_MS) {
        // eslint-disable-next-line no-await-in-loop
        await letBrowserPaint()
        lastPause = performance.now()
      }
    }
  } finally {
    // Browsers only allow a few live WebGL contexts and drop the oldest one, which is the game view.
    // Free this one now so repeated world loads and resource pack changes cannot push the game out.
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  if (missingTextures.size) {
    console.warn(`[guiRenderer] Missing textures in ${[...missingTextures].join(', ')}`)
  }

  return { canvas: sheet, slots }
}

export const generateGuiAtlas = async (appViewer: AppViewer) => {
  const { blockModelsResolved, itemsModelsResolved } = getNonFullBlocksModels(appViewer)

  console.time('generate blocks gui atlas')
  const blockSheet = await renderIconSheet(appViewer, blockModelsResolved, false)
  console.timeEnd('generate blocks gui atlas')
  console.time('generate items gui atlas')
  const itemSheet = await renderIconSheet(appViewer, itemsModelsResolved, true)
  console.timeEnd('generate items gui atlas')

  // An item icon replaces a block icon of the same name, as upstream does.
  const icons: Record<string, { canvas: HTMLCanvasElement, x: number, y: number }> = {}
  for (const sheet of [blockSheet, itemSheet]) {
    for (const [name, slot] of Object.entries(sheet.slots)) {
      icons[name] = { canvas: sheet.canvas, ...slot }
    }
  }

  const atlas = makeTextureAtlas({
    input: Object.keys(icons),
    tileSize: RENDER_SIZE,
    getLoadedImage (name) {
      const icon = icons[name]
      return {
        image: icon.canvas as any,
        renderSourceStartX: icon.x,
        renderSourceStartY: icon.y,
        renderSourceWidth: RENDER_SIZE,
        renderSourceHeight: RENDER_SIZE
      }
    }
  })

  const currentResources = appViewer.resourcesManager.currentResources!
  currentResources.guiAtlas = {
    json: atlas.json,
    image: await createImageBitmap(atlas.canvas)
  }
  currentResources.guiAtlasVersion++
}
