import { Download, FileText, LoaderCircle, X } from 'lucide-react'
import { PDFDocument } from 'pdf-lib'
import { useMemo, useState } from 'react'
import { Button, ErrorText, FileDrop, Input, Label, Panel, Segmented } from '@/components/ui'
import { baseName, downloadBlob, formatBytes } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'
import { describePdfError, loadPdf, pdfBlob } from './pdf'
import { parseRanges } from './ranges'

type Mode = 'range' | 'each'

interface Loaded {
  name: string
  size: number
  doc: PDFDocument
  pages: number
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

async function extract(doc: PDFDocument, indices: number[]): Promise<Blob> {
  const out = await PDFDocument.create()
  const pages = await out.copyPages(doc, indices)
  pages.forEach((p) => out.addPage(p))
  return pdfBlob(await out.save())
}

export default function PdfSplit() {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [mode, setMode] = useState<Mode>('range')
  const [rangeText, setRangeText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const trackUse = useToolEvent()

  const onFiles = async ([file]: File[]) => {
    if (!file) return
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      setError('Please choose a PDF file.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const doc = await loadPdf(file)
      setLoaded({ name: file.name, size: file.size, doc, pages: doc.getPageCount() })
      setRangeText('')
    } catch (e) {
      setError(describePdfError(e))
    } finally {
      setBusy(false)
    }
  }

  const parsed = useMemo(
    () => (loaded && mode === 'range' ? parseRanges(rangeText, loaded.pages) : null),
    [loaded, mode, rangeText],
  )

  const extractRange = async () => {
    if (!loaded || !parsed?.pages) return
    setBusy(true)
    setError('')
    try {
      const blob = await extract(loaded.doc, parsed.pages)
      downloadBlob(blob, `${baseName(loaded.name)}-pages.pdf`)
      trackUse('extract', { count: parsed.pages.length })
    } catch (e) {
      setError(describePdfError(e))
    } finally {
      setBusy(false)
    }
  }

  const splitAll = async () => {
    if (!loaded) return
    setBusy(true)
    setError('')
    try {
      const digits = String(loaded.pages).length
      for (let i = 0; i < loaded.pages; i++) {
        setProgress(`Page ${i + 1} of ${loaded.pages}`)
        const blob = await extract(loaded.doc, [i])
        downloadBlob(blob, `${baseName(loaded.name)}-page-${String(i + 1).padStart(digits, '0')}.pdf`)
        await wait(250)
      }
      trackUse('split', { count: loaded.pages })
    } catch (e) {
      setError(describePdfError(e))
    } finally {
      setProgress('')
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {!loaded && <FileDrop accept="application/pdf,.pdf" onFiles={onFiles} hint={busy ? 'Reading PDF...' : 'One PDF file'} />}
      <ErrorText>{error}</ErrorText>

      {loaded && (
        <Panel
          title="Split options"
          actions={
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setLoaded(null)
                setError('')
              }}
            >
              <X /> Remove
            </Button>
          }
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg border bg-subtle">
                <FileText className="size-5 text-muted" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm">{loaded.name}</p>
                <p className="text-xs text-muted">
                  {formatBytes(loaded.size)} · {loaded.pages} page{loaded.pages === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: 'range', label: 'Extract pages' },
                { value: 'each', label: 'Split every page' },
              ]}
            />

            {mode === 'range' ? (
              <div className="space-y-3">
                <div className="max-w-md">
                  <Label htmlFor="split-range" hint={`1-${loaded.pages}`}>
                    Pages
                  </Label>
                  <Input
                    id="split-range"
                    value={rangeText}
                    onChange={(e) => setRangeText(e.target.value)}
                    placeholder="1-3,5,8-10"
                    autoComplete="off"
                    spellCheck={false}
                    className="font-mono"
                  />
                </div>
                {rangeText.trim() && parsed?.error && <ErrorText>{parsed.error}</ErrorText>}
                {parsed?.pages && (
                  <p className="text-xs text-muted">
                    {parsed.pages.length} page{parsed.pages.length === 1 ? '' : 's'} will be saved into one PDF.
                  </p>
                )}
                <Button variant="primary" onClick={extractRange} disabled={busy || !parsed?.pages}>
                  {busy ? <LoaderCircle className="animate-spin" /> : <Download />} Extract and download
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted">
                  Creates {loaded.pages} separate PDF{loaded.pages === 1 ? '' : 's'}, one per page, downloaded one
                  after another.
                  {loaded.pages > 10 && ' Your browser may ask permission to download multiple files.'}
                </p>
                <Button variant="primary" onClick={splitAll} disabled={busy}>
                  {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
                  {progress || 'Split and download'}
                </Button>
              </div>
            )}
          </div>
        </Panel>
      )}
    </div>
  )
}
