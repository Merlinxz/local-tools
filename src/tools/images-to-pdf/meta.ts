import { Images } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'images-to-pdf',
  name: 'Images to PDF',
  description: 'Combine JPEG, PNG, WebP and iPhone HEIC images into a single PDF.',
  category: 'pdf',
  icon: Images,
  keywords: ['pdf', 'image', 'jpg', 'jpeg', 'png', 'webp', 'convert', 'scan', 'a4', 'letter', 'photos', 'combine', 'heic', 'iphone'],
})
