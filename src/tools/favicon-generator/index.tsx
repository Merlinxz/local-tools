import { Download, LoaderCircle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, CopyButton, ErrorText, FileDrop, Input, Label, Panel, Segmented, Select } from '@/components/ui'
import { canvasToBlob, downloadBlob, formatBytes, IMAGE_ACCEPT, loadImage } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'
import { buildIco } from './ico'
import { useObjectUrls } from './useObjectUrls'

type Source = 'image' | 'text'
type Fit = 'cover' | 'contain'

const ICON_SPECS = [
  { size: 16, file: 'favicon-16x16.png' },
  { size: 32, file: 'favicon-32x32.png' },
  { size: 48, file: 'favicon-48x48.png' },
  { size: 180, file: 'apple-touch-icon.png' },
  { size: 192, file: 'android-chrome-192x192.png' },
  { size: 512, file: 'android-chrome-512x512.png' },
] as const

const ICO_SIZES = [16, 32, 48]

interface Output {
  file: string
  label: string
  blob: Blob
  url: string
}

interface Options {
  source: Source
  image: HTMLImageElement | null
  fit: Fit
  text: string
  background: string
  foreground: string
  radius: number
}

const FONT = 'system-ui, "Segoe UI", "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'

function roundedRect(ctx: CanvasRenderingContext2D, size: number, radius: number) {
  const r = Math.min(size / 2, radius)
  ctx.beginPath()
  ctx.moveTo(r, 0)
  ctx.arcTo(size, 0, size, size, r)
  ctx.arcTo(size, size, 0, size, r)
  ctx.arcTo(0, size, 0, 0, r)
  ctx.arcTo(0, 0, size, 0, r)
  ctx.closePath()
}

function firstGraphemes(text: string, n: number): string {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return Array.from(segmenter.segment(text.trim()), (s) => s.segment).slice(0, n).join('')
}

function renderIcon(size: number, o: Options, apple: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  // iOS renders transparency as black and rounds the corners itself, so the Apple icon is a flat square.
  const radius = apple ? 0 : (size * o.radius) / 100
  if (apple) {
    ctx.fillStyle = o.background
    ctx.fillRect(0, 0, size, size)
  }
  if (radius > 0) {
    roundedRect(ctx, size, radius)
    ctx.clip()
  }

  if (o.source === 'text') {
    if (!apple) {
      ctx.fillStyle = o.background
      ctx.fillRect(0, 0, size, size)
    }
    const text = firstGraphemes(o.text, 2)
    if (text) {
      ctx.fillStyle = o.foreground
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `700 ${Math.round(size * (Array.from(text).length > 1 ? 0.48 : 0.64))}px ${FONT}`
      ctx.fillText(text, size / 2, size / 2 + size * 0.04)
    }
  } else if (o.image) {
    const w = o.image.naturalWidth
    const h = o.image.naturalHeight
    const scale = o.fit === 'cover' ? Math.max(size / w, size / h) : Math.min(size / w, size / h)
    const dw = w * scale
    const dh = h * scale
    ctx.drawImage(o.image, (size - dw) / 2, (size - dh) / 2, dw, dh)
  }
  return canvas
}

function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

const SNIPPET = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">`

const MANIFEST = `"icons": [
  { "src": "/android-chrome-192x192.png", "sizes": "192x192", "type": "image/png" },
  { "src": "/android-chrome-512x512.png", "sizes": "512x512", "type": "image/png" }
]`

export default function FaviconGenerator() {
  const [source, setSource] = useState<Source>('text')
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [fit, setFit] = useState<Fit>('cover')
  const [text, setText] = useState('A')
  const [background, setBackground] = useState('#111111')
  const [foreground, setForeground] = useState('#ffffff')
  const [radius, setRadius] = useState(22)
  const [generated, setOutputs] = useState<Output[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const trackUse = useToolEvent()
  const { create, revoke } = useObjectUrls()
  const current = useRef<Output[]>([])

  // Memoized: a new object every render would restart the debounce forever and cancel generation.
  const latest = useMemo<Options>(
    () => ({ source, image, fit, text, background, foreground, radius }),
    [source, image, fit, text, background, foreground, radius],
  )
  const options = useDebouncedValue(latest, 150)

  useEffect(() => {
    if (options.source === 'image' && !options.image) return
    let cancelled = false
    ;(async () => {
      try {
        const next: Output[] = []
        const icoParts: Array<{ size: number; png: Blob }> = []
        for (const spec of ICON_SPECS) {
          const canvas = renderIcon(spec.size, options, spec.size === 180)
          const blob = await canvasToBlob(canvas, 'image/png')
          if (ICO_SIZES.includes(spec.size)) icoParts.push({ size: spec.size, png: blob })
          next.push({ file: spec.file, label: `${spec.size} x ${spec.size}`, blob, url: '' })
        }
        const ico = await buildIco(icoParts)
        next.unshift({ file: 'favicon.ico', label: '16 + 32 + 48', blob: ico, url: '' })
        if (cancelled) return
        const withUrls = next.map((o) => ({ ...o, url: o.file === 'favicon.ico' ? '' : create(o.blob) }))
        const previous = current.current
        current.current = withUrls
        previous.forEach((o) => revoke(o.url))
        setOutputs(withUrls)
        setError('')
      } catch (e) {
        if (!cancelled) setError((e as Error).message)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [options, create, revoke])

  const onImage = async ([file]: File[]) => {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      setImage(await loadImage(file))
      setRadius(0)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const changeSource = (next: Source) => {
    setSource(next)
    setRadius(next === 'text' ? 22 : 0)
    setBackground(next === 'text' ? '#111111' : '#ffffff')
  }

  const outputs = source === 'image' && !image ? [] : generated

  const download = (o: Output) => {
    downloadBlob(o.blob, o.file)
    trackUse('download', { format: o.file.endsWith('.ico') ? 'ico' : 'png' })
  }

  const downloadAll = async () => {
    for (const o of outputs) {
      download(o)
      await new Promise((resolve) => setTimeout(resolve, 350))
    }
  }

  return (
    <div className="space-y-4">
      <Panel title="Source">
        <div className="space-y-4">
          <Segmented
            value={source}
            onChange={changeSource}
            options={[
              { value: 'text', label: 'Letter or emoji' },
              { value: 'image', label: 'Image' },
            ]}
          />

          {source === 'image' ? (
            <div className="space-y-4">
              <FileDrop
                accept={IMAGE_ACCEPT}
                onFiles={onImage}
                hint={busy ? 'Reading image...' : image ? 'Drop another image to replace it' : 'PNG, JPEG, WebP, HEIC, SVG'}
                className="py-8"
              />
              <div className="flex flex-wrap items-end gap-4">
                <div className="w-40">
                  <Label htmlFor="fav-fit">Fit</Label>
                  <Select id="fav-fit" value={fit} onChange={(e) => setFit(e.target.value as Fit)}>
                    <option value="cover">Crop to square</option>
                    <option value="contain">Fit inside</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="fav-bg-img" hint="Apple icon only">
                    Background
                  </Label>
                  <input
                    id="fav-bg-img"
                    type="color"
                    value={background}
                    onChange={(e) => setBackground(e.target.value)}
                    className="h-10 w-20 cursor-pointer rounded-lg border bg-card p-1"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-4">
              <div className="w-32">
                <Label htmlFor="fav-text" hint="1-2 chars">
                  Text
                </Label>
                <Input
                  id="fav-text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="A"
                  autoComplete="off"
                />
              </div>
              <div>
                <Label htmlFor="fav-bg">Background</Label>
                <input
                  id="fav-bg"
                  type="color"
                  value={background}
                  onChange={(e) => setBackground(e.target.value)}
                  className="h-10 w-20 cursor-pointer rounded-lg border bg-card p-1"
                />
              </div>
              <div>
                <Label htmlFor="fav-fg">Text color</Label>
                <input
                  id="fav-fg"
                  type="color"
                  value={foreground}
                  onChange={(e) => setForeground(e.target.value)}
                  className="h-10 w-20 cursor-pointer rounded-lg border bg-card p-1"
                />
              </div>
            </div>
          )}

          <div className="w-64">
            <Label htmlFor="fav-radius" hint={`${radius}%`}>
              Corner radius
            </Label>
            <input
              id="fav-radius"
              type="range"
              min={0}
              max={50}
              step={1}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="h-10 w-full cursor-pointer accent-current"
            />
          </div>
          <ErrorText>{error}</ErrorText>
        </div>
      </Panel>

      {outputs.length > 0 && (
        <>
          <Panel
            title="Generated files"
            actions={
              <Button
                size="sm"
                variant="primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  await downloadAll()
                  setBusy(false)
                }}
              >
                {busy ? <LoaderCircle className="animate-spin" /> : <Download />} Download all
              </Button>
            }
          >
            <ul className="-my-3 divide-y">
              {outputs.map((o) => (
                <li key={o.file} className="flex items-center gap-3 py-3 text-sm">
                  <div className="grid size-16 shrink-0 place-items-center rounded-lg border bg-subtle">
                    {o.url ? (
                      <img src={o.url} alt="" className="max-h-14 max-w-14 [image-rendering:pixelated]" />
                    ) : (
                      <span className="text-xs text-muted">.ico</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[13px]">{o.file}</p>
                    <p className="text-xs text-muted">
                      {o.label} · {formatBytes(o.blob.size)}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => download(o)}>
                    <Download /> Download
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="HTML" actions={<CopyButton text={SNIPPET} onClickCapture={() => trackUse('copy')} />}>
              <pre className="overflow-x-auto rounded-lg border bg-subtle p-3 font-mono text-[13px] leading-relaxed">
                {SNIPPET}
              </pre>
            </Panel>
            <Panel
              title="Web manifest"
              actions={<CopyButton text={MANIFEST} onClickCapture={() => trackUse('copy')} />}
            >
              <pre className="overflow-x-auto rounded-lg border bg-subtle p-3 font-mono text-[13px] leading-relaxed">
                {MANIFEST}
              </pre>
            </Panel>
          </div>
        </>
      )}
    </div>
  )
}
