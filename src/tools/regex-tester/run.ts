export const MAX_MATCHES = 2000

export interface MatchInfo {
  index: number
  text: string
  groups: Array<string | undefined>
  named: Array<[string, string | undefined]>
}

export function runRegex(pattern: string, flags: string, text: string): { matches: MatchInfo[]; truncated: boolean } {
  const re = new RegExp(pattern, flags)
  const repeat = flags.includes('g') || flags.includes('y')
  const matches: MatchInfo[] = []
  let truncated = false

  while (true) {
    const m = re.exec(text)
    if (!m) break
    matches.push({
      index: m.index,
      text: m[0],
      groups: m.slice(1),
      named: m.groups ? Object.entries(m.groups) : [],
    })
    if (!repeat) break
    if (matches.length >= MAX_MATCHES) {
      truncated = true
      break
    }
    // Zero-length match: step forward so the loop can never get stuck.
    if (m[0] === '') {
      const cp = flags.includes('u') ? text.codePointAt(re.lastIndex) : undefined
      re.lastIndex += cp !== undefined && cp > 0xffff ? 2 : 1
      if (re.lastIndex > text.length) break
    }
  }
  return { matches, truncated }
}
