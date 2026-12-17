import { Download, Eraser } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, CopyButton, ErrorText, Panel, Select, TextArea } from '@/components/ui'
import { downloadText } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'

type Indent = '2' | '4' | 'tab' | 'min'

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, sortKeys((value as Record<string, unknown>)[k])]),
    )
  }
  return value
}

export default function JsonFormatter() {
  const [input, setInput] = useState('')
  const [indent, setIndent] = useState<Indent>('2')
  const [sorted, setSorted] = useState(false)
  const trackUse = useToolEvent()

  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: '', error: '' }
    try {
      let data = JSON.parse(input)
      if (sorted) data = sortKeys(data)
      const space = indent === 'min' ? undefined : indent === 'tab' ? '\t' : Number(indent)
      return { output: JSON.stringify(data, null, space), error: '' }
    } catch (e) {
      return { output: '', error: (e as Error).message }
    }
  }, [input, indent, sorted])

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel
        title="Input"
        actions={
          <Button size="sm" variant="ghost" onClick={() => setInput('')} disabled={!input}>
            <Eraser /> Clear
          </Button>
        }
      >
        <TextArea
          mono
          value={input}
          onChange={(e) => {
            setInput(e.target.value)
            trackUse('format')
          }}
          placeholder='{"hello": "world"}'
          className="min-h-96"
          aria-label="JSON input"
        />
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      </Panel>

      <Panel
        title="Output"
        actions={
          <>
            <Select
              value={indent}
              onChange={(e) => setIndent(e.target.value as Indent)}
              className="h-8 w-auto text-xs"
              aria-label="Indentation"
            >
              <option value="2">2 spaces</option>
              <option value="4">4 spaces</option>
              <option value="tab">Tabs</option>
              <option value="min">Minified</option>
            </Select>
            <Button size="sm" variant={sorted ? 'primary' : 'secondary'} onClick={() => setSorted((s) => !s)}>
              Sort keys
            </Button>
            <CopyButton text={output} onClickCapture={() => trackUse('copy')} />
            <Button
              size="sm"
              disabled={!output}
              onClick={() => {
                downloadText(output, 'formatted.json', 'application/json')
                trackUse('download')
              }}
            >
              <Download />
            </Button>
          </>
        }
      >
        <TextArea mono readOnly value={output} className="min-h-96 bg-subtle" aria-label="Formatted JSON" />
      </Panel>
    </div>
  )
}
