# Tools

Test levels (dates in HANDOFF.md):

- **Browser**: driven with real input in Chromium and the output checked (scripted through the page, not by hand).
- **Unit**: helper logic was also checked in Node.

No tool has been tested in Safari, Firefox or on a real phone.

| Tool | Slug | Category | Libraries | Tested | Known limitations |
| --- | --- | --- | --- | --- | --- |
| Base64 Encode / Decode | `base64` | converter | - | Browser | Text only (not files) |
| Color Converter | `color-converter` | converter | - | Browser, Unit | No named colors, alpha, or `rgb()` with percentages |
| Image Converter | `image-converter` | image | canvas, heic-to | Browser (JPEG, HEIC) | Output PNG / JPEG / WebP only |
| Number Base Converter | `number-base-converter` | converter | BigInt | Browser | |
| Timestamp Converter | `timestamp-converter` | converter | Intl | Browser | |
| URL Encoder / Decoder | `url-encoder` | converter | URL | Browser | |
| JSON Formatter | `json-formatter` | developer | - | Browser | |
| JWT Decoder | `jwt-decoder` | developer | - | Browser | Does not verify signatures (stated in UI) |
| Regex Tester | `regex-tester` | developer | - | Browser | Runs in a Web Worker, stopped after 2 s; matches capped at 2000 |
| Lorem Ipsum Generator | `lorem-ipsum` | generator | - | Browser | |
| QR Code Generator | `qr-code-generator` | generator | qrcode | Browser (renders; code not scanned) | Generate only, no scanning |
| UUID Generator | `uuid-generator` | generator | WebCrypto | Browser, Unit | |
| Color Palette Extractor | `color-palette` | image | canvas | Browser, Unit | Median cut on a ~100 px sample |
| Favicon Generator | `favicon-generator` | image | canvas | Browser | "Download all" is sequential downloads (no zip) |
| Image Resizer | `image-resizer` | image | canvas | Browser | Max 16384 px per side |
| Image to Base64 | `image-to-base64` | image | FileReader | Browser | HEIC data URIs only display in Safari (noted in UI) |
| Metadata Remover | `metadata-remover` | image | canvas, own EXIF parser | Browser (JPEG, HEIC), Unit | Detailed tags for JPEG/HEIC/WebP; PNG lists metadata types only. Drops ICC profiles. HEIC EXIF found by header search |
| Images to PDF | `images-to-pdf` | pdf | pdf-lib | Browser | Photos (JPEG q92) are stored as JPEG for speed and size; graphics and transparent images stay lossless |
| PDF Merge | `pdf-merge` | pdf | pdf-lib | Browser | Encrypted PDFs are rejected |
| PDF Split | `pdf-split` | pdf | pdf-lib | Browser, Unit | Split-all is sequential downloads |
| Hash Generator | `hash-generator` | security | WebCrypto | Browser | Reads the whole file into memory; no MD5 (not in WebCrypto) |
| Password Generator | `password-generator` | security | WebCrypto | Browser, Unit | |
| Case Converter | `case-converter` | text | - | Browser | |
| Markdown Preview | `markdown-preview` | text | marked, DOMPurify | Browser | |
| Text Diff | `text-diff` | text | diff | Browser | Word mode has no "ignore whitespace" |
| Word Counter | `word-counter` | text | Intl.Segmenter | Browser | |

## HEIC (iPhone) support

All image tools accept `.heic` / `.heif`: Image Converter, Image Resizer, Image to Base64, Metadata Remover,
Color Palette Extractor, Favicon Generator, Images to PDF. HEIC output is written as JPEG.

## Ideas for new tools

Not started. Check with the owner before building.

- Text: sort / dedupe lines, find and replace, slugify, text to/from HTML entities
- Developer: CSV to/from JSON, YAML to/from JSON, SQL formatter, cron expression explainer, CSS/JS minifier
- Image: crop and rotate, image compressor with target size, SVG optimizer, screenshot beautifier
- PDF: rotate pages, reorder pages, PDF to images, add page numbers
- Security: HMAC generator, TOTP code generator, AES encrypt/decrypt text (WebCrypto)
- Converter: unit converter, CSV/Excel viewer, font file preview
