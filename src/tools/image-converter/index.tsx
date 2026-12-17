import { Download, LoaderCircle, X } from 'lucide-react'
import { useState } from 'react'
import { Button, ErrorText, FileDrop, Label, Panel, Select } from '@/components/ui'
import { baseName, canvasToBlob, downloadBlob, formatBytes, IMAGE_ACCEPT, loadImage } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'

const FORMATS = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
} as const
type Format = keyof typeof FORMATS

interface Item {
  id: string
  file: File
  result?: Blob
  error?: string
}

async function convert(file: File, type: Format, quality: number): Promise<Blob> {
  const img = await loadImage(file)
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')!
  if (type === 'image/jpeg') {
    // JPEG has no transparency: paint a white background first.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.drawImage(img, 0, 0)
  return canvasToBlob(canvas, type, type === 'image/png' ? undefined : quality)
}

export default function ImageConverter() {
  const [items, setItems] = useState<Item[]>([])
  const [format, setFormat] = useState<Format>('image/webp')
  const [quality, setQuality] = useState(0.85)
  const [busy, setBusy] = useState(false)
  const trackUse = useToolEvent()

  const addFiles = (files: File[]) => {
    setItems((prev) => [...prev, ...files.map((file) => ({ id: crypto.randomUUID(), file }))])
  }

  const runAll = async () => {
    setBusy(true)
    const next: Item[] = []
    for (const item of items) {
      try {
        const result = await convert(item.file, format, quality)
        next.push({ id: item.id, file: item.file, result })
      } catch (e) {
        next.push({ id: item.id, file: item.file, error: (e as Error).message })
      }
    }
    setItems(next)
    setBusy(false)
    trackUse('convert', { format: FORMATS[format], count: items.length })
  }

  const filename = (item: Item) => `${baseName(item.file.name)}.${FORMATS[format]}`

  return (
    <div className="space-y-4">
      <FileDrop accept={IMAGE_ACCEPT} multiple onFiles={addFiles} hint="PNG, JPEG, WebP, HEIC (iPhone), GIF, BMP, SVG" />

      {items.length > 0 && (
        <Panel
          title={`${items.length} image${items.length > 1 ? 's' : ''}`}
          actions={
            <Button size="sm" variant="ghost" onClick={() => setItems([])}>
              Clear all
            </Button>
          }
        >
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-40">
              <Label htmlFor="fmt">Output format</Label>
              <Select id="fmt" value={format} onChange={(e) => setFormat(e.target.value as Format)}>
                <option value="image/webp">WebP</option>
                <option value="image/jpeg">JPEG</option>
                <option value="image/png">PNG</option>
              </Select>
            </div>
            {format !== 'image/png' && (
              <div className="w-56">
                <Label htmlFor="q" hint={`${Math.round(quality * 100)}%`}>
                  Quality
                </Label>
                <input
                  id="q"
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="h-10 w-full cursor-pointer accent-current"
                />
              </div>
            )}
            <Button variant="primary" onClick={runAll} disabled={busy}>
              {busy && <LoaderCircle className="animate-spin" />}
              Convert
            </Button>
          </div>

          <ul className="mt-4 divide-y border-t">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate">{item.file.name}</p>
                  <p className="text-xs text-muted">
                    {formatBytes(item.file.size)}
                    {item.result && (
                      <>
                        {' -> '}
                        <span className="text-fg">{formatBytes(item.result.size)}</span>
                        {' '}({Math.round((item.result.size / item.file.size - 1) * 100)}%)
                      </>
                    )}
                  </p>
                  <ErrorText>{item.error}</ErrorText>
                </div>
                {item.result && (
                  <Button
                    size="sm"
                    onClick={() => {
                      downloadBlob(item.result!, filename(item))
                      trackUse('download', { format: FORMATS[format] })
                    }}
                  >
                    <Download /> Download
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remove"
                  onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
