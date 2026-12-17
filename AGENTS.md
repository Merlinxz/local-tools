# Agent rules for Local Tools

These rules apply to every agent (Claude, Codex, Cursor, ...) and human working on this repo. Read this file
first, then [docs/HANDOFF.md](docs/HANDOFF.md) for the current state.

Local Tools is a collection of browser tools: React 19 + Vite 8 + Tailwind 4 + TypeScript.

## 1. Privacy rules (never break these)

1. **Everything runs on the user's device.** Tools process files and text in the browser only. Never `fetch`,
   upload, or `sendBeacon` user files, text, file names, or results anywhere.
2. **No third-party requests from tools.** No CDNs, remote fonts, remote WASM, or external APIs. Use npm packages
   bundled by Vite or built-in web APIs (Canvas, WebCrypto, TextEncoder, File/Blob, Web Workers). Before adding a
   dependency, check its source for `fetch`/CDN URLs and confirm it works offline.
3. **Analytics is anonymous usage only.** The only outbound traffic is Umami, through `src/lib/analytics.ts`. It may
   record the page path, tool slug, action name, and the safe props allowed in `ALLOWED_KEYS`. Never pass user input,
   file names or results to `track` / `useToolEvent`. Do not widen `ALLOWED_KEYS` or `SAFE_VALUE` to allow free text.
4. **No cookies, no accounts, no user profiles.** The only thing stored is the theme in `localStorage`.
5. If a change touches what is collected, update the Privacy page (`src/pages/Privacy.tsx`) in the same change.

## 2. Language and content

- All UI text, code, comments, commit messages and docs are in **English**.
- Tool descriptions are one short sentence. No marketing fluff.

## 3. Adding or changing a tool

Tools are auto-discovered from `src/tools/<slug>/`. There is no registry to edit. Full guide with a template:
[docs/ADDING-A-TOOL.md](docs/ADDING-A-TOOL.md).

- `meta.ts`: `export default defineTool({ slug, name, description, category, icon, keywords })`
  - `slug` = folder name, kebab-case. `category`: `text | developer | image | pdf | converter | security | generator`.
  - `icon`: a `lucide-react` export. Verify it exists:
    `node -e "console.log(typeof require('lucide-react').IconName)"`.
- `index.tsx`: `export default function XxxTool()`. Render the tool body only. The page header, back link and
  "Runs locally" badge come from `src/pages/ToolPage.tsx`.
- Helpers used by one tool stay in that tool's folder. Helpers used by two or more tools go in `src/lib/`.
- After adding a tool, add it to [docs/TOOLS.md](docs/TOOLS.md).

## 4. Shared building blocks (use these, do not re-invent)

- UI kit `@/components/ui`: `Button` (`variant`: primary | secondary | ghost, `size`: sm | md), `Input`, `TextArea`
  (`mono`), `Select`, `Checkbox`, `Label` (`hint`), `ErrorText`, `Panel` (`title`, `actions`), `Segmented`,
  `CopyButton`, `FileDrop` (`accept`, `multiple`, `hint`).
- `@/lib/files`: `downloadBlob`, `downloadText`, `formatBytes`, `baseName`, `canvasToBlob`, and for images:
  - `IMAGE_ACCEPT`: use as `<FileDrop accept={IMAGE_ACCEPT}>` so iPhone `.heic` files show in file pickers.
  - `loadImage(file)`: decodes any browser image **plus HEIC/HEIF**. Always use it instead of `new Image()`.
  - `displayableImage(file)`: a blob that `<img>` can show (decoded copy for HEIC). Use for thumbnails.
  - `isHeic(file)` / `isHeifBytes(bytes)`: detection. Browsers cannot encode HEIC, so save HEIC output as JPEG.
- `@/lib/cn` for class names. `useToolEvent()` from `src/tools/useToolEvent.ts` for analytics in tools.

## 5. Style rules

- Monochrome. Use the semantic color tokens only: `bg-bg text-fg text-muted bg-subtle bg-card border`
  (default border color) `bg-accent text-accent-fg ring-ring text-danger text-success`. Never hard-code
  `bg-white`, `text-gray-500`, hex colors and so on. Exception: color tools showing the user's own colors.
- Must look right in light and dark (`.dark` class on `<html>`) and on mobile.
- Fonts are Geist / Geist Mono (self-hosted). Use `font-mono` for code and output.
- No hover "lift" or bouncy motion on cards. Keep transitions to colors.
- Layout: input/output side by side with `grid gap-4 lg:grid-cols-2`; stack with `space-y-4`; group with `Panel`.
- Accessibility: every input has `aria-label` or `<Label htmlFor>`. Buttons with only an icon get `aria-label`.

## 6. Quality bar (before you say "done")

- `npm run build` passes (typecheck + production build).
- `npm run lint` reports **zero** warnings.
- `npm run check` passes: it drives every tool with real input in headless Chrome or Edge and verifies the
  output, console errors, outbound requests, idle re-rendering and phone-width layout. A new tool needs a check in
  `scripts/check/tools.mjs`; a changed behaviour needs its check updated.
- Open the tool in a browser (`npm run dev`) and use it at least once with real input, in light and dark mode.
  State plainly in your report what you tested and what you did not.
- Revoke object URLs you create (see `useObjectUrls` in the image tools). Show a busy state for slow work.

## 7. Working rules

- Ask the owner before deleting files, adding a dependency over ~100 KB gzipped, changing analytics, or changing
  the visual style.
- Never commit secrets. `.env*` files are git-ignored except `.env.example`.
- One logical change per commit. Never `git push --force` to `main`. Never skip git hooks.
- When several agents work at once, give each its own tool folders, and do not run `npm run build` in parallel
  (it writes shared output). Use `npx tsc -p tsconfig.app.json --noEmit` and `npx oxlint <path>` instead.
- Update [docs/HANDOFF.md](docs/HANDOFF.md) at the end of a work session: what changed, what is verified, what is next.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Dev server at http://localhost:5173 |
| `npm run build` | Typecheck + production build to `dist/` |
| `npm run lint` | oxlint, must stay at zero warnings |
| `npm run preview` | Serve the production build locally |
| `npm run check` | End-to-end check of every tool; `npm run check -- pdf` runs matching tools only |

GitHub Actions (`.github/workflows/ci.yml`) runs lint, build and check on every pull request and on `main`.
