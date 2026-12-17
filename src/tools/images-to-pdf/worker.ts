/**
 * Encodes a decoded image off the main thread. On the page, canvas encoding waits for the browser to be idle,
 * which adds seconds while something is animating or the tab is in the background.
 */
import type { Prepared } from './prepare'

const JPEG_QUALITY = 0.92

function hasTransparency(ctx: OffscreenCanvasRenderingContext2D, width: number, height: number): boolean {
  const { data } = ctx.getImageData(0, 0, width, height)
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] !== 255) return true
  }
  return false
}

self.onmessage = async (e: MessageEvent<{ bitmap: ImageBitmap; keepAlpha: boolean }>) => {
  const { bitmap, keepAlpha } = e.data
  const { width, height } = bitmap
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()

  const transparent = keepAlpha && hasTransparency(ctx, width, height)
  if (!transparent) {
    // Paint white behind the picture: JPEG has no transparency.
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
  }

  const blob = await canvas.convertToBlob({ type: transparent ? 'image/png' : 'image/jpeg', quality: JPEG_QUALITY })
  const result: Prepared = { type: transparent ? 'png' : 'jpg', bytes: new Uint8Array(await blob.arrayBuffer()) }
  self.postMessage(result)
}
