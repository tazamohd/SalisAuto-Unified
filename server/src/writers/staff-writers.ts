/** Writers for staff scheduling and performance reviews (BLK-013, pack U).
 *
 *  Kept in their own module and spread into `writers.ts`'s `RAW_WRITERS` inside
 *  one delimited block, so the lifecycle guard wraps them exactly as it wraps
 *  every other writer while this pack's rules stay readable in one place.
 *
 *  Every read here runs inside the request's tenant transaction, under the
 *  caller's RLS. That is load-bearing twice over:
 *
 *   - "a branch manager edits their branch" needs no code: a manager cannot
 *     see another branch's employee, so creating a shift for one is the same
 *     400 as naming an employee who does not exist;
 *   - the overlap check can only see what the caller can see. A second branch's
 *     shift for the same (org-wide) employee is invisible to it — which is why
 *     `drizzle/0040`'s exclusion constraint holds the rule for every branch and
 *     `app.ts` maps its 23P01 to a 409. The writer's check is the friendly
 *     sentence; the constraint is the guarantee.
 */
import { and, asc, eq, gte, inArray, isNull, lte, ne, sql } from 'drizzle-orm'
import {
  performanceCriterionCreate,
  performanceCriterionUpdate,
  performanceReviewUpdate,
  performanceReviewCreate,
  staffScheduleCreate,
  staffScheduleUpdate,
  MINUTES_PER_DAY,
} from '@salis/contract'
import { checkShiftFree } from '@salis/contract/rules'
import { employees, performanceCriteria, staffSchedules, users } from '../db/schema'
import type { Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { hasPermission } from '../security/permissions'
import type { Writer } from './writers'

/** The employee facts this pack's writers and routes need. Separate from
 *  `writers.ts`'s private `loadEmployee` (which returns only the name) so that
 *  function is left as it is. A miss — including another branch's employee a
 *  branch-scoped caller cannot see — is the 400 on `employeeId`. */
export async function loadEmployeeForHr(
  tx: Tx,
  employeeId: string,
): Promise<{ id: string; name: string; branchId: string | null; userId: string | null; status: string }> {
  const [employee] = await tx
    .select({
      id: employees.id,
      name: employees.name,
      branchId: employees.branchId,
      userId: employees.userId,
      status: employees.status,
    })
    .from(employees)
    .where(and(eq(employees.id, employeeId), isNull(employees.deletedAt)))
    .limit(1)
  if (!employee) throw badRequest('That employee does not exist.', 'employeeId')
  return employee
}

/** `YYYY-MM-DD` ± `days`, in UTC so no zone moves the date. */
function shiftDay(isoDate: string, days: number): string {
  const at = new Date(`${isoDate}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + days)
  return at.toISOString().slice(0, 10)
}

/** The organisation's active criterion codes, org-wide rows (NULL branch) so
 *  every branch reads the same list. */
export async function activeCriterionCodes(tx: Tx): Promise<string[]> {
  const rows = await tx
    .select({ code: performanceCriteria.code })
    .from(performanceCriteria)
    .where(and(eq(performanceCriteria.active, true), isNull(performanceCriteria.deletedAt)))
    .orderBy(asc(performanceCriteria.sort), asc(performanceCriteria.code))
  return rows.map((row) => row.code)
}

/** Every key of `ratings` must be an active criterion of this organisation. A
 *  retired criterion is refused on a new write too: a draft being edited today
 *  is rated against today's list. */
async function assertKnownCriteria(tx: Tx, ratings: unknown): Promise<void> {
  if (!ratings || typeof ratings !== 'object') return
  const codes = Object.keys(ratings as Record<string, unknown>)
  if (codes.length === 0) return
  const allowed = new Set(await activeCriterionCodes(tx))
  const unknown = codes.find((code) => !allowed.has(code))
  if (unknown) {
    throw badRequest(`"${unknown}" is not one of this organisation's active review criteria.`, 'ratings')
  }
}

/** Locks shift rows in id order, the order a rotation generation takes them. */
async function lockShifts(tx: Tx, orgId: string, ids: readonly string[]): Promise<void> {
  await tx
    .select({ id: staffSchedules.id })
    .from(staffSchedules)
    .where(and(eq(staffSchedules.orgId, orgId), inArray(staffSchedules.id, [...ids])))
    .orderBy(asc(staffSchedules.id))
    .for('update')
}

/* ------------------------------------------------------------------ writers */

export const STAFF_WRITERS: Record<string, Writer> = {
  /* A shift. No lifecycle: `published` is a flag, and `publishedAt` /
   * `publishedBy` are derived from it here, never posted. */
  staffSchedules: {
    create: staffScheduleCreate,
    update: staffScheduleUpdate,
    /* The generator's lock order, taken before the first row is written:
     * employees in id order when shifts move, then the shifts in id order. */
    async beforeBulkUpdate(ctx, input, rows) {
      if (['workDate', 'startMinute', 'endMinute'].some((key) => key in input)) {
        const people = [...new Set(rows.map((row) => String(row.employeeId)))]
        await ctx.tx
          .select({ id: employees.id })
          .from(employees)
          .where(and(eq(employees.orgId, ctx.principal.orgId), inArray(employees.id, people)))
          .orderBy(asc(employees.id))
          .for('no key update')
      }
      await lockShifts(
        ctx.tx,
        ctx.principal.orgId,
        rows.map((row) => String(row.id)),
      )
    },
    async beforeBulkDelete(ctx, ids) {
      await lockShifts(ctx.tx, ctx.principal.orgId, ids)
    },
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      const employeeId = String(existing ? existing.employeeId : value.employeeId)

      if (!existing) {
        const employee = await loadEmployeeForHr(ctx.tx, employeeId)
        if (employee.status === 'terminated') {
          throw ruleViolated('A terminated employee cannot be scheduled.', 'employeeId')
        }
        value.employeeName = employee.name
        /* The shift belongs to the employee's branch; an org-wide employee is
         * scheduled into the caller's. `branchId` is server-owned, so this is
         * the only place it is set — and `staff_schedules_branch_required`
         * refuses the one case left over. */
        const branchId = employee.branchId ?? ctx.principal.branchId
        if (!branchId) {
          throw ruleViolated(
            'This employee has no home branch and you are not signed in to one, so the shift has nowhere to belong.',
            'employeeId',
          )
        }
        value.branchId = branchId
      }

      const workDate = String(value.workDate ?? existing?.workDate)
      const startMinute = Number(value.startMinute ?? existing?.startMinute)
      const endMinute = Number(value.endMinute ?? existing?.endMinute)
      /* A PATCH that moves one end is checked against the stored other end —
       * the contract refinement only sees the body. */
      if (endMinute <= startMinute || endMinute > startMinute + MINUTES_PER_DAY) {
        throw badRequest(
          endMinute <= startMinute
            ? 'A shift must end after it starts. For an overnight shift, send the end past 1440.'
            : 'A shift cannot be longer than 24 hours.',
          'endMinute',
        )
      }

      const moved =
        !existing ||
        workDate !== String(existing.workDate) ||
        startMinute !== Number(existing.startMinute) ||
        endMinute !== Number(existing.endMinute)
      if (moved) {
        /* Serialise writers for one employee: two concurrent creates both
         * pass a read-then-insert check otherwise. The exclusion constraint
         * would still refuse the second, but as a 409 without the sentence. */
        /* `no key update`, so a row that only references the person (a payroll
         * line) is not held up, and cannot deadlock with a bulk move. */
        await ctx.tx.execute(sql`select id from employees where id = ${employeeId} for no key update`)
        /* Yesterday's overnight shift can reach into today, and today's into
         * tomorrow — so three days are read, never more (24 hours is the
         * longest shift). */
        const nearby = await ctx.tx
          .select({
            workDate: staffSchedules.workDate,
            startMinute: staffSchedules.startMinute,
            endMinute: staffSchedules.endMinute,
          })
          .from(staffSchedules)
          .where(
            and(
              eq(staffSchedules.employeeId, employeeId),
              isNull(staffSchedules.deletedAt),
              gte(staffSchedules.workDate, shiftDay(workDate, -1)),
              lte(staffSchedules.workDate, shiftDay(workDate, 1)),
              ...(existing ? [ne(staffSchedules.id, String(existing.id))] : []),
            ),
          )
        const name = String(value.employeeName ?? existing?.employeeName ?? 'This employee')
        const clash = checkShiftFree(
          { workDate, startMinute, endMinute },
          nearby.map((row) => ({ workDate: String(row.workDate), startMinute: row.startMinute, endMinute: row.endMinute })),
          name,
        )
        if (clash) throw ruleViolated(clash.message, clash.field)
      }

      /* A generated shift someone changes is theirs from then on: the next
       * generation leaves a `manual` row alone (`drizzle/0209`). Publishing is
       * not a change to the shift. It keeps its assignment and `rotationDate`,
       * so that day is not rostered a second time wherever the shift moved. */
      if (
        existing?.source === 'rotation' &&
        ['workDate', 'startMinute', 'endMinute', 'roleLabel', 'bay', 'notes'].some(
          (key) => key in value && String(value[key] ?? '') !== String(existing[key] ?? ''),
        )
      ) {
        value.source = 'manual'
      }

      if ('published' in value) {
        if (value.published === true) {
          const already = existing?.published === true
          value.publishedAt = already ? existing?.publishedAt : new Date()
          value.publishedBy = already ? existing?.publishedBy : ctx.principal.userId
        } else {
          value.publishedAt = null
          value.publishedBy = null
        }
      }
      return value
    },
    /* A person removing a generated shift is a decision about that day: the
     * row is marked theirs before it is soft-deleted, and the generator counts
     * it as taken. The generator's own removals do not pass through here. */
    async beforeDelete(ctx, existing) {
      if (existing.source !== 'rotation') return
      await ctx.tx
        .update(staffSchedules)
        .set({ source: 'manual', updatedBy: ctx.principal.userId })
        .where(and(eq(staffSchedules.orgId, ctx.principal.orgId), eq(staffSchedules.id, String(existing.id))))
    },
  },

  /* The review criteria catalogue. Org-wide: `branchId` is forced NULL so a
   * branch manager's reads and every branch's reviews see one list. */
  performanceCriteria: {
    create: performanceCriterionCreate,
    update: performanceCriterionUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) value.branchId = null
      return value
    },
  },

  /* A performance review. `lifecycle` makes a PATCH that carries a status a
   * 422 with the edit hint (every move is an action); the update schema
   * accepts `status` precisely so the guard gets to say so rather than zod
   * stripping it into a silent no-op. */
  performanceReviews: {
    create: performanceReviewCreate,
    update: performanceReviewUpdate,
    lifecycle: 'performanceReview',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      /* Same-state only reaches here (the guard refused every move); it is a
       * no-op, never a write of the column. */
      delete value.status

      if (!existing) {
        const employee = await loadEmployeeForHr(ctx.tx, String(value.employeeId))
        if (employee.userId && employee.userId === ctx.principal.userId) {
          throw ruleViolated('You cannot review yourself.', 'employeeId')
        }
        const [reviewer] = await ctx.tx
          .select({ name: users.name })
          .from(users)
          .where(eq(users.id, ctx.principal.userId))
          .limit(1)
        value.employeeName = employee.name
        value.employeeUserId = employee.userId
        value.reviewerId = ctx.principal.userId
        value.reviewerName = reviewer?.name ?? ctx.principal.name ?? ''
        value.branchId = employee.branchId ?? ctx.principal.branchId
        value.status = 'draft'
        value.ratings = value.ratings ?? {}
      } else {
        /* A submitted review is what the employee was shown; rewriting it
         * afterwards is the thing freezing it prevents. 409, the posted-run
         * precedent. */
        if (existing.status !== 'draft') {
          throw conflict('A submitted review is frozen; it cannot be edited.')
        }
        /* The person reviewed never edits their own draft. `r_subject_draft`
         * already hides it from them while `employee_user_id` is current, and
         * drizzle/0040's `employees_user_link_to_reviews` trigger keeps it
         * current; this re-reads the live link anyway, so the rule does not
         * rest on the copy alone. A miss (the employee row is invisible to
         * this caller) keeps the copy as it is. 404 like the RLS refusal,
         * never a 403 that confirms the draft exists.
         *
         * An unlinked employee (NULL live link) never clears the copy: NULL is
         * the branch of `r_subject_draft` that admits everyone, and the last
         * known subject stays shut out (the same rule as the trigger). The
         * copy itself is checked too, so a subject is refused whether the
         * live link or the kept copy names them. */
        const [link] = await ctx.tx
          .select({ userId: employees.userId })
          .from(employees)
          .where(eq(employees.id, String(existing.employeeId)))
          .limit(1)
        if (existing.employeeUserId && existing.employeeUserId === ctx.principal.userId) {
          throw notFound('Performance review')
        }
        if (link?.userId) {
          if (link.userId === ctx.principal.userId) throw notFound('Performance review')
          value.employeeUserId = link.userId
        }
        /* A draft is its reviewer's own: another holder of `performance:e`
         * (a second branch manager) may not rewrite it and have it submitted
         * under the reviewer's name. HR's `a` may, exactly as the submit
         * route allows it to submit on the reviewer's behalf. */
        if (existing.reviewerId !== ctx.principal.userId && !hasPermission(ctx.principal, 'performance', 'a')) {
          throw forbidden({
            en: 'Only the reviewer, or HR, may edit this draft.',
            ar: 'لا يعدّل هذه المسودة إلا المُراجع أو الموارد البشرية.',
          })
        }
        const periodStart = String(value.periodStart ?? existing.periodStart)
        const periodEnd = String(value.periodEnd ?? existing.periodEnd)
        if (periodEnd < periodStart) {
          throw badRequest('A review period cannot end before it starts.', 'periodEnd')
        }
      }

      if ('ratings' in value) await assertKnownCriteria(ctx.tx, value.ratings)
      return value
    },
  },
}
