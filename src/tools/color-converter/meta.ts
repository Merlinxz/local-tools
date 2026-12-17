import { Palette } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'color-converter',
  name: 'Color Converter',
  description: 'Convert colors between HEX, RGB, HSL, HSV, CMYK and OKLCH, with WCAG contrast checks.',
  category: 'converter',
  icon: Palette,
  keywords: ['color', 'colour', 'hex', 'rgb', 'hsl', 'hsv', 'cmyk', 'oklch', 'contrast', 'wcag', 'picker', 'tints', 'shades'],
})
