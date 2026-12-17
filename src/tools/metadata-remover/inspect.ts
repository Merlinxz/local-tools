/** Small dependency-free metadata inspector for JPEG, PNG, WebP and HEIC. */

import { isHeifBytes } from '@/lib/files'

export type ImageKind = 'jpeg' | 'png' | 'webp' | 'heic'

export interface Tag {
  name: string
  value: string
}

export interface Gps {
  lat: number
  lon: number
}

export interface MetadataReport {
  kind: ImageKind
  hasExif: boolean
  hasXmp: boolean
  hasIcc: boolean
  hasIptc: boolean
  hasText: boolean
  /** Readable EXIF tags (JPEG only). */
  tags: Tag[]
  /** True when GPS tags exist in the EXIF block (JPEG only parses coordinates). */
  hasGps: boolean
  gps: Gps | null
}

export function sniffKind(bytes: Uint8Array): ImageKind | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png'
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp'
  if (isHeifBytes(bytes)) return 'heic'
  return null
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let out = ''
  for (let i = start; i < Math.min(bytes.length, start + length); i++) out += String.fromCharCode(bytes[i])
  return out
}

// --- TIFF / EXIF ---------------------------------------------------------

const IFD0_TAGS: Record<number, string> = {
  0x010e: 'Image description',
  0x010f: 'Camera make',
  0x0110: 'Camera model',
  0x0112: 'Orientation',
  0x0131: 'Software',
  0x0132: 'Date modified',
  0x013b: 'Artist',
  0x8298: 'Copyright',
}

const EXIF_TAGS: Record<number, string> = {
  0x9003: 'Date taken',
  0xa430: 'Camera owner',
  0xa431: 'Body serial number',
  0xa434: 'Lens model',
  0xa435: 'Lens serial number',
  0x829a: 'Exposure time',
  0x829d: 'F-number',
  0x8827: 'ISO',
  0x920a: 'Focal length',
}

const TYPE_SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 }

interface Entry {
  tag: number
  type: number
  count: number
  /** Absolute offset of the value bytes inside the TIFF block. */
  valueAt: number
}

class Tiff {
  private view: DataView
  private little: boolean

  constructor(bytes: Uint8Array, start: number, end: number) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset + start, end - start)
    this.little = this.view.getUint16(0) === 0x4949
    if (this.view.getUint16(2, this.little) !== 42) throw new Error('Not TIFF')
  }

  firstIfd(): number {
    return this.view.getUint32(4, this.little)
  }

  entries(ifd: number): Entry[] {
    const count = this.view.getUint16(ifd, this.little)
    const out: Entry[] = []
    for (let i = 0; i < Math.min(count, 512); i++) {
      const at = ifd + 2 + i * 12
      const type = this.view.getUint16(at + 2, this.little)
      const n = this.view.getUint32(at + 4, this.little)
      const size = (TYPE_SIZE[type] ?? 1) * n
      out.push({
        tag: this.view.getUint16(at, this.little),
        type,
        count: n,
        valueAt: size > 4 ? this.view.getUint32(at + 8, this.little) : at + 8,
      })
    }
    return out
  }

  long(e: Entry): number {
    return e.type === 3 ? this.view.getUint16(e.valueAt, this.little) : this.view.getUint32(e.valueAt, this.little)
  }

  text(e: Entry): string {
    let out = ''
    for (let i = 0; i < Math.min(e.count, 256); i++) {
      const c = this.view.getUint8(e.valueAt + i)
      if (c === 0) break
      out += String.fromCharCode(c)
    }
    return out.trim()
  }

  rational(e: Entry, index = 0): number {
    const at = e.valueAt + index * 8
    const num = this.view.getUint32(at, this.little)
    const den = this.view.getUint32(at + 4, this.little)
    return den === 0 ? 0 : num / den
  }
}

function describe(t: Tiff, e: Entry): string | null {
  if (e.type === 2) return t.text(e) || null
  if (e.type === 3 || e.type === 4) return String(t.long(e))
  if (e.type === 5 && e.count >= 1) {
    const r = t.rational(e)
    return Number.isInteger(r) ? String(r) : r.toFixed(3).replace(/0+$/, '')
  }
  return null
}

function readGps(t: Tiff, ifd: number): Gps | null {
  const entries = t.entries(ifd)
  const find = (tag: number) => entries.find((e) => e.tag === tag)
  const latRef = find(1)
  const lat = find(2)
  const lonRef = find(3)
  const lon = find(4)
  if (!lat || !lon || lat.count < 3 || lon.count < 3) return null
  const dms = (e: Entry) => t.rational(e, 0) + t.rational(e, 1) / 60 + t.rational(e, 2) / 3600
  const latSign = latRef && t.text(latRef).toUpperCase().startsWith('S') ? -1 : 1
  const lonSign = lonRef && t.text(lonRef).toUpperCase().startsWith('W') ? -1 : 1
  return { lat: latSign * dms(lat), lon: lonSign * dms(lon) }
}

interface ExifResult {
  tags: Tag[]
  hasGps: boolean
  gps: Gps | null
}

function parseExif(bytes: Uint8Array, start: number, end: number): ExifResult {
  const result: ExifResult = { tags: [], hasGps: false, gps: null }
  try {
    const t = new Tiff(bytes, start, end)
    const ifd0 = t.entries(t.firstIfd())
    let exifPtr = 0
    let gpsPtr = 0
    for (const e of ifd0) {
      if (e.tag === 0x8769) exifPtr = t.long(e)
      else if (e.tag === 0x8825) gpsPtr = t.long(e)
      else if (IFD0_TAGS[e.tag]) {
        const value = describe(t, e)
        if (value) result.tags.push({ name: IFD0_TAGS[e.tag], value })
      }
    }
    if (exifPtr) {
      for (const e of t.entries(exifPtr)) {
        if (EXIF_TAGS[e.tag]) {
          const value = describe(t, e)
          if (value) result.tags.push({ name: EXIF_TAGS[e.tag], value })
        }
      }
    }
    if (gpsPtr) {
      result.hasGps = true
      result.gps = readGps(t, gpsPtr)
    }
  } catch {
    // Truncated or malformed EXIF: report what we managed to read.
  }
  return result
}

// --- Containers ----------------------------------------------------------

const EMPTY: Omit<MetadataReport, 'kind'> = {
  hasExif: false,
  hasXmp: false,
  hasIcc: false,
  hasIptc: false,
  hasText: false,
  tags: [],
  hasGps: false,
  gps: null,
}

function inspectJpeg(bytes: Uint8Array): MetadataReport {
  const report: MetadataReport = { kind: 'jpeg', ...EMPTY, tags: [] }
  let pos = 2
  while (pos + 4 <= bytes.length) {
    if (bytes[pos] !== 0xff) break
    const marker = bytes[pos + 1]
    if (marker === 0xff) {
      pos++
      continue
    }
    if (marker === 0xda || marker === 0xd9) break // start of scan / end of image
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      pos += 2
      continue
    }
    const length = (bytes[pos + 2] << 8) | bytes[pos + 3]
    const dataStart = pos + 4
    const dataEnd = Math.min(bytes.length, pos + 2 + length)
    if (marker === 0xe1) {
      if (ascii(bytes, dataStart, 6) === 'Exif\0\0') {
        report.hasExif = true
        const exif = parseExif(bytes, dataStart + 6, dataEnd)
        report.tags.push(...exif.tags)
        report.hasGps = report.hasGps || exif.hasGps
        report.gps = report.gps ?? exif.gps
      } else if (ascii(bytes, dataStart, 28).startsWith('http://ns.adobe.com/xap/1.0/')) {
        report.hasXmp = true
      }
    } else if (marker === 0xe2 && ascii(bytes, dataStart, 11) === 'ICC_PROFILE') {
      report.hasIcc = true
    } else if (marker === 0xed && ascii(bytes, dataStart, 13).startsWith('Photoshop 3.0')) {
      report.hasIptc = true
    } else if (marker === 0xfe) {
      report.hasText = true
    }
    pos = pos + 2 + length
  }
  return report
}

function inspectPng(bytes: Uint8Array): MetadataReport {
  const report: MetadataReport = { kind: 'png', ...EMPTY, tags: [] }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let pos = 8
  while (pos + 8 <= bytes.length) {
    const length = view.getUint32(pos)
    const type = ascii(bytes, pos + 4, 4)
    if (type === 'eXIf') report.hasExif = true
    else if (type === 'iCCP') report.hasIcc = true
    else if (type === 'tEXt' || type === 'zTXt' || type === 'tIME') report.hasText = true
    else if (type === 'iTXt') {
      if (ascii(bytes, pos + 8, 17) === 'XML:com.adobe.xmp') report.hasXmp = true
      else report.hasText = true
    } else if (type === 'IEND') break
    pos += 12 + length
  }
  return report
}

function inspectWebp(bytes: Uint8Array): MetadataReport {
  const report: MetadataReport = { kind: 'webp', ...EMPTY, tags: [] }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let pos = 12
  while (pos + 8 <= bytes.length) {
    const type = ascii(bytes, pos, 4)
    const length = view.getUint32(pos + 4, true)
    if (type === 'EXIF') {
      report.hasExif = true
      // Some encoders prefix the TIFF block with "Exif\0\0".
      let start = pos + 8
      if (ascii(bytes, start, 6) === 'Exif\0\0') start += 6
      const exif = parseExif(bytes, start, Math.min(bytes.length, pos + 8 + length))
      report.tags.push(...exif.tags)
      report.hasGps = exif.hasGps
      report.gps = exif.gps
    } else if (type === 'XMP ') report.hasXmp = true
    else if (type === 'ICCP') report.hasIcc = true
    pos += 8 + length + (length % 2)
  }
  return report
}

function indexOfBytes(bytes: Uint8Array, pattern: string, from = 0): number {
  const first = pattern.charCodeAt(0)
  for (let i = bytes.indexOf(first, from); i !== -1; i = bytes.indexOf(first, i + 1)) {
    let match = true
    for (let j = 1; j < pattern.length; j++) {
      if (bytes[i + j] !== pattern.charCodeAt(j)) {
        match = false
        break
      }
    }
    if (match) return i
  }
  return -1
}

/**
 * HEIC (iPhone) stores EXIF as an item whose data is "Exif\0\0" + a TIFF block. Instead of walking the
 * ISOBMFF item tables, look for that exact header, which is specific enough not to occur by chance.
 */
function inspectHeic(bytes: Uint8Array): MetadataReport {
  const report: MetadataReport = { kind: 'heic', ...EMPTY, tags: [] }
  for (const header of ['Exif\0\0MM\0*', 'Exif\0\0II*\0']) {
    const at = indexOfBytes(bytes, header)
    if (at === -1) continue
    report.hasExif = true
    const start = at + 6
    const exif = parseExif(bytes, start, Math.min(bytes.length, start + 0x10000))
    report.tags.push(...exif.tags)
    report.hasGps = exif.hasGps
    report.gps = exif.gps
    break
  }
  report.hasIcc = indexOfBytes(bytes, 'colrprof') !== -1
  report.hasXmp = indexOfBytes(bytes, '<x:xmpmeta') !== -1
  return report
}

export async function inspectImage(file: Blob): Promise<MetadataReport | null> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const kind = sniffKind(bytes)
  if (kind === 'jpeg') return inspectJpeg(bytes)
  if (kind === 'png') return inspectPng(bytes)
  if (kind === 'webp') return inspectWebp(bytes)
  if (kind === 'heic') return inspectHeic(bytes)
  return null
}

/**
 * True if anything that can identify a person, place or device remains. Color profiles are ignored:
 * they hold no personal data, and browsers add a standard sRGB profile to every JPEG they encode.
 */
export function hasPersonalMetadata(r: MetadataReport): boolean {
  return r.hasExif || r.hasXmp || r.hasIptc || r.hasText
}
