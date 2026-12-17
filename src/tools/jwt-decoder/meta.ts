import { KeyRound } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'jwt-decoder',
  name: 'JWT Decoder',
  description: 'Decode a JSON Web Token to inspect its header, payload and expiry. Does not verify signatures.',
  category: 'developer',
  icon: KeyRound,
  keywords: ['jwt', 'json web token', 'token', 'decode', 'bearer', 'claims', 'exp', 'auth'],
})
