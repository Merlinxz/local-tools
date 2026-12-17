import { Regex } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'regex-tester',
  name: 'Regex Tester',
  description: 'Test JavaScript regular expressions with live match highlighting and groups.',
  category: 'developer',
  icon: Regex,
  keywords: ['regex', 'regexp', 'regular expression', 'match', 'pattern', 'capture groups', 'test'],
})
