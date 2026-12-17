/** Median-cut color quantization. Works on a flat RGBA array (e.g. canvas ImageData.data). */

export interface PaletteColor {
  r: number
  g: number
  b: number
  hex: string
  /** Share of sampled pixels, 0-100. */
  percent: number
}

type Rgb = [number, number, number]

export function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

/** Black or white, whichever reads better on top of the given color. */
export function readableOn(r: number, g: number, b: number): string {
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luma > 150 ? '#000000' : '#ffffff'
}

export function extractPalette(rgba: Uint8ClampedArray, count: number): PaletteColor[] {
  const pixels: Rgb[] = []
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue // skip transparent pixels
    pixels.push([rgba[i], rgba[i + 1], rgba[i + 2]])
  }
  if (pixels.length === 0) return []
  const total = pixels.length

  let boxes: Rgb[][] = [pixels]
  while (boxes.length < count) {
    // Split the box with the most pixels that still has some color range.
    let target = -1
    let best = 1
    boxes.forEach((box, i) => {
      if (box.length > best && widestChannel(box).range > 0) {
        best = box.length
        target = i
      }
    })
    if (target === -1) break
    const box = boxes[target]
    const { channel } = widestChannel(box)
    box.sort((a, b) => a[channel] - b[channel])
    const mid = Math.floor(box.length / 2)
    boxes = [...boxes.slice(0, target), box.slice(0, mid), box.slice(mid), ...boxes.slice(target + 1)]
  }

  return boxes
    .filter((box) => box.length > 0)
    .map((box) => {
      let r = 0
      let g = 0
      let b = 0
      for (const p of box) {
        r += p[0]
        g += p[1]
        b += p[2]
      }
      const n = box.length
      const rr = Math.round(r / n)
      const gg = Math.round(g / n)
      const bb = Math.round(b / n)
      return { r: rr, g: gg, b: bb, hex: toHex(rr, gg, bb), percent: (n / total) * 100 }
    })
    .sort((a, b) => b.percent - a.percent)
}

function widestChannel(box: Rgb[]): { channel: 0 | 1 | 2; range: number } {
  const min = [255, 255, 255]
  const max = [0, 0, 0]
  for (const p of box) {
    for (let c = 0; c < 3; c++) {
      if (p[c] < min[c]) min[c] = p[c]
      if (p[c] > max[c]) max[c] = p[c]
    }
  }
  const ranges = [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
  const channel = ranges[0] >= ranges[1] && ranges[0] >= ranges[2] ? 0 : ranges[1] >= ranges[2] ? 1 : 2
  return { channel, range: ranges[channel] }
}
