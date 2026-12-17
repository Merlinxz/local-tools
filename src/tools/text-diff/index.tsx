import { ArrowLeftRight, Eraser } from 'lucide-react'
import { useMemo, useState } from 'react'
import { diffArrays, diffLines, diffWords } from 'diff'
import { Button, Checkbox, Panel, Segmented, TextArea } from '@/components/ui'
import { cn } from '@/lib/cn'
import { useToolEvent } from '../useToolEvent'

type Mode = 'line' | 'word'

interface Part {
  value: string
  added?: boolean
  removed?: boolean
}

function countUnits(value: string, mode: Mode): number {
  if (mode === 'line') {
    const lines = value.split('\n')
    return value.endsWith('\n') ? lines.length - 1 : lines.length
  }
  return value.split(/\s+/).filter(Boolean).length
}

function normalizeLine(line: string, ignoreCase: boolean, ignoreWs: boolean): string {
  let out = line
  if (ignoreWs) out = out.replace(/\s+/g, ' ').trim()
  if (ignoreCase) out = out.toLowerCase()
  return out
}

/** Line diff; case/whitespace-insensitive variants compare normalized lines via diffArrays. */
function diffLinesLoose(a: string, b: string, ignoreCase: boolean, ignoreWs: boolean): Part[] {
  // End both texts with a newline, or the last line looks "changed" whenever lines are added after it.
  const withEol = (s: string) => (s && !s.endsWith('\n') ? s + '\n' : s)
  const left = withEol(a)
  const right = withEol(b)
  if (!ignoreCase && !ignoreWs) return diffLines(left, right)
  const split = (s: string) => (s ? s.slice(0, -1).split('\n') : [])
  const same = (x: string, y: string) => normalizeLine(x, ignoreCase, ignoreWs) === normalizeLine(y, ignoreCase, ignoreWs)
  return diffArrays(split(left), split(right), { comparator: same }).map((p) => ({
    value: p.value.map((line) => line + '\n').join(''),
    added: p.added,
    removed: p.removed,
  }))
}

function LineView({ parts }: { parts: Part[] }) {
  return (
    <div className="font-mono text-[13px] leading-relaxed">
      {parts.map((p, i) => {
        const lines = p.value.replace(/\n$/, '').split('\n')
        return lines.map((line, j) => (
          <div
            key={`${i}-${j}`}
            className={cn(
              'flex gap-2 px-3 break-words whitespace-pre-wrap',
              p.added && 'bg-success/10 text-success',
              p.removed && 'bg-danger/10 text-danger',
            )}
          >
            <span aria-hidden className="w-3 shrink-0 select-none">
              {p.added ? '+' : p.removed ? '-' : ''}
            </span>
            <span className="min-w-0 flex-1">{line || ' '}</span>
          </div>
        ))
      })}
    </div>
  )
}

function WordView({ parts }: { parts: Part[] }) {
  return (
    <p className="p-3 font-mono text-[13px] leading-relaxed break-words whitespace-pre-wrap">
      {parts.map((p, i) => (
        <span
          key={i}
          className={cn(
            p.added && 'bg-success/10 text-success rounded-sm',
            p.removed && 'bg-danger/10 text-danger rounded-sm line-through',
          )}
        >
          {p.value}
        </span>
      ))}
    </p>
  )
}

export default function TextDiff() {
  const [original, setOriginal] = useState('')
  const [changed, setChanged] = useState('')
  const [mode, setMode] = useState<Mode>('line')
  const [ignoreCase, setIgnoreCase] = useState(false)
  const [ignoreWs, setIgnoreWs] = useState(false)
  const trackUse = useToolEvent()

  const { parts, added, removed } = useMemo(() => {
    if (!original && !changed) return { parts: [] as Part[], added: 0, removed: 0 }
    const result: Part[] =
      mode === 'line'
        ? diffLinesLoose(original, changed, ignoreCase, ignoreWs)
        : diffWords(original, changed, { ignoreCase })
    let a = 0
    let r = 0
    for (const p of result) {
      if (p.added) a += countUnits(p.value, mode)
      else if (p.removed) r += countUnits(p.value, mode)
    }
    return { parts: result, added: a, removed: r }
  }, [original, changed, mode, ignoreCase, ignoreWs])

  const unit = mode === 'line' ? 'line' : 'word'
  const plural = (n: number) => `${n} ${unit}${n === 1 ? '' : 's'}`

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Segmented
          value={mode}
          onChange={(m) => {
            setMode(m)
            trackUse('mode', { format: m })
          }}
          options={[
            { value: 'line', label: 'Lines' },
            { value: 'word', label: 'Words' },
          ]}
        />
        <Checkbox label="Ignore case" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} />
        {mode === 'line' && (
          <Checkbox label="Ignore whitespace" checked={ignoreWs} onChange={(e) => setIgnoreWs(e.target.checked)} />
        )}
        <div className="ml-auto flex gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={!original && !changed}
            onClick={() => {
              setOriginal(changed)
              setChanged(original)
            }}
          >
            <ArrowLeftRight /> Swap
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!original && !changed}
            onClick={() => {
              setOriginal('')
              setChanged('')
            }}
          >
            <Eraser /> Clear
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Original">
          <TextArea
            mono
            value={original}
            onChange={(e) => {
              setOriginal(e.target.value)
              trackUse('compare')
            }}
            placeholder="Paste the original text..."
            aria-label="Original text"
          />
        </Panel>
        <Panel title="Changed">
          <TextArea
            mono
            value={changed}
            onChange={(e) => {
              setChanged(e.target.value)
              trackUse('compare')
            }}
            placeholder="Paste the changed text..."
            aria-label="Changed text"
          />
        </Panel>
      </div>

      <Panel
        title="Differences"
        actions={
          <div className="flex items-center gap-3 text-xs font-medium">
            <span className="text-success">+ {plural(added)} added</span>
            <span className="text-danger">- {plural(removed)} removed</span>
          </div>
        }
      >
        {parts.length === 0 ? (
          <p className="text-muted text-sm">Enter text on both sides to see the differences.</p>
        ) : added === 0 && removed === 0 ? (
          <p className="text-sm">The two texts are identical.</p>
        ) : (
          <div className="bg-subtle -m-2 max-h-[32rem] overflow-auto rounded-lg py-2">
            {mode === 'line' ? <LineView parts={parts} /> : <WordView parts={parts} />}
          </div>
        )}
      </Panel>
    </div>
  )
}
