import { createHash } from 'crypto'
import { inflateRawSync } from 'zlib'

interface ZipRecord {
  /** Name bytes from the local header */
  fileName: Uint8Array
  fileNameStr: string
  dir: boolean
  unixPermissions: number | null
  compressionMethod: string
  crc32: number
  uncompressedSize: number
  decompressed: { compressedContent: Buffer }
}

interface ZipDirectory {
  files: ZipRecord[]
  centralDirRecords: number
  centralDirOffset: number
  centralDirRecordsOnThisDisk: number
  zip64?: boolean
  reader: { index: number, zero: number }
  isSignature: (index: number, signature: string) => boolean
  readBlockEndOfCentral: () => void
  load: (bytes: Buffer) => void
}

// JSZip's own parser, below `loadAsync`. `loadAsync` keys entries by a rewritten name, which hides duplicate,
// colliding and directory records, and it accepts a central directory that is missing some of its records.
const ZipEntries = require('jszip/lib/zipEntries') as new (options: { decodeFileName: (name: Uint8Array) => string }) => ZipDirectory
const crc32 = require('jszip/lib/crc32') as (bytes: Buffer) => number
const { resolve: resolveName } = require('jszip/lib/utils') as { resolve: (name: string) => string }
const signature = require('jszip/lib/signature') as { ZIP64_CENTRAL_DIRECTORY_LOCATOR: string }

const STORED = '\x00\x00'
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const byPath = (a: { path: string }, b: { path: string }) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)

/** Every central directory record in archive order, or an error when the directory does not hold what it declares. */
const readDirectory = (bytes: Buffer): Array<{ record: ZipRecord, centralName: Buffer }> => {
  const directory = new ZipEntries({ decodeFileName: name => Buffer.from(name).toString('utf8') })
  const readEnd = directory.readBlockEndOfCentral
  let literalCount: number | undefined
  directory.readBlockEndOfCentral = () => {
    const end = directory.reader.index - 4
    readEnd.call(directory)
    // JSZip looks for ZIP64 records exactly when a field holds its overflow marker. A writer may add them without
    // one, and without them a record count of 0xFFFF is an ordinary count, so decide by whether the locator is there.
    if (end >= 20 && directory.isSignature(end - 20, signature.ZIP64_CENTRAL_DIRECTORY_LOCATOR)) {
      directory.centralDirRecords = 0xFFFF
    } else if (directory.centralDirRecords === 0xFFFF) {
      literalCount = directory.centralDirRecords
      directory.centralDirRecords = 0
      directory.centralDirRecordsOnThisDisk = 0
    }
  }
  directory.load(bytes)
  const declared = literalCount ?? directory.centralDirRecords
  const found = directory.files.length
  // Without ZIP64 records the count is 16 bits wide, and some writers (JSZip included) let it wrap past 65535 entries.
  const wrapped = !directory.zip64 && found > 0xFFFF && found % 0x1_0000 === declared
  if (found !== declared && !wrapped) throw new Error(`Corrupted archive: central directory declares ${declared} records but contains ${found}`)
  const names = centralNames(bytes, directory.reader.zero + directory.centralDirOffset, found)
  return directory.files.map((record, index) => ({ record, centralName: names[index]! }))
}

/** The names as the central directory stores them. JSZip skips these and takes each name from the local header. */
const centralNames = (bytes: Buffer, start: number, count: number) => {
  const names: Buffer[] = []
  let offset = start
  for (let i = 0; i < count; i++) {
    if (offset + 46 > bytes.length || bytes.readUInt32LE(offset) !== 0x02_01_4B_50) throw new Error('Corrupted archive: cannot read the central directory names')
    const length = bytes.readUInt16LE(offset + 28)
    names.push(bytes.subarray(offset + 46, offset + 46 + length))
    offset += 46 + length + bytes.readUInt16LE(offset + 30) + bytes.readUInt16LE(offset + 32)
  }
  return names
}

/** Decompresses one record and verifies it against the size and CRC32 stored in the archive. */
const readRecord = (record: ZipRecord) => {
  const name = JSON.stringify(record.fileNameStr)
  const { compressedContent } = record.decompressed
  let bytes: Buffer
  try {
    bytes = record.compressionMethod === STORED ? compressedContent : inflateRawSync(compressedContent, { maxOutputLength: record.uncompressedSize + 1 })
  } catch (error) {
    throw new Error(`Corrupted archive: cannot decompress entry ${name}: ${error.message}`)
  }
  if (bytes.length !== record.uncompressedSize) throw new Error(`Corrupted archive: size mismatch in entry ${name}`)
  if (crc32(bytes) !== record.crc32) throw new Error(`Corrupted archive: CRC32 mismatch in entry ${name}`)
  return bytes
}

export interface ArchiveAnomaly {
  kind: 'duplicate-name' | 'colliding-name' | 'unsafe-name' | 'directory-with-data' | 'name-mismatch'
  /** The name JSZip-based extraction would use for these records */
  resolvedName: string
  /** Names as stored in the archive */
  paths: string[]
}

/** Inventory candidate names only; Java behavior and completeness cannot be inferred from filenames. */
export const inventoryArchive = async (bytes: Buffer, subject: string) => {
  if (!/^[\w-]+$/i.test(subject)) throw new Error('subject must contain only letters, digits, underscores or hyphens')
  const matches: Array<{ path: string, sha256: string }> = []
  const unsearchedNestedArchives: Array<{ path: string, sha256: string }> = []
  const anomalies: ArchiveAnomaly[] = []
  const namesByResolved = new Map<string, string[]>()

  // Every record is verified, one at a time so that file contents are not all retained in memory.
  for (const { record, centralName } of readDirectory(bytes)) {
    const path = record.fileNameStr
    const content = readRecord(record)
    const isDirectory = record.dir || Boolean((record.unixPermissions ?? 0) & 0x4000)
    const safeName = resolveName(path)
    const resolvedName = isDirectory && !safeName.endsWith('/') ? `${safeName}/` : safeName
    const sameName = namesByResolved.get(resolvedName)
    if (sameName) sameName.push(path)
    else namesByResolved.set(resolvedName, [path])
    if (safeName !== path) anomalies.push({ kind: 'unsafe-name', resolvedName, paths: [path] })

    // Tools differ in which of the two names they show, so both are searched and compared.
    const names = [path]
    const mismatched = !centralName.equals(Buffer.from(record.fileName))
    if (mismatched) {
      names.push(centralName.toString('utf8'))
      anomalies.push({ kind: 'name-mismatch', resolvedName, paths: [...names].sort() })
    }
    // An empty directory is skipped. When the names differ, the local directory flag counts only if the central name also ends in a slash, so a central file name is still matched.
    const centralIsDirectory = centralName.length > 0 && centralName[centralName.length - 1] === 0x2F
    if (isDirectory && content.length === 0 && (!mismatched || centralIsDirectory)) continue
    if (isDirectory && content.length > 0) anomalies.push({ kind: 'directory-with-data', resolvedName, paths: [path] })
    if (names.some(name => name.toLowerCase().includes(subject.toLowerCase()))) matches.push({ path, sha256: digest(content) })
    if (names.some(name => /\.(?:jar|zip)\/?$/i.test(name))) unsearchedNestedArchives.push({ path, sha256: digest(content) })
  }

  for (const [resolvedName, paths] of namesByResolved) {
    if (paths.length > 1) anomalies.push({ kind: new Set(paths).size === 1 ? 'duplicate-name' : 'colliding-name', resolvedName, paths: [...paths].sort() })
  }

  return {
    archiveSha256: digest(bytes),
    subject,
    matches: matches.sort(byPath),
    unsearchedNestedArchives: unsearchedNestedArchives.sort(byPath),
    anomalies,
    runtimeBehavior: 'unknown' as const,
    limitations: [
      'Filename matches are candidates, not a complete dependency list.',
      'Nested .jar and .zip entries are not searched; the ones found are listed in unsearchedNestedArchives.',
      'Java-generated models, animation, events and behavior require separate investigation and reference capture.',
    ],
  }
}
