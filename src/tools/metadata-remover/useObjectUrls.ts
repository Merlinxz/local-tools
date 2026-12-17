import { useCallback, useEffect, useRef } from 'react'

/** Creates object URLs and revokes every remaining one when the component unmounts. */
export function useObjectUrls() {
  const urls = useRef(new Set<string>())

  useEffect(() => {
    const set = urls.current
    return () => {
      set.forEach((u) => URL.revokeObjectURL(u))
      set.clear()
    }
  }, [])

  const create = useCallback((blob: Blob) => {
    const url = URL.createObjectURL(blob)
    urls.current.add(url)
    return url
  }, [])

  const revoke = useCallback((url?: string) => {
    if (url && urls.current.delete(url)) URL.revokeObjectURL(url)
  }, [])

  return { create, revoke }
}
