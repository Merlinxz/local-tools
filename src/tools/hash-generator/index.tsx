import { FileText, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button, CopyButton, ErrorText, FileDrop, Input, Label, Panel, Segmented, TextArea } from '@/components/ui'
import { formatBytes } from '@/lib/files'
import { cn } from '@/lib/cn'
import { useToolEvent } from '../useToolEvent'

const ALGORITHMS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const
type Algorithm = (typeof ALGORITHMS)[number]
type Digests = Record<Algorithm, Uint8Array>
type Source = 'text' | 'file'

function toHex(bytes: Uint8Array, upper: boolean): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return upper ? hex.toUpperCase() : hex
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}

async function digestAll(data: BufferSource): Promise<Digests> {
  const entries = await Promise.all(
    ALGORITHMS.map(async (alg) => [alg, new Uint8Array(await crypto.subtle.digest(alg, data))] as const),
  )
  return Object.fromEntries(entries) as Digests
}

export default function HashGenerator() {
  const [source, setSource] = useState<Source>('text')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [digests, setDigests] = useState<Digests | null>(null)
  const [error, setError] = useState('')
  const [upper, setUpper] = useState(false)
  const [compare, setCompare] = useState('')
  const trackUse = useToolEvent()

  const hasInput = source === 'text' ? text.length > 0 : file !== null

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (source === 'text' && !text) return setDigests(null)
      if (source === 'file' && !file) return setDigests(null)
      try {
        const data = source === 'text' ? new TextEncoder().encode(text) : await file!.arrayBuffer()
        const result = await digestAll(data)
        if (cancelled) return
        setDigests(result)
        setError('')
      } catch {
        if (cancelled) return
        setDigests(null)
        setError('Could not compute the hash. The file may be unreadable.')
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [source, text, file])

  const shown = hasInput ? digests : null

  // Which algorithm (and encoding) the compare value matches, if any.
  const match = useMemo(() => {
    const value = compare.replace(/\s+/g, '')
    if (!value || !shown) return null
    for (const alg of ALGORITHMS) {
      const hex = toHex(shown[alg], false)
      const b64 = toBase64(shown[alg])
      if (value.toLowerCase() === hex) return `${alg} (hex)`
      if (value === b64) return `${alg} (Base64)`
    }
    return false
  }, [compare, shown])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <Segmented
          value={source}
          onChange={(v) => {
            setSource(v)
            setError('')
          }}
          options={[
            { value: 'text', label: 'Text' },
            { value: 'file', label: 'File' },
          ]}
        />
        <Segmented
          value={upper ? 'upper' : 'lower'}
          onChange={(v) => setUpper(v === 'upper')}
          options={[
            { value: 'lower', label: 'abcdef' },
            { value: 'upper', label: 'ABCDEF' },
          ]}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={source === 'text' ? 'Text' : 'File'}>
          {source === 'text' ? (
            <TextArea
              mono
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                trackUse('hash', { format: 'text' })
              }}
              placeholder="Type or paste text to hash..."
              aria-label="Text to hash"
            />
          ) : file ? (
            <div className="flex items-center gap-3 rounded-lg border bg-subtle p-3 text-sm">
              <FileText className="size-5 shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <p className="truncate">{file.name}</p>
                <p className="text-xs text-muted">{formatBytes(file.size)}</p>
              </div>
              <Button size="sm" variant="ghost" aria-label="Remove file" onClick={() => setFile(null)}>
                <X />
              </Button>
            </div>
          ) : (
            <FileDrop
              onFiles={(files) => {
                setFile(files[0])
                trackUse('hash', { format: 'file' })
              }}
              hint="Any file type"
            />
          )}
          <div className="mt-3">
            <ErrorText>{error}</ErrorText>
          </div>
        </Panel>

        <Panel title="Hashes">
          <div className="space-y-4">
            {ALGORITHMS.map((alg) => {
              const bytes = shown?.[alg]
              const hex = bytes ? toHex(bytes, upper) : ''
              const b64 = bytes ? toBase64(bytes) : ''
              return (
                <div key={alg}>
                  <Label htmlFor={`hex-${alg}`}>{alg}</Label>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Input
                        id={`hex-${alg}`}
                        readOnly
                        value={hex}
                        placeholder="Hex"
                        className="bg-subtle font-mono text-xs"
                        aria-label={`${alg} hex`}
                      />
                      <CopyButton text={hex} label="Hex" onClickCapture={() => trackUse('copy', { format: 'hex' })} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        readOnly
                        value={b64}
                        placeholder="Base64"
                        className="bg-subtle font-mono text-xs"
                        aria-label={`${alg} Base64`}
                      />
                      <CopyButton text={b64} label="B64" onClickCapture={() => trackUse('copy', { format: 'base64' })} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </Panel>
      </div>

      <Panel title="Compare">
        <Label htmlFor="hash-compare">Paste a known hash (hex or Base64) to verify it</Label>
        <Input
          id="hash-compare"
          value={compare}
          onChange={(e) => {
            setCompare(e.target.value)
            trackUse('compare')
          }}
          placeholder="e.g. e3b0c44298fc1c149afbf4c8996fb924..."
          className="font-mono text-xs"
          spellCheck={false}
        />
        {compare.trim() && (
          <p
            role="status"
            className={cn('mt-3 text-sm font-medium', match ? 'text-success' : 'text-danger')}
          >
            {!shown ? (
              <span className="text-muted">Provide text or a file first.</span>
            ) : match ? (
              `Match: ${match}`
            ) : (
              'No match against any computed hash.'
            )}
          </p>
        )}
      </Panel>
    </div>
  )
}
