import { useCallback } from 'react'
import { useParams } from 'react-router'
import { trackThrottled, type EventProps } from '@/lib/analytics'

/**
 * Report that a tool action was used, e.g. track('format'), track('convert', { format: 'webp' }).
 * Only the tool slug, action name and safe slug-like props are sent. Never pass user input.
 */
export function useToolEvent() {
  const { slug } = useParams()
  return useCallback(
    (action: string, extra?: Omit<EventProps, 'tool' | 'action' | 'path'>) => {
      trackThrottled('tool_use', { ...extra, tool: slug, action })
    },
    [slug],
  )
}
