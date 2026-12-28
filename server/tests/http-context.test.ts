/** `principalOf` is the fail-closed guard that a route was registered inside
 *  the authentication hook. Its error reaches the 500 logger with its message,
 *  so it must not echo a token path segment or query string from the request.
 */
import { describe, expect, it } from 'vitest'
import { principalOf } from '../src/http/context'

function bareRequest(url: string, routeUrl?: string): never {
  return {
    method: 'GET',
    url,
    routeOptions: routeUrl === undefined ? {} : { url: routeUrl },
  } as never
}

describe('principalOf wiring error', () => {
  it('names the route template rather than the concrete token path', () => {
    expect(() =>
      principalOf(
        bareRequest(
          '/api/v1/public/estimates/01JTOKEN.secret/sign?x=1',
          '/api/v1/public/estimates/:token/sign',
        ),
      ),
    ).toThrow('route GET /api/v1/public/estimates/:token/sign ran without an authenticated principal')
  })

  it('redacts query strings and token path segments when no route template is set', () => {
    let message = ''
    try {
      principalOf(bareRequest('/api/v1/auth/invite/01JINVITE.secret/accept?next=/dashboard'))
    } catch (error) {
      message = (error as Error).message
    }
    expect(message).toBe(
      'route GET /api/v1/auth/invite/[redacted]/accept ran without an authenticated principal',
    )
    expect(message).not.toContain('01JINVITE')
    expect(message).not.toContain('secret')
    expect(message).not.toContain('dashboard')
  })
})
