import { Eraser } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, CopyButton, Panel, TextArea } from '@/components/ui'
import { useToolEvent } from '../useToolEvent'

/** Split a line into words, breaking on separators and camelCase boundaries. */
function words(line: string): string[] {
  return line
    .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()

/** Apply a word-based converter to every line separately. */
const perLine = (fn: (w: string[]) => string) => (text: string) =>
  text
    .split('\n')
    .map((line) => fn(words(line)))
    .join('\n')

const CONVERTERS: ReadonlyArray<{ id: string; label: string; run: (text: string) => string }> = [
  { id: 'upper', label: 'UPPER CASE', run: (t) => t.toUpperCase() },
  { id: 'lower', label: 'lower case', run: (t) => t.toLowerCase() },
  {
    id: 'title',
    label: 'Title Case',
    run: (t) => t.toLowerCase().replace(/(^|[^\p{L}\p{N}'’])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase()),
  },
  {
    id: 'sentence',
    label: 'Sentence case',
    run: (t) => t.toLowerCase().replace(/(^|[.!?]\s+|\n\s*)(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase()),
  },
  {
    id: 'camel',
    label: 'camelCase',
    run: perLine((w) => w.map((x, i) => (i === 0 ? x.toLowerCase() : cap(x))).join('')),
  },
  { id: 'pascal', label: 'PascalCase', run: perLine((w) => w.map(cap).join('')) },
  { id: 'snake', label: 'snake_case', run: perLine((w) => w.map((x) => x.toLowerCase()).join('_')) },
  { id: 'kebab', label: 'kebab-case', run: perLine((w) => w.map((x) => x.toLowerCase()).join('-')) },
  { id: 'constant', label: 'CONSTANT_CASE', run: perLine((w) => w.map((x) => x.toUpperCase()).join('_')) },
]

export default function CaseConverter() {
  const [input, setInput] = useState('')
  const trackUse = useToolEvent()

  const results = useMemo(() => CONVERTERS.map((c) => ({ ...c, output: input ? c.run(input) : '' })), [input])

  return (
    <div className="space-y-4">
      <Panel
        title="Input"
        actions={
          <Button size="sm" variant="ghost" onClick={() => setInput('')} disabled={!input}>
            <Eraser /> Clear
          </Button>
        }
      >
        <TextArea
          value={input}
          onChange={(e) => {
            setInput(e.target.value)
            trackUse('convert')
          }}
          placeholder="Type or paste text, e.g. hello world example"
          aria-label="Text to convert"
        />
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        {results.map((r) => (
          <Panel key={r.id} title={r.label} actions={<CopyButton text={r.output} onClickCapture={() => trackUse('copy', { format: r.id })} />}>
            <pre className="bg-subtle max-h-40 min-h-12 overflow-auto rounded-lg p-3 font-mono text-[13px] break-words whitespace-pre-wrap">
              {r.output || <span className="text-muted">Output appears here</span>}
            </pre>
          </Panel>
        ))}
      </div>
    </div>
  )
}
