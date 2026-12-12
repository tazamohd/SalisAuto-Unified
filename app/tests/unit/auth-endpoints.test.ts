/** `scripts/lib/auth-endpoints.mjs` — the auth routes the registry builder
 *  credits as a screen's data source. Each new entry is shown crediting the
 *  call it names, and refusing a mere link to the same path. */
import { describe, expect, it } from 'vitest'
import { AUTH_WRITE_ONLY_SOURCES, authEndpointsIn } from '../../scripts/lib/auth-endpoints.mjs'

describe('forgot and reset password', () => {
  it('credit the postAuth call that names the route', () => {
    expect(authEndpointsIn("await postAuth('/forgot-password', { email })")).toEqual(['auth/forgot-password'])
    expect(authEndpointsIn('await postAuth("/reset-password", { token, password })')).toEqual(['auth/reset-password'])
  })

  it('credit the full literal route', () => {
    expect(authEndpointsIn('fetch(`${API_URL}/auth/forgot-password`)')).toEqual(['auth/forgot-password'])
    expect(authEndpointsIn('fetch(`${API_URL}/auth/reset-password`)')).toEqual(['auth/reset-password'])
  })

  it('do not credit a link to the page', () => {
    expect(authEndpointsIn('<Link to="/forgot-password">Forgot?</Link>')).toEqual([])
    expect(authEndpointsIn("navigate('/reset-password')")).toEqual([])
  })

  it('are write-only: the form loads nothing when it opens', () => {
    expect(AUTH_WRITE_ONLY_SOURCES).toContain('auth/forgot-password')
    expect(AUTH_WRITE_ONLY_SOURCES).toContain('auth/reset-password')
  })
})

describe('invite acceptance', () => {
  it('credits the invite read, by route or by its helper', () => {
    expect(authEndpointsIn('fetch(`${base}/auth/invite/${encodeURIComponent(token)}`)')).toEqual(['auth/invite'])
    expect(authEndpointsIn('fetchInvite(token).then(setPreview)')).toEqual(['auth/invite'])
  })

  it('does not credit the invite-acceptance page route or the partner invite page', () => {
    expect(authEndpointsIn('{ path: "/invite-acceptance" }')).toEqual([])
    expect(authEndpointsIn("{ name: 'Partner-Invite', path: '/partners/invite' }")).toEqual([])
  })

  it('is a read, so it is NOT write-only and still owes its load states', () => {
    expect(AUTH_WRITE_ONLY_SOURCES).not.toContain('auth/invite')
  })
})

describe('the existing entries are unchanged', () => {
  it.each([
    ['signInWithPassword(email, password)', 'auth/login'],
    ["fetch(`${base}/auth/verify-otp`)", 'auth/verify-otp'],
    ["fetch(`${base}/auth/request-otp`)", 'auth/request-otp'],
    ["fetch(`${base}/public/leads`)", 'public/leads'],
    ['submitPublicLead({ name, email, source })', 'public/leads'],
    ['enrolPasskey()', 'auth/biometric/enrol'],
    ['completeSso(code)', 'auth/sso'],
  ])('%s → %s', (src, label) => {
    expect(authEndpointsIn(src)).toEqual([label])
  })
})
