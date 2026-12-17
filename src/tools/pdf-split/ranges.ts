export type RangeResult = { pages: number[]; error?: undefined } | { pages?: undefined; error: string }

/**
 * Parse "1-3,5,8-10" into zero-based page indices, keeping the order given.
 * Page numbers are 1-based in the input.
 */
export function parseRanges(input: string, pageCount: number): RangeResult {
  const text = input.trim()
  if (!text) return { error: 'Enter the pages to extract, for example 1-3,5,8-10.' }

  const pages: number[] = []
  for (const raw of text.split(',')) {
    const part = raw.trim()
    if (!part) return { error: 'Remove the extra comma.' }
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part)
    if (!match) return { error: `"${part}" is not a valid page or range.` }
    const from = Number(match[1])
    const to = match[2] === undefined ? from : Number(match[2])
    if (from < 1 || to < 1) return { error: 'Page numbers start at 1.' }
    if (from > to) return { error: `Range "${part}" is backwards. Use ${to}-${from}.` }
    if (to > pageCount) {
      return { error: `Page ${to} does not exist. This PDF has ${pageCount} page${pageCount === 1 ? '' : 's'}.` }
    }
    for (let p = from; p <= to; p++) pages.push(p - 1)
  }
  return { pages }
}
