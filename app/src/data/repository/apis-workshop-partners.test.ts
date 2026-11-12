import { afterEach, describe, expect, it, vi } from 'vitest'
import { createWorkshopPartnersApi } from './apis-workshop-partners'

/** The accessor is the workshop's whole contact with the partner routes, so
 *  what it pins is the wire: the verb, the path and the body each call sends.
 *  The server tests (`partner-foundation`, `partner-supplier`) prove what those
 *  routes do with them. */
const LINK = '01M77D3X71YQK3SDFD5Z5TQ8ZH'

function stubFetch(reply: unknown = {}) {
  const fetchMock = vi.fn(async (_url: unknown, _init?: RequestInit) =>
    new Response(JSON.stringify(reply), { status: 200, headers: { 'content-type': 'application/json' } }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function lastCall(fetchMock: ReturnType<typeof stubFetch>) {
  const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]
  return { url: String(url instanceof Request ? url.url : url), init: init ?? {} }
}

afterEach(() => vi.unstubAllGlobals())

describe('workshopPartnersApi', () => {
  const api = createWorkshopPartnersApi('https://api.test/v1/')

  it('reads the links and the directory with the search and kind in the query', async () => {
    const fetchMock = stubFetch({ links: [] })
    await api.links()
    expect(lastCall(fetchMock).url).toBe('https://api.test/v1/partner-links')

    await api.directory({ q: 'al nasr', kind: 'insurer' })
    expect(lastCall(fetchMock).url).toBe('https://api.test/v1/partner-directory?q=al+nasr&kind=insurer')

    await api.directory({})
    expect(lastCall(fetchMock).url).toBe('https://api.test/v1/partner-directory')
  })

  it('sends an invitation, an answer and a revoke as POSTs with their bodies', async () => {
    const fetchMock = stubFetch({ id: LINK, status: 'active' })
    await api.invite(LINK)
    expect(lastCall(fetchMock).url).toBe('https://api.test/v1/partner-links')
    expect(lastCall(fetchMock).init.method).toBe('POST')
    expect(JSON.parse(String(lastCall(fetchMock).init.body))).toEqual({ partnerOrgId: LINK })

    await api.respond(LINK, 'decline')
    expect(lastCall(fetchMock).url).toBe(`https://api.test/v1/partner-links/${LINK}/respond`)
    expect(JSON.parse(String(lastCall(fetchMock).init.body))).toEqual({ decision: 'decline' })

    await api.revoke(LINK)
    expect(lastCall(fetchMock).url).toBe(`https://api.test/v1/partner-links/${LINK}/revoke`)
    expect(lastCall(fetchMock).init.method).toBe('POST')
  })

  it('ties a vendor with or without an existing supplier, and unties with DELETE', async () => {
    const fetchMock = stubFetch({ supplierId: LINK, created: true })
    await api.attachVendor(LINK)
    expect(JSON.parse(String(lastCall(fetchMock).init.body))).toEqual({})

    await api.attachVendor(LINK, 'SUPPLIER1')
    expect(lastCall(fetchMock).url).toBe(`https://api.test/v1/partner-links/${LINK}/vendor`)
    expect(JSON.parse(String(lastCall(fetchMock).init.body))).toEqual({ supplierId: 'SUPPLIER1' })

    await api.detachVendor(LINK)
    expect(lastCall(fetchMock).url).toBe(`https://api.test/v1/partner-links/${LINK}/vendor`)
    expect(lastCall(fetchMock).init.method).toBe('DELETE')
  })
})
