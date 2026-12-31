/** The staff page of one fleet (BOARD-057): its agreed terms, its customers,
 *  where its cars stand, and its statement.
 *
 *  Queries live in `fleet-account.repository.ts`. The route decides what the
 *  caller may read and passes it in as `Sight`; anything outside it is not
 *  queried and comes back null.
 *
 *  **Whole fleet or branch.** Customers and vehicles are read in the caller's
 *  own scope. The budget and what is owed are read as the system and cover
 *  every branch: the fleet has one budget, one credit limit and one balance,
 *  its manager is shown those figures, and a branch's share of them would be
 *  sent to that manager as if it were the total. Only totals leave that read,
 *  no invoice and no estimate. */
import {
  FLEET_ACCOUNT_VEHICLES,
  fleetStatementMessage,
  type FleetAccount,
  type FleetAccountMember,
  type FleetAccountStatement,
  type FleetAccountVehicle,
  type FleetStatementSent,
  type FleetTerms,
  type FleetVehicleState,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { DEFAULT_ORG_TIMEZONE, dayInZone } from '../../db/org-timezone'
import { systemPrincipal, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { fileCustomerNotification, type CustomerNotificationRow } from '../../notifications/customer-inbox'
import { NOTIFIER_USER_ID } from '../../notifications/events'
import { asSystem, budgetFor, staffCarsInWorkshop, statementFor } from '../fleet-portal/fleet-portal.service'
import { nextServicesOf } from '../vehicle-register/vehicle-register.repository'
import * as repo from './fleet-account.repository'

type Fleet = NonNullable<Awaited<ReturnType<typeof repo.findFleet>>>
type AuditMeta = Partial<RequestMeta>

export interface Sight {
  contacts: boolean
  vehicles: boolean
  /** Every job card and estimate, not only the caller's own. */
  jobs: boolean
  budget: boolean
  money: boolean
}

const termsOf = (fleet: Fleet): FleetTerms => ({
  labourRateHalalas: fleet.labourRateHalalas,
  partsDiscountBps: fleet.partsDiscountBps,
  paymentDays: fleet.paymentDays,
  creditLimitHalalas: fleet.creditLimitHalalas,
})

const branchOnly = (principal: Principal) => principal.scope !== 'all' && principal.scope !== 'platform'

export async function account(tx: Tx, principal: Principal, fleetId: string, sight: Sight): Promise<FleetAccount> {
  const fleet = await repo.findFleet(tx, fleetId)
  if (!fleet) throw notFound('Fleet')
  const rows = await repo.listMembers(tx, fleet.id)
  const vehicles = sight.vehicles ? await vehiclesOf(tx, fleet, sight.jobs) : null

  const whole = await asSystem(tx, principal, async () => ({
    managers: await repo.listManagers(tx, fleet.orgId, fleet.id),
    logins: await loginsOf(tx, fleet.orgId, rows.map((row) => row.customerId)),
    budget: sight.budget ? await budgetFor(tx, fleet) : null,
    statement: sight.money ? await statementOf(tx, fleet) : null,
  }), fleet.orgId)
  const seen = new Set(rows.map((row) => row.customerId))

  return {
    fleetId: fleet.id,
    terms: termsOf(fleet),
    members: rows.map((row): FleetAccountMember => ({
      ...row,
      phone: sight.contacts ? row.phone : null,
      hasLogin: whole.logins.has(row.customerId),
      language: whole.logins.get(row.customerId) ?? null,
    })),
    managersElsewhere: whole.managers.filter((m) => !seen.has(m.customerId)).length,
    branchOnly: branchOnly(principal),
    vehicles,
    budget: whole.budget,
    statement: whole.statement,
  }
}

async function loginsOf(tx: Tx, orgId: string, customerIds: string[]): Promise<Map<string, 'ar' | 'en' | null>> {
  const logins = customerIds.length ? await repo.listLogins(tx, orgId, customerIds) : []
  return new Map(
    logins.flatMap((l) => (l.customerId ? [[l.customerId, l.language === 'en' || l.language === 'ar' ? l.language : null] as const] : [])),
  )
}

/** What a car needs, most pressing first; a car with no live job comes after a
 *  service that is due. */
const URGENCY: readonly FleetVehicleState[] = [
  'question_open', 'awaiting_approval', 'declined', 'waiting_parts', 'checkin', 'inspection', 'estimate',
  'repair', 'approved_in_repair', 'qc', 'ready', 'declined_ready',
]
const urgencyOf = (v: FleetAccountVehicle) => (v.state ? URGENCY.indexOf(v.state) : URGENCY.length + (v.serviceDue ? 0 : 1))
const WAITS_FOR_FLEET: readonly FleetVehicleState[] = ['awaiting_approval', 'question_open']

async function vehiclesOf(tx: Tx, fleet: Fleet, jobs: boolean): Promise<FleetAccount['vehicles']> {
  const found = await repo.listVehicles(tx, fleet.id)
  const states = new Map<string, FleetVehicleState>()
  if (jobs) {
    for (const car of await staffCarsInWorkshop(tx, fleet)) {
      if (!car.vehicleId) continue
      const other = states.get(car.vehicleId)
      /* Two live jobs on one car: the one that needs something first. */
      if (!other || URGENCY.indexOf(car.state) < URGENCY.indexOf(other)) states.set(car.vehicleId, car.state)
    }
  }
  const due = new Set(
    (await nextServicesOf(tx, found.map((v) => v.vehicleId))).filter((s) => s.is_due).map((s) => s.vehicle_id),
  )
  const all = found
    .map((v): FleetAccountVehicle => ({ ...v, state: states.get(v.vehicleId) ?? null, serviceDue: due.has(v.vehicleId) }))
    .sort((a, b) => urgencyOf(a) - urgencyOf(b))
  const inShop = all.filter((v) => v.state !== null)
  return {
    total: all.length,
    inShop: jobs ? inShop.length : null,
    awaitingFleet: jobs ? inShop.filter((v) => WAITS_FOR_FLEET.includes(v.state!)).length : null,
    cities: (await repo.countByCity(tx, fleet.id)).flatMap((c) => (c.city ? [{ city: c.city, vehicles: c.vehicles }] : [])),
    rows: all.slice(0, FLEET_ACCOUNT_VEHICLES),
  }
}

async function statementOf(tx: Tx, fleet: Fleet): Promise<FleetAccountStatement> {
  const owed = await statementFor(tx, fleet, dayInZone(DEFAULT_ORG_TIMEZONE))
  const limit = fleet.creditLimitHalalas
  return {
    totalHalalas: owed.totalHalalas,
    overdueHalalas: owed.overdueHalalas,
    overdueDays: owed.overdueDays,
    invoices: owed.invoices.length,
    creditUsedBps: limit ? Math.round((owed.totalHalalas * 10_000) / limit) : null,
    sentAt: (await repo.lastStatementAt(tx, fleet.orgId, fleet.id))?.toISOString() ?? null,
  }
}

/* ──────────────────────────────────────────────────────────────── changes */

export async function setTerms(tx: Tx, principal: Principal, fleetId: string, terms: FleetTerms, meta: AuditMeta): Promise<void> {
  const fleet = await repo.lockFleet(tx, fleetId)
  if (!fleet) throw notFound('Fleet')
  await repo.updateTerms(tx, fleet.id, terms, principal.userId)
  await writeAudit(tx, {
    actor: principal, action: 'update', entity: 'fleet', entityId: fleet.id, before: termsOf(fleet), after: terms, ...meta,
  })
}

/** Puts a customer the caller can read on the fleet. Repeating it changes
 *  nothing. */
export async function addMember(tx: Tx, principal: Principal, fleetId: string, customerId: string, meta: AuditMeta): Promise<void> {
  const fleet = await repo.lockFleet(tx, fleetId)
  if (!fleet) throw notFound('Fleet')
  const customer = await repo.findCustomer(tx, customerId)
  if (!customer) throw notFound('Customer')
  if (customer.fleetId === fleet.id) return
  if (customer.fleetId) {
    throw conflict('This customer already belongs to another fleet.', {
      en: 'This customer already belongs to another fleet. Take them off that one first.',
      ar: 'هذا العميل تابع لأسطول آخر. أزله من ذلك الأسطول أولًا.',
    })
  }
  await repo.setFleet(tx, customer.id, fleet.id, principal.userId)
  await writeAudit(tx, {
    actor: principal, action: 'update', entity: 'customer', entityId: customer.id,
    before: { fleetId: null }, after: { fleetId: fleet.id }, ...meta,
  })
}

/** Takes a customer off the fleet, and with it their access to the fleet
 *  portal. What the fleet decided and was invoiced stays on record. */
export async function removeMember(tx: Tx, principal: Principal, fleetId: string, customerId: string, meta: AuditMeta): Promise<void> {
  const fleet = await repo.lockFleet(tx, fleetId)
  if (!fleet) throw notFound('Fleet')
  const customer = await repo.findCustomer(tx, customerId)
  if (!customer || customer.fleetId !== fleet.id) throw notFound('Customer')
  await repo.setFleet(tx, customer.id, null, principal.userId)
  await writeAudit(tx, {
    actor: principal, action: 'update', entity: 'customer', entityId: customer.id,
    before: { fleetId: fleet.id, fleetPortalManager: customer.manager }, after: { fleetId: null, fleetPortalManager: false }, ...meta,
  })
}

/** A second press, or a second colleague, does not send it again. */
const RESEND_AFTER_MS = 60 * 60_000

/** Files the fleet's balance in the app of every manager who can sign in. The
 *  returned rows are for `announceFiled` after the commit. */
export async function sendStatement(
  tx: Tx,
  principal: Principal,
  fleetId: string,
  meta: AuditMeta,
  now: Date = new Date(),
): Promise<{ sent: FleetStatementSent; notices: CustomerNotificationRow[] }> {
  const fleet = await repo.lockFleet(tx, fleetId)
  if (!fleet) throw notFound('Fleet')
  const sent = await asSystem(tx, principal, async () => {
    const statement = await statementOf(tx, fleet)
    if (statement.totalHalalas <= 0) {
      throw ruleViolated('This fleet owes nothing.', undefined, { en: 'This fleet owes nothing, so there is no statement to send.', ar: 'لا يوجد مبلغ مستحق على هذا الأسطول، فلا كشف لإرساله.' })
    }
    if (statement.sentAt && now.getTime() - Date.parse(statement.sentAt) < RESEND_AFTER_MS) {
      throw conflict('A statement was sent within the last hour.', {
        en: 'A statement was sent within the last hour.',
        ar: 'أُرسل كشف حساب خلال الساعة الماضية.',
      })
    }
    const managers = (await repo.listManagers(tx, fleet.orgId, fleet.id)).map((m) => m.customerId)
    const logins = await loginsOf(tx, fleet.orgId, managers)
    if (logins.size === 0) {
      throw ruleViolated('No manager of this fleet can sign in.', undefined, {
        en: 'No manager of this fleet can sign in to the app, so nobody would see the statement there.',
        ar: 'لا يستطيع أي من مديري هذا الأسطول تسجيل الدخول إلى التطبيق، فلن يرى أحد الكشف فيه.',
      })
    }
    const notices: CustomerNotificationRow[] = []
    for (const [customerId, language] of logins) {
      notices.push(
        await fileCustomerNotification(tx, systemPrincipal(fleet.orgId, NOTIFIER_USER_ID), {
          customerId,
          category: 'invoice',
          ...fleetStatementMessage(language ?? 'ar', { fleetName: fleet.name, ...statement }),
          link: '/fleet-portal',
        }),
      )
    }
    return { notices, totalHalalas: statement.totalHalalas }
  })
  await writeAudit(tx, {
    actor: principal, action: 'create', entity: repo.STATEMENT_ENTITY, entityId: fleet.id,
    after: { totalHalalas: sent.totalHalalas, managers: sent.notices.map((n) => n.customerId) }, ...meta,
  })
  return { sent: { sentAt: now.toISOString(), managers: sent.notices.length }, notices: sent.notices }
}
