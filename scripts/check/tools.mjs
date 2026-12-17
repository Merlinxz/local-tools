// One end-to-end check per tool: real input in, output verified. Add a check here for every new tool.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'
import QRCode from 'qrcode'

const fixture = async (name, type) => ({
  name,
  type,
  data: await readFile(new URL(`./fixtures/${name}`, import.meta.url)),
})
const heic = () => fixture('sample.heic', '') // Windows often reports no MIME type for HEIC.
const gpsJpeg = () => fixture('gps.jpg', 'image/jpeg')
const png = async (page, width, height, name = 'picture.png') => ({
  name,
  type: 'image/png',
  data: await page.picture(width, height),
})

const isPng = (data) => data.readUInt32BE(0) === 0x89504e47
const isJpeg = (data) => data.readUInt16BE(0) === 0xffd8
const pngSize = (data) => [data.readUInt32BE(16), data.readUInt32BE(20)]

const pdfFile = async (name, widths) => {
  const pdf = await PDFDocument.create()
  for (const width of widths) pdf.addPage([width, 100])
  return { name, type: 'application/pdf', data: Buffer.from(await pdf.save()) }
}
const pageWidths = async (data) => (await PDFDocument.load(data)).getPages().map((p) => p.getWidth())

/** Red/blue test pictures survive HEIC and JPEG only approximately. */
const nearColor = (hexes, [r, g, b]) =>
  hexes.some((hex) => {
    const n = parseInt(hex, 16)
    return Math.hypot((n >> 16) - r, ((n >> 8) & 255) - g, (n & 255) - b) < 30
  })

const OUT = '[aria-label="Output"]'

export const checks = {
  async base64(page) {
    const text = 'héllo สวัสดี 👋'
    const encoded = Buffer.from(text).toString('base64')
    await page.fill('[aria-label="Input"]', text)
    await page.waitValue(OUT, (v, x) => v === x, encoded)
    await page.click('Decode')
    await page.fill('[aria-label="Input"]', encoded)
    await page.waitValue(OUT, (v, x) => v === x, text)
  },

  async 'case-converter'(page) {
    await page.fill('[aria-label="Text to convert"]', 'hello world example')
    for (const out of ['helloWorldExample', 'HelloWorldExample', 'hello_world_example', 'hello-world-example']) {
      await page.waitText(out)
    }
  },

  async 'color-converter'(page) {
    await page.fill('#color-text', '#ff0000')
    await page.waitText('rgb(255, 0, 0)')
    await page.waitText('hsl(0, 100%, 50%)')
  },

  async 'color-palette'(page) {
    const out = '[aria-label="Exported palette"]'
    await page.upload([await png(page, 200, 100)])
    await page.waitValue(out, (v) => /ff0000/i.test(v) && /0000ff/i.test(v))
    await page.upload([await heic()])
    const value = await page.waitValue(out, (v) => !!v && !/ff0000/i.test(v))
    const hexes = [...value.matchAll(/#([0-9a-f]{6})/gi)].map((m) => m[1])
    assert.ok(nearColor(hexes, [220, 40, 40]) && nearColor(hexes, [30, 90, 200]), `HEIC colors: ${hexes}`)
  },

  async 'favicon-generator'(page) {
    const sizes = { 16: 'favicon-16x16', 32: 'favicon-32x32', 48: 'favicon-48x48', 180: 'apple-touch-icon' }
    for (const source of [await png(page, 256, 256), await heic()]) {
      await page.openTool('favicon-generator')
      await page.click('Image')
      await page.upload([source])
      await page.waitText('android-chrome-512x512.png')
      const files = await page.downloads(() => page.click('Download all'), 7)
      const byName = Object.fromEntries(files.map((f) => [f.name, f.data]))
      assert.deepEqual([...byName['favicon.ico'].subarray(0, 6)], [0, 0, 1, 0, 3, 0], 'ICO header')
      for (const [size, name] of Object.entries({ ...sizes, 192: 'android-chrome-192x192', 512: 'android-chrome-512x512' })) {
        assert.deepEqual(pngSize(byName[`${name}.png`]), [+size, +size], name)
      }
    }
  },

  async 'hash-generator'(page) {
    const digest = (alg, data) => createHash(alg.replace('-', '')).update(data).digest('hex')
    await page.fill('[aria-label="Text to hash"]', 'abc')
    for (const alg of ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']) {
      await page.waitValue(`#hex-${alg}`, (v, x) => v === x, digest(alg, 'abc'))
    }
    const file = await pdfFile('hash.pdf', [100])
    await page.click('File')
    await page.upload([file])
    await page.waitValue('#hex-SHA-256', (v, x) => v === x, digest('SHA-256', file.data))
  },

  async 'image-converter'(page) {
    await page.upload([await png(page, 120, 80), await heic()])
    await page.fill('#fmt', 'image/jpeg')
    await page.click('Convert')
    const files = await page.downloads(async () => {
      await page.waitFor('two results', () => {
        const buttons = [...document.querySelectorAll('main button')].filter((b) => b.textContent.trim() === 'Download')
        if (buttons.length < 2) return false
        buttons.forEach((b) => b.click())
        return true
      })
    }, 2)
    for (const file of files) assert.ok(isJpeg(file.data), `${file.name} is JPEG`)
  },

  async 'image-resizer'(page) {
    await page.upload([await png(page, 400, 200)])
    await page.fill('#rs-width', 100)
    await page.fill('#rs-format', 'image/png')
    await page.click('Resize')
    const [file] = await page.downloads(() => page.click('Download'))
    assert.ok(isPng(file.data))
    assert.deepEqual(pngSize(file.data), [100, 50])

    await page.openTool('image-resizer')
    await page.upload([await heic()])
    await page.fill('#rs-width', 32)
    await page.fill('#rs-format', 'image/png')
    await page.click('Resize')
    const [small] = await page.downloads(() => page.click('Download'))
    assert.deepEqual(pngSize(small.data), [32, 24])
  },

  async 'image-to-base64'(page) {
    const out = '[aria-label="Data URI"]'
    const image = await png(page, 40, 20)
    await page.upload([image])
    await page.waitValue(out, (v, x) => v === x, `data:image/png;base64,${image.data.toString('base64')}`)
    await page.upload([await heic()])
    await page.waitValue(out, (v) => v?.startsWith('data:image/heic;base64,'))
  },

  async 'images-to-pdf'(page) {
    await page.upload([await png(page, 300, 200), await gpsJpeg(), await heic()])
    await page.click('Create PDF')
    const [file] = await page.downloads(() => page.click('Download images.pdf'))
    assert.equal((await pageWidths(file.data)).length, 3)
  },

  async 'json-formatter'(page) {
    const input = '[aria-label="JSON input"]'
    const out = '[aria-label="Formatted JSON"]'
    const data = { b: 1, a: [2, 'ก'] }
    await page.fill(input, JSON.stringify(data))
    await page.waitValue(out, (v, x) => v === x, JSON.stringify(data, null, 2))
    await page.click('Sort keys')
    await page.waitValue(out, (v, x) => v === x, JSON.stringify({ a: data.a, b: 1 }, null, 2))
    await page.fill(input, '{ broken')
    await page.waitValue(out, (v) => v === '')
  },

  async 'jwt-decoder'(page) {
    const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const payload = { sub: '42', name: 'Test ผู้ใช้', exp: 1000 }
    await page.fill('[aria-label="JWT"]', `${part({ alg: 'HS256', typ: 'JWT' })}.${part(payload)}.c2ln`)
    const value = await page.waitValue('[aria-label="Decoded payload"]', (v) => !!v)
    assert.deepEqual(JSON.parse(value), payload)
    await page.fill('[aria-label="JWT"]', 'not-a-token')
    await page.waitFor('decode error', () => !document.querySelector('[aria-label="Decoded payload"]'))
  },

  async 'lorem-ipsum'(page) {
    const out = '[aria-label="Generated text"]'
    await page.waitValue(out, (v) => v?.startsWith('Lorem ipsum'))
    await page.fill('#lorem-count', 5)
    await page.waitValue(out, (v) => v.split('\n\n').length === 5)
  },

  async 'markdown-preview'(page) {
    await page.fill(
      '[aria-label="Markdown source"]',
      '# Check title\n\n<img src="/missing" onerror="window.__xss=1">\n\n[link](javascript:alert(1))\n\n<script>window.__xss=1</script>',
    )
    await page.waitFor('preview', () => [...document.querySelectorAll('main h1')].some((h) => h.textContent === 'Check title'))
    const unsafe = await page.run(() => ({
      ran: !!window.__xss,
      markup: document.querySelectorAll('main [onerror], main script, main a[href^="javascript"]').length,
    }))
    assert.deepEqual(unsafe, { ran: false, markup: 0 }, 'preview must be sanitized')
  },

  async 'metadata-remover'(page) {
    for (const source of [await gpsJpeg(), await heic()]) {
      await page.openTool('metadata-remover')
      await page.upload([source])
      if (source.name === 'gps.jpg') await page.waitText('GPS location data found')
      await page.click('Remove metadata')
      await page.waitText('A re-scan found no EXIF')
      const [file] = await page.downloads(() => page.click('Download'))
      assert.ok(isJpeg(file.data), `${file.name} is JPEG`)
      assert.ok(!file.data.includes('Exif') && !file.data.includes('TestCam'), 'no EXIF left')
    }
  },

  async 'number-base-converter'(page) {
    await page.fill('#base-dec', '255')
    for (const [field, expected] of Object.entries({ bin: '11111111', oct: '377', hex: 'FF' })) {
      await page.waitValue(`#base-${field}`, (v, x) => v === x, expected)
    }
  },

  async 'password-generator'(page) {
    await page.fill('#pw-length', 32)
    await page.fill('#pw-qty', 3)
    await page.run(() => {
      const symbols = [...document.querySelectorAll('main label')].find((l) => l.textContent.startsWith('Symbols'))
      if (symbols.querySelector('input').checked) symbols.click()
    })
    const passwords = await page.waitFor('3 passwords', () => {
      const all = [...document.querySelectorAll('main code[aria-label^="Password"]')].map((c) => c.textContent)
      return all.length === 3 && all.every((p) => /^[A-Za-z0-9]{32}$/.test(p)) && all
    })
    assert.equal(new Set(passwords).size, 3)
  },

  async 'pdf-merge'(page) {
    await page.upload([await pdfFile('a.pdf', [100, 200]), await pdfFile('b.pdf', [300, 400, 500])])
    await page.click('Merge PDFs')
    const [file] = await page.downloads(() => page.click('Download'))
    assert.deepEqual(await pageWidths(file.data), [100, 200, 300, 400, 500])
  },

  async 'pdf-split'(page) {
    await page.upload([await pdfFile('six.pdf', [100, 200, 300, 400, 500, 600])])
    await page.fill('#split-range', '1-2,5')
    const [file] = await page.downloads(() => page.click('Extract and download'))
    assert.deepEqual(await pageWidths(file.data), [100, 200, 500])
    await page.click('Split every page')
    const files = await page.downloads(() => page.click('Split and download'), 6)
    assert.deepEqual((await Promise.all(files.map((f) => pageWidths(f.data)))).flat(), [100, 200, 300, 400, 500, 600])
  },

  async 'qr-code-generator'(page) {
    const text = 'https://example.com/check?q=สวัสดี'
    await page.fill('[aria-label="Text or URL"]', text)
    await page.waitFor('preview', () => !!document.querySelector('main img[src^="data:image/png"]'))
    const [image] = await page.downloads(() => page.click('PNG'))
    assert.ok(isPng(image.data))
    assert.deepEqual(pngSize(image.data), [320, 320])
    const [svg] = await page.downloads(() => page.click('SVG'))
    const expected = await QRCode.toString(text, {
      type: 'svg',
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    })
    assert.equal(svg.data.toString(), expected, 'SVG encodes the typed text')
  },

  async 'regex-tester'(page) {
    const text = '[aria-label="Test string"]'
    await page.fill('#regex-pattern', '(\\w+)@site\\.com')
    await page.fill(text, 'tom@site.com, amy@site.com')
    await page.waitFor('2 highlights', () => document.querySelectorAll('main mark').length === 2)
    await page.fill('#regex-pattern', '(a+)+$')
    await page.fill(text, `${'a'.repeat(40)}!`)
    await page.waitText('Stopped')
  },

  async 'text-diff'(page) {
    await page.fill('[aria-label="Original text"]', 'a\nb\nc')
    await page.fill('[aria-label="Changed text"]', 'a\nB\nc\nd')
    await page.waitFor('+2 -1', () => {
      const text = document.querySelector('main').innerText
      return /\+ 2\b/.test(text) && /- 1\b/.test(text)
    })
    await page.fill('[aria-label="Changed text"]', 'a\nb\nc')
    await page.waitText('identical')
  },

  async 'timestamp-converter'(page) {
    await page.fill('#ts-unix', '1700000000')
    await page.waitText('2023-11-14T22:13:20')
  },

  async 'url-encoder'(page) {
    const text = 'a b&c=ไทย/?#'
    await page.fill('[aria-label="Input"]', text)
    await page.waitValue(OUT, (v, x) => v === x, encodeURIComponent(text))
    await page.fill('[aria-label="URL to parse"]', 'https://user@example.com:8080/path?q=1#part')
    for (const part of ['example.com', '8080', '/path', '?q=1', '#part']) await page.waitText(part)
  },

  async 'uuid-generator'(page) {
    const list = '[aria-label="Generated UUIDs"]'
    const lines = async (version) => {
      const value = await page.waitValue(
        list,
        (v, version) =>
          !!v && v.split('\n').every((id) => new RegExp(`^\\w{8}-\\w{4}-${version}\\w{3}-[89ab]\\w{3}-\\w{12}$`).test(id)),
        version,
      )
      return value.split('\n')
    }
    assert.equal(new Set(await lines(4)).size, 5)
    await page.click('v7')
    const sorted = await lines(7)
    assert.deepEqual(sorted, [...sorted].sort())
  },

  async 'word-counter'(page) {
    await page.fill('[aria-label="Text to analyze"]', 'One two three. Four five!')
    await page.waitFor('counts', () => {
      const text = document.querySelector('main').innerText
      return /Words\s+5\b/.test(text) && /Sentences\s+2\b/.test(text)
    })
  },
}
