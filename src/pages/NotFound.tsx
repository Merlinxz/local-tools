import { useEffect } from 'react'
import { Link } from 'react-router'

export function NotFound() {
  useEffect(() => {
    document.title = 'Not found - Local Tools'
  }, [])

  return (
    <div className="py-24 text-center">
      <p className="font-mono text-sm text-muted">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Page not found</h1>
      <Link to="/" className="mt-6 inline-block text-sm underline underline-offset-4">
        Back to all tools
      </Link>
    </div>
  )
}
