import { Link } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'url-encoder',
  name: 'URL Encoder / Decoder',
  description: 'Encode and decode URLs, and break a URL into its parts and query parameters.',
  category: 'converter',
  icon: Link,
  keywords: ['url', 'encode', 'decode', 'percent', 'uri', 'query string', 'parser', 'encodeURIComponent'],
})
