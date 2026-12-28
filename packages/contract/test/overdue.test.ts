import { describe, expect, it } from 'vitest'
import { checkInvoiceDueDate, isInvoiceOverdue, isPastDue, riyadhToday, workshopDay } from '../src/rules'

/** The one overdue rule, and the day it is counted in.
 *
 *  The defect this pins: an invoice carries an `overdue` status, but only an
 *  ageing job writes it — and no route performs one (`entities/invoice.ts`:
 *  "to overdue is reserved for an ageing job"). So the stored status is a
 *  snapshot of a moment, not the answer to "is this invoice late today".
 *  An invoice that passed its due date last night was still `unpaid`, and a
 *  board that filtered on the status said it was not late on the day it was.
 *
 *  And the day it is counted in is the workshop's: Riyadh, which keeps no
 *  daylight saving. A UTC day would be yesterday in Riyadh for three hours
 * every evening, and a browser's own day would be yesterday for whoever is
 * west of Greenwich — so the same invoice would be late on one screen and
 * not on another. */

describe('riyadhToday', () => {
  it('reads an evening instant as the next day, where UTC would still be on this one', () => {
    /* 22:00 UTC is 01:00 the next day in Riyadh. */
    expect(riyadhToday(new Date('2026-12-17T22:00:00.000Z'))).toBe('2026-12-18')
  })

  it('reads the hours around the Riyadh midnight on the day they belong to', () => {
    /* 21:00 UTC is 00:00 in Riyadh — the first minute of the day. */
    expect(riyadhToday(new Date('2026-12-17T21:00:00.000Z'))).toBe('2026-12-18')
    /* An hour earlier is still the evening of the day before. */
    expect(riyadhToday(new Date('2026-12-17T20:00:00.000Z'))).toBe('2026-12-17')
  })

  it('is the same day for an instant at noon, whatever the season', () => {
    /* Riyadh keeps no daylight saving, so the offset never moves the day. */
    expect(riyadhToday(new Date('2026-01-15T12:00:00.000Z'))).toBe('2026-01-15')
    expect(riyadhToday(new Date('2026-07-15T12:00:00.000Z'))).toBe('2026-07-15')
  })
})

describe('workshopDay', () => {
  it('reads a date column at UTC midnight as the day it was written for', () => {
    expect(workshopDay('2026-12-17T00:00:00.000Z')).toBe('2026-12-17')
    expect(workshopDay('2026-12-17')).toBe('2026-12-17')
  })

  it('has no day for a value that is not a date', () => {
    expect(workshopDay(null)).toBeNull()
    expect(workshopDay(undefined)).toBeNull()
    expect(workshopDay('')).toBeNull()
    expect(workshopDay('not a date')).toBeNull()
  })
})

describe('isPastDue', () => {
  it('is not late on the day it is due, and late the day after', () => {
    expect(isPastDue('2026-12-17', '2026-12-17')).toBe(false)
    expect(isPastDue('2026-12-17', '2026-12-18')).toBe(true)
    expect(isPastDue('2026-12-18', '2026-12-17')).toBe(false)
  })
})

describe('isInvoiceOverdue', () => {
  const today = '2026-12-17'

  it('is late once the due date has passed, whatever the stored status says', () => {
    /* The ageing job has not run, so the row still says `unpaid`. It is
     * still late: the due date passed and the money is still owed. */
    expect(isInvoiceOverdue({ dueDate: '2026-12-16', status: 'unpaid', today })).toBe(true)
    expect(isInvoiceOverdue({ dueDate: '2026-12-16', status: 'partial', today })).toBe(true)
  })

  it('is not late on the day it is due, nor before it', () => {
    expect(isInvoiceOverdue({ dueDate: today, status: 'unpaid', today })).toBe(false)
    expect(isInvoiceOverdue({ dueDate: '2026-12-18', status: 'unpaid', today })).toBe(false)
  })

  it('is not late once the money is settled or the document is finished', () => {
    /* A paid invoice is not owed; a cancelled one was called off; a
     * credited one was reversed. None of them is late. */
    expect(isInvoiceOverdue({ dueDate: '2026-01-01', status: 'paid', today })).toBe(false)
    expect(isInvoiceOverdue({ dueDate: '2026-01-01', status: 'cancelled', today })).toBe(false)
    expect(isInvoiceOverdue({ dueDate: '2026-01-01', status: 'credited', today })).toBe(false)
    /* A draft is not money yet. */
    expect(isInvoiceOverdue({ dueDate: '2026-01-01', status: 'draft', today })).toBe(false)
  })

  it('believes the ageing job when it has already marked the invoice', () => {
    expect(isInvoiceOverdue({ dueDate: '2027-01-01', status: 'overdue', today })).toBe(true)
  })

  it('is not late without a due date — there is nothing to be late against', () => {
    expect(isInvoiceOverdue({ dueDate: null, status: 'unpaid', today })).toBe(false)
    expect(isInvoiceOverdue({ dueDate: undefined, status: 'unpaid', today })).toBe(false)
    expect(isInvoiceOverdue({ dueDate: '', status: 'unpaid', today })).toBe(false)
  })
})

describe('checkInvoiceDueDate — a due date is not before the invoice', () => {
  const invoiceDate = '2026-12-17'

  it('allows the invoice date itself and any later day', () => {
    expect(checkInvoiceDueDate({ dueDate: '2026-12-17', invoiceDate })).toBeNull()
    expect(checkInvoiceDueDate({ dueDate: '2027-01-16', invoiceDate })).toBeNull()
  })

  it('refuses an earlier day, naming both dates in both languages', () => {
    const refusal = checkInvoiceDueDate({ dueDate: '2026-12-16', invoiceDate })
    expect(refusal?.message).toBe(refusal?.messages.en)
    for (const text of [refusal!.messages.en, refusal!.messages.ar]) {
      expect(text).toContain('2026-12-16')
      expect(text).toContain(invoiceDate)
    }
    expect(refusal!.messages.ar).toMatch(/تاريخ الاستحقاق/)
  })
})
