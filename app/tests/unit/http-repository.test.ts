import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiHref } from '@/data/api-call'
import { createHttpRepository, RepositoryError, request, setAccessTokenProvider } from '@/data/repository'

/** The live HTTP repository (`createHttpRepository` in src/data/repository.ts):
 *  what each collection call puts on the wire, and how a server answer comes
 *  back.
 *
 *  These assertions used to live beside a second, unused client under
 *  `src/data/http/` — the same behaviour, tested against code no screen ran.
 *  That directory is gone; what it asserted that the live repository also
 *  does is kept here, against the live code. What it asserted that the live
 *  code deliberately does *not* do (unwrapping a bare array or a `{ data }`
 *  envelope, dropping null filters, a 401 refresh-and-replay, collections with
 *  no endpoint) is not ported — the last case below pins the difference
 *  instead of leaving it implied. */

interface Call {
  url: string
  init: RequestInit
}
let calls: Call[]
let respond: () => Response

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** A valid, empty list envelope — `list()` refuses anything less. */
const EMPTY_PAGE = { rows: [], page: { page: 1, pageSize: 0, total: 0, totalPages: 1 } }

const BASE = 'https://api.test/api/v1'
const repo = createHttpRepository(BASE)

const header = (call: Call, name: string) => new Headers(call.init.headers).get(name)
const params = (call: Call) => new URL(call.url).searchParams

beforeEach(() => {
  calls = []
  respond = () => json(EMPTY_PAGE)
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: String(input), init })
    return respond()
  })
})

afterEach(() => {
  setAccessTokenProvider(() => null)
  vi.unstubAllGlobals()
})

describe('http repository — reading', () => {
  it('GETs the documented path for the collection, and a namespaced one for CRM', async () => {
    await repo.jobs.list()
    await repo.leads.list()
    expect(calls[0]!.url).toBe(`${BASE}/jobs`)
    expect(calls[1]!.url).toBe(`${BASE}/crm/leads`)
    expect(calls[0]!.init.method ?? 'GET').toBe('GET')
  })

  it('leaves the URL clean when nothing is asked for', async () => {
    await repo.jobs.list()
    expect(calls[0]!.url).not.toContain('?')
  })

  it('serialises paging, sort, search and filter[field] per the contract', async () => {
    await repo.jobs.list({ page: 2, pageSize: 25, sort: 'due:desc', q: 'camry', filter: { status: 'open' } })
    const query = params(calls[0]!)
    expect(query.get('page')).toBe('2')
    expect(query.get('pageSize')).toBe('25')
    expect(query.get('sort')).toBe('due:desc')
    expect(query.get('q')).toBe('camry')
    expect(query.get('filter[status]')).toBe('open')
  })

  it('keeps page 0 and a false filter, which are values rather than absences', async () => {
    await repo.jobs.list({ page: 0, filter: { archived: false } })
    const query = params(calls[0]!)
    expect(query.get('page')).toBe('0')
    expect(query.get('filter[archived]')).toBe('false')
  })
})

describe('http repository — headers', () => {
  it('sends the bearer token, re-reading it on every request', async () => {
    let token = 'first'
    setAccessTokenProvider(() => token)
    await repo.jobs.list()
    token = 'second'
    await repo.jobs.list()
    expect(header(calls[0]!, 'authorization')).toBe('Bearer first')
    expect(header(calls[1]!, 'authorization')).toBe('Bearer second')
  })

  it('omits Authorization entirely when there is no token', async () => {
    setAccessTokenProvider(() => null)
    await repo.jobs.list()
    expect(header(calls[0]!, 'authorization')).toBeNull()
  })

  it('only sets Content-Type when there is a body to describe', async () => {
    await repo.jobs.list()
    expect(header(calls[0]!, 'content-type')).toBeNull()

    respond = () => json({ id: 'J1' }, 201)
    const input = { title: 'Brake pads' } as unknown as Parameters<typeof repo.jobs.create>[0]
    await repo.jobs.create(input)
    expect(header(calls[1]!, 'content-type')).toBe('application/json')
    expect(calls[1]!.init.body).toBe(JSON.stringify(input))
  })
})

describe('http repository — writing', () => {
  it('create POSTs to the collection root and returns the row', async () => {
    respond = () => json({ id: 'J1', title: 'Brake pads' }, 201)
    const input = { title: 'Brake pads' } as unknown as Parameters<typeof repo.jobs.create>[0]
    const row = await repo.jobs.create(input)
    expect(calls[0]!.url).toBe(`${BASE}/jobs`)
    expect(calls[0]!.init.method).toBe('POST')
    expect(row).toMatchObject({ id: 'J1' })
  })

  it('update PATCHes the url-encoded id path and sends the expected version', async () => {
    respond = () => json({ id: 'INV 1/2' })
    await repo.invoices.update('INV 1/2', {} as Parameters<typeof repo.invoices.update>[1], { version: 7 })
    // A slash or a space cannot escape its path segment.
    expect(calls[0]!.url).toBe(`${BASE}/invoices/INV%201%2F2`)
    expect(calls[0]!.init.method).toBe('PATCH')
    expect(header(calls[0]!, 'if-match-version')).toBe('7')
  })

  it('delete DELETEs the id path and resolves undefined on 204', async () => {
    respond = () => new Response(null, { status: 204 })
    await expect(repo.jobs.delete('J1')).resolves.toBeUndefined()
    expect(calls[0]!.url).toBe(`${BASE}/jobs/J1`)
    expect(calls[0]!.init.method).toBe('DELETE')
  })
})

describe('http repository — errors', () => {
  it('maps the documented error envelope onto RepositoryError', async () => {
    respond = () =>
      json(
        { error: { code: 'validation_failed', message: 'Plate is required.', field: 'plate', requestId: 'req-9' } },
        422,
      )
    const failure = await repo.jobs.list().catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(RepositoryError)
    expect(failure).toMatchObject({
      code: 'validation_failed',
      message: 'Plate is required.',
      field: 'plate',
      status: 422,
      requestId: 'req-9',
    })
  })

  it('refuses a malformed list payload as internal rather than wrapping it', async () => {
    // The deleted client accepted a bare array and wrapped it; the live code
    // treats anything but `{ rows, page }` as a server bug, so a screen fails
    // here and not three components away on `undefined.map`.
    respond = () => json([{ id: 'J1' }])
    const failure = await repo.jobs.list().catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(RepositoryError)
    expect((failure as RepositoryError).code).toBe('internal')
  })
})

/* The calls that are not collection CRUD — actions, downloads, uploads and
 * public forms — go through the same `request()`. What each extra option puts
 * on the wire, and how it reads the answer. */
describe('request() — actions, downloads and public calls', () => {
  it('sends a multipart body as it is, without claiming JSON', async () => {
    const form = new FormData()
    form.append('file', new Blob(['x']), 'x.png')
    await request(`${BASE}/upload`, { method: 'POST', body: form })
    expect(calls[0]!.init.body).toBe(form)
    expect(header(calls[0]!, 'content-type')).toBeNull()
  })

  it('reads a download as bytes, and a CSV as text, with the accept the caller asked for', async () => {
    respond = () => new Response('a,b\n1,2', { status: 200 })
    const blob = await request<Blob>(`${BASE}/export`, { responseType: 'blob' })
    expect(await blob.text()).toBe('a,b\n1,2')
    const text = await request<string>(`${BASE}/export`, { responseType: 'text', headers: { accept: 'text/csv' } })
    expect(text).toBe('a,b\n1,2')
    expect(header(calls[1]!, 'accept')).toBe('text/csv')
  })

  it('sends no token and no cookies on an anonymous call', async () => {
    setAccessTokenProvider(() => 'staff-token')
    respond = () => json({ status: 'accepted' }, 202)
    await request(`${BASE}/public/leads`, { method: 'POST', body: '{}', anonymous: true })
    expect(header(calls[0]!, 'authorization')).toBeNull()
    expect(calls[0]!.init.credentials).toBe('omit')
  })

  it("words a refusal with no envelope by the caller's fallback, and keeps Retry-After", async () => {
    respond = () => new Response('<html>busy</html>', { status: 429, headers: { 'retry-after': '30' } })
    const failure = await request(`${BASE}/x`, { fallbackMessage: '' }).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(RepositoryError)
    expect(failure).toMatchObject({ message: '', status: 429, retryAfterSeconds: 30 })
  })

  it('names an action by its path under the API', async () => {
    expect(apiHref('jobs/J1/transition')).toBe(apiHref('/jobs/J1/transition'))
    expect(apiHref('x', { a: 1, b: undefined, c: 'y z' })).toMatch(/\/x\?a=1&c=y\+z$/)
  })
})
