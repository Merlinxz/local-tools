import { Combine } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'pdf-merge',
  name: 'PDF Merge',
  description: 'Combine several PDF files into one, in the order you choose.',
  category: 'pdf',
  icon: Combine,
  keywords: ['pdf', 'merge', 'combine', 'join', 'concatenate', 'append', 'document'],
})
