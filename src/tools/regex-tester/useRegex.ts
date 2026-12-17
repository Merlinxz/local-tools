import { useEffect, useState } from 'react'
import type { MatchInfo } from './run'

const TIMEOUT_MS = 2000

export interface RegexResult {
  /** The text the matches belong to (may lag one keystroke behind). */
  input: string
  matches: MatchInfo[]
  truncated: boolean
  error: string
}

const TIMEOUT_ERROR =
  'Stopped: this pattern took too long on this text (catastrophic backtracking). Simplify it, for example by removing nested quantifiers such as (a+)+.'

function syntaxError(pattern: string, flags: string): string {
  try {
    new RegExp(pattern, flags)
    return ''
  } catch (e) {
    return (e as Error).message
  }
}

export function useRegex(pattern: string, flags: string, text: string): RegexResult {
  const [done, setDone] = useState<RegexResult | null>(null)
  const invalid = pattern ? syntaxError(pattern, flags) : ''
  const active = pattern !== '' && !invalid

  useEffect(() => {
    if (!active) return
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    const fail = (error: string) => {
      clearTimeout(timer)
      worker.terminate()
      setDone({ input: text, matches: [], truncated: false, error })
    }
    const timer = setTimeout(() => fail(TIMEOUT_ERROR), TIMEOUT_MS)
    worker.onmessage = (e: MessageEvent<{ matches: MatchInfo[]; truncated: boolean }>) => {
      clearTimeout(timer)
      worker.terminate()
      setDone({ input: text, ...e.data, error: '' })
    }
    worker.onerror = () => fail('Could not run this pattern.')
    worker.postMessage({ pattern, flags, text })
    return () => {
      clearTimeout(timer)
      worker.terminate()
    }
  }, [active, pattern, flags, text])

  if (active && done) return done
  return { input: text, matches: [], truncated: false, error: invalid }
}
