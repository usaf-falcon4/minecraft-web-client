import fs from 'fs'
import os from 'os'
import path from 'path'
import zlib from 'zlib'
import JSZip from 'jszip'
import { resetLedgerCache } from '../ledger'
import { readPngHeader } from '../png'
import { sha256 } from '../util'

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xED_B8_83_20 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf: Buffer) => {
  let c = 0xFF_FF_FF_FF
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xFF]! ^ (c >>> 8)
  return (c ^ 0xFF_FF_FF_FF) >>> 0
}
const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const typed = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(typed))
  return Buffer.concat([len, typed, crc])
}

/** Minimal valid RGBA PNG with a deterministic color. */
export const makePng = (width: number, height: number, seed = 0) => {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr.writeUInt8(8, 8)
  ihdr.writeUInt8(6, 9)
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = y * (width * 4 + 1) + 1 + x * 4
      raw[o] = (x * 16 + seed) & 0xFF
      raw[o + 1] = (y * 16) & 0xFF
      raw[o + 2] = (seed * 40) & 0xFF
      raw[o + 3] = 0xFF
    }
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

export const CONTAINER = 'mods/testmod-1.0.jar'

export const defaultEntries = (): Record<string, Buffer | string> => ({
  'assets/testmod/blockstates/widget.json': JSON.stringify({ variants: { '': { model: 'testmod:block/widget' }, 'facing=north': [{ model: 'testmod:block/widget', y: 90 }] } }),
  'assets/testmod/models/block/widget.json': JSON.stringify({
    parent: 'minecraft:block/cube_all',
    textures: { all: 'testmod:block/widget', particle: '#all' },
    elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces: { up: { texture: '#all', tintindex: 0 } } }],
  }),
  'assets/testmod/models/item/widget.json': JSON.stringify({ parent: 'testmod:block/widget' }),
  'assets/testmod/textures/block/widget.png': makePng(16, 16, 1),
  'assets/testmod/textures/block/widget_anim.png': makePng(16, 32, 2),
  'assets/testmod/textures/block/widget_anim.png.mcmeta': JSON.stringify({ animation: { frametime: 2, frames: [0, 1] } }),
  'assets/testmod/lang/en_us.json': JSON.stringify({ 'block.testmod.widget': 'Widget' }),
  'com/example/TestMod.class': Buffer.from([0xCA, 0xFE, 0xBA, 0xBE]),
})

export interface Fixture {
  root: string
  sourceRoot: string
  evidenceDir: string
  jobsDir: string
  workDir: string
  writeJar: (entries: Record<string, Buffer | string>, opts?: { ledgerOverrides?: Record<string, Record<string, unknown>>, extraLedger?: Array<Record<string, unknown>> }) => Promise<void>
  writeOverlaps: (rows: Array<Record<string, unknown>>) => void
  cleanup: () => void
}

const kindFor = (p: string) => {
  if (p.endsWith('.class')) return 'java-class'
  if (p.endsWith('.png')) return 'texture-or-image'
  if (p.endsWith('.mcmeta')) return 'animation'
  if (p.includes('/blockstates/')) return 'blockstate-data'
  if (p.includes('/models/')) return 'model-or-material'
  if (p.includes('/lang/')) return 'localization'
  return 'other-resource'
}

/** Isolated source root + evidence ledgers + jobs/work dirs, wired through MODPIPE_* env vars. */
export const createFixture = async (pack: 'create-guns-boats' | 'voltz' = 'create-guns-boats'): Promise<Fixture> => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'modpipe-test-'))
  const sourceRoot = path.join(root, 'source')
  const evidenceDir = path.join(root, 'evidence')
  const jobsDir = path.join(root, 'jobs')
  const workDir = path.join(root, 'work')
  for (const dir of [sourceRoot, evidenceDir, jobsDir, workDir]) fs.mkdirSync(dir, { recursive: true })
  const envKey = `MODPIPE_ROOT_${pack.toUpperCase().replaceAll('-', '_')}`
  const previous = { ...process.env }
  Object.assign(process.env, {
    MODPIPE_EVIDENCE_DIR: evidenceDir,
    MODPIPE_JOBS_DIR: jobsDir,
    MODPIPE_WORK_DIR: workDir,
    MODPIPE_LESSONS_FILE: path.join(root, 'LESSONS.md'),
    [envKey]: sourceRoot,
  })

  const writeOverlaps = (rows: Array<Record<string, unknown>>) => fs.writeFileSync(path.join(evidenceDir, 'overlapping-resource-paths.json'), JSON.stringify(rows))
  writeOverlaps([])

  const writeJar: Fixture['writeJar'] = async (entries, opts = {}) => {
    const zip = new JSZip()
    for (const [p, data] of Object.entries(entries).sort(([a], [b]) => a.localeCompare(b))) zip.file(p, data, { date: new Date('2020-01-01T00:00:00Z') })
    const bytes = await zip.generateAsync({ type: 'nodebuffer' })
    const jarPath = path.join(sourceRoot, CONTAINER)
    fs.mkdirSync(path.dirname(jarPath), { recursive: true })
    fs.writeFileSync(jarPath, bytes)
    const rows = Object.entries(entries).filter(([p]) => !p.endsWith('.class')).map(([p, data]) => {
      const buf = Buffer.isBuffer(data) ? data : Buffer.from(data)
      const image = p.endsWith('.png') ? readPngHeader(buf) : undefined
      return { pack, container: CONTAINER, path: p, kind: kindFor(p), bytes: buf.length, sha256: sha256(buf), category: 'mods', ...(image ? { image } : {}), ...opts.ledgerOverrides?.[p] }
    })
    fs.writeFileSync(path.join(evidenceDir, 'archive-resources.jsonl'), [...rows, ...opts.extraLedger ?? []].map(r => JSON.stringify(r)).join('\n'))
    const entryKinds: Record<string, number> = {}
    for (const p of Object.keys(entries)) entryKinds[kindFor(p)] = (entryKinds[kindFor(p)] ?? 0) + 1
    fs.writeFileSync(path.join(evidenceDir, 'inventory.json'), JSON.stringify({
      packs: {
        [pack]: {
          sourceRoot,
          manifestName: 'fixture',
          manifestVersion: '0',
          minecraft: { version: pack === 'voltz' ? '1.7.10' : '1.19.2' },
          packages: [{ path: CONTAINER, bytes: bytes.length, sha256: sha256(bytes), enabledByFilename: true, category: 'mods', entryKinds, namespaces: ['testmod'], resourceCount: rows.length, mods: [{ modid: 'testmod', name: 'Test Mod', version: '1.0', authors: ['Fixture'] }] }],
        },
      },
    }))
    resetLedgerCache()
  }

  return {
    root,
    sourceRoot,
    evidenceDir,
    jobsDir,
    workDir,
    writeJar,
    writeOverlaps,
    cleanup () {
      process.env = previous
      resetLedgerCache()
      fs.rmSync(root, { recursive: true, force: true })
    },
  }
}
