import { describe, expect, it } from 'vitest'
import { estimateRow } from '../src/entities/estimate'

/** FIX-010 — the estimate row declares the validity it is served with.
 *
 *  `GET /estimates` has carried `validUntil` since the approval screens needed
 *  it, but the contract row did not name it, so a client reading the contract
 *  could not know a quote's deadline existed. Declared nullable: an estimate
 *  created without a date has none, and no period is assumed in its place. */

const base = {
  _id: '01JABCDEFGHJKMNPQRSTVWXYZ0',
  _version: 1,
  _createdAt: '2026-10-01T08:00:00.000Z',
  _updatedAt: '2026-10-01T08:00:00.000Z',
  id: 'EST-26-00001',
  cust: 'Customer',
  veh: 'Vehicle',
  amount: '1,150 SAR',
  status: 'sent',
  subtotalHalalas: 100_000,
  taxHalalas: 15_000,
  discountHalalas: 0,
  totalHalalas: 115_000,
  jobCardId: null,
  customerId: null,
  submittedBy: null,
  approvedBy: null,
  customerSignedAt: null,
  customerSignatureChannel: null,
}

describe('estimateRow.validUntil (FIX-010)', () => {
  it('carries the instant the price holds until', () => {
    const row = estimateRow.parse({ ...base, validUntil: '2026-10-31T20:59:59.000Z' })
    expect(row.validUntil).toBe('2026-10-31T20:59:59.000Z')
  })

  it('accepts null: no date was set and none is assumed', () => {
    expect(estimateRow.parse({ ...base, validUntil: null }).validUntil).toBeNull()
  })

  it('requires the field, so a row that drops it is caught', () => {
    expect(estimateRow.safeParse(base).success).toBe(false)
  })

  it('refuses a value that is not an instant', () => {
    expect(estimateRow.safeParse({ ...base, validUntil: '31 Oct 2026' }).success).toBe(false)
  })
})
