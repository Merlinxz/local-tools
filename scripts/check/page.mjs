// A browser tab with small helpers for filling in a tool and reading its result.
const TIMEOUT = 20_000

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Installed in every document before the app starts. */
function installHelpers() {
  const b64 = async (blob) => {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let text = ''
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(text)
  }
  window.__downloads = []
  // Capture downloads instead of saving files.
  HTMLAnchorElement.prototype.click = function () {
    if (!this.download) return HTMLElement.prototype.click.call(this)
    const name = this.download
    window.__downloads.push(
      fetch(this.href)
        .then((response) => response.blob())
        .then(async (blob) => ({ name, base64: await b64(blob) })),
    )
  }
  window.__b64 = b64
}

export async function openPage(browser, origin) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
  const send = (method, params) => browser.send(method, params, sessionId)

  /** Console errors, exceptions and requests that leave this machine. */
  const problems = []
  const sessions = new Set([sessionId])
  browser.on(({ method, params, sessionId: from }) => {
    if (method === 'Target.attachedToTarget' && sessions.has(from)) {
      // Web Workers: watch their network traffic too.
      sessions.add(params.sessionId)
      browser.send('Network.enable', {}, params.sessionId).catch(() => {})
      browser.send('Runtime.enable', {}, params.sessionId).catch(() => {})
      browser.send('Runtime.runIfWaitingForDebugger', {}, params.sessionId).catch(() => {})
    }
    if (!sessions.has(from)) return
    if (method === 'Network.requestWillBeSent') {
      const { url } = params.request
      if (!/^(data|blob|about):/.test(url) && !url.startsWith(origin)) problems.push(`third-party request: ${url}`)
    }
    if (method === 'Runtime.exceptionThrown') {
      const { exception, text } = params.exceptionDetails
      problems.push(`exception: ${exception?.description ?? text}`)
    }
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      problems.push(`console: ${params.args.map((a) => a.value ?? a.description).join(' ')}`)
    }
  })

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Network.enable')
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${installHelpers})()` })

  /** Runs `fn` inside the page with JSON-serializable arguments. */
  async function run(fn, ...args) {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression: `(${fn})(...${JSON.stringify(args)})`,
      awaitPromise: true,
      returnByValue: true,
    })
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
    return result.value
  }

  async function waitFor(what, fn, ...args) {
    const end = Date.now() + TIMEOUT
    let last
    while (Date.now() < end) {
      try {
        const value = await run(fn, ...args)
        if (value) return value
      } catch (error) {
        last = error
      }
      await sleep(50)
    }
    throw new Error(`timed out waiting for ${what}${last ? ` (${last.message})` : ''}`)
  }

  const page = {
    problems,
    run,
    waitFor,
    send,

    async go(path) {
      await send('Page.navigate', { url: origin + path })
      await waitFor(
        `page ${path}`,
        (path) => location.pathname === path && !!document.querySelector('main h1'),
        path,
      )
    },

    async openTool(slug) {
      await page.go(`/tools/${slug}`)
      await waitFor(`${slug} to load`, () => !!document.querySelector('main :is(input, textarea, select, [role=radio])'))
    },

    text: () => run(() => document.querySelector('main').innerText),

    waitText: (expected) =>
      waitFor(
        `text "${expected}"`,
        (expected) => document.querySelector('main').innerText.includes(expected),
        expected,
      ),

    value: (selector) => run((selector) => document.querySelector(selector).value, selector),

    /** Waits until `test(value, ...args)` passes and returns the value (which may be an empty string). */
    async waitValue(selector, test, ...args) {
      const found = await waitFor(
        `value of ${selector}`,
        `(...args) => { const v = document.querySelector(${JSON.stringify(selector)})?.value; return (${test})(v, ...args) ? { v } : null }`,
        ...args,
      )
      return found.v
    },

    /** Types into an input, textarea or select the way React notices. */
    fill: (selector, value) =>
      waitFor(
        `field ${selector}`,
        (selector, value) => {
          const el = document.querySelector(selector)
          if (!el) return false
          Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, value)
          el.dispatchEvent(new Event('input', { bubbles: true }))
          el.dispatchEvent(new Event('change', { bubbles: true }))
          return true
        },
        selector,
        String(value),
      ),

    /** Clicks the first enabled button, radio or checkbox whose label or aria-label starts with `label`. */
    click: (label) =>
      waitFor(
        `button "${label}"`,
        (label) => {
          const el = [...document.querySelectorAll('main :is(button, label)')].find(
            (el) => !el.disabled && (el.getAttribute('aria-label') ?? el.textContent.trim()).startsWith(label),
          )
          el?.click()
          return !!el
        },
        label,
      ),

    /** Puts files into the tool's file input. `files`: [{ name, type, data: Buffer }] */
    upload: (files) =>
      waitFor(
        'file input',
        (files) => {
          const input = document.querySelector('main input[type=file]')
          if (!input) return false
          const transfer = new DataTransfer()
          for (const { name, type, base64 } of files) {
            const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
            transfer.items.add(new File([bytes], name, { type }))
          }
          input.files = transfer.files
          input.dispatchEvent(new Event('change', { bubbles: true }))
          return true
        },
        files.map(({ name, type, data }) => ({ name, type, base64: data.toString('base64') })),
      ),

    /** Draws a test picture in the page: left half red, right half blue. */
    async picture(width, height, type = 'image/png') {
      const base64 = await run(
        async (width, height, type) => {
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          ctx.fillStyle = '#ff0000'
          ctx.fillRect(0, 0, width / 2, height)
          ctx.fillStyle = '#0000ff'
          ctx.fillRect(width / 2, 0, width / 2, height)
          const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.95))
          return window.__b64(blob)
        },
        width,
        height,
        type,
      )
      return Buffer.from(base64, 'base64')
    },

    /** Runs `action` and returns the files it downloads. */
    async downloads(action, count = 1) {
      await run(() => void (window.__downloads = []))
      await action()
      await waitFor(`${count} download(s)`, (count) => window.__downloads.length >= count, count)
      const files = await run(() => Promise.all(window.__downloads))
      return files.map(({ name, base64 }) => ({ name, data: Buffer.from(base64, 'base64') }))
    },
  }
  return page
}
