# Tools

Test levels:

- **Manual**: used in a browser with real input (date in HANDOFF.md).
- **Smoke**: page loads with no crash and no console errors, not exercised.
- **Unit**: helper logic was checked in Node by the agent that wrote it.

| Tool | Slug | Category | Libraries | Tested | Known limitations |
| --- | --- | --- | --- | --- | --- |
| Base64 Encode / Decode | `base64` | converter | - | Manual | Text only (not files) |
| Color Converter | `color-converter` | converter | - | Smoke, Unit | No named colors, alpha, or `rgb()` with percentages |
| Image Converter | `image-converter` | image | canvas, heic-to | Manual (JPEG, HEIC) | Output PNG / JPEG / WebP only |
| Number Base Converter | `number-base-converter` | converter | BigInt | Smoke | |
| Timestamp Converter | `timestamp-converter` | converter | Intl | Smoke | |
| URL Encoder / Decoder | `url-encoder` | converter | URL | Smoke | |
| JSON Formatter | `json-formatter` | developer | - | Manual | |
| JWT Decoder | `jwt-decoder` | developer | - | Smoke | Does not verify signatures (stated in UI) |
| Regex Tester | `regex-tester` | developer | - | Smoke | Catastrophic backtracking can freeze the tab; matches capped at 2000 |
| Lorem Ipsum Generator | `lorem-ipsum` | generator | - | Smoke | |
| QR Code Generator | `qr-code-generator` | generator | qrcode | Smoke | Generate only, no scanning |
| UUID Generator | `uuid-generator` | generator | WebCrypto | Smoke, Unit | |
| Color Palette Extractor | `color-palette` | image | canvas | Smoke, Unit | Median cut on a ~100 px sample |
| Favicon Generator | `favicon-generator` | image | canvas | Smoke | "Download all" is sequential downloads (no zip) |
| Image Resizer | `image-resizer` | image | canvas | Smoke | Max 16384 px per side |
| Image to Base64 | `image-to-base64` | image | FileReader | Smoke | HEIC data URIs only display in Safari (noted in UI) |
| Metadata Remover | `metadata-remover` | image | canvas, own EXIF parser | Manual (JPEG, HEIC), Unit | Detailed tags for JPEG/HEIC/WebP; PNG lists metadata types only. Drops ICC profiles. HEIC EXIF found by header search |
| Images to PDF | `images-to-pdf` | pdf | pdf-lib | Smoke | |
| PDF Merge | `pdf-merge` | pdf | pdf-lib | Smoke | Encrypted PDFs are rejected |
| PDF Split | `pdf-split` | pdf | pdf-lib | Smoke, Unit (range parser) | Split-all is sequential downloads |
| Hash Generator | `hash-generator` | security | WebCrypto | Smoke | Reads the whole file into memory; no MD5 (not in WebCrypto) |
| Password Generator | `password-generator` | security | WebCrypto | Smoke, Unit | |
| Case Converter | `case-converter` | text | - | Smoke | |
| Markdown Preview | `markdown-preview` | text | marked, DOMPurify | Smoke | |
| Text Diff | `text-diff` | text | diff | Smoke | Word mode has no "ignore whitespace" |
| Word Counter | `word-counter` | text | Intl.Segmenter | Smoke | |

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
