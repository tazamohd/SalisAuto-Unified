/** Loaners rules: issuing a courtesy car, returning it, and the fleet summary.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `loaners.repository.ts`; the `vehicles` grant is checked by the route. The
 *  "why" of a loan — no double-booking, an odometer that only runs forward —
 *  is written at the top of `routes/workshop-ops/loaners.ts`.
 */
import { ulid } from 'ulid'
import type { LoanerIssueBody, LoanerReturnBody } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import { assertTransition } from '../../writers/writers'
import * as repo from './loaners.repository'
import type { AgreementRow } from './loaners.repository'

export type { AgreementRow, LoanerRow } from './loaners.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

function jobsDef() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/* ──────────────────────────────────────────────────────────────── issue */

export interface LoanWindow {
  now: Date
  dueAt: Date
}

/** When a loan goes out and when it is due back. Checked before any
 *  transaction is opened: a loan due in the past is refused on its face. */
export function loanWindow(body: Pick<LoanerIssueBody, 'dueAt'>): LoanWindow {
  const now = new Date()
  const dueAt = new Date(body.dueAt)
  if (dueAt.getTime() <= now.getTime()) throw ruleViolated('A loan must be due back after it goes out.', 'dueAt')
  return { now, dueAt }
}

/** Out-mileage and out-fuel are the car's recorded figures — what the last
 *  return handed back — never typed at issue. The car's row lock serialises two
 *  counters issuing it; the second sees the first one's open agreement. */
export async function issueLoan(
  tx: Tx,
  principal: Principal,
  body: LoanerIssueBody,
  { now, dueAt }: LoanWindow,
  meta: AuditMeta = {},
): Promise<AgreementRow> {
  const car = await repo.lockLiveLoaner(tx, body.loanerId)
  if (!car) throw notFound('Loaner vehicle')
  if (car.status !== 'available') {
    throw ruleViolated(`${car.plate} is ${car.status === 'maintenance' ? 'in maintenance' : 'retired'}.`, 'loanerId')
  }
  const open = await repo.findOpenAgreement(tx, car.id)
  if (open) throw conflict(`${car.plate} is already on loan to ${open.customerName}.`)

  let customerId: string | null = null
  if (body.customerId) {
    const customer = await repo.findCustomer(tx, body.customerId)
    if (!customer) throw notFound('Customer')
    customerId = customer.id
  }
  const jobCardId = body.jobCardId ? String((await findOne(tx, jobsDef(), body.jobCardId)).id) : null

  const row = await repo.insertAgreement(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: car.branchId ?? principal.branchId,
    loanerId: car.id,
    loanerLabel: `${car.makeModel} · ${car.plate}`,
    customerId,
    customerName: body.customerName,
    jobCardId,
    status: 'out',
    outAt: now,
    dueAt,
    outMileageKm: car.mileageKm,
    outFuelEighths: car.fuelEighths,
    notes: body.notes ?? null,
    issuedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Loan agreement')
  await writeAudit(tx, {
    actor: principal,
    action: 'issue',
    entity: 'loaner_agreement',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/* ─────────────────────────────────────────────────────────────── return */

/** A return must read at least the out-mileage, and it becomes the car's
 *  recorded mileage and fuel. */
export async function returnLoan(
  tx: Tx,
  principal: Principal,
  id: string,
  body: LoanerReturnBody,
  meta: AuditMeta = {},
): Promise<AgreementRow> {
  const before = await repo.lockLiveAgreement(tx, id)
  if (!before) throw notFound('Loan agreement')
  if (before.status !== 'out') throw ruleViolated(`This loan is already ${before.status}.`, 'status')
  assertTransition('loanerAgreement', before.status, 'returned')
  if (body.inMileageKm < before.outMileageKm) {
    throw ruleViolated(
      `The odometer read ${before.outMileageKm} km when the car went out; a return cannot read less.`,
      'inMileageKm',
    )
  }
  const car = await repo.lockLoaner(tx, before.loanerId)
  if (!car) throw notFound('Loaner vehicle')

  const returnedAt = new Date()
  const after = await repo.updateAgreementAtVersion(tx, before.id, before.version, {
    status: 'returned',
    returnedAt,
    inMileageKm: body.inMileageKm,
    inFuelEighths: body.inFuelEighths,
    notes: body.notes ?? before.notes,
    returnedBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This loan changed since you loaded it.')
  await repo.updateLoaner(tx, car.id, {
    mileageKm: body.inMileageKm,
    fuelEighths: body.inFuelEighths,
    updatedBy: principal.userId,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'loaner_agreement',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status, inMileageKm: after.inMileageKm, inFuelEighths: after.inFuelEighths },
    reason: 'loan returned',
    ...meta,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'loaner_vehicle',
    entityId: car.id,
    before: { mileageKm: car.mileageKm, fuelEighths: car.fuelEighths },
    after: { mileageKm: body.inMileageKm, fuelEighths: body.inFuelEighths },
    reason: 'loan returned',
    ...meta,
  })
  return after
}

/* ────────────────────────────────────────────────────────────── summary */

export async function summary(tx: Tx) {
  const fleet = await repo.fleetTotals(tx)
  const loans = await repo.loanTotals(tx)
  return {
    fleet: num(fleet?.in_service),
    available: num(fleet?.available),
    onLoan: num(fleet?.on_loan),
    maintenance: num(fleet?.maintenance),
    retired: num(fleet?.retired),
    openAgreements: num(loans?.out),
    overdue: num(loans?.overdue),
    returned: num(loans?.returned),
    /** A loan starts at handover; nothing books a car ahead of time. */
    reservationsTracked: false,
  }
}
