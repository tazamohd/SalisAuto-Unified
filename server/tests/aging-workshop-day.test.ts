/** With no `asOf`, money is aged as of the organization's own calendar day.
 *
 *  The clock is frozen at 22:00 UTC of the real day, which is already the next
 *  day in Riyadh and still the same day in London, so the two zones disagree
 *  about whether an invoice due on the UTC day is late.
 *
 *   - the aging report, both sides, and the payables summary default to the
 *     organization's day: Asia/Riyadh when it has set no zone, its own zone
 *     when it has;
 *   - the summary and the payable side stay on one day, since Accounts Payable
 *     prints a strip from one above a split from the other;
 *   - an `asOf` the caller names is used as it is.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { AgingReport } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const utcDay = new Date().toISOString().slice(0, 10)
const riyadhDay = new Date(Date.parse(`${utcDay}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
const CUSTOMER = 'Aging Night Walk-in'

beforeAll(async () => {
  harness = await startHarness()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`
      insert into invoices (id, org_id, branch_id, code, customer_name, due_date, status,
                            subtotal_halalas, tax_halalas, total_halalas, paid_halalas)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'AGING-NIGHT-1', ${CUSTOMER},
              ${utcDay}::date, 'unpaid', 10000, 0, 10000, 0)`)
  })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${utcDay}T22:00:00Z`) })
})

afterEach(() => {
  vi.useRealTimers()
})

async function read<T>(url: string): Promise<T> {
  const res = await harness.app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${await harness.token('accountant')}` },
  })
  expect(res.statusCode, `${url}: ${res.body}`).toBe(200)
  return res.json() as T
}

const receivable = '/accounting/reports/aging?side=receivable'
const payable = '/accounting/reports/aging?side=payable'
const summary = '/accounting/payables/summary'

/** The bucket the fixture invoice's money sits in. */
const bucketOf = (report: AgingReport) =>
  report.partners.find((p) => p.partnerName === CUSTOMER)?.buckets.find((b) => b.balanceHalalas > 0)?.bucket

/** Every defaulted read is the read for `day`, named. */
async function expectDefaultDay(day: string): Promise<void> {
  expect(await read(receivable)).toEqual(await read(`${receivable}&asOf=${day}`))
  expect(await read(payable)).toEqual(await read(`${payable}&asOf=${day}`))
  expect(await read(summary)).toEqual(await read(`${summary}?asOf=${day}`))
  expect((await read<AgingReport>(receivable)).asOf).toBe(day)
  expect((await read<AgingReport>(payable)).asOf).toBe(day)
  expect((await read<{ asOf: string }>(summary)).asOf).toBe(day)
}

async function setZone(timezone: string | null, version?: number): Promise<number> {
  const res = await harness.app.inject({
    method: 'PATCH',
    url: '/api/v1/org-settings/org',
    headers: {
      authorization: `Bearer ${await harness.token('owner')}`,
      'content-type': 'application/json',
      ...(version === undefined ? {} : { 'if-match-version': String(version) }),
    },
    payload: { timezone },
  })
  expect([200, 201], res.body).toContain(res.statusCode)
  return (res.json() as { _version: number })._version
}

describe('aging with no asOf, at 01:00 in Riyadh', () => {
  it('is taken on Riyadh’s day when the organization has set no zone', async () => {
    await expectDefaultDay(riyadhDay)
    expect(bucketOf(await read<AgingReport>(receivable))).toBe('d1_30')
  })

  it('is taken on the organization’s own day when it has set a zone', async () => {
    const version = await setZone('Europe/London')
    try {
      await expectDefaultDay(utcDay)
      expect(bucketOf(await read<AgingReport>(receivable))).toBe('current')
      /* A day the caller names is not moved by the zone. */
      expect(bucketOf(await read<AgingReport>(`${receivable}&asOf=${riyadhDay}`))).toBe('d1_30')
    } finally {
      await setZone(null, version)
    }
  })
})
