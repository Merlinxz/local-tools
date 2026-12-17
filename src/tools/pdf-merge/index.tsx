import { ArrowDown, ArrowUp, Download, FileText, LoaderCircle, X } from 'lucide-react'
import { PDFDocument } from 'pdf-lib'
import { useState } from 'react'
import { Button, ErrorText, FileDrop, Panel } from '@/components/ui'
import { downloadBlob, formatBytes } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'
import { describePdfError, loadPdf, pdfBlob } from './pdf'

interface Item {
  id: string
  file: File
  pages: number
  error?: string
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

export default function PdfMerge() {
  const [items, setItems] = useState<Item[]>([])
  const [result, setResult] = useState<Blob | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const trackUse = useToolEvent()

  const addFiles = async (files: File[]) => {
    setLoading(true)
    const added: Item[] = []
    for (const file of files) {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
      if (!isPdf) {
        added.push({ id: crypto.randomUUID(), file, pages: 0, error: 'Not a PDF file.' })
        continue
      }
      try {
        const doc = await loadPdf(file)
        added.push({ id: crypto.randomUUID(), file, pages: doc.getPageCount() })
      } catch (e) {
        added.push({ id: crypto.randomUUID(), file, pages: 0, error: describePdfError(e) })
      }
    }
    setItems((prev) => [...prev, ...added])
    setResult(null)
    setLoading(false)
  }

  const change = (next: Item[]) => {
    setItems(next)
    setResult(null)
  }

  const move = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= items.length) return
    const next = [...items]
    ;[next[index], next[target]] = [next[target], next[index]]
    change(next)
  }

  const valid = items.filter((i) => !i.error)
  const totalPages = valid.reduce((sum, i) => sum + i.pages, 0)

  const merge = async () => {
    setBusy(true)
    setError('')
    try {
      const out = await PDFDocument.create()
      for (const item of valid) {
        await tick()
        const src = await loadPdf(item.file)
        const pages = await out.copyPages(src, src.getPageIndices())
        pages.forEach((p) => out.addPage(p))
      }
      setResult(pdfBlob(await out.save()))
      trackUse('merge', { count: valid.length })
    } catch (e) {
      setError(describePdfError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <FileDrop
        accept="application/pdf,.pdf"
        multiple
        onFiles={addFiles}
        hint={loading ? 'Reading PDFs...' : 'Add two or more PDF files'}
      />

      {items.length > 0 && (
        <Panel
          title={`${items.length} file${items.length > 1 ? 's' : ''}${valid.length ? ` · ${totalPages} pages` : ''}`}
          actions={
            <>
              <Button size="sm" variant="ghost" onClick={() => change([])}>
                Clear all
              </Button>
              <Button variant="primary" size="sm" onClick={merge} disabled={busy || valid.length < 2}>
                {busy && <LoaderCircle className="animate-spin" />}
                Merge PDFs
              </Button>
            </>
          }
        >
          <ul className="-my-3 divide-y">
            {items.map((item, index) => (
              <li key={item.id} className="flex items-center gap-3 py-3 text-sm">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border bg-subtle">
                  <FileText className="size-5 text-muted" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate">{item.file.name}</p>
                  <p className="text-xs text-muted">
                    {formatBytes(item.file.size)}
                    {!item.error && ` · ${item.pages} page${item.pages === 1 ? '' : 's'}`}
                  </p>
                  <ErrorText>{item.error}</ErrorText>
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
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Remove"
                  onClick={() => change(items.filter((i) => i.id !== item.id))}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
          {valid.length < 2 && (
            <p className="mt-3 border-t pt-3 text-xs text-muted">Add at least two valid PDFs to merge them.</p>
          )}
        </Panel>
      )}

      <ErrorText>{error}</ErrorText>

      {result && (
        <Panel title="Merged PDF">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {totalPages} pages · <span className="text-fg">{formatBytes(result.size)}</span>
            </p>
            <Button
              variant="primary"
              onClick={() => {
                downloadBlob(result, 'merged.pdf')
                trackUse('download', { format: 'pdf' })
              }}
            >
              <Download /> Download merged.pdf
            </Button>
          </div>
        </Panel>
      )}
    </div>
  )
}
