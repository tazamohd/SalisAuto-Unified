import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** No secret in the identity area.
 *
 *  The area's sources, its tests and the files it added are read for the
 *  shapes a credential takes: a private key, a cloud access key, a live API
 *  key, a signed token, a connection string with a password, and a value
 *  assigned to a name that says it is a credential.
 *
 *  A value that is all lower case and dashes is a placeholder, not a
 *  credential — a suite's own test password is one, and it must not fail
 *  this gate. Anything else that looks like a secret is a failure: the
 *  secret belongs in the environment, and the repository is not the
 *  environment.
 */

/** The repository root, found from the working directory the suite runs in
 *  (the app package) by the marker directory only this repository has. */
function repoRoot(): string {
  let dir = process.cwd()
  for (let i = 0; i < 5; i += 1) {
    if (readdirSync(dir).includes('project-control')) return dir
    dir = path.dirname(dir)
  }
  throw new Error('the repository root was not found from ' + process.cwd())
}

const REPO = repoRoot()

/** The area: the server's identity and security sources, the app's identity
 *  screens and session provider, and the tests this area added. */
const AREA_PATHS = [
  'server/src/auth',
  'server/src/security',
  'server/tests/identity-area.test.ts',
  'app/src/screens/auth',
  'app/src/providers/SessionProvider.tsx',
  /* The session's `/auth/*` transport; it was `data/http/auth.ts` until the
   * unused `data/http/` client was deleted. */
  'app/src/providers/auth-fetch.ts',
  'app/src/lib/passkeyEnrolment.ts',
  'app/src/lib/passkeyEnrolment.test.ts',
  'app/tests/unit/identity-registry.test.ts',
  'tools/docs/tests/identity-capability.test.mjs',
]

const SECRET_FORMATS: [string, RegExp][] = [
  ['a private key block', /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/g],
  ['a cloud access key id', /\bAKIA[0-9A-Z]{16}\b/g],
  ['a GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g],
  ['a live API key', /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/g],
  ['a signed token', /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g],
  ['a connection string with a password', /postgres(?:ql)?:\/\/[^:\s'"]+:[^@\s'"]+@/g],
  ['a credential assigned to a name that says so',
    /(?:password|secret|passphrase|api[_-]?key|private[_-]?key|access[_-]?token|auth[_-]?token|credential)\s*[:=]\s*['"]([^'"\n]{16,})['"]/gi],
]

function filesUnder(relative: string): string[] {
  const absolute = path.join(REPO, relative)
  if (!statSync(absolute).isDirectory()) return [absolute]
  const out: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry)
      if (statSync(full).isDirectory()) walk(full)
      else if (/\.(ts|tsx|mjs|js)$/.test(entry)) out.push(full)
    }
  }
  walk(absolute)
  return out
}

/** A placeholder is prose or a lower-case dashed name: a screen's own copy
 *  ("Please enter a password.") and a suite's own test password. A credential
 *  has no spaces in it, so anything with whitespace is one. */
const isPlaceholder = (value: string) => /\s/.test(value) || /^[a-z0-9-]+$/.test(value)

describe('the identity area holds no secret', () => {
  it('reads every file of the area', () => {
    const files = AREA_PATHS.flatMap(filesUnder)
    expect(files.length).toBeGreaterThan(20)
  })

  it('contains no credential in any of the formats one takes', () => {
    const found: string[] = []
    for (const file of AREA_PATHS.flatMap(filesUnder)) {
      const source = readFileSync(file, 'utf8')
      const relative = path.relative(REPO, file).replace(/\\/g, '/')
      for (const [what, pattern] of SECRET_FORMATS) {
        for (const match of source.matchAll(pattern)) {
          const value = match[1] ?? match[0]
          if (isPlaceholder(value)) continue
          found.push(relative + ' — ' + what)
        }
      }
    }
    expect(found, 'a secret in the identity area:\n' + found.join('\n')).toEqual([])
  })
})
