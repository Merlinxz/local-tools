import { useEffect } from 'react'

export function Privacy() {
  useEffect(() => {
    document.title = 'Privacy - Local Tools'
  }, [])

  return (
    <article className="mx-auto max-w-2xl space-y-8 text-sm leading-relaxed">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Privacy</h1>
        <p className="mt-2 text-muted">Short version: your data stays on your device.</p>
      </header>

      <section className="space-y-2">
        <h2 className="text-base font-medium">Your files and input</h2>
        <p className="text-muted">
          Every tool on this site runs entirely in your browser using JavaScript and built-in web APIs. Files you open
          and text you type are processed in memory on your device. They are never uploaded, stored on a server, or
          shared with anyone.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-medium">What we measure</h2>
        <p className="text-muted">To understand which tools are useful, we record anonymous usage events only:</p>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>Page views (the page path only, no query strings)</li>
          <li>Which tool was opened and which action was used, e.g. "image-converter: convert to webp"</li>
          <li>Standard aggregate data such as country, browser and device type</li>
        </ul>
        <p className="text-muted">
          We use <span className="text-fg">Umami</span>, a privacy-focused analytics tool that does not use cookies and
          does not collect personal data.
        </p>
        <p className="text-muted">
          We never record file contents, file names, text you enter, or results. We do not use cookies for tracking and
          do not build user profiles.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-medium">Opting out</h2>
        <p className="text-muted">
          If your browser sends Do Not Track or Global Privacy Control, no analytics events are sent at all.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-medium">Local storage</h2>
        <p className="text-muted">
          We store your theme preference in your browser's local storage. Nothing else is saved.
        </p>
      </section>
    </article>
  )
}
