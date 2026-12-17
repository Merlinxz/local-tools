import { CalendarClock } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'timestamp-converter',
  name: 'Timestamp Converter',
  description: 'Convert Unix timestamps to readable dates and back, with live current time.',
  category: 'converter',
  icon: CalendarClock,
  keywords: ['unix', 'epoch', 'timestamp', 'date', 'time', 'iso 8601', 'utc', 'milliseconds'],
})
