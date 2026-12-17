export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadText(text: string, filename: string, type = 'text/plain'): void {
  downloadBlob(new Blob([text], { type }), filename)
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : decimals)} ${units[i]}`
}

/** "photo.final.png" -> "photo.final" */
export function baseName(filename: string): string {
  const dot = filename.lastIndexOf('.')
  return dot > 0 ? filename.slice(0, dot) : filename
}

/** Use for <FileDrop accept>. Some OS file pickers hide .heic under image/*, so list it explicitly. */
export const IMAGE_ACCEPT = 'image/*,.heic,.heif'

// --- HEIC / HEIF (iPhone photos) -------------------------------------------

const HEIF_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1'])

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length))
}

/** True for a HEIC/HEIF container. AVIF uses the same container but browsers decode it, so it is excluded. */
export function isHeifBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 16 || ascii(bytes, 4, 4) !== 'ftyp') return false
  const boxSize = Math.min(new DataView(bytes.buffer, bytes.byteOffset).getUint32(0), bytes.length)
  const brands = [ascii(bytes, 8, 4)]
  for (let i = 16; i + 4 <= boxSize; i += 4) brands.push(ascii(bytes, i, 4))
  if (brands.includes('avif') || brands.includes('avis')) return false
  return brands.some((b) => HEIF_BRANDS.has(b))
}

export async function isHeic(file: Blob): Promise<boolean> {
  return isHeifBytes(new Uint8Array(await file.slice(0, 128).arrayBuffer()))
}

/** Decoded copies of HEIC files, so a photo is decoded once even if several steps need it. */
const decoded = new WeakMap<Blob, Promise<Blob>>()

/**
 * Decode HEIC to PNG with a bundled libheif build (loaded on demand, runs in a local worker).
 * Nothing is sent over the network.
 */
export function decodeHeic(file: Blob): Promise<Blob> {
  let result = decoded.get(file)
  if (!result) {
    result = import('heic-to')
      .then(({ heicTo }) => heicTo({ blob: file, type: 'image/png' }))
      .catch(() => {
        decoded.delete(file)
        throw new Error('Could not decode this HEIC image.')
      })
    decoded.set(file, result)
  }
  return result
}

// --- Loading images ---------------------------------------------------------

function loadNative(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read this image.'))
    }
    img.src = url
  })
}

/**
 * Load any image the browser can decode, plus HEIC/HEIF from iPhones on every browser.
 * Safari decodes HEIC natively; elsewhere it is decoded locally with libheif.
 */
export async function loadImage(file: Blob): Promise<HTMLImageElement> {
  try {
    return await loadNative(file)
  } catch (err) {
    if (!(await isHeic(file))) throw err
    return loadNative(await decodeHeic(file))
  }
}

/** A blob the browser can show in <img>: the file itself, or a decoded copy for HEIC. */
export async function displayableImage(file: Blob): Promise<Blob> {
  if (!(await isHeic(file))) return file
  try {
    await loadNative(file)
    return file
  } catch {
    return decodeHeic(file)
  }
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export failed.'))), type, quality)
  })
}
