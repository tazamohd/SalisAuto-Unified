import { afterEach, describe, expect, it, vi } from 'vitest'
import { startSso } from '@/lib/ssoSignIn'
import { RepositoryError } from '@/data/repository/types'

/** `startSso` posts to `/auth/sso/start` without the caller's token and only
 *  ever hands back an http(s) address to leave for. */

function answer(status: number, body: unknown) {
  return vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('startSso', () => {
  it('posts the workspace and redirect URI and returns the provider address', async () => {
    const fetch = answer(200, { redirectUrl: 'https://idp.example.test/authorize?x=1', state: 's' })
    vi.stubGlobal('fetch', fetch)
    const started = await startSso('salis-riyadh', 'https://app.example.test/ssologin')
    expect(started.redirectUrl).toBe('https://idp.example.test/authorize?x=1')
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/auth\/sso\/start$/)
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ orgSlug: 'salis-riyadh', redirectUri: 'https://app.example.test/ssologin' })
    expect(new Headers(init.headers).get('authorization')).toBeNull()
    expect(init.credentials).toBe('omit')
  })

  it('refuses to follow an address that is not http(s)', async () => {
    vi.stubGlobal('fetch', answer(200, { redirectUrl: 'javascript:alert(1)', state: 's' }))
    await expect(startSso('salis-riyadh', 'https://app.example.test/ssologin')).rejects.toBeInstanceOf(RepositoryError)
  })

  it("passes the server's refusal through with its bilingual reason", async () => {
    vi.stubGlobal(
      'fetch',
      answer(503, {
        error: {
          code: 'external_dependency_unavailable',
          message: 'SSO is not configured.',
          messages: { en: 'Not configured.', ar: 'غير مُعدّ.' },
        },
      })
    )
    const refusal = await startSso('x', 'https://app.example.test/ssologin').catch((e: unknown) => e)
    expect(refusal).toBeInstanceOf(RepositoryError)
    expect((refusal as RepositoryError).status).toBe(503)
    expect((refusal as RepositoryError).messages?.ar).toBe('غير مُعدّ.')
  })
})
