import { ArrowLeft, LoaderCircle, ShieldCheck } from 'lucide-react'
import { Suspense, useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { ToolCard } from '@/components/ToolCard'
import { track } from '@/lib/analytics'
import { getTool, getToolComponent, tools } from '@/tools/registry'
import { CATEGORIES } from '@/tools/types'
import { NotFound } from './NotFound'

export function ToolPage() {
  const { slug } = useParams()
  const tool = getTool(slug)

  useEffect(() => {
    if (!tool) return
    document.title = `${tool.name} - Local Tools`
    track('tool_open', { tool: tool.slug, category: tool.category })
  }, [tool])

  if (!tool) return <NotFound />

  const Tool = getToolComponent(tool.slug)!
  const Icon = tool.icon
  const related = tools.filter((t) => t.category === tool.category && t.slug !== tool.slug).slice(0, 4)

  return (
    <div className="space-y-8">
      <div className="space-y-5">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-fg">
          <ArrowLeft className="size-4" /> All tools
        </Link>
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl border bg-subtle">
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{tool.name}</h1>
              <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] text-muted">
                <ShieldCheck className="size-3" /> Runs locally
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">{tool.description}</p>
          </div>
        </div>
      </div>

      <ErrorBoundary key={tool.slug}>
        <Suspense
          fallback={
            <div className="grid h-64 place-items-center text-muted">
              <LoaderCircle className="size-5 animate-spin" />
            </div>
          }
        >
          {/* oxlint-disable-next-line react/static-components -- cached lazy component, stable per slug */}
          <Tool />
        </Suspense>
      </ErrorBoundary>

      {related.length > 0 && (
        <section className="space-y-3 border-t pt-8">
          <h2 className="text-sm font-medium text-muted">More {CATEGORIES[tool.category].toLowerCase()} tools</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((t) => (
              <ToolCard key={t.slug} tool={t} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
