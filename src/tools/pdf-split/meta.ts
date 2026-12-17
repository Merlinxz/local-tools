import { Scissors } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'pdf-split',
  name: 'PDF Split',
  description: 'Extract page ranges from a PDF or split it into single pages.',
  category: 'pdf',
  icon: Scissors,
  keywords: ['pdf', 'split', 'extract', 'pages', 'range', 'separate', 'cut', 'document'],
})
