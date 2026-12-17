export interface RGB {
  r: number
  g: number
  b: number
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** Parse HEX (#rgb / #rrggbb), rgb(r, g, b) or hsl(h, s%, l%). Returns null if not recognised. */
export function parseColor(input: string): RGB | null {
  const s = input.trim()
  if (!s) return null

  const hex = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    let h = hex[1]
    if (h.length === 3) h = [...h].map((c) => c + c).join('')
    const n = Number.parseInt(h, 16)
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
  }

  const num = '(-?\\d+(?:\\.\\d+)?)'
  const alpha = '(?:\\s*[,/]\\s*[\\d.]+%?)?'

  const hsl = s.match(new RegExp(`^(?:hsla?\\()?\\s*${num}(?:deg)?\\s*[,\\s]\\s*${num}%\\s*[,\\s]\\s*${num}%${alpha}\\s*\\)?$`, 'i'))
  if (hsl) {
    const [h, sat, l] = [Number(hsl[1]), Number(hsl[2]), Number(hsl[3])]
    if (sat > 100 || l > 100 || sat < 0 || l < 0) return null
    return hslToRgb(h, sat, l)
  }

  const rgb = s.match(new RegExp(`^(?:rgba?\\()?\\s*${num}\\s*[,\\s]\\s*${num}\\s*[,\\s]\\s*${num}${alpha}\\s*\\)?$`, 'i'))
  if (rgb) {
    const [r, g, b] = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
    if ([r, g, b].some((v) => v < 0 || v > 255)) return null
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b) }
  }
  return null
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  const hue = ((h % 360) + 360) % 360
  const sat = s / 100
  const lig = l / 100
  const k = (n: number) => (n + hue / 30) % 12
  const a = sat * Math.min(lig, 1 - lig)
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) }
}

export function toHex({ r, g, b }: RGB): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

export function toHsl({ r, g, b }: RGB): { h: number; s: number; l: number } {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255]
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min
  const l = (max + min) / 2
  let h = 0
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  return { h, s: s * 100, l: l * 100 }
}

export function toHsv({ r, g, b }: RGB): { h: number; s: number; v: number } {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255]
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const { h } = toHsl({ r, g, b })
  return { h, s: max === 0 ? 0 : ((max - min) / max) * 100, v: max * 100 }
}

export function toCmyk({ r, g, b }: RGB): { c: number; m: number; y: number; k: number } {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255]
  const k = 1 - Math.max(rn, gn, bn)
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 }
  return {
    c: ((1 - rn - k) / (1 - k)) * 100,
    m: ((1 - gn - k) / (1 - k)) * 100,
    y: ((1 - bn - k) / (1 - k)) * 100,
    k: k * 100,
  }
}

const linear = (c: number) => {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

export function toOklch({ r, g, b }: RGB): { l: number; c: number; h: number } {
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const c = Math.hypot(A, B)
  let h = (Math.atan2(B, A) * 180) / Math.PI
  if (h < 0) h += 360
  return { l: L, c, h: c < 0.0001 ? 0 : h }
}

export function luminance({ r, g, b }: RGB): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

export function contrastRatio(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Mix a color toward a target (white or black). amount is 0..1. */
export function mix(from: RGB, to: RGB, amount: number): RGB {
  const f = (a: number, b: number) => clamp(Math.round(a + (b - a) * amount), 0, 255)
  return { r: f(from.r, to.r), g: f(from.g, to.g), b: f(from.b, to.b) }
}

const round = (n: number, d = 0) => {
  const p = 10 ** d
  return Math.round(n * p) / p
}

export function formatAll(rgb: RGB) {
  const hsl = toHsl(rgb)
  const hsv = toHsv(rgb)
  const cmyk = toCmyk(rgb)
  const ok = toOklch(rgb)
  return {
    hex: toHex(rgb),
    rgb: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
    hsl: `hsl(${round(hsl.h)}, ${round(hsl.s)}%, ${round(hsl.l)}%)`,
    hsv: `hsv(${round(hsv.h)}, ${round(hsv.s)}%, ${round(hsv.v)}%)`,
    cmyk: `cmyk(${round(cmyk.c)}%, ${round(cmyk.m)}%, ${round(cmyk.y)}%, ${round(cmyk.k)}%)`,
    oklch: `oklch(${round(ok.l * 100, 2)}% ${round(ok.c, 3)} ${round(ok.h, 2)})`,
  }
}
