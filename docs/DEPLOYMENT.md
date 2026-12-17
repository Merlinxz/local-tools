# Deployment

The site is static. `npm run build` writes everything to `dist/`. It has not been deployed yet.

## Build

```bash
npm ci
npm run build
npm run preview   # optional: serve dist/ locally on http://localhost:4173
```

## Hosting requirements

1. **SPA fallback.** Routes like `/tools/json-formatter` are client-side. The host must serve `index.html` for any
   path that is not a file, or direct links and refreshes return 404.
2. **Cache.** Files in `dist/assets/` have content hashes and can be cached forever
   (`Cache-Control: public, max-age=31536000, immutable`). Do not cache `index.html` long.
3. **HTTPS.** Required for `crypto.subtle` (Hash Generator) and `navigator.clipboard` (copy buttons).

Host notes (none configured yet; add the matching file when you pick one):

| Host | SPA fallback |
| --- | --- |
| Vercel | Add a `vercel.json` with a rewrite from `/(.*)` to `/index.html` |
| Netlify | `public/_redirects` containing `/*  /index.html  200` |
| Cloudflare Pages | Serves `index.html` for unknown paths by default when there is no `404.html` |
| GitHub Pages | Needs a `404.html` copy of `index.html`, and `base` in `vite.config.ts` if not served from the domain root |

## Analytics (Umami)

Off by default. To turn it on:

1. Create a website in Umami Cloud (https://cloud.umami.is) or your own Umami server. Copy its **website ID**.
2. Create `.env.production.local` (git-ignored) from `.env.example`:

   ```
   VITE_UMAMI_SRC=https://cloud.umami.is/script.js
   VITE_UMAMI_WEBSITE_ID=<website id>
   ```

   On a hosting platform, set the same two variables in its environment settings instead.
3. Rebuild. Vite inlines the values at build time.
4. Check: open the site, then the browser Network tab. You should see `script.js` from your Umami host and event
   requests on page changes, and nothing else going to third parties.

The website ID is not a secret (it is visible in the page), but keep env files out of git anyway.

## Optional hardening

A Content Security Policy fits this app well because tools never call out. Starting point (adjust the Umami host):

```
default-src 'self';
script-src 'self' 'unsafe-inline' https://cloud.umami.is;
connect-src 'self' https://cloud.umami.is https://api-gateway.umami.dev;
img-src 'self' blob: data:;
worker-src 'self' blob:;
style-src 'self' 'unsafe-inline';
font-src 'self';
```

- `'unsafe-inline'` in `script-src` is for the theme script in `index.html`. Replace it with a hash to remove it.
- `worker-src blob:` is needed by `heic-to`. If that is not allowed, switch the import in `src/lib/files.ts` to
  `heic-to/csp`.
- This has not been tested yet. Test every tool after adding a CSP.
