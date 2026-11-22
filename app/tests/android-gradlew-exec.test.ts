import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = resolve(APP, '..')
const git = (...args: string[]) => execFileSync('git', ['-C', REPO, ...args], { encoding: 'utf8' })

/** The gradle wrapper's committed mode is what the Linux runner enforces:
 *  `./gradlew` against a 100644 index entry exits 126 — "./gradlew: Permission
 *  denied" — before gradle runs a single step, which is how every Mobile
 *  Android run failed. These three facts are the whole fix; any one drifting
 *  back is the same outage again. */
describe('Android gradle wrapper', () => {
  it('is committed executable — 100644 failed every Mobile Android run with exit 126', () => {
    const entry = git('ls-files', '-s', 'app/android/gradlew').trim()
    const mode = entry.split(/\s+/)[0]
    expect(mode).toBe('100755')
  })

  it('keeps LF line endings — CRLF breaks the shebang on the Linux runner', () => {
    const text = readFileSync(resolve(APP, 'android/gradlew'), 'utf8')
    expect(text).not.toContain('\r')
  })

  it('the workflow guards the exec bit before invoking gradlew', () => {
    const workflow = readFileSync(resolve(REPO, '.github/workflows/mobile.yml'), 'utf8')
    expect(workflow).toMatch(/chmod \+x gradlew/)
  })
})
