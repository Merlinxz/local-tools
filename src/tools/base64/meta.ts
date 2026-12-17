import { Binary } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'base64',
  name: 'Base64 Encode / Decode',
  description: 'Encode text to Base64 or decode it back. Full Unicode support.',
  category: 'converter',
  icon: Binary,
  keywords: ['base64', 'encode', 'decode', 'b64', 'url-safe'],
})
