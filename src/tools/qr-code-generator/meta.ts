import { QrCode } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'qr-code-generator',
  name: 'QR Code Generator',
  description: 'Create QR codes for text, links, Wi-Fi and email. Download as PNG or SVG.',
  category: 'generator',
  icon: QrCode,
  keywords: ['qr', 'qrcode', 'barcode', 'wifi', 'url', 'link', 'email', 'svg', 'png'],
})
