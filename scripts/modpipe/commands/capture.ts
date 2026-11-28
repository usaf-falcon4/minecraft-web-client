import childProcess from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { jobFiles } from '../jobs'
import { paths, safeJoin } from '../paths'
import { viewerUrl } from './view'

/** Roles the viewer renders in 3D and can therefore capture. */
export const CAPTURABLE_ROLES = new Set(['blockstate', 'model', 'model-obj', 'texture'])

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

/** Samples the centre of every texel of frame 0 in a `front` pose capture and compares it with the source PNG. */
export const verifySpriteCapture = async (sourcePng: Buffer, capturePng: Buffer): Promise<TexelParity> => {
  const sharp = (await import('sharp')).default
  const src = await sharp(sourcePng).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const cap = await sharp(capturePng).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width } = src.info
  const height = src.info.height > width && src.info.height % width === 0 ? width : src.info.height
  const texelW = TEXEL_PARITY.spritePixels / width
  const texelH = TEXEL_PARITY.spritePixels / height
  let mismatched = 0
  let maxChannelDelta = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const s = (y * width + x) * 4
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
  /** `default` captures the first view only; `all` captures every blockstate variant. */
  views?: 'default' | 'all'
  repeat?: number
  /** Texel-compare `front` pose sprite captures with their source PNG. */
  verify?: boolean
  port?: number
  log?: (line: string) => void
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
}

interface IndexPackage { dir: string, manifest: { id: string, source: { jobId: string }, assets: Array<{ id: string, role: string, path: string }> } }

/** Drives the dev-server asset viewer headlessly and saves captures through its own capture endpoint. */
export const captureObjects = async (opts: CaptureOptions): Promise<CaptureResult[]> => {
  const port = opts.port ?? 3000
  const log = opts.log ?? (() => {})
  const index = await fetch(`http://localhost:${port}/__modpack/index.json`).then(async r => (r.ok ? r.json() as Promise<{ packages: IndexPackage[] }> : undefined)).catch(() => undefined)
  if (!index) throw new Error(`no asset viewer at http://localhost:${port}; start the dev server with \`pnpm start\``)
  const pkg = index.packages.find(p => p.dir === opts.packageRef || p.manifest.id === opts.packageRef)
  if (!pkg) throw new Error(`package ${opts.packageRef} not served; built packages: ${index.packages.map(p => p.dir).join(', ') || 'none'}`)

  const objectIds = opts.all
    ? pkg.manifest.assets.filter(a => CAPTURABLE_ROLES.has(a.role)).map(a => a.id).sort()
    : opts.objects ?? []
  if (objectIds.length === 0) throw new Error('nothing to capture: pass --object <id> or --all')
  for (const id of objectIds) {
    const asset = pkg.manifest.assets.find(a => a.id === id)
    if (!asset) throw new Error(`object ${id} is not in ${pkg.dir}`)
    if (!CAPTURABLE_ROLES.has(asset.role)) throw new Error(`object ${id} has role ${asset.role}; capturable roles: ${[...CAPTURABLE_ROLES].join(', ')}`)
  }

  const repeat = Math.max(1, opts.repeat ?? 1)
  const browser = await launchBrowser(findBrowser())
  const results: CaptureResult[] = []
  try {
    const { targetId } = await browser.cdp.send<{ targetId: string }>('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await browser.cdp.send<{ sessionId: string }>('Target.attachToTarget', { targetId, flatten: true })
    for (const objectId of objectIds) {
      const url = viewerUrl({ packageRef: pkg.dir, objectId, port })
      await browser.cdp.send('Page.navigate', { url }, sessionId)
      await waitForViewer(browser.cdp, sessionId)
      const allViews = await evaluate<string[]>(browser.cdp, sessionId, 'window.__modpackViewer.views')
      const views = opts.views === 'all' ? allViews : allViews.slice(0, 1)
      for (const view of views) {
        const hashes: string[] = []
        let record: { file: string, sha256: string, settings: { pose?: string } } | undefined
        for (let i = 0; i < repeat; i++) {
          record = await evaluate(browser.cdp, sessionId, `window.__modpackViewer.captureAndSave(${JSON.stringify(view)})`)
          hashes.push(record!.sha256)
        }
        const deterministic = hashes.every(h => h === hashes[0])
        const result: CaptureResult = { objectId, view, file: record!.file, sha256: record!.sha256, deterministic, pose: record!.settings.pose }
        const asset = pkg.manifest.assets.find(a => a.id === objectId)!
        if (opts.verify && asset.role === 'texture' && result.pose === 'front') {
          const sourcePng = fs.readFileSync(safeJoin(safeJoin(paths.packagesDir, pkg.dir), asset.path))
          const capturePng = fs.readFileSync(safeJoin(jobFiles(pkg.manifest.source.jobId).captures, result.file))
          result.texelParity = await verifySpriteCapture(sourcePng, capturePng)
        }
        results.push(result)
        const parity = result.texelParity ? ` texels ${result.texelParity.total - result.texelParity.mismatched}/${result.texelParity.total}${result.texelParity.passed ? '' : ' MISMATCH'}` : ''
        log(`${deterministic && result.texelParity?.passed !== false ? 'ok  ' : 'FAIL'} ${objectId} [${view}] -> ${record!.file}${repeat > 1 ? ` (${repeat}x ${deterministic ? 'identical' : 'NOT identical'})` : ''}${parity}`)
      }
    }
  } finally {
    await browser.close()
  }
  return results
}
