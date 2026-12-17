export type UuidVersion = 'v4' | 'v7'

export interface FormatOptions {
  uppercase: boolean
  noHyphens: boolean
  braces: boolean
}

function bytesToUuid(bytes: Uint8Array): string {
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/**
 * Generate UUID v7 values per RFC 9562 section 5.7:
 * 48-bit big-endian unix ms timestamp, version 7, 12-bit rand_a, variant 10, 62-bit rand_b.
 * Within one batch rand_a is used as a counter (RFC 9562 method 1) so values sort in creation order.
 */
export function generateV7Batch(count: number, now = Date.now()): string[] {
  const out: string[] = []
  let ts = now
  const seed = new Uint16Array(1)
  crypto.getRandomValues(seed)
  let seq = seed[0] & 0x7ff // leave headroom so the counter rarely overflows
  for (let n = 0; n < count; n++) {
    if (n > 0) {
      seq++
      if (seq > 0xfff) {
        ts++
        seq = 0
      }
    }
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    // 48-bit timestamp (Number is exact up to 2^53).
    let t = ts
    for (let i = 5; i >= 0; i--) {
      bytes[i] = t % 256
      t = Math.floor(t / 256)
    }
    bytes[6] = 0x70 | (seq >> 8)
    bytes[7] = seq & 0xff
    bytes[8] = 0x80 | (bytes[8] & 0x3f)
    out.push(bytesToUuid(bytes))
  }
  return out
}

/** `_nonce` is unused; callers pass it so a memo re-runs on "Regenerate". */
export function generateBatch(version: UuidVersion, count: number, _nonce = 0): string[] {
  if (version === 'v7') return generateV7Batch(count)
  return Array.from({ length: count }, () => crypto.randomUUID())
}

export function formatUuid(uuid: string, opts: FormatOptions): string {
  let s = uuid
  if (opts.noHyphens) s = s.replace(/-/g, '')
  if (opts.uppercase) s = s.toUpperCase()
  return opts.braces ? `{${s}}` : s
}

export interface Inspection {
  valid: boolean
  message: string
  version?: number
  variant?: string
  timestamp?: Date
}

export function inspectUuid(input: string): Inspection {
  let s = input.trim()
  if (!s) return { valid: false, message: '' }
  s = s.replace(/^urn:uuid:/i, '').replace(/^\{(.*)\}$/, '$1')
  const hex = s.replace(/-/g, '')
  if (!/^[0-9a-f]{32}$/i.test(hex)) return { valid: false, message: 'Not a valid UUID (expected 32 hex digits).' }
  if (s.includes('-') && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) {
    return { valid: false, message: 'Hyphens are in the wrong places.' }
  }
  if (/^0{32}$/.test(hex)) return { valid: true, message: 'Nil UUID (all zeros).', variant: 'Nil' }
  if (/^f{32}$/i.test(hex)) return { valid: true, message: 'Max UUID (all ones).', variant: 'Max' }

  const version = Number.parseInt(hex[12], 16)
  const v = Number.parseInt(hex[16], 16)
  const variant =
    (v & 0x8) === 0 ? 'NCS (reserved)' : (v & 0xc) === 0x8 ? 'RFC 9562' : (v & 0xe) === 0xc ? 'Microsoft (reserved)' : 'Future (reserved)'
  const result: Inspection = { valid: true, message: 'Valid UUID.', version, variant }
  if (version === 7) result.timestamp = new Date(Number.parseInt(hex.slice(0, 12), 16))
  return result
}
