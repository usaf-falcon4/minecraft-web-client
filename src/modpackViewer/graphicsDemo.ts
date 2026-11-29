import { GraphicsDemoScene } from './graphicsDemoScene'

/** Raster fraction: 1 = normal, 0 = traced. The tour finishes with both visible. */
export const demoSplitAt = (seconds: number) => {
  const smooth = (t: number) => t * t * (3 - 2 * t)
  if (seconds <= 1) return 1
  if (seconds <= 5) return 1 - smooth((seconds - 1) / 4)
  if (seconds <= 6) return 0
  if (seconds <= 9) return smooth((seconds - 6) / 3)
  return 1 - 0.5 * smooth(Math.min(1, seconds - 9))
}

interface DemoRecording { dataUrl: string, mimeType: string, elapsedMs: number }
interface GraphicsDemoAutomation {
  state: 'loading' | 'ready' | 'error' | 'disposed'
  error?: string
  split: number
  tracedEnabled: boolean
  setSplit: (value: number) => void
  setTracing: (enabled: boolean) => void
  play: () => Promise<void>
  record: () => Promise<DemoRecording>
  capture: () => string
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
  back.href = 'asset-viewer.html'
  header.append(back)
  const main = el('main', undefined, 'graphics-demo')
  main.append(el('h2', 'One scene. Two ways to render it.'))
  main.append(el('p', 'Drag the divider to compare normal raster rendering with analytic ray tracing. The camera, objects, and material colors stay fixed.', 'demo-intro'))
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
  controls.append(toggle, playButton, recordButton)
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
  const status = el('p', 'Ready. Drag across the image or use the keyboard-accessible slider.', 'demo-status')
  status.setAttribute('role', 'status')
  main.append(controls, sliderRow, status)
  const notes = el('div', undefined, 'demo-notes')
  notes.append(el('h3', 'What this demonstrates'))
  notes.append(el('p', 'The traced side computes ray intersections, light visibility, and reflected rays for a small authored block scene. Both sides use the same camera and boxes.'))
  notes.append(el('p', 'This is an experimental object-viewer scene, not a full-game renderer, arbitrary-model tracer, hardware RTX implementation, or general path tracer. Scene materials are demonstration choices; the normal side is not a capture of current gameplay.'))
  notes.append(el('p', 'No mod assets, downloads, or new dependencies. Desktop and mobile share the controls; this demo does not establish device performance.'))
  main.append(notes)
  app.replaceChildren(header, main)

  let scene: GraphicsDemoScene
  let disposed = false
  let busy = false
  let playbackFrame = 0
  let cancelPlayback: (() => void) | undefined
  let recorder: MediaRecorder | undefined
  const automation: GraphicsDemoAutomation = {
    state: 'loading', split: 0.5, tracedEnabled: true,
    setSplit, setTracing, play, record,
    capture: () => canvas.toDataURL('image/png'),
  }
  window.__graphicsDemo = automation
  const update = () => {
    scene.render(automation.split, automation.tracedEnabled)
    slider.value = String(Math.round(automation.split * 100))
    slider.setAttribute('aria-valuetext', `${slider.value}% normal, ${100 - Number(slider.value)}% ray traced`)
    value.textContent = automation.tracedEnabled ? `${slider.value}% normal / ${100 - Number(slider.value)}% ray traced` : 'Normal rendering only'
    divider.style.left = `${automation.split * 100}%`
    divider.hidden = !automation.tracedEnabled
    normalLabel.hidden = automation.tracedEnabled && automation.split < 0.12
    tracedLabel.hidden = !automation.tracedEnabled || automation.split > 0.88
    toggle.textContent = automation.tracedEnabled ? 'Ray tracing on' : 'Ray tracing off'
    toggle.setAttribute('aria-pressed', String(automation.tracedEnabled))
    slider.disabled = !automation.tracedEnabled || busy
  }
  function setSplit (fraction: number) {
    if (!Number.isFinite(fraction)) throw new TypeError('Divider fraction must be finite')
    automation.split = Math.max(0, Math.min(1, fraction))
    update()
  }
  function setTracing (enabled: boolean) {
    automation.tracedEnabled = enabled
    update()
  }
  const setBusy = (next: boolean) => {
    busy = next
    for (const button of [toggle, playButton, recordButton]) button.disabled = next
    slider.disabled = next || !automation.tracedEnabled
  }
  async function play () {
    if (busy || disposed) throw new Error('A comparison is already running or has been closed')
    setBusy(true)
    setTracing(true)
    const started = performance.now()
    return new Promise<void>((resolve, reject) => {
      cancelPlayback = () => {
        cancelAnimationFrame(playbackFrame)
        setBusy(false)
        reject(new Error('Comparison closed'))
      }
      const step = () => {
        if (disposed) {
          return
        }
        const seconds = Math.min(10, (performance.now() - started) / 1000)
        setSplit(demoSplitAt(seconds))
        status.textContent = `Playing comparison · ${seconds.toFixed(1)} / 10.0 seconds`
        if (seconds < 10) playbackFrame = requestAnimationFrame(step)
        else {
          cancelPlayback = undefined
          setBusy(false)
          status.textContent = 'Comparison complete. Drag the divider to explore.'
          resolve()
        }
      }
      step()
    })
  }
  async function record (): Promise<DemoRecording> {
    if (busy || disposed) throw new Error('Wait for the current comparison to finish')
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) throw new Error('Video recording is unavailable in this browser. Use Play to view the comparison.')
    const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find(type => MediaRecorder.isTypeSupported(type))
    if (!mimeType) throw new Error('No supported browser video encoder. Use Play to view the comparison.')
    const output = document.createElement('canvas')
    output.width = canvas.width
    output.height = canvas.height + 64
    const ctx = output.getContext('2d')!
    const paint = () => {
      ctx.fillStyle = '#16181d'
      ctx.fillRect(0, 0, output.width, output.height)
      ctx.drawImage(canvas, 0, 32)
      ctx.font = 'bold 16px system-ui'
      ctx.fillStyle = '#e6e6e6'
      if (!automation.tracedEnabled || automation.split > 0.15) ctx.fillText('NORMAL / RASTER', 16, 23)
      if (automation.tracedEnabled && automation.split < 0.85) {
        ctx.textAlign = 'right'
        ctx.fillText('RAY TRACED / ANALYTIC', output.width - 16, 23)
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
      ctx.fillText('Experimental block scene · shader ray tracing · not hardware RTX or the full game', 16, output.height - 11)
    }
    paint()
    const stream = output.captureStream(30)
    const chunks: Blob[] = []
    const activeRecorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 })
    recorder = activeRecorder
    const finished = new Promise<Blob>((resolve, reject) => {
      activeRecorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      activeRecorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }))
      activeRecorder.onerror = () => reject(new Error('Browser video encoder failed'))
    })
    let recordingFrame = 0
    const captureFrame = () => {
      paint()
      recordingFrame = requestAnimationFrame(captureFrame)
    }
    const started = performance.now()
    activeRecorder.start()
    captureFrame()
    try {
      await play()
      paint()
    } finally {
      cancelAnimationFrame(recordingFrame)
      if (activeRecorder.state !== 'inactive') activeRecorder.stop()
      for (const track of stream.getTracks()) track.stop()
      recorder = undefined
    }
    const elapsedMs = performance.now() - started
    const blob = await finished
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('Cannot read recorded video'))
      reader.readAsDataURL(blob)
    })
    status.textContent = 'Video ready. The comparison remains interactive.'
    return { dataUrl, mimeType, elapsedMs }
  }
  const showError = (error: unknown) => { status.textContent = error instanceof Error ? error.message : String(error) }
  try {
    scene = new GraphicsDemoScene(canvas)
    update()
    automation.state = 'ready'
  } catch (error) {
    automation.state = 'error'
    automation.error = error instanceof Error ? error.message : String(error)
    showError(error)
    for (const button of [toggle, playButton, recordButton]) button.disabled = true
    slider.disabled = true
  }
  toggle.onclick = () => setTracing(!automation.tracedEnabled)
  slider.oninput = () => setSplit(Number(slider.value) / 100)
  const drag = (event: PointerEvent) => {
    if (busy || !automation.tracedEnabled) return
    const box = stage.getBoundingClientRect()
    setSplit((event.clientX - box.left) / box.width)
  }
  stage.onpointerdown = event => { stage.setPointerCapture(event.pointerId); drag(event) }
  stage.onpointermove = event => { if (stage.hasPointerCapture(event.pointerId)) drag(event) }
  stage.onpointerup = event => { if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId) }
  playButton.onclick = () => { void play().catch(showError) }
  recordButton.onclick = () => {
    void record().then(result => {
      const link = document.createElement('a')
      link.href = result.dataUrl
      link.download = `normal-vs-ray-traced.${result.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`
      link.click()
    }).catch(showError)
  }
  return () => {
    disposed = true
    cancelPlayback?.()
    if (recorder?.state === 'recording') recorder.stop()
    scene?.dispose()
    automation.state = 'disposed'
  }
}
