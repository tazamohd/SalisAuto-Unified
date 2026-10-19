import type { Mock } from 'vitest'

/** A signed-in live session makes two reads of its own (SessionProvider): `GET
 *  /auth/me` to load the role's effective grants (#117), and `GET
 *  /feature-flags` for the tenant's feature toggles. A screen test that mocks
 *  `fetch` and asserts on the requests *it* caused has to set both aside:
 *  `isSessionRead` recognises them (a `PATCH /auth/me` is not one), `apiCalls`
 *  returns every other request, and `sessionReadResponse` is what each should
 *  resolve to — no grants and no flags, so the checks stay on the static table
 *  and every feature keeps the behaviour it already had. */
type Call = [unknown, RequestInit | undefined]

export function isSessionRead([url, init]: Call): boolean {
  const path = String(url)
  return (path.endsWith('/auth/me') || path.endsWith('/feature-flags')) && (init?.method ?? 'GET') === 'GET'
}

export function apiCalls(fetchMock: Mock): [string, RequestInit][] {
  return (fetchMock.mock.calls as Call[]).filter((call) => !isSessionRead(call)) as [string, RequestInit][]
}

export function sessionReadResponse(url: unknown = '/auth/me'): Response {
  const body = String(url).endsWith('/feature-flags') ? { flags: {} } : { user: null, entitlements: null }
  return new Response(JSON.stringify(body), { status: 200 })
}

/** Default behaviour for the mock: answer the session read, fail loudly on any
 *  other request nobody queued a response for. A `…Once` still takes precedence. */
export function answerSessionRead(fetchMock: Mock): void {
  fetchMock.mockImplementation(async (url: unknown, init?: RequestInit) => {
    if (isSessionRead([url, init])) return sessionReadResponse(url)
    throw new Error(`unexpected request: ${String(init?.method ?? 'GET')} ${String(url)}`)
  })
}

/** Resolves once the session has made both its reads, so a response a test
 *  queues next cannot be taken by either. They fire together, under the same
 *  condition, but each is its own request: waiting for one would leave a window
 *  in which a `…Once` meant for the screen is consumed by the other. */
export function sessionReadMade(fetchMock: Mock): boolean {
  const reads = (fetchMock.mock.calls as Call[]).filter(isSessionRead).map(([url]) => String(url))
  return reads.some((url) => url.endsWith('/auth/me')) && reads.some((url) => url.endsWith('/feature-flags'))
}
