import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { ToolMeta } from './types'

/**
 * Tools are discovered automatically. To add one, create a folder:
 *   src/tools/<slug>/meta.ts    -> default export defineTool({...})
 *   src/tools/<slug>/index.tsx  -> default export the tool component
 * No registration file to edit.
 */

const metaModules = import.meta.glob<{ default: ToolMeta }>('./*/meta.ts', { eager: true })
const componentLoaders = import.meta.glob<{ default: ComponentType }>('./*/index.tsx')

export const tools: ToolMeta[] = Object.entries(metaModules)
  .map(([path, mod]) => {
    const folder = path.split('/')[1]
    if (import.meta.env.DEV && mod.default.slug !== folder) {
      console.warn(`[tools] slug "${mod.default.slug}" does not match folder "${folder}"`)
    }
    return mod.default
  })
  .filter((meta) => componentLoaders[`./${meta.slug}/index.tsx`])
  .sort((a, b) => a.name.localeCompare(b.name))

const bySlug = new Map(tools.map((t) => [t.slug, t]))
const componentCache = new Map<string, LazyExoticComponent<ComponentType>>()

export function getTool(slug: string | undefined): ToolMeta | undefined {
  return slug ? bySlug.get(slug) : undefined
}

export function getToolComponent(slug: string): LazyExoticComponent<ComponentType> | undefined {
  const loader = componentLoaders[`./${slug}/index.tsx`]
  if (!loader) return undefined
  let component = componentCache.get(slug)
  if (!component) {
    component = lazy(loader)
    componentCache.set(slug, component)
  }
  return component
}

export function searchTools(query: string, list: ToolMeta[] = tools): ToolMeta[] {
  const q = query.trim().toLowerCase()
  if (!q) return list
  return list.filter((t) =>
    [t.name, t.description, t.category, ...(t.keywords ?? [])].some((s) => s.toLowerCase().includes(q)),
  )
}
