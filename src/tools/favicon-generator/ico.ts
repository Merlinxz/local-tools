/** Build a .ico container whose entries are PNG-encoded images (supported by all modern browsers). */
export async function buildIco(entries: Array<{ size: number; png: Blob }>): Promise<Blob> {
  const buffers = await Promise.all(entries.map((e) => e.png.arrayBuffer()))
  const headerSize = 6 + 16 * entries.length
  const header = new ArrayBuffer(headerSize)
  const view = new DataView(header)
  view.setUint16(0, 0, true) // reserved
  view.setUint16(2, 1, true) // type: icon
  view.setUint16(4, entries.length, true)

  let offset = headerSize
  entries.forEach((entry, i) => {
    const at = 6 + i * 16
    view.setUint8(at, entry.size >= 256 ? 0 : entry.size) // width
    view.setUint8(at + 1, entry.size >= 256 ? 0 : entry.size) // height
    view.setUint8(at + 2, 0) // palette colors
    view.setUint8(at + 3, 0) // reserved
    view.setUint16(at + 4, 1, true) // color planes
    view.setUint16(at + 6, 32, true) // bits per pixel
    view.setUint32(at + 8, buffers[i].byteLength, true)
    view.setUint32(at + 12, offset, true)
    offset += buffers[i].byteLength
  })

  return new Blob([header, ...buffers], { type: 'image/x-icon' })
}
