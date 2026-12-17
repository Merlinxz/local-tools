import { ArrowDownUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, CopyButton, ErrorText, Input, Panel, Segmented, TextArea } from '@/components/ui'
import { useToolEvent } from '../useToolEvent'

type Mode = 'encode' | 'decode'
type Method = 'component' | 'uri'

function transform(input: string, mode: Mode, method: Method): string {
  if (mode === 'encode') return method === 'component' ? encodeURIComponent(input) : encodeURI(input)
  return method === 'component' ? decodeURIComponent(input) : decodeURI(input)
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <tr className="border-b last:border-b-0">
      <th scope="row" className="text-muted w-32 py-2 pr-3 text-left align-top text-xs font-medium whitespace-nowrap">
        {label}
      </th>
      <td className="py-2 font-mono text-[13px] break-all">{value || <span className="text-muted">(empty)</span>}</td>
    </tr>
  )
}

function UrlParser() {
  const [raw, setRaw] = useState('')
  const trackUse = useToolEvent()

  const { url, error } = useMemo(() => {
    const value = raw.trim()
    if (!value) return { url: null, error: '' }
    try {
      return { url: new URL(value), error: '' }
    } catch {
      return { url: null, error: 'Enter a full URL including the scheme, e.g. https://example.com/path?x=1' }
    }
  }, [raw])

  const params = url ? [...url.searchParams.entries()] : []

  return (
    <Panel title="URL parser">
      <div className="space-y-4">
        <Input
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value)
            trackUse('parse')
          }}
          placeholder="https://user@example.com:8080/path/to/page?q=hello&lang=en#section"
          className="font-mono text-[13px]"
          aria-label="URL to parse"
          spellCheck={false}
          autoComplete="off"
        />
        <ErrorText>{error}</ErrorText>

        {url && (
          <div className="grid gap-4 lg:grid-cols-2">
            <table className="w-full self-start">
              <tbody>
                <Row label="Protocol" value={url.protocol} />
                <Row label="Username" value={url.username} />
                <Row label="Password" value={url.password} />
                <Row label="Host" value={url.hostname} />
                <Row label="Port" value={url.port} />
                <Row label="Path" value={url.pathname} />
                <Row label="Query" value={url.search} />
                <Row label="Hash" value={url.hash} />
                <Row label="Origin" value={url.origin === 'null' ? '' : url.origin} />
              </tbody>
            </table>

            <div>
              <h3 className="text-muted mb-2 text-xs font-medium">Query parameters ({params.length})</h3>
              {params.length === 0 ? (
                <p className="text-muted text-sm">No query parameters.</p>
              ) : (
                <div className="overflow-auto rounded-lg border">
                  <table className="w-full text-left">
                    <thead className="bg-subtle text-muted text-xs">
                      <tr>
                        <th className="px-3 py-2 font-medium">Key</th>
                        <th className="px-3 py-2 font-medium">Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {params.map(([k, v], i) => (
                        <tr key={i} className="border-t align-top font-mono text-[13px]">
                          <td className="px-3 py-2 break-all">{k}</td>
                          <td className="px-3 py-2 break-all">{v || <span className="text-muted">(empty)</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Panel>
  )
}

export default function UrlEncoder() {
  const [mode, setMode] = useState<Mode>('encode')
  const [method, setMethod] = useState<Method>('component')
  const [input, setInput] = useState('')
  const trackUse = useToolEvent()

  const { output, error } = useMemo(() => {
    if (!input) return { output: '', error: '' }
    try {
      return { output: transform(input, mode, method), error: '' }
    } catch {
      return { output: '', error: 'Input contains a malformed percent-encoded sequence.' }
    }
  }, [input, mode, method])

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
        <Segmented
          value={method}
          onChange={setMethod}
          options={[
            { value: 'component', label: 'Component' },
            { value: 'uri', label: 'Full URI' },
          ]}
        />
        <p className="text-muted text-xs">
          {method === 'component'
            ? 'encodeURIComponent: escapes everything except letters, digits and - _ . ! ~ * \' ( )'
            : 'encodeURI: keeps URL structure characters such as : / ? # & ='}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={mode === 'encode' ? 'Text' : 'Encoded text'}>
          <TextArea
            mono
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              trackUse(mode, { format: method })
            }}
            placeholder={mode === 'encode' ? 'Type or paste text...' : 'Paste percent-encoded text...'}
            aria-label="Input"
          />
          <div className="mt-3">
            <ErrorText>{error}</ErrorText>
          </div>
        </Panel>
        <Panel
          title={mode === 'encode' ? 'Encoded text' : 'Text'}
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
              <CopyButton text={output} onClickCapture={() => trackUse('copy')} />
            </>
          }
        >
          <TextArea mono readOnly value={output} className="bg-subtle" aria-label="Output" />
        </Panel>
      </div>

      <UrlParser />
    </div>
  )
}
