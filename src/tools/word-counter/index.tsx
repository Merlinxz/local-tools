import { Eraser } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, Checkbox, Panel, TextArea } from '@/components/ui'
import { useToolEvent } from '../useToolEvent'

const STOP_WORDS = new Set(
  (
    'a an and are as at be but by for from had has have he her his i in is it its me my of on or our she so that the ' +
    'their them then there these they this to us was we were what when where which who will with you your not no do ' +
    'does did can could would should if than too very just about into over also been being am'
  ).split(' '),
)

const WORD_SEGMENTER = new Intl.Segmenter(undefined, { granularity: 'word' })
const SENTENCE_SEGMENTER = new Intl.Segmenter(undefined, { granularity: 'sentence' })

const READING_WPM = 238
const SPEAKING_WPM = 150

function formatDuration(wordCount: number, wpm: number): string {
  if (wordCount === 0) return '0 sec'
  const seconds = Math.max(1, Math.round((wordCount / wpm) * 60))
  if (seconds < 60) return `${seconds} sec`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return s ? `${m} min ${s} sec` : `${m} min`
}

function analyze(text: string, ignoreStop: boolean) {
  const wordList: string[] = []
  for (const seg of WORD_SEGMENTER.segment(text)) {
    if (seg.isWordLike) wordList.push(seg.segment.toLowerCase())
  }

  let sentences = 0
  for (const seg of SENTENCE_SEGMENTER.segment(text)) {
    if (seg.segment.trim()) sentences++
  }

  const freq = new Map<string, number>()
  for (const w of wordList) {
    if (ignoreStop && STOP_WORDS.has(w)) continue
    freq.set(w, (freq.get(w) ?? 0) + 1)
  }
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10)

  return {
    words: wordList.length,
    chars: text.length,
    charsNoSpaces: text.replace(/\s/g, '').length,
    sentences,
    paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim()).length,
    lines: text ? text.split('\n').length : 0,
    top,
  }
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-subtle rounded-lg px-3 py-2.5">
      <div className="text-muted text-xs">{label}</div>
      <div className="mt-0.5 text-lg font-semibold tabular-nums">{value}</div>
    </div>
  )
}

export default function WordCounter() {
  const [text, setText] = useState('')
  const [ignoreStop, setIgnoreStop] = useState(true)
  const trackUse = useToolEvent()

  const stats = useMemo(() => analyze(text, ignoreStop), [text, ignoreStop])
  const maxCount = stats.top[0]?.[1] ?? 1

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel
        title="Text"
        actions={
          <Button size="sm" variant="ghost" onClick={() => setText('')} disabled={!text}>
            <Eraser /> Clear
          </Button>
        }
      >
        <TextArea
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            trackUse('count')
          }}
          placeholder="Type or paste your text..."
          className="min-h-96"
          aria-label="Text to analyze"
        />
      </Panel>

      <div className="space-y-4">
        <Panel title="Statistics">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Stat label="Words" value={stats.words.toLocaleString()} />
            <Stat label="Characters" value={stats.chars.toLocaleString()} />
            <Stat label="No spaces" value={stats.charsNoSpaces.toLocaleString()} />
            <Stat label="Sentences" value={stats.sentences.toLocaleString()} />
            <Stat label="Paragraphs" value={stats.paragraphs.toLocaleString()} />
            <Stat label="Lines" value={stats.lines.toLocaleString()} />
            <Stat label="Reading time" value={formatDuration(stats.words, READING_WPM)} />
            <Stat label="Speaking time" value={formatDuration(stats.words, SPEAKING_WPM)} />
          </div>
        </Panel>

        <Panel
          title="Top words"
          actions={<Checkbox label="Ignore common words" checked={ignoreStop} onChange={(e) => setIgnoreStop(e.target.checked)} />}
        >
          {stats.top.length === 0 ? (
            <p className="text-muted text-sm">No words yet.</p>
          ) : (
            <ol className="space-y-1.5">
              {stats.top.map(([word, count]) => (
                <li key={word} className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0 truncate font-mono text-[13px]" title={word}>
                    {word}
                  </span>
                  <span className="bg-subtle h-2 flex-1 overflow-hidden rounded-full">
                    <span className="bg-accent block h-full rounded-full" style={{ width: `${(count / maxCount) * 100}%` }} />
                  </span>
                  <span className="text-muted w-10 text-right tabular-nums">{count}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  )
}
