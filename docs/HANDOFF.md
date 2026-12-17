# Handoff

Read [AGENTS.md](../AGENTS.md) first. This file is the current state of the project. Update it at the end of every
work session.

Last updated: 2026-12-17

## Status

Working and buildable. 26 tools. `npm run build` passes, `npm run lint` has zero warnings. Not deployed yet.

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

Verified in Chromium (the in-app browser) on 2026-12-17:

- All 26 tool pages load with no crash and no console errors.
- Used with real input: JSON Formatter, Base64, Image Converter (HEIC to JPEG: 456 KB to 133 KB),
  Metadata Remover (JPEG and HEIC with GPS: detected, stripped, re-scan clean).
- No requests to third parties while using tools (checked with `performance.getEntriesByType('resource')`).
- Analytics with a stub Umami script: correct script attributes, query string and hash stripped from page views,
  typed text never sent, 15 keystrokes produced 1 throttled event.
- Light and dark theme, fonts load locally.

Not verified:

- The other 22 tools were only smoke-tested (page loads). Their logic was not exercised in a browser.
- Safari, Firefox, mobile devices. Safari's native HEIC path is untested.
- A real Umami account, a real deployment, a real photo from an iPhone (the HEIC test file was generated with
  pillow-heif).

## Known issues and tech debt

1. **Duplicated helpers.** `useObjectUrls.ts` is copied in 6 image tools and `pdf.ts` in `pdf-merge` and `pdf-split`.
   They are identical. Plan: move to `src/lib/useObjectUrls.ts` and `src/lib/pdf.ts`, update imports, delete the
   copies. **Ask the owner before deleting the copies.**
2. Regex Tester runs the user's regex on the main thread. A catastrophic pattern can freeze the tab. Fix: run in a
   Web Worker with a timeout.
3. "Download all" in Favicon Generator, Image Resizer, Metadata Remover and PDF Split triggers sequential downloads;
   browsers may ask permission. A zip library (for example `fflate`) would fix it. Needs owner approval (new dep).
4. Vite prints a chunk-size warning for the `heic-to` chunk. Expected; it is lazy-loaded.
5. No automated tests. Logic helpers (EXIF parser, range parser, UUID v7, color math, password generator) are good
   candidates for Vitest.
6. No `LICENSE` file yet. The owner has not chosen a license.

## Next steps (suggested order)

1. Deploy (see [DEPLOYMENT.md](DEPLOYMENT.md)): pick a host, add its SPA fallback file, set the Umami env vars.
2. Test the 22 smoke-only tools by hand in the browser and update TOOLS.md.
3. Test on Safari (macOS and iOS) and a phone-sized screen.
4. Fix tech debt items 1 and 2.
5. Add Vitest for the pure helpers.
6. SEO: per-tool `<title>` exists; add meta descriptions per tool, `sitemap.xml`, `robots.txt`, Open Graph image.
7. Offline / PWA: the site is static, so a service worker could make every tool work fully offline.
8. More tools: see the ideas list in [TOOLS.md](TOOLS.md).

## Decisions made by the owner

- Everything runs locally; only anonymous usage analytics is collected, never user files or input.
- Analytics provider: **Umami**.
- Style: black and white, simple icons, light and dark. Fonts: Geist. No bouncy hover effects. Thin scrollbars.
- All UI and code in English.
- iPhone photos (HEIC) must work in the image tools.
- The repo is public on GitHub.
