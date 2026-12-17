import { FileCode } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'image-to-base64',
  name: 'Image to Base64',
  description: 'Turn an image into Base64, a data URI, a CSS background or an HTML img tag.',
  category: 'image',
  icon: FileCode,
  keywords: ['base64', 'data uri', 'data url', 'inline', 'embed', 'css', 'html', 'encode', 'image'],
})
