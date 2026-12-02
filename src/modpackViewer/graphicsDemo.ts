import { GraphicsDemoScene } from './graphicsDemoScene'
import { DEFAULT_GRAPHICS_DEMO_SETTINGS, GRAPHICS_DEMO_PRESETS, validateGraphicsDemoSettings, type GraphicsDemoSettings } from './graphicsDemoSettings'
import { mountObjectWorkbench } from './objectWorkbench'

/** Raster fraction: 1 = normal, 0 = traced. The tour finishes with both visible. */
export const demoSplitAt = (seconds: number) => {
  const smooth = (t: number) => t * t * (3 - 2 * t)
  if (seconds <= 1) return 1
  if (seconds <= 5) return 1 - smooth((seconds - 1) / 4)
  if (seconds <= 6) return 0
  if (seconds <= 9) return smooth((seconds - 6) / 3)
  return 1 - 0.5 * smooth(Math.min(1, seconds - 9))
}

/** Keep fractional elapsed time so a frame cap does not collapse to a lower cadence. */
export const advanceFrameClock = (nowMs: number, lastFrameMs: number, frameLimit: GraphicsDemoSettings['frameLimit']): number | null => {
  if (frameLimit === false) return nowMs
  const interval = 1000 / frameLimit
  const elapsed = nowMs - lastFrameMs
  return elapsed < interval ? null : nowMs - elapsed % interval
}

interface DemoRecording { dataUrl: string, mimeType: string, elapsedMs: number }
interface GraphicsDemoAutomation {
  state: 'loading' | 'ready' | 'error' | 'disposed'
  error?: string
  split: number
  tracedEnabled: boolean
  readonly draftSettings: GraphicsDemoSettings
  readonly appliedSettings: GraphicsDemoSettings
  stageSettings: (value: unknown) => void
  applySettings: () => void
  resetView: () => void
  viewState: () => { position: number[], target: number[] }
  setSplit: (value: number) => void
  setTracing: (enabled: boolean) => void
  play: () => Promise<void>
  record: () => Promise<DemoRecording>
  capture: () => string
  selectObject: (kind: string, name?: string) => Promise<void>
  selectSource: (id: string) => Promise<void>
  seekAnimation: (seconds: number) => void
  readonly objectState: ReturnType<typeof mountObjectWorkbench>['state'] | undefined
}

declare global {
  interface Window { __graphicsDemo?: GraphicsDemoAutomation }
}

export const mountGraphicsDemo = (app: HTMLElement) => {
  document.title = 'Normal and ray-traced graphics comparison'
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string) => {
    const node = document.createElement(tag)
    if (text) node.textContent = text
    if (className) node.className = className
    return node
  }
  const header = el('header')
  header.append(el('h1', 'Graphics comparison'))
  const back = el('a', 'Asset library')
  back.href = 'asset-viewer.html?library=1'
  header.append(back)
  const main = el('main', undefined, 'graphics-demo')
  main.append(el('h2', 'One scene. Two ways to render it.'))
  main.append(el('p', 'Drag the divider to compare rendering. Drag the scene to rotate; scroll or pinch to zoom. Both views share the same camera and objects.', 'demo-intro'))
  const objectHost = el('div')
  main.append(objectHost)
  const stage = el('div', undefined, 'demo-stage')
  const canvas = el('canvas')
  canvas.setAttribute('aria-label', 'Block scene comparing normal raster rendering on the left and analytic ray tracing on the right')
  const normalLabel = el('span', 'NORMAL · RASTER', 'demo-label demo-normal')
  const tracedLabel = el('span', 'RAY TRACED · ANALYTIC', 'demo-label demo-traced')
  const divider = el('div', undefined, 'demo-divider')
  divider.append(el('span', 'Drag', 'demo-grip'))
  stage.append(canvas, normalLabel, tracedLabel, divider)
  main.append(stage)
  const controls = el('div', undefined, 'demo-controls')
  const toggle = el('button', 'Ray tracing on')
  toggle.type = 'button'
  toggle.setAttribute('aria-pressed', 'true')
  const playButton = el('button', 'Play 10-second comparison')
  playButton.type = 'button'
  const recordButton = el('button', 'Download 10-second video')
  recordButton.type = 'button'
  const resetViewButton = el('button', 'Reset view')
  resetViewButton.type = 'button'
  controls.append(toggle, playButton, recordButton, resetViewButton)
  const sliderLabel = el('label', 'Comparison divider', 'demo-slider-label')
  const slider = el('input')
  slider.type = 'range'
  slider.min = '0'
  slider.max = '100'
  slider.step = '1'
  slider.value = '50'
  slider.id = 'graphics-comparison-split'
  sliderLabel.htmlFor = slider.id
  const value = el('output', '50% normal / 50% ray traced')
  const sliderRow = el('div', undefined, 'demo-slider-row')
  sliderRow.append(sliderLabel, slider, value)
  const status = el('p', 'Ready. Drag the divider handle to compare, or drag the scene to rotate.', 'demo-status')
  status.setAttribute('role', 'status')
  main.append(controls, sliderRow, status)
  const recorded = el('section'); recorded.hidden = true
  const recordedTitle = el('h3', 'Recorded animation')
  const recordedVideo = el('video'); recordedVideo.controls = true; recordedVideo.playsInline = true; recordedVideo.preload = 'metadata'
  const recordedDownload = el('a', 'Download recorded video')
  recorded.append(recordedTitle, recordedVideo, recordedDownload)
  main.append(recorded)
  const settingsPanel = el('section', undefined, 'demo-settings')
  settingsPanel.append(el('h3', 'Ray tracing settings'))
  settingsPanel.append(el('p', 'Edit settings, then Apply. Lighting and material controls affect both views; reflected-ray controls affect the traced view. Higher quality adds GPU work.', 'muted'))
  const settingsFields = el('fieldset', undefined, 'demo-settings-fields')
  const legend = el('legend', 'Quality controls')
  legend.className = 'demo-visually-hidden'
  settingsFields.append(legend)
  const materialControls = [
    { key: 'exposure', label: 'Surface exposure', min: 0.25, max: 2, step: 0.05, percent: false, help: 'Lower values darken surfaces; higher values brighten them. The reference sky stays unchanged.' },
    { key: 'ambientIntensity', label: 'Ambient brightness', min: 0, max: 1, step: 0.01, percent: true, help: 'Fill light in shaded areas. Lower it for darker shadows; zero removes ambient fill.' },
    { key: 'sunIntensity', label: 'Sunlight brightness', min: 0, max: 2, step: 0.05, percent: false, help: 'Direct light on sun-facing surfaces. Zero turns off sunlight without removing ambient light or reflections.' },
    { key: 'shadowStrength', label: 'Shadow strength', min: 0, max: 1, step: 0.05, percent: true, help: 'Zero removes directional occlusion shadows; 100% uses the full shadow. Ambient brightness still affects how dark shadows look.' },
    { key: 'roughness', label: 'Surface roughness', min: 0, max: 1, step: 0.05, percent: true, help: 'Zero is polished; higher values spread reflected detail for a rougher surface. The traced preview uses a bounded glossy approximation.' },
    { key: 'objectOpacity', label: 'Red block opacity', min: 0, max: 1, step: 0.05, percent: true, help: '100% is solid, zero hides the red block. Partial values show straight through it; this does not simulate glass refraction. Other blocks remain opaque.' },
  ] as const
  const materialInputs = materialControls.map(control => {
    const label = el('label', undefined, 'demo-setting')
    const input = el('input')
    input.type = 'range'; input.min = String(control.min); input.max = String(control.max); input.step = String(control.step)
    input.setAttribute('aria-label', control.label)
    const output = el('output')
    label.append(el('span', control.label), input, output, el('small', control.help))
    settingsFields.append(label)
    return { ...control, input, output }
  })
  const makeSelect = (name: string, options: Array<[string, string]>, description: string) => {
    const label = el('label', undefined, 'demo-setting')
    const select = el('select')
    select.setAttribute('aria-label', name)
    for (const [value, text] of options) { const option = el('option', text); option.value = value; select.append(option) }
    label.append(el('span', name), select, el('small', description))
    settingsFields.append(label)
    return select
  }
  const bounces = makeSelect('Reflection bounces', [['0', '0 · Direct light only'], ['1', '1 · One reflection'], ['2', '2 · Reflections of reflections'], ['3', '3 · More reflected detail']], 'More bounces show objects reflected through other surfaces. Zero removes reflections. More bounces can increase rendering cost.')
  const strengthLabel = el('label', undefined, 'demo-setting')
  const strength = el('input')
  strength.type = 'range'; strength.min = '0'; strength.max = '100'; strength.step = '5'
  strength.setAttribute('aria-label', 'Reflection strength')
  const strengthValue = el('output')
  strengthLabel.append(el('span', 'Reflection strength'), strength, strengthValue, el('small', 'Scales the authored reflectivity. Zero is matte; 100% uses the full demo reflectivity. This is an artistic control, not a measured material property.'))
  settingsFields.append(strengthLabel)
  const shadows = makeSelect('Traced shadows', [['off', 'Off · No shadow rays'], ['hard', 'Hard · One shadow ray'], ['soft', 'Soft · Four shadow rays']], 'Hard uses one directional visibility ray. Soft averages four nearby directions for softer edges and costs more. Off keeps direct light without occlusion shadows.')
  const resolution = makeSelect('Render resolution', [['0.5', '50% · 480 × 270'], ['0.75', '75% · 720 × 405'], ['1', '100% · 960 × 540']], 'Scales both comparison views equally. 50% uses one quarter as many pixels as 100%, with a softer image. Pixel count does not predict FPS.')
  const texture = makeSelect('Procedural floor texture', [['checker', 'Checker'], ['plain', 'Plain']], 'Changes the floor pattern on both sides. This small demo has procedural colors, not Minecraft texture packs; real resource-pack materials belong to the object-catalog phase.')
  const background = makeSelect('Background', [['solid', 'Solid sky'], ['transparent', 'Transparent']], 'Transparency applies to the background and PNG export. It does not turn opaque objects into glass or add transmission/refraction.')
  const framePacing = makeSelect('Frame pacing / VSync', [['browser', 'Browser sync · No extra cap'], ['30', '30 FPS target'], ['60', '60 FPS target']], 'Caps comparison playback. Static views render only when changed. The browser controls VSync and presentation; this cannot force VSync off or exceed the display refresh rate.')
  const settingsActions = el('div', undefined, 'demo-controls')
  const presetButtons = Object.keys(GRAPHICS_DEMO_PRESETS).map(name => {
    const button = el('button', `${name[0].toUpperCase()}${name.slice(1)} preset`)
    button.type = 'button'
    button.onclick = () => stageSettings(GRAPHICS_DEMO_PRESETS[name])
    settingsActions.append(button)
    return button
  })
  const applyButton = el('button', 'Apply settings')
  applyButton.type = 'button'
  const resetButton = el('button', 'Reset draft')
  resetButton.type = 'button'
  settingsActions.append(applyButton, resetButton)
  const appliedNote = el('p', undefined, 'demo-applied')
  const appliedMaterialNote = el('p', undefined, 'demo-applied')
  const pendingNote = el('p', 'No unapplied changes.', 'muted')
  pendingNote.setAttribute('role', 'status')
  settingsPanel.append(settingsFields, settingsActions, appliedNote, appliedMaterialNote, pendingNote)
  main.append(settingsPanel)
  const notes = el('div', undefined, 'demo-notes')
  notes.append(el('h3', 'What this demonstrates'))
  notes.append(el('p', 'Choose the authored scene, a real vanilla object, or an available built mod package. Both views share the selected geometry, textures, camera and sampled animation pose. Model versions and unsupported features are reported above.'))
  notes.append(el('p', 'Ray tracing uses bounded intersections, direct-light visibility and specular reflections. It does not yet include diffuse global illumination, HDR environment lighting, PBR resource-pack maps, refraction, progressive accumulation or denoising. It is an experimental object preview, not hardware RTX or the full-game renderer.'))
  notes.append(el('p', 'Local assets remain local. Desktop and mobile share the controls; this demo does not establish physical-device performance or complete mod animation support.'))
  main.append(notes)
  app.replaceChildren(header, main)

  let scene: GraphicsDemoScene
  let disposed = false
  let busy = false
  let playbackFrame = 0
  let cancelPlayback: (() => void) | undefined
  let recorder: MediaRecorder | undefined
  let recordingActive = false
  let objectControls: ReturnType<typeof mountObjectWorkbench> | undefined
  let objectActive = false
  let objectTracing = true
  let drawingTour = false
  let draftSettings = { ...DEFAULT_GRAPHICS_DEMO_SETTINGS }
  let appliedSettings = { ...DEFAULT_GRAPHICS_DEMO_SETTINGS }
  const automation: GraphicsDemoAutomation = {
    state: 'loading', split: 0.5, tracedEnabled: true,
    get draftSettings () { return { ...draftSettings } },
    get appliedSettings () { return { ...appliedSettings } },
    stageSettings, applySettings,
    resetView () { requireReady(); if (busy) throw new Error('Wait for the comparison to finish'); scene.resetView(); update() },
    viewState () { requireReady(); return scene.getViewState() },
    setSplit, setTracing, play, record,
    capture () { requireReady(); return canvas.toDataURL('image/png') },
    async selectObject (kind, name) { requireReady(); return objectControls!.select(kind, name) },
    async selectSource (id) { requireReady(); return objectControls!.selectSource(id) },
    seekAnimation (seconds) { requireReady(); objectControls!.seek(seconds) },
    get objectState () { return objectControls?.state },
  }
  window.__graphicsDemo = automation
  const requireReady = () => {
    if (disposed || automation.state !== 'ready') throw new Error('Graphics renderer is unavailable')
  }
  const update = () => {
    scene.render(automation.split, automation.tracedEnabled)
    canvas.setAttribute('aria-label', `${objectActive ? objectControls?.description ?? 'Minecraft object' : 'Shared-camera block scene'}: ${automation.tracedEnabled ? `raster on the left, ${objectActive ? 'mesh' : 'analytic'} ray tracing on the right` : 'normal raster rendering'}. Drag to rotate; scroll or pinch to zoom.`)
    tracedLabel.textContent = objectActive ? 'RAY TRACED · MESH' : 'RAY TRACED · ANALYTIC'
    slider.value = String(Math.round(automation.split * 100))
    slider.setAttribute('aria-valuetext', `${slider.value}% normal, ${100 - Number(slider.value)}% ray traced`)
    value.textContent = automation.tracedEnabled ? `${slider.value}% normal / ${100 - Number(slider.value)}% ray traced` : 'Normal rendering only'
    divider.style.left = `${automation.split * 100}%`
    divider.hidden = !automation.tracedEnabled
    normalLabel.hidden = automation.tracedEnabled && automation.split < 0.12
    tracedLabel.hidden = !automation.tracedEnabled || automation.split > 0.88
    toggle.textContent = automation.tracedEnabled ? 'Ray tracing on' : 'Ray tracing off'
    recordButton.textContent = objectActive ? 'Record 10-second animation' : 'Download 10-second video'
    toggle.setAttribute('aria-pressed', String(automation.tracedEnabled))
    slider.disabled = !automation.tracedEnabled || busy
  }
  function setSplit (fraction: number) {
    requireReady()
    if (!Number.isFinite(fraction)) throw new TypeError('Divider fraction must be finite')
    automation.split = Math.max(0, Math.min(1, fraction))
    update()
  }
  function setTracing (enabled: boolean) {
    requireReady()
    if (typeof enabled !== 'boolean') throw new TypeError('Tracing enabled must be a boolean')
    if (enabled && !objectTracing) throw new Error('Ray tracing is unavailable for the selected object; choose another model')
    automation.tracedEnabled = enabled
    update()
  }
  const setBusy = (next: boolean) => {
    busy = next
    for (const button of [toggle, playButton, recordButton, resetViewButton]) button.disabled = next
    toggle.disabled = next || !objectTracing
    objectControls?.setBusy(next)
    scene.setInteractionEnabled(!next)
    settingsFields.disabled = next
    for (const button of [...presetButtons, applyButton, resetButton]) button.disabled = next
    slider.disabled = next || !automation.tracedEnabled
    if (automation.state === 'ready') syncSettingsForm()
  }
  const syncSettingsForm = () => {
    const draft = draftSettings
    bounces.value = String(draft.reflectionBounces)
    strength.value = String(Math.round(draft.reflectionStrength * 100))
    strengthValue.textContent = `${strength.value}%`
    shadows.value = draft.shadows
    resolution.value = String(draft.renderScale)
    texture.value = draft.texturePattern
    background.value = draft.transparentBackground ? 'transparent' : 'solid'
    framePacing.value = draft.frameLimit === false ? 'browser' : String(draft.frameLimit)
    for (const control of materialInputs) {
      const number = draft[control.key]
      control.input.value = String(number)
      control.output.textContent = control.percent ? `${Math.round(number * 100)}%` : `${number.toFixed(2)}×`
    }
    const applied = appliedSettings
    const presetName = (settings: GraphicsDemoSettings) => Object.entries(GRAPHICS_DEMO_PRESETS).find(([, values]) => Object.keys(values).every(key => values[key] === settings[key]))?.[0] ?? 'custom'
    const preset = presetName(applied)
    appliedNote.textContent = `Applied: ${preset} · ${applied.reflectionBounces} bounces · ${Math.round(applied.reflectionStrength * 100)}% reflections · ${applied.shadows} shadows · ${Math.round(960 * applied.renderScale)} × ${Math.round(540 * applied.renderScale)} · ${applied.texturePattern} floor · ${applied.transparentBackground ? 'transparent background' : 'solid sky'} · ${applied.frameLimit === false ? 'browser sync' : `${applied.frameLimit} FPS target`}`
    appliedMaterialNote.textContent = `Lighting: ${applied.exposure.toFixed(2)}× exposure · ${Math.round(applied.ambientIntensity * 100)}% ambient · ${applied.sunIntensity.toFixed(2)}× sunlight · ${Math.round(applied.shadowStrength * 100)}% shadows. Materials: ${Math.round(applied.roughness * 100)}% roughness · ${Math.round(applied.objectOpacity * 100)}% red-block opacity.`
    const changed = Object.keys(draft).some(key => draft[key] !== applied[key])
    pendingNote.textContent = changed ? `Draft: ${presetName(draft)} · Select Apply settings to update the scene.` : `Draft: ${presetName(draft)} · No unapplied changes.`
    applyButton.disabled = busy || !changed
  }
  function stageSettings (value: unknown) {
    requireReady()
    if (busy) throw new Error('Wait for the comparison to finish')
    draftSettings = validateGraphicsDemoSettings(value)
    syncSettingsForm()
  }
  function applySettings () {
    requireReady()
    if (busy) throw new Error('Wait for the comparison to finish')
    const next = validateGraphicsDemoSettings(draftSettings)
    const previous = { ...appliedSettings }
    try {
      scene.applySettings(next)
      update()
    } catch (error) {
      scene.applySettings(previous)
      update()
      throw error
    }
    appliedSettings = { ...next }
    draftSettings = { ...next }
    syncSettingsForm()
    status.textContent = automation.tracedEnabled ? 'Settings applied. Drag the divider to compare.' : 'Settings applied. Turn ray tracing on to see the traced settings.'
  }
  async function play () { return runTour(false) }
  async function runTour (ownedByRecording: boolean) {
    requireReady()
    if (objectControls && objectControls.state.loadState !== 'ready') throw new Error('Choose a ready object before playing or recording')
    if ((busy && !ownedByRecording) || disposed) throw new Error('A comparison is already running or has been closed')
    setBusy(true)
    setTracing(objectTracing)
    const started = performance.now()
    let lastRendered = started - (appliedSettings.frameLimit ? 1000 / appliedSettings.frameLimit : 0)
    return new Promise<void>((resolve, reject) => {
      cancelPlayback = () => {
        cancelAnimationFrame(playbackFrame)
        if (!recordingActive && !disposed) setBusy(false)
        reject(new Error('Comparison closed'))
      }
      const step = () => {
        if (disposed) {
          return
        }
        const seconds = Math.min(10, (performance.now() - started) / 1000)
        const now = performance.now()
        const frameTime = advanceFrameClock(now, lastRendered, appliedSettings.frameLimit)
        if (frameTime === null && seconds < 10) {
          playbackFrame = requestAnimationFrame(step)
          return
        }
        lastRendered = frameTime ?? now
        try {
          drawingTour = true
          objectControls?.sampleTour(seconds)
          drawingTour = false
          setSplit(demoSplitAt(seconds))
        } catch (error) {
          drawingTour = false; cancelPlayback = undefined; if (!recordingActive && !disposed) setBusy(false); reject(error); return
        }
        status.textContent = `Playing comparison · ${seconds.toFixed(1)} / 10.0 seconds`
        if (seconds < 10) { playbackFrame = requestAnimationFrame(step) } else {
          cancelPlayback = undefined
          if (!recordingActive) setBusy(false)
          status.textContent = 'Comparison complete. Drag the divider to explore.'
          resolve()
        }
      }
      step()
    })
  }
  async function record (): Promise<DemoRecording> {
    requireReady()
    if (objectControls && objectControls.state.loadState !== 'ready') throw new Error('Choose a ready object before recording')
    if (busy || disposed) throw new Error('Wait for the current comparison to finish')
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) throw new Error('Video recording is unavailable in this browser. Use Play to view the comparison.')
    const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find(type => MediaRecorder.isTypeSupported(type))
    if (!mimeType) throw new Error('No supported browser video encoder. Use Play to view the comparison.')
    const output = document.createElement('canvas')
    output.width = canvas.width
    output.height = canvas.height + 64
    const ctx = output.getContext('2d')!
    const subject = objectControls?.description ?? 'Experimental block scene'
    const clipId = objectControls?.state.clipId || 'static'
    const sourceId = objectControls?.state.selected?.packageDir ?? 'vanilla'
    const paint = () => {
      ctx.fillStyle = '#16181d'
      ctx.fillRect(0, 0, output.width, output.height)
      ctx.drawImage(canvas, 0, 32)
      ctx.font = 'bold 16px system-ui'
      ctx.fillStyle = '#e6e6e6'
      if (!automation.tracedEnabled || automation.split > 0.15) ctx.fillText('NORMAL / RASTER', 16, 23)
      if (automation.tracedEnabled && automation.split < 0.85) {
        ctx.textAlign = 'right'
        ctx.fillText(objectActive ? 'RAY TRACED / MESH' : 'RAY TRACED / ANALYTIC', output.width - 16, 23)
        ctx.textAlign = 'left'
      }
      if (automation.tracedEnabled && automation.split > 0 && automation.split < 1) {
        ctx.strokeStyle = '#e6e6e6'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(automation.split * output.width, 32)
        ctx.lineTo(automation.split * output.width, output.height - 32)
        ctx.stroke()
      }
      ctx.font = '13px system-ui'
      ctx.fillText(`${subject} · animation: ${clipId} · source: ${sourceId} · preview`, 16, output.height - 11)
    }
    paint()
    const stream = output.captureStream(30)
    recordingActive = true
    setBusy(true)
    let recordingFrame = 0
    let activeRecorder: MediaRecorder | undefined
    try {
      const chunks: Blob[] = []
      const instance = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 })
      activeRecorder = instance
      recorder = instance
      const finished = new Promise<Blob>((resolve, reject) => {
        instance.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
        instance.onstop = () => resolve(new Blob(chunks, { type: mimeType }))
        instance.onerror = () => { cancelPlayback?.(); reject(new Error('Browser video encoder failed')) }
      })
      // Encoder errors can arrive before playback completes; observe rejection immediately.
      void finished.catch(() => {})
      const captureFrame = () => { paint(); recordingFrame = requestAnimationFrame(captureFrame) }
      const started = performance.now()
      activeRecorder.start()
      captureFrame()
      let playbackError: unknown
      try { await runTour(true); paint() } catch (error) { playbackError = error }
      const elapsedMs = performance.now() - started
      if (activeRecorder.state !== 'inactive') activeRecorder.stop()
      const blob = await finished
      if (playbackError) throw playbackError
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('Cannot read recorded video'))
        reader.readAsDataURL(blob)
      })
      if (disposed) throw new Error('Comparison closed before recording was ready')
      status.textContent = 'Video ready. The comparison remains interactive.'
      recordedVideo.src = dataUrl
      recordedDownload.href = dataUrl
      recordedDownload.download = `minecraft-comparison.${mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`
      recorded.hidden = false
      return { dataUrl, mimeType, elapsedMs }
    } finally {
      cancelAnimationFrame(recordingFrame)
      if (activeRecorder && activeRecorder.state !== 'inactive') activeRecorder.stop()
      for (const track of stream.getTracks()) track.stop()
      if (recorder === activeRecorder) recorder = undefined
      recordingActive = false
      if (!disposed) setBusy(false)
    }
  }
  const showError = (error: unknown) => { status.textContent = error instanceof Error ? error.message : String(error) }
  try {
    scene = new GraphicsDemoScene(canvas)
    scene.applySettings(automation.appliedSettings)
    update()
    automation.state = 'ready'
    syncSettingsForm()
    objectControls = mountObjectWorkbench(objectHost, {
      select: object => scene.setPreviewObject(object),
      renderPose () { scene.updatePreviewPose(); if (!drawingTour) update() },
      frameLimit: () => appliedSettings.frameLimit,
      changed (active, tracing) {
        objectActive = active; objectTracing = tracing
        automation.tracedEnabled = tracing
        toggle.disabled = busy || !tracing
        const ready = objectControls?.state.loadState === 'ready'
        playButton.disabled = busy || !ready
        recordButton.disabled = busy || !ready
        // Red-block opacity belongs to the authored fixture, never the selected Minecraft model.
        materialInputs.find(control => control.key === 'objectOpacity')!.input.disabled = active
        update()
      },
    })
    if (new URLSearchParams(location.search).get('playable') === '1') {
      void objectControls.selectSource('playable').catch(showError)
    }
  } catch (error) {
    automation.state = 'error'
    automation.error = error instanceof Error ? error.message : String(error)
    showError(error)
    for (const button of [toggle, playButton, recordButton, resetViewButton]) button.disabled = true
    slider.disabled = true
    settingsFields.disabled = true
    for (const button of [...presetButtons, applyButton, resetButton]) button.disabled = true
  }
  toggle.onclick = () => setTracing(!automation.tracedEnabled)
  slider.oninput = () => setSplit(Number(slider.value) / 100)
  const editSettings = () => {
    const materials = Object.fromEntries(materialInputs.map(control => [control.key, Number(control.input.value)]))
    stageSettings({ ...materials, reflectionBounces: Number(bounces.value), reflectionStrength: Number(strength.value) / 100, shadows: shadows.value, renderScale: Number(resolution.value), texturePattern: texture.value, transparentBackground: background.value === 'transparent', frameLimit: framePacing.value === 'browser' ? false : Number(framePacing.value) })
  }
  for (const input of [bounces, strength, shadows, resolution, texture, background, framePacing]) input.oninput = editSettings
  for (const control of materialInputs) control.input.oninput = editSettings
  applyButton.onclick = () => { try { applySettings() } catch (error) { showError(error) } }
  resetButton.onclick = () => stageSettings(DEFAULT_GRAPHICS_DEMO_SETTINGS)
  const drag = (event: PointerEvent) => {
    if (busy || disposed || automation.state !== 'ready' || !automation.tracedEnabled) return
    const box = stage.getBoundingClientRect()
    setSplit((event.clientX - box.left) / box.width)
  }
  stage.onpointerdown = event => {
    if (!(event.target instanceof Node) || !divider.contains(event.target)) return
    stage.setPointerCapture(event.pointerId)
    drag(event)
  }
  stage.onpointermove = event => { if (stage.hasPointerCapture(event.pointerId)) drag(event) }
  stage.onpointerup = event => { if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId) }
  playButton.onclick = () => { void play().catch(showError) }
  resetViewButton.onclick = () => automation.resetView()
  recordButton.onclick = () => {
    void record().then(result => {
      if (objectActive) return
      const link = document.createElement('a')
      link.href = result.dataUrl
      link.download = `normal-vs-ray-traced.${result.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`
      link.click()
    }).catch(showError)
  }
  return () => {
    disposed = true
    cancelPlayback?.()
    objectControls?.dispose()
    recordedVideo.pause(); recordedVideo.removeAttribute('src'); recordedVideo.load()
    if (recorder?.state === 'recording') recorder.stop()
    scene?.dispose()
    automation.state = 'disposed'
  }
}
