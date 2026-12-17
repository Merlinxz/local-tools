import { Scaling } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'image-resizer',
  name: 'Image Resizer',
  description: 'Resize images by width, height or percentage, in your browser.',
  category: 'image',
  icon: Scaling,
  keywords: ['resize', 'scale', 'dimensions', 'width', 'height', 'shrink', 'thumbnail', 'png', 'jpeg', 'webp', 'heic', 'iphone'],
})
