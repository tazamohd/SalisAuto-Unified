import { describe, expect, it } from 'vitest'
import {
  INVOICE_STATUS_TRANSITIONS,
  JOB_TOTAL_DEAD_INVOICE_STATUSES,
  JOB_TOTALS_MAX_IDS,
  jobTotal,
  jobTotalsQuery,
  jobTotalsResponse,
} from '../src'

describe('FIX-009 · job totals', () => {
  it('reads a comma list of ids, trimmed and de-duplicated', () => {
    expect(jobTotalsQuery.parse({ ids: ' a1, b2 ,a1,,' }).ids).toEqual(['a1', 'b2'])
  })

  it('refuses an empty list, a malformed id and too many ids', () => {
    expect(jobTotalsQuery.safeParse({ ids: ' , ' }).success).toBe(false)
    expect(jobTotalsQuery.safeParse({ ids: 'a1,../x' }).success).toBe(false)
    const many = Array.from({ length: JOB_TOTALS_MAX_IDS + 1 }, (_, i) => `j${i}`).join(',')
    expect(jobTotalsQuery.safeParse({ ids: many }).success).toBe(false)
    expect(jobTotalsQuery.safeParse({ ids: 'a1', extra: '1' }).success).toBe(false)
  })

  it('names only invoice states the status table knows, and only final ones', () => {
    for (const status of JOB_TOTAL_DEAD_INVOICE_STATUSES) {
      expect(Object.keys(INVOICE_STATUS_TRANSITIONS)).toContain(status)
    }
    /* Neither can come back to billing: `cancelled` is final and `rejected`
     * may only be cancelled. */
    expect(INVOICE_STATUS_TRANSITIONS.cancelled).toEqual([])
    expect(INVOICE_STATUS_TRANSITIONS.rejected).toEqual(['cancelled'])
  })

  it('holds a total to whole, non-negative halalas from a named source', () => {
    const ok = { jobCardId: 'j1', source: 'invoice', totalHalalas: 1840, documentCount: 1 }
    expect(jobTotal.parse(ok)).toEqual(ok)
    expect(jobTotal.safeParse({ ...ok, totalHalalas: 18.4 }).success).toBe(false)
    expect(jobTotal.safeParse({ ...ok, totalHalalas: -1 }).success).toBe(false)
    expect(jobTotal.safeParse({ ...ok, source: 'payment' }).success).toBe(false)
    expect(jobTotal.safeParse({ ...ok, documentCount: 0 }).success).toBe(false)
    expect(jobTotal.safeParse({ ...ok, currency: 'SAR' }).success).toBe(false)
  })

  it('says which totals the caller may see', () => {
    expect(
      jobTotalsResponse.parse({ invoicesVisible: false, estimatesVisible: false, totals: [] }),
    ).toEqual({ invoicesVisible: false, estimatesVisible: false, totals: [] })
  })
})
