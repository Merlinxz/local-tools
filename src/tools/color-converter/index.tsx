import { Check, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CopyButton, ErrorText, Input, Label, Panel } from '@/components/ui'
import { cn } from '@/lib/cn'
import { useToolEvent } from '../useToolEvent'
import { contrastRatio, formatAll, mix, parseColor, toHex, type RGB } from './color'

const WHITE: RGB = { r: 255, g: 255, b: 255 }
const BLACK: RGB = { r: 0, g: 0, b: 0 }

const FORMATS: Array<{ key: 'hex' | 'rgb' | 'hsl' | 'hsv' | 'cmyk' | 'oklch'; label: string }> = [
  { key: 'hex', label: 'HEX' },
  { key: 'rgb', label: 'RGB' },
  { key: 'hsl', label: 'HSL' },
  { key: 'hsv', label: 'HSV / HSB' },
  { key: 'cmyk', label: 'CMYK' },
  { key: 'oklch', label: 'OKLCH' },
]

function Badge({ label, pass }: { label: string; pass: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium',
        pass ? 'text-success' : 'text-danger',
      )}
    >
      {pass ? <Check className="size-3" /> : <X className="size-3" />}
      {label}
    </span>
  )
}

function Contrast({ rgb, against, name }: { rgb: RGB; against: RGB; name: string }) {
  const ratio = contrastRatio(rgb, against)
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border p-3">
      {/* Inline styles are intentional: this previews the user's own color. */}
      <div
        className="grid size-16 shrink-0 place-items-center rounded-md border text-2xl font-semibold"
        style={{ backgroundColor: toHex(against), color: toHex(rgb) }}
        aria-hidden="true"
      >
        Aa
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm">
          <span className="font-mono text-base font-medium">{ratio.toFixed(2)}:1</span>
          <span className="text-muted"> vs {name}</span>
        </p>
        <div className="flex flex-wrap gap-1.5">
          <Badge label="AA text" pass={ratio >= 4.5} />
          <Badge label="AA large" pass={ratio >= 3} />
          <Badge label="AAA text" pass={ratio >= 7} />
          <Badge label="AAA large" pass={ratio >= 4.5} />
        </div>
      </div>
    </div>
  )
}

export default function ColorConverter() {
  const [rgb, setRgb] = useState<RGB>({ r: 59, g: 130, b: 246 })
  const [text, setText] = useState('#3B82F6')
  const [invalid, setInvalid] = useState(false)
  const trackUse = useToolEvent()

  const formats = useMemo(() => formatAll(rgb), [rgb])
  const hex = toHex(rgb)

  const apply = (next: RGB) => {
    setRgb(next)
    setText(toHex(next))
    setInvalid(false)
    trackUse('convert')
  }

  const onText = (value: string) => {
    setText(value)
    const parsed = parseColor(value)
    if (parsed) {
      setRgb(parsed)
      setInvalid(false)
      trackUse('convert')
    } else {
      setInvalid(value.trim() !== '')
    }
  }

  const shades = [0.75, 0.6, 0.45, 0.3, 0.15].map((t) => mix(rgb, BLACK, t))
  const tints = [0.15, 0.3, 0.45, 0.6, 0.75].map((t) => mix(rgb, WHITE, t))
  const swatches = [...shades, rgb, ...tints]

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Color">
          <div className="space-y-4">
            <div className="flex items-end gap-3">
              <div>
                <Label htmlFor="color-picker">Picker</Label>
                <input
                  id="color-picker"
                  type="color"
                  value={hex.toLowerCase()}
                  onChange={(e) => apply(parseColor(e.target.value) ?? rgb)}
                  className="h-10 w-16 cursor-pointer rounded-lg border bg-card p-1"
                />
              </div>
              <div className="min-w-0 flex-1">
                <Label htmlFor="color-text">HEX, RGB or HSL</Label>
                <Input
                  id="color-text"
                  value={text}
                  onChange={(e) => onText(e.target.value)}
                  placeholder="#3B82F6, rgb(59, 130, 246), hsl(217, 91%, 60%)"
                  spellCheck={false}
                  aria-invalid={invalid}
                  className={cn('font-mono', invalid && 'border-danger')}
                />
              </div>
            </div>
            <ErrorText>{invalid ? 'Unrecognised color. Try #3B82F6, rgb(59, 130, 246) or hsl(217, 91%, 60%).' : ''}</ErrorText>
            {/* Inline style: shows the user's own color. */}
            <div className="h-24 rounded-lg border" style={{ backgroundColor: hex }} role="img" aria-label={`Preview of ${hex}`} />
          </div>
        </Panel>

        <Panel title="Formats">
          <div className="space-y-2.5">
            {FORMATS.map(({ key, label }) => (
              <div key={key} className="flex items-center gap-3">
                <span className="w-20 shrink-0 text-xs font-medium text-muted">{label}</span>
                <code className="min-w-0 flex-1 font-mono text-sm break-all">{formats[key]}</code>
                <CopyButton text={formats[key]} onClickCapture={() => trackUse('copy', { format: key })} />
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="WCAG contrast">
        <div className="grid gap-4 md:grid-cols-2">
          <Contrast rgb={rgb} against={WHITE} name="white" />
          <Contrast rgb={rgb} against={BLACK} name="black" />
        </div>
        <p className="mt-3 text-xs text-muted">Large text means 18pt or larger, or 14pt bold. Preview shows your color as text.</p>
      </Panel>

      <Panel title="Shades and tints">
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-11">
          {swatches.map((c, i) => {
            const h = toHex(c)
            const light = contrastRatio(c, BLACK) > contrastRatio(c, WHITE)
            return (
              <button
                key={`${h}-${i}`}
                type="button"
                onClick={() => apply(c)}
                aria-label={`Use ${h}`}
                title={h}
                className={cn(
                  'flex aspect-square cursor-pointer items-end justify-center rounded-md border p-1 text-[10px] font-medium transition hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  i === 5 && 'ring-2 ring-ring',
                )}
                style={{ backgroundColor: h, color: light ? '#000000' : '#ffffff' }}
              >
                <span className="hidden sm:inline">{h.slice(1)}</span>
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-xs text-muted">Darker shades on the left, lighter tints on the right. Click a swatch to use it.</p>
      </Panel>
    </div>
  )
}
