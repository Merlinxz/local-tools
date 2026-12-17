import { useState } from 'react'
import { Checkbox, CopyButton, ErrorText, Input, Label, Panel, Select } from '@/components/ui'
import { cn } from '@/lib/cn'
import { useToolEvent } from '../useToolEvent'

type Field = 'bin' | 'oct' | 'dec' | 'hex' | 'custom'

const FIXED_BASE: Record<Exclude<Field, 'custom'>, number> = { bin: 2, oct: 8, dec: 10, hex: 16 }
const PREFIX: Partial<Record<Field, RegExp>> = { bin: /^0b/i, oct: /^0o/i, hex: /^0x/i }
const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'

/** Parse text as a BigInt in the given base. Returns null for empty, or an error string. */
function parse(text: string, base: number, prefix?: RegExp): bigint | null | string {
  let s = text.replace(/[\s_]/g, '')
  if (!s) return null
  let negative = false
  if (s.startsWith('-')) {
    negative = true
    s = s.slice(1)
  } else if (s.startsWith('+')) {
    s = s.slice(1)
  }
  if (prefix) s = s.replace(prefix, '')
  if (!s) return 'Enter at least one digit.'
  const big = BigInt(base)
  let value = 0n
  for (const ch of s.toLowerCase()) {
    const digit = DIGITS.indexOf(ch)
    if (digit < 0 || digit >= base) return `"${ch}" is not a valid digit in base ${base}.`
    value = value * big + BigInt(digit)
  }
  return negative ? -value : value
}

const LABELS: Record<Field, string> = {
  bin: 'Binary (base 2)',
  oct: 'Octal (base 8)',
  dec: 'Decimal (base 10)',
  hex: 'Hexadecimal (base 16)',
  custom: 'Custom base',
}

export default function NumberBaseConverter() {
  const [edit, setEdit] = useState<{ field: Field; text: string }>({ field: 'dec', text: '' })
  const [customBase, setCustomBase] = useState(36)
  const [upper, setUpper] = useState(true)
  const trackUse = useToolEvent()

  const baseOf = (f: Field) => (f === 'custom' ? customBase : FIXED_BASE[f])
  const parsed = parse(edit.text, baseOf(edit.field), PREFIX[edit.field])
  const value = typeof parsed === 'bigint' ? parsed : null
  const error = typeof parsed === 'string' ? parsed : ''

  const display = (f: Field): string => {
    if (f === edit.field) return edit.text
    if (value === null) return ''
    const out = value.toString(baseOf(f))
    return upper ? out.toUpperCase() : out
  }

  const fields: Field[] = ['bin', 'oct', 'dec', 'hex', 'custom']

  return (
    <div className="space-y-4">
      <Panel title="Number">
        <div className="space-y-4">
          {fields.map((f) => {
            const invalid = f === edit.field && !!error
            const text = display(f)
            return (
              <div key={f}>
                <Label
                  htmlFor={`base-${f}`}
                  hint={
                    f === 'custom' ? (
                      <Select
                        value={customBase}
                        onChange={(e) => setCustomBase(Number(e.target.value))}
                        className="h-7 w-auto px-2 text-xs"
                        aria-label="Custom base"
                      >
                        {Array.from({ length: 35 }, (_, i) => i + 2).map((b) => (
                          <option key={b} value={b}>
                            Base {b}
                          </option>
                        ))}
                      </Select>
                    ) : undefined
                  }
                >
                  {LABELS[f]}
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id={`base-${f}`}
                    value={text}
                    onChange={(e) => {
                      setEdit({ field: f, text: e.target.value })
                      trackUse('convert', { format: f })
                    }}
                    placeholder="0"
                    spellCheck={false}
                    autoComplete="off"
                    aria-invalid={invalid}
                    className={cn('font-mono', invalid && 'border-danger')}
                  />
                  <CopyButton text={text} onClickCapture={() => trackUse('copy', { format: f })} />
                </div>
                {invalid && (
                  <div className="mt-1.5">
                    <ErrorText>{error}</ErrorText>
                  </div>
                )}
              </div>
            )
          })}
          <Checkbox label="Uppercase letters" checked={upper} onChange={(e) => setUpper(e.target.checked)} />
        </div>
      </Panel>
      <p className="text-xs text-muted">
        Arbitrarily large integers are supported (BigInt). Negative numbers and 0b / 0o / 0x prefixes are accepted.
      </p>
    </div>
  )
}
