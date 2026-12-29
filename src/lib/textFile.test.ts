import { describe, expect, it } from 'vitest'
import { decodeText } from './textFile'

const bytes = (...codes: number[]) => new Uint8Array(codes)

describe('decodeText', () => {
  it('reads UTF-8, with or without its mark, and gives every row the same ending', () => {
    expect(decodeText(new TextEncoder().encode('Șapte\r\nțări\rmari'))).toBe('Șapte\nțări\nmari')
    expect(decodeText(bytes(0xef, 0xbb, 0xbf, 0x47))).toBe('G')
  })
  it('reads a file from an older Windows', () => {
    // "şi ţară" in the Central European code page
    expect(decodeText(bytes(0xba, 0x69, 0x20, 0xfe, 0x61, 0x72, 0xe3))).toBe('şi ţară')
  })
  it('reads what Notepad calls Unicode', () => {
    expect(decodeText(bytes(0xff, 0xfe, 0x47, 0x00, 0x1b, 0x02))).toBe('Gț')
  })
  it('refuses a file that is not text', () => expect(decodeText(bytes(0x50, 0x4b, 0, 0, 1))).toBeNull())
})
