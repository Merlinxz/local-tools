import { Search, ShieldCheck, WifiOff, Zap } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ToolCard } from '@/components/ToolCard'
import { cn } from '@/lib/cn'
import { searchTools, tools } from '@/tools/registry'
import { CATEGORIES, type ToolCategory } from '@/tools/types'

const usedCategories = (Object.keys(CATEGORIES) as ToolCategory[]).filter((c) => tools.some((t) => t.category === c))

export function Home() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ToolCategory | 'all'>('all')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    document.title = 'Local Tools - Private tools that run in your browser'
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const results = useMemo(() => {
    const inCategory = category === 'all' ? tools : tools.filter((t) => t.category === category)
    return searchTools(query, inCategory)
  }, [query, category])

  return (
    <div className="space-y-10">
      <section className="mx-auto max-w-2xl pt-4 text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">Simple tools. Fully private.</h1>
        <p className="mt-4 text-muted text-balance sm:text-lg">
          Every tool runs in your browser. Your files and text never leave your device.
        </p>
        <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-muted">
          <li className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5" /> No uploads
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Zap className="size-3.5" /> Instant
          </li>
          <li className="inline-flex items-center gap-1.5">
            <WifiOff className="size-3.5" /> Works offline once loaded
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <div className="relative mx-auto max-w-xl">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${tools.length} tools...`}
            aria-label="Search tools"
            className="h-11 w-full rounded-xl border bg-card pr-10 pl-10 text-sm placeholder:text-muted focus:border-ring focus:ring-2 focus:ring-ring/30 focus:outline-none"
          />
          <kbd className="absolute top-1/2 right-3 -translate-y-1/2 rounded border px-1.5 font-mono text-[11px] text-muted">
            /
          </kbd>
        </div>

        <div className="flex flex-wrap justify-center gap-1.5">
          {(['all', ...usedCategories] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                'h-8 cursor-pointer rounded-full border px-3.5 text-xs transition',
                category === c ? 'border-fg bg-fg text-bg' : 'text-muted hover:text-fg',
              )}
            >
              {c === 'all' ? 'All' : CATEGORIES[c]}
            </button>
          ))}
        </div>
      </section>

      {results.length ? (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </section>
      ) : (
        <p className="py-16 text-center text-sm text-muted">No tools match "{query}".</p>
      )}
    </div>
  )
}
