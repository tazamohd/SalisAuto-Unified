/** Writers for the pack AC registers (BLK-013 wave 2): service bays, staff
 *  shifts, performance reviews, and the licence facts on OEM tools.
 *
 *  Spread into `WRITERS`, so the generic router supplies RBAC, tenant RLS,
 *  audit and optimistic concurrency. What is specific is here, and follows the
 *  compliance writers' four rules:
 *
 *  1. Every status move is checked against the register's transition table in
 *     `packages/contract/src/entities/workshop-ops.ts` — 422 `rule_violated`
 *     otherwise.
 *  2. A record starts at the start: creates take no `status`.
 *  3. Transition timestamps are derived (`publishedAt`, `submittedAt`,
 *     `acknowledgedAt`) and never accepted as input.
 *  4. Names are read, not posted: an employee's name from the employee row,
 *     the reviewer from the signed-in user.
 *
 *  Plus the one business rule the rota has: one person cannot be on two
 *  overlapping live shifts. It runs inside the request's transaction, so the
 *  check and the insert cannot be separated by another writer — under the
 *  caller's RLS, which is the right scope: `r_branch` already narrows a
 *  branch-scoped writer, and a shift is recorded in the writer's branch.
 */
import { and, eq, gt, isNull, lt, ne } from 'drizzle-orm'
import {
  PERFORMANCE_REVIEW_TRANSITIONS,
  SERVICE_BAY_TRANSITIONS,
  STAFF_SHIFT_TRANSITIONS,
  oemToolCreate,
  oemToolUpdate,
  performanceReviewCreate,
  performanceReviewUpdate,
  serviceBayCreate,
  serviceBayUpdate,
  staffShiftCreate,
  staffShiftUpdate,
  transitionAllowed,
  type TransitionTable,
} from '@salis/contract'
import { randomCode } from './compliance-writers'
import { employees, staffShifts, users } from './db/schema'
import { badRequest, ruleViolated } from './http/errors'
import { readOrgDecision } from './routes/org-decisions'
import type { Tx } from './db/tenant'
import type { Writer } from './writers'

function checkTransition<S extends string>(table: TransitionTable<S>, from: S, to: S, what: string): void {
  if (!(to in table)) throw ruleViolated(`"${to}" is not a ${what} status.`, 'status')
  if (!transitionAllowed(table, from, to)) {
    throw ruleViolated(`A ${what} that is ${from} cannot move to ${to}.`, 'status')
  }
}

function movingTo(input: Record<string, unknown>, existing: Record<string, unknown> | null): string | null {
  if (!existing || !('status' in input) || input.status === undefined) return null
  return input.status === existing.status ? null : String(input.status)
}

function merged<T>(key: string, input: Record<string, unknown>, existing: Record<string, unknown> | null): T | null {
  if (key in input && input[key] !== undefined) return input[key] as T
  return (existing?.[key] as T | undefined) ?? null
}

/** The employee a shift or a review is for, visible to the caller. Refused as
 *  a 400 on the field rather than a 404, the convention the payroll writers
 *  use for a reference inside a body. */
async function loadEmployee(tx: Tx, employeeId: string): Promise<{ id: string; name: string; status: string }> {
  const [row] = await tx
    .select({ id: employees.id, name: employees.name, status: employees.status })
    .from(employees)
    .where(and(eq(employees.id, employeeId), isNull(employees.deletedAt)))
    .limit(1)
  if (!row) throw badRequest('That employee does not exist.', 'employeeId')
  return row
}

async function userName(tx: Tx, userId: string): Promise<string | null> {
  const [row] = await tx.select({ name: users.name }).from(users).where(eq(users.id, userId)).limit(1)
  return row?.name ?? null
}

/** Refuses a live shift that overlaps another live shift of the same person on
 *  the same date. Touching ends (one ends 14:00, the next starts 14:00) do not
 *  overlap. A cancelled shift blocks nothing. */
async function checkNoOverlap(
  tx: Tx,
  shift: { id: string | null; employeeId: string; shiftDate: string; startMinute: number; endMinute: number },
): Promise<void> {
  const clauses = [
    eq(staffShifts.employeeId, shift.employeeId),
    eq(staffShifts.shiftDate, shift.shiftDate),
    ne(staffShifts.status, 'cancelled'),
    isNull(staffShifts.deletedAt),
    lt(staffShifts.startMinute, shift.endMinute),
    gt(staffShifts.endMinute, shift.startMinute),
  ]
  if (shift.id) clauses.push(ne(staffShifts.id, shift.id))
  const [clash] = await tx.select({ id: staffShifts.id }).from(staffShifts).where(and(...clauses)).limit(1)
  if (clash) throw ruleViolated('This person already has a shift that overlaps these hours on that date.', 'startMinute')
}

export const WORKSHOP_OPS_WRITERS: Readonly<Record<string, Writer>> = {
  /* Bays: `active ↔ out_of_service → retired`. The label is fixed once
   * created (the update schema omits it) because bookings point at it. */
  serviceBays: {
    create: serviceBayCreate,
    update: serviceBayUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        value.status = 'active'
        return value
      }
      const to = movingTo(value, existing)
      if (to) checkTransition(SERVICE_BAY_TRANSITIONS, existing.status as never, to as never, 'service bay')
      return value
    },
  },

  /* Shifts: `planned → published → cancelled`. `publishedAt` is the moment it
   * was published. A cancelled shift is not edited; one for the wrong person
   * is cancelled and recorded again. */
  staffShifts: {
    create: staffShiftCreate,
    update: staffShiftUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        const employee = await loadEmployee(ctx.tx, String(value.employeeId))
        if (employee.status !== 'active') {
          throw ruleViolated('Only an active employee can be put on the rota.', 'employeeId')
        }
        value.employeeName = employee.name
        value.status = 'planned'
        value.publishedAt = null
        await checkNoOverlap(ctx.tx, {
          id: null,
          employeeId: employee.id,
          shiftDate: String(value.shiftDate),
          startMinute: Number(value.startMinute),
          endMinute: Number(value.endMinute),
        })
        return value
      }
      if (existing.status === 'cancelled') {
        throw ruleViolated('A cancelled shift cannot be changed.', 'status')
      }
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(STAFF_SHIFT_TRANSITIONS, existing.status as never, to as never, 'shift')
        if (to === 'published') value.publishedAt = new Date()
      }
      const startMinute = Number(merged('startMinute', value, existing))
      const endMinute = Number(merged('endMinute', value, existing))
      if (!(endMinute > startMinute)) throw ruleViolated('A shift must end after it starts.', 'endMinute')
      const status = to ?? String(existing.status)
      if (status !== 'cancelled') {
        const shiftDate = merged<string | Date>('shiftDate', value, existing)
        await checkNoOverlap(ctx.tx, {
          id: String(existing.id),
          employeeId: String(existing.employeeId),
          shiftDate: shiftDate instanceof Date ? shiftDate.toISOString().slice(0, 10) : String(shiftDate).slice(0, 10),
          startMinute,
          endMinute,
        })
      }
      return value
    },
  },

  /* Reviews: `draft → submitted → acknowledged`, `submitted → draft` to
   * reopen. Only a draft's content is edited; acknowledging may carry the
   * employee's own comment and nothing else. A rating needs the organization's
   * scale (D-102): refused while it is unset, and above its top. */
  performanceReviews: {
    create: performanceReviewCreate,
    update: performanceReviewUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        const employee = await loadEmployee(ctx.tx, String(value.employeeId))
        value.employeeName = employee.name
        value.code = randomCode('PRV')
        value.status = 'draft'
        value.reviewerId = ctx.principal.userId
        value.reviewerName = (await userName(ctx.tx, ctx.principal.userId)) ?? ctx.principal.name ?? null
        value.submittedAt = null
        value.acknowledgedAt = null
        delete value.employeeComment
        await applyRating(ctx.tx, ctx.principal.orgId, value)
        return value
      }

      const to = movingTo(value, existing)
      const from = String(existing.status)
      const contentKeys = ['periodStart', 'periodEnd', 'rating', 'strengths', 'improvements', 'goals']
      const editsContent = contentKeys.some((k) => k in value && value[k] !== undefined)
      if (editsContent && (to ? to !== 'draft' : from !== 'draft')) {
        throw ruleViolated('Only a draft review can be edited. Reopen it first.', 'status')
      }
      if ('employeeComment' in value && value.employeeComment !== undefined && to !== 'acknowledged') {
        throw ruleViolated('The employee’s comment is recorded when the review is acknowledged.', 'employeeComment')
      }
      if (to) {
        checkTransition(PERFORMANCE_REVIEW_TRANSITIONS, from as never, to as never, 'performance review')
        if (to === 'submitted') value.submittedAt = new Date()
        if (to === 'draft') value.submittedAt = null
        if (to === 'acknowledged') value.acknowledgedAt = new Date()
      }
      const start = merged<string | Date>('periodStart', value, existing)
      const end = merged<string | Date>('periodEnd', value, existing)
      const iso = (d: string | Date | null) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10))
      if (iso(end) < iso(start)) throw ruleViolated('The review period must end on or after it starts.', 'periodEnd')
      if ('rating' in value && value.rating !== undefined) await applyRating(ctx.tx, ctx.principal.orgId, value)
      return value
    },
  },

  /* OEM subscriptions: the licence facts a person reads off the contract. A
   * newly recorded subscription is `pending` — nothing has connected to it
   * yet. Setting an expiry date replaces the design's free label, so the two
   * can never disagree. */
  oemTools: {
    create: oemToolCreate,
    update: oemToolUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        value.status = 'pending'
        value.vehicleCount = 0
      }
      if ('expiresOn' in value && value.expiresOn !== undefined) value.expiresLabel = null
      return value
    },
  },
}

/** Sets `ratingMax` beside a rating from the organization's scale, or refuses
 *  the rating when the scale is unset or it is above the top. A cleared rating
 *  clears its scale. */
async function applyRating(tx: Tx, orgId: string, value: Record<string, unknown>): Promise<void> {
  if (value.rating === undefined) return
  if (value.rating === null) {
    value.ratingMax = null
    return
  }
  const max = await readOrgDecision(tx, orgId, 'hr.performanceRatingMax')
  if (max === null) {
    throw ruleViolated(
      'The rating scale has not been configured (D-102), so a review cannot carry a rating yet.',
      'rating',
    )
  }
  if (Number(value.rating) > max) throw ruleViolated(`A rating runs from 1 to ${max}.`, 'rating')
  value.ratingMax = max
}
