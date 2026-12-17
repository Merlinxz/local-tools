import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, type ButtonProps } from './Button'

export function CopyButton({ text, label = 'Copy', ...props }: { text: string; label?: string } & ButtonProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(t)
  }, [copied])

  return (
    <Button
      size="sm"
      disabled={!text}
      onClick={async () => {
        await navigator.clipboard.writeText(text)
        setCopied(true)
      }}
      {...props}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? 'Copied' : label}
    </Button>
  )
}
