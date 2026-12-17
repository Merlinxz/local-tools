import { ImageIcon } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'image-converter',
  name: 'Image Converter',
  description: 'Convert images to PNG, JPEG or WebP, including iPhone HEIC photos.',
  category: 'image',
  icon: ImageIcon,
  keywords: ['png', 'jpg', 'jpeg', 'webp', 'convert', 'compress', 'format', 'heic', 'heif', 'iphone', 'heic to jpg'],
})
