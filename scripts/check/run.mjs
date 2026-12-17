/**
 * Builds the app and drives every tool in a headless browser.
 *
 *   npm run check                 all tools
 *   npm run check -- pdf regex    only tools whose slug contains one of these words
 *
 * For each tool: the output is verified, then no console errors, no requests leaving this machine, no idle
 * re-rendering and no sideways overflow on a phone-sized screen.
 */
import { createReadStream, existsSync, statSync } from 'node:fs'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser } from './browser.mjs'
import { openPage, sleep } from './page.mjs'
import { checks } from './tools.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
}

/** The production build, built into a temp folder with analytics switched off. */
async function buildApp() {
  process.env.VITE_UMAMI_SRC = ''
  process.env.VITE_UMAMI_WEBSITE_ID = ''
  const outDir = await mkdtemp(join(tmpdir(), 'local-tools-build-'))
  const { build } = await import('vite')
  await build({ root, logLevel: 'error', build: { outDir, emptyOutDir: true } })
  return outDir
}

async function serve(dir) {
  const server = createServer((request, response) => {
    let file = resolve(dir, `.${decodeURIComponent(new URL(request.url, 'http://x').pathname)}`)
    // Unknown paths are app routes; anything outside the build folder is never served.
    if (!file.startsWith(resolve(dir) + sep) || !existsSync(file) || !statSync(file).isFile()) {
      file = join(dir, 'index.html')
    }
    response.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
    createReadStream(file).pipe(response)
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  return { server, origin: `http://127.0.0.1:${server.address().port}` }
}

const overflow = (page) =>
  page.run(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

const countMutations = (page) =>
  page.run(
    () =>
      new Promise((done) => {
        let count = 0
        const observer = new MutationObserver((list) => (count += list.length))
        observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })
        setTimeout(() => {
          observer.disconnect()
          done(count)
        }, 1000)
      }),
  )

async function afterChecks(page, slug) {
  if (slug !== 'timestamp-converter') {
    await page.waitFor('busy work to finish', () => !document.querySelector('main .animate-spin'))
    // A render loop never goes quiet; anything else (progress text, "Copied" labels) does within a few seconds.
    let mutations
    for (let attempt = 0; attempt < 4 && mutations !== 0; attempt++) mutations = await countMutations(page)
    if (mutations) throw new Error(`keeps re-rendering while idle (${mutations} changes per second)`)
  }
  await page.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: false })
  await sleep(200)
  const extra = await overflow(page)
  await page.send('Emulation.clearDeviceMetricsOverride')
  if (extra > 1) throw new Error(`overflows by ${extra}px on a 375px screen`)
}

const only = process.argv.slice(2)
const slugs = (await readdir(join(root, 'src/tools'), { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)

/** Site pages, plus a guard so no tool is added without a check. */
const sitePages = {
  async 'home page'(page) {
    await page.go('/')
    const linked = await page.run(() => [...document.querySelectorAll('a[href^="/tools/"]')].map((a) => a.pathname))
    const missing = slugs.filter((slug) => !linked.includes(`/tools/${slug}`))
    if (missing.length) throw new Error(`not listed: ${missing.join(', ')}`)
  },
  'privacy page': (page) => page.go('/privacy'),
  async 'not found page'(page) {
    await page.go('/no-such-page')
    await page.waitText('not found')
  },
}

const jobs = [
  ...Object.entries(sitePages),
  ...slugs.map((slug) => [
    slug,
    async (page) => {
      if (!checks[slug]) throw new Error('no check: add one in scripts/check/tools.mjs')
      await page.openTool(slug)
      await checks[slug](page)
      await afterChecks(page, slug)
    },
  ]),
].filter(([name]) => !only.length || only.some((word) => name.includes(word)))

console.log('Building...')
const outDir = await buildApp()
const { server, origin } = await serve(outDir)
const browser = await launchBrowser()
let failed = 0
try {
  for (const [name, job] of jobs) {
    // A fresh tab per job keeps errors and state from leaking between tools.
    const page = await openPage(browser, origin)
    const start = Date.now()
    let error
    try {
      await job(page)
      if (page.problems.length) throw new Error([...new Set(page.problems)].join('\n    '))
    } catch (e) {
      error = [e.message, ...new Set(page.problems)].filter((v, i, all) => all.indexOf(v) === i).join('\n    ')
      failed++
    }
    const time = `${((Date.now() - start) / 1000).toFixed(1)}s`
    console.log(`${error ? 'FAIL' : 'pass'}  ${name.padEnd(24)} ${time}${error ? `\n    ${error}` : ''}`)
    await page.send('Page.close').catch(() => {})
  }
} finally {
  await browser.close()
  server.close()
  await rm(outDir, { recursive: true, force: true })
}
console.log(`\n${jobs.length - failed}/${jobs.length} passed`)
process.exit(failed || !jobs.length ? 1 : 0)
