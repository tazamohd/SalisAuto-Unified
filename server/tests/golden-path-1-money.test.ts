/** Golden Path 1 — the money path — as a live persistence test.
 *
 *  The revenue spine (customer → vehicle → job card → estimate → invoice →
 *  payment → receipt) is created through the real API against real PostgreSQL,
 *  then reloaded over the wire and finally checked in the database under the
 *  tenant's row-level-security context. A row that exists is not enough: it
 *  must exist for its own tenant and be invisible to every other.
 *
 *  "Live" means the same real-DB harness the rest of the server suite uses —
 *  an ephemeral database rebuilt from the committed migrations and seeded from
 *  the app's fixtures — rather than the fixture repository the Playwright spec
 *  asserts against. Staging is not yet provisioned in this repository
 *  (`docs/DEPLOYMENT.md` §5 lists "no environment promotion path" as a release
 *  blocker); pointing this at a real staging host is the same test run with that
 *  environment's `DATABASE_URL` / `DATABASE_ADMIN_URL` / `JWT_SECRET`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { createDb, type DbHandle } from '../src/db/client'
import { customers, estimates, invoices, jobCards, payments, receipts, vehicles } from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let probe: DbHandle

const API = '/api/v1'

function send(
  method: 'GET' | 'POST',
  url: string,
  token: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {},
) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...extraHeaders,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

beforeAll(async () => {
  harness = await startHarness()
  probe = createDb(harness.env.DATABASE_URL, 1)
}, 120_000)

afterAll(async () => {
  await probe?.close()
  await harness?.close()
})

describe('Golden Path 1 · new customer to paid invoice', () => {
  it('creates the revenue spine, reloads it, and finds every row in the DB under RLS', async () => {
    const owner = await harness.token('owner')
    const stamp = Date.now()
    const customerName = `GP1 Customer ${stamp}`
    const phone = `+966 50 ${String(stamp).slice(-8)}`
    const plate = `GP${stamp}`
    const vehicleLabel = `Toyota Camry ${stamp}`
    const line = { description: 'Oil change', kind: 'labour', qty: 1, unitPriceHalalas: 100000 }

    // 1. A customer exists before any money can be owed to them.
    const customer = await send('POST', '/customers', owner, { name: customerName, phone })
    expect(customer.statusCode, customer.body).toBe(201)
    const customerId = (customer.json() as { _id: string })._id

    // 2. Their vehicle arrives with the check-in odometer reading.
    const vehicle = await send('POST', '/vehicles', owner, {
      plate,
      makeModel: vehicleLabel,
      customerId,
      mileageKm: 48213,
    })
    expect(vehicle.statusCode, vehicle.body).toBe(201)
    const vehicleId = (vehicle.json() as { _id: string })._id

    // 3. A job card opens the work, linked to both.
    const job = await send('POST', '/jobs', owner, {
      customerId,
      vehicleId,
      customerName,
      vehicleLabel,
      service: 'maintenance',
      complaint: 'Rattling noise on cold start.',
    })
    expect(job.statusCode, job.body).toBe(201)
    const jobRow = job.json() as { _id: string; id: string; stage: string }
    const jobId = jobRow._id
    const jobCode = jobRow.id
    expect(jobRow.stage).toBe('checkin')

    // 4. Check-in advances the job to the estimate stage, where it is priced.
    const inspection = await send('POST', `/jobs/${jobId}/transition`, owner, { to: 'inspection' })
    expect(inspection.statusCode, inspection.body).toBe(200)
    const estimateStage = await send('POST', `/jobs/${jobId}/transition`, owner, { to: 'estimate' })
    expect(estimateStage.statusCode, estimateStage.body).toBe(200)

    // 5. The estimate totals are summed server-side: 100000 halalas + 15% VAT.
    const estimate = await send('POST', '/estimates', owner, {
      jobCardId: jobId,
      customerId,
      vehicleId,
      customerName,
      vehicleLabel,
      lines: [line],
    })
    expect(estimate.statusCode, estimate.body).toBe(201)
    const estRow = estimate.json() as {
      _id: string
      id: string
      subtotalHalalas: number
      taxHalalas: number
      totalHalalas: number
    }
    const estimateId = estRow._id
    const estimateCode = estRow.id
    expect(estRow.subtotalHalalas).toBe(100000)
    expect(estRow.taxHalalas).toBe(15000)
    expect(estRow.totalHalalas).toBe(115000)

    // 6. The work itself: repair, QC, then delivery. DEF-007 refuses to invoice
    //    a job still on the ramp, so the invoice below has to follow the car
    //    rather than the estimate.
    for (const to of ['repair', 'qc'] as const) {
      const moved = await send('POST', `/jobs/${jobId}/transition`, owner, { to })
      expect(moved.statusCode, moved.body).toBe(200)
    }
    /* Segregation of duties: whoever moved the car through repair may not also
     * sign off the quality check, so the gate is a second person holding
     * `jobcards:a`. */
    const inspector = await harness.token('qc', { sub: `01GP1QC${String(stamp).slice(-18).padStart(18, '0')}` })
    const delivered = await send('POST', `/jobs/${jobId}/transition`, inspector, { to: 'delivery' })
    expect(delivered.statusCode, delivered.body).toBe(200)

    // 7. The completed work becomes an invoice, also summed server-side.
    // 6. The work is done and delivered — DF-002: a job must reach delivery
    //    before it can be invoiced, so the card walks its own stage machine
    //    (estimate → repair → qc → delivery) the way the workshop does. The
    //    quality check is a second pair of hands: segregation of duties
    //    refuses the user who performed the repair.
    const manager = await harness.token('manager')
    const repair = await send('POST', `/jobs/${jobId}/transition`, owner, { to: 'repair' })
    expect(repair.statusCode, repair.body).toBe(200)
    /* Moving out of repair is also "Perform repair", so the owner does both
     * repair legs and the manager — who never touched repair — passes QC. */
    const qc = await send('POST', `/jobs/${jobId}/transition`, owner, { to: 'qc' })
    expect(qc.statusCode, qc.body).toBe(200)
    const delivery = await send('POST', `/jobs/${jobId}/transition`, manager, { to: 'delivery' })
    expect(delivery.statusCode, delivery.body).toBe(200)

    //    The completed work becomes an invoice, also summed server-side.
    const invoice = await send('POST', '/invoices', owner, {
      jobCardId: jobId,
      customerId,
      vehicleId,
      customerName,
      dueDate: '2026-12-31',
      lines: [line],
    })
    expect(invoice.statusCode, invoice.body).toBe(201)
    const invRow = invoice.json() as { _id: string; id: string; totalHalalas: number; status: string }
    const invoiceId = invRow._id
    const invoiceCode = invRow.id
    expect(invRow.totalHalalas).toBe(115000)

    // 8. Issuing commits the amount and assigns the ZATCA payload.
    const issued = await send('POST', `/invoices/${invoiceId}/issue`, owner)
    expect(issued.statusCode, issued.body).toBe(200)
    const issuedRow = issued.json() as { status: string; issuedAt: string | null; qrCode: string | null }
    expect(issuedRow.status).toBe('unpaid')
    expect(issuedRow.issuedAt).toBeTruthy()
    expect(issuedRow.qrCode).toBeTruthy()

    // 9. A payment clears the full balance; the invoice flips to paid. Taking
    //    money needs an idempotency key, so a retry cannot take it twice.
    const payment = await send(
      'POST',
      `/invoices/${invoiceId}/payments`,
      owner,
      { amountHalalas: 115000, method: 'Cash' },
      { 'idempotency-key': `gp1-pay-${stamp}` },
    )
    // 8. A payment clears the full balance; the invoice flips to paid. The
    //    route demands an Idempotency-Key so a retried request cannot take the
    //    money twice.
    const payment = await harness.app.inject({
      method: 'POST',
      url: `${API}/invoices/${invoiceId}/payments`,
      headers: {
        authorization: `Bearer ${owner}`,
        'content-type': 'application/json',
        'idempotency-key': `gp1-pay-${invoiceId}`,
      },
      payload: JSON.stringify({ amountHalalas: 115000, method: 'Cash' }),
    })
    expect(payment.statusCode, payment.body).toBe(201)
    const paymentBody = payment.json() as {
      payment: { _id: string; amountHalalas: number }
      invoice: { status: string; paidHalalas: number; balanceHalalas: number }
    }
    const paymentId = paymentBody.payment._id
    expect(paymentBody.payment.amountHalalas).toBe(115000)
    expect(paymentBody.invoice.status).toBe('paid')
    expect(paymentBody.invoice.paidHalalas).toBe(115000)
    expect(paymentBody.invoice.balanceHalalas).toBe(0)

    // 10. Reload: every write above survives and comes back over the wire.
    expect((await send('GET', `/customers/${customerId}`, owner)).statusCode).toBe(200)
    expect((await send('GET', `/customers/${customerId}`, owner)).json()).toMatchObject({ name: customerName })
    expect((await send('GET', `/vehicles/${vehicleId}`, owner)).json()).toMatchObject({ plate })
    expect((await send('GET', `/jobs/${jobId}`, owner)).json()).toMatchObject({ id: jobCode, stage: 'delivery' })
    expect((await send('GET', `/estimates/${estimateId}`, owner)).json()).toMatchObject({
      id: estimateCode,
      totalHalalas: 115000,
    })
    expect((await send('GET', `/invoices/${invoiceId}`, owner)).json()).toMatchObject({
      id: invoiceCode,
      status: 'paid',
      paidHalalas: 115000,
    })
    const paymentList = await send('GET', `/invoices/${invoiceId}/payments`, owner)
    expect(paymentList.statusCode, paymentList.body).toBe(200)
    expect((paymentList.json() as { rows: unknown[] }).rows).toHaveLength(1)

    // 10. Verify in the database under the tenant's RLS context — not through
    //     the API's eyes, but through the same non-superuser role RLS applies to.
    const ownOrg = systemPrincipal(SEED.orgId, SEED.systemUserId)

    const [dbCustomer] = await withTenant(probe.db, ownOrg, (tx) =>
      tx.select().from(customers).where(eq(customers.id, customerId)),
    )
    expect(dbCustomer).toMatchObject({ name: customerName, orgId: SEED.orgId, deletedAt: null })

    const [dbVehicle] = await withTenant(probe.db, ownOrg, (tx) =>
      tx.select().from(vehicles).where(eq(vehicles.id, vehicleId)),
    )
    expect(dbVehicle).toMatchObject({ plate, customerId })

    const [dbJob] = await withTenant(probe.db, ownOrg, (tx) =>
      tx.select().from(jobCards).where(eq(jobCards.id, jobId)),
    )
    expect(dbJob).toMatchObject({ code: jobCode, customerId, stage: 'delivery' })

    const [dbEstimate] = await withTenant(probe.db, ownOrg, (tx) =>
      tx.select().from(estimates).where(eq(estimates.id, estimateId)),
    )
    expect(dbEstimate).toMatchObject({ code: estimateCode, totalHalalas: 115000 })

    const [dbInvoice] = await withTenant(probe.db, ownOrg, (tx) =>
      tx.select().from(invoices).where(eq(invoices.id, invoiceId)),
    )
    expect(dbInvoice).toMatchObject({
      code: invoiceCode,
      status: 'paid',
      paidHalalas: 115000,
      totalHalalas: 115000,
    })

    const [dbPayment] = await withTenant(probe.db, ownOrg, (tx) =>
      tx.select().from(payments).where(eq(payments.id, paymentId)),
    )
    expect(dbPayment).toMatchObject({ invoiceId, amountHalalas: 115000 })

    const dbReceipts = await withTenant(probe.db, ownOrg, (tx) =>
      tx
        .select()
        .from(receipts)
        .where(and(eq(receipts.orgId, SEED.orgId), eq(receipts.invoiceCode, invoiceCode))),
    )
    expect(dbReceipts).toHaveLength(1)
    expect(dbReceipts[0]).toMatchObject({ invoiceCode, amountHalalas: 115000, status: 'cleared' })
  })

  it('keeps the money path invisible to another tenant under RLS', async () => {
    const owner = await harness.token('owner')
    const planted = await send('POST', '/invoices', owner, {
      customerName: 'Isolation Probe',
      dueDate: '2026-12-31',
      lines: [{ description: 'Probe', kind: 'fee', qty: 1, unitPriceHalalas: 100 }],
    })
    expect(planted.statusCode, planted.body).toBe(201)
    const plantedId = (planted.json() as { _id: string })._id

    const otherOrg = systemPrincipal(SEED.otherOrgId, SEED.systemUserId)
    const visible = await withTenant(probe.db, otherOrg, (tx) =>
      tx.select().from(invoices).where(eq(invoices.id, plantedId)),
    )
    expect(visible).toHaveLength(0)
  })
})
