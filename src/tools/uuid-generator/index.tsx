import { Download, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, Checkbox, CopyButton, Input, Label, Panel, Segmented, TextArea } from '@/components/ui'
import { downloadText } from '@/lib/files'
import { cn } from '@/lib/cn'
import { useToolEvent } from '../useToolEvent'
import { formatUuid, generateBatch, inspectUuid, type UuidVersion } from './uuid'

export default function UuidGenerator() {
  const [version, setVersion] = useState<UuidVersion>('v4')
  const [quantity, setQuantity] = useState(5)
  const [uppercase, setUppercase] = useState(false)
  const [noHyphens, setNoHyphens] = useState(false)
  const [braces, setBraces] = useState(false)
  const [seed, setSeed] = useState(0)
  const [check, setCheck] = useState('')
  const trackUse = useToolEvent()

  const raw = useMemo(() => generateBatch(version, quantity, seed), [version, quantity, seed])
  const output = useMemo(
    () => raw.map((u) => formatUuid(u, { uppercase, noHyphens, braces })).join('\n'),
    [raw, uppercase, noHyphens, braces],
  )
  const info = useMemo(() => inspectUuid(check), [check])

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Panel title="Options">
          <div className="space-y-5">
            <div>
              <Label>Version</Label>
              <Segmented
                value={version}
                onChange={setVersion}
                options={[
                  { value: 'v4', label: 'v4 (random)' },
                  { value: 'v7', label: 'v7 (time-ordered)' },
                ]}
              />
            </div>
            <div>
              <Label htmlFor="uuid-qty">Quantity (1-1000)</Label>
              <Input
                id="uuid-qty"
                type="number"
                min={1}
                max={1000}
                value={quantity}
                onChange={(e) => {
                  const n = Number.parseInt(e.target.value, 10)
                  setQuantity(Number.isFinite(n) ? Math.min(1000, Math.max(1, n)) : 1)
                }}
              />
            </div>
            <div className="flex flex-col gap-3">
              <Checkbox label="Uppercase" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} />
              <Checkbox label="No hyphens" checked={noHyphens} onChange={(e) => setNoHyphens(e.target.checked)} />
              <Checkbox label="Braces { }" checked={braces} onChange={(e) => setBraces(e.target.checked)} />
            </div>
          </div>
        </Panel>

        <Panel
          title={`${raw.length} UUID${raw.length > 1 ? 's' : ''}`}
          actions={
            <>
              <Button
                size="sm"
                onClick={() => {
                  setSeed((s) => s + 1)
                  trackUse('generate', { format: version, count: quantity })
                }}
              >
                <RefreshCw /> Regenerate
              </Button>
              <CopyButton text={output} label="Copy all" onClickCapture={() => trackUse('copy', { format: version })} />
              <Button
                size="sm"
                onClick={() => {
                  downloadText(`${output}\n`, `uuids-${version}.txt`)
                  trackUse('download', { format: version, count: quantity })
                }}
              >
                <Download /> .txt
              </Button>
            </>
          }
        >
          <TextArea mono readOnly value={output} wrap="off" className="min-h-72 bg-subtle" aria-label="Generated UUIDs" />
        </Panel>
      </div>

      <Panel title="Validate / inspect">
        <Label htmlFor="uuid-check">Paste a UUID</Label>
        <Input
          id="uuid-check"
          value={check}
          onChange={(e) => {
            setCheck(e.target.value)
            trackUse('inspect')
          }}
          placeholder="018f3c7e-6a2b-7c3d-9e4f-5a6b7c8d9e0f"
          className="font-mono text-xs"
          spellCheck={false}
        />
        {check.trim() && (
          <div className="mt-3 space-y-1 text-sm">
            <p className={cn('font-medium', info.valid ? 'text-success' : 'text-danger')}>{info.message}</p>
            {info.valid && info.version !== undefined && (
              <p className="text-muted">
                Version <span className="text-fg">{info.version}</span> / Variant <span className="text-fg">{info.variant}</span>
              </p>
            )}
            {info.timestamp && (
              <p className="text-muted">
                Embedded timestamp: <span className="font-mono text-fg">{info.timestamp.toISOString()}</span>
                {' '}({info.timestamp.getTime()} ms)
              </p>
            )}
          </div>
        )}
      </Panel>
    </div>
  )
}
