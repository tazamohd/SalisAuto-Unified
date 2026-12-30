/** The identity screens' classification: the three auth screens that call
 *  the API are not content-only, and each is credited with the route it
 *  calls.
 *
 *  `CONTENT_ONLY` names a screen that renders fixed content and reads no
 *  collection by design. Register, the second-factor screen and organization
 *  selection all call the API — `POST /auth/register`, `POST /auth/2fa/verify`
 *  and `GET /auth/me` — so the label was wrong, and a wrong label is a
 *  screen the plan leaves unwired forever.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { authEndpointsIn } from '../../scripts/lib/auth-endpoints.mjs'

const read = (relative: string) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8')

const REGISTER = read('../../src/screens/auth/Register.tsx')
const VERIFICATION = read('../../src/screens/auth/VerificationScreens.tsx')
const ORGANIZATION = read('../../src/screens/auth/OrganizationSelection.tsx')

/** One exported function's own source: from its signature to the next
 *  export's. The registry reads a screen's own body, so the test does too —
 *  a file may hold two screens and each owns its own calls. */
function ownBody(src: string, name: string): string {
  const starts = [...src.matchAll(/export\s+(?:default\s+)?function\s+(\w+)/g)]
  const index = starts.findIndex((m) => m[1] === name)
  if (index < 0) throw new Error(name + ' is not exported here')
  return src.slice(starts[index].index, index + 1 < starts.length ? starts[index + 1].index : src.length)
}

describe('the auth screens that call the API', () => {
  it('credits registration with the route it posts to', () => {
    expect(authEndpointsIn(ownBody(REGISTER, 'Register'))).toContain('auth/register')
  })

  it('credits the second factor with the route it redeems the ticket against', () => {
    expect(authEndpointsIn(ownBody(VERIFICATION, 'TwoFactorVerification'))).toContain('auth/2fa/verify')
  })

  it('credits the OTP screen with the two routes it posts to', () => {
    const otp = authEndpointsIn(ownBody(VERIFICATION, 'OTPVerification'))
    expect(otp).toContain('auth/verify-otp')
    expect(otp).toContain('auth/request-otp')
  })

  it('keeps each screen\'s routes to the screen that calls them', () => {
    /* The OTP screen and the second factor live in one file. The second
     * factor\'s route belongs to the second factor alone. */
    expect(authEndpointsIn(ownBody(VERIFICATION, 'OTPVerification'))).not.toContain('auth/2fa/verify')
  })

  it('credits organization selection with the read it makes', () => {
    expect(authEndpointsIn(ownBody(ORGANIZATION, 'OrganizationSelection'))).toContain('auth/me')
  })
})

describe('the registry', () => {
  const registry = JSON.parse(read('../../../project-control/MASTER_REGISTRY.json'))
  const entry = (screenId: string) => {
    const found = registry.entries.find((e: { screenId: string }) => e.screenId === screenId)
    if (!found) throw new Error(screenId + ' is not in the registry')
    return found
  }

  it.each([
    ['D-Register', 'auth/register'],
    ['D-TwoFactorVerification', 'auth/2fa/verify'],
    ['D-OrganizationSelection', 'auth/me'],
  ])('%s is wired to the API, not content-only', (screenId, source) => {
    const screen = entry(screenId)
    expect(screen.flags ?? []).not.toContain('CONTENT_ONLY')
    expect(screen.dataBacked).toBe(true)
    expect(screen.dataSource).toContain(source)
  })
})
