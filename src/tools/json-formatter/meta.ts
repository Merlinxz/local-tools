import { Braces } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'json-formatter',
  name: 'JSON Formatter',
  description: 'Format, validate and minify JSON with clear error messages.',
  category: 'developer',
  icon: Braces,
  keywords: ['json', 'pretty', 'beautify', 'minify', 'validate', 'lint'],
})
