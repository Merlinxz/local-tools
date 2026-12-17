import { Fingerprint } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'uuid-generator',
  name: 'UUID Generator',
  description: 'Generate UUID v4 and v7 in bulk, and inspect any UUID.',
  category: 'generator',
  icon: Fingerprint,
  keywords: ['uuid', 'guid', 'v4', 'v7', 'unique id', 'identifier', 'validate'],
})
