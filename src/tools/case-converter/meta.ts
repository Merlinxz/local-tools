import { CaseSensitive } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'case-converter',
  name: 'Case Converter',
  description: 'Convert text to upper, lower, title, camel, snake, kebab and more.',
  category: 'text',
  icon: CaseSensitive,
  keywords: ['uppercase', 'lowercase', 'title case', 'camelcase', 'snake_case', 'kebab-case', 'pascal', 'constant'],
})
