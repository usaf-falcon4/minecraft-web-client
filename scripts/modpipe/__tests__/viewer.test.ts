import fs from 'fs'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createJob } from '../commands/job'
import { extractJob } from '../commands/extract'
import { buildJob } from '../commands/validateBuild'
import { listViewerPackages, saveCapture } from '../viewerServer'
import { TEXEL_PARITY, verifySpriteCapture } from '../commands/capture'
import { viewerUrl } from '../commands/view'
import { jobFiles } from '../jobs'
import { readJson, sha256 } from '../util'
import { CONTAINER, createFixture, defaultEntries, makePng, type Fixture } from './fixture'

let fx: Fixture
beforeEach(async () => {
  fx = await createFixture()
  await fx.writeJar(defaultEntries())
})
afterEach(() => fx.cleanup())

const builtJob = async () => {
  const job = await createJob({ pack: 'create-guns-boats', container: CONTAINER, kinds: ['textures', 'models', 'blockstates', 'lang'], slug: 'viewer', now: new Date('2026-11-28T00:00:00Z') })
  await extractJob(job.id)
  const build = await buildJob(job.id)
  return { jobId: job.id, packageRef: path.basename(build.outDir), buildDigest: build.buildDigest }
}

describe('viewer links', () => {
  it('asks for the package library when no package is named, since a bare page opens the graphics demo', () => {
    expect(viewerUrl({})).toBe('http://localhost:3000/asset-viewer.html?library=1')
    expect(viewerUrl({ packageRef: 'pkg@1', port: 3001 })).toBe('http://localhost:3001/asset-viewer.html?package=pkg%401')
  })
})

describe('sprite texel parity', () => {
  const sprite = async (pixels: (x: number, y: number) => [number, number, number, number], size = 16) => {
    const sharp = (await import('sharp')).default
    const data = Buffer.alloc(size * size * 4)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data.set(pixels(x, y), (y * size + x) * 4)
    return sharp(data, { raw: { width: size, height: size, channels: 4 } }).png().toBuffer()
  }
  const captureOf = async (source: Buffer) => {
    const sharp = (await import('sharp')).default
    const scaled = await sharp(source).resize(TEXEL_PARITY.spritePixels, TEXEL_PARITY.spritePixels, { kernel: 'nearest' }).png().toBuffer()
    return sharp({ create: { width: 512, height: 512, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: scaled, left: TEXEL_PARITY.offset, top: TEXEL_PARITY.offset }]).png().toBuffer()
  }
  const asymmetric = (x: number, y: number): [number, number, number, number] => (x < 4 ? [200, 30, 30, 255] : y > 10 ? [0, 0, 0, 0] : [x * 10, y * 10, 90, 255])

  it('passes an exact nearest-neighbour render and fails a mirrored one', async () => {
    const source = await sprite(asymmetric)
    expect(await verifySpriteCapture(source, await captureOf(source))).toMatchObject({ mismatched: 0, total: 256, passed: true })
    const mirrored = await sprite((x, y) => asymmetric(15 - x, y))
    const result = await verifySpriteCapture(source, await captureOf(mirrored))
    expect(result.passed).toBe(false)
    expect(result.mismatched).toBeGreaterThan(0)
  })
})

describe('viewer server', () => {
  it('lists built packages with their job report and status', async () => {
    const { jobId, packageRef } = await builtJob()
    const [pkg] = listViewerPackages()
    expect(pkg.dir).toBe(packageRef)
    expect(pkg.job?.status).toBe('built')
    expect(pkg.report?.jobId).toBe(jobId)
    expect(pkg.report?.passed).toBe(true)
  })

  it('saves captures idempotently with hash and build digest, and refuses bad input', async () => {
    const { jobId, packageRef, buildDigest } = await builtJob()
    const png = makePng(4, 4, 1)
    const request = { jobId, objectId: 'cgb:testmod/blockstate/widget', packageRef, view: 'facing=north', pngBase64: `data:image/png;base64,${png.toString('base64')}`, settings: { size: 512 } }
    const record = saveCapture(request)
    saveCapture(request)
    const dir = jobFiles(jobId).captures
    expect(fs.readFileSync(path.join(dir, record.file))).toEqual(png)
    const index = readJson<{ captures: Array<{ sha256: string, buildDigest: string }> }>(path.join(dir, 'capture.json'))
    expect(index.captures).toHaveLength(1)
    expect(index.captures[0]).toMatchObject({ sha256: sha256(png), buildDigest })

    expect(() => saveCapture({ ...request, jobId: '20261128-nope' })).toThrow(/unknown job/)
    expect(() => saveCapture({ ...request, pngBase64: Buffer.from('not a png').toString('base64') })).toThrow(/not a PNG/)
    expect(() => saveCapture({ ...request, packageRef: '../../escape' })).toThrow(/escapes root/)
  })
})
