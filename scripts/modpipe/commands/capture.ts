import childProcess from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { frameAtTick, frameRect, planAnimation, type McmetaAnimation } from '../animation'
import { jobFiles } from '../jobs'
import { paths, safeJoin } from '../paths'
import { readPngHeader } from '../png'
import { parseLooseJson } from '../util'
import { viewerUrl } from './view'

/** Roles the viewer renders in 3D and can therefore capture. */
export const CAPTURABLE_ROLES = new Set(['blockstate', 'model', 'model-obj', 'model-mqo', 'texture'])

const BROWSER_CANDIDATES: Record<string, string[]> = {
  win32: [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ],
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Chromium.app/Contents/MacOS/Chromium'],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'],
}

export const findBrowser = () => {
  const fromEnv = process.env.MODPIPE_BROWSER
  if (fromEnv) {
    if (!fs.existsSync(fromEnv)) throw new Error(`MODPIPE_BROWSER does not exist: ${fromEnv}`)
    return fromEnv
  }
  const found = (BROWSER_CANDIDATES[process.platform] ?? []).find(p => fs.existsSync(p))
  if (!found) throw new Error('no Chrome/Edge/Chromium found; set MODPIPE_BROWSER to a Chromium-based browser executable')
  return found
}

const sleep = async (ms: number) => new Promise(resolve => { setTimeout(resolve, ms) })

/** Minimal Chrome DevTools Protocol client over Node's built-in WebSocket (Node >= 22); flattened sessions only. */
class CdpClient {
  private nextId = 1
  private readonly pending = new Map<number, { resolve: (value: any) => void, reject: (err: Error) => void }>()

  private constructor (private readonly socket: WebSocket) {
    socket.addEventListener('message', event => {
      const message = JSON.parse(String(event.data)) as { id?: number, result?: unknown, error?: { message: string } }
      if (message.id === undefined) return
      const waiter = this.pending.get(message.id)
      if (!waiter) return
      this.pending.delete(message.id)
      if (message.error) waiter.reject(new Error(message.error.message))
      else waiter.resolve(message.result)
    })
    socket.addEventListener('close', () => {
      for (const waiter of this.pending.values()) waiter.reject(new Error('DevTools connection closed'))
      this.pending.clear()
    })
  }

  static async connect (url: string) {
    if (typeof WebSocket === 'undefined') throw new TypeError('modpipe capture needs Node >= 22 (global WebSocket)')
    const socket = new WebSocket(url)
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener('open', () => resolve())
      socket.addEventListener('error', () => reject(new Error(`cannot connect to DevTools at ${url}`)))
    })
    return new CdpClient(socket)
  }

  async send<T = any>(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<T> {
    const id = this.nextId++
    const promise = new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
    })
    this.socket.send(JSON.stringify({ id, method, params, ...sessionId ? { sessionId } : {} }))
    return promise
  }

  close () {
    this.socket.close()
  }
}

const launchBrowser = async (executable: string) => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'modpipe-capture-'))
  // SwiftShader software GL makes captures independent of the machine's GPU and driver.
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--force-device-scale-factor=1',
    '--window-size=1280,1024',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    'about:blank',
  ]
  const child = childProcess.spawn(executable, args, { stdio: 'ignore' })
  const portFile = path.join(userDataDir, 'DevToolsActivePort')
  for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100)
  if (!fs.existsSync(portFile)) {
    child.kill()
    throw new Error(`${path.basename(executable)} did not open a DevTools port`)
  }
  const [port, wsPath] = fs.readFileSync(portFile, 'utf8').trim().split(/\r?\n/)
  const cdp = await CdpClient.connect(`ws://127.0.0.1:${port}${wsPath}`)
  const close = async () => {
    await cdp.send('Browser.close').catch(() => undefined)
    cdp.close()
    child.kill()
    await sleep(200)
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
  return { cdp, close }
}

const evaluate = async <T>(cdp: CdpClient, sessionId: string, expression: string): Promise<T> => {
  type EvaluateResult = { result: { value: T }, exceptionDetails?: { exception?: { description?: string }, text: string } }
  const result = await cdp.send<EvaluateResult>('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
  return result.result.value
}

const waitForViewer = async (cdp: CdpClient, sessionId: string, timeoutMs = 60_000) => {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const probe = 'window.__modpackViewer ? { state: window.__modpackViewer.state, error: window.__modpackViewer.error } : null'
    const state = await evaluate<{ state: string, error?: string } | null>(cdp, sessionId, probe).catch(() => null)
    if (state?.state === 'ready') return
    if (state?.state === 'error') throw new Error(`viewer error: ${state.error}`)
    await sleep(250)
  }
  throw new Error('viewer did not become ready in time')
}

/** Fail closed when a capture is fully transparent or the open model reports zero faces. */
export const inspectEmptyRender = async (capturePng: Buffer, meshStats?: { faces: number, parts: number } | null): Promise<{ empty: boolean, reason?: string }> => {
  if (meshStats && meshStats.parts > 0 && meshStats.faces === 0) {
    return { empty: true, reason: 'viewer reported zero faces/meshes' }
  }
  const sharp = (await import('sharp')).default
  const { data, info } = await sharp(capturePng).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let opaque = 0
  for (let i = 3; i < data.length; i += 4) {
    if (data[i]! > 0) opaque++
  }
  if (opaque === 0) return { empty: true, reason: `capture is fully transparent (${info.width}x${info.height})` }
  return { empty: false }
}

/** Frozen tolerances for sprite texel parity; changing them is a tolerance-change finding. */
export const TEXEL_PARITY = {
  /** Screen pixels from the canvas edge to the sprite in the `front` pose (512px canvas, 384px sprite). */
  offset: 64,
  spritePixels: 384,
  maxChannelDelta: 1,
  /** Texels below this alpha are cut by the viewer's alphaTest (0.1) and must be transparent in the capture. */
  alphaCutoff: 26,
}

export interface TexelParity { mismatched: number, total: number, maxChannelDelta: number, passed: boolean }

export interface FrameBox { x: number, y: number, width: number, height: number }

/**
 * Compares a 1-texel-per-pixel animation frame capture with its source frame. Same frozen tolerances as sprite parity:
 * translucent texels (alpha below the cutoff) only need to agree on being nearly transparent, because canvas premultiplication loses colour there.
 */
export const verifyFrameCapture = async (sourcePng: Buffer, capturePng: Buffer, frame: FrameBox): Promise<TexelParity> => {
  const sharp = (await import('sharp')).default
  const src = await sharp(sourcePng).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const cap = await sharp(capturePng).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  if (cap.info.width !== frame.width || cap.info.height !== frame.height) return { mismatched: frame.width * frame.height, total: frame.width * frame.height, maxChannelDelta: 255, passed: false }
  let mismatched = 0
  let maxChannelDelta = 0
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const s = ((frame.y + y) * src.info.width + frame.x + x) * 4
      const c = (y * frame.width + x) * 4
      const alphaDelta = Math.abs(src.data[s + 3]! - cap.data[c + 3]!)
      if (alphaDelta > TEXEL_PARITY.maxChannelDelta) {
        mismatched++
        continue
      }
      if (src.data[s + 3]! < TEXEL_PARITY.alphaCutoff) continue
      const delta = Math.max(...[0, 1, 2].map(i => Math.abs(src.data[s + i]! - cap.data[c + i]!)))
      maxChannelDelta = Math.max(maxChannelDelta, delta)
      if (delta > TEXEL_PARITY.maxChannelDelta) mismatched++
    }
  }
  return { mismatched, total: frame.width * frame.height, maxChannelDelta, passed: mismatched === 0 }
}

/** Samples the centre of every texel of frame 0 in a `front` pose capture and compares it with the source PNG. */
export const verifySpriteCapture = async (sourcePng: Buffer, capturePng: Buffer, frame?: FrameBox): Promise<TexelParity> => {
  const sharp = (await import('sharp')).default
  const src = await sharp(sourcePng).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const cap = await sharp(capturePng).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const box = frame ?? { x: 0, y: 0, width: src.info.width, height: src.info.height }
  const { width, height } = box
  const texelW = TEXEL_PARITY.spritePixels / width
  const texelH = TEXEL_PARITY.spritePixels / height
  let mismatched = 0
  let maxChannelDelta = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const s = ((box.y + y) * src.info.width + box.x + x) * 4
      const cx = Math.floor(TEXEL_PARITY.offset + texelW * (x + 0.5))
      const cy = Math.floor(TEXEL_PARITY.offset + texelH * (y + 0.5))
      const c = (cy * cap.info.width + cx) * 4
      const srcOpaque = src.data[s + 3]! >= TEXEL_PARITY.alphaCutoff
      const capOpaque = cap.data[c + 3]! > 0
      if (srcOpaque !== capOpaque) {
        mismatched++
        continue
      }
      if (!srcOpaque) continue
      const delta = Math.max(...[0, 1, 2].map(i => Math.abs(src.data[s + i]! - cap.data[c + i]!)))
      maxChannelDelta = Math.max(maxChannelDelta, delta)
      if (delta > TEXEL_PARITY.maxChannelDelta) mismatched++
    }
  }
  return { mismatched, total: width * height, maxChannelDelta, passed: mismatched === 0 }
}

export interface CaptureOptions {
  packageRef: string
  objects?: string[]
  all?: boolean
  /** Also capture every animated texture (`texture-mcmeta` with an animation) as a frame sequence. */
  animations?: boolean
  /** `default` captures the first view only; `all` captures every blockstate variant. */
  views?: 'default' | 'all'
  repeat?: number
  /** Texel-compare `front` pose sprite captures and every animation frame with their source PNG. */
  verify?: boolean
  port?: number
  log?: (line: string) => void
}

export interface AnimationFrameResult {
  tick: number
  file: string
  sha256: string
  /** Every repeat produced the same PNG hash. */
  deterministic: boolean
  texelParity?: TexelParity
}

export interface CaptureResult {
  objectId: string
  view: string
  file: string
  sha256: string
  /** Every repeat produced the same PNG hash. */
  deterministic: boolean
  pose?: string
  texelParity?: TexelParity
  /** Animated textures only: one capture per sequence entry plus the loop seam. */
  animation?: { frames: AnimationFrameResult[], totalTicks: number, /** The capture at the end of the loop is identical to the first frame. */ loopSeam: boolean }
  /** True when the capture PNG has no opaque pixels or the viewer reported zero faces/meshes. */
  emptyRender?: boolean
  emptyReason?: string
}

interface IndexAsset { id: string, role: string, path: string, animation?: unknown }
interface IndexPackage { dir: string, manifest: { id: string, layout: 'legacy-1.7' | 'modern-1.13+', source: { jobId: string }, assets: IndexAsset[] } }

const readPackageFile = (pkg: IndexPackage, assetPath: string) => fs.readFileSync(safeJoin(safeJoin(paths.packagesDir, pkg.dir), assetPath))

/** Playback plan for a texture with an animation sidecar, computed here from the package files and independently of the viewer. */
const planFor = (pkg: IndexPackage, texturePath: string) => {
  const sidecar = pkg.manifest.assets.find(a => a.role === 'texture-mcmeta' && a.path.toLowerCase() === `${texturePath}.mcmeta`.toLowerCase())
  if (!sidecar) return undefined
  const header = readPngHeader(readPackageFile(pkg, texturePath))
  const animation = (parseLooseJson(readPackageFile(pkg, sidecar.path).toString('utf8')) as { animation?: McmetaAnimation } | undefined)?.animation
  if (!header || !animation) return undefined
  const planned = planAnimation(header.width, header.height, animation, pkg.manifest.layout)
  return planned.ok ? planned.plan : undefined
}

const isAnimated = (asset: IndexAsset) => asset.role === 'texture-mcmeta' && asset.animation !== undefined

/** Drives the dev-server asset viewer headlessly and saves captures through its own capture endpoint. */
export const captureObjects = async (opts: CaptureOptions): Promise<CaptureResult[]> => {
  const port = opts.port ?? 3000
  const log = opts.log ?? (() => {})
  const index = await fetch(`http://localhost:${port}/__modpack/index.json`).then(async r => (r.ok ? r.json() as Promise<{ packages: IndexPackage[] }> : undefined)).catch(() => undefined)
  if (!index) throw new Error(`no asset viewer at http://localhost:${port}; start the dev server with \`pnpm start\``)
  const pkg = index.packages.find(p => p.dir === opts.packageRef || p.manifest.id === opts.packageRef)
  if (!pkg) throw new Error(`package ${opts.packageRef} not served; built packages: ${index.packages.map(p => p.dir).join(', ') || 'none'}`)

  const objectIds = [...new Set([
    ...opts.all ? pkg.manifest.assets.filter(a => CAPTURABLE_ROLES.has(a.role)).map(a => a.id) : [],
    ...opts.animations ? pkg.manifest.assets.filter(a => isAnimated(a)).map(a => a.id) : [],
    ...opts.objects ?? [],
  ])].sort()
  if (objectIds.length === 0) throw new Error('nothing to capture: pass --object <id>, --all or --animations')
  for (const id of objectIds) {
    const asset = pkg.manifest.assets.find(a => a.id === id)
    if (!asset) throw new Error(`object ${id} is not in ${pkg.dir}`)
    if (!CAPTURABLE_ROLES.has(asset.role) && !isAnimated(asset)) throw new Error(`object ${id} has role ${asset.role}; capturable: ${[...CAPTURABLE_ROLES].join(', ')} and animated texture-mcmeta`)
  }

  const repeat = Math.max(1, opts.repeat ?? 1)
  const browser = await launchBrowser(findBrowser())
  const results: CaptureResult[] = []
  try {
    const { targetId } = await browser.cdp.send<{ targetId: string }>('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await browser.cdp.send<{ sessionId: string }>('Target.attachToTarget', { targetId, flatten: true })
    for (const objectId of objectIds) {
      const asset = pkg.manifest.assets.find(a => a.id === objectId)!
      const url = viewerUrl({ packageRef: pkg.dir, objectId, port })
      await browser.cdp.send('Page.navigate', { url }, sessionId)
      await waitForViewer(browser.cdp, sessionId)
      const capturesDir = jobFiles(pkg.manifest.source.jobId).captures

      if (isAnimated(asset)) {
        const animated = await captureAnimation({ browser, sessionId, pkg, asset, repeat, verify: opts.verify, capturesDir })
        results.push(animated)
        const { frames } = (animated.animation!)
        const parity = opts.verify ? ` texels ${frames.filter(f => f.texelParity?.passed).length}/${frames.length} frame(s)` : ''
        log(`${animated.deterministic && animated.animation!.loopSeam && animated.texelParity?.passed !== false ? 'ok  ' : 'FAIL'} ${objectId} [animation] ${frames.length - 1} frame(s) + loop seam${animated.animation!.loopSeam ? ' ok' : ' MISMATCH'} -> ${animated.file}${repeat > 1 ? ` (${repeat}x ${animated.deterministic ? 'identical' : 'NOT identical'})` : ''}${parity}`)
        continue
      }

      const allViews = await evaluate<string[]>(browser.cdp, sessionId, 'window.__modpackViewer.views')
      const views = opts.views === 'all' ? allViews : allViews.slice(0, 1)
      const meshStats = await evaluate<{ faces: number, parts: number } | null>(browser.cdp, sessionId, `(() => {
        const parts = window.__modpackViewer.parts
        if (!parts) return null
        return { parts: parts.length, faces: parts.reduce((n, p) => n + (p.faces || 0), 0) }
      })()`)
      for (const view of views) {
        const hashes: string[] = []
        let record: { file: string, sha256: string, settings: { pose?: string } } | undefined
        for (let i = 0; i < repeat; i++) {
          record = await evaluate(browser.cdp, sessionId, `window.__modpackViewer.captureAndSave(${JSON.stringify(view)})`)
          hashes.push(record!.sha256)
        }
        const deterministic = hashes.every(h => h === hashes[0])
        const result: CaptureResult = { objectId, view, file: record!.file, sha256: record!.sha256, deterministic, pose: record!.settings.pose }
        if (opts.verify && asset.role === 'texture' && result.pose === 'front') {
          const frame = planFor(pkg, asset.path)
          const box = frame ? frameRect(frame.layout, frame.sequence[0]!.index) : undefined
          result.texelParity = await verifySpriteCapture(readPackageFile(pkg, asset.path), fs.readFileSync(safeJoin(capturesDir, result.file)), box)
        }
        const empty = await inspectEmptyRender(fs.readFileSync(safeJoin(capturesDir, result.file)), meshStats)
        if (empty.empty) {
          result.emptyRender = true
          result.emptyReason = empty.reason
        }
        results.push(result)
        const parity = result.texelParity ? ` texels ${result.texelParity.total - result.texelParity.mismatched}/${result.texelParity.total}${result.texelParity.passed ? '' : ' MISMATCH'}` : ''
        const emptyMark = result.emptyRender ? ` EMPTY(${result.emptyReason})` : ''
        log(`${deterministic && result.texelParity?.passed !== false && !result.emptyRender ? 'ok  ' : 'FAIL'} ${objectId} [${view}] -> ${record!.file}${repeat > 1 ? ` (${repeat}x ${deterministic ? 'identical' : 'NOT identical'})` : ''}${parity}${emptyMark}`)
      }
    }
  } finally {
    await browser.close()
  }
  return results
}

/** Captures every sequence entry of an animated texture, then the tick at the end of the loop, which must equal the first frame. */
const captureAnimation = async (args: { browser: Awaited<ReturnType<typeof launchBrowser>>, sessionId: string, pkg: IndexPackage, asset: IndexAsset, repeat: number, verify?: boolean, capturesDir: string }): Promise<CaptureResult> => {
  const { browser, sessionId, pkg, asset, repeat, capturesDir } = args
  const info = await evaluate<{ totalTicks: number, entryStartTicks: number[] } | undefined>(browser.cdp, sessionId, 'window.__modpackViewer.animation')
  if (!info) throw new Error(`${asset.id} did not expose an animation in the viewer (invalid .mcmeta?)`)
  const texturePath = asset.path.replace(/\.mcmeta$/i, '')
  const plan = planFor(pkg, texturePath)
  if (!plan) throw new Error(`${asset.id}: cannot plan the animation from the package files`)
  if (plan.totalTicks !== info.totalTicks) throw new Error(`${asset.id}: viewer says ${info.totalTicks} ticks per loop, package files say ${plan.totalTicks}`)

  const frames: AnimationFrameResult[] = []
  const sourcePng = args.verify ? readPackageFile(pkg, texturePath) : undefined
  for (const tick of [...info.entryStartTicks, info.totalTicks]) {
    const hashes: string[] = []
    let record: { file: string, sha256: string } | undefined
    for (let i = 0; i < repeat; i++) {
      record = await evaluate(browser.cdp, sessionId, `window.__modpackViewer.captureAnimationTick(${tick})`)
      hashes.push(record!.sha256)
    }
    const frame: AnimationFrameResult = { tick, file: record!.file, sha256: record!.sha256, deterministic: hashes.every(h => h === hashes[0]) }
    // The seam tick repeats frame 0, so it is verified against the plan's own state rather than skipped.
    if (sourcePng) frame.texelParity = await verifyFrameCapture(sourcePng, fs.readFileSync(safeJoin(capturesDir, frame.file)), frameRect(plan.layout, frameAtTick(plan, tick).index))
    frames.push(frame)
  }
  const first = frames[0]!
  const seam = frames.at(-1)!
  const parities = frames.flatMap(f => f.texelParity ?? [])
  return {
    objectId: asset.id,
    view: 'animation',
    file: first.file,
    sha256: first.sha256,
    deterministic: frames.every(f => f.deterministic),
    ...parities.length > 0 ? { texelParity: { mismatched: parities.reduce((n, p) => n + p.mismatched, 0), total: parities.reduce((n, p) => n + p.total, 0), maxChannelDelta: Math.max(...parities.map(p => p.maxChannelDelta)), passed: parities.every(p => p.passed) } } : {},
    animation: { frames, totalTicks: info.totalTicks, loopSeam: seam.sha256 === first.sha256 },
  }
}
