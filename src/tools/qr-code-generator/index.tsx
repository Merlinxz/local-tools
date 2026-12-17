import QRCode from 'qrcode'
import { Download } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button, Checkbox, ErrorText, Input, Label, Panel, Segmented, Select, TextArea } from '@/components/ui'
import { canvasToBlob, downloadBlob, downloadText } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'
import { emailPayload, wifiPayload, type EmailFields, type Kind, type Security, type WifiFields } from './payload'

type Level = 'L' | 'M' | 'Q' | 'H'

export default function QrCodeGenerator() {
  const [kind, setKind] = useState<Kind>('text')
  const [text, setText] = useState('')
  const [wifi, setWifi] = useState<WifiFields>({ ssid: '', password: '', security: 'WPA', hidden: false })
  const [email, setEmail] = useState<EmailFields>({ to: '', subject: '', body: '' })
  const [size, setSize] = useState(320)
  const [margin, setMargin] = useState(2)
  const [level, setLevel] = useState<Level>('M')
  const [fg, setFg] = useState('#000000')
  const [bg, setBg] = useState('#ffffff')
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  const trackUse = useToolEvent()

  const payload = kind === 'text' ? text : kind === 'wifi' ? wifiPayload(wifi) : emailPayload(email)

  const options = useMemo(
    () => ({ width: size, margin, errorCorrectionLevel: level, color: { dark: fg, light: bg } }),
    [size, margin, level, fg, bg],
  )

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!payload) {
        setPreview('')
        setError('')
        return
      }
      try {
        const url = await QRCode.toDataURL(payload, options)
        if (cancelled) return
        setPreview(url)
        setError('')
      } catch {
        if (cancelled) return
        setPreview('')
        setError('This content is too long to fit in a QR code at this error correction level.')
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [payload, options])

  const downloadPng = async () => {
    const canvas = document.createElement('canvas')
    await QRCode.toCanvas(canvas, payload, options)
    downloadBlob(await canvasToBlob(canvas, 'image/png'), 'qrcode.png')
    trackUse('download', { format: 'png' })
  }

  const downloadSvg = async () => {
    const svg = await QRCode.toString(payload, { ...options, type: 'svg' })
    downloadText(svg, 'qrcode.svg', 'image/svg+xml')
    trackUse('download', { format: 'svg' })
  }

  const setW = <K extends keyof WifiFields>(key: K, value: WifiFields[K]) => setWifi((w) => ({ ...w, [key]: value }))
  const setE = <K extends keyof EmailFields>(key: K, value: EmailFields[K]) => setEmail((m) => ({ ...m, [key]: value }))
  const used = () => trackUse('generate', { format: kind })

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Panel
          title="Content"
          actions={
            <Segmented
              value={kind}
              onChange={setKind}
              options={[
                { value: 'text', label: 'Text / URL' },
                { value: 'wifi', label: 'Wi-Fi' },
                { value: 'email', label: 'Email' },
              ]}
            />
          }
        >
          {kind === 'text' && (
            <TextArea
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                used()
              }}
              placeholder="https://example.com"
              aria-label="Text or URL"
              className="min-h-32"
            />
          )}
          {kind === 'wifi' && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="qr-ssid">Network name (SSID)</Label>
                <Input
                  id="qr-ssid"
                  value={wifi.ssid}
                  onChange={(e) => {
                    setW('ssid', e.target.value)
                    used()
                  }}
                  autoComplete="off"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="qr-sec">Security</Label>
                  <Select id="qr-sec" value={wifi.security} onChange={(e) => setW('security', e.target.value as Security)}>
                    <option value="WPA">WPA / WPA2 / WPA3</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">None</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="qr-pass">Password</Label>
                  <Input
                    id="qr-pass"
                    value={wifi.password}
                    disabled={wifi.security === 'nopass'}
                    onChange={(e) => setW('password', e.target.value)}
                    autoComplete="off"
                  />
                </div>
              </div>
              <Checkbox label="Hidden network" checked={wifi.hidden} onChange={(e) => setW('hidden', e.target.checked)} />
            </div>
          )}
          {kind === 'email' && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="qr-to">Recipient</Label>
                <Input
                  id="qr-to"
                  type="email"
                  value={email.to}
                  onChange={(e) => {
                    setE('to', e.target.value)
                    used()
                  }}
                  placeholder="name@example.com"
                />
              </div>
              <div>
                <Label htmlFor="qr-subject">Subject</Label>
                <Input id="qr-subject" value={email.subject} onChange={(e) => setE('subject', e.target.value)} />
              </div>
              <div>
                <Label htmlFor="qr-body">Message</Label>
                <TextArea id="qr-body" value={email.body} onChange={(e) => setE('body', e.target.value)} className="min-h-24" />
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Style">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="qr-size" hint={`${size} px`}>
                Size
              </Label>
              <input
                id="qr-size"
                type="range"
                min={128}
                max={1024}
                step={16}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                className="h-8 w-full cursor-pointer accent-current"
              />
            </div>
            <div>
              <Label htmlFor="qr-margin" hint={`${margin} modules`}>
                Margin
              </Label>
              <input
                id="qr-margin"
                type="range"
                min={0}
                max={10}
                value={margin}
                onChange={(e) => setMargin(Number(e.target.value))}
                className="h-8 w-full cursor-pointer accent-current"
              />
            </div>
            <div>
              <Label htmlFor="qr-level">Error correction</Label>
              <Select id="qr-level" value={level} onChange={(e) => setLevel(e.target.value as Level)}>
                <option value="L">Low (7%)</option>
                <option value="M">Medium (15%)</option>
                <option value="Q">Quartile (25%)</option>
                <option value="H">High (30%)</option>
              </Select>
            </div>
            <div className="flex gap-4">
              <div>
                <Label htmlFor="qr-fg">Foreground</Label>
                <input
                  id="qr-fg"
                  type="color"
                  value={fg}
                  onChange={(e) => setFg(e.target.value)}
                  className="h-10 w-16 cursor-pointer rounded-lg border bg-card p-1"
                />
              </div>
              <div>
                <Label htmlFor="qr-bg">Background</Label>
                <input
                  id="qr-bg"
                  type="color"
                  value={bg}
                  onChange={(e) => setBg(e.target.value)}
                  className="h-10 w-16 cursor-pointer rounded-lg border bg-card p-1"
                />
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <Panel
        title="Preview"
        actions={
          <>
            <Button size="sm" disabled={!preview} onClick={() => void downloadPng()}>
              <Download /> PNG
            </Button>
            <Button size="sm" disabled={!preview} onClick={() => void downloadSvg()}>
              <Download /> SVG
            </Button>
          </>
        }
      >
        <div className="grid min-h-64 place-items-center rounded-lg border bg-subtle p-4">
          {preview ? (
            <img src={preview} alt="Generated QR code" width={size} height={size} className="h-auto max-w-full rounded-sm" />
          ) : (
            <p className="text-sm text-muted">Enter some content to generate a QR code.</p>
          )}
        </div>
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      </Panel>
    </div>
  )
}
