export type Kind = 'text' | 'wifi' | 'email'
export type Security = 'WPA' | 'WEP' | 'nopass'

export interface WifiFields {
  ssid: string
  password: string
  security: Security
  hidden: boolean
}

export interface EmailFields {
  to: string
  subject: string
  body: string
}

/** Escape the characters that have meaning inside a WIFI: payload. */
function escapeWifi(value: string): string {
  return value.replace(/[\\;,:"]/g, (ch) => `\\${ch}`)
}

export function wifiPayload({ ssid, password, security, hidden }: WifiFields): string {
  if (!ssid) return ''
  const pass = security === 'nopass' ? '' : `P:${escapeWifi(password)};`
  return `WIFI:T:${security};S:${escapeWifi(ssid)};${pass}${hidden ? 'H:true;' : ''};`
}

export function emailPayload({ to, subject, body }: EmailFields): string {
  if (!to.trim()) return ''
  const params: string[] = []
  if (subject) params.push(`subject=${encodeURIComponent(subject)}`)
  if (body) params.push(`body=${encodeURIComponent(body)}`)
  return `mailto:${to.trim()}${params.length ? `?${params.join('&')}` : ''}`
}
