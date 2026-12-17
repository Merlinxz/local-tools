import { ShieldCheck, Upload } from 'lucide-react'
import { useId, useRef, useState, type DragEvent } from 'react'
import { cn } from '@/lib/cn'

/**
 * Drag-and-drop / click-to-pick file input. Files are only read in the browser.
 * `accept` follows the <input accept> format, e.g. "image/*" or ".pdf,application/pdf".
 */
export function FileDrop({
  onFiles,
  accept,
  multiple = false,
  hint,
  className,
}: {
  onFiles: (files: File[]) => void
  accept?: string
  multiple?: boolean
  hint?: string
  className?: string
}) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handle = (list: FileList | null) => {
    if (!list?.length) return
    const files = Array.from(list)
    onFiles(multiple ? files : files.slice(0, 1))
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    handle(e.dataTransfer.files)
  }

  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition',
        dragging ? 'border-fg bg-subtle' : 'hover:border-ring hover:bg-subtle/60',
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-full border bg-card">
        <Upload className="size-5" />
      </span>
      <span className="text-sm font-medium">
        Drop {multiple ? 'files' : 'a file'} here or <span className="underline underline-offset-4">browse</span>
      </span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
      <span className="inline-flex items-center gap-1.5 text-xs text-muted">
        <ShieldCheck className="size-3.5" /> Processed on your device. Nothing is uploaded.
      </span>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          handle(e.target.files)
          e.target.value = ''
        }}
      />
    </label>
  )
}
