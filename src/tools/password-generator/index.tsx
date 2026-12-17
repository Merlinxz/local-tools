import { RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, Checkbox, CopyButton, ErrorText, Label, Panel } from '@/components/ui'
import { cn } from '@/lib/cn'
import { useToolEvent } from '../useToolEvent'
import { entropyBits, generateMany, poolSize, strengthLabel, type Options } from './generate'

const INITIAL: Options = {
  length: 20,
  lower: true,
  upper: true,
  digits: true,
  symbols: true,
  noAmbiguous: false,
  quantity: 1,
}

export default function PasswordGenerator() {
  const [opts, setOpts] = useState<Options>(INITIAL)
  const [seed, setSeed] = useState(0)
  const trackUse = useToolEvent()

  const set = <K extends keyof Options>(key: K, value: Options[K]) => setOpts((o) => ({ ...o, [key]: value }))

  const size = poolSize(opts)
  const passwords = useMemo(() => (size > 0 ? generateMany(opts, seed) : []), [opts, size, seed])
  const bits = entropyBits(opts)
  const strength = strengthLabel(bits)

  const clampInt = (value: string, min: number, max: number, fallback: number) => {
    const n = Number.parseInt(value, 10)
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <Panel title="Options">
        <div className="space-y-5">
          <div>
            <Label htmlFor="pw-length" hint={`${opts.length} characters`}>
              Length
            </Label>
            <input
              id="pw-length"
              type="range"
              min={4}
              max={128}
              value={opts.length}
              onChange={(e) => set('length', clampInt(e.target.value, 4, 128, 20))}
              className="h-8 w-full cursor-pointer accent-current"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Checkbox label="Lowercase (a-z)" checked={opts.lower} onChange={(e) => set('lower', e.target.checked)} />
            <Checkbox label="Uppercase (A-Z)" checked={opts.upper} onChange={(e) => set('upper', e.target.checked)} />
            <Checkbox label="Digits (0-9)" checked={opts.digits} onChange={(e) => set('digits', e.target.checked)} />
            <Checkbox label="Symbols (!@#$)" checked={opts.symbols} onChange={(e) => set('symbols', e.target.checked)} />
          </div>

          <Checkbox
            label="Exclude ambiguous characters (I l 1 O 0)"
            checked={opts.noAmbiguous}
            onChange={(e) => set('noAmbiguous', e.target.checked)}
          />

          <div>
            <Label htmlFor="pw-qty" hint={`${opts.quantity}`}>
              Quantity
            </Label>
            <input
              id="pw-qty"
              type="range"
              min={1}
              max={20}
              value={opts.quantity}
              onChange={(e) => set('quantity', clampInt(e.target.value, 1, 20, 1))}
              className="h-8 w-full cursor-pointer accent-current"
            />
          </div>

          <div className="rounded-lg border bg-subtle p-3">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">{strength.label}</span>
              <span className="text-muted">{Math.round(bits)} bits of entropy</span>
            </div>
            <div className="mt-2 flex gap-1" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((i) => (
                <span key={i} className={cn('h-1.5 flex-1 rounded-full', i <= strength.level && size > 0 ? 'bg-fg' : 'bg-border')} />
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">Pool of {size} characters. Generated with crypto.getRandomValues.</p>
          </div>
        </div>
      </Panel>

      <Panel
        title={passwords.length > 1 ? `${passwords.length} passwords` : 'Password'}
        actions={
          <>
            <Button
              size="sm"
              onClick={() => {
                setSeed((s) => s + 1)
                trackUse('generate', { count: opts.quantity })
              }}
              disabled={size === 0}
            >
              <RefreshCw /> Regenerate
            </Button>
            {passwords.length > 1 && (
              <CopyButton text={passwords.join('\n')} label="Copy all" onClickCapture={() => trackUse('copy_all')} />
            )}
          </>
        }
      >
        {size === 0 ? (
          <ErrorText>Select at least one character type.</ErrorText>
        ) : (
          <ul className="space-y-2">
            {passwords.map((pw, i) => (
              <li key={`${seed}-${i}`} className="flex items-center gap-2 rounded-lg border bg-subtle p-2 pl-3">
                <code className="min-w-0 flex-1 font-mono text-sm break-all select-all" aria-label={`Password ${i + 1}`}>
                  {pw}
                </code>
                <CopyButton text={pw} onClickCapture={() => trackUse('copy')} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
