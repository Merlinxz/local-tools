import { Globe } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'favicon-generator',
  name: 'Favicon Generator',
  description: 'Generate favicon.ico and PNG icons from an image, a letter or an emoji.',
  category: 'image',
  icon: Globe,
  keywords: ['favicon', 'ico', 'icon', 'apple touch icon', 'pwa', 'manifest', 'png', 'emoji', 'logo', 'site icon'],
})
