import { createHash } from 'crypto'
import { deflateRawSync } from 'zlib'
import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { inventoryArchive } from '../sourceInventory'

const sha256 = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex')

const crc32 = (bytes: Buffer) => {
  let crc = 0xFF_FF_FF_FF
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xED_B8_83_20 & -(crc & 1))
  }
  return (crc ^ 0xFF_FF_FF_FF) >>> 0
}

/** Little-endian record from [byte width, value] pairs. */
const record = (...fields: Array<[2 | 4 | 8, number]>) => Buffer.concat(fields.map(([width, value]) => {
  const out = Buffer.alloc(width)
  if (width === 8) out.writeBigUInt64LE(BigInt(value))
  else out.writeUIntLE(value, 0, width)
  return out
}))

interface RawEntry {
  name: string
  /** Name in the central directory when it should differ from the local header's */
  centralName?: string
  data?: string
  deflate?: boolean
  /** Declared CRC32 when it should differ from the data's */
  crc?: number
  madeBy?: number
  attributes?: number
}

interface RawOptions {
  /** `sentinels`: overflow markers point at ZIP64 records (as Java writes them). `records-only`: ZIP64 records beside real 32-bit values. */
  zip64?: 'sentinels' | 'records-only'
  /** Declared central directory record count when it should differ from the records written */
  declared?: number
}

/** Writes archives byte by byte, because JSZip cannot produce duplicate names, bad checksums or ZIP64 records. */
const rawZip = (entries: RawEntry[], { zip64, declared = entries.length }: RawOptions = {}) => {
  const sentinels = zip64 === 'sentinels'
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0
  for (const entry of entries) {
    const name = Buffer.from(entry.name)
    const centralName = Buffer.from(entry.centralName ?? entry.name)
    const data = Buffer.from(entry.data ?? '')
    const stored = entry.deflate ? deflateRawSync(data) : data
    const shared: Array<[2 | 4, number]> = [[2, 0x08_00], [2, entry.deflate ? 8 : 0], [4, 0], [4, entry.crc ?? crc32(data)]]
    const local = Buffer.concat([record([4, 0x04_03_4B_50], [2, 20], ...shared, [4, stored.length], [4, data.length], [2, name.length], [2, 0]), name, stored])
    const extra = sentinels ? record([2, 1], [2, 24], [8, data.length], [8, stored.length], [8, offset]) : Buffer.alloc(0)
    const wide = (value: number): [4, number] => [4, sentinels ? 0xFF_FF_FF_FF : value]
    centrals.push(Buffer.concat([
      record([4, 0x02_01_4B_50], [2, entry.madeBy ?? 20], [2, 20], ...shared, wide(stored.length), wide(data.length), [2, centralName.length], [2, extra.length], [2, 0], [2, 0], [2, 0], [4, entry.attributes ?? 0], wide(offset)),
      centralName,
      extra
    ]))
    locals.push(local)
    offset += local.length
  }
  const directory = Buffer.concat(centrals)
  const zip64Records = zip64
    ? [
      record([4, 0x06_06_4B_50], [8, 44], [2, 45], [2, 45], [4, 0], [4, 0], [8, declared], [8, declared], [8, directory.length], [8, offset]),
      record([4, 0x07_06_4B_50], [4, 0], [8, offset + directory.length], [4, 1]),
    ]
    : []
  const count = sentinels ? 0xFF_FF : declared % 0x1_00_00
  const end = record([4, 0x06_05_4B_50], [2, 0], [2, 0], [2, count], [2, count], [4, sentinels ? 0xFF_FF_FF_FF : directory.length], [4, sentinels ? 0xFF_FF_FF_FF : offset], [2, 0])
  return Buffer.concat([...locals, directory, ...zip64Records, end])
}

describe('read-only source inventory', () => {
  it('reports matching assets and exact hashes, including sidecars, without treating absence as parity', async () => {
    const zip = new JSZip()
    zip.file('assets/minecraft/textures/entity/wolf/wolf.png', 'wolf texture')
    zip.file('assets/minecraft/textures/entity/wolf/wolf.png.mcmeta', '{}')
    zip.file('assets/minecraft/textures/entity/cow/cow.png', 'cow')
    zip.file('some/WolfModel.class', 'code')
    const bytes = await zip.generateAsync({ type: 'nodebuffer' })
    const report = await inventoryArchive(bytes, 'wolf')
    expect(report.matches).toEqual([
      { path: 'assets/minecraft/textures/entity/wolf/wolf.png', sha256: sha256('wolf texture') },
      { path: 'assets/minecraft/textures/entity/wolf/wolf.png.mcmeta', sha256: sha256('{}') },
      { path: 'some/WolfModel.class', sha256: sha256('code') },
    ])
    expect(report.archiveSha256).toBe(sha256(bytes))
    expect(report.runtimeBehavior).toBe('unknown')
    expect(report.anomalies).toEqual([])
    expect(report.unsearchedNestedArchives).toEqual([])
  })

  it('rejects empty or path-like selectors', async () => {
    const zip = await new JSZip().generateAsync({ type: 'nodebuffer' })
    await expect(inventoryArchive(zip, '')).rejects.toThrow('subject must contain')
    await expect(inventoryArchive(zip, '../wolf')).rejects.toThrow('subject must contain')
  })

  it('returns no matches for an absent subject', async () => {
    const bytes = rawZip([{ name: 'assets/cow.png', data: 'cow' }])
    const report = await inventoryArchive(bytes, 'wolf')
    expect(report.matches).toEqual([])
    expect(report.archiveSha256).toBe(sha256(bytes))
    expect(report.runtimeBehavior).toBe('unknown')
  })

  it('matches an uppercase subject case-insensitively and reports it as given', async () => {
    const report = await inventoryArchive(rawZip([{ name: 'assets/wolf.png', data: 'lower' }, { name: 'a/WolfModel.class', data: 'mixed' }]), 'WOLF')
    expect(report.subject).toBe('WOLF')
    expect(report.matches).toEqual([
      { path: 'a/WolfModel.class', sha256: sha256('mixed') },
      { path: 'assets/wolf.png', sha256: sha256('lower') },
    ])
  })

  it('accepts data descriptors, compression, empty files and directory entries from a standard writer', async () => {
    const zip = new JSZip()
    zip.folder('assets/wolf')
    zip.file('assets/wolf/empty.txt', '')
    zip.file('assets/wolf/long.json', 'wolf '.repeat(500))
    for (const streamFiles of [false, true]) {
      // eslint-disable-next-line no-await-in-loop
      const report = await inventoryArchive(await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', streamFiles }), 'wolf')
      expect(report.matches).toEqual([
        { path: 'assets/wolf/empty.txt', sha256: sha256('') },
        { path: 'assets/wolf/long.json', sha256: sha256('wolf '.repeat(500)) },
      ])
      expect(report.anomalies).toEqual([])
    }
  })

  it('lists nested archives it did not search', async () => {
    const inner = new JSZip()
    inner.file('assets/wolf.png', 'hidden wolf')
    const innerBytes = await inner.generateAsync({ type: 'nodebuffer' })
    const outer = new JSZip()
    outer.file('META-INF/jarjar/library.jar', innerBytes)
    outer.file('data/Pack.ZIP', innerBytes)
    outer.file('assets/cow.png', 'cow')
    const report = await inventoryArchive(await outer.generateAsync({ type: 'nodebuffer' }), 'wolf')
    expect(report.matches).toEqual([])
    expect(report.unsearchedNestedArchives).toEqual([
      { path: 'META-INF/jarjar/library.jar', sha256: sha256(innerBytes) },
      { path: 'data/Pack.ZIP', sha256: sha256(innerBytes) },
    ])
    expect(report.limitations).toContainEqual(expect.stringContaining('Nested .jar and .zip entries are not searched'))
  })

  it('lists a nested archive stored under a directory-like name', async () => {
    const report = await inventoryArchive(rawZip([{ name: 'lib/inner.jar/', data: 'packed' }]), 'wolf')
    expect(report.unsearchedNestedArchives).toEqual([{ path: 'lib/inner.jar/', sha256: sha256('packed') }])
  })

  it('lists a nested archive whose .jar name is only in the central directory', async () => {
    const report = await inventoryArchive(rawZip([{ name: 'lib/a.bin', centralName: 'lib/inner.jar', data: 'packed' }]), 'wolf')
    expect(report.unsearchedNestedArchives).toEqual([{ path: 'lib/a.bin', sha256: sha256('packed') }])
  })

  describe('anomalies', () => {
    it('reports a central directory name that differs, and matches the subject against both names', async () => {
      for (const [name, centralName] of [['assets/cow.txt', 'assets/wolf.txt'], ['assets/wolf.txt', 'assets/cow.txt']]) {
        // eslint-disable-next-line no-await-in-loop
        const report = await inventoryArchive(rawZip([{ name: name!, centralName, data: 'x' }]), 'wolf')
        expect(report.matches).toEqual([{ path: name, sha256: sha256('x') }])
        expect(report.anomalies).toEqual([{ kind: 'name-mismatch', resolvedName: name, paths: [name, centralName].sort() }])
      }
    })

    it('reports a duplicate local name with one differing central name, and matches the differing name', async () => {
      const bytes = rawZip([{ name: 'a.txt', data: 'a' }, { name: 'a.txt', centralName: 'wolf.txt', data: 'a' }])
      const report = await inventoryArchive(bytes, 'wolf')
      expect(report.matches).toEqual([{ path: 'a.txt', sha256: sha256('a') }])
      expect(report.anomalies.map(anomaly => anomaly.kind).sort()).toEqual(['duplicate-name', 'name-mismatch'])
    })

    it('reports a name-mismatched empty directory and matches the central name', async () => {
      const report = await inventoryArchive(rawZip([{ name: 'x/', centralName: 'wolf.png', data: '' }]), 'wolf')
      expect(report.matches).toEqual([{ path: 'x/', sha256: sha256('') }])
      expect(report.anomalies).toEqual([{ kind: 'name-mismatch', resolvedName: 'x/', paths: ['wolf.png', 'x/'] }])
    })

    it('skips an empty record whose local and central names are both directories, even though the names differ', async () => {
      // Both names end in a slash and would match the subject and count as nested archives if they were not skipped. The record is a directory under either reading, so it is skipped: nothing is matched, and only the mismatch is reported.
      const report = await inventoryArchive(rawZip([{ name: 'wolf-a.jar/', centralName: 'wolf-b.jar/', data: '' }]), 'wolf')
      expect(report.matches).toEqual([])
      expect(report.unsearchedNestedArchives).toEqual([])
      expect(report.anomalies).toEqual([{ kind: 'name-mismatch', resolvedName: 'wolf-a.jar/', paths: ['wolf-a.jar/', 'wolf-b.jar/'] }])
    })

    it('keeps an empty directory that both names agree on out of the matches', async () => {
      const report = await inventoryArchive(rawZip([{ name: 'wolf-empty/', data: '' }]), 'wolf')
      expect(report.matches).toEqual([])
      expect(report.anomalies).toEqual([])
    })

    it('keeps both records of a duplicated name', async () => {
      const report = await inventoryArchive(rawZip([{ name: 'wolf.txt', data: 'first' }, { name: 'wolf.txt', data: 'second' }]), 'wolf')
      expect(report.matches).toEqual([
        { path: 'wolf.txt', sha256: sha256('first') },
        { path: 'wolf.txt', sha256: sha256('second') },
      ])
      expect(report.anomalies).toEqual([{ kind: 'duplicate-name', resolvedName: 'wolf.txt', paths: ['wolf.txt', 'wolf.txt'] }])
    })

    it('reports rewritten unsafe names and the collisions they cause under their stored names', async () => {
      const report = await inventoryArchive(rawZip([
        { name: 'assets/wolf.txt', data: 'plain' },
        { name: 'assets/x/../wolf.txt', data: 'traversal' },
        { name: '../wolf.sh', data: 'escape' },
      ]), 'wolf')
      expect(report.matches).toEqual([
        { path: '../wolf.sh', sha256: sha256('escape') },
        { path: 'assets/wolf.txt', sha256: sha256('plain') },
        { path: 'assets/x/../wolf.txt', sha256: sha256('traversal') },
      ])
      expect(report.anomalies).toEqual([
        { kind: 'unsafe-name', resolvedName: 'assets/wolf.txt', paths: ['assets/x/../wolf.txt'] },
        { kind: 'unsafe-name', resolvedName: 'wolf.sh', paths: ['../wolf.sh'] },
        { kind: 'colliding-name', resolvedName: 'assets/wolf.txt', paths: ['assets/wolf.txt', 'assets/x/../wolf.txt'] },
      ])
    })

    it.each([
      ['a trailing slash', { name: 'wolf/', data: 'payload' }],
      ['the DOS directory attribute', { name: 'wolf', data: 'payload', attributes: 0x10 }],
      ['the Unix directory mode', { name: 'wolf', data: 'payload', madeBy: 0x03_14, attributes: 0o4_0755 * 0x1_00_00 }],
    ])('reports and hashes a directory entry that carries data, flagged by %s', async (_flag, entry) => {
      const report = await inventoryArchive(rawZip([entry, { name: 'wolf-empty/' }]), 'wolf')
      expect(report.matches).toEqual([{ path: entry.name, sha256: sha256('payload') }])
      expect(report.anomalies).toEqual([{ kind: 'directory-with-data', resolvedName: 'wolf/', paths: [entry.name] }])
    })
  })

  describe('malformed archives', () => {
    const entries: RawEntry[] = [{ name: 'assets/wolf.txt', data: 'wolf' }, { name: 'assets/cow.txt', data: 'cow' }]

    it('rejects bytes that are not an archive', async () => {
      await expect(inventoryArchive(Buffer.from('not a zip'), 'wolf')).rejects.toThrow('end of central directory')
    })

    it('rejects a truncated archive', async () => {
      const bytes = rawZip(entries)
      await expect(inventoryArchive(bytes.subarray(0, -10), 'wolf')).rejects.toThrow('Corrupted zip')
      await expect(inventoryArchive(bytes.subarray(10), 'wolf')).rejects.toThrow('Corrupted zip')
    })

    it.each([false, true])('rejects a CRC32 mismatch, even in an entry that does not match (deflate: %s)', async deflate => {
      const bytes = rawZip([entries[0]!, { name: 'assets/cow.txt', data: 'cow', deflate, crc: 0x12_34_56_78 }])
      await expect(inventoryArchive(bytes, 'wolf')).rejects.toThrow('CRC32 mismatch in entry "assets/cow.txt"')
    })

    it('rejects altered entry data', async () => {
      const bytes = rawZip(entries)
      bytes.write('WOLF', bytes.indexOf('wolf', bytes.indexOf('wolf.txt') + 'wolf.txt'.length))
      await expect(inventoryArchive(bytes, 'wolf')).rejects.toThrow('CRC32 mismatch in entry "assets/wolf.txt"')
    })

    it('rejects an undecodable compressed stream', async () => {
      const name = 'assets/wolf.txt'
      const bytes = rawZip([{ name, data: 'wolf', deflate: true }])
      bytes[30 + name.length] = 0xFF // reserved deflate block type
      await expect(inventoryArchive(bytes, 'wolf')).rejects.toThrow(`cannot decompress entry "${name}"`)
    })

    it.each([undefined, 'sentinels', 'records-only'] as const)('rejects a central directory with fewer or more records than declared (ZIP64: %s)', async zip64 => {
      await expect(inventoryArchive(rawZip(entries, { zip64, declared: 3 }), 'wolf')).rejects.toThrow('declares 3 records but contains 2')
      await expect(inventoryArchive(rawZip(entries, { zip64, declared: 1 }), 'wolf')).rejects.toThrow('declares 1 records but contains 2')
    })

    it('rejects a central directory cut short by a damaged record', async () => {
      const bytes = rawZip(entries)
      bytes.writeUInt32LE(0, bytes.lastIndexOf(Buffer.from('PK\u0001\u0002')))
      await expect(inventoryArchive(bytes, 'wolf')).rejects.toThrow('declares 2 records but contains 1')
    })
  })

  describe('large and ZIP64 archives', () => {
    it.each(['sentinels', 'records-only'] as const)('reads a ZIP64 archive (%s)', async zip64 => {
      const report = await inventoryArchive(rawZip([{ name: 'wolf.txt', data: 'wide wolf', deflate: true }, { name: 'cow.txt', data: 'cow' }], { zip64 }), 'wolf')
      expect(report.matches).toEqual([{ path: 'wolf.txt', sha256: sha256('wide wolf') }])
    })

    const many = Array.from({ length: 0x1_00_01 }, (_, i): RawEntry => ({ name: `e/${i}` }))
    many.push({ name: 'wolf.txt', data: 'last' })

    // Without ZIP64 records the 16-bit count wraps, which is what JSZip's own writer emits.
    it.each([undefined, 'sentinels'] as const)('reads more than 65535 entries (ZIP64: %s)', async zip64 => {
      const report = await inventoryArchive(rawZip(many, { zip64 }), 'wolf')
      expect(report.matches).toEqual([{ path: 'wolf.txt', sha256: sha256('last') }])
      expect(report.anomalies).toEqual([])
    })

    // 0xFFFF doubles as the ZIP64 overflow marker; without ZIP64 records it is an ordinary count.
    it('reads exactly 65535 entries without ZIP64 records', async () => {
      const report = await inventoryArchive(rawZip(many.slice(-0xFF_FF)), 'wolf')
      expect(report.matches).toEqual([{ path: 'wolf.txt', sha256: sha256('last') }])
    })

    it('rejects a count of 65535 that has neither the records nor ZIP64 records behind it', async () => {
      await expect(inventoryArchive(rawZip(many.slice(-2), { declared: 0xFF_FF }), 'wolf')).rejects.toThrow('declares 65535 records but contains 2')
    })

    it.each([undefined, 'sentinels'] as const)('rejects a miscounted archive with more than 65535 entries (ZIP64: %s)', async zip64 => {
      await expect(inventoryArchive(rawZip(many, { zip64, declared: many.length + 1 }), 'wolf')).rejects.toThrow(`contains ${many.length}`)
    })
  })
})
