import { FileText } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'markdown-preview',
  name: 'Markdown Preview',
  description: 'Write Markdown and see a live, sanitized preview with HTML export.',
  category: 'text',
  icon: FileText,
  keywords: ['markdown', 'md', 'preview', 'editor', 'html', 'render'],
})
