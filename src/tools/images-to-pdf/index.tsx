import { ArrowDown, ArrowUp, Download, LoaderCircle, X } from 'lucide-react'
import { PDFDocument } from 'pdf-lib'
import { useState } from 'react'
import { Button, ErrorText, FileDrop, Input, Label, Panel, Select } from '@/components/ui'
import { displayableImage, downloadBlob, formatBytes, IMAGE_ACCEPT } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'
import { prepare } from './prepare'
import { useObjectUrls } from './useObjectUrls'

type PageSize = 'fit' | 'a4' | 'letter'
type Orientation = 'auto' | 'portrait' | 'landscape'

const PAGE_POINTS: Record<Exclude<PageSize, 'fit'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
}
const MM_TO_PT = 72 / 25.4
const PX_TO_PT = 0.75
const MAX_PAGE_PT = 14400

interface Item {
  id: string
  file: File
  url: string
}

interface Result {
  blob: Blob
  pages: number
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

export default function ImagesToPdf() {
  const [items, setItems] = useState<Item[]>([])
  const [pageSize, setPageSize] = useState<PageSize>('a4')
  const [orientation, setOrientation] = useState<Orientation>('auto')
  const [margin, setMargin] = useState('0')
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(0)
  const trackUse = useToolEvent()
  const { create, revoke } = useObjectUrls()

  const addFiles = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name))
    if (images.length < files.length) setError('Some files were skipped because they are not images.')
    else setError('')
    setResult(null)
    const added: Item[] = []
    for (const file of images) {
      try {
        added.push({ id: crypto.randomUUID(), file, url: create(await displayableImage(file)) })
      } catch {
        setError('Some images could not be read and were skipped.')
      }
    }
    setItems((prev) => [...prev, ...added])
    // Convert in the background so "Create PDF" has less left to do. Errors are reported on create.
    added.forEach((item) => prepare(item.file).catch(() => {}))
  }

  const change = (next: Item[]) => {
    setItems(next)
    setResult(null)
  }

  const remove = (id: string) => {
    revoke(items.find((i) => i.id === id)?.url)
    change(items.filter((i) => i.id !== id))
  }

  const clearAll = () => {
    items.forEach((i) => revoke(i.url))
    change([])
    setError('')
  }

  const move = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= items.length) return
    const next = [...items]
    ;[next[index], next[target]] = [next[target], next[index]]
    change(next)
  }

  const marginPt = Math.min(100, Math.max(0, Number(margin) || 0)) * MM_TO_PT

  const buildPdf = async () => {
    setBusy(true)
    setError('')
    try {
      const pdf = await PDFDocument.create()
      for (const [index, item] of items.entries()) {
        setDone(index)
        await tick()
        const { type, bytes: data } = await prepare(item.file)
        const image = type === 'jpg' ? await pdf.embedJpg(data) : await pdf.embedPng(data)
        const iw = image.width
        const ih = image.height

        let pw: number
        let ph: number
        if (pageSize === 'fit') {
          pw = Math.min(MAX_PAGE_PT, iw * PX_TO_PT + marginPt * 2)
          ph = Math.min(MAX_PAGE_PT, ih * PX_TO_PT + marginPt * 2)
        } else {
          const [short, long] = PAGE_POINTS[pageSize]
          const landscape = orientation === 'auto' ? iw > ih : orientation === 'landscape'
          pw = landscape ? long : short
          ph = landscape ? short : long
        }

        const availW = Math.max(1, pw - marginPt * 2)
        const availH = Math.max(1, ph - marginPt * 2)
        const scale = Math.min(availW / iw, availH / ih)
        const dw = iw * scale
        const dh = ih * scale
        const page = pdf.addPage([pw, ph])
        page.drawImage(image, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh })
      }
      const bytes = await pdf.save()
      setResult({ blob: new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), pages: items.length })
      trackUse('create', { count: items.length, format: pageSize })
    } catch (e) {
      setError(e instanceof Error ? `Could not create the PDF: ${e.message}` : 'Could not create the PDF.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <FileDrop
        accept={IMAGE_ACCEPT}
        multiple
        onFiles={addFiles}
        hint="JPEG, PNG, WebP, HEIC (iPhone). Photos are stored as JPEG to keep the PDF small."
      />
      <ErrorText>{error}</ErrorText>

      {items.length > 0 && (
        <>
          <Panel title="Page settings">
            <div className="flex flex-wrap items-end gap-4">
              <div className="w-44">
                <Label htmlFor="pdf-size">Page size</Label>
                <Select
                  id="pdf-size"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(e.target.value as PageSize)
                    setResult(null)
                  }}
                >
                  <option value="fit">Fit to image</option>
                  <option value="a4">A4</option>
                  <option value="letter">Letter</option>
                </Select>
              </div>
              {pageSize !== 'fit' && (
                <div className="w-44">
                  <Label htmlFor="pdf-orientation">Orientation</Label>
                  <Select
                    id="pdf-orientation"
                    value={orientation}
                    onChange={(e) => {
                      setOrientation(e.target.value as Orientation)
                      setResult(null)
                    }}
                  >
                    <option value="auto">Auto (match image)</option>
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </Select>
                </div>
              )}
              <div className="w-32">
                <Label htmlFor="pdf-margin" hint="mm">
                  Margin
                </Label>
                <Input
                  id="pdf-margin"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  value={margin}
                  onChange={(e) => {
                    setMargin(e.target.value)
                    setResult(null)
                  }}
                />
              </div>
            </div>
          </Panel>

          <Panel
            title={`${items.length} image${items.length > 1 ? 's' : ''}`}
            actions={
              <>
                <Button size="sm" variant="ghost" onClick={clearAll}>
                  Clear all
                </Button>
                <Button variant="primary" size="sm" onClick={buildPdf} disabled={busy}>
                  {busy && <LoaderCircle className="animate-spin" />}
                  {busy ? `Processing ${done + 1} of ${items.length}` : 'Create PDF'}
                </Button>
              </>
            }
          >
            <ul className="-my-3 divide-y">
              {items.map((item, index) => (
                <li key={item.id} className="flex items-center gap-3 py-3 text-sm">
                  <span className="w-5 shrink-0 text-center text-xs text-muted">{index + 1}</span>
                  <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border bg-subtle">
                    <img src={item.url} alt="" className="size-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{item.file.name}</p>
                    <p className="text-xs text-muted">{formatBytes(item.file.size)}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Move up"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Move down"
                    disabled={index === items.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button size="sm" variant="ghost" aria-label="Remove" onClick={() => remove(item.id)}>
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}

      {result && (
        <Panel title="PDF ready">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {result.pages} page{result.pages === 1 ? '' : 's'} · <span className="text-fg">{formatBytes(result.blob.size)}</span>
            </p>
            <Button
              variant="primary"
              onClick={() => {
                downloadBlob(result.blob, 'images.pdf')
                trackUse('download', { format: 'pdf' })
              }}
            >
              <Download /> Download images.pdf
            </Button>
          </div>
        </Panel>
      )}
    </div>
  )
}
