import type { ImageInfo } from './schema'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])

/** Reads width/height/bitDepth/colorType from the IHDR chunk. Returns undefined when the bytes are not a PNG. */
export const readPngHeader = (data: Buffer): ImageInfo | undefined => {
  if (data.length < 33 || !data.subarray(0, 8).equals(PNG_SIGNATURE)) return undefined
  if (data.toString('ascii', 12, 16) !== 'IHDR') return undefined
  return {
    width: data.readUInt32BE(16),
    height: data.readUInt32BE(20),
    bitDepth: data.readUInt8(24),
    colorType: data.readUInt8(25),
  }
}
