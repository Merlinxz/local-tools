import { KeyRound } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'password-generator',
  name: 'Password Generator',
  description: 'Generate strong random passwords with a cryptographically secure generator.',
  category: 'security',
  icon: KeyRound,
  keywords: ['password', 'random', 'secure', 'entropy', 'passphrase', 'generate'],
})
