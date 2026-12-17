import { Hash } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'word-counter',
  name: 'Word Counter',
  description: 'Count words, characters, sentences and reading time, with top word frequency.',
  category: 'text',
  icon: Hash,
  keywords: ['count', 'characters', 'sentences', 'paragraphs', 'reading time', 'frequency', 'statistics'],
})
