/** `safePath` containment in `storage/media.ts` (GAP-003).
 *
 *  The POSIX-only form, `resolved.startsWith(`${root}/`)`, rejected every
 *  legitimate key on Windows. These cases run the real function against both
 *  `path.posix` and `path.win32`, so the Windows separator is exercised on any
 *  CI host rather than only on a Windows one. No database is needed. */
import { posix, win32 } from 'node:path'
import { describe, expect, it } from 'vitest'
import { safePath } from '../src/storage/media'

const ORG = '01JORG0000000000000000000A'
const KEY = `${ORG}/01JFILE000000000000000000B.jpg`

describe('safePath on a Windows root', () => {
  const root = 'C:\\salis\\media'

  it('accepts a legitimate key the POSIX prefix test rejected', () => {
    /* The old check compared against `C:\salis\media/`; `win32.resolve`
     * returns backslashes, so it was false for this key. */
    expect(win32.resolve(root, KEY).startsWith(`${root}/`)).toBe(false)
    expect(safePath(root, KEY, win32)).toBe(`C:\\salis\\media\\${ORG}\\01JFILE000000000000000000B.jpg`)
  })

  it('refuses a traversal written with backslashes', () => {
    expect(() => safePath(root, `..\\..\\Windows\\win.ini`, win32)).toThrow('Invalid storage key.')
    expect(() => safePath(root, `${ORG}\\..\\..\\secret.jpg`, win32)).toThrow('Invalid storage key.')
  })

  it('refuses a traversal written with forward slashes', () => {
    expect(() => safePath(root, `../outside.jpg`, win32)).toThrow('Invalid storage key.')
  })

  it('refuses an absolute key and one on another drive', () => {
    expect(() => safePath(root, 'D:\\elsewhere\\x.jpg', win32)).toThrow('Invalid storage key.')
    expect(() => safePath(root, '\\\\server\\share\\x.jpg', win32)).toThrow('Invalid storage key.')
  })

  it('does not mistake a name that starts with two dots for an escape', () => {
    expect(safePath(root, `${ORG}\\..hidden.jpg`, win32)).toBe(`C:\\salis\\media\\${ORG}\\..hidden.jpg`)
  })
})

describe('safePath on a POSIX root', () => {
  const root = '/var/salis/media'

  it('accepts a legitimate key', () => {
    expect(safePath(root, KEY, posix)).toBe(`/var/salis/media/${ORG}/01JFILE000000000000000000B.jpg`)
  })

  it('refuses traversal and absolute keys', () => {
    expect(() => safePath(root, '../etc/passwd', posix)).toThrow('Invalid storage key.')
    expect(() => safePath(root, `${ORG}/../../etc/passwd`, posix)).toThrow('Invalid storage key.')
    expect(() => safePath(root, '/etc/passwd', posix)).toThrow('Invalid storage key.')
  })

  it('does not mistake a name that starts with two dots for an escape', () => {
    expect(safePath(root, `${ORG}/..hidden.jpg`, posix)).toBe(`/var/salis/media/${ORG}/..hidden.jpg`)
  })
})
