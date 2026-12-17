import { Download, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, CopyButton, ErrorText, FileDrop, Label, Panel, Segmented, TextArea } from '@/components/ui'
import { displayableImage, downloadText, IMAGE_ACCEPT, loadImage } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'
import { extractPalette, readableOn } from './quantize'
import { useObjectUrls } from './useObjectUrls'

const SAMPLE_SIZE = 100

interface Source {
  url: string
  width: number
  height: number
  pixels: Uint8ClampedArray
}

type ExportFormat = 'css' | 'json'

export default function ColorPalette() {
  const [source, setSource] = useState<Source | null>(null)
  const [count, setCount] = useState(6)
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const trackUse = useToolEvent()
  const { create, revoke } = useObjectUrls()

  const onFiles = async ([file]: File[]) => {
    if (!file) return
    setError('')
    setBusy(true)
    try {
      const img = await loadImage(file)
      const scale = Math.min(1, SAMPLE_SIZE / Math.max(img.naturalWidth, img.naturalHeight))
      const w = Math.max(1, Math.round(img.naturalWidth * scale))
      const h = Math.max(1, Math.round(img.naturalHeight * scale))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, w, h)
      const pixels = ctx.getImageData(0, 0, w, h).data
      revoke(source?.url)
      setSource({ url: create(await displayableImage(file)), width: img.naturalWidth, height: img.naturalHeight, pixels })
      trackUse('extract')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const palette = useMemo(() => (source ? extractPalette(source.pixels, count) : []), [source, count])

  const exported = useMemo(() => {
    if (exportFormat === 'css') {
      return `:root {\n${palette.map((c, i) => `  --color-${i + 1}: ${c.hex};`).join('\n')}\n}\n`
    }
    return `${JSON.stringify(
      palette.map((c) => ({ hex: c.hex, rgb: [c.r, c.g, c.b], percent: Number(c.percent.toFixed(1)) })),
      null,
      2,
    )}\n`
  }, [palette, exportFormat])

  const clear = () => {
    revoke(source?.url)
    setSource(null)
    setError('')
  }

  return (
    <div className="space-y-4">
      <FileDrop accept={IMAGE_ACCEPT} onFiles={onFiles} hint={busy ? 'Analyzing...' : 'PNG, JPEG, WebP, HEIC, GIF, SVG'} />
      <ErrorText>{error}</ErrorText>

      {source && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Panel
            title="Image"
            actions={
              <Button size="sm" variant="ghost" onClick={clear}>
                <X /> Remove
              </Button>
            }
          >
            <div className="grid max-h-80 place-items-center overflow-hidden rounded-lg border bg-subtle">
              <img src={source.url} alt="Uploaded preview" className="max-h-80 max-w-full object-contain" />
            </div>
            <div className="mt-4">
              <Label htmlFor="cp-count" hint={`${count} colors`}>
                Number of colors
              </Label>
              <input
                id="cp-count"
                type="range"
                min={5}
                max={10}
                step={1}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="h-10 w-full cursor-pointer accent-current"
              />
            </div>
          </Panel>

          <Panel title="Dominant colors">
            {palette.length === 0 ? (
              <p className="text-sm text-muted">No opaque pixels found in this image.</p>
            ) : (
              <>
                <div className="flex h-16 overflow-hidden rounded-lg border">
                  {palette.map((c, i) => (
                    <div key={`${c.hex}-${i}`} style={{ backgroundColor: c.hex, flexGrow: c.percent }} title={c.hex} />
                  ))}
                </div>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {palette.map((c, i) => (
                    <li key={`${c.hex}-${i}`} className="overflow-hidden rounded-lg border">
                      <div
                        className="flex h-14 items-end justify-between px-3 py-2 text-xs font-medium"
                        style={{ backgroundColor: c.hex, color: readableOn(c.r, c.g, c.b) }}
                      >
                        <span>{c.hex.toUpperCase()}</span>
                        <span>{c.percent.toFixed(1)}%</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 p-2">
                        <CopyButton text={c.hex.toUpperCase()} label="HEX" onClickCapture={() => trackUse('copy')} />
                        <CopyButton
                          text={`rgb(${c.r}, ${c.g}, ${c.b})`}
                          label="RGB"
                          onClickCapture={() => trackUse('copy')}
                        />
                        <span className="ml-auto self-center font-mono text-xs text-muted">
                          {c.r}, {c.g}, {c.b}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Panel>

          {palette.length > 0 && (
            <Panel
              title="Export"
              className="lg:col-span-2"
              actions={
                <>
                  <Segmented
                    value={exportFormat}
                    onChange={setExportFormat}
                    options={[
                      { value: 'css', label: 'CSS variables' },
                      { value: 'json', label: 'JSON' },
                    ]}
                  />
                  <CopyButton text={exported} onClickCapture={() => trackUse('copy', { format: exportFormat })} />
                  <Button
                    size="sm"
                    aria-label="Download"
                    onClick={() => {
                      downloadText(
                        exported,
                        exportFormat === 'css' ? 'palette.css' : 'palette.json',
                        exportFormat === 'css' ? 'text/css' : 'application/json',
                      )
                      trackUse('download', { format: exportFormat })
                    }}
                  >
                    <Download />
                  </Button>
                </>
              }
            >
              <TextArea mono readOnly value={exported} className="min-h-40 bg-subtle" aria-label="Exported palette" />
            </Panel>
          )}
        </div>
      )}
    </div>
  )
}
