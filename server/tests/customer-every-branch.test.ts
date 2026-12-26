/** A customer reaches their own cars at every branch (drizzle/0217).
 *
 *  Layla is registered at the second branch and her login names the main one,
 *  so each of her rows there is one the old rule hid. Nora is another customer
 *  of the same two branches: the neighbour whose rows must stay closed. The
 *  first block asks the database directly, table by table, with bare selects
 *  no route wrote; the second goes through the API as the screens do.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { CustomerWorkResponse, CustomerWorkTracking } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import {
  approvalEvidence,
  approvalLinks,
  appointments,
  appointmentServices,
  arrivalSignoffs,
  branches,
  chatMessages,
  chatThreads,
  customerFeedback,
  customers,
  deliverySignoffs,
  estimateLines,
  estimates,
  fleets,
  gatePasses,
  gatewayPayments,
  inspectionFindings,
  inspectionMedia,
  insuranceCaseEvents,
  insuranceClaims,
  insuranceIncidents,
  insurancePolicies,
  invoiceLines,
  invoices,
  jobCards,
  loanContracts,
  loyaltyEntries,
  portalMessages,
  services,
  users,
  vehicles,
} from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

const OPENED = [
  'customers', 'vehicles', 'appointments', 'job_cards', 'estimates', 'invoices', 'customer_feedback',
  'portal_messages', 'chat_threads', 'loyalty_entries', 'loan_contracts', 'insurance_policies',
  'insurance_incidents', 'estimate_lines', 'approval_links', 'approval_evidence', 'invoice_lines',
  'inspection_findings', 'inspection_media', 'gate_passes', 'delivery_signoffs', 'chat_messages',
  'insurance_claims', 'insurance_case_events', 'appointment_services', 'gateway_payments', 'arrival_signoffs',
] as const
type Opened = (typeof OPENED)[number]
type Rows = Record<Opened, string>

let harness: Harness
let admin: DbHandle
const second = ulid()

interface Person { name: string; customerId: string; userId: string }
const layla: Person = { name: 'Layla Hassan', customerId: ulid(), userId: ulid() }
const nora: Person = { name: 'Nora Saleh', customerId: ulid(), userId: ulid() }
const stranger: Person = { name: 'Next Door', customerId: ulid(), userId: ulid() }
let laylaHere: Rows
let laylaThere: Rows
let noraHere: Rows
let noraThere: Rows
let strangerThere: Rows

const plane = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> => withAuthPlane(admin.db, fn)

/** One row in every opened table for this person at this branch. */
async function world(who: Person, code: string, orgId: string, branchId: string): Promise<Rows> {
  const id = Object.fromEntries(OPENED.map((table) => [table, ulid()])) as Rows
  id.customers = who.customerId
  const at = { orgId, branchId }
  const mine = { ...at, customerId: who.customerId }
  const car = 'Toyota Camry 2022'
  await plane(async (tx) => {
    await tx.insert(vehicles).values({ id: id.vehicles, ...mine, plate: `${code} 1234`, makeModel: 'Toyota Camry', vehicleYear: 2022 } as never)
    await tx.insert(appointments).values({
      id: id.appointments, ...mine, scheduledDate: '2031-03-04', timeLabel: '09:00', startMinute: 540, durationMins: 60,
      customerName: who.name, vehicleLabel: car, plate: `${code} 1234`, serviceLabel: 'Oil change', bay: 'Bay 1', status: 'confirmed',
    } as never)
    await tx.insert(jobCards).values({
      id: id.job_cards, ...mine, code: `${code}-JOB`, customerName: who.name, vehicleId: id.vehicles, vehicleLabel: car,
      service: 'maintenance', status: 'completed', stage: 'estimate',
    } as never)
    await tx.insert(estimates).values({
      id: id.estimates, ...mine, code: `${code}-EST`, jobCardId: id.job_cards, customerName: who.name, vehicleLabel: car,
      subtotalHalalas: 100_000, taxHalalas: 15_000, totalHalalas: 115_000, status: 'sent', submittedBy: SEED.systemUserId,
    } as never)
    await tx.insert(estimateLines).values({
      id: id.estimate_lines, ...at, estimateId: id.estimates, description: 'Front brake pads', kind: 'part', qty: 1, unitPriceHalalas: 100_000, sort: 0,
    } as never)
    await tx.insert(approvalLinks).values({
      id: id.approval_links, ...mine, estimateId: id.estimates, estimateVersion: 1, tokenHash: ulid(),
      expiresAt: new Date(Date.now() + 3_600_000), createdBy: SEED.systemUserId,
    } as never)
    await tx.insert(approvalEvidence).values({
      id: id.approval_evidence, ...at, estimateId: id.estimates, approvalLinkId: id.approval_links, estimateVersion: 1,
      signatureShape: 'typed', fullName: who.name, action: 'request_changes', reason: 'A question',
    } as never)
    await tx.insert(invoices).values({
      id: id.invoices, ...mine, code: `${code}-INV`, customerName: who.name, dueDate: '2031-12-31', jobCardId: id.job_cards,
      issuedAt: new Date(), status: 'unpaid', subtotalHalalas: 20_000, totalHalalas: 20_000, paidHalalas: 0,
    } as never)
    await tx.insert(invoiceLines).values({
      id: id.invoice_lines, ...at, invoiceId: id.invoices, description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 20_000, sort: 0,
    } as never)
    await tx.insert(inspectionFindings).values({
      id: id.inspection_findings, ...at, jobCardId: id.job_cards, category: 'brakes', item: 'Front brakes', severity: 'unsafe',
      estimateLineId: id.estimate_lines, reviewStatus: 'advisor_released', checkRequestedBy: SEED.systemUserId,
      checkRequestedAt: new Date(), supervisorDecidedBy: SEED.systemUserId, supervisorDecidedAt: new Date(),
      advisorReleasedBy: SEED.systemUserId, advisorReleasedAt: new Date(), customerPriceHalalas: 100_000,
    } as never)
    await tx.insert(inspectionMedia).values({
      id: id.inspection_media, ...at, jobCardId: id.job_cards, findingId: id.inspection_findings, kind: 'photo', stage: 'before',
      storageKey: `test/${id.inspection_media}`, mimeType: 'image/png', sizeBytes: 1,
    } as never)
    await tx.insert(gatePasses).values({
      id: id.gate_passes, ...at, jobCardId: id.job_cards, code: `${code}PASS`, status: 'issued', expiresAt: new Date(Date.now() + 3_600_000),
    } as never)
    await tx.insert(deliverySignoffs).values({
      id: id.delivery_signoffs, ...at, jobCardId: id.job_cards, signedByName: who.name, agreedAt: new Date(),
      storageKey: `test/${id.delivery_signoffs}`, mimeType: 'image/png', sizeBytes: 1,
    } as never)
    await tx.insert(customerFeedback).values({ id: id.customer_feedback, ...mine, rating: 4, customerName: who.name, source: 'staff' } as never)
    await tx.insert(portalMessages).values({
      id: id.portal_messages, ...mine, jobCardId: id.job_cards, authorKind: 'staff', authorUserId: SEED.systemUserId, authorName: 'Desk', body: `${code} ready soon`,
    } as never)
    await tx.insert(chatThreads).values({ id: id.chat_threads, ...mine, subject: `${code} call` } as never)
    await tx.insert(chatMessages).values({
      id: id.chat_messages, ...at, threadId: id.chat_threads, authorUserId: SEED.systemUserId, authorName: 'Desk', authorRole: 'advisor', body: 'Hello',
    } as never)
    await tx.insert(loyaltyEntries).values({ id: id.loyalty_entries, ...mine, kind: 'adjust', points: 10, source: 'staff' } as never)
    await tx.insert(loanContracts).values({
      id: id.loan_contracts, ...mine, contractNumber: `${code}-LOAN`, borrowerName: who.name, principalHalalas: 1_000_000, rateBps: 500,
      termMonths: 12, startDate: '2026-01-01', monthlyInstalmentHalalas: 90_000,
    } as never)
    await tx.insert(insurancePolicies).values({
      id: id.insurance_policies, ...mine, policyNumber: `${code}-POL`, insurer: 'Tawuniya', holderName: who.name, vehicleLabel: car,
      startDate: '2026-01-01', endDate: '2031-01-01',
    } as never)
    await tx.insert(insuranceClaims).values({
      id: id.insurance_claims, ...at, claimNumber: `${code}-CLM`, policyId: id.insurance_policies, policyNumber: `${code}-POL`,
      vehicleLabel: car, incidentDate: '2026-02-01', description: 'Bumper',
    } as never)
    await tx.insert(insuranceIncidents).values({
      id: id.insurance_incidents, ...mine, incidentNumber: `${code}-INC`, occurredAt: new Date(), description: 'Bumper',
    } as never)
    await tx.insert(insuranceCaseEvents).values({
      id: id.insurance_case_events, ...at, incidentId: id.insurance_incidents, eventType: 'incident_recorded', summary: 'Recorded',
    } as never)
    const serviceId = ulid()
    await tx.insert(services).values({ id: serviceId, orgId, branchId: null, icon: 'wrench', label: `Oil change ${code}` } as never)
    await tx.insert(appointmentServices).values({
      id: id.appointment_services, ...at, appointmentId: id.appointments, serviceId, position: 0, label: 'Oil change', priceHalalas: 5_000,
    } as never)
    await tx.insert(gatewayPayments).values({
      id: id.gateway_payments, ...at, invoiceId: id.invoices, provider: 'moyasar', mode: 'hosted', idempotencyKey: ulid(),
      amountHalalas: 20_000, currency: 'SAR', status: 'failed',
    } as never)
    await tx.insert(arrivalSignoffs).values({
      id: id.arrival_signoffs, ...at, jobCardId: id.job_cards, signedByName: who.name, agreedAt: new Date(),
      signatureSvgPath: 'M 1 1 L 9 9', condition: {},
    } as never)
  })
  return id
}

async function register(who: Person, orgId: string, branchId: string, loginBranch: string): Promise<void> {
  await plane(async (tx) => {
    await tx.insert(customers).values({ id: who.customerId, orgId, branchId, name: who.name, phone: `+9665${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}` } as never)
    await tx.insert(users).values({
      id: who.userId, orgId, branchId: loginBranch, email: `${who.userId.toLowerCase()}@example.sa`, name: who.name, role: 'customer', customerId: who.customerId,
    } as never)
  })
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  await plane((tx) => tx.insert(branches).values({ id: second, orgId: SEED.orgId, name: 'Olaya Branch', nameAr: 'فرع العليا' }))
  await register(layla, SEED.orgId, second, SEED.mainBranchId)
  await register(nora, SEED.orgId, second, SEED.mainBranchId)
  await register(stranger, SEED.otherOrgId, SEED.otherBranchId, SEED.otherBranchId)
  laylaHere = await world(layla, 'LA', SEED.orgId, SEED.mainBranchId)
  laylaThere = await world(layla, 'LB', SEED.orgId, second)
  noraHere = await world(nora, 'NA', SEED.orgId, SEED.mainBranchId)
  noraThere = await world(nora, 'NB', SEED.orgId, second)
  strangerThere = await world(stranger, 'ST', SEED.otherOrgId, SEED.otherBranchId)
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

const as = (who: Person, over: Partial<Principal> = {}): Principal => ({
  userId: who.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'customer', scope: 'self', customerId: who.customerId, name: who.name, ...over,
})
const sees = (principal: Principal, table: string, id: string): Promise<boolean> =>
  withTenant(harness.handle.db, principal, async (tx) => {
    const found = await tx.execute(sql`select id from ${sql.identifier(table)} where id = ${id}`)
    return (found as unknown as unknown[]).length === 1
  })
const attempt = (principal: Principal, statement: ReturnType<typeof sql>): Promise<number> =>
  withTenant(harness.handle.db, principal, async (tx) => ((await tx.execute(statement)) as unknown as unknown[]).length)
/** What the database said: drizzle wraps the driver's error, so its text is
 *  on the cause. */
const refusal = async (work: Promise<unknown>): Promise<string> => {
  try {
    await work
    return 'allowed'
  } catch (error) {
    return `${(error as Error).message} ${((error as Error).cause as Error | undefined)?.message ?? ''}`
  }
}

describe('at the database, table by table', () => {
  it.each(OPENED)('%s: the customer reads their own row at both branches', async (table) => {
    expect(await sees(as(layla), table, laylaHere[table])).toBe(true)
    expect(await sees(as(layla), table, laylaThere[table])).toBe(true)
  })

  it.each(OPENED)('%s: not another customer\'s at either branch, nor another workshop\'s', async (table) => {
    expect(await sees(as(layla), table, noraHere[table])).toBe(false)
    expect(await sees(as(layla), table, noraThere[table])).toBe(false)
    expect(await sees(as(layla), table, strangerThere[table])).toBe(false)
  })

  it.each(OPENED)('%s: her customer id under another workshop, or no customer id, reads nothing there', async (table) => {
    expect(await sees(as(layla, { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }), table, laylaThere[table])).toBe(false)
    expect(await sees(as(layla, { customerId: null }), table, laylaThere[table])).toBe(false)
  })

  it.each(OPENED)('%s: staff held to a branch still see that branch only', async (table) => {
    const staff = (over: Partial<Principal>) => as(layla, { role: 'advisor', customerId: null, ...over })
    expect(await sees(staff({ scope: 'branch' }), table, laylaThere[table])).toBe(false)
    expect(await sees(staff({ scope: 'branch', branchId: second }), table, laylaThere[table])).toBe(true)
    /* Even one whose principal carried a customer id: only `self` opens it. */
    expect(await sees(staff({ scope: 'branch', customerId: layla.customerId }), table, laylaThere[table])).toBe(false)
    expect(await sees(staff({ scope: 'own' }), table, laylaThere[table])).toBe(false)
    expect(await sees(staff({ scope: 'assigned' }), table, laylaThere[table])).toBe(false)
  })

  it('leaves a fleet manager the branch in their login, for the cars that are the fleet\'s', async () => {
    const fleetId = ulid()
    const manager: Person = { name: 'Waleed', customerId: ulid(), userId: ulid() }
    const driver: Person = { name: 'Driver', customerId: ulid(), userId: ulid() }
    await plane((tx) => tx.insert(fleets).values({ id: fleetId, orgId: SEED.orgId, branchId: null, name: 'Riyadh Logistics', monthlyBudgetHalalas: 1, autoApprovalLimitHalalas: 0 } as never))
    await register(manager, SEED.orgId, SEED.mainBranchId, SEED.mainBranchId)
    await register(driver, SEED.orgId, SEED.mainBranchId, SEED.mainBranchId)
    await plane((tx) => tx.update(customers).set({ type: 'fleet', fleetId, fleetPortalManager: true } as never).where(eq(customers.id, manager.customerId)))
    await plane((tx) => tx.update(customers).set({ type: 'fleet', fleetId } as never).where(eq(customers.id, driver.customerId)))
    const here = await world(driver, 'FA', SEED.orgId, SEED.mainBranchId)
    const there = await world(driver, 'FB', SEED.orgId, second)
    /* Whatever the fleet rule shows him at his branch, the other branch adds
     * nothing to it. */
    expect(await sees(as(manager), 'job_cards', here.job_cards)).toBe(true)
    for (const table of OPENED) {
      if (table !== 'customers') expect(await sees(as(manager), table, there[table]), table).toBe(false)
    }
  })

  it('gives a manager registered at another branch than their login the fleet\'s cars at the login\'s branch, and no further', async () => {
    const fleetId = ulid()
    const manager: Person = { name: 'Huda', customerId: ulid(), userId: ulid() }
    const driver: Person = { name: 'Second driver', customerId: ulid(), userId: ulid() }
    await plane((tx) => tx.insert(fleets).values({ id: fleetId, orgId: SEED.orgId, branchId: null, name: 'Jeddah Couriers', monthlyBudgetHalalas: 1, autoApprovalLimitHalalas: 0 } as never))
    await register(manager, SEED.orgId, second, SEED.mainBranchId)
    await register(driver, SEED.orgId, SEED.mainBranchId, SEED.mainBranchId)
    await plane((tx) => tx.update(customers).set({ type: 'fleet', fleetId, fleetPortalManager: true } as never).where(eq(customers.id, manager.customerId)))
    await plane((tx) => tx.update(customers).set({ type: 'fleet', fleetId } as never).where(eq(customers.id, driver.customerId)))
    const here = await world(driver, 'GA', SEED.orgId, SEED.mainBranchId)
    const there = await world(driver, 'GB', SEED.orgId, second)
    expect(await sees(as(manager), 'vehicles', here.vehicles)).toBe(true)
    expect(await sees(as(manager), 'vehicles', there.vehicles)).toBe(false)
    expect(await sees(as(manager), 'vehicles', noraHere.vehicles)).toBe(false)
  })

  it('opens no write a customer action does not need', async () => {
    const me = as(layla)
    for (const table of ['vehicles', 'appointments', 'job_cards', 'invoices', 'estimate_lines', 'gate_passes', 'insurance_policies', 'appointment_services', 'gateway_payments'] as const) {
      const row = laylaThere[table]
      expect(await attempt(me, sql`update ${sql.identifier(table)} set updated_by = 'x' where id = ${row} returning id`), table).toBe(0)
      expect(await attempt(me, sql`delete from ${sql.identifier(table)} where id = ${row} returning id`), table).toBe(0)
    }
    expect(await attempt(me, sql`delete from estimates where id = ${laylaThere.estimates} returning id`)).toBe(0)
    expect(
      await refusal(attempt(me, sql`insert into loyalty_entries (id, org_id, branch_id, customer_id, kind, points, source) values (${ulid()}, ${SEED.orgId}, ${second}, ${layla.customerId}, 'adjust', 9999, 'staff') returning id`)),
    ).toContain('row-level security')
  })

  it('never lets her write on another customer\'s row at the other branch', async () => {
    const me = as(layla)
    for (const table of ['customers', 'estimates', 'approval_links', 'inspection_findings'] as const) {
      expect(await attempt(me, sql`update ${sql.identifier(table)} set updated_by = 'x' where id = ${noraThere[table]} returning id`), table).toBe(0)
    }
    expect(
      await refusal(attempt(me, sql`insert into portal_messages (id, org_id, branch_id, customer_id, author_kind, author_user_id, author_name, body) values (${ulid()}, ${SEED.orgId}, ${second}, ${nora.customerId}, 'customer', ${layla.userId}, 'x', 'x') returning id`)),
    ).toContain('row-level security')
    expect(
      await refusal(attempt(me, sql`insert into approval_evidence (id, org_id, branch_id, estimate_id, estimate_version, signature_shape, action) values (${ulid()}, ${SEED.orgId}, ${second}, ${noraThere.estimates}, 1, 'typed', 'approve') returning id`)),
    ).toContain('row-level security')
  })
})

describe('through the API, for a car at another branch', () => {
  const call = (method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, payload?: object) =>
    harness.app.inject({ method, url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` }, ...(payload ? { payload } : {}) })
  const asLayla = () => harness.token('customer', { customerId: layla.customerId, sub: layla.userId, name: layla.name })

  it('lists the car with the ones at her branch, and nobody else\'s', async () => {
    const { cards } = (await call('GET', '/customer-app/work', await asLayla())).json() as CustomerWorkResponse
    expect(cards.map((card) => card.code).sort()).toEqual(['LA-JOB', 'LB-JOB'])
    for (const url of ['/jobs', '/estimates', '/invoices', '/vehicles', '/appointments']) {
      const res = await call('GET', url, await asLayla())
      expect(res.statusCode, `${url} ${res.body}`).toBe(200)
      expect(res.body, url).toMatch(/LB[- ]/)
      expect(res.body, url).not.toMatch(/N[AB][- ]|ST[- ]/)
    }
  })

  it('shows the services of a visit there', async () => {
    const res = await call('GET', `/appointments/${laylaThere.appointments}`, await asLayla())
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as { services: { label: string }[] }).services.map((service) => service.label)).toEqual(['Oil change'])
  })

  it('follows the repair there, and names the branch the car is at', async () => {
    const res = await call('GET', `/customer-app/work/${laylaThere.job_cards}`, await asLayla())
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as CustomerWorkTracking
    expect(body.branch).toMatchObject({ name: 'Olaya Branch', nameAr: 'فرع العليا' })
    expect(body.inspection.photos.map((photo) => photo.id)).toEqual([laylaThere.inspection_media])
  })

  it('is a 404 for another customer\'s records at both branches, on the addresses that open her own', async () => {
    for (const url of [`/jobs/${laylaThere.job_cards}`, `/estimates/${laylaThere.estimates}`, `/invoices/${laylaThere.invoices}`, `/vehicles/${laylaThere.vehicles}`]) {
      const own = await call('GET', url, await asLayla())
      expect(own.statusCode, `${url} ${own.body}`).toBe(200)
    }
    for (const hers of [noraHere, noraThere]) {
      expect((await call('GET', `/customer-app/work/${hers.job_cards}`, await asLayla())).statusCode).toBe(404)
      expect((await call('GET', `/jobs/${hers.job_cards}`, await asLayla())).statusCode).toBe(404)
      expect((await call('GET', `/estimates/${hers.estimates}`, await asLayla())).statusCode).toBe(404)
      expect((await call('GET', `/invoices/${hers.invoices}`, await asLayla())).statusCode).toBe(404)
      expect((await call('GET', `/vehicles/${hers.vehicles}`, await asLayla())).statusCode).toBe(404)
      expect((await call('GET', `/inspection-media/${hers.inspection_media}/file`, await asLayla())).statusCode).toBe(404)
      expect((await call('POST', `/customer-app/work/${hers.job_cards}/approval-link`, await asLayla())).statusCode).toBe(404)
      expect((await call('POST', '/portal/customer/messages', await asLayla(), { body: 'hi', jobCardId: hers.job_cards })).statusCode).toBe(404)
    }
  })

  it('opens the approval page for an estimate there, on a link that carries its branch', async () => {
    const res = await call('POST', `/customer-app/work/${laylaThere.job_cards}/approval-link`, await asLayla())
    expect(res.statusCode, res.body).toBe(201)
    const token = new URL((res.json() as { path: string }).path, 'http://x').searchParams.get('token')!
    const page = await harness.app.inject({ method: 'GET', url: `/api/v1/public/estimates/${encodeURIComponent(token)}` })
    expect(page.statusCode, page.body).toBe(200)
    expect(page.json()).toMatchObject({ estimate: { code: 'LB-EST' } })
    const links = await plane((tx) =>
      tx.select({ branchId: approvalLinks.branchId, usedAt: approvalLinks.usedAt }).from(approvalLinks).where(eq(approvalLinks.estimateId, laylaThere.estimates)),
    )
    expect(links.map((link) => link.branchId)).toEqual([second, second])
    expect(links.filter((link) => link.usedAt === null)).toHaveLength(1)
  })

  it('takes her review and her message about the job, filed at the branch that did it', async () => {
    const review = await call('POST', '/portal/customer/reviews', await asLayla(), { jobCardId: laylaThere.job_cards, rating: 5, comment: 'Quick' })
    expect(review.statusCode, review.body).toBe(201)
    const message = await call('POST', '/portal/customer/messages', await asLayla(), { body: 'When is it ready?', jobCardId: laylaThere.job_cards })
    expect(message.statusCode, message.body).toBe(201)
    const [filed] = await plane((tx) => tx.select({ branchId: portalMessages.branchId }).from(portalMessages).where(eq(portalMessages.id, (message.json() as { id: string }).id)))
    expect(filed!.branchId).toBe(second)
    const [kept] = await plane((tx) => tx.select({ branchId: customerFeedback.branchId }).from(customerFeedback).where(eq(customerFeedback.id, (review.json() as { id: string }).id)))
    expect(kept!.branchId).toBe(second)
  })

  it('saves her own contact details when her record is kept at the other branch', async () => {
    const res = await call('PATCH', '/portal/customer/profile', await asLayla(), { name: 'Layla H. Hassan', notifySms: true })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ prefs: { recorded: true, notifySms: true } })
    const [row] = await plane((tx) => tx.select({ name: customers.name }).from(customers).where(eq(customers.id, layla.customerId)))
    expect(row!.name).toBe('Layla H. Hassan')
  })
})
