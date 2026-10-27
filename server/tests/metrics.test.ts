/** `GET /metrics` (src/observability).
 *
 *  Two properties carry the weight. The endpoint does not exist for anyone
 *  without the metrics token — disabled, missing header, wrong token and a
 *  valid user JWT all get the same not-found envelope — and nothing a request
 *  carried (an id in the path, a phone number in the query, the tenant) ever
 *  reaches a label. The second is checked by driving requests that carry
 *  exactly those things and then searching the scrape for them.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { MetricsRegistry, escapeLabelValue, normalizeMethod, statusClass } from '../src/observability/metrics'
import { SEED, startHarness, type Harness } from './harness'

const TOKEN = 'm'.repeat(40)
let harness: Harness
const extra: FastifyInstance[] = []

beforeAll(async () => {
  harness = await startHarness()
})

afterEach(async () => {
  vi.unstubAllEnvs()
  while (extra.length > 0) await extra.pop()?.close()
})

afterAll(async () => {
  await harness.close()
})

async function appWith(token: string | undefined, env = harness.env): Promise<FastifyInstance> {
  if (token === undefined) vi.stubEnv('METRICS_TOKEN', '')
  else vi.stubEnv('METRICS_TOKEN', token)
  const app = await buildApp({ db: harness.handle.db, env })
  extra.push(app)
  await app.ready()
  return app
}

/** The not-found envelope without its per-request id. */
function envelope(body: string): unknown {
  const parsed = JSON.parse(body) as { error: { requestId?: string } }
  delete parsed.error.requestId
  return parsed
}

describe('disabled (METRICS_TOKEN unset)', () => {
  it('answers the ordinary 404, whatever the caller presents', async () => {
    const app = await appWith(undefined)
    const anon = await app.inject({ method: 'GET', url: '/metrics' })
    expect(anon.statusCode).toBe(404)
    expect((anon.json() as { error: { code: string } }).error.code).toBe('not_found')

    const bearer = await app.inject({ method: 'GET', url: '/metrics', headers: { authorization: 'Bearer anything' } })
    expect(bearer.statusCode).toBe(404)

    const owner = await harness.token('owner')
    const jwt = await app.inject({ method: 'GET', url: '/metrics', headers: { authorization: `Bearer ${owner}` } })
    expect(jwt.statusCode).toBe(404)
    expect(envelope(jwt.body)).toEqual(envelope(anon.body))
    expect(envelope(bearer.body)).toEqual(envelope(anon.body))
  })

  it('leaves every other unknown anonymous path at 401', async () => {
    const app = await appWith(undefined)
    const response = await app.inject({ method: 'GET', url: '/metricsx' })
    expect(response.statusCode).toBe(401)
  })
})

describe('enabled', () => {
  it('is indistinguishable from disabled without the exact token', async () => {
    const disabled = await appWith(undefined)
    const reference = envelope((await disabled.inject({ method: 'GET', url: '/metrics' })).body)
    const app = await appWith(TOKEN)
    const owner = await harness.token('owner')
    for (const authorization of [undefined, `Bearer ${'x'.repeat(40)}`, `Bearer ${owner}`, TOKEN, `Basic ${TOKEN}`, `Bearer ${TOKEN}x`]) {
      const response = await app.inject({
        method: 'GET',
        url: '/metrics',
        headers: authorization ? { authorization } : {},
      })
      expect(response.statusCode, String(authorization)).toBe(404)
      expect(envelope(response.body)).toEqual(reference)
    }
  })

  it('serves Prometheus text to the right bearer, with only route templates in labels', async () => {
    const app = await appWith(TOKEN)
    const owner = await harness.token('owner')

    const list = await app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=1',
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(list.statusCode).toBe(200)
    const customerId = (list.json() as { rows: { _id: string }[] }).rows[0]?._id as string
    expect(customerId).toBeTruthy()

    await app.inject({ method: 'GET', url: '/health' })
    expect((await app.inject({ method: 'GET', url: '/api/v1/customers' })).statusCode).toBe(401)
    await app.inject({
      method: 'GET',
      url: `/api/v1/customers/${customerId}?q=0501234567`,
      headers: { authorization: `Bearer ${owner}` },
    })
    const unknown = await app.inject({
      method: 'GET',
      url: `/definitely/not/a/route/${SEED.orgId}`,
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(unknown.statusCode).toBe(404)

    const scrape = await app.inject({ method: 'GET', url: '/metrics', headers: { authorization: `Bearer ${TOKEN}` } })
    expect(scrape.statusCode).toBe(200)
    expect(scrape.headers['content-type']).toMatch(/^text\/plain; version=0\.0\.4/)
    expect(scrape.headers['cache-control']).toBe('no-store')
    const text = scrape.body

    expect(text).toContain('# TYPE http_requests_total counter')
    expect(text).toContain('# TYPE http_request_duration_seconds histogram')
    expect(text).toMatch(/http_requests_total\{method="GET",route="\/health",status_class="2xx"\} 1\n/)
    // The anonymous list: rejected by the JWT hook, still counted under its template.
    expect(text).toContain('http_requests_total{method="GET",route="/api/v1/customers",status_class="4xx"} 1\n')
    expect(text).toContain('http_requests_total{method="GET",route="/api/v1/customers/:id",status_class="2xx"} 1\n')
    expect(text).toContain('http_requests_total{method="GET",route="unmatched",status_class="4xx"} 1\n')

    // Nothing the requests carried leaks into a label.
    expect(text).not.toContain(customerId)
    expect(text).not.toContain(SEED.orgId)
    expect(text).not.toContain('0501234567')
    expect(text).not.toContain('?')
    expect(text).not.toContain('definitely')

    expect(text).toMatch(/^process_resident_memory_bytes \d+$/m)
    expect(text).toMatch(/^process_cpu_user_seconds_total [\d.e-]+$/m)
    expect(text).toMatch(/^nodejs_eventloop_lag_seconds\{quantile="0\.99"\} [\d.e-]+$/m)
    expect(text).toMatch(/^nodejs_version_info\{version="v\d+/m)

    // Histogram shape for the /health series: cumulative, +Inf == _count.
    const series = 'method="GET",route="/health",status_class="2xx"'
    const buckets = [...text.matchAll(new RegExp(`^http_request_duration_seconds_bucket\\{${series.replace(/[/.]/g, '\\$&')},le="([^"]+)"\\} (\\d+)$`, 'gm'))]
    // Thirteen finite buckets plus +Inf: the boundaries the pilot SLO set is
    // written against (0.3 s and 0.8 s) are in there, so a p95 read off this
    // histogram is a number the objective can be compared with.
    expect(buckets.length).toBe(14)
    const values = buckets.map((m) => Number(m[2]))
    for (let i = 1; i < values.length; i += 1) expect(values[i]).toBeGreaterThanOrEqual(values[i - 1] as number)
    expect(buckets.at(-1)?.[1]).toBe('+Inf')
    const count = new RegExp(`^http_request_duration_seconds_count\\{${series.replace(/[/.]/g, '\\$&')}\\} (\\d+)$`, 'm').exec(text)
    expect(Number(count?.[1])).toBe(values.at(-1))

    // Scrapes do not count themselves.
    const again = await app.inject({ method: 'GET', url: '/metrics', headers: { authorization: `Bearer ${TOKEN}` } })
    expect(again.body).not.toContain('route="/metrics"')
    expect(again.body).toMatch(/http_requests_total\{method="GET",route="\/health",status_class="2xx"\} 1\n/)
  })

  it('refuses a short token at boot in production', async () => {
    await expect(
      appWith('short-token', { ...harness.env, NODE_ENV: 'production' }),
    ).rejects.toThrow(/at least 32 bytes/)
  })
})

describe('renderer', () => {
  it('escapes label values and folds unknown methods', () => {
    expect(escapeLabelValue('a"b\\c\nd')).toBe('a\\"b\\\\c\\nd')
    expect(normalizeMethod('PROPFIND')).toBe('OTHER')
    expect(normalizeMethod('get')).toBe('GET')
    expect(statusClass(204)).toBe('2xx')
    expect(statusClass(503)).toBe('5xx')

    const registry = new MetricsRegistry()
    try {
      registry.observeRequest({ method: 'PROPFIND', route: '/x/"quoted"\\\n', statusCode: 207, seconds: 20 })
      const text = registry.render()
      expect(text).toContain('http_requests_total{method="OTHER",route="/x/\\"quoted\\"\\\\\\n",status_class="2xx"} 1')
      // 20 s overflows every finite bucket and lands only in +Inf.
      expect(text).toContain('le="10"} 0')
      expect(text).toContain('le="+Inf"} 1')
    } finally {
      registry.close()
    }
  })
})
