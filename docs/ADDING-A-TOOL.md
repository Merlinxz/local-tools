# Adding a tool

A tool is a folder in `src/tools/`. Home, search, routing and the tool page pick it up automatically.

## 1. Pick a slug and category

- Slug: short kebab-case, used in the URL `/tools/<slug>`. Example: `csv-to-json`.
- Category: `text`, `developer`, `image`, `pdf`, `converter`, `security` or `generator`.
  Adding a new category means editing `CATEGORIES` in `src/tools/types.ts`. Ask the owner first.

## 2. Create `src/tools/<slug>/meta.ts`

```ts
import { FileJson } from 'lucide-react'
import { defineTool } from '../types'

export default defineTool({
  slug: 'csv-to-json',
  name: 'CSV to JSON',
  description: 'Convert CSV to JSON with header detection.',
  category: 'converter',
  icon: FileJson,
  keywords: ['csv', 'json', 'convert', 'spreadsheet'],
})
```

Check that the icon exists: `node -e "console.log(typeof require('lucide-react').FileJson)"` should print `object`.

## 3. Create `src/tools/<slug>/index.tsx`

Text in, text out:

```tsx
import { useMemo, useState } from 'react'
import { CopyButton, ErrorText, Panel, TextArea } from '@/components/ui'
import { useToolEvent } from '../useToolEvent'

export default function CsvToJson() {
  const [input, setInput] = useState('')
  const trackUse = useToolEvent()

  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: '', error: '' }
    try {
      return { output: convert(input), error: '' }
    } catch (e) {
      return { output: '', error: (e as Error).message }
    }
  }, [input])

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="CSV">
        <TextArea
          mono
          value={input}
          onChange={(e) => {
            setInput(e.target.value)
            trackUse('convert') // throttled; never pass the input itself
          }}
          aria-label="CSV input"
        />
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      </Panel>
      <Panel title="JSON" actions={<CopyButton text={output} />}>
        <TextArea mono readOnly value={output} className="bg-subtle" aria-label="JSON output" />
      </Panel>
    </div>
  )
}
```

Files in, files out: copy the pattern from `src/tools/image-converter/index.tsx`:

- `<FileDrop accept={IMAGE_ACCEPT} multiple onFiles={...} />` (or `accept=".pdf,application/pdf"` etc.)
- Load images with `loadImage(file)`, never `new Image()`, so iPhone HEIC works.
- Thumbnails: `URL.createObjectURL(await displayableImage(file))`, and revoke the URL when done.
- Save with `downloadBlob(blob, \`${baseName(file.name)}.webp\`)`.
- Show a busy state (`LoaderCircle` with `animate-spin`) for anything slow.

## 4. Analytics

```ts
const trackUse = useToolEvent()
trackUse('download', { format: 'png', count: files.length })
```

Allowed extra props: `format`, `count`, `category`. Values must be short slugs or numbers. Never user input or file
names (the sanitizer drops them anyway).

## 5. Check it

```bash
npx tsc -p tsconfig.app.json --noEmit
npx oxlint src/tools/<slug>
npm run dev    # open http://localhost:5173/tools/<slug> and use it, light + dark, narrow window
npm run build  # when no other agent is building
```

Then add a check to `scripts/check/tools.mjs`, keyed by the slug (the run fails for a tool without one):

```js
async 'my-tool'(page) {
  await page.fill('[aria-label="Input"]', 'abc')
  await page.waitValue('[aria-label="Output"]', (value, expected) => value === expected, 'ABC')
},
```

Run `npm run check -- my-tool`. Helpers (`upload`, `click`, `downloads`, `picture`, ...) are in
`scripts/check/page.mjs`. Finally add a row to [TOOLS.md](TOOLS.md).

## Checklist

- [ ] Slug matches folder, icon exists, description is one sentence
- [ ] No network requests (check the browser Network tab while using it)
- [ ] Works in light and dark, and on a narrow screen
- [ ] Inputs have labels; errors use `ErrorText`
- [ ] Object URLs revoked; slow work shows a busy state
- [ ] Build passes, lint has zero warnings
- [ ] Check added to scripts/check/tools.mjs and `npm run check` passes
- [ ] Added to docs/TOOLS.md
