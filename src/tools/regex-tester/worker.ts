/** Runs the user's regex off the main thread, so a runaway pattern can be terminated. */
import { runRegex } from './run'

self.onmessage = (e: MessageEvent<{ pattern: string; flags: string; text: string }>) => {
  const { pattern, flags, text } = e.data
  self.postMessage(runRegex(pattern, flags, text))
}
