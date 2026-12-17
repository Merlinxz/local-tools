import { ArrowDownUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, Checkbox, CopyButton, ErrorText, Panel, Segmented, TextArea } from '@/components/ui'
import { useToolEvent } from '../useToolEvent'

type Mode = 'encode' | 'decode'

function encode(text: string, urlSafe: boolean): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  const b64 = btoa(binary)
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64
}

function decode(b64: string): string {
  let clean = b64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  while (clean.length % 4) clean += '='
  const binary = atob(clean)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

export default function Base64Tool() {
  const [mode, setMode] = useState<Mode>('encode')
  const [input, setInput] = useState('')
  const [urlSafe, setUrlSafe] = useState(false)
  const trackUse = useToolEvent()

  const { output, error } = useMemo(() => {
    if (!input) return { output: '', error: '' }
    try {
      return { output: mode === 'encode' ? encode(input, urlSafe) : decode(input), error: '' }
    } catch {
      return { output: '', error: 'Input is not valid Base64 (or does not decode to UTF-8 text).' }
    }
  }, [input, mode, urlSafe])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'encode', label: 'Encode' },
            { value: 'decode', label: 'Decode' },
          ]}
        />
        {mode === 'encode' && (
          <Checkbox label="URL-safe" checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} />
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={mode === 'encode' ? 'Text' : 'Base64'}>
          <TextArea
            mono
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              trackUse(mode)
            }}
            placeholder={mode === 'encode' ? 'Type or paste text...' : 'Paste Base64...'}
            aria-label="Input"
          />
          <div className="mt-3">
            <ErrorText>{error}</ErrorText>
          </div>
        </Panel>
        <Panel
          title={mode === 'encode' ? 'Base64' : 'Text'}
          actions={
            <>
              <Button
                size="sm"
                variant="ghost"
                disabled={!output}
                onClick={() => {
                  setInput(output)
                  setMode(mode === 'encode' ? 'decode' : 'encode')
                }}
              >
                <ArrowDownUp /> Swap
              </Button>
              <CopyButton text={output} />
            </>
          }
        >
          <TextArea mono readOnly value={output} className="bg-subtle" aria-label="Output" />
        </Panel>
      </div>
    </div>
  )
}
