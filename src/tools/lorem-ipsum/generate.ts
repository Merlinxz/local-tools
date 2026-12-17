import { LOREM_START, WORDS } from './words'

export type Unit = 'paragraphs' | 'sentences' | 'words'
export type OutputFormat = 'text' | 'html'

export const LIMITS: Record<Unit, number> = { paragraphs: 50, sentences: 200, words: 5000 }

function rand(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1))
}

function pickWord(prev?: string): string {
  let w = WORDS[rand(0, WORDS.length - 1)]
  while (w === prev) w = WORDS[rand(0, WORDS.length - 1)]
  return w
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function makeWords(count: number, startWithLorem: boolean): string[] {
  const out: string[] = startWithLorem ? LOREM_START.slice(0, Math.min(count, LOREM_START.length)) : []
  while (out.length < count) out.push(pickWord(out[out.length - 1]))
  return out
}

function makeSentence(startWithLorem: boolean): string {
  const length = rand(7, 16)
  const words = makeWords(length, startWithLorem)
  // Sprinkle in one or two commas for a natural rhythm.
  if (startWithLorem) {
    words[4] += ',' // "Lorem ipsum dolor sit amet, consectetur ..."
  } else if (length > 9) {
    const at = rand(3, length - 4)
    words[at] += ','
    if (length > 13) words[Math.min(length - 3, at + rand(3, 4))] += ','
  }
  return `${capitalize(words.join(' '))}.`
}

function makeParagraph(startWithLorem: boolean): string {
  const count = rand(4, 7)
  return Array.from({ length: count }, (_, i) => makeSentence(startWithLorem && i === 0)).join(' ')
}

/** `_nonce` is unused; callers pass it so a memo re-runs on "Regenerate". */
export function generate(unit: Unit, count: number, startWithLorem: boolean, format: OutputFormat, _nonce = 0): string {
  const n = Math.min(LIMITS[unit], Math.max(1, count))
  let blocks: string[]
  if (unit === 'paragraphs') {
    blocks = Array.from({ length: n }, (_, i) => makeParagraph(startWithLorem && i === 0))
  } else if (unit === 'sentences') {
    blocks = [Array.from({ length: n }, (_, i) => makeSentence(startWithLorem && i === 0)).join(' ')]
  } else {
    blocks = [`${capitalize(makeWords(n, startWithLorem).join(' '))}.`]
  }
  return format === 'html' ? blocks.map((b) => `<p>${b}</p>`).join('\n') : blocks.join('\n\n')
}
