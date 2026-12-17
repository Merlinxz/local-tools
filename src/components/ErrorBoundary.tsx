import { Component, type ErrorInfo, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="rounded-xl border p-6 text-sm">
          <p className="font-medium">Something went wrong in this tool.</p>
          <p className="mt-1 text-muted">Reload the page and try again.</p>
        </div>
      )
    }
    return this.props.children
  }
}
