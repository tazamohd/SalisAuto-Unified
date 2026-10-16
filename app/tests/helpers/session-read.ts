import type { Mock } from 'vitest'

/** A signed-in live session reads `GET /auth/me` once to load the role's
 *  effective grants (SessionProvider, #117). A screen test that mocks `fetch`
 *  and asserts on the requests *it* caused has to set that read aside:
 *  `isSessionRead` recognises it (a `PATCH /auth/me` is not it), `apiCalls`
 *  returns every other request, and `sessionReadResponse` is what it should
 *  resolve to — no grants, so the checks stay on the static table. */
type Call = [unknown, RequestInit | undefined]

export function isSessionRead([url, init]: Call): boolean {
  return String(url).endsWith('/auth/me') && (init?.method ?? 'GET') === 'GET'
}

export function apiCalls(fetchMock: Mock): [string, RequestInit][] {
  return (fetchMock.mock.calls as Call[]).filter((call) => !isSessionRead(call)) as [string, RequestInit][]
}

export function sessionReadResponse(): Response {
  return new Response(JSON.stringify({ user: null, entitlements: null }), { status: 200 })
}

/** Default behaviour for the mock: answer the session read, fail loudly on any
 *  other request nobody queued a response for. A `…Once` still takes precedence. */
export function answerSessionRead(fetchMock: Mock): void {
  fetchMock.mockImplementation(async (url: unknown, init?: RequestInit) => {
    if (isSessionRead([url, init])) return sessionReadResponse()
    throw new Error(`unexpected request: ${String(init?.method ?? 'GET')} ${String(url)}`)
  })
}

/** Resolves once the session has made its read, so a response a test queues
 *  next cannot be taken by it. */
export function sessionReadMade(fetchMock: Mock): boolean {
  return (fetchMock.mock.calls as Call[]).some(isSessionRead)
}
