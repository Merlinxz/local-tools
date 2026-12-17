# Architecture

A static single-page app. There is no backend: the build output in `dist/` can be served by any static host.

## Folder layout

```
src/
  main.tsx              Entry: fonts, global CSS, analytics init, <App />
  App.tsx               Routes
  index.css             Tailwind import, design tokens (light/dark), scrollbars
  app/Layout.tsx        Header (logo, nav, theme toggle), footer, page-view tracking
  pages/
    Home.tsx            Hero, search ("/" to focus), category filter, tool grid
    ToolPage.tsx        Tool header, lazy-loads the tool, related tools, tool_open event
    Privacy.tsx         Privacy policy (keep in sync with analytics.ts)
    NotFound.tsx        404
  components/
    ToolCard.tsx        Card used on Home and in "More ... tools"
    ErrorBoundary.tsx   Catches a crashing tool so the rest of the page survives
    ui/                 Small UI kit (Button, Panel, FileDrop, ...), exported from ui/index.ts
  lib/
    analytics.ts        Umami wrapper with a strict allow-list (see below)
    files.ts            Download helpers, image loading, HEIC support
    theme.ts            Light/dark theme store (localStorage key "theme")
    cn.ts               Class name joiner
  tools/
    types.ts            ToolMeta type, categories, defineTool()
    registry.ts         Auto-discovery of tools
    useToolEvent.ts     Analytics hook for tools
    <slug>/meta.ts      Tool metadata (name, description, category, icon, keywords)
    <slug>/index.tsx    Tool component (default export)
    <slug>/*.ts         Helpers private to that tool
docs/                   Project documentation
public/favicon.svg      Site icon
```

## Routing

| Path | Page |
| --- | --- |
| `/` | Home |
| `/tools/:slug` | ToolPage |
| `/privacy` | Privacy |
| `*` | NotFound |

Uses `createBrowserRouter`, so the host must serve `index.html` for unknown paths (see DEPLOYMENT.md).

## Tool registry

`src/tools/registry.ts` uses Vite's `import.meta.glob`:

- `./*/meta.ts` is loaded **eagerly**, so Home can list and search every tool without loading any tool code.
- `./*/index.tsx` is loaded **lazily** with `React.lazy`, one chunk per tool. Components are cached per slug.
- In dev, a warning is printed if a `meta.slug` does not match its folder name.
- A tool only appears if both files exist. Tools are sorted by name.

Adding a tool never touches shared files. This is what lets several agents build tools in parallel.

## Theming

- Tokens are CSS variables in `src/index.css` (`:root` for light, `.dark` for dark), mapped to Tailwind colors with
  `@theme inline`: `bg`, `fg`, `muted`, `subtle`, `border`, `card`, `accent`, `accent-fg`, `ring`, `danger`,
  `success`, plus `--scrollbar` / `--scrollbar-hover`.
- Dark mode is a class on `<html>`, using `@custom-variant dark`. An inline script in `index.html` applies the saved
  theme before first paint to avoid a flash. Default follows the OS setting.
- Fonts: Geist Variable and Geist Mono Variable from `@fontsource-variable/*`, bundled by Vite. No remote fonts.

## Analytics

`src/lib/analytics.ts`, configured by `VITE_UMAMI_SRC` and `VITE_UMAMI_WEBSITE_ID`. Without them it only logs
to the console in dev.

Events:

| Event | Sent from | Props |
| --- | --- | --- |
| `pageview` | `app/Layout.tsx` on route change | `path` (pathname only) |
| `tool_open` | `pages/ToolPage.tsx` | `tool`, `category` |
| `tool_use` | tools via `useToolEvent()` | `tool`, `action`, optional `format`, `count` |
| `theme_change` | `lib/theme.ts` | `theme` |

Safety:

- `sanitize()` keeps only keys in `ALLOWED_KEYS` and only values that match `SAFE_VALUE`
  (`/^[a-z0-9_\-./]{1,64}$/i`). Free text cannot get through even by mistake.
- Umami auto-tracking is off. Page views are sent manually without query string or hash
  (`data-exclude-search`, `data-exclude-hash` are also set).
- Do Not Track / Global Privacy Control: the script is never loaded and nothing is sent.
- Events fired before the Umami script loads are queued (max 50) and flushed on load.
- `trackThrottled` / `useToolEvent` send the same event at most once per 3 seconds, so tools may call it on every
  keystroke.

## Image loading and HEIC

All image tools go through `src/lib/files.ts`:

1. `loadImage(file)` first tries the browser's own decoder (Safari decodes HEIC natively).
2. If that fails and the file is HEIC/HEIF (`isHeic` checks the `ftyp` brands; AVIF is excluded), it decodes with
   `heic-to` (libheif compiled to WASM, bundled, runs in a local worker) to PNG, then loads that.
3. The decoder is imported dynamically, so its ~810 KB gzipped chunk only loads when a HEIC is opened.
4. Decoded results are cached in a `WeakMap` per file, so thumbnails and processing share one decode.
5. `displayableImage(file)` returns something `<img>` can show, for thumbnails.

Browsers cannot encode HEIC, so tools that "keep the original format" write HEIC input as JPEG.

## Web Workers

`regex-tester` runs the user's pattern in `worker.ts` (via `useRegex.ts`) and terminates it after 2 s, so
catastrophic backtracking cannot freeze the page. Create workers with
`new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })` so Vite bundles them.

`images-to-pdf` encodes pictures in `worker.ts`: canvas encoding on the page waits for the browser to be idle, which
added seconds while something was animating. Other image tools still use `canvasToBlob` on the page.

## End-to-end check

`npm run check` (`scripts/check/`) builds into a temp folder with analytics off, serves it, and drives an installed
Chrome or Edge over the DevTools protocol, without extra npm dependencies (`CHROME_PATH` overrides the browser).
`tools.mjs` holds one check per tool, `page.mjs` the helpers, `browser.mjs` the protocol client. Test pictures are
drawn in the page; `fixtures/` has a tiny generated HEIC and a JPEG with made-up GPS data.

## Build output

- Main bundle: ~357 KB (~113 KB gzipped). Each tool is its own chunk.
- `heic-to` is a separate ~3.2 MB chunk (~810 KB gzipped). Vite prints a size warning for it; that is expected.
