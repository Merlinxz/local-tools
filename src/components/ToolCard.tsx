import { Link } from 'react-router'
import type { ToolMeta } from '@/tools/types'
import { CATEGORIES } from '@/tools/types'

export function ToolCard({ tool }: { tool: ToolMeta }) {
  const Icon = tool.icon
  return (
    <Link
      to={`/tools/${tool.slug}`}
      className="group flex flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-ring hover:bg-subtle/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <div className="flex items-start justify-between">
        <span className="grid size-9 place-items-center rounded-lg border bg-subtle transition group-hover:bg-accent group-hover:text-accent-fg">
          <Icon className="size-4" />
        </span>
        <span className="text-[11px] text-muted">{CATEGORIES[tool.category]}</span>
      </div>
      <div>
        <h3 className="text-sm font-medium">{tool.name}</h3>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{tool.description}</p>
      </div>
    </Link>
  )
}
