import { Download, Eraser } from 'lucide-react'
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { useMemo, useState, type MouseEvent } from 'react'
import { Button, CopyButton, Panel, TextArea } from '@/components/ui'
import { downloadText } from '@/lib/files'
import { useToolEvent } from '../useToolEvent'

const SAMPLE = `# Hello, Markdown

Write on the left, see the result on the right. Everything stays in your browser.

## Features

- **Bold**, *italic* and \`inline code\`
- [Links](https://example.com)
- Lists, tables, quotes and code blocks

> Blockquotes look like this.

\`\`\`js
const greet = (name) => \`Hello, \${name}!\`
\`\`\`

| Tool | Runs locally |
| ---- | ------------ |
| Markdown | Yes |
`

/** Hand-written styles for rendered Markdown, scoped to the preview wrapper via descendant selectors. */
const PREVIEW_CLASSES = [
  'text-sm leading-relaxed break-words',
  '[&>*:first-child]:mt-0 [&>*:last-child]:mb-0',
  '[&_h1]:mt-6 [&_h1]:mb-3 [&_h1]:border-b [&_h1]:pb-2 [&_h1]:text-2xl [&_h1]:font-semibold',
  '[&_h2]:mt-6 [&_h2]:mb-3 [&_h2]:border-b [&_h2]:pb-2 [&_h2]:text-xl [&_h2]:font-semibold',
  '[&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold',
  '[&_h4]:mt-4 [&_h4]:mb-2 [&_h4]:font-semibold [&_h5]:mt-4 [&_h5]:mb-2 [&_h5]:text-sm [&_h5]:font-semibold [&_h6]:text-muted [&_h6]:mt-4 [&_h6]:mb-2 [&_h6]:text-sm [&_h6]:font-semibold',
  '[&_p]:my-3',
  '[&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_li>ul]:my-1 [&_li>ol]:my-1',
  '[&_a]:text-fg [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:opacity-70',
  '[&_blockquote]:text-muted [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:pl-4',
  '[&_code]:bg-subtle [&_code]:rounded [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em]',
  '[&_pre]:bg-subtle [&_pre]:my-3 [&_pre]:overflow-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:p-3',
  '[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-[13px]',
  '[&_hr]:my-6 [&_hr]:border-t',
  '[&_img]:my-3 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-lg',
  '[&_table]:my-3 [&_table]:block [&_table]:w-full [&_table]:overflow-auto [&_table]:border-collapse',
  '[&_th]:bg-subtle [&_th]:border [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold [&_td]:border [&_td]:px-3 [&_td]:py-1.5',
].join(' ')

const EXPORT_STYLE = `body{max-width:48rem;margin:2rem auto;padding:0 1rem;font:16px/1.6 system-ui,sans-serif;color:#111}
pre,code{font-family:ui-monospace,monospace;background:#f4f4f5;border-radius:4px}code{padding:.1em .3em}pre{padding:1em;overflow:auto}pre code{padding:0}
blockquote{margin-left:0;padding-left:1em;border-left:4px solid #ddd;color:#555}table{border-collapse:collapse}th,td{border:1px solid #ddd;padding:.4em .8em}img{max-width:100%}`

function render(markdown: string): string {
  const raw = marked.parse(markdown, { async: false, gfm: true })
  return DOMPurify.sanitize(raw)
}

export default function MarkdownPreview() {
  const [source, setSource] = useState(SAMPLE)
  const trackUse = useToolEvent()

  const html = useMemo(() => (source.trim() ? render(source) : ''), [source])

  // Open links in a new tab instead of navigating away from the tool.
  const onPreviewClick = (e: MouseEvent<HTMLDivElement>) => {
    const anchor = (e.target as HTMLElement).closest('a')
    if (!anchor) return
    e.preventDefault()
    const href = anchor.getAttribute('href') ?? ''
    if (/^https?:\/\//i.test(href)) window.open(href, '_blank', 'noopener,noreferrer')
  }

  const fullHtml = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Document</title>\n<style>${EXPORT_STYLE}</style>\n</head>\n<body>\n${html}\n</body>\n</html>\n`

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel
        title="Markdown"
        actions={
          <>
            <Button size="sm" variant="ghost" onClick={() => setSource('')} disabled={!source}>
              <Eraser /> Clear
            </Button>
            <Button
              size="sm"
              disabled={!source}
              onClick={() => {
                downloadText(source, 'document.md', 'text/markdown')
                trackUse('download', { format: 'md' })
              }}
            >
              <Download /> .md
            </Button>
          </>
        }
      >
        <TextArea
          mono
          value={source}
          onChange={(e) => {
            setSource(e.target.value)
            trackUse('render')
          }}
          placeholder="# Start writing Markdown..."
          className="min-h-[32rem]"
          aria-label="Markdown source"
        />
      </Panel>

      <Panel
        title="Preview"
        actions={
          <>
            <CopyButton text={html} label="Copy HTML" onClickCapture={() => trackUse('copy', { format: 'html' })} />
            <Button
              size="sm"
              disabled={!html}
              onClick={() => {
                downloadText(fullHtml, 'document.html', 'text/html')
                trackUse('download', { format: 'html' })
              }}
            >
              <Download /> .html
            </Button>
          </>
        }
      >
        {html ? (
          <div
            className={`max-h-[32rem] min-h-[32rem] overflow-auto ${PREVIEW_CLASSES}`}
            onClick={onPreviewClick}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <p className="text-muted text-sm">Nothing to preview yet.</p>
        )}
      </Panel>
    </div>
  )
}
