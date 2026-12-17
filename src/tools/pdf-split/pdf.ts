import { EncryptedPDFError, PDFDocument } from 'pdf-lib'

export function describePdfError(e: unknown): string {
  if (e instanceof EncryptedPDFError) {
    return 'This PDF is password-protected or encrypted. Remove the protection first, then try again.'
  }
  const message = e instanceof Error ? e.message : ''
  if (/encrypt/i.test(message)) {
    return 'This PDF is password-protected or encrypted. Remove the protection first, then try again.'
  }
  return 'This file could not be read as a PDF. It may be damaged.'
}

export async function loadPdf(file: Blob): Promise<PDFDocument> {
  return PDFDocument.load(await file.arrayBuffer())
}

export function pdfBlob(bytes: Uint8Array): Blob {
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
}
