import type { LucideIcon } from 'lucide-react'

export type ToolCategory = 'text' | 'developer' | 'image' | 'converter' | 'security' | 'generator' | 'pdf'

export const CATEGORIES: Record<ToolCategory, string> = {
  text: 'Text',
  developer: 'Developer',
  image: 'Image',
  pdf: 'PDF',
  converter: 'Converter',
  security: 'Security',
  generator: 'Generator',
}

export interface ToolMeta {
  /** Must equal the tool's folder name. Used in the URL: /tools/<slug> */
  slug: string
  name: string
  /** One short sentence, shown on cards and the tool page. */
  description: string
  category: ToolCategory
  icon: LucideIcon
  /** Extra search terms. */
  keywords?: string[]
}

export function defineTool(meta: ToolMeta): ToolMeta {
  return meta
}
