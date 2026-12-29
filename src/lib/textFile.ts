/** The text of a file; null when it is not a text file. Rows end the way a text field ends them. */
export function decodeText(bytes: Uint8Array): string | null {
  const isUtf16 = bytes[0] === 0xff && bytes[1] === 0xfe
  let text: string
  try {
    text = new TextDecoder(isUtf16 ? 'utf-16le' : 'utf-8', { fatal: true }).decode(bytes)
  } catch {
    // Older Windows programs save Romanian text this way
    text = new TextDecoder('windows-1250').decode(bytes)
  }
  return text.includes('\0') ? null : text.replace(/\r\n?/g, '\n')
}
