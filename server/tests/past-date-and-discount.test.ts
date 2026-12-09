/** Audit M2/M3 (B6): past dates and over-sized discounts are refusals, not
 *  silent acceptance.
 *
 *  - M2: an appointment's `scheduledDate` and a purchase order's
 *    `expectedDate` must be today or later, "today" being the organization's
 *    own calendar day (`orgTimeZone`, default Asia/Riyadh). A date already
 *    gone is a 422 carrying both languages — unless a supervisor with the
 *    approve grant records why (`pastDateOverride`, mirroring the odometer
 *    rollback override). The boundary case, today itself, is accepted.
 *  - M3: a typed `discountHalalas` on an invoice obeys
 *    `0 ≤ discount ≤ subtotal`; above the subtotal is a 422 naming the field
 *    (it used to be clamped silently). `discount == subtotal` stays legal.
 *
 *  Edits are held to the same rules only when the value actually changes, so
 *  an old booking can still be corrected without tripping over its history.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { calendarDayIn } from '../src/past-date'
import { startHarness, type Harness } from './harness'

let h: Harness

const API = '/api/v1'

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

/** The org's calendar day, shifted by whole days. The test org has no
 *  timezone configured, so it reads as the default, Asia/Riyadh — the same
 *  default the rule under test falls back to. */
const TODAY = calendarDayIn('Asia/Riyadh')
function shifted(days: number): string {
  const base = new Date(`${TODAY}T00:00:00Z`)
  base.setUTCDate(base.getUTCDate() + days)
  return base.toISOString().slice(0, 10)
}
const YESTERDAY = shifted(-1)

let baySerial = 0
function booking(scheduledDate: string, extra: Record<string, unknown> = {}) {
  baySerial += 1
  return {
    scheduledDate,
    timeLabel: '10:00 AM',
    startMinute: 600,
    durationMins: 60,
    customerName: 'Past-Date Fixture Customer',
    vehicleLabel: 'Toyota Hilux 2021',
    plate: `PDT ${1000 + baySerial}`,
    serviceLabel: 'Oil change',
    bay: `M2 Bay ${baySerial}`,
    ...extra,
  }
}

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

type ErrorBody = { error: { code: string; message: string; field?: string; messages?: { en: string; ar: string } } }

describe('M2 · POST /appointments refuses a past date', () => {
  it('refuses yesterday 422, bilingually, naming the field', async () => {
    const advisor = await h.token('advisor')
    const refused = await h.app.inject({
      method: 'POST',
      url: `${API}/appointments`,
      ...json(advisor, booking(YESTERDAY)),
    })
    expect(refused.statusCode, refused.body).toBe(422)
    const error = (refused.json() as ErrorBody).error
    expect(error.code).toBe('rule_violated')
    expect(error.field).toBe('scheduledDate')
    expect(error.messages?.en).toContain(YESTERDAY)
    expect(error.messages?.ar).toContain(YESTERDAY)
  })

  it('accepts today — the boundary case', async () => {
    const advisor = await h.token('advisor')
    const today = await h.app.inject({
      method: 'POST',
      url: `${API}/appointments`,
      ...json(advisor, booking(TODAY)),
    })
    expect(today.statusCode, today.body).toBe(201)
  })

  it('lets a supervisor with the approve grant book a past date, with a reason', async () => {
    const owner = await h.token('owner')
    const overridden = await h.app.inject({
      method: 'POST',
      url: `${API}/appointments`,
      ...json(owner, booking(YESTERDAY, {
        pastDateOverride: { reason: 'Logging a visit that already happened.' },
      })),
    })
    expect(overridden.statusCode, overridden.body).toBe(201)
  })

  it('refuses the override from a role without approval authority', async () => {
    /* `frontdesk` books appointments (`appointments: vced`) but holds no
     * letter on `approvals`, so `mayApprove` is false for it — the same
     * authority line the odometer rollback draws. */
    const frontdesk = await h.token('frontdesk')
    const refused = await h.app.inject({
      method: 'POST',
      url: `${API}/appointments`,
      ...json(frontdesk, booking(YESTERDAY, {
        pastDateOverride: { reason: 'I would like it back-dated.' },
      })),
    })
    expect(refused.statusCode, refused.body).toBe(403)
  })

  it('refuses an override given on another supervisor’s behalf', async () => {
    const owner = await h.token('owner')
    const refused = await h.app.inject({
      method: 'POST',
      url: `${API}/appointments`,
      ...json(owner, booking(YESTERDAY, {
        /* A valid ULID that is not the signed-in principal: stamping it would
         * forge the audit trail, so it is refused outright. */
        pastDateOverride: { reason: 'Back-dated.', supervisorId: '01HZZZZZZZZZZZZZZZZZZZZZZZ' },
      })),
    })
    expect(refused.statusCode, refused.body).toBe(403)
  })

  it('holds an edit to the rule only when the date changes', async () => {
    const owner = await h.token('owner')
    const created = await h.app.inject({
      method: 'POST',
      url: `${API}/appointments`,
      ...json(owner, booking(shifted(7))),
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as { _id: string })._id

    const movedBack = await h.app.inject({
      method: 'PATCH',
      url: `${API}/appointments/${id}`,
      ...json(owner, { scheduledDate: YESTERDAY }),
    })
    expect(movedBack.statusCode, movedBack.body).toBe(422)
    expect((movedBack.json() as ErrorBody).error.field).toBe('scheduledDate')

    /* A booking already carrying a past date (made under override above) can
     * still be corrected, as long as the date itself is not being moved. */
    const past = await h.app.inject({
      method: 'POST',
      url: `${API}/appointments`,
      ...json(owner, booking(YESTERDAY, {
        pastDateOverride: { reason: 'Logging a visit that already happened.' },
      })),
    })
    expect(past.statusCode, past.body).toBe(201)
    const pastId = (past.json() as { _id: string })._id
    const renamed = await h.app.inject({
      method: 'PATCH',
      url: `${API}/appointments/${pastId}`,
      ...json(owner, { customerName: 'Corrected Name' }),
    })
    expect(renamed.statusCode, renamed.body).toBe(200)
  })

  it('refuses a recurring series whose first date is already gone', async () => {
    const advisor = await h.token('advisor')
    const refused = await h.app.inject({
      method: 'POST',
      url: `${API}/appointment-series`,
      ...json(advisor, booking(YESTERDAY, { frequency: 'weekly', endDate: shifted(13) })),
    })
    expect(refused.statusCode, refused.body).toBe(422)
    expect((refused.json() as ErrorBody).error.field).toBe('scheduledDate')
  })
})

describe('M2 · purchase-order expected delivery date', () => {
  const LINES = [{ description: 'Wiper blades', qty: 2, unitPriceHalalas: 3_000 }]

  async function raise(token: string, body: Record<string, unknown>) {
    return h.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders`,
      ...json(token, { supplierName: 'Past-Date Supplier', lines: LINES, ...body }),
    })
  }

  it('refuses a past expectedDate 422, bilingually; accepts today', async () => {
    const owner = await h.token('owner')
    const refused = await raise(owner, { expectedDate: YESTERDAY })
    expect(refused.statusCode, refused.body).toBe(422)
    const error = (refused.json() as ErrorBody).error
    expect(error.code).toBe('rule_violated')
    expect(error.field).toBe('expectedDate')
    expect(error.messages?.en).toContain(YESTERDAY)
    expect(error.messages?.ar).toContain(YESTERDAY)

    const today = await raise(owner, { expectedDate: TODAY })
    expect(today.statusCode, today.body).toBe(201)
  })

  it('lets a supervisor record a past delivery date with a reason, never on another’s behalf', async () => {
    const owner = await h.token('owner')
    const overridden = await raise(owner, {
      expectedDate: YESTERDAY,
      pastDateOverride: { reason: 'Back-filling an order the supplier already delivered.' },
    })
    expect(overridden.statusCode, overridden.body).toBe(201)

    /* Every role that can raise a PO (owner, manager, procurement, test) also
     * holds `approvals: a`, so the no-authority refusal has no PO-side role to
     * exercise — it is proven on the appointment side with `frontdesk`. The
     * forged-stamp refusal is provable here: a `supervisorId` naming anyone
     * but the signed-in principal is a 403. */
    const forged = await raise(owner, {
      expectedDate: YESTERDAY,
      pastDateOverride: { reason: 'Back-filling.', supervisorId: '01HZZZZZZZZZZZZZZZZZZZZZZZ' },
    })
    expect(forged.statusCode, forged.body).toBe(403)
  })

  it('holds a draft edit to the rule only when the date changes', async () => {
    const owner = await h.token('owner')
    const created = await raise(owner, { expectedDate: shifted(7) })
    expect(created.statusCode, created.body).toBe(201)
    const code = (created.json() as { code: string }).code

    const movedBack = await h.app.inject({
      method: 'PATCH',
      url: `${API}/procurement/purchase-orders/${code}`,
      ...json(owner, { expectedDate: YESTERDAY }),
    })
    expect(movedBack.statusCode, movedBack.body).toBe(422)
    expect((movedBack.json() as ErrorBody).error.field).toBe('expectedDate')

    const notesOnly = await h.app.inject({
      method: 'PATCH',
      url: `${API}/procurement/purchase-orders/${code}`,
      ...json(owner, { notes: 'Date untouched; this must save.' }),
    })
    expect(notesOnly.statusCode, notesOnly.body).toBe(200)
  })
})

describe('M3 · invoice discount obeys 0 ≤ discount ≤ subtotal', () => {
  const LINES = [{ description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 50_000 }]

  async function createInvoice(token: string, body: Record<string, unknown>) {
    return h.app.inject({
      method: 'POST',
      url: `${API}/invoices`,
      ...json(token, { customerName: 'Discount Fixture', dueDate: shifted(30), lines: LINES, ...body }),
    })
  }

  it('accepts discount == subtotal (boundary) and computes a zero-VAT total', async () => {
    const accountant = await h.token('accountant')
    const created = await createInvoice(accountant, { discountHalalas: 50_000 })
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as { discountHalalas: number; totalHalalas: number }
    expect(invoice.discountHalalas).toBe(50_000)
    expect(invoice.totalHalalas).toBe(0)
  })

  it('refuses discount > subtotal 422, naming the field, instead of clamping', async () => {
    const accountant = await h.token('accountant')
    const refused = await createInvoice(accountant, { discountHalalas: 50_001 })
    expect(refused.statusCode, refused.body).toBe(422)
    const error = (refused.json() as ErrorBody).error
    expect(error.code).toBe('rule_violated')
    expect(error.field).toBe('discountHalalas')
    expect(error.messages?.ar).toBeTruthy()
  })

  it('holds a draft edit to the same rule against the new subtotal', async () => {
    const accountant = await h.token('accountant')
    const created = await createInvoice(accountant, {})
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as { _id: string })._id

    const shrunk = [{ description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 10_000 }]
    const refused = await h.app.inject({
      method: 'PATCH',
      url: `${API}/invoices/${id}`,
      ...json(accountant, { lines: shrunk, discountHalalas: 10_001 }),
    })
    expect(refused.statusCode, refused.body).toBe(422)
    expect((refused.json() as ErrorBody).error.field).toBe('discountHalalas')

    const boundary = await h.app.inject({
      method: 'PATCH',
      url: `${API}/invoices/${id}`,
      ...json(accountant, { lines: shrunk, discountHalalas: 10_000 }),
    })
    expect(boundary.statusCode, boundary.body).toBe(200)
  })
})
