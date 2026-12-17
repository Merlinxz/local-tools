import { Pilcrow } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'lorem-ipsum',
  name: 'Lorem Ipsum Generator',
  description: 'Generate placeholder paragraphs, sentences or words as plain text or HTML.',
  category: 'generator',
  icon: Pilcrow,
  keywords: ['lorem', 'ipsum', 'placeholder', 'dummy text', 'filler', 'paragraphs', 'html'],
})
