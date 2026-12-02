import { entryStartTicks, frameAtTick, frameRect, planAnimation, type AnimationPlan, type McmetaAnimation } from '../../scripts/modpipe/animation'
import { mqoPositions, parseMqo } from '../../scripts/modpipe/mqo'
import type { ManifestAsset } from '../../scripts/modpipe/schema'
import { ModelResolver, resolveScene, type ResolvedScene } from './modelResolver'
import { CAPTURE_POSES, CAPTURE_SIZE, ObjectScene } from './scene'
import { connectDevServer, openFileSystemSource, type CaptureRecord, type ViewerPackage, type ViewerSource } from './source'

type Status = 'pass' | 'fail' | 'waived' | 'vacuous' | 'unvalidated'

interface ViewerAutomation {
  state: 'loading' | 'ready' | 'error'
  error?: string
  mode?: 'library' | 'object'
  /** Views the current object can capture (one per blockstate variant, or `default`). */
  views: string[]
  objectIds: () => string[]
  captureAndSave: (view?: string) => Promise<CaptureRecord>
  /** Set when the open object is an animated texture; ticks are game ticks (50 ms). */
  animation?: { totalTicks: number, entryStartTicks: number[], frameWidth: number, frameHeight: number, sheetFrames: number, interpolate: boolean }
  /** Renders one animation tick at 1 texel per pixel and saves it as a capture (view `t<tick>`). */
  captureAnimationTick: (tick: number) => Promise<CaptureRecord>
  /** Named parts of the open model (MQO objects), the names vehicle definitions animate. */
  parts?: Array<{ name: string, visible: boolean, vertices: number, faces: number }>
}

declare global {
  interface Window { __modpackViewer: ViewerAutomation }
}

const automation: ViewerAutomation = {
  state: 'loading',
  views: [],
  objectIds: () => [],
  async captureAndSave () {
    throw new Error('no object is open')
  },
  async captureAnimationTick () {
    throw new Error('no animated texture is open')
  },
}
window.__modpackViewer = automation

const app = document.querySelector<HTMLDivElement>('#app')!

type Child = Node | string | undefined | false
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, unknown> = {}, ...children: Child[]) => {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value as EventListener)
    else if (key === 'className') el.className = String(value)
    else el.setAttribute(key, String(value))
  }
  for (const child of children) if (child) el.append(child)
  return el
}

const params = new URLSearchParams(location.search)

const navigate = (next: Record<string, string | undefined>) => {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(next)) if (value) query.set(key, value)
  // Stay in the library: a page with neither parameter opens the graphics demo.
  if (!query.has('package')) query.set('library', '1')
  history.pushState(undefined, '', `?${query.toString()}`)
  route()
}
window.addEventListener('popstate', async () => route())

const statusOf = (pkg: ViewerPackage, asset: ManifestAsset): Status => pkg.report?.objects[asset.id] ?? 'unvalidated'

const badge = (status: Status) => h('span', { className: `badge ${status}` }, status)

/** Report failures attributed to an asset by canonical id or source path, matching the validator's object mapping. */
const failuresFor = (pkg: ViewerPackage, asset: ManifestAsset) => {
  const subjects = [asset.id, asset.path, asset.aliases.sourcePath]
  return (pkg.report?.checks ?? []).flatMap(check => check.failures
    .filter(f => subjects.some(s => f.subject === s || f.subject.startsWith(`${s}#`) || f.subject.startsWith(`${s}[`) || f.subject.startsWith(`${s}:`)))
    .map(f => ({ check: check.id, tier: check.tier, ...f })))
}

const findPackage = (source: ViewerSource, ref: string | null) => {
  if (!ref) return source.packages.length === 1 ? source.packages[0] : undefined
  return source.packages.find(p => p.dir === ref || p.manifest.id === ref)
}

let source: ViewerSource | undefined
let activeScene: ObjectScene | undefined
let disposeGraphicsDemo: (() => void) | undefined

const header = (pkg?: ViewerPackage, extra?: Child) => h('header', {}, h('h1', {}, 'Modpack asset viewer'), h('a', { href: '?playable=1' }, 'Playable slices'), h('span', { className: 'muted' }, source?.kind === 'file-system' ? 'local folder (read-only, no vanilla, no capture)' : 'dev server'), source && source.packages.length > 1 && (() => {
  const select = h('select', { onchange: (e: Event) => navigate({ package: (e.target as HTMLSelectElement).value }) }, h('option', { value: '' }, 'choose package…'), ...source.packages.map(p => h('option', { value: p.dir, ...p.dir === pkg?.dir ? { selected: true } : {} }, p.dir)))
  return select
})(), pkg && h('a', { href: `?package=${encodeURIComponent(pkg.dir)}`, onclick (e: Event) { e.preventDefault(); navigate({ package: pkg.dir }) } }, 'library'), pkg?.job && h('span', { className: 'muted' }, `job ${pkg.manifest.source.jobId}: ${pkg.job.status}${pkg.job.verdict ? ` (${pkg.job.verdict})` : ''}`), extra)

const renderChooser = (message: string) => {
  app.replaceChildren(header(), h('main', {}, h('div', { className: 'empty' }, h('p', {}, message), h('p', { className: 'muted' }, 'Packages come from `pnpm modpipe build <job>` under .modpack-work/packages. With no dev server, pick a package folder:'), h('button', {
    async onclick () {
      try {
        source = await openFileSystemSource()
        await route()
      } catch (err) {
        renderChooser(err.message)
      }
    },
  }, 'Open package folder…'))))
}

const ROLE_ORDER = ['blockstate', 'model', 'model-obj', 'model-mqo', 'model-tcn', 'model-meta', 'geo-model', 'animation', 'definition', 'texture', 'texture-mcmeta', 'model-mtl', 'particle', 'ponder', 'shader', 'sound', 'sound-index', 'lang', 'recipe', 'loot', 'tag']

const lazyThumb = (pkg: ViewerPackage, asset: ManifestAsset) => {
  const thumb = h('div', { className: 'thumb' }, asset.role)
  if (asset.role !== 'texture') return thumb
  const observer = new IntersectionObserver(async entries => {
    if (!entries.some(e => e.isIntersecting)) return
    observer.disconnect()
    const blob = await source!.file(pkg.dir, asset.path)
    if (blob) thumb.replaceChildren(h('img', { src: URL.createObjectURL(blob), alt: asset.id }))
  })
  observer.observe(thumb)
  return thumb
}

const renderLibrary = (pkg: ViewerPackage) => {
  automation.mode = 'library'
  automation.views = []
  const text = h('input', { placeholder: 'filter by id or path', value: params.get('q') ?? '', size: 32 })
  const role = h('select', {}, h('option', { value: '' }, 'all roles'), ...ROLE_ORDER.filter(r => pkg.manifest.assets.some(a => a.role === r)).map(r => h('option', { value: r }, r)))
  const status = h('select', {}, ...['', 'pass', 'fail', 'waived', 'vacuous', 'unvalidated'].map(s => h('option', { value: s }, s || 'all statuses')))
  const count = h('span', { className: 'muted' })
  const grid = h('div', { className: 'grid' })
  const assets = [...pkg.manifest.assets].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.id.localeCompare(b.id))
  const cards = assets.map(asset => ({
    asset,
    el: h('div', { className: 'card', title: asset.path, onclick: () => navigate({ package: pkg.dir, object: asset.id }) }, lazyThumb(pkg, asset), h('div', { className: 'name' }, asset.id.split(':')[1]), h('div', {}, badge(statusOf(pkg, asset)))),
  }))
  const apply = () => {
    const q = text.value.toLowerCase()
    let shown = 0
    for (const { asset, el } of cards) {
      const visible = (!q || asset.id.toLowerCase().includes(q) || asset.path.toLowerCase().includes(q)) &&
        (!role.value || asset.role === role.value) && (!status.value || statusOf(pkg, asset) === status.value)
      el.style.display = visible ? '' : 'none'
      if (visible) shown++
    }
    count.textContent = `${shown} / ${cards.length} assets`
  }
  for (const input of [text, role, status]) input.addEventListener('input', apply)
  grid.append(...cards.map(c => c.el))
  const summary = pkg.report
    ? `report ${pkg.report.passed ? 'passed' : 'FAILED'} at ${pkg.report.generatedAt}`
    : 'no validation report: every object shows as unvalidated'
  app.replaceChildren(header(pkg), h('main', {}, h('div', { className: 'row' }, text, role, status, count, h('span', { className: 'muted' }, `${pkg.manifest.id}@${pkg.manifest.version} · ${pkg.manifest.minecraftVersion} · ${summary}`)), grid))
  apply()
}

const panel = (title: string, ...children: Child[]) => h('div', { className: 'panel' }, h('h2', {}, title), ...children)

const pixelCanvas = (image: CanvasImageSource & { width: number, height: number }, scale = 8, draw?: (ctx: CanvasRenderingContext2D, scale: number) => void) => {
  const canvas = h('canvas', { className: 'pixel' })
  canvas.width = image.width * scale
  canvas.height = image.height * scale
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  draw?.(ctx, scale)
  return canvas
}

const uvPanel = (resolved: ResolvedScene) => {
  const blocks: Child[] = []
  for (const [ref, image] of [...resolved.textures.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const uses = resolved.faceUses.filter(u => u.texture === ref)
    const label = h('div', { className: 'muted' }, `${ref} · ${uses.length} face(s)${image ? ` · ${image.width}×${image.height}` : ' · MISSING'}`)
    if (!image) {
      blocks.push(label)
      continue
    }
    const scale = Math.max(2, Math.floor(256 / image.width))
    blocks.push(label, pixelCanvas(image, scale, (ctx, s) => {
      ctx.lineWidth = 1
      for (const use of uses) {
        const [u1, v1, u2, v2] = use.uv.map(n => n / 16 * image.width * s) as [number, number, number, number]
        ctx.strokeStyle = 'rgba(88,166,255,.9)'
        ctx.strokeRect(Math.min(u1, u2) + 0.5, Math.min(v1, v2) + 0.5, Math.abs(u2 - u1) - 1, Math.abs(v2 - v1) - 1)
      }
    }))
  }
  return panel('Textures and UVs', ...blocks)
}

const SOURCE_TICK_MS = 50

/** Draws one tick of a texture animation into `ctx` at an integer `scale`; the same code path serves playback and capture. */
const paintAnimation = (ctx: CanvasRenderingContext2D, bitmap: ImageBitmap, plan: AnimationPlan, tick: number, scale: number) => {
  const { layout } = plan
  const state = frameAtTick(plan, tick)
  ctx.imageSmoothingEnabled = false
  ctx.globalAlpha = 1
  ctx.clearRect(0, 0, layout.frameWidth * scale, layout.frameHeight * scale)
  const rect = frameRect(layout, state.index)
  ctx.drawImage(bitmap, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width * scale, rect.height * scale)
  if (state.blend && state.blend.amount > 0) {
    const next = frameRect(layout, state.blend.next)
    ctx.globalAlpha = state.blend.amount
    ctx.drawImage(bitmap, next.x, next.y, next.width, next.height, 0, 0, next.width * scale, next.height * scale)
    ctx.globalAlpha = 1
  }
  return state
}

const animationPanel = async (pkg: ViewerPackage, texturePath: string, asset: ManifestAsset) => {
  const mcmetaAsset = pkg.manifest.assets.find(a => a.path.toLowerCase() === `${texturePath}.mcmeta`.toLowerCase())
  if (!mcmetaAsset) return undefined
  const [strip, meta] = await Promise.all([source!.file(pkg.dir, texturePath), source!.file(pkg.dir, mcmetaAsset.path)])
  if (!strip || !meta) return panel('Animation', 'mcmeta or texture missing from package')
  // Keep source pixels untouched: no colour-space conversion and no premultiplication on decode.
  const bitmap = await createImageBitmap(strip, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const { animation } = JSON.parse(await meta.text()) as { animation?: McmetaAnimation }
  if (!animation) return undefined
  const planned = planAnimation(bitmap.width, bitmap.height, animation, pkg.manifest.layout)
  if (!planned.ok) return panel('Animation (.mcmeta)', h('ul', { className: 'failures' }, ...planned.errors.map(e => h('li', {}, e))), h('pre', {}, JSON.stringify(animation, undefined, 2)))
  const { plan } = planned
  const { layout } = plan
  const startTicks = entryStartTicks(plan)
  automation.animation = { totalTicks: plan.totalTicks, entryStartTicks: startTicks, frameWidth: layout.frameWidth, frameHeight: layout.frameHeight, sheetFrames: layout.sheetFrames, interpolate: plan.interpolate }

  const scale = Math.max(2, Math.floor(192 / Math.max(layout.frameWidth, layout.frameHeight)))
  const canvas = h('canvas', { className: 'pixel' })
  canvas.width = layout.frameWidth * scale
  canvas.height = layout.frameHeight * scale
  const ctx = canvas.getContext('2d')!
  const label = h('span', { className: 'muted' })
  let tick = 0
  let timer: ReturnType<typeof setInterval> | undefined
  const draw = () => {
    const state = paintAnimation(ctx, bitmap, plan, tick, scale)
    label.textContent = `tick ${tick % plan.totalTicks}/${plan.totalTicks} · entry ${state.entry + 1}/${plan.sequence.length} (sheet frame ${state.index})${state.blend ? ` → ${state.blend.next} @ ${state.blend.amount.toFixed(2)}` : ''}`
  }
  const toggle = h('button', {
    onclick () {
      if (timer) {
        clearInterval(timer)
        timer = undefined
        toggle.textContent = 'play'
      } else {
        toggle.textContent = 'pause'
        timer = setInterval(() => {
          tick++
          draw()
        }, SOURCE_TICK_MS)
      }
    },
  }, 'play')
  const scrub = h('input', { type: 'range', min: 0, max: plan.totalTicks - 1, value: 0, oninput (e: Event) { tick = Number((e.target as HTMLInputElement).value); draw() } })
  draw()

  const capture = document.createElement('canvas')
  capture.width = layout.frameWidth
  capture.height = layout.frameHeight
  const captureCtx = capture.getContext('2d')!
  automation.captureAnimationTick = async captureTick => {
    if (!source!.capture) throw new Error('capture needs the dev server')
    const state = paintAnimation(captureCtx, bitmap, plan, captureTick, 1)
    return source!.capture({
      jobId: pkg.manifest.source.jobId,
      objectId: asset.id,
      packageRef: pkg.dir,
      view: `t${String(captureTick).padStart(5, '0')}`,
      pngBase64: capture.toDataURL('image/png'),
      settings: { kind: 'texture-animation-frame', tick: captureTick, state, frameWidth: layout.frameWidth, frameHeight: layout.frameHeight, sheetFrames: layout.sheetFrames, totalTicks: plan.totalTicks, interpolate: plan.interpolate, scale: 1, renderer: 'canvas2d', userAgent: navigator.userAgent },
    })
  }
  return panel('Animation (.mcmeta)', h('div', { className: 'row' }, toggle, scrub, label), canvas, h('p', { className: 'muted' }, `${layout.frameWidth}x${layout.frameHeight} frames, ${layout.columns}x${layout.rows} in the sheet, ${plan.sequence.length} sequence entries, loops every ${plan.totalTicks} ticks${plan.interpolate ? ', interpolated' : ''}`), h('pre', {}, JSON.stringify(animation, undefined, 2)))
}

const langPanel = async (blob: Blob, filePath: string) => {
  const text = await blob.text()
  const entries: Array<[string, string]> = filePath.endsWith('.json')
    ? Object.entries(JSON.parse(text) as Record<string, string>)
    : text.split(/\r?\n/).filter(l => l.includes('=') && !l.startsWith('#')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])
  return panel(`Lang (${entries.length} keys)`, h('table', {}, ...entries.slice(0, 500).map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v)))), entries.length > 500 && h('p', { className: 'muted' }, `showing 500 of ${entries.length}`))
}

const sanitizeView = (view: string) => view.replaceAll(/[^\w.=,-]+/g, '_') || 'default'

/** Reset-camera and save-capture buttons for scenes with a single default view (OBJ and MQO). */
const sceneControls = (scene: ObjectScene) => h('div', { className: 'row' }, h('button', { onclick: () => scene.resetCamera() }, 'reset camera'), source!.capture && h('button', {
  async onclick (e: Event) {
    const button = e.target as HTMLButtonElement
    button.disabled = true
    try {
      button.textContent = `saved ${(await automation.captureAndSave('default')).file}`
    } catch (err) {
      button.textContent = `capture failed: ${err.message}`
    } finally {
      button.disabled = false
    }
  },
}, 'save capture to job'))

const renderObject = async (pkg: ViewerPackage, objectId: string) => {
  automation.mode = 'object'
  const asset = pkg.manifest.assets.find(a => a.id === objectId)
  if (!asset) {
    app.replaceChildren(header(pkg), h('main', {}, h('p', {}, `No asset ${objectId} in ${pkg.dir}.`)))
    throw new Error(`no asset ${objectId} in ${pkg.dir}`)
  }
  const resolver = new ModelResolver(source!, pkg)
  const left = h('div', {})
  const right = h('div', {})
  const failures = failuresFor(pkg, asset)
  app.replaceChildren(header(pkg), h('main', {}, h('div', { className: 'row' }, h('strong', {}, asset.id), badge(statusOf(pkg, asset)), h('span', { className: 'muted' }, asset.path)), h('div', { className: 'object' }, left, right)))

  right.append(
    panel('Validation', failures.length
      ? h('ul', { className: 'failures' }, ...failures.map(f => h('li', {}, `[${f.tier}] ${f.check}: ${f.subject}: ${f.message}${f.waived ? ' (waived)' : ''}`)))
      : h('p', { className: 'muted' }, pkg.report ? 'No failures attributed to this object.' : 'No report yet: run `pnpm modpipe validate <job>`.')),
    panel('Manifest record', h('pre', {}, JSON.stringify(asset, undefined, 2)))
  )

  const blob = await source!.file(pkg.dir, asset.path)
  if (!blob) {
    left.append(panel('Missing', `${asset.path} is listed in the manifest but not in the package folder.`))
    throw new Error(`package file missing: ${asset.path}`)
  }

  let showScene: ((view: string) => Promise<void>) | undefined
  let views: string[] = []

  switch (asset.role) {
    case 'blockstate':
    case 'model':
    case 'texture': {
      const canvas = h('canvas', { className: 'view', width: CAPTURE_SIZE, height: CAPTURE_SIZE })
      const scene = new ObjectScene(canvas)
      activeScene = scene
      const variantSelect = h('select', {})
      const info = h('span', { className: 'muted' })
      const issues = h('ul', { className: 'issues' })
      const uvHolder = h('div', {})
      const blockstate = asset.role === 'blockstate' ? await resolver.readBlockstate(asset.path) : undefined
      const modelRef = asset.role === 'model' ? asset.aliases.resourceLocation : undefined
      const textureRef = asset.role === 'texture' ? asset.aliases.resourceLocation : undefined

      showScene = async (view: string) => {
        resolver.issues = []
        let inputs: Array<Array<{ ref?: string, x?: number, y?: number, texture?: string }>>
        let note: string | undefined
        if (blockstate) {
          const picked = resolver.blockstateParts(blockstate, view === 'default' ? undefined : view)
          views = picked.variants
          inputs = picked.parts.map(part => part.map(entry => ({ ref: entry.model, x: entry.x, y: entry.y })))
        } else if (modelRef) {
          views = ['default']
          inputs = [[{ ref: modelRef }]]
        } else {
          views = ['default']
          inputs = [[{ texture: textureRef }]]
        }
        const resolved = await resolveScene(resolver, inputs, views, note)
        const stats = scene.show(resolved)
        info.textContent = `${stats.triangles} triangles · ${resolved.textures.size} texture(s)${resolved.note ? ` · ${resolved.note}` : ''}`
        issues.replaceChildren(...resolver.issues.map(i => h('li', {}, i)))
        uvHolder.replaceChildren(uvPanel(resolved))
        variantSelect.replaceChildren(...views.map(v => h('option', { value: v, ...v === view ? { selected: true } : {} }, v)))
        automation.views = views.map(sanitizeView)
      }
      variantSelect.addEventListener('change', async () => showScene!(variantSelect.value))

      left.append(panel('Render (minecraft-renderer renderBlockThree)',
        h('div', { className: 'row' }, variantSelect, h('button', { onclick: () => scene.resetCamera() }, 'reset camera'), source!.capture && h('button', {
          async onclick (e: Event) {
            const button = e.target as HTMLButtonElement
            button.disabled = true
            try {
              const record = await automation.captureAndSave(sanitizeView(variantSelect.value || 'default'))
              button.textContent = `saved ${record.file}`
            } catch (err) {
              button.textContent = `capture failed: ${err.message}`
            } finally {
              button.disabled = false
            }
          },
        }, 'save capture to job')),
        canvas,
        info,
        issues), uvHolder)
      await showScene(params.get('view') ?? 'default')
      if (asset.role === 'texture') {
        const anim = await animationPanel(pkg, asset.path, asset)
        if (anim) left.append(anim)
      }

      break
    }
    case 'texture-mcmeta': {
      const anim = asset.animation ? await animationPanel(pkg, asset.path.replace(/\.mcmeta$/i, ''), asset) : undefined
      left.append(anim ?? panel(`Texture sidecar (${asset.sidecar ?? 'unclassified'})`, h('pre', {}, await blob.text())))

      break
    }
    case 'model-mqo': {
      const model = parseMqo(await blob.text())
      automation.parts = model.objects.map(o => ({ name: o.name, visible: o.visible !== 0, vertices: o.vertices.length, faces: o.faces.length }))
      const canvas = h('canvas', { className: 'view', width: CAPTURE_SIZE, height: CAPTURE_SIZE })
      const scene = new ObjectScene(canvas)
      activeScene = scene
      const THREE = await import('three')
      const group = new THREE.Group()
      for (const object of model.objects) {
        if (object.visible === 0) continue
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(mqoPositions(object), 3))
        geometry.computeVertexNormals()
        const mesh = new THREE.Mesh(geometry, new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }))
        mesh.name = object.name
        group.add(mesh)
      }
      scene.showObject(group)
      views = ['default']
      automation.views = views
      showScene = async () => {}
      left.append(
        panel('MQO geometry (normals shading; textures not applied)', sceneControls(scene), canvas),
        panel(`Parts (${model.objects.length}): the names vehicle definitions animate`, h('table', {}, ...model.objects.map(o => h('tr', {}, h('td', {}, o.name), h('td', {}, `${o.vertices.length} v`), h('td', {}, `${o.faces.length} f`), h('td', {}, o.visible === 0 ? 'hidden' : ''))))),
      )

      break
    }
    case 'ponder':
    case 'model-tcn': {
      left.append(panel(asset.role, `${asset.bytes} bytes of binary data (${asset.role === 'ponder' ? 'gzipped NBT schematic' : 'Techne archive'}); no preview yet. Its hash and size are still validated.`))

      break
    }
    case 'model-obj': {
      const canvas = h('canvas', { className: 'view', width: CAPTURE_SIZE, height: CAPTURE_SIZE })
      const scene = new ObjectScene(canvas)
      activeScene = scene
      const THREE = await import('three')
      const { OBJLoader } = await import('three/examples/jsm/loaders/OBJLoader.js')
      const object = new OBJLoader().parse(await blob.text())
      object.traverse(o => {
        if (o instanceof THREE.Mesh) o.material = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide })
      })
      scene.showObject(object)
      views = ['default']
      automation.views = views
      showScene = async () => {}
      left.append(panel('OBJ geometry (normals shading; MTL textures not applied)', sceneControls(scene), canvas))

      break
    }
    case 'sound': {
      left.append(panel('Sound', h('audio', { controls: true, src: URL.createObjectURL(blob) })))

      break
    }
    case 'lang': {
      left.append(await langPanel(blob, asset.path))

      break
    }
    default: {
      left.append(panel(asset.role, h('pre', {}, await blob.text())))
    }
  }

  automation.captureAndSave = async (view = 'default') => {
    if (!activeScene || !showScene) throw new Error(`${asset.role} assets have no 3D view to capture`)
    if (!source!.capture) throw new Error('capture needs the dev server')
    if (!automation.views.includes(view)) throw new Error(`unknown view ${view}; available: ${automation.views.join(', ')}`)
    const rawView = views.find(v => sanitizeView(v) === view) ?? view
    await showScene(rawView)
    return source!.capture({
      jobId: pkg.manifest.source.jobId,
      objectId: asset.id,
      packageRef: pkg.dir,
      view,
      pngBase64: activeScene.capture(),
      settings: { pose: activeScene.pose, camera: CAPTURE_POSES[activeScene.pose], size: CAPTURE_SIZE, view: rawView, renderer: 'minecraft-renderer renderBlockThree', userAgent: navigator.userAgent },
    })
  }
}

const route = async () => {
  disposeGraphicsDemo?.()
  disposeGraphicsDemo = undefined
  activeScene?.dispose()
  activeScene = undefined
  automation.state = 'loading'
  automation.views = []
  automation.captureAndSave = async () => {
    throw new Error('no object is open')
  }
  automation.captureAnimationTick = async () => {
    throw new Error('no animated texture is open')
  }
  automation.animation = undefined
  automation.parts = undefined
  const current = new URLSearchParams(location.search)
  for (const key of params.keys()) params.delete(key)
  for (const [key, value] of current) params.set(key, value)
  try {
    if (params.get('graphics-demo') === '1' || params.get('playable') === '1' || (!params.has('package') && !params.has('library'))) {
      automation.state = 'error'
      automation.error = 'Graphics demo uses window.__graphicsDemo, separately from modpack capture.'
      const { mountGraphicsDemo } = await import('./graphicsDemo')
      disposeGraphicsDemo = mountGraphicsDemo(app)
      return
    }
    source ??= await connectDevServer()
    if (!source) {
      renderChooser('No dev server modpack endpoint found (start it with `pnpm start`).')
      automation.state = 'error'
      automation.error = 'no source'
      return
    }
    if (source.packages.length === 0) {
      renderChooser('No built packages yet.')
      automation.state = 'error'
      automation.error = 'no packages'
      return
    }
    const pkg = findPackage(source, params.get('package'))
    if (!pkg) {
      app.replaceChildren(header(), h('main', {}, h('p', {}, params.get('package') ? `Unknown package ${params.get('package')}.` : 'Choose a package.'), h('ul', {}, ...source.packages.map(p => h('li', {}, h('a', { href: `?package=${encodeURIComponent(p.dir)}` }, p.dir))))))
      automation.objectIds = () => []
      automation.state = params.get('package') ? 'error' : 'ready'
      return
    }
    automation.objectIds = () => pkg.manifest.assets.map(a => a.id)
    const objectId = params.get('object')
    if (objectId) await renderObject(pkg, objectId)
    else renderLibrary(pkg)
    automation.state = 'ready'
  } catch (err) {
    automation.state = 'error'
    automation.error = err.message
    console.error(err)
  }
}

route()
