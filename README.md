# Local Tools

Simple tools that run in your browser. Your files and text never leave your device.

26 tools for text, code, images and PDFs. Everything is processed locally with JavaScript and built-in web APIs.
Nothing is uploaded, there are no accounts and no tracking cookies.

## Tools

| Category | Tools |
| --- | --- |
| Text | Case Converter, Word Counter, Text Diff, Markdown Preview, Lorem Ipsum Generator |
| Developer | JSON Formatter, Regex Tester, JWT Decoder |
| Converter | Base64, URL Encoder / Decoder, Timestamp Converter, Number Base Converter, Color Converter |
| Security | Password Generator, Hash Generator |
| Generator | UUID Generator (v4, v7), QR Code Generator |
| Image | Image Converter, Image Resizer, Image to Base64, Metadata Remover, Color Palette Extractor, Favicon Generator |
| PDF | PDF Merge, PDF Split, Images to PDF |

All image tools accept iPhone HEIC photos. Full list with details: [docs/TOOLS.md](docs/TOOLS.md).

## Privacy

- Files and text are processed in memory on your device and are never sent anywhere.
- Anonymous usage is measured with [Umami](https://umami.is) (no cookies): page path, which tool was opened and
  which button was used. Never file contents, file names, text or results.
- Browsers sending Do Not Track or Global Privacy Control send no analytics at all.

## Quick start

Requires Node.js 22 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build to dist/
npm run lint       # oxlint, zero warnings
npm run check      # drives every tool in headless Chrome/Edge and verifies the output
```

Analytics is off unless configured. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Tech stack

React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router, lucide-react icons, Geist fonts (self-hosted).
Tool libraries: pdf-lib, qrcode, marked + DOMPurify, diff, heic-to (libheif).

## Documentation

| Doc | For |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Rules for anyone (human or AI agent) changing this repo. Read first. |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Current state, what is verified, known issues, next steps |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the app is put together |
| [docs/ADDING-A-TOOL.md](docs/ADDING-A-TOOL.md) | Step-by-step guide and template for a new tool |
| [docs/TOOLS.md](docs/TOOLS.md) | Every tool, its libraries, test status and limitations |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Building, hosting and Umami setup |
