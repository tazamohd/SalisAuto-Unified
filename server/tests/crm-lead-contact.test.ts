/** Audit H8 (Sprint 2, CRM) — a lead carries the phone and email it is
 *  contacted on (`drizzle/0175`).
 *
 *  Both columns are nullable on the server (rows predate them; the *form*
 *  requires the phone), validated by the shared contract primitives, and
 *  served back as plain strings — contact data, not sealed identifiers.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'

let harness: Harness

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('lead contact details', () => {
  it('round-trips phone and email through create → get → list', async () => {
    const owner = await harness.token('owner')
    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/crm/leads',
      ...json(owner, {
        name: 'Tariq Al-Dosari',
        phone: '+966 50 123 4567',
        email: 'tariq@aldosari-motors.example',
        company: 'Al-Dosari Motors',
      }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as Record<string, unknown>
    expect(row.phone).toBe('+966 50 123 4567')
    expect(row.email).toBe('tariq@aldosari-motors.example')

    const fetched = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/crm/leads/${row._id as string}`,
      ...json(owner),
    })
    expect(fetched.statusCode, fetched.body).toBe(200)
    expect((fetched.json() as Record<string, unknown>).phone).toBe('+966 50 123 4567')

    /* The list search finds the lead by its phone. */
    const searched = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/crm/leads?q=${encodeURIComponent('+966 50 123 4567')}`,
      ...json(owner),
    })
    expect(searched.statusCode, searched.body).toBe(200)
    const names = ((searched.json() as { rows: { name: string }[] }).rows).map((r) => r.name)
    expect(names).toContain('Tariq Al-Dosari')
  })

  it('still accepts a legacy-shaped lead with no contact details, serving empty strings', async () => {
    const owner = await harness.token('owner')
    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/crm/leads',
      ...json(owner, { name: 'Imported Lead' }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as Record<string, unknown>
    expect(row.phone).toBe('')
    expect(row.email).toBe('')
  })

  it('refuses a malformed phone and a malformed email', async () => {
    const owner = await harness.token('owner')
    for (const bad of [{ phone: 'call me maybe' }, { email: 'not-an-email' }]) {
      const res = await harness.app.inject({
        method: 'POST',
        url: '/api/v1/crm/leads',
        ...json(owner, { name: 'Refused', ...bad }),
      })
      expect(res.statusCode, res.body).toBe(400)
    }
  })
})
