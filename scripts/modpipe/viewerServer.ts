import fs from 'fs'
import path from 'path'
import type { IncomingMessage, ServerResponse } from 'http'
import { jobFiles, listJobIds, loadJob, loadReport, loadReview } from './jobs'
import { paths, repoRoot, safeJoin } from './paths'
import { packageManifestSchema } from './schema'
import { readJson, sha256, stableStringify } from './util'

/** Dev-only HTTP endpoints behind the asset viewer. Read-only except POST /__modpack/capture, which writes under the job's captures/ folder. */
export const MODPACK_ROUTE = '/__modpack/'

const MAX_CAPTURE_BYTES = 16 * 1024 * 1024
const JOB_ID = /^\d{8}-[\da-z-]+$/

const CONTENT_TYPES: Record<string, string> = {
  '.json': 'application/json',
  '.mcmeta': 'application/json',
  '.png': 'image/png',
  '.ogg': 'audio/ogg',
  '.obj': 'text/plain',
  '.mtl': 'text/plain',
  '.lang': 'text/plain; charset=utf-8',
}

const send = (res: ServerResponse, status: number, body: Buffer | string, type = 'application/json') => {
  res.statusCode = status
  res.setHeader('Content-Type', type)
  res.setHeader('Cache-Control', 'no-store')
  res.end(body)
}

const sendJson = (res: ServerResponse, status: number, value: unknown) => send(res, status, JSON.stringify(value))

export const listViewerPackages = () => {
  if (!fs.existsSync(paths.packagesDir)) return []
  return fs.readdirSync(paths.packagesDir, { withFileTypes: true })
    .filter(d => d.isDirectory() && fs.existsSync(path.join(paths.packagesDir, d.name, 'manifest.json')))
    .map(d => d.name)
    .sort()
    .map(dir => {
      const root = path.join(paths.packagesDir, dir)
      const manifest = packageManifestSchema.parse(readJson(path.join(root, 'manifest.json')))
      const buildFile = path.join(root, 'build.json')
      const { jobId } = manifest.source
      let job: { status: string, verdict?: string } | undefined
      let report
      if (listJobIds().includes(jobId)) {
        job = { status: loadJob(jobId).status, verdict: loadReview(jobId)?.verdict }
        report = loadReport(jobId)
      }
      return { dir, manifest, build: fs.existsSync(buildFile) ? readJson(buildFile) : undefined, job, report }
    })
}

let vanillaModels: Record<string, unknown> | undefined
const vanillaModel = (name: string) => {
  vanillaModels ??= readJson<{ models: { latest: Record<string, unknown> } }>(path.join(repoRoot, 'node_modules/mc-assets/dist/blockStatesModels.json')).models.latest
  return vanillaModels[name]
}

type AtlasEntry = { u: number, v: number, su?: number, sv?: number }
type Atlas = { width: number, height: number, suSv: number, textures: Record<string, AtlasEntry> }
let atlases: Array<{ image: string, atlas: Atlas }> | undefined
const textureCache = new Map<string, Buffer | undefined>()

const vanillaTexture = async (name: string) => {
  if (textureCache.has(name)) return textureCache.get(name)
  const dist = path.join(repoRoot, 'node_modules/mc-assets/dist')
  atlases ??= [
    { image: path.join(dist, 'blocksAtlasLatest.png'), atlas: readJson<Record<string, Atlas>>(path.join(dist, 'blocksAtlases.json')).latest! },
    { image: path.join(dist, 'itemsAtlasLatest.png'), atlas: readJson<Record<string, Atlas>>(path.join(dist, 'itemsAtlases.json')).latest! },
  ]
  const bare = name.replace(/^(block|blocks|item|items)\//, '')
  let result: Buffer | undefined
  for (const { image, atlas } of atlases) {
    const entry = atlas.textures[name] ?? atlas.textures[bare]
    if (!entry) continue
    // sharp is an existing build dependency (rsbuild.config.ts); loaded lazily so the CLI never needs it.
    const sharp = (await import('sharp')).default
    const left = Math.round(entry.u * atlas.width)
    const top = Math.round(entry.v * atlas.height)
    const width = Math.round((entry.su ?? atlas.suSv) * atlas.width)
    const height = Math.round((entry.sv ?? atlas.suSv) * atlas.height)
    result = await sharp(image).extract({ left, top, width, height }).png().toBuffer()
    break
  }
  textureCache.set(name, result)
  return result
}

const readBody = async (req: IncomingMessage) => new Promise<Buffer>((resolve, reject) => {
  const chunks: Buffer[] = []
  let size = 0
  req.on('data', (chunk: Buffer) => {
    size += chunk.length
    if (size > MAX_CAPTURE_BYTES) {
      reject(new Error('capture too large'))
      req.destroy()
      return
    }
    chunks.push(chunk)
  })
  req.on('end', () => resolve(Buffer.concat(chunks)))
  req.on('error', reject)
})

export interface CaptureRequest {
  jobId: string
  objectId: string
  packageRef: string
  view: string
  pngBase64: string
  settings: Record<string, unknown>
}

type CaptureRecord = Omit<CaptureRequest, 'pngBase64' | 'jobId'> & { file: string, sha256: string, buildDigest?: string }

const captureFileName = (objectId: string, view: string) => `${`${objectId}__${view}`.replaceAll(/[^\w.-]+/g, '_')}.png`

/** Writes a viewer capture into jobs/<job>/captures/ and records it in capture.json, keyed by object and view. */
export const saveCapture = (request: CaptureRequest) => {
  if (!JOB_ID.test(request.jobId) || !listJobIds().includes(request.jobId)) throw new Error(`unknown job ${request.jobId}`)
  const png = Buffer.from(request.pngBase64.replace(/^data:image\/png;base64,/, ''), 'base64')
  if (png.subarray(1, 4).toString('latin1') !== 'PNG') throw new Error('capture is not a PNG')
  const dir = jobFiles(request.jobId).captures
  fs.mkdirSync(dir, { recursive: true })
  const file = captureFileName(request.objectId, request.view)
  fs.writeFileSync(safeJoin(dir, file), png)

  const indexFile = path.join(dir, 'capture.json')
  const records: CaptureRecord[] = fs.existsSync(indexFile) ? readJson<{ captures: CaptureRecord[] }>(indexFile).captures : []
  const packageRoot = safeJoin(paths.packagesDir, request.packageRef)
  const buildFile = path.join(packageRoot, 'build.json')
  const record: CaptureRecord = {
    objectId: request.objectId,
    packageRef: request.packageRef,
    view: request.view,
    settings: request.settings,
    file,
    sha256: sha256(png),
    buildDigest: fs.existsSync(buildFile) ? readJson<{ buildDigest: string }>(buildFile).buildDigest : undefined,
  }
  const next = [...records.filter(r => r.file !== file), record].sort((a, b) => a.file.localeCompare(b.file))
  fs.writeFileSync(indexFile, stableStringify({ captures: next }), 'utf8')
  return record
}

const handle = async (req: IncomingMessage, res: ServerResponse) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const route = decodeURIComponent(url.pathname.slice(MODPACK_ROUTE.length))

  if (req.method === 'POST' && route === 'capture') {
    const body = JSON.parse((await readBody(req)).toString('utf8')) as CaptureRequest
    sendJson(res, 200, saveCapture(body))
    return
  }
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'method not allowed' })

  if (route === 'index.json') return sendJson(res, 200, { packages: listViewerPackages() })

  const packageMatch = /^packages\/([^/]+)\/(.+)$/.exec(route)
  if (packageMatch) {
    const [, packageRef, file] = packageMatch as unknown as [string, string, string]
    const full = safeJoin(safeJoin(paths.packagesDir, packageRef), file)
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return sendJson(res, 404, { error: `not in package: ${file}` })
    const ext = full.toLowerCase().endsWith('.png.mcmeta') ? '.mcmeta' : path.extname(full).toLowerCase()
    return send(res, 200, fs.readFileSync(full), CONTENT_TYPES[ext] ?? 'application/octet-stream')
  }

  const modelMatch = /^vanilla\/model\/(.+)\.json$/.exec(route)
  if (modelMatch) {
    const model = vanillaModel(modelMatch[1]!)
    return model ? sendJson(res, 200, model) : sendJson(res, 404, { error: `no vanilla model ${modelMatch[1]}` })
  }

  const textureMatch = /^vanilla\/texture\/(.+)\.png$/.exec(route)
  if (textureMatch) {
    const png = await vanillaTexture(textureMatch[1]!)
    return png ? send(res, 200, png, 'image/png') : sendJson(res, 404, { error: `no vanilla texture ${textureMatch[1]}` })
  }

  const jobMatch = /^jobs\/([^/]+)\/report\.json$/.exec(route)
  if (jobMatch && JOB_ID.test(jobMatch[1]!)) {
    const report = loadReport(jobMatch[1]!)
    return report ? sendJson(res, 200, report) : sendJson(res, 404, { error: 'no report' })
  }

  sendJson(res, 404, { error: `unknown route ${route}` })
}

/** Connect-style middleware for rsbuild `dev.setupMiddlewares`. */
export const modpackViewerMiddleware = () => (req: IncomingMessage, res: ServerResponse, next: () => void) => {
  if (!req.url?.startsWith(MODPACK_ROUTE)) return next()
  handle(req, res).catch((err: Error) => sendJson(res, 500, { error: err.message }))
}
