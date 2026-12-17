import { ShieldOff } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'metadata-remover',
  name: 'Metadata Remover',
  description: 'Strip EXIF, GPS and other hidden metadata from photos, including iPhone HEIC.',
  category: 'image',
  icon: ShieldOff,
  keywords: ['exif', 'gps', 'metadata', 'privacy', 'strip', 'remove', 'location', 'xmp', 'iptc', 'clean', 'jpeg', 'heic', 'iphone'],
})
