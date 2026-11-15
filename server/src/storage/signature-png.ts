import { inflateSync } from 'node:zlib'
import { badRequest } from '../http/errors'

const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const MAX_DECODED_BYTES = 64 * 1024 * 1024

function invalid(message = 'The uploaded signature is not a valid PNG image.') {
  return badRequest(message, 'file')
}

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function paeth(left: number, up: number, upperLeft: number): number {
  const estimate = left + up - upperLeft
  const leftDistance = Math.abs(estimate - left)
  const upDistance = Math.abs(estimate - up)
  const diagonalDistance = Math.abs(estimate - upperLeft)
  return leftDistance <= upDistance && leftDistance <= diagonalDistance
    ? left
    : upDistance <= diagonalDistance
      ? up
      : upperLeft
}

/** Validate and inspect the exact PNG subset emitted by browser canvases:
 * non-interlaced, 8-bit RGB/RGBA. Decoding scanlines rejects both transparent
 * and uniformly painted blank images instead of trusting a MIME label or a
 * non-empty byte stream. Unsupported encodings fail closed rather than being
 * stored as unverified signature evidence. */
export function assertSignaturePng(bytes: Buffer): void {
  if (bytes.length < 45 || !bytes.subarray(0, 8).equals(PNG_MAGIC)) throw invalid()

  let offset = 8
  let header: {
    width: number
    height: number
    bitDepth: number
    colorType: number
    compression: number
    filter: number
    interlace: number
  } | null = null
  const compressed: Buffer[] = []
  let ended = false

  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset)
    const end = offset + 12 + length
    if (end > bytes.length) throw invalid()
    const type = bytes.toString('ascii', offset + 4, offset + 8)
    const dataStart = offset + 8
    const dataEnd = dataStart + length
    const expectedCrc = bytes.readUInt32BE(dataEnd)
    if (crc32(bytes.subarray(offset + 4, dataEnd)) !== expectedCrc) throw invalid()

    if (type === 'IHDR') {
      if (offset !== 8 || length !== 13 || header) throw invalid()
      header = {
        width: bytes.readUInt32BE(dataStart),
        height: bytes.readUInt32BE(dataStart + 4),
        bitDepth: bytes[dataStart + 8]!,
        colorType: bytes[dataStart + 9]!,
        compression: bytes[dataStart + 10]!,
        filter: bytes[dataStart + 11]!,
        interlace: bytes[dataStart + 12]!,
      }
    } else if (type === 'IDAT') {
      if (!header || length === 0) throw invalid()
      compressed.push(bytes.subarray(dataStart, dataEnd))
    } else if (type === 'IEND') {
      if (length !== 0 || !header || compressed.length === 0) throw invalid()
      ended = true
      offset = end
      break
    }
    offset = end
  }

  if (!ended || offset !== bytes.length || !header) throw invalid()
  const { width, height, bitDepth, colorType, compression, filter, interlace } = header
  if (
    width === 0 || height === 0 || bitDepth !== 8 || (colorType !== 2 && colorType !== 6) ||
    compression !== 0 || filter !== 0 || interlace !== 0
  ) {
    throw invalid('The signature PNG must be a non-interlaced, 8-bit RGB or RGBA image.')
  }

  const bytesPerPixel = colorType === 6 ? 4 : 3
  const rowBytes = width * bytesPerPixel
  const expectedBytes = height * (rowBytes + 1)
  if (!Number.isSafeInteger(expectedBytes) || expectedBytes > MAX_DECODED_BYTES) {
    throw invalid('The signature PNG dimensions are too large.')
  }

  let inflated: Buffer
  try {
    inflated = inflateSync(Buffer.concat(compressed), { maxOutputLength: expectedBytes })
  } catch {
    throw invalid()
  }
  if (inflated.length !== expectedBytes) throw invalid()

  const pixels = Buffer.alloc(height * rowBytes)
  for (let row = 0; row < height; row += 1) {
    const filterType = inflated[row * (rowBytes + 1)]!
    if (filterType > 4) throw invalid()
    const source = row * (rowBytes + 1) + 1
    const output = row * rowBytes
    for (let column = 0; column < rowBytes; column += 1) {
      const left = column >= bytesPerPixel ? pixels[output + column - bytesPerPixel]! : 0
      const up = row > 0 ? pixels[output - rowBytes + column]! : 0
      const upperLeft = row > 0 && column >= bytesPerPixel ? pixels[output - rowBytes + column - bytesPerPixel]! : 0
      const predictor = filterType === 0
        ? 0
        : filterType === 1
          ? left
          : filterType === 2
            ? up
            : filterType === 3
              ? Math.floor((left + up) / 2)
              : paeth(left, up, upperLeft)
      pixels[output + column] = (inflated[source + column]! + predictor) & 0xff
    }
  }

  for (let index = bytesPerPixel; index < pixels.length; index += 1) {
    if (pixels[index] !== pixels[index % bytesPerPixel]) return
  }
  throw badRequest('The uploaded signature image is blank.', 'file')
}
