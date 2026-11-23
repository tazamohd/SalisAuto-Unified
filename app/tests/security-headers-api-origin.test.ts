/**
 * `connect-src` is derived from the API the app is configured to talk to
 * (MVP-03).
 *
 * The policy used to be `'self'` with a comment asking an operator to edit it
 * by hand when the API moved to another origin. A comment is not a control:
 * a deployment that forgot it served an app whose every request the browser
 * blocked. The origin is now derived from `VITE_API_URL` — the only variable
 * `src/data/repository.ts` reads — so the policy cannot name an origin the
 * app does not use, and cannot be widened by hand.
 *
 * The rules these cases pin:
 *
 *   - no configured API → `'self'` only, exactly as before, so a fixture
 *     build and a same-origin deployment are unchanged;
 *   - a configured API → `'self'` **plus that one origin**, and nothing else;
 *   - the path the API is served under is not part of a CSP source
 *     expression — only scheme, host and port are;
 *   - a URL that cannot be parsed, or one that is not http(s), is left out
 *     rather than half-understood.
 */
import { describe, expect, it } from 'vitest'
import { API_CSP_ORIGINS } from '../api-config.mjs'
import { connectSources, SECURITY_HEADERS } from '../security-headers.mjs'

describe('the connect-src origins', () => {
  it('is self alone when no API is configured', () => {
    expect(connectSources(undefined)).toEqual(["'self'"])
    expect(connectSources('')).toEqual(["'self'"])
    expect(connectSources('   ')).toEqual(["'self'"])
  })

  it('adds the configured API origin and nothing else', () => {
    expect(connectSources('https://api.example.sa/api/v1')).toEqual([
      "'self'",
      'https://api.example.sa',
    ])
    expect(connectSources('http://localhost:3001/api/v1')).toEqual([
      "'self'",
      'http://localhost:3001',
    ])
  })

  it('keeps the port, and drops the path — a source expression is an origin', () => {
    expect(connectSources('https://api.example.sa:8443/v1/api')).toEqual([
      "'self'",
      'https://api.example.sa:8443',
    ])
  })

  it('leaves out a URL it cannot parse or does not understand', () => {
    expect(connectSources('not a url')).toEqual(["'self'"])
    expect(connectSources('javascript:alert(1)')).toEqual(["'self'"])
    expect(connectSources('file:///tmp/api')).toEqual(["'self'"])
  })

  it('does not repeat an origin it already allows', () => {
    /* A relative URL is the same origin as the page; the policy keeps 'self'
     * and gains nothing. */
    expect(connectSources('/api/v1')).toEqual(["'self'"])
  })

  it('is what the shipped policy actually carries', () => {
    /* The shipped policy is 'self', the VITE_API_URL origin, and the
     * cross-origin API origins `app/api-config.mjs` names — de-duplicated, in
     * that order. `scripts/check-api-config.mjs` refuses a build whose
     * VITE_API_URL and that list disagree, so the list never widens the policy
     * past the API the app is built against. */
    const csp = SECURITY_HEADERS['Content-Security-Policy']
    const connectSrc = /connect-src ([^;]*)/.exec(csp)?.[1]?.trim() ?? ''
    const expected = [...new Set([...connectSources(process.env.VITE_API_URL), ...API_CSP_ORIGINS])]
    expect(connectSrc).toBe(expected.join(' '))
    expect(connectSrc.startsWith("'self'")).toBe(true)
  })

  it('names every cross-origin API the config lists, once', () => {
    const csp = SECURITY_HEADERS['Content-Security-Policy']
    const connectSrc = /connect-src ([^;]*)/.exec(csp)?.[1]?.trim() ?? ''
    const sources = connectSrc.split(/\s+/)
    for (const origin of API_CSP_ORIGINS) {
      expect(sources.filter((source) => source === origin)).toHaveLength(1)
    }
  })
})
