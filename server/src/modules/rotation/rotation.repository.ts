/** Shift templates and staff rotation: every query behind them.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`). RLS
 *  (`drizzle/0209`) confines what it reaches; every predicate names the
 *  organization as well, so neither is the only guard.
 */
import { and, asc, eq, gt, gte, inArray, isNull, lt, lte, or, sql } from 'drizzle-orm'
import {
  branches,
  employees,
  leaveRequests,
  rotationAssignments,
  rotationPatternDays,
  rotationPatterns,
  shiftTemplates,
  staffSchedules,
} from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'

export type TemplateRow = typeof shiftTemplates.$inferSelect
export type PatternRow = typeof rotationPatterns.$inferSelect
export type PatternDayRow = typeof rotationPatternDays.$inferSelect
export type AssignmentRow = typeof rotationAssignments.$inferSelect

export async function findBranch(tx: Tx, orgId: string, id: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.orgId, orgId), eq(branches.id, id), isNull(branches.deletedAt)))
    .limit(1)
  return row
}

/* ────────────────────────────────────────────────────────────── templates */

/** The branch's own templates and the organisation-wide ones. */
export function listTemplates(tx: Tx, orgId: string, branchId: string): Promise<TemplateRow[]> {
  return tx
    .select()
    .from(shiftTemplates)
    .where(
      and(
        eq(shiftTemplates.orgId, orgId),
        or(isNull(shiftTemplates.branchId), eq(shiftTemplates.branchId, branchId)),
        isNull(shiftTemplates.deletedAt),
      ),
    )
    .orderBy(asc(shiftTemplates.startMinute), asc(shiftTemplates.code))
}

export function findTemplates(tx: Tx, orgId: string, ids: string[]): Promise<TemplateRow[]> {
  if (ids.length === 0) return Promise.resolve([])
  return tx
    .select()
    .from(shiftTemplates)
    .where(and(eq(shiftTemplates.orgId, orgId), inArray(shiftTemplates.id, ids), isNull(shiftTemplates.deletedAt)))
    .for('share')
}

export async function lockTemplate(tx: Tx, orgId: string, id: string): Promise<TemplateRow | undefined> {
  const [row] = await tx
    .select()
    .from(shiftTemplates)
    .where(and(eq(shiftTemplates.orgId, orgId), eq(shiftTemplates.id, id), isNull(shiftTemplates.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

export async function insertTemplate(tx: Tx, values: typeof shiftTemplates.$inferInsert): Promise<TemplateRow> {
  const [row] = await tx.insert(shiftTemplates).values(values).returning()
  return row!
}

export async function updateTemplate(
  tx: Tx,
  orgId: string,
  id: string,
  values: Partial<typeof shiftTemplates.$inferInsert>,
): Promise<TemplateRow> {
  const [row] = await tx
    .update(shiftTemplates)
    .set(values)
    .where(and(eq(shiftTemplates.orgId, orgId), eq(shiftTemplates.id, id)))
    .returning()
  return row!
}

export async function templateInUse(tx: Tx, orgId: string, templateId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: rotationPatternDays.id })
    .from(rotationPatternDays)
    .where(
      and(
        eq(rotationPatternDays.orgId, orgId),
        eq(rotationPatternDays.shiftTemplateId, templateId),
        isNull(rotationPatternDays.deletedAt),
      ),
    )
    .limit(1)
  return Boolean(row)
}

/* ─────────────────────────────────────────────────────────────── patterns */

export function listPatterns(tx: Tx, orgId: string, branchId: string): Promise<PatternRow[]> {
  return tx
    .select()
    .from(rotationPatterns)
    .where(
      and(eq(rotationPatterns.orgId, orgId), eq(rotationPatterns.branchId, branchId), isNull(rotationPatterns.deletedAt)),
    )
    .orderBy(asc(rotationPatterns.name))
}

/** The branch a pattern or assignment belongs to, read without a lock so the
 *  branch lock can be taken first. Neither ever changes branch. */
export async function patternBranch(tx: Tx, orgId: string, id: string): Promise<string | undefined> {
  const [row] = await tx
    .select({ branchId: rotationPatterns.branchId })
    .from(rotationPatterns)
    .where(and(eq(rotationPatterns.orgId, orgId), eq(rotationPatterns.id, id), isNull(rotationPatterns.deletedAt)))
    .limit(1)
  return row?.branchId ?? undefined
}

export async function assignmentBranch(tx: Tx, orgId: string, id: string): Promise<string | undefined> {
  const [row] = await tx
    .select({ branchId: rotationAssignments.branchId })
    .from(rotationAssignments)
    .where(
      and(eq(rotationAssignments.orgId, orgId), eq(rotationAssignments.id, id), isNull(rotationAssignments.deletedAt)),
    )
    .limit(1)
  return row?.branchId ?? undefined
}

export async function lockPattern(tx: Tx, orgId: string, id: string): Promise<PatternRow | undefined> {
  const [row] = await tx
    .select()
    .from(rotationPatterns)
    .where(and(eq(rotationPatterns.orgId, orgId), eq(rotationPatterns.id, id), isNull(rotationPatterns.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

export function listPatternDays(tx: Tx, orgId: string, patternIds: string[]): Promise<PatternDayRow[]> {
  if (patternIds.length === 0) return Promise.resolve([])
  return tx
    .select()
    .from(rotationPatternDays)
    .where(
      and(
        eq(rotationPatternDays.orgId, orgId),
        inArray(rotationPatternDays.patternId, patternIds),
        isNull(rotationPatternDays.deletedAt),
      ),
    )
    .orderBy(asc(rotationPatternDays.dayIndex))
}

export async function insertPattern(tx: Tx, values: typeof rotationPatterns.$inferInsert): Promise<PatternRow> {
  const [row] = await tx.insert(rotationPatterns).values(values).returning()
  return row!
}

export async function updatePattern(
  tx: Tx,
  orgId: string,
  id: string,
  values: Partial<typeof rotationPatterns.$inferInsert>,
): Promise<PatternRow> {
  const [row] = await tx
    .update(rotationPatterns)
    .set(values)
    .where(and(eq(rotationPatterns.orgId, orgId), eq(rotationPatterns.id, id)))
    .returning()
  return row!
}

export async function insertPatternDays(tx: Tx, rows: (typeof rotationPatternDays.$inferInsert)[]): Promise<void> {
  await tx.insert(rotationPatternDays).values(rows)
}

export async function deletePatternDays(tx: Tx, orgId: string, patternId: string, userId: string): Promise<void> {
  await tx
    .update(rotationPatternDays)
    .set({ deletedAt: new Date(), updatedBy: userId })
    .where(
      and(
        eq(rotationPatternDays.orgId, orgId),
        eq(rotationPatternDays.patternId, patternId),
        isNull(rotationPatternDays.deletedAt),
      ),
    )
}

/* ──────────────────────────────────────────────────────────── assignments */

export function listAssignmentsOfPattern(tx: Tx, orgId: string, patternId: string): Promise<AssignmentRow[]> {
  return tx
    .select()
    .from(rotationAssignments)
    .where(
      and(
        eq(rotationAssignments.orgId, orgId),
        eq(rotationAssignments.patternId, patternId),
        isNull(rotationAssignments.deletedAt),
      ),
    )
}

export function listAssignments(tx: Tx, orgId: string, branchId: string) {
  return tx
    .select({ assignment: rotationAssignments, employeeName: employees.name })
    .from(rotationAssignments)
    .leftJoin(
      employees,
      and(eq(employees.id, rotationAssignments.employeeId), eq(employees.orgId, rotationAssignments.orgId)),
    )
    .where(
      and(
        eq(rotationAssignments.orgId, orgId),
        eq(rotationAssignments.branchId, branchId),
        isNull(rotationAssignments.deletedAt),
      ),
    )
    .orderBy(asc(employees.name), asc(rotationAssignments.effectiveFrom))
}

export async function lockAssignment(tx: Tx, orgId: string, id: string): Promise<AssignmentRow | undefined> {
  const [row] = await tx
    .select()
    .from(rotationAssignments)
    .where(
      and(eq(rotationAssignments.orgId, orgId), eq(rotationAssignments.id, id), isNull(rotationAssignments.deletedAt)),
    )
    .limit(1)
    .for('update')
  return row
}

export async function insertAssignment(
  tx: Tx,
  values: typeof rotationAssignments.$inferInsert,
): Promise<AssignmentRow> {
  const [row] = await tx.insert(rotationAssignments).values(values).returning()
  return row!
}

export async function updateAssignment(
  tx: Tx,
  orgId: string,
  id: string,
  values: Partial<typeof rotationAssignments.$inferInsert>,
): Promise<AssignmentRow> {
  const [row] = await tx
    .update(rotationAssignments)
    .set(values)
    .where(and(eq(rotationAssignments.orgId, orgId), eq(rotationAssignments.id, id)))
    .returning()
  return row!
}

/* ───────────────────────────────────────────────────────────── generation */

/** The branch's rotation lock, held to the end of the transaction. A generation
 *  and every pattern or assignment write take it before any row lock, so none
 *  of them runs beside another. */
export async function lockBranchRotation(tx: Tx, orgId: string, branchId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`rotation:${orgId}:${branchId}`}, 0))`)
}

/** Soft-deletes unpublished rotation drafts and says how many. Published and
 *  hand-edited (`manual`) rows are outside the predicate by construction, and
 *  what is removed here stays `rotation`, so it does not count as taken. With
 *  `outside`, only drafts dated outside that period go.
 *
 *  The rows are locked in id order first, the order the bulk roster writes take
 *  them in (`lockShifts`). One that is published or edited while this waits no
 *  longer matches and is left. */
export async function removeRotationDrafts(
  tx: Tx,
  orgId: string,
  userId: string,
  scope: {
    branchId: string
    from: string
    to?: string
    assignmentIds?: string[]
    outside?: { from: string; to: string | null }
  },
): Promise<number> {
  if (scope.assignmentIds?.length === 0) return 0
  const locked = await tx
    .select({ id: staffSchedules.id })
    .from(staffSchedules)
    .where(
      and(
        eq(staffSchedules.orgId, orgId),
        eq(staffSchedules.branchId, scope.branchId),
        eq(staffSchedules.source, 'rotation'),
        eq(staffSchedules.published, false),
        isNull(staffSchedules.deletedAt),
        gte(staffSchedules.workDate, scope.from),
        scope.to ? lte(staffSchedules.workDate, scope.to) : undefined,
        scope.assignmentIds ? inArray(staffSchedules.rotationAssignmentId, scope.assignmentIds) : undefined,
        scope.outside
          ? or(
              lt(staffSchedules.workDate, scope.outside.from),
              scope.outside.to ? gt(staffSchedules.workDate, scope.outside.to) : undefined,
            )
          : undefined,
      ),
    )
    .orderBy(asc(staffSchedules.id))
    .for('update')
  if (locked.length === 0) return 0
  await tx
    .update(staffSchedules)
    .set({ deletedAt: new Date(), updatedBy: userId })
    .where(
      and(
        eq(staffSchedules.orgId, orgId),
        inArray(
          staffSchedules.id,
          locked.map((row) => row.id),
        ),
      ),
    )
  return locked.length
}

/** The branch's assignments to active patterns that touch `[from, to]`. */
export function assignmentsInRange(tx: Tx, orgId: string, branchId: string, from: string, to: string) {
  return tx
    .select({ assignment: rotationAssignments, pattern: rotationPatterns })
    .from(rotationAssignments)
    .innerJoin(
      rotationPatterns,
      and(eq(rotationPatterns.id, rotationAssignments.patternId), eq(rotationPatterns.orgId, rotationAssignments.orgId)),
    )
    .where(
      and(
        eq(rotationAssignments.orgId, orgId),
        eq(rotationAssignments.branchId, branchId),
        isNull(rotationAssignments.deletedAt),
        isNull(rotationPatterns.deletedAt),
        eq(rotationPatterns.active, true),
        lte(rotationAssignments.effectiveFrom, to),
        or(isNull(rotationAssignments.effectiveTo), gte(rotationAssignments.effectiveTo, from)),
      ),
    )
}

export function findEmployees(tx: Tx, orgId: string, ids: string[]) {
  return tx
    .select({ id: employees.id, name: employees.name, branchId: employees.branchId, status: employees.status })
    .from(employees)
    .where(and(eq(employees.orgId, orgId), inArray(employees.id, ids), isNull(employees.deletedAt)))
}

/** Locks the employees' rows in id order — the manual shift writer's first
 *  lock, so a generation and a hand-added shift queue instead of deadlocking —
 *  and returns them as they stand. `no key update`: it excludes other writers
 *  of the roster but not a row elsewhere that merely references the person,
 *  such as a payroll line. */
export function lockEmployees(tx: Tx, orgId: string, ids: string[]) {
  return findEmployees(tx, orgId, ids).orderBy(asc(employees.id)).for('no key update')
}

/** Approved leave of people the caller has already established are this
 *  branch's: who and which dates, nothing else.
 *
 *  A leave request keeps the branch it was filed under, so `r_branch` hides
 *  the leave of someone who has since moved from their new branch manager, and
 *  they would be rostered while away. This one read runs at organisation scope
 *  (`all`, which `p_tenant` still confines to `app.org_id`), as
 *  `orgTimeZoneForCaller` does, and puts the caller's scope back before returning.
 *  Await it on its own, never beside another query on the same transaction. */
export async function approvedLeave(
  tx: Tx,
  principal: Principal,
  employeeIds: string[],
  from: string,
  to: string,
) {
  if (employeeIds.length === 0) return []
  await tx.execute(sql`select set_config('app.scope', 'all', true)`)
  const rows = await tx
    .select({
      employeeId: leaveRequests.employeeId,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
    })
    .from(leaveRequests)
    .where(
      and(
        eq(leaveRequests.orgId, principal.orgId),
        inArray(leaveRequests.employeeId, employeeIds),
        eq(leaveRequests.status, 'approved'),
        isNull(leaveRequests.deletedAt),
        lte(leaveRequests.startDate, to),
        gte(leaveRequests.endDate, from),
      ),
    )
  await tx.execute(sql`select set_config('app.scope', ${principal.scope}, true)`)
  return rows
}

/** The rotation days already used: by one of these assignments, a live shift
 *  (published, hand-edited, or moved) or one a person deleted; or by one of
 *  these people, a hand-edited or deleted shift from any assignment, so that
 *  taking someone off a pattern and putting them back does not undo what was
 *  decided. Keyed on `rotationDate`, not on where the shift sits now. Read
 *  after the drafts are removed. */
export function rotationDaysTaken(
  tx: Tx,
  orgId: string,
  assignmentIds: string[],
  employeeIds: string[],
  from: string,
  to: string,
) {
  return tx
    .select({
      assignmentId: staffSchedules.rotationAssignmentId,
      employeeId: staffSchedules.employeeId,
      source: staffSchedules.source,
      rotationDate: staffSchedules.rotationDate,
    })
    .from(staffSchedules)
    .where(
      and(
        eq(staffSchedules.orgId, orgId),
        or(
          and(
            inArray(staffSchedules.rotationAssignmentId, assignmentIds),
            or(isNull(staffSchedules.deletedAt), eq(staffSchedules.source, 'manual')),
          ),
          and(inArray(staffSchedules.employeeId, employeeIds), eq(staffSchedules.source, 'manual')),
        ),
        gte(staffSchedules.rotationDate, from),
        lte(staffSchedules.rotationDate, to),
      ),
    )
}

export interface DraftShift {
  id: string
  orgId: string
  branchId: string
  userId: string
  employeeId: string
  employeeName: string
  workDate: string
  startMinute: number
  endMinute: number
  roleLabel: string | null
  assignmentId: string
  templateId: string
}

/** Inserts drafts, leaving out any that would overlap a shift the person
 *  already has — including one the caller cannot see. The exclusion constraint
 *  is named, so no other conflict is swallowed. Returns what went in. */
export async function insertDraftShifts(tx: Tx, shifts: DraftShift[]) {
  const written: { employee_name: string; work_date: string; start_minute: number; end_minute: number }[] = []
  for (let at = 0; at < shifts.length; at += 500) {
    const values = shifts.slice(at, at + 500).map(
      (s) => sql`(${s.id}, ${s.orgId}, ${s.branchId}, ${s.userId}, ${s.userId}, ${s.employeeId}, ${s.employeeName},
        ${s.workDate}::date, ${s.startMinute}, ${s.endMinute}, ${s.roleLabel}, 'rotation', ${s.assignmentId}, ${s.templateId},
        ${s.workDate}::date)`,
    )
    const rows = await tx.execute(sql`
      insert into staff_schedules
        (id, org_id, branch_id, created_by, updated_by, employee_id, employee_name,
         work_date, start_minute, end_minute, role_label, source, rotation_assignment_id, shift_template_id,
         rotation_date)
      values ${sql.join(values, sql`, `)}
      on conflict on constraint staff_schedules_no_overlap do nothing
      returning employee_name, work_date::text as work_date, start_minute, end_minute
    `)
    written.push(...(rows as unknown as typeof written))
  }
  return written
}
