import { CircleCheck, Download, LoaderCircle, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { Button, ErrorText, FileDrop, Panel } from '@/components/ui'
import { baseName, canvasToBlob, displayableImage, downloadBlob, formatBytes, loadImage } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'
import { hasPersonalMetadata, inspectImage, type ImageKind, type MetadataReport } from './inspect'
import { useObjectUrls } from './useObjectUrls'

type OutKind = Exclude<ImageKind, 'heic'>
/** Browsers cannot encode HEIC, so iPhone photos are saved as JPEG. */
const OUT: Record<ImageKind, OutKind> = { jpeg: 'jpeg', png: 'png', webp: 'webp', heic: 'jpeg' }
const MIME: Record<OutKind, string> = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const EXT: Record<OutKind, string> = { jpeg: 'jpg', png: 'png', webp: 'webp' }
const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'

interface Cleaned {
  blob: Blob
  after: MetadataReport | null
}

interface Item {
  id: string
  file: File
  url: string
  report: MetadataReport | null
  cleaned?: Cleaned
  error?: string
}

async function stripMetadata(file: File, kind: OutKind): Promise<Blob> {
  const img = await loadImage(file)
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')!
  // Browsers apply the EXIF orientation when decoding, so the output is already upright.
  ctx.drawImage(img, 0, 0)
  const blob = await canvasToBlob(canvas, MIME[kind], kind === 'png' ? undefined : 0.95)
  canvas.width = 0
  canvas.height = 0
  return blob
}

function formatCoord(n: number): string {
  return n.toFixed(5)
}

function Status({ report }: { report: MetadataReport }) {
  const extras = [
    report.hasXmp && 'XMP',
    report.hasIptc && 'IPTC',
    report.hasIcc && 'color profile',
    report.hasText && 'text/comment chunks',
  ].filter(Boolean)
  return (
    <div className="space-y-2 text-xs">
      <p className="text-muted">
        {report.hasExif ? (
          <span className="font-medium text-fg">EXIF data found</span>
        ) : (
          <span>No EXIF data found</span>
        )}
        {extras.length > 0 && <> · also contains {extras.join(', ')}</>}
      </p>

      {report.hasGps && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-danger/40 bg-subtle p-2.5 text-danger">
          <TriangleAlert className="mt-px size-4 shrink-0" />
          <p>
            <span className="font-semibold">GPS location data found.</span> This photo reveals where it was taken
            {report.gps ? ` (${formatCoord(report.gps.lat)}, ${formatCoord(report.gps.lon)})` : ''}.
          </p>
        </div>
      )}

      {report.tags.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded-lg border bg-subtle p-2.5">
          {report.tags.map((t, i) => (
            <div key={`${t.name}-${i}`} className="contents">
              <dt className="text-muted">{t.name}</dt>
              <dd className="truncate">{t.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

export default function MetadataRemover() {
  const [items, setItems] = useState<Item[]>([])
  const [busy, setBusy] = useState(false)
  const trackUse = useToolEvent()
  const { create, revoke } = useObjectUrls()

  const addFiles = async (files: File[]) => {
    const added: Item[] = []
    for (const file of files) {
      const report = await inspectImage(file).catch(() => null)
      if (!report) {
        added.push({ id: crypto.randomUUID(), file, url: '', report: null, error: 'Only JPEG, PNG, WebP and HEIC are supported.' })
      } else {
        const preview = await displayableImage(file).catch(() => null)
        added.push({ id: crypto.randomUUID(), file, url: preview ? create(preview) : '', report })
      }
    }
    setItems((prev) => [...prev, ...added])
  }

  const remove = (id: string) => {
    revoke(items.find((i) => i.id === id)?.url)
    setItems((prev) => prev.filter((i) => i.id !== id))
  }

  const clearAll = () => {
    items.forEach((i) => revoke(i.url))
    setItems([])
  }

  const todo = items.filter((i) => i.report && !i.cleaned)
  const cleaned = items.filter((i) => i.cleaned)

  const runAll = async () => {
    setBusy(true)
    const done = new Map<string, { cleaned?: Cleaned; error?: string }>()
    for (const item of todo) {
      await new Promise((resolve) => setTimeout(resolve, 0))
      try {
        const blob = await stripMetadata(item.file, OUT[item.report!.kind])
        done.set(item.id, { cleaned: { blob, after: await inspectImage(blob).catch(() => null) } })
      } catch (e) {
        done.set(item.id, { error: (e as Error).message })
      }
    }
    setItems((prev) =>
      prev.map((i) => {
        const d = done.get(i.id)
        return d ? { ...i, cleaned: d.cleaned, error: d.error } : i
      }),
    )
    setBusy(false)
    trackUse('strip', { count: todo.length })
  }

  const download = (item: Item) => {
    if (!item.cleaned || !item.report) return
    const ext = EXT[OUT[item.report.kind]]
    downloadBlob(item.cleaned.blob, `${baseName(item.file.name)}-clean.${ext}`)
    trackUse('download', { format: ext })
  }

  const downloadAll = async () => {
    for (const item of cleaned) {
      download(item)
      await new Promise((resolve) => setTimeout(resolve, 300))
    }
  }

  return (
    <div className="space-y-4">
      <FileDrop accept={ACCEPT} multiple onFiles={addFiles} hint="JPEG, PNG, WebP, HEIC (iPhone)" />

      {items.length > 0 && (
        <Panel
          title={`${items.length} image${items.length > 1 ? 's' : ''}`}
          actions={
            <>
              {cleaned.length > 1 && (
                <Button size="sm" onClick={downloadAll}>
                  <Download /> Download all
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={clearAll}>
                Clear all
              </Button>
              <Button variant="primary" size="sm" onClick={runAll} disabled={busy || todo.length === 0}>
                {busy && <LoaderCircle className="animate-spin" />}
                Remove metadata
              </Button>
            </>
          }
        >
          <ul className="-my-4 divide-y">
            {items.map((item) => (
              <li key={item.id} className="flex items-start gap-3 py-4 text-sm">
                <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg border bg-subtle">
                  {item.url && <img src={item.url} alt="" className="size-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <p className="truncate">{item.file.name}</p>
                    <p className="text-xs text-muted">
                      {item.report?.kind.toUpperCase()} · {formatBytes(item.file.size)}
                      {item.cleaned && (
                        <>
                          {' -> '}
                          <span className="text-fg">
                            {formatBytes(item.cleaned.blob.size)}
                            {item.report?.kind === 'heic' && ' JPEG'}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  {item.report && <Status report={item.report} />}
                  {item.cleaned && (
                    <p className="flex items-center gap-1.5 text-xs text-success">
                      <CircleCheck className="size-4" />
                      {item.cleaned.after && !hasPersonalMetadata(item.cleaned.after)
                        ? 'Cleaned. A re-scan found no EXIF, GPS or other personal data in the new file.'
                        : 'Cleaned.'}
                    </p>
                  )}
                  <ErrorText>{item.error}</ErrorText>
                </div>
                {item.cleaned && (
                  <Button size="sm" onClick={() => download(item)}>
                    <Download /> Download
                  </Button>
                )}
                <Button size="sm" variant="ghost" aria-label="Remove" onClick={() => remove(item.id)}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t pt-3 text-xs text-muted">
            Images are re-encoded through a canvas, which drops all metadata including embedded color profiles.
            Format and dimensions are kept (JPEG and WebP are saved at 95% quality). HEIC photos from iPhone are
            saved as JPEG, because browsers cannot write HEIC. Rotation from the EXIF
            orientation is applied to the pixels.
          </p>
        </Panel>
      )}
    </div>
  )
}
