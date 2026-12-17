import { Binary } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'number-base-converter',
  name: 'Number Base Converter',
  description: 'Convert numbers between binary, octal, decimal, hex and any base from 2 to 36.',
  category: 'converter',
  icon: Binary,
  keywords: ['binary', 'octal', 'decimal', 'hex', 'hexadecimal', 'radix', 'base', 'bigint'],
})
