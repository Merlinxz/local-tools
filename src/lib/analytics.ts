/**
 * Privacy-first analytics via Umami (cookieless, no personal data).
 *
 * Only anonymous, aggregate usage is recorded: page views, which tool was opened,
 * and which action was used. Never file contents, file names, text input, or results.
 *
 * Every event passes through `sanitize`, which only allows known keys and short,
 * slug-like values. Anything that could carry user content is dropped.
 *
 * Configure with VITE_UMAMI_SRC and VITE_UMAMI_WEBSITE_ID (see .env.example).
 * Without them, events are only logged to the console in dev.
 */

export type EventName = 'pageview' | 'tool_open' | 'tool_use' | 'theme_change'

type PropValue = string | number | boolean
export type EventProps = Partial<Record<AllowedKey, PropValue>>

const ALLOWED_KEYS = ['path', 'tool', 'action', 'category', 'format', 'theme', 'count'] as const
type AllowedKey = (typeof ALLOWED_KEYS)[number]

const SAFE_VALUE = /^[a-z0-9_\-./]{1,64}$/i

const SRC = import.meta.env.VITE_UMAMI_SRC
const WEBSITE_ID = import.meta.env.VITE_UMAMI_WEBSITE_ID
const enabled = Boolean(SRC && WEBSITE_ID)

type UmamiPayload = Record<string, unknown>

declare global {
  interface Window {
    umami?: {
      track: {
        (name: string, data?: object): void
        (fn: (props: UmamiPayload) => UmamiPayload): void
      }
    }
  }
}

function isOptedOut(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
  return nav.doNotTrack === '1' || nav.globalPrivacyControl === true
}

function sanitize(props: EventProps = {}): Record<string, PropValue> {
  const out: Record<string, PropValue> = {}
  for (const key of ALLOWED_KEYS) {
    const value = props[key]
    if (value === undefined) continue
    if (typeof value === 'boolean') out[key] = value
    else if (typeof value === 'number' && Number.isFinite(value)) out[key] = Math.round(value)
    else if (typeof value === 'string' && SAFE_VALUE.test(value)) out[key] = value
  }
  return out
}

// Events fired before the Umami script finishes loading are queued, then flushed.
const queue: Array<() => void> = []

export function initAnalytics(): void {
  if (!enabled || isOptedOut()) return
  const script = document.createElement('script')
  script.defer = true
  script.src = SRC!
  script.dataset.websiteId = WEBSITE_ID
  script.dataset.autoTrack = 'false' // we send SPA page views ourselves
  script.dataset.excludeSearch = 'true'
  script.dataset.excludeHash = 'true'
  script.onload = () => queue.splice(0).forEach((send) => send())
  document.head.appendChild(script)
}

export function track(name: EventName, props?: EventProps): void {
  if (isOptedOut()) return
  const data = sanitize(props)

  if (!enabled) {
    if (import.meta.env.DEV) console.debug('[analytics]', name, data)
    return
  }

  const send = () => {
    try {
      if (name === 'pageview') {
        // Page path only: no query string or hash.
        window.umami!.track((p) => ({ ...p, url: data.path ?? location.pathname }))
      } else {
        window.umami!.track(name, data)
      }
    } catch {
      // Analytics must never break the app.
    }
  }

  if (window.umami) send()
  else if (queue.length < 50) queue.push(send)
}

/** Collapse rapid repeats (e.g. live typing) into one event per window. */
const lastSent = new Map<string, number>()
export function trackThrottled(name: EventName, props: EventProps, windowMs = 3000): void {
  const key = name + JSON.stringify(props)
  const now = Date.now()
  if (now - (lastSent.get(key) ?? 0) < windowMs) return
  lastSent.set(key, now)
  track(name, props)
}
