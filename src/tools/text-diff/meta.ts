import { GitCompare } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'text-diff',
  name: 'Text Diff',
  description: 'Compare two texts and highlight added and removed lines or words.',
  category: 'text',
  icon: GitCompare,
  keywords: ['compare', 'difference', 'diff', 'changes', 'merge', 'versions'],
})
