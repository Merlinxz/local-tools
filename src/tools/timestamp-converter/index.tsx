import { Clock } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button, CopyButton, ErrorText, Input, Label, Panel, Segmented } from '@/components/ui'
import { useToolEvent } from '../useToolEvent'

type Unit = 'auto' | 's' | 'ms'
type Zone = 'local' | 'utc'

type Converted =
  | { ok: false; error: string }
  | { ok: true; detected: string; iso: string; utc: string; local: string; ms: number }

const MAX_MS = 8.64e15

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ['year', 365 * 24 * 3600 * 1000],
  ['month', 30 * 24 * 3600 * 1000],
  ['week', 7 * 24 * 3600 * 1000],
  ['day', 24 * 3600 * 1000],
  ['hour', 3600 * 1000],
  ['minute', 60 * 1000],
  ['second', 1000],
]

function relativeTime(target: number, now: number): string {
  const diff = target - now
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  for (const [unit, ms] of RELATIVE_UNITS) {
    if (Math.abs(diff) >= ms || unit === 'second') return rtf.format(Math.round(diff / ms), unit)
  }
  return ''
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** Format a Date for <input type="datetime-local">, in local time. */
function toLocalInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function Row({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-muted">{label}</p>
        <p className="font-mono text-sm break-all">{value || '-'}</p>
      </div>
      <CopyButton text={value} onClickCapture={onCopy} />
    </div>
  )
}

export default function TimestampConverter() {
  const [now, setNow] = useState(() => Date.now())
  const [unixInput, setUnixInput] = useState('')
  const [unit, setUnit] = useState<Unit>('auto')
  const [dateInput, setDateInput] = useState('')
  const [zone, setZone] = useState<Zone>('local')
  const trackUse = useToolEvent()

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const converted = useMemo((): Converted | null => {
    const raw = unixInput.trim()
    if (!raw) return null
    if (!/^-?\d+(\.\d+)?$/.test(raw)) return { ok: false, error: 'Enter a number, e.g. 1700000000.' }
    const n = Number(raw)
    const isMs = unit === 'ms' || (unit === 'auto' && Math.abs(n) >= 1e11)
    const ms = Math.round(isMs ? n : n * 1000)
    if (Math.abs(ms) > MAX_MS) return { ok: false, error: 'Timestamp is out of range.' }
    const date = new Date(ms)
    return {
      ok: true,
      detected: isMs ? 'milliseconds' : 'seconds',
      iso: date.toISOString(),
      utc: date.toUTCString(),
      local: date.toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'long' }),
      ms,
    }
  }, [unixInput, unit])

  const fromDate = useMemo(() => {
    if (!dateInput) return null
    const d = new Date(zone === 'utc' ? `${dateInput}Z` : dateInput)
    const ms = d.getTime()
    if (Number.isNaN(ms)) return null
    return { s: String(Math.floor(ms / 1000)), ms: String(ms) }
  }, [dateInput, zone])

  const nowS = String(Math.floor(now / 1000))
  const nowMs = String(now)

  return (
    <div className="space-y-4">
      <Panel
        title={
          <span className="inline-flex items-center gap-2">
            <Clock className="size-4" /> Current Unix time
          </span>
        }
        actions={
          <Button
            size="sm"
            onClick={() => {
              setUnixInput(String(Math.floor(Date.now() / 1000)))
              trackUse('use_now')
            }}
          >
            Use now
          </Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Row label="Seconds" value={nowS} onCopy={() => trackUse('copy')} />
          <Row label="Milliseconds" value={nowMs} onCopy={() => trackUse('copy')} />
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Unix timestamp to date">
          <div className="space-y-4">
            <div>
              <Label htmlFor="ts-unix" hint={converted?.ok ? `Read as ${converted.detected}` : undefined}>
                Unix timestamp
              </Label>
              <Input
                id="ts-unix"
                inputMode="numeric"
                value={unixInput}
                onChange={(e) => {
                  setUnixInput(e.target.value)
                  trackUse('to_date')
                }}
                placeholder="1700000000"
                className="font-mono"
              />
            </div>
            <Segmented
              value={unit}
              onChange={setUnit}
              options={[
                { value: 'auto', label: 'Auto-detect' },
                { value: 's', label: 'Seconds' },
                { value: 'ms', label: 'Milliseconds' },
              ]}
            />
            {converted && !converted.ok && <ErrorText>{converted.error}</ErrorText>}
            {converted?.ok && (
              <div className="space-y-3 border-t pt-4">
                <Row label="ISO 8601" value={converted.iso} onCopy={() => trackUse('copy')} />
                <Row label="UTC" value={converted.utc} onCopy={() => trackUse('copy')} />
                <Row label="Local time" value={converted.local} onCopy={() => trackUse('copy')} />
                <Row label="Relative" value={relativeTime(converted.ms, now)} onCopy={() => trackUse('copy')} />
              </div>
            )}
          </div>
        </Panel>

        <Panel title="Date to Unix timestamp">
          <div className="space-y-4">
            <div>
              <Label htmlFor="ts-date">Date and time</Label>
              <div className="flex gap-2">
                <Input
                  id="ts-date"
                  type="datetime-local"
                  step={1}
                  value={dateInput}
                  onChange={(e) => {
                    setDateInput(e.target.value)
                    trackUse('to_unix')
                  }}
                />
                <Button onClick={() => setDateInput(toLocalInput(new Date()))}>Now</Button>
              </div>
            </div>
            <Segmented
              value={zone}
              onChange={setZone}
              options={[
                { value: 'local', label: 'Local time' },
                { value: 'utc', label: 'UTC' },
              ]}
            />
            {fromDate && (
              <div className="space-y-3 border-t pt-4">
                <Row label="Seconds" value={fromDate.s} onCopy={() => trackUse('copy')} />
                <Row label="Milliseconds" value={fromDate.ms} onCopy={() => trackUse('copy')} />
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  )
}
