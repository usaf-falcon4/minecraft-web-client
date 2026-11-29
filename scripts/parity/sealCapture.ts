// Seals a reference capture (R2). A capture is accepted only when it is marked complete, every listed page
// can be read, and every page's bytes match its recorded SHA-256. Sealing only reads; it never writes a source
// and never repairs a capture. The seal digest binds the capture's identity to its page digests.

import { createHash } from 'node:crypto'
import type { Capture } from '../../src/parity/contracts'

export type SealedCapture = { digest: string; fixtureIds: string[] }

export type CaptureByteReader = (path: string) => Promise<Uint8Array>

const sha256 = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex')

export async function sealCapture (capture: Capture, readBytes: CaptureByteReader): Promise<SealedCapture> {
  if (capture.schema !== 1) throw new Error('unsupported-schema')
  if (!capture.complete) throw new Error('incomplete-capture')

  const paths = Object.keys(capture.files).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  for (const path of paths) {
    let bytes: Uint8Array
    try {
      bytes = await readBytes(path)
    } catch {
      throw new Error(`incomplete-capture:${path}`)
    }
    if (sha256(bytes) !== capture.files[path]) throw new Error(`digest-mismatch:${path}`)
  }

  const identity = JSON.stringify({
    source: capture.source,
    sourceDigest: capture.sourceDigest,
    configDigest: capture.configDigest,
    files: Object.fromEntries(paths.map(path => [path, capture.files[path]])),
  })
  return {
    digest: sha256(identity),
    fixtureIds: Object.keys(capture.observations).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
  }
}
