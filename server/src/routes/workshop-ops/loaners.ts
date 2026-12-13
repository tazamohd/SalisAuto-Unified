/** Loaner vehicles — issuing, returning and the fleet summary
 *  (BLK-013 wave 2 · pack AC).
 *
 *  `Loaner-Vehicles` showed an honest GapCard naming `loanerVehicles`. The
 *  courtesy fleet is now a generic collection; a loan is written here, because
 *  both ends of it read and lock the car.
 *
 *  **No double-booking**, held twice:
 *   1. the issue route locks the car's row (`SELECT … FOR UPDATE`), so two
 *      counters issuing the same car serialise, and the second sees the first
 *      one's open agreement and is refused with a 409;
 *   2. `loaner_agreements_one_out_idx` (0029) makes a second open agreement for
 *      one car impossible in the database, whatever the application does.
 *
 *  **The odometer only runs forward.** Out-mileage and out-fuel are the car's
 *  recorded figures — what the last return handed back — not typed at issue.
 *  A return must read at least the out-mileage (422, and a CHECK in 0029), and
 *  it becomes the car's recorded mileage and fuel.
 *
 *  Absent, and named: a reservation calendar (a loan starts when the car is
 *  handed over; nothing books one ahead), and any charge for a loan.
 *
 *  Gated on `vehicles`: `c` to issue, `e` to return, `v` to read.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { loanerIssueBody, loanerReturnBody } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { customers, loanerAgreements, loanerVehicles } from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { findOne } from '../../query'
import { requirePermission } from '../../security/permissions'
import { presentRow, type RouteDeps } from '../collections'
import { def, num, parseBody, rows } from './shared'
import { assertTransition } from '../../writers'

export function registerLoanerRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/loaners/agreements', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    const body = parseBody(loanerIssueBody, request.body, 'Invalid loan.')
    const now = new Date()
    const dueAt = new Date(body.dueAt)
    if (dueAt.getTime() <= now.getTime()) throw ruleViolated('A loan must be due back after it goes out.', 'dueAt')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const [car] = await tx
        .select()
        .from(loanerVehicles)
        .where(and(eq(loanerVehicles.id, body.loanerId), isNull(loanerVehicles.deletedAt)))
        .limit(1)
        .for('update')
      if (!car) throw notFound('Loaner vehicle')
      if (car.status !== 'available') {
        throw ruleViolated(`${car.plate} is ${car.status === 'maintenance' ? 'in maintenance' : 'retired'}.`, 'loanerId')
      }
      const [open] = await tx
        .select({ customerName: loanerAgreements.customerName })
        .from(loanerAgreements)
        .where(
          and(
            eq(loanerAgreements.loanerId, car.id),
            eq(loanerAgreements.status, 'out'),
            isNull(loanerAgreements.deletedAt),
          ),
        )
        .limit(1)
      if (open) throw conflict(`${car.plate} is already on loan to ${open.customerName}.`)

      let customerId: string | null = null
      if (body.customerId) {
        const [customer] = await tx
          .select({ id: customers.id })
          .from(customers)
          .where(and(eq(customers.id, body.customerId), isNull(customers.deletedAt)))
          .limit(1)
        if (!customer) throw notFound('Customer')
        customerId = customer.id
      }
      const jobCardId = body.jobCardId ? String((await findOne(tx, def('jobs'), body.jobCardId)).id) : null

      const [row] = await tx
        .insert(loanerAgreements)
        .values({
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
        .returning()
      if (!row) throw notFound('Loan agreement')
      await writeAudit(tx, {
        actor: principal,
        action: 'issue',
        entity: 'loaner_agreement',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('loanerAgreements'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.post('/loaners/agreements/:id/return', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    const body = parseBody(loanerReturnBody, request.body, 'Expected { inMileageKm, inFuelEighths }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const [before] = await tx
        .select()
        .from(loanerAgreements)
        .where(and(eq(loanerAgreements.id, id), isNull(loanerAgreements.deletedAt)))
        .limit(1)
        .for('update')
      if (!before) throw notFound('Loan agreement')
      if (before.status !== 'out') throw ruleViolated(`This loan is already ${before.status}.`, 'status')
      assertTransition('loanerAgreement', before.status, 'returned')
      if (body.inMileageKm < before.outMileageKm) {
        throw ruleViolated(
          `The odometer read ${before.outMileageKm} km when the car went out; a return cannot read less.`,
          'inMileageKm',
        )
      }
      const [car] = await tx
        .select()
        .from(loanerVehicles)
        .where(eq(loanerVehicles.id, before.loanerId))
        .limit(1)
        .for('update')
      if (!car) throw notFound('Loaner vehicle')

      const returnedAt = new Date()
      const [after] = await tx
        .update(loanerAgreements)
        .set({
          status: 'returned',
          returnedAt,
          inMileageKm: body.inMileageKm,
          inFuelEighths: body.inFuelEighths,
          notes: body.notes ?? before.notes,
          returnedBy: principal.userId,
          updatedBy: principal.userId,
        })
        .where(and(eq(loanerAgreements.id, before.id), eq(loanerAgreements.version, before.version)))
        .returning()
      if (!after) throw conflict('This loan changed since you loaded it.')
      await tx
        .update(loanerVehicles)
        .set({ mileageKm: body.inMileageKm, fuelEighths: body.inFuelEighths, updatedBy: principal.userId })
        .where(eq(loanerVehicles.id, car.id))

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'loaner_agreement',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status, inMileageKm: after.inMileageKm, inFuelEighths: after.inFuelEighths },
        reason: 'loan returned',
        ...metaOf(request),
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'loaner_vehicle',
        entityId: car.id,
        before: { mileageKm: car.mileageKm, fuelEighths: car.fuelEighths },
        after: { mileageKm: body.inMileageKm, fuelEighths: body.inFuelEighths },
        reason: 'loan returned',
        ...metaOf(request),
      })
      return presentRow(def('loanerAgreements'), principal, after as Record<string, unknown>)
    })
  })

  app.get('/loaners/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const [fleet] = await rows<{
        total: number
        in_service: number
        maintenance: number
        retired: number
        on_loan: number
        available: number
      }>(
        tx,
        sql`
          select count(*)::int as total,
                 count(*) filter (where v.status <> 'retired')::int as in_service,
                 count(*) filter (where v.status = 'maintenance')::int as maintenance,
                 count(*) filter (where v.status = 'retired')::int as retired,
                 count(*) filter (where o.id is not null)::int as on_loan,
                 count(*) filter (where v.status = 'available' and o.id is null)::int as available
            from ${loanerVehicles} v
            left join ${loanerAgreements} o
              on o.loaner_id = v.id and o.status = 'out' and o.deleted_at is null
           where v.deleted_at is null
        `,
      )
      const [loans] = await rows<{ out: number; overdue: number; returned: number }>(
        tx,
        sql`
          select count(*) filter (where status = 'out')::int as out,
                 count(*) filter (where status = 'out' and due_at < now())::int as overdue,
                 count(*) filter (where status = 'returned')::int as returned
            from ${loanerAgreements}
           where deleted_at is null
        `,
      )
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
    })
  })
}
