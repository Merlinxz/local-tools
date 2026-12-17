import { Download, Link2, Link2Off, LoaderCircle, X } from 'lucide-react'
import { useState } from 'react'
import { Button, ErrorText, FileDrop, Input, Label, Panel, Segmented, Select } from '@/components/ui'
import { baseName, canvasToBlob, displayableImage, downloadBlob, formatBytes, IMAGE_ACCEPT, loadImage } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'
import { useObjectUrls } from './useObjectUrls'

type Mode = 'size' | 'percent'
type Driver = 'width' | 'height'
type OutFormat = 'same' | 'png' | 'jpeg' | 'webp'

const MIME: Record<Exclude<OutFormat, 'same'>, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}
const EXT: Record<Exclude<OutFormat, 'same'>, string> = { png: 'png', jpeg: 'jpg', webp: 'webp' }
const MAX_SIDE = 16384

interface Settings {
  mode: Mode
  width: string
  height: string
  lock: boolean
  driver: Driver
  percent: number
  format: OutFormat
  quality: number
}

interface Result {
  key: string
  blob: Blob
  url: string
  width: number
  height: number
  ext: string
}

interface Item {
  id: string
  file: File
  url: string
  width: number
  height: number
  result?: Result
  error?: string
}

function positive(value: string): number | null {
  const n = Number(value)
  return Number.isFinite(n) && n >= 1 ? Math.round(n) : null
}

function clamp(n: number): number {
  return Math.min(MAX_SIDE, Math.max(1, Math.round(n)))
}

function targetSize(w0: number, h0: number, s: Settings): { width: number; height: number } {
  if (s.mode === 'percent') {
    return { width: clamp((w0 * s.percent) / 100), height: clamp((h0 * s.percent) / 100) }
  }
  const w = positive(s.width)
  const h = positive(s.height)
  if (s.lock) {
    if (s.driver === 'width' && w) return { width: clamp(w), height: clamp((h0 * w) / w0) }
    if (s.driver === 'height' && h) return { width: clamp((w0 * h) / h0), height: clamp(h) }
    return { width: w0, height: h0 }
  }
  return { width: w ? clamp(w) : w0, height: h ? clamp(h) : h0 }
}

function outputType(file: File, format: OutFormat): Exclude<OutFormat, 'same'> {
  if (format !== 'same') return format
  if (file.type === 'image/jpeg') return 'jpeg'
  if (file.type === 'image/webp') return 'webp'
  // Browsers cannot encode HEIC, so iPhone photos stay photos: JPEG.
  if (/^image\/hei[cf]/.test(file.type) || /\.hei[cf]$/i.test(file.name)) return 'jpeg'
  return 'png'
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas
}

/** High-quality scaling: halve repeatedly for big reductions, then draw the final step. */
async function resizeImage(
  file: File,
  width: number,
  height: number,
  type: Exclude<OutFormat, 'same'>,
  quality: number,
): Promise<Blob> {
  const img = await loadImage(file)
  let source: CanvasImageSource = img
  let cw = img.naturalWidth
  let ch = img.naturalHeight
  let temp: HTMLCanvasElement | null = null

  while (cw > width * 2 || ch > height * 2) {
    const nw = Math.max(width, Math.floor(cw / 2))
    const nh = Math.max(height, Math.floor(ch / 2))
    const step = makeCanvas(nw, nh)
    const sctx = step.getContext('2d')!
    sctx.imageSmoothingEnabled = true
    sctx.imageSmoothingQuality = 'high'
    sctx.drawImage(source, 0, 0, nw, nh)
    if (temp) {
      temp.width = 0
      temp.height = 0
    }
    temp = step
    source = step
    cw = nw
    ch = nh
  }

  const out = makeCanvas(width, height)
  const ctx = out.getContext('2d')!
  if (type === 'jpeg') {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, width, height)
  if (temp) {
    temp.width = 0
    temp.height = 0
  }
  return canvasToBlob(out, MIME[type], type === 'png' ? undefined : quality)
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

export default function ImageResizer() {
  const [items, setItems] = useState<Item[]>([])
  const [settings, setSettings] = useState<Settings>({
    mode: 'size',
    width: '',
    height: '',
    lock: true,
    driver: 'width',
    percent: 50,
    format: 'same',
    quality: 0.92,
  })
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const trackUse = useToolEvent()
  const { create, revoke } = useObjectUrls()

  const patch = (p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p }))
  const key = JSON.stringify(settings)
  const first = items[0]

  const addFiles = async (files: File[]) => {
    setLoading(true)
    const added: Item[] = []
    for (const file of files) {
      try {
        const img = await loadImage(file)
        const url = create(await displayableImage(file))
        added.push({ id: crypto.randomUUID(), file, url, width: img.naturalWidth, height: img.naturalHeight })
      } catch {
        added.push({ id: crypto.randomUUID(), file, url: '', width: 0, height: 0, error: 'Could not read this image.' })
      }
    }
    setItems((prev) => [...prev, ...added])
    const ok = added.find((i) => !i.error)
    if (ok && !first && !settings.width && !settings.height) {
      patch({ width: String(ok.width), height: String(ok.height) })
    }
    setLoading(false)
  }

  const onWidth = (value: string) => {
    const w = positive(value)
    const next: Partial<Settings> = { width: value, driver: 'width' }
    if (settings.lock && w && first && !first.error) next.height = String(clamp((first.height * w) / first.width))
    patch(next)
  }

  const onHeight = (value: string) => {
    const h = positive(value)
    const next: Partial<Settings> = { height: value, driver: 'height' }
    if (settings.lock && h && first && !first.error) next.width = String(clamp((first.width * h) / first.height))
    patch(next)
  }

  const remove = (id: string) => {
    const item = items.find((i) => i.id === id)
    revoke(item?.url)
    revoke(item?.result?.url)
    setItems((prev) => prev.filter((i) => i.id !== id))
  }

  const clearAll = () => {
    items.forEach((i) => {
      revoke(i.url)
      revoke(i.result?.url)
    })
    setItems([])
  }

  const valid = items.filter((i) => !i.error)
  const ready =
    valid.length > 0 &&
    (settings.mode === 'percent' ? settings.percent >= 1 : positive(settings.width) !== null || positive(settings.height) !== null)

  const runAll = async () => {
    setBusy(true)
    const results = new Map<string, { result?: Result; error?: string }>()
    for (const item of valid) {
      await tick()
      try {
        const { width, height } = targetSize(item.width, item.height, settings)
        const type = outputType(item.file, settings.format)
        const blob = await resizeImage(item.file, width, height, type, settings.quality)
        results.set(item.id, { result: { key, blob, url: create(blob), width, height, ext: EXT[type] } })
      } catch (e) {
        results.set(item.id, { error: (e as Error).message })
      }
    }
    setItems((prev) =>
      prev.map((item) => {
        const r = results.get(item.id)
        if (!r) return item
        revoke(item.result?.url)
        return { ...item, result: r.result, error: r.error }
      }),
    )
    setBusy(false)
    trackUse('resize', { format: settings.format, count: valid.length })
  }

  const filename = (item: Item, r: Result) => `${baseName(item.file.name)}-${r.width}x${r.height}.${r.ext}`

  const download = (item: Item, r: Result) => {
    downloadBlob(r.blob, filename(item, r))
    trackUse('download', { format: r.ext })
  }

  const downloadAll = async () => {
    for (const item of items) {
      if (item.result && item.result.key === key) {
        download(item, item.result)
        await new Promise((resolve) => setTimeout(resolve, 300))
      }
    }
  }

  const freshCount = items.filter((i) => i.result?.key === key).length

  return (
    <div className="space-y-4">
      <FileDrop
        accept={IMAGE_ACCEPT}
        multiple
        onFiles={addFiles}
        hint={loading ? 'Reading images...' : 'PNG, JPEG, WebP, HEIC (iPhone), GIF, BMP, SVG'}
      />

      {items.length > 0 && (
        <>
          <Panel title="Resize options">
            <div className="space-y-4">
              <Segmented
                value={settings.mode}
                onChange={(mode) => patch({ mode })}
                options={[
                  { value: 'size', label: 'By dimensions' },
                  { value: 'percent', label: 'By percentage' },
                ]}
              />

              <div className="flex flex-wrap items-end gap-4">
                {settings.mode === 'size' ? (
                  <>
                    <div className="w-32">
                      <Label htmlFor="rs-width" hint="px">
                        Width
                      </Label>
                      <Input
                        id="rs-width"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAX_SIDE}
                        value={settings.width}
                        onChange={(e) => onWidth(e.target.value)}
                      />
                    </div>
                    <Button
                      variant={settings.lock ? 'primary' : 'secondary'}
                      aria-pressed={settings.lock}
                      aria-label={settings.lock ? 'Aspect ratio locked' : 'Aspect ratio unlocked'}
                      onClick={() => patch({ lock: !settings.lock })}
                    >
                      {settings.lock ? <Link2 /> : <Link2Off />}
                    </Button>
                    <div className="w-32">
                      <Label htmlFor="rs-height" hint="px">
                        Height
                      </Label>
                      <Input
                        id="rs-height"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAX_SIDE}
                        value={settings.height}
                        onChange={(e) => onHeight(e.target.value)}
                      />
                    </div>
                  </>
                ) : (
                  <div className="w-64">
                    <Label htmlFor="rs-percent" hint={`${settings.percent}%`}>
                      Scale
                    </Label>
                    <input
                      id="rs-percent"
                      type="range"
                      min={1}
                      max={200}
                      step={1}
                      value={settings.percent}
                      onChange={(e) => patch({ percent: Number(e.target.value) })}
                      className="h-10 w-full cursor-pointer accent-current"
                    />
                  </div>
                )}

                <div className="w-40">
                  <Label htmlFor="rs-format">Output format</Label>
                  <Select
                    id="rs-format"
                    value={settings.format}
                    onChange={(e) => patch({ format: e.target.value as OutFormat })}
                  >
                    <option value="same">Same as input</option>
                    <option value="png">PNG</option>
                    <option value="jpeg">JPEG</option>
                    <option value="webp">WebP</option>
                  </Select>
                </div>

                {settings.format !== 'png' && (
                  <div className="w-48">
                    <Label htmlFor="rs-quality" hint={`${Math.round(settings.quality * 100)}%`}>
                      Quality
                    </Label>
                    <input
                      id="rs-quality"
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.01}
                      value={settings.quality}
                      onChange={(e) => patch({ quality: Number(e.target.value) })}
                      className="h-10 w-full cursor-pointer accent-current"
                    />
                  </div>
                )}
              </div>

              {settings.mode === 'size' && items.length > 1 && settings.lock && (
                <p className="text-xs text-muted">
                  With the ratio locked, each image keeps its own proportions based on the{' '}
                  {settings.driver === 'width' ? 'width' : 'height'} you set last.
                </p>
              )}
              {settings.mode === 'size' && !settings.lock && (
                <p className="text-xs text-muted">Leave a field empty to keep that side at its original size.</p>
              )}
            </div>
          </Panel>

          <Panel
            title={`${items.length} image${items.length > 1 ? 's' : ''}`}
            actions={
              <>
                {freshCount > 1 && (
                  <Button size="sm" onClick={downloadAll}>
                    <Download /> Download all
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={clearAll}>
                  Clear all
                </Button>
                <Button variant="primary" size="sm" onClick={runAll} disabled={busy || !ready}>
                  {busy && <LoaderCircle className="animate-spin" />}
                  Resize
                </Button>
              </>
            }
          >
            <ul className="-my-3 divide-y">
              {items.map((item) => {
                const fresh = item.result && item.result.key === key ? item.result : undefined
                const target = item.error ? null : targetSize(item.width, item.height, settings)
                return (
                  <li key={item.id} className="flex items-center gap-3 py-3 text-sm">
                    <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border bg-subtle">
                      {(fresh?.url || item.url) && (
                        <img src={fresh?.url ?? item.url} alt="" className="size-full object-contain" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{item.file.name}</p>
                      <p className="text-xs text-muted">
                        {item.error ? null : (
                          <>
                            {item.width}x{item.height} · {formatBytes(item.file.size)}
                            {' -> '}
                            {fresh ? (
                              <span className="text-fg">
                                {fresh.width}x{fresh.height} · {formatBytes(fresh.blob.size)}
                              </span>
                            ) : (
                              target && (
                                <span>
                                  {target.width}x{target.height}
                                </span>
                              )
                            )}
                          </>
                        )}
                      </p>
                      <ErrorText>{item.error}</ErrorText>
                    </div>
                    {fresh && (
                      <Button size="sm" onClick={() => download(item, fresh)}>
                        <Download /> Download
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" aria-label="Remove" onClick={() => remove(item.id)}>
                      <X />
                    </Button>
                  </li>
                )
              })}
            </ul>
          </Panel>
        </>
      )}
    </div>
  )
}
