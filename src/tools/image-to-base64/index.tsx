import { X } from 'lucide-react'
import { useState } from 'react'
import { Button, CopyButton, ErrorText, FileDrop, Panel, TextArea } from '@/components/ui'
import { displayableImage, formatBytes, IMAGE_ACCEPT, isHeic, loadImage } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'
import { useObjectUrls } from './useObjectUrls'

interface Loaded {
  name: string
  type: string
  size: number
  url: string
  width: number
  height: number
  dataUri: string
  heic: boolean
}

const PREVIEW_LIMIT = 3000

function readDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read this file.'))
    reader.readAsDataURL(file)
  })
}

function OutputBlock({ title, text, onCopy }: { title: string; text: string; onCopy: () => void }) {
  const truncated = text.length > PREVIEW_LIMIT
  return (
    <Panel title={title} actions={<CopyButton text={text} onClickCapture={onCopy} />}>
      <TextArea
        mono
        readOnly
        value={truncated ? `${text.slice(0, PREVIEW_LIMIT)}...` : text}
        className="min-h-28 bg-subtle break-all"
        aria-label={title}
      />
      {truncated && (
        <p className="mt-2 text-xs text-muted">
          Showing the first {PREVIEW_LIMIT.toLocaleString()} of {text.length.toLocaleString()} characters. Copy
          includes everything.
        </p>
      )}
    </Panel>
  )
}

export default function ImageToBase64() {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const trackUse = useToolEvent()
  const { create, revoke } = useObjectUrls()

  const onFiles = async ([file]: File[]) => {
    if (!file) return
    const heic = await isHeic(file)
    if (!file.type.startsWith('image/') && !heic) {
      setError('Please choose an image file.')
      return
    }
    setError('')
    setBusy(true)
    try {
      let dataUri = await readDataUri(file)
      // Windows and some browsers report no MIME type, or application/octet-stream, for .heic files.
      const type = heic && !file.type.startsWith('image/') ? 'image/heic' : file.type
      if (type !== file.type) dataUri = dataUri.replace(/^data:[^;,]*/, `data:${type}`)
      let width = 0
      let height = 0
      try {
        const img = await loadImage(file)
        width = img.naturalWidth
        height = img.naturalHeight
      } catch {
        // Some SVGs have no intrinsic size; still encode them.
      }
      const url = create(await displayableImage(file))
      revoke(loaded?.url)
      setLoaded({ name: file.name, type, size: file.size, url, width, height, dataUri, heic })
      trackUse('encode', { format: type.replace('image/', '').replace(/[^a-z0-9]/g, '') })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const clear = () => {
    revoke(loaded?.url)
    setLoaded(null)
    setError('')
  }

  const dataUri = loaded?.dataUri ?? ''
  const base64 = dataUri.slice(dataUri.indexOf(',') + 1)
  const dims = loaded && loaded.width > 0 ? ` width="${loaded.width}" height="${loaded.height}"` : ''
  const css = `background-image: url("${dataUri}");`
  const html = `<img src="${dataUri}" alt=""${dims} />`
  const copied = (what: string) => () => trackUse('copy', { format: what })

  return (
    <div className="space-y-4">
      <FileDrop
        accept={IMAGE_ACCEPT}
        onFiles={onFiles}
        hint={busy ? 'Encoding...' : 'PNG, JPEG, WebP, HEIC (iPhone), GIF, SVG, ICO'}
      />
      <ErrorText>{error}</ErrorText>

      {loaded && (
        <>
          <Panel
            title="Image"
            actions={
              <Button size="sm" variant="ghost" onClick={clear}>
                <X /> Remove
              </Button>
            }
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="grid h-40 w-full place-items-center overflow-hidden rounded-lg border bg-subtle sm:w-56">
                <img src={loaded.url} alt="Preview" className="max-h-full max-w-full object-contain" />
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted">Name</dt>
                <dd className="truncate">{loaded.name}</dd>
                <dt className="text-muted">Type</dt>
                <dd>{loaded.type}</dd>
                <dt className="text-muted">Dimensions</dt>
                <dd>{loaded.width > 0 ? `${loaded.width} x ${loaded.height} px` : 'Unknown'}</dd>
                <dt className="text-muted">File size</dt>
                <dd>{formatBytes(loaded.size)}</dd>
                <dt className="text-muted">Base64 size</dt>
                <dd>
                  {formatBytes(base64.length)} ({base64.length.toLocaleString()} characters)
                </dd>
              </dl>
            </div>
            {loaded.heic && (
              <p className="mt-3 text-xs text-muted">
                HEIC data URIs only display in Safari. For use on the web, convert the photo to JPEG or WebP first with
                the Image Converter.
              </p>
            )}
            {loaded.size > 1024 * 1024 && (
              <p className="mt-3 text-xs text-muted">
                Large images make heavy data URIs. Consider resizing or compressing the image first.
              </p>
            )}
          </Panel>

          <OutputBlock title="Raw Base64" text={base64} onCopy={copied('base64')} />
          <OutputBlock title="Data URI" text={dataUri} onCopy={copied('datauri')} />
          <OutputBlock title="CSS background-image" text={css} onCopy={copied('css')} />
          <OutputBlock title="HTML img tag" text={html} onCopy={copied('html')} />
        </>
      )}
    </div>
  )
}
