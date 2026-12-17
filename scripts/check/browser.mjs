// Drives an installed Chrome or Edge over the DevTools protocol. No npm dependencies.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CANDIDATES = [
  process.env.CHROME_PATH,
  `${process.env.ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe`,
  `${process.env['ProgramFiles(x86)']}\\Google\\Chrome\\Application\\chrome.exe`,
  `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
  `${process.env['ProgramFiles(x86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
  `${process.env.ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe`,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/microsoft-edge',
]

export async function launchBrowser() {
  const executable = CANDIDATES.find((path) => path && existsSync(path))
  if (!executable) throw new Error('No Chrome or Edge found. Set CHROME_PATH to the browser executable.')

  const profile = await mkdtemp(join(tmpdir(), 'local-tools-check-'))
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run']
  // Without these, timers in background tabs are slowed down and checks become slow and flaky.
  args.push('--disable-background-timer-throttling', '--disable-renderer-backgrounding')
  // Installed or policy extensions inject scripts whose errors would be blamed on the app.
  args.push('--disable-extensions')
  const child = spawn(executable, [...args, '--no-default-browser-check', 'about:blank'])

  const endpoint = await new Promise((resolve, reject) => {
    let log = ''
    const timer = setTimeout(() => reject(new Error(`Browser did not start:\n${log}`)), 30_000)
    child.stderr.on('data', (chunk) => {
      log += chunk
      const match = log.match(/DevTools listening on (ws:\/\/\S+)/)
      if (match) {
        clearTimeout(timer)
        resolve(match[1])
      }
    })
    child.on('error', reject)
  })

  const socket = new WebSocket(endpoint)
  await new Promise((resolve, reject) => {
    socket.onopen = resolve
    socket.onerror = () => reject(new Error('Could not connect to the browser.'))
  })

  let nextId = 0
  const pending = new Map()
  const listeners = new Set()
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    if (message.id === undefined) {
      for (const listener of listeners) listener(message)
      return
    }
    const { resolve, reject } = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) reject(new Error(message.error.message))
    else resolve(message.result)
  }

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++nextId
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params, sessionId }))
    })

  const close = async () => {
    const exited = new Promise((resolve) => child.once('exit', resolve))
    await send('Browser.close').catch(() => child.kill())
    await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 5000))])
    child.kill()
    // Windows can keep profile files locked for a moment after exit.
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {})
  }

  return { send, on: (listener) => listeners.add(listener), close }
}
