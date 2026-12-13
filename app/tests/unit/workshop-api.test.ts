import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** The stage-change transport.
 *
 *  `isLive` and `API_URL` are read from `import.meta.env` when the repository
 *  module first loads, so a test that wants the live path has to supply the
 *  module rather than the variable. Everything else here is the real code,
 *  including the real `RepositoryError`. */
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, API_URL: 'https://api.test/api/v1', isLive: true }
})

const {
  transitionJob,
  assignJob,
  recordDiagnostic,
  setWorkshopAccessTokenProvider,
  transitionFailureMessage,
  isRefusal,
  RepositoryError,
} = await import('@/screens/workshop/api')

function respond(status: number, body: unknown) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    text: () => Promise.resolve(JSON.stringify(body)),
  } as Response)
}

beforeEach(() => {
  setWorkshopAccessTokenProvider(() => 'token-abc')
})

afterEach(() => {
  setWorkshopAccessTokenProvider(() => null)
})

describe('transitionJob', () => {
  it('posts the stage to the job’s own transition endpoint, authenticated', async () => {
    const fetchMock = vi.fn(() => respond(200, { id: 'A3F8B2C1', stage: 'inspection' }))
    vi.stubGlobal('fetch', fetchMock)

    await transitionJob('A3F8B2C1', 'inspection', 'odometer 42,180')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.test/api/v1/jobs/A3F8B2C1/transition')
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ to: 'inspection', reason: 'odometer 42,180' })
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer token-abc')
  })

  it('omits an absent reason rather than sending an empty one', async () => {
    const fetchMock = vi.fn(() => respond(200, {}))
    vi.stubGlobal('fetch', fetchMock)
    await transitionJob('A3F8B2C1', 'qc')
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toEqual({ to: 'qc' })
  })

  it('carries the check-in intake as its own object, beside an optional reason', async () => {
    const fetchMock = vi.fn(() => respond(200, { id: 'A3F8B2C1', stage: 'inspection' }))
    vi.stubGlobal('fetch', fetchMock)

    await transitionJob('A3F8B2C1', 'inspection', undefined, {
      odometerKm: 0,
      fuelLevel: 'empty',
      belongings: ['documents', 'spare_key'],
      reportedIssues: 'Grinding when braking',
    })

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.test/api/v1/jobs/A3F8B2C1/transition')
    expect(JSON.parse(String(init.body))).toEqual({
      to: 'inspection',
      intake: {
        odometerKm: 0,
        fuelLevel: 'empty',
        belongings: ['documents', 'spare_key'],
        reportedIssues: 'Grinding when braking',
      },
    })
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer token-abc')
  })

  it('surfaces a segregation-of-duties refusal in the server’s own words', async () => {
    const message =
      'Segregation of duties: you performed "Perform repair" on this job card, ' +
      'so you may not also "Pass quality check". Someone else must.'
    vi.stubGlobal('fetch', vi.fn(() => respond(403, { error: { code: 'forbidden', message } })))

    const failure = await transitionJob('A3F8B2C1', 'delivery').catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(RepositoryError)
    expect((failure as InstanceType<typeof RepositoryError>).code).toBe('forbidden')
    expect(isRefusal(failure)).toBe(true)
    // The API is the only party that knows which rule refused. Replacing its
    // sentence with a generic one is a downgrade, not a polish.
    expect(transitionFailureMessage(failure, 'fallback')).toBe(message)
  })

  it('reports a skipped gate as a rule violation, not a network problem', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        respond(422, {
          error: { code: 'rule_violated', message: 'A job at checkin cannot move to delivery.' },
        })
      )
    )
    const failure = await transitionJob('A3F8B2C1', 'delivery').catch((error: unknown) => error)
    expect(isRefusal(failure)).toBe(true)
    expect(transitionFailureMessage(failure, 'fallback')).toMatch(/cannot move to delivery/)
  })

  it('turns an unreachable server into a failure that names itself', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('failed to fetch'))))
    const failure = await transitionJob('A3F8B2C1', 'qc').catch((error: unknown) => error)
    expect((failure as InstanceType<typeof RepositoryError>).code).toBe('network')
    expect(isRefusal(failure)).toBe(false)
    expect(transitionFailureMessage(failure, 'fallback')).toMatch(/could not be reached/)
  })

  it('escapes the reference so a crafted id cannot reshape the path', async () => {
    const fetchMock = vi.fn(() => respond(200, {}))
    vi.stubGlobal('fetch', fetchMock)
    await transitionJob('../estimates/EST-1/approve', 'qc')
    const [url] = fetchMock.mock.calls[0] as [string]
    expect(url).toBe(
      'https://api.test/api/v1/jobs/..%2Festimates%2FEST-1%2Fapprove/transition'
    )
  })
})

describe('assignJob', () => {
  it('uses the dedicated route, which checks the technician is in this tenant', async () => {
    const fetchMock = vi.fn(() => respond(200, {}))
    vi.stubGlobal('fetch', fetchMock)
    await assignJob('A3F8B2C1', '01JTECH')
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.test/api/v1/jobs/A3F8B2C1/assign')
    expect(JSON.parse(String(init.body))).toEqual({ techId: '01JTECH' })
  })

  /* CC-02: whoever assigns the job sets its expected duration in the same
   * request. */
  it('sends the expected duration and its source together when one is given', async () => {
    const fetchMock = vi.fn(() => respond(200, {}))
    vi.stubGlobal('fetch', fetchMock)
    await assignJob('A3F8B2C1', '01JTECH', { minutes: 90, source: 'standard' })
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toEqual({
      techId: '01JTECH',
      expected: { minutes: 90, source: 'standard' },
    })
  })

  it('omits the key entirely rather than sending a null duration', async () => {
    /* `expected: null` and "no expected duration sent" mean different things
     * to the route: the second lets the garage's auto-fill decide, the first
     * would be a value the body schema does not accept. */
    const fetchMock = vi.fn(() => respond(200, {}))
    vi.stubGlobal('fetch', fetchMock)
    await assignJob('A3F8B2C1', '01JTECH')
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(Object.keys(JSON.parse(String(init.body)))).toEqual(['techId'])
  })
})

/** The Diagnostic Report's write transport. Each kind has its own route under
 *  the job card; the card is the URL's, and the body is exactly what was
 *  validated — nothing is added, renamed or dropped on the way. */
describe('recordDiagnostic', () => {
  it.each([
    ['stages', { role: 'technician', label: 'Diagnostic check' }],
    ['findings', { finding: 'Weak battery', severity: 'advisory' }],
    ['parts', { partSku: 'BP-1', description: 'Pads', qty: 1, priceHalalas: 42000, stock: 'in' }],
    ['labour', { task: 'Fit pads', hours: 1.5, rateHalalas: 15000 }],
    ['copies', { recipient: 'Reception', state: 'saved' }],
  ] as const)('posts a %s record to the job card’s own diagnostic route, authenticated', async (kind, body) => {
    const fetchMock = vi.fn(() => respond(201, { id: '01X', ...body }))
    vi.stubGlobal('fetch', fetchMock)

    await recordDiagnostic('JOB/A 1', kind, body)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(`https://api.test/api/v1/job-cards/${encodeURIComponent('JOB/A 1')}/diagnostic-${kind}`)
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual(body)
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer token-abc')
  })

  it('carries the server’s refusal — a card the caller cannot see — as its own words', async () => {
    const message = 'Job card not found'
    vi.stubGlobal('fetch', vi.fn(() => respond(404, { error: { code: 'not_found', message } })))

    const failure = await recordDiagnostic('A3F8B2C1', 'findings', { finding: 'x' }).catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(RepositoryError)
    expect((failure as InstanceType<typeof RepositoryError>).message).toBe(message)
  })
})
