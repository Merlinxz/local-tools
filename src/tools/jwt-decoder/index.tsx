import { TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, CopyButton, ErrorText, Panel, TextArea } from '@/components/ui'
import { cn } from '@/lib/cn'
import { useToolEvent } from '../useToolEvent'

function decodeSegment(segment: string): unknown {
  let b64 = segment.replace(/-/g, '+').replace(/_/g, '/')
  while (b64.length % 4) b64 += '='
  const binary = atob(b64)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
}

interface Decoded {
  header: unknown
  payload: unknown
  signature: string
}

function decodeJwt(token: string): Decoded {
  const parts = token.trim().replace(/^Bearer\s+/i, '').split('.')
  if (parts.length !== 3) throw new Error('A JWT has three parts separated by dots (header.payload.signature).')
  try {
    return { header: decodeSegment(parts[0]), payload: decodeSegment(parts[1]), signature: parts[2] }
  } catch {
    throw new Error('Could not decode the token. The header and payload must be Base64URL-encoded JSON.')
  }
}

const pretty = (v: unknown) => JSON.stringify(v, null, 2)

function relative(ms: number): string {
  const abs = Math.abs(ms)
  const units: Array<[number, string]> = [
    [86_400_000, 'day'],
    [3_600_000, 'hour'],
    [60_000, 'minute'],
    [1_000, 'second'],
  ]
  const [size, name] = units.find(([s]) => abs >= s) ?? units[units.length - 1]
  const n = Math.floor(abs / size)
  const text = `${n} ${name}${n === 1 ? '' : 's'}`
  return ms >= 0 ? `in ${text}` : `${text} ago`
}

const TIME_CLAIMS = [
  { key: 'iat', label: 'Issued at' },
  { key: 'nbf', label: 'Not before' },
  { key: 'exp', label: 'Expires' },
] as const

function Claims({ payload, now }: { payload: unknown; now: number }) {
  if (!payload || typeof payload !== 'object') return null
  const data = payload as Record<string, unknown>
  const rows = TIME_CLAIMS.flatMap(({ key, label }) => {
    const v = data[key]
    if (typeof v !== 'number' || !Number.isFinite(v)) return []
    const ms = v * 1000
    const date = new Date(ms)
    if (Number.isNaN(date.getTime())) return []
    return [{ key, label, date, rel: relative(ms - now), ms }]
  })
  if (rows.length === 0) return null

  const exp = rows.find((r) => r.key === 'exp')
  const nbf = rows.find((r) => r.key === 'nbf')
  let status: { label: string; ok: boolean } | null = null
  if (exp && exp.ms <= now) status = { label: 'Expired', ok: false }
  else if (nbf && nbf.ms > now) status = { label: 'Not valid yet', ok: false }
  else if (exp) status = { label: 'Valid (not expired)', ok: true }

  return (
    <Panel
      title="Time claims"
      actions={
        status && (
          <span
            className={cn(
              'rounded-full px-2.5 py-1 text-xs font-medium',
              status.ok ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger',
            )}
          >
            {status.label}
          </span>
        )
      }
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {rows.map((r) => (
          <div key={r.key} className="contents">
            <dt className="text-muted">
              {r.label} <span className="font-mono text-xs">({r.key})</span>
            </dt>
            <dd>
              <span className="font-mono text-[13px]">{r.date.toLocaleString()}</span>
              <span className="text-muted ml-2 text-xs">
                {r.date.toISOString()} &middot; {r.rel}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}

export default function JwtDecoder() {
  const [token, setToken] = useState('')
  const trackUse = useToolEvent()

  // Captured when the token changes, so render stays pure.
  const [now, setNow] = useState(() => Date.now())

  const { decoded, error } = useMemo(() => {
    if (!token.trim()) return { decoded: null, error: '' }
    try {
      return { decoded: decodeJwt(token), error: '' }
    } catch (e) {
      return { decoded: null, error: (e as Error).message }
    }
  }, [token])

  const header = decoded ? pretty(decoded.header) : ''
  const payload = decoded ? pretty(decoded.payload) : ''

  return (
    <div className="space-y-4">
      <div
        role="note"
        className="bg-subtle flex items-start gap-3 rounded-xl border p-4 text-sm"
      >
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          <strong className="font-semibold">The signature is NOT verified.</strong> This tool only decodes the token so you can
          read it. Decoding happens in your browser and the token is never sent anywhere. Do not trust the claims without
          verifying the signature on your server.
        </p>
      </div>

      <Panel
        title="Encoded token"
        actions={
          <Button size="sm" variant="ghost" onClick={() => setToken('')} disabled={!token}>
            Clear
          </Button>
        }
      >
        <TextArea
          mono
          value={token}
          onChange={(e) => {
            setToken(e.target.value)
            setNow(Date.now())
            trackUse('decode')
          }}
          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
          aria-label="JWT"
          className="min-h-32 break-all"
        />
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      </Panel>

      {decoded && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Header" actions={<CopyButton text={header} onClickCapture={() => trackUse('copy')} />}>
              <TextArea mono readOnly value={header} className="bg-subtle min-h-48" aria-label="Decoded header" />
            </Panel>
            <Panel title="Payload" actions={<CopyButton text={payload} onClickCapture={() => trackUse('copy')} />}>
              <TextArea mono readOnly value={payload} className="bg-subtle min-h-48" aria-label="Decoded payload" />
            </Panel>
          </div>

          <Claims payload={decoded.payload} now={now} />

          <Panel title="Signature (not verified)">
            <p className="font-mono text-[13px] break-all">{decoded.signature || <span className="text-muted">(empty)</span>}</p>
          </Panel>
        </>
      )}
    </div>
  )
}
