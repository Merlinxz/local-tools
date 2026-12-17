import { Palette } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'color-palette',
  name: 'Color Palette Extractor',
  description: 'Extract the dominant colors from an image as HEX and RGB.',
  category: 'image',
  icon: Palette,
  keywords: ['color', 'colour', 'palette', 'dominant', 'extract', 'swatch', 'hex', 'rgb', 'css variables', 'image'],
})
