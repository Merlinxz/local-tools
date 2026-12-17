# Handoff

Read [AGENTS.md](../AGENTS.md) first. This file is the current state of the project. Update it at the end of every
work session.

Last updated: 2026-12-17

## Status

Working and buildable. 26 tools. `npm run build` passes, `npm run lint` has zero warnings, `npm run check`
passes 29/29. Not deployed yet.

## Done

- Project setup: Vite 8, React 19, TypeScript, Tailwind 4, React Router, lucide-react, oxlint.
- Layout: sticky header, footer, light/dark theme with no flash on load, monochrome tokens, Geist fonts
  (self-hosted), thin themed scrollbars, no hover-lift on cards (the owner disliked it).
- Pages: Home (search with `/`, category filter), tool page (lazy-loaded tool, related tools), Privacy, 404.
- Tool registry with auto-discovery (one folder per tool, no shared file to edit).
- Analytics: Umami only, strict allow-list, DNT/GPC respected, pre-load queue. Off until env vars are set.
- 26 tools (see [TOOLS.md](TOOLS.md)). 23 were written by three parallel sub-agents and reviewed afterwards.
- iPhone HEIC/HEIF support in all 7 image tools via `heic-to`, lazy-loaded.
- Metadata Remover: GPS warning, HEIC support, re-scan ignores the sRGB color profile browsers add to JPEGs.

## What is verified

Repeatable: `npm run check` (all 26 tools plus home, privacy and 404, in headless Chrome/Edge).

Verified in Chromium on 2026-12-17:

- All 26 tools driven with real input and their output checked: hashes against known values, base and color
  conversions, timestamps, PDF page counts and sizes, resized image dimensions, favicon sizes and ICO entries.
  QR codes render and download but were not scanned.
- HEIC in all 7 image tools (test file generated with pillow-heif).
- No tool keeps re-rendering while idle (only the live clock in Timestamp Converter).
- No horizontal overflow at 375 px wide, including with long input and long file names.
- Regex Tester: a catastrophic pattern is stopped after about 2 s and the page stays responsive.
- No requests to third parties while using tools.
- Analytics with a stub Umami script: query string and hash stripped from page views, typed text never sent.

Not verified:

- Safari, Firefox, a real phone. Safari's native HEIC path is untested.
- A real Umami account, a real deployment, a real photo from an iPhone.

## Fixed in the latest session

- Images to PDF was slow (one 12 MP photo: PNG about 2.5 s, WebP about 3.5 s with a 17 MB result; both under
  1 s now and about 2.5 MB): photos are embedded as JPEG,
  encoding runs in a worker, conversion starts when files are added. Adding a 12 MP HEIC still takes 2-3 s
  (the libheif decode).
- Added `npm run check`, an end-to-end check of every tool.
- Favicon Generator rebuilt icons every 150 ms forever, so large images (iPhone photos) never produced files.
- Text Diff marked the last line as removed and added when lines were appended after it.
- Image to Base64 labelled HEIC data URIs `application/octet-stream`.
- Regex Tester could freeze the tab; matching now runs in a Web Worker with a timeout.
- Some pages overflowed sideways on phones; `Panel` now shrinks and wraps its header.

## Known issues and tech debt

1. **Duplicated helpers.** `useObjectUrls.ts` is copied in 6 image tools and `pdf.ts` in `pdf-merge` and `pdf-split`.
   They are identical. Plan: move to `src/lib/useObjectUrls.ts` and `src/lib/pdf.ts`, update imports, delete the
   copies. **Ask the owner before deleting the copies.**
2. "Download all" in Favicon Generator, Image Resizer, Metadata Remover and PDF Split triggers sequential downloads;
   browsers may ask permission. A zip library (for example `fflate`) would fix it. Needs owner approval (new dep).
3. Vite prints a chunk-size warning for the `heic-to` chunk. Expected; it is lazy-loaded.
4. No unit tests (only `npm run check`). Logic helpers (EXIF parser, range parser, UUID v7, color math, password
   generator) are good candidates for Vitest. CI
   (`.github/workflows/ci.yml`) runs lint, build and the check on every pull request and on `main`.
5. No `LICENSE` file yet. The owner has not chosen a license.

## Next steps (suggested order)

1. Deploy (see [DEPLOYMENT.md](DEPLOYMENT.md)): pick a host, add its SPA fallback file, set the Umami env vars.
2. Test on Safari (macOS and iOS), Firefox and a real phone, with a real iPhone photo.
3. Fix tech debt item 1.
4. Add Vitest for the pure helpers.
5. SEO: per-tool `<title>` exists; add meta descriptions per tool, `sitemap.xml`, `robots.txt`, Open Graph image.
6. Offline / PWA: the site is static, so a service worker could make every tool work fully offline.
7. More tools: see the ideas list in [TOOLS.md](TOOLS.md).

## Decisions made by the owner

- Everything runs locally; only anonymous usage analytics is collected, never user files or input.
- Analytics provider: **Umami**.
- Style: black and white, simple icons, light and dark. Fonts: Geist. No bouncy hover effects. Thin scrollbars.
- All UI and code in English.
- iPhone photos (HEIC) must work in the image tools.
- The repo is public on GitHub.
