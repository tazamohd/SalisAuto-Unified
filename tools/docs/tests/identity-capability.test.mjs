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
 *  dependency. A bare directory fails with MODULE_NOT_FOUND; pass the glob.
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

  /* The enum the server enforces is the authority: 43 modules, and no
   * `auth` among them. A capability that named a module the API does not
   * enforce would document a gate that does not exist.
   *
   * The count was 39 until `signonbehalf` landed (2026-12-05, customer
   * signing alternatives). It leaves this claim standing: it gates
   * `POST /estimates/:id/sign-on-behalf` — staff recording that the customer
   * accepted an estimate — so it is enforced on an estimates route and the
   * capability map files it under CAP-WORKSHOP, beside `estimates`. It is
   * not an identity-plane gate, and it is not the `auth` module whose
   * absence is the reason CAP-IDENTITY claims none. The two assertions
   * below say so rather than leaving the count to be read as the point.
   * `expenses` (FI11, split from `accounting`) then made it 41; it is filed
   * under CAP-ACCOUNTING and is not an identity-plane gate either.
   * `portalfleet` and `portalinsurer` made it 43; both are portal gates filed
   * under CAP-PORTALS. */
  const rbac = readFileSync(join(P.root, 'packages/contract/src/rbac.ts'), 'utf8')
  const perms = rbac.slice(rbac.indexOf('export const PERMS'), rbac.indexOf('export const ROLE_META'))
  const modules = [...perms.matchAll(/^  '([a-z0-9-]+)':/gm)].map((m) => m[1])
  assert.equal(modules.length, 43, 'the module enum changed; re-read this test')
  assert.ok(!modules.includes('auth'), 'the module enum has an `auth` entry after all')

  /* Where `signonbehalf` is claimed, stated rather than left implied: if it
   * ever moves to the identity plane, the deepEqual above fails and this says
   * which module moved. */
  const workshop = CAPABILITIES.find((c) => c.id === 'CAP-WORKSHOP')
  assert.ok(workshop, 'CAP-WORKSHOP is in the capability map')
  assert.ok(workshop.modules.includes('signonbehalf'), 'CAP-WORKSHOP no longer claims `signonbehalf`')
})

test('the identity plane is not claimed by the administration capability', () => {
  const platform = CAPABILITIES.find((c) => c.id === 'CAP-PLATFORM')
  assert.ok(platform, 'CAP-PLATFORM is in the capability map')
  assert.ok(!platform.modules.includes('auth'), 'CAP-PLATFORM claims the identity module')
})
