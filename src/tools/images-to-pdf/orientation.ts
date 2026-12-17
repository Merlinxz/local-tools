/** Returns the EXIF orientation (1-8) of a JPEG, or 1 when absent. pdf-lib ignores it, so rotated photos need a canvas pass. */
export function jpegOrientation(bytes: Uint8Array): number {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return 1
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let pos = 2
  try {
    while (pos + 4 <= bytes.length && bytes[pos] === 0xff) {
      const marker = bytes[pos + 1]
      if (marker === 0xda || marker === 0xd9) break
      const length = view.getUint16(pos + 2)
      if (marker === 0xe1 && view.getUint32(pos + 4) === 0x45786966) {
        const tiff = pos + 10
        const little = view.getUint16(tiff) === 0x4949
        const ifd = tiff + view.getUint32(tiff + 4, little)
        const count = view.getUint16(ifd, little)
        for (let i = 0; i < count; i++) {
          const entry = ifd + 2 + i * 12
          if (view.getUint16(entry, little) === 0x0112) return view.getUint16(entry + 8, little)
        }
        return 1
      }
      pos += 2 + length
    }
  } catch {
    // Malformed EXIF: treat as upright.
  }
  return 1
}
