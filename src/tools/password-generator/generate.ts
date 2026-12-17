export const SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>?/',
} as const

export type SetName = keyof typeof SETS

export interface Options {
  length: number
  lower: boolean
  upper: boolean
  digits: boolean
  symbols: boolean
  noAmbiguous: boolean
  quantity: number
}

const AMBIGUOUS = /[Il1O0]/g

/** Uniform random integer in [0, max) using rejection sampling (no modulo bias). */
export function randomInt(max: number): number {
  const range = 0x100000000
  const limit = range - (range % max)
  const buf = new Uint32Array(1)
  do {
    crypto.getRandomValues(buf)
  } while (buf[0] >= limit)
  return buf[0] % max
}

export function activeSets(opts: Options): string[] {
  const names: SetName[] = ['lower', 'upper', 'digits', 'symbols']
  return names
    .filter((n) => opts[n])
    .map((n) => (opts.noAmbiguous ? SETS[n].replace(AMBIGUOUS, '') : SETS[n]))
    .filter((s) => s.length > 0)
}

export function poolSize(opts: Options): number {
  return activeSets(opts).join('').length
}

export function generateOne(opts: Options): string {
  const sets = activeSets(opts)
  const pool = sets.join('')
  if (!pool) return ''
  const chars: string[] = []
  // Guarantee at least one character from every selected set (when the length allows it).
  if (opts.length >= sets.length) {
    for (const s of sets) chars.push(s[randomInt(s.length)])
  }
  while (chars.length < opts.length) chars.push(pool[randomInt(pool.length)])
  // Fisher-Yates shuffle so the guaranteed characters are not always first.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

/** `_nonce` is unused; callers pass it so a memo re-runs on "Regenerate". */
export function generateMany(opts: Options, _nonce = 0): string[] {
  return Array.from({ length: opts.quantity }, () => generateOne(opts))
}

export function entropyBits(opts: Options): number {
  const size = poolSize(opts)
  return size > 1 ? opts.length * Math.log2(size) : 0
}

export function strengthLabel(bits: number): { label: string; level: number } {
  if (bits < 28) return { label: 'Very weak', level: 1 }
  if (bits < 36) return { label: 'Weak', level: 2 }
  if (bits < 60) return { label: 'Fair', level: 3 }
  if (bits < 90) return { label: 'Strong', level: 4 }
  return { label: 'Very strong', level: 5 }
}
