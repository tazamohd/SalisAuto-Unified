/** The identity plane's attribution: which endpoints belong to CAP-IDENTITY,
 *  and the permission module the capability may claim.
 *
 *  Sixteen endpoints — the second factor, the passkeys, the SSO start and
 *  callback, and the end of an impersonation — are the identity plane's. They
 *  were read under CAP-PLATFORM, because the extractor's auth-plane test
 *  named one file (`server/src/auth/routes.ts`) and the second factor, the
 *  passkeys and the SSO live in the file beside it.
 *
 *  Run: `node --test tools/docs/tests/*.test.mjs` — plain node:test, no
 *  dependency. A bare directory fails with MODULE_NOT_FOUND; pass the glob,
 *  or this one file.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { join } from 'node:path'
import { extractApi, extractCollections } from '../lib/extract-api.mjs'
import { CAPABILITIES, capabilityOfEndpoint } from '../lib/model.mjs'
import { P } from '../lib/paths.mjs'

/** Every route the identity plane serves. The count is the point: a
 *  capability map that files sixteen identity endpoints under "Administration
 *  and platform" is a map nobody can use. */
const IDENTITY_ROUTES = [
  ['GET', '/api/v1/auth/2fa'],
  ['POST', '/api/v1/auth/2fa/confirm'],
  ['POST', '/api/v1/auth/2fa/disable'],
  ['POST', '/api/v1/auth/2fa/enrol'],
  ['POST', '/api/v1/auth/2fa/recovery-codes'],
  ['POST', '/api/v1/auth/2fa/verify'],
  ['POST', '/api/v1/auth/biometric/challenge'],
  ['GET', '/api/v1/auth/biometric/credentials'],
  ['DELETE', '/api/v1/auth/biometric/credentials/:id'],
  ['POST', '/api/v1/auth/biometric/enrol'],
  ['POST', '/api/v1/auth/biometric/enrol/verify'],
  ['POST', '/api/v1/auth/biometric/punch-challenge'],
  ['POST', '/api/v1/auth/biometric/verify'],
  ['POST', '/api/v1/auth/impersonation/end'],
  ['POST', '/api/v1/auth/sso/callback'],
  ['POST', '/api/v1/auth/sso/start'],
]

const api = extractApi(extractCollections())
const key = (method, path) => method + ' ' + path
const byRoute = new Map(api.map((e) => [key(e.method, e.path), e]))

test('the sixteen identity endpoints are extracted at all', () => {
  const missing = IDENTITY_ROUTES.filter(([method, path]) => !byRoute.has(key(method, path)))
  assert.deepEqual(missing, [], 'not extracted: ' + missing.map((r) => r.join(' ')).join(', '))
  assert.equal(IDENTITY_ROUTES.length, 16)
})

test('every identity endpoint is attributed to CAP-IDENTITY', () => {
  const wrong = IDENTITY_ROUTES.filter(([method, path]) => {
    const endpoint = byRoute.get(key(method, path))
    return !endpoint || capabilityOfEndpoint(endpoint) !== 'CAP-IDENTITY'
  }).map((r) => r.join(' '))
  assert.deepEqual(wrong, [], 'attributed to another capability: ' + wrong.join(', '))
})

test('the identity plane is a domain, not a permission module', () => {
  for (const [method, path] of IDENTITY_ROUTES) {
    const endpoint = byRoute.get(key(method, path))
    assert.equal(endpoint.domain, 'auth', method + ' ' + path + ' is not in the identity domain')
  }
})

test('CAP-IDENTITY claims no permission module, because there is no `auth` one', () => {
  const identity = CAPABILITIES.find((c) => c.id === 'CAP-IDENTITY')
  assert.ok(identity, 'CAP-IDENTITY is in the capability map')
  assert.deepEqual(identity.modules, [], 'CAP-IDENTITY claims a permission module')

  /* The enum the server enforces is the authority: 40 modules, and no
   * `auth` among them. A capability that named a module the API does not
   * enforce would document a gate that does not exist.
   *
   * The count is a tripwire, not a tally: it moves only after someone has
   * read the new module and confirmed the claim above still holds. 39 → 40
   * was `signonbehalf` (0187_customer_signing_alternatives), which gates
   * `POST /estimates/:id/sign-on-behalf` — staff recording the customer's
   * acceptance of an estimate. The claim is unaffected: that route is in
   * the `signonbehalf` domain, not `auth`, and `model.mjs` pushes the
   * module onto CAP-WORKSHOP beside `estimates`, so CAP-IDENTITY's module
   * list is still empty. Signing on someone's behalf is a workshop
   * authority over a document, not an identity-plane gate: it does not
   * authenticate anyone, and the staff member is already authenticated as
   * themselves. Compare `impersonation`, which does act on identity and is
   * likewise not CAP-IDENTITY's — the identity plane stays pre-authorization
   * and so holds no module, whoever else gates on identity downstream. */
  const rbac = readFileSync(join(P.root, 'packages/contract/src/rbac.ts'), 'utf8')
  const perms = rbac.slice(rbac.indexOf('export const PERMS'), rbac.indexOf('export const ROLE_META'))
  const modules = [...perms.matchAll(/^  '([a-z0-9-]+)':/gm)].map((m) => m[1])
  assert.equal(modules.length, 40, 'the module enum changed; re-read this test')
  assert.ok(!modules.includes('auth'), 'the module enum has an `auth` entry after all')
})

test('the identity plane is not claimed by the administration capability', () => {
  const platform = CAPABILITIES.find((c) => c.id === 'CAP-PLATFORM')
  assert.ok(platform, 'CAP-PLATFORM is in the capability map')
  assert.ok(!platform.modules.includes('auth'), 'CAP-PLATFORM claims the identity module')
})
