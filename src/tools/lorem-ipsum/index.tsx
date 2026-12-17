import { Download, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, Checkbox, CopyButton, Input, Label, Panel, Segmented, Select, TextArea } from '@/components/ui'
import { downloadText } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'
import { generate, LIMITS, type OutputFormat, type Unit } from './generate'

export default function LoremIpsum() {
  const [unit, setUnit] = useState<Unit>('paragraphs')
  const [count, setCount] = useState(3)
  const [startWithLorem, setStartWithLorem] = useState(true)
  const [format, setFormat] = useState<OutputFormat>('text')
  const [seed, setSeed] = useState(0)
  const trackUse = useToolEvent()

  const output = useMemo(
    () => generate(unit, count, startWithLorem, format, seed),
    [unit, count, startWithLorem, format, seed],
  )

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <Panel title="Options">
        <div className="space-y-5">
          <div>
            <Label htmlFor="lorem-unit">Generate</Label>
            <Select
              id="lorem-unit"
              value={unit}
              onChange={(e) => {
                const next = e.target.value as Unit
                setUnit(next)
                setCount((c) => Math.min(c, LIMITS[next]))
              }}
            >
              <option value="paragraphs">Paragraphs</option>
              <option value="sentences">Sentences</option>
              <option value="words">Words</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="lorem-count" hint={`max ${LIMITS[unit]}`}>
              Amount
            </Label>
            <Input
              id="lorem-count"
              type="number"
              min={1}
              max={LIMITS[unit]}
              value={count}
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10)
                setCount(Number.isFinite(n) ? Math.min(LIMITS[unit], Math.max(1, n)) : 1)
              }}
            />
          </div>
          <div>
            <Label>Format</Label>
            <Segmented
              value={format}
              onChange={setFormat}
              options={[
                { value: 'text', label: 'Plain text' },
                { value: 'html', label: 'HTML <p>' },
              ]}
            />
          </div>
          <Checkbox
            label='Start with "Lorem ipsum dolor sit amet"'
            checked={startWithLorem}
            onChange={(e) => setStartWithLorem(e.target.checked)}
          />
        </div>
      </Panel>

      <Panel
        title="Output"
        actions={
          <>
            <Button
              size="sm"
              onClick={() => {
                setSeed((s) => s + 1)
                trackUse('generate', { format: unit, count })
              }}
            >
              <RefreshCw /> Regenerate
            </Button>
            <CopyButton text={output} onClickCapture={() => trackUse('copy', { format: unit })} />
            <Button
              size="sm"
              onClick={() => {
                downloadText(output, format === 'html' ? 'lorem-ipsum.html' : 'lorem-ipsum.txt', format === 'html' ? 'text/html' : 'text/plain')
                trackUse('download', { format })
              }}
            >
              <Download />
            </Button>
          </>
        }
      >
        <TextArea readOnly value={output} className="min-h-96 bg-subtle" aria-label="Generated text" />
      </Panel>
    </div>
  )
}
