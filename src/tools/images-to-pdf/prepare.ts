/**
 * Turns each input into bytes pdf-lib can embed quickly.
 *
 * pdf-lib copies JPEG data as-is, but has to unpack and recompress PNG in JavaScript, which takes seconds for a
 * photo and can make the file many times larger. So photographic images are embedded as JPEG, while graphics,
 * screenshots and transparent images stay lossless.
 */
import { isHeifBytes, loadImage } from '@/lib/files'
import { jpegOrientation } from './orientation'

export interface Prepared {
  type: 'jpg' | 'png'
  bytes: Uint8Array
}

/** Below this, a PNG is flat graphics or a screenshot: small, fast to embed and worth keeping lossless. */
const PHOTO_BYTES_PER_PIXEL = 0.5

const toBytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer())

async function encode(bitmap: ImageBitmap, keepAlpha: boolean): Promise<Prepared> {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise<Prepared>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<Prepared>) => resolve(e.data)
      worker.onerror = () => reject(new Error('Could not convert the image.'))
      worker.postMessage({ bitmap, keepAlpha }, [bitmap])
    })
  } finally {
    worker.terminate()
  }
}

const redraw = async (file: Blob, keepAlpha: boolean) =>
  encode(await createImageBitmap(await loadImage(file)), keepAlpha)

async function convert(file: File): Promise<Prepared> {
  const bytes = await toBytes(file)
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    // Rotated phone photos carry an EXIF orientation that PDF viewers ignore: bake it in via canvas.
    return jpegOrientation(bytes) > 1 ? redraw(file, false) : { type: 'jpg', bytes }
  }
  // iPhone photos are opaque. loadImage reuses the decode already made for the thumbnail.
  if (isHeifBytes(bytes)) return redraw(file, false)

  if (bytes[0] === 0x89 && bytes[1] === 0x50) {
    const header = new DataView(bytes.buffer, bytes.byteOffset)
    const pixels = header.getUint32(16) * header.getUint32(20)
    if (bytes.length < pixels * PHOTO_BYTES_PER_PIXEL) return { type: 'png', bytes }
    const redrawn = await redraw(file, true)
    return redrawn.type === 'png' ? { type: 'png', bytes } : redrawn
  }
  return redraw(file, true)
}

const cache = new WeakMap<File, Promise<Prepared>>()
let queue: Promise<unknown> = Promise.resolve()

/** Converts once per file, one file at a time so many large photos do not exhaust memory. */
export function prepare(file: File): Promise<Prepared> {
  let result = cache.get(file)
  if (!result) {
    result = queue.then(() => convert(file))
    queue = result.catch(() => cache.delete(file))
    cache.set(file, result)
  }
  return result
}
