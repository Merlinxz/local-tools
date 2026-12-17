import { useMemo, useState, type ReactNode } from 'react'
import { ErrorText, Input, Label, Panel, TextArea } from '@/components/ui'
import { cn } from '@/lib/cn'
import { useToolEvent } from '../useToolEvent'

const FLAGS = [
  { flag: 'g', label: 'global' },
  { flag: 'i', label: 'ignore case' },
  { flag: 'm', label: 'multiline' },
  { flag: 's', label: 'dot all' },
  { flag: 'u', label: 'unicode' },
  { flag: 'y', label: 'sticky' },
] as const

const MAX_MATCHES = 2000

interface MatchInfo {
  index: number
  text: string
  groups: Array<string | undefined>
  named: Array<[string, string | undefined]>
}

function runRegex(pattern: string, flags: string, text: string): { matches: MatchInfo[]; truncated: boolean } {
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

function Highlighted({ text, matches }: { text: string; matches: MatchInfo[] }) {
  const nodes: ReactNode[] = []
  let pos = 0
  matches.forEach((m, i) => {
    if (m.text === '' || m.index < pos) return
    if (m.index > pos) nodes.push(text.slice(pos, m.index))
    nodes.push(
      <mark key={i} className={cn('text-fg rounded-sm', i % 2 === 0 ? 'bg-accent/20' : 'bg-accent/35')}>
        {m.text}
      </mark>,
    )
    pos = m.index + m.text.length
  })
  if (pos < text.length) nodes.push(text.slice(pos))
  return (
    <pre className="bg-subtle max-h-64 min-h-12 overflow-auto rounded-lg p-3 font-mono text-[13px] break-words whitespace-pre-wrap">
      {nodes}
      {'\n'}
    </pre>
  )
}

function GroupRow({ name, value }: { name: string; value: string | undefined }) {
  return (
    <>
      <dt className="text-muted font-mono">{name}</dt>
      <dd className="font-mono break-all">{value === undefined ? <span className="text-muted">undefined</span> : value}</dd>
    </>
  )
}

export default function RegexTester() {
  const [pattern, setPattern] = useState('')
  const [flags, setFlags] = useState('g')
  const [text, setText] = useState('')
  const trackUse = useToolEvent()

  const result = useMemo(() => {
    if (!pattern) return { matches: [] as MatchInfo[], truncated: false, error: '' }
    try {
      return { ...runRegex(pattern, flags, text), error: '' }
    } catch (e) {
      return { matches: [] as MatchInfo[], truncated: false, error: (e as Error).message }
    }
  }, [pattern, flags, text])

  const toggleFlag = (f: string) => {
    setFlags((prev) => (prev.includes(f) ? prev.replace(f, '') : prev + f))
    trackUse('flag', { format: f })
  }

  return (
    <div className="space-y-4">
      <Panel title="Pattern">
        <div className="space-y-3">
          <div>
            <Label htmlFor="regex-pattern">Regular expression</Label>
            <div className="flex items-center gap-2">
              <span className="text-muted font-mono text-lg" aria-hidden>
                /
              </span>
              <Input
                id="regex-pattern"
                className="font-mono"
                value={pattern}
                onChange={(e) => {
                  setPattern(e.target.value)
                  trackUse('test')
                }}
                placeholder="(?<name>\w+)@example\.com"
                spellCheck={false}
                autoComplete="off"
              />
              <span className="text-muted font-mono text-lg" aria-hidden>
                /{flags}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Flags">
            {FLAGS.map(({ flag, label }) => {
              const on = flags.includes(flag)
              return (
                <button
                  key={flag}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleFlag(flag)}
                  className={cn(
                    'focus-visible:ring-ring h-8 cursor-pointer rounded-lg border px-3 text-xs transition focus-visible:ring-2 focus-visible:outline-none',
                    on ? 'bg-accent text-accent-fg border-transparent' : 'bg-card text-muted hover:bg-subtle hover:text-fg',
                  )}
                >
                  <span className="font-mono">{flag}</span> {label}
                </button>
              )
            })}
          </div>
          <ErrorText>{result.error}</ErrorText>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Test string">
          <TextArea
            mono
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste the text to test against..."
            className="min-h-64"
            aria-label="Test string"
          />
        </Panel>
        <Panel title="Highlighted matches">
          {text ? (
            <Highlighted text={text} matches={result.matches} />
          ) : (
            <p className="text-muted text-sm">Matches are highlighted here.</p>
          )}
        </Panel>
      </div>

      <Panel title={`Matches (${result.matches.length}${result.truncated ? '+' : ''})`}>
        {result.truncated && <p className="text-muted mb-3 text-xs">Showing the first {MAX_MATCHES} matches.</p>}
        {result.matches.length === 0 ? (
          <p className="text-muted text-sm">{pattern && !result.error ? 'No matches.' : 'No matches yet.'}</p>
        ) : (
          <ul className="max-h-96 space-y-2 overflow-auto">
            {result.matches.map((m, i) => (
              <li key={i} className="bg-subtle rounded-lg p-3 text-sm">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-muted text-xs">#{i + 1}</span>
                  <code className="font-mono text-[13px] break-all">{m.text === '' ? '(empty match)' : m.text}</code>
                  <span className="text-muted ml-auto text-xs">index {m.index}</span>
                </div>
                {(m.groups.length > 0 || m.named.length > 0) && (
                  <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t pt-2 text-xs">
                    {m.groups.map((g, gi) => (
                      <GroupRow key={`g${gi}`} name={`$${gi + 1}`} value={g} />
                    ))}
                    {m.named.map(([name, value]) => (
                      <GroupRow key={`n${name}`} name={name} value={value} />
                    ))}
                  </dl>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
