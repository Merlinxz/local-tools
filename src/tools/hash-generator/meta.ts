import { Hash } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'hash-generator',
  name: 'Hash Generator',
  description: 'Compute SHA-1, SHA-256, SHA-384 and SHA-512 hashes of text or files.',
  category: 'security',
  icon: Hash,
  keywords: ['hash', 'sha', 'sha256', 'sha512', 'checksum', 'digest', 'file', 'verify'],
})
