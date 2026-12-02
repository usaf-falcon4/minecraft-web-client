import * as THREE from 'three'
import { fetchObjectCatalog, filterObjectCatalog, type ObjectEntry } from './objectCatalog'
import { loadBlockItemPreview } from './blockItemPreview'
import { loadEntityPreview } from './entityPreview'
import { animationTimeAt } from './objectAnimation'
import type { ObjectPreview } from './objectPreviewTypes'
import { connectDevServer, type ViewerSource, type ViewerPackage } from './source'
import { loadPackagePreview } from './packagePreview'
import { framePreviewObject } from './objectPreviewBounds'
import { demoPlayableEntries, loadPlayablePreview, type PlayableEntry } from './playableShelf'

interface WorkbenchCallbacks {
  select: (object?: THREE.Object3D) => { tracing: boolean, reason?: string, triangles?: number }
  renderPose: () => void
  frameLimit: () => number | false
  changed: (active: boolean, tracing: boolean) => void
}

export const mountObjectWorkbench = (host: HTMLElement, callbacks: WorkbenchCallbacks) => {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) => {
    const node = document.createElement(tag)
    if (text) node.textContent = text
    return node
  }
  const panel = el('section')
  panel.className = 'object-workbench'
  panel.setAttribute('aria-label', 'Minecraft objects and animations')
  const sourceSelect = el('select')
  sourceSelect.add(new Option('Vanilla · Java 1.21.4', 'vanilla'))
  sourceSelect.add(new Option('Playable slices', 'playable'))
  const fields = el('div'); fields.className = 'object-picker'
  const labeled = (name: string, input: HTMLElement) => {
    const label = el('label'); label.className = 'demo-setting'
    input.setAttribute('aria-label', name)
    label.append(el('span', name), input)
    return label
  }
  const category = el('select')
  for (const [value, name] of [['demo', 'Authored comparison scene'], ['block', 'Minecraft blocks'], ['item', 'Minecraft items'], ['entity', 'Minecraft entities']]) {
    category.add(new Option(name, value))
  }
  const search = el('input'); search.type = 'search'; search.placeholder = 'Search by name or ID'; search.disabled = true
  const objectSelect = el('select'); objectSelect.disabled = true
  const catalogNote = el('p', 'Choose blocks, items or entities to load real Minecraft objects.'); catalogNote.className = 'muted'
  const supportNote = el('p'); supportNote.setAttribute('role', 'status')
  fields.append(labeled('Asset source', sourceSelect), labeled('Scene content', category), labeled('Search objects', search), labeled('Object', objectSelect))
  const materialNote = el('p', 'Lighting: direct sun, ambient fill and bounded specular reflections. The optional Faithful wolf texture is a local HD trial; full PBR resource packs and diffuse global illumination are not yet supported.')
  materialNote.className = 'muted'
  const skin = el('input'); skin.type = 'file'; skin.accept = 'image/png'
  const skinLabel = labeled('Player skin PNG', skin); skinLabel.hidden = true
  const wolfQuality = el('select')
  wolfQuality.add(new Option('Vanilla', 'vanilla')); wolfQuality.add(new Option('Faithful 32x HD', 'hd'))
  const wolfLabel = labeled('Wolf texture', wolfQuality); wolfLabel.hidden = true
  const animationFields = el('div'); animationFields.className = 'object-animation'; animationFields.hidden = true
  const animationSelect = el('select')
  const play = el('button', 'Play animation'); play.type = 'button'
  const seek = el('input')
  seek.type = 'range'; seek.min = '0'; seek.max = '4'; seek.step = '0.01'; seek.value = '0'
  const time = el('output', '0.00 / 0.00 s')
  const speed = el('select')
  for (const value of [0.25, 0.5, 1, 1.5, 2]) speed.add(new Option(`${value}×`, String(value), value === 1, value === 1))
  const loop = el('input'); loop.type = 'checkbox'; loop.checked = true
  const loopLabel = el('label', 'Loop'); loopLabel.prepend(loop)
  animationFields.append(labeled('Animation', animationSelect), play, labeled('Animation time', seek), time, labeled('Playback speed', speed), loopLabel)
  panel.append(fields, catalogNote, materialNote, supportNote, skinLabel, wolfLabel, animationFields)
  host.append(panel)

  let entries: ObjectEntry[] = []
  let vanillaEntries: ObjectEntry[] = []
  let packageSource: ViewerSource | undefined
  let activePackage: ViewerPackage | undefined
  let localSkinUrl: string | undefined
  let skinGeneration = 0
  let preview: ObjectPreview | undefined
  let selected: ObjectEntry | undefined
  let loading: AbortController | undefined
  let generation = 0
  let disposed = false
  let busy = false
  let playing = false
  let animationFrame = 0
  let animationTime = 0
  let startedAt = 0
  let startOffset = 0
  let lastFrameAt = 0
  let clipId = ''
  let loadState: 'ready' | 'loading' | 'error' = 'ready'
  let description = 'Authored comparison scene'
  const catalogAbort = new AbortController()
  const catalog = fetchObjectCatalog(catalogAbort.signal).then(data => {
    vanillaEntries = data.entries
    if (!activePackage) entries = vanillaEntries
    catalogNote.textContent = `Java ${data.version} catalog · ${entries.filter(e => e.kind === 'block').length} blocks · ${entries.filter(e => e.kind === 'item').length} items · ${entries.filter(e => e.kind === 'entity').length} entities. Model source: ${data.modelSource}. Missing representations remain selectable.`
    return data
  })
  void catalog.catch(error => { if (!disposed) catalogNote.textContent = `Object catalog unavailable: ${error.message}. Start the project development server and reload.` })
  const packages = connectDevServer().then(source => {
    if (disposed) return
    packageSource = source
    for (const pkg of source?.packages ?? []) sourceSelect.add(new Option(`${pkg.manifest.profile} · ${pkg.dir}`, pkg.dir))
  }).catch(() => {})
  const clip = () => preview?.animations.find(item => item.id === clipId)
  const syncAnimation = () => {
    const duration = clip()?.duration ?? 0
    seek.max = String(duration); seek.value = String(animationTime)
    time.textContent = `${animationTime.toFixed(2)} / ${duration.toFixed(2)} s`
    play.textContent = playing ? 'Pause animation' : 'Play animation'
    play.setAttribute('aria-pressed', String(playing))
  }
  const pause = () => { playing = false; cancelAnimationFrame(animationFrame); syncAnimation() }
  const sample = (seconds: number) => {
    if (!preview) return
    animationTime = Math.min(clip()?.duration ?? 0, Math.max(0, seconds))
    preview.sampleAt(clipId, animationTime)
    callbacks.renderPose()
    syncAnimation()
  }
  const fillObjects = () => {
    const previous = selected?.kind === category.value ? selected.name : objectSelect.value
    const visible = filterObjectCatalog(entries, { kind: category.value as ObjectEntry['kind'], query: search.value })
    objectSelect.replaceChildren(new Option('Choose an object…', ''), ...visible.map(entry => new Option(`${entry.displayName} · ${entry.name}`, entry.name)))
    if (visible.some(entry => entry.name === previous)) objectSelect.value = previous
    objectSelect.disabled = busy || visible.length === 0
    if (visible.length === 0) supportNote.textContent = 'No objects match this search. Clear the search to restore the full list.'
  }
  const load = async (kind: string, name?: string) => {
    if (disposed || busy) throw new Error('Wait for the recording or comparison to finish')
    if (!['demo', 'block', 'item', 'entity', 'asset'].includes(kind)) throw new Error('Choose blocks, items, entities or a mod asset')
    if (name) search.value = ''
    pause(); loading?.abort(); const ownGeneration = ++generation
    loadState = kind === 'demo' ? 'ready' : 'loading'
    description = kind === 'demo' ? 'Authored comparison scene' : `Minecraft ${kind} preview`
    callbacks.select(kind === 'demo' ? undefined : new THREE.Group())
    preview?.dispose(); preview = undefined; selected = undefined; clipId = ''; animationTime = 0
    animationFields.hidden = true
    skinLabel.hidden = true
    wolfLabel.hidden = true
    callbacks.changed(kind !== 'demo', false)
    if (kind === 'demo') {
      category.value = 'demo'; objectSelect.replaceChildren(); objectSelect.disabled = true; search.disabled = true
      description = 'Authored comparison scene'; supportNote.textContent = ''; callbacks.changed(false, true); callbacks.renderPose(); return
    }
    supportNote.textContent = 'Loading real geometry and textures…'
    try {
      await catalog
      if (ownGeneration !== generation || disposed) return
      category.value = kind; search.disabled = false
      fillObjects()
      const initial = { block: 'oak_stairs', item: 'diamond_sword', entity: 'player' }[kind] ?? entries.find(item => item.kind === 'asset' && item.displayName.includes('model'))?.name ?? entries[0]?.name
      const entry = entries.find(item => item.kind === kind && item.name === (name ?? initial ?? objectSelect.value))
      if (!entry) throw new Error('Choose an object from the catalog')
      selected = entry; objectSelect.value = entry.name
      loading = new AbortController()
      const playable = (entry as PlayableEntry).playableKind ? entry as PlayableEntry : undefined
      const asset = activePackage?.manifest.assets.find(item => item.id === entry.name)
      const loaded = playable
        ? loadPlayablePreview(playable)
        : await (kind === 'asset' && activePackage && packageSource && asset
          ? loadPackagePreview(packageSource, activePackage, asset, loading.signal)
          : kind === 'entity' ? loadEntityPreview({ ...entry, skinUrl: entry.name === 'player' ? localSkinUrl : undefined }, loading.signal, entry.name === 'wolf' && wolfQuality.value === 'hd' ? '/__graphics/wolf-hd.png' : undefined) : loadBlockItemPreview(entry, loading.signal))
      if (ownGeneration !== generation || disposed) { loaded.dispose(); return }
      preview = loaded
      const group = framePreviewObject(loaded.object)
      const support = callbacks.select(group)
      description = entry.kind === 'asset' ? entry.name : `${entry.kind}: minecraft:${entry.name}`
      supportNote.textContent = `${loaded.representation}. ${support.tracing ? `Real mesh ray tracing · ${support.triangles} triangles.` : `Raster preview available; tracing unavailable: ${support.reason}.`} ${loaded.animations.length ? 'Animation choices below are supported by this model.' : 'No playable animation is supplied by this model adapter.'}`
      animationSelect.replaceChildren(...loaded.animations.map(item => new Option(item.label, item.id)))
      clipId = loaded.animations[0]?.id ?? ''
      animationFields.hidden = !loaded.animations.length
      skinLabel.hidden = kind !== 'entity' || entry.name !== 'player'
      wolfLabel.hidden = kind !== 'entity' || entry.name !== 'wolf'
      loadState = 'ready'
      callbacks.changed(true, support.tracing)
      sample(0)
    } catch (error) {
      if (ownGeneration !== generation || disposed) return
      loadState = 'error'
      callbacks.select(new THREE.Group()); preview?.dispose(); preview = undefined
      callbacks.changed(true, false)
      supportNote.textContent = `Cannot preview ${kind} ${selected?.name ?? name ?? ''}: ${error instanceof Error ? error.message : String(error)}. Choose another object.`
      callbacks.renderPose()
    }
  }
  const run = () => {
    if (!preview || !clip() || busy || disposed) return
    if (playing) { pause(); return }
    playing = true; startedAt = performance.now(); startOffset = animationTime >= clip()!.duration ? 0 : animationTime; lastFrameAt = 0
    syncAnimation()
    const step = (now: number) => {
      if (!playing || disposed) return
      const cap = callbacks.frameLimit()
      if (!cap || now - lastFrameAt >= 1000 / cap) {
        lastFrameAt = now
        const { duration } = (clip()!)
        const elapsed = startOffset / Number(speed.value) + (now - startedAt) / 1000
        try { sample(animationTimeAt(elapsed, Number(speed.value), duration, loop.checked)) } catch (error) {
          pause(); supportNote.textContent = `Animation stopped: ${error instanceof Error ? error.message : error}`; return
        }
        if (!loop.checked && animationTime >= duration) { pause(); return }
      }
      animationFrame = requestAnimationFrame(step)
    }
    animationFrame = requestAnimationFrame(step)
  }
  category.onchange = () => { search.value = ''; void load(category.value).catch(error => { supportNote.textContent = error.message }) }
  const selectSource = async (id: string) => {
    if (busy || disposed) throw new Error('Wait for the recording to finish')
    await packages; await catalog
    if (busy || disposed) throw new Error('Wait for the recording to finish')
    if (id === 'playable') {
      activePackage = undefined
      sourceSelect.value = id; search.value = ''
      entries = demoPlayableEntries()
      category.replaceChildren(new Option('Playable objects', 'block'))
      catalogNote.textContent = `${entries.length} slice objects. Needs-trace cards refuse to draw. Fixture logic is not a Java capture.`
      await load('block', entries.find(entry => (entry as PlayableEntry).playableStatus === 'in-game')?.name)
      return
    }
    activePackage = id === 'vanilla' ? undefined : packageSource?.packages.find(pkg => pkg.dir === id)
    if (id !== 'vanilla' && !activePackage) throw new Error(`Built mod package ${id} is unavailable`)
    sourceSelect.value = id; search.value = ''
    entries = activePackage ? activePackage.manifest.assets.map(asset => ({ kind: 'asset' as const, name: asset.id, displayName: `${asset.role} · ${asset.aliases.resourceLocation}`, packageDir: activePackage!.dir })) : vanillaEntries
    category.replaceChildren(...(activePackage ? [new Option('Mod package assets', 'asset')] : [['demo', 'Authored comparison scene'], ['block', 'Minecraft blocks'], ['item', 'Minecraft items'], ['entity', 'Minecraft entities']].map(([value, label]) => new Option(label, value))))
    catalogNote.textContent = activePackage ? `${activePackage.manifest.profile} · Minecraft ${activePackage.manifest.minecraftVersion} · ${entries.length} packaged assets. This is the built package inventory, not every installed mod or complete entity coverage.` : `Java 1.21.4 · ${vanillaEntries.length} registry entries. Bundled model versions vary.`
    await load(activePackage ? 'asset' : 'demo')
  }
  sourceSelect.onchange = () => { void selectSource(sourceSelect.value).catch(error => { supportNote.textContent = error.message }) }
  skin.onchange = () => {
    const file = skin.files?.[0]
    if (!file || busy) return
    const selectionGeneration = generation
    const uploadGeneration = ++skinGeneration
    void (async () => {
      if (file.size > 8 * 1024 * 1024 || file.type !== 'image/png') throw new Error('Choose a PNG skin smaller than 8 MB')
      const bitmap = await createImageBitmap(file)
      const valid = [64, 128, 256, 512, 1024].includes(bitmap.width) && (bitmap.height === bitmap.width || bitmap.height * 2 === bitmap.width)
      bitmap.close()
      if (!valid) throw new Error('Choose a Minecraft skin sheet with standard dimensions (64×64, 64×32 or HD multiples)')
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('Cannot read the selected skin'))
        reader.readAsDataURL(file)
      })
      if (disposed || busy || generation !== selectionGeneration || skinGeneration !== uploadGeneration || selected?.name !== 'player' || activePackage) return
      localSkinUrl = url
      await load('entity', 'player')
    })().catch(error => { if (!disposed && generation === selectionGeneration) supportNote.textContent = error.message })
  }
  wolfQuality.onchange = () => { void load('entity', 'wolf').catch(error => { supportNote.textContent = error.message }) }
  search.oninput = () => { fillObjects() }
  objectSelect.onchange = () => { void load(category.value, objectSelect.value).catch(error => { supportNote.textContent = error.message }) }
  animationSelect.onchange = () => { pause(); clipId = animationSelect.value; sample(0) }
  play.onclick = run
  seek.oninput = () => { const nextTime = Number(seek.value); pause(); sample(nextTime) }
  speed.onchange = () => { if (playing) { pause(); run() } }

  return {
    get description () { return description },
    get state () { return { loadState, selected: selected ? { ...selected } : undefined, clipId, time: animationTime, playing, animations: preview?.animations.map(item => ({ ...item })) ?? [] } },
    select: load,
    selectSource,
    pause,
    seek (seconds: number) {
      if (busy || !Number.isFinite(seconds) || seconds < 0) throw new Error('Animation seek is unavailable or invalid')
      pause(); sample(seconds)
    },
    sampleTour (seconds: number) { if (clip()) sample(animationTimeAt(seconds, Number(speed.value), clip()!.duration, loop.checked)) },
    setBusy (next: boolean) {
      if (next) pause()
      busy = next
      for (const input of [sourceSelect, category, search, objectSelect, animationSelect, play, seek, speed, loop, skin, wolfQuality]) input.disabled = next
      if (!next) { search.disabled = category.value === 'demo'; objectSelect.disabled = category.value === 'demo' || !objectSelect.options.length }
    },
    dispose () {
      disposed = true; generation++; catalogAbort.abort(); loading?.abort(); pause()
      callbacks.select(); preview?.dispose(); preview = undefined
      localSkinUrl = undefined
    },
  }
}
