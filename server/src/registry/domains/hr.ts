/** HR: employees, payroll, timesheets, leave and training.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import type { Tx } from '../../db/tenant'
import * as s from '../../db/schema'
import { sumLiveLinesByRun } from '../../modules/payroll/payroll.repository'
import { count, dateUS, meta, sarString } from '../../present'
import { define, type CollectionDef, type DbRow } from '../types'

/** A draft run's listed totals are the sums of its live lines.
 *
 *  The run row's own columns stay zero until posting freezes them (the §5b
 *  rule: posting writes the column sums onto the row once). A draft that has
 *  lines therefore read 0.00 in the list of runs even though its lines added
 *  up to 4,000.00. This read-time hook fills a draft's totals from its lines
 *  (one grouped query per page, inside the caller's RLS transaction) and
 *  leaves a posted run's frozen columns untouched. The stored row is never
 *  written; a role the salary rule hides pay from still receives null,
 *  because the presenter's redaction runs after this. */
async function withDraftRunTotals(tx: Tx, rows: DbRow[]): Promise<DbRow[]> {
  const draftIds = rows.filter((row) => row.status === 'draft').map((row) => String(row.id))
  if (draftIds.length === 0) return rows
  const sums = await sumLiveLinesByRun(tx, draftIds)
  const byRun = new Map(sums.map((sum) => [String(sum.payrollRunId), sum]))
  return rows.map((row) => {
    if (row.status !== 'draft') return row
    const total = byRun.get(String(row.id))
    if (!total) return row
    return {
      ...row,
      grossHalalas: Number(total.gross),
      allowancesHalalas: Number(total.allowances),
      deductionsHalalas: Number(total.deductions),
      netHalalas: Number(total.net),
    }
  })
}

export const HR_COLLECTIONS: readonly CollectionDef[] = [
  /* ------------------------------------------------------------------- HR */
  define({
    /** Employees (vertical B) — staff who belong to a department (the existing
     *  `departments` collection) and a branch. Writable through the generic
     *  router; gated on `hr`, the dedicated HR module in the RBAC matrix (its
     *  viewers are owner, superadmin, manager, accountant and hr).
     *
     *  **Salary is sensitive.** `salaryHalalas` is presented under the exact key
     *  the `Employee salary` GLOBAL_REDACTIONS sweep nulls, and the formatted
     *  `salary` string is nulled by this collection's REDACTIONS entry, so a role
     *  the field rule hides pay from never receives either on the wire. (No
     *  role that passes the `hr` view-gate is itself in that hidden list, so on
     *  the live route this is defence in depth like F-005 — but the mechanism is
     *  proven by `tests/hr.test.ts` and fires the instant a hidden role reads a
     *  row, e.g. if employees are ever exposed under a broader module.) */
    key: 'employees',
    path: 'employees',
    table: s.employees,
    module: 'hr',
    entity: 'employee',
    search: ['employeeNumber', 'name', 'nameAr', 'title'],
    sortable: ['employeeNumber', 'name', 'status', 'hireDate', 'createdAt'],
    filterable: ['status', 'departmentId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'employeeNumber',
    writable: true,
    present: (row) => ({
      ...meta(row),
      employeeNumber: row.employeeNumber,
      name: row.name,
      nameAr: row.nameAr ?? '',
      title: row.title ?? '',
      departmentId: row.departmentId,
      hireDate: row.hireDate ? dateUS(row.hireDate) : '',
      status: row.status,
      salary: sarString(row.salaryHalalas),
      salaryHalalas: count(row.salaryHalalas),
      /* BLK-013 pack U: the linked login, if any. */
      userId: row.userId ?? null,
    }),
  }),

  define({
    /** Payroll runs (vertical B) — one calendar month. Writable through the
     *  generic router for create/edit of a *draft*; the totals are frozen from
     *  the lines by the bespoke `POST /payroll/runs/:id/post` route, and a posted
     *  run cannot be reopened or edited (§5b, enforced in the payroll writer).
     *  For a draft, the read hook `augment` sums its live lines into the
     *  presented totals, so the list of runs matches its lines before posting;
     *  the stored columns are still written only at posting.
     *  Gated on `hr`. Pay figures carry both the formatted string and raw
     *  halalas; both are nulled for a role the `Employee salary` rule hides pay
     *  from (halalas by GLOBAL_REDACTIONS, strings by this collection's
     *  REDACTIONS entry). */
    key: 'payrollRuns',
    path: 'payroll/runs',
    table: s.payrollRuns,
    module: 'hr',
    entity: 'payroll_run',
    search: ['period', 'status'],
    sortable: ['period', 'status', 'netHalalas', 'createdAt'],
    filterable: ['status', 'period'],
    defaultSort: { column: 'period', dir: 'desc' },
    writable: true,
    augment: withDraftRunTotals,
    present: (row) => ({
      ...meta(row),
      period: row.period,
      status: row.status,
      grossPay: sarString(row.grossHalalas),
      grossPayHalalas: count(row.grossHalalas),
      allowances: sarString(row.allowancesHalalas),
      allowancesHalalas: count(row.allowancesHalalas),
      deductions: sarString(row.deductionsHalalas),
      deductionsHalalas: count(row.deductionsHalalas),
      netPay: sarString(row.netHalalas),
      netPayHalalas: count(row.netHalalas),
      postedAt: row.postedAt ? new Date(row.postedAt).toISOString() : null,
    }),
  }),

  define({
    /** Payroll lines (vertical B) — one employee's pay within a run. Writable
     *  through the generic router while the run is a draft (the writer refuses a
     *  line write against a posted run); the net is computed on the server as
     *  `gross + allowances − deductions`, never sent. Gated on `hr`. Pay figures
     *  are redacted exactly as the run's are. Filter by `payrollRunId`. */
    key: 'payrollLines',
    path: 'payroll/lines',
    table: s.payrollLines,
    module: 'hr',
    entity: 'payroll_line',
    search: ['employeeName'],
    sortable: ['employeeName', 'netHalalas', 'createdAt'],
    filterable: ['payrollRunId', 'employeeId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      payrollRunId: row.payrollRunId,
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      grossPay: sarString(row.grossHalalas),
      grossPayHalalas: count(row.grossHalalas),
      allowances: sarString(row.allowancesHalalas),
      allowancesHalalas: count(row.allowancesHalalas),
      deductions: sarString(row.deductionsHalalas),
      deductionsHalalas: count(row.deductionsHalalas),
      netPay: sarString(row.netHalalas),
      netPayHalalas: count(row.netHalalas),
    }),
  }),

  define({
    /** Timesheets (vertical B) — a day's clock-in/out or worked minutes for one
     *  employee. Writable through the generic router; gated on `hr`. Worked
     *  minutes are an integer (no fractional-hour float); `hours` is the decimal
     *  presentation. Filter by `employeeId`. */
    key: 'timesheets',
    path: 'timesheets',
    table: s.timesheets,
    module: 'hr',
    entity: 'timesheet',
    search: ['employeeName'],
    sortable: ['workDate', 'employeeName', 'minutes', 'createdAt'],
    filterable: ['employeeId', 'status'],
    defaultSort: { column: 'workDate', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      workDate: dateUS(row.workDate),
      clockIn: row.clockIn ?? null,
      clockOut: row.clockOut ?? null,
      minutes: count(row.minutes),
      hours: Math.round((row.minutes / 60) * 100) / 100,
      status: row.status,
    }),
  }),

  define({
    /** Leave requests (vertical B) — a range of days an employee asks off.
     *  Writable through the generic router for submission; the approve/reject
     *  decision is the bespoke `routes/leave.ts` router, gated on the `hr` `a`
     *  grant and audited, with the approver recorded for segregation of duties.
     *  Gated on `hr`. Filter by `employeeId`. */
    key: 'leaveRequests',
    path: 'leave-requests',
    table: s.leaveRequests,
    module: 'hr',
    entity: 'leave_request',
    search: ['employeeName', 'type'],
    sortable: ['startDate', 'employeeName', 'status', 'createdAt'],
    filterable: ['employeeId', 'status', 'type'],
    defaultSort: { column: 'startDate', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      type: row.type,
      startDate: dateUS(row.startDate),
      endDate: dateUS(row.endDate),
      days: count(row.days),
      status: row.status,
      reason: row.reason ?? null,
      approverId: row.approverId ?? null,
    }),
  }),

  /* Training courses (BLK-004) — the staff course catalogue `TrainingLMS.tsx`
   * rendered as a hardcoded array whose `enrolled` head counts and `completion`
   * percentages were invented, and whose KPIs were then computed from them.
   *
   * What is presented here is only what a course row records. There is no
   * `enrolled` and no `completion` field, deliberately: both are aggregates
   * over `trainingEnrolments`, and the screen counts the roster, so neither can
   * drift from it. `durationMinutes` is recorded, because how long a course
   * takes to sit is a property of the course and nothing in the roster knows it.
   *
   * Writable through the generic router under the existing `hr` module — a flat
   * catalogue whose only moves are publish and archive, so no bespoke router. */
  define({
    key: 'trainingCourses',
    path: 'training/courses',
    table: s.trainingCourses,
    module: 'hr',
    entity: 'training_course',
    search: ['code', 'title', 'titleAr'],
    sortable: ['code', 'title', 'category', 'durationMinutes', 'status', 'createdAt'],
    filterable: ['status', 'category'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      title: row.title,
      titleAr: row.titleAr ?? null,
      category: row.category,
      durationMinutes: count(row.durationMinutes),
      status: row.status,
      publishedAt: row.publishedAt ? new Date(row.publishedAt as string | Date).toISOString() : null,
      archivedAt: row.archivedAt ? new Date(row.archivedAt as string | Date).toISOString() : null,
      notes: row.notes ?? null,
    }),
  }),

  /* Training enrolments (BLK-004) — one row per (employee, course). This is the
   * collection a course's head count and completion rate are *counted from*:
   * `enrolled` is the rows naming a course (minus the withdrawn), and
   * `completion` is how many of those are `completed`. Because the aggregate is
   * computed from these rows, it cannot disagree with them.
   *
   * `employeeName` is echoed so a roster reads without a second request — the
   * denormalised shape `timesheets`, `leaveRequests` and `payrollLines` already
   * carry — and is written from the referenced employee rather than posted.
   * There is deliberately no `courseTitle`: the screen holds the catalogue it
   * groups by, so copying the title onto every enrolment would create a second
   * owner of the text and one more thing to go stale. Filter by `courseCode` or
   * `employeeId`. Gated on `hr`. */
  define({
    key: 'trainingEnrolments',
    path: 'training/enrolments',
    table: s.trainingEnrolments,
    module: 'hr',
    entity: 'training_enrolment',
    search: ['employeeName', 'courseCode'],
    sortable: ['employeeName', 'courseCode', 'status', 'completedAt', 'createdAt'],
    filterable: ['courseCode', 'employeeId', 'status'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      courseCode: row.courseCode,
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      status: row.status,
      completedAt: row.completedAt ? new Date(row.completedAt as string | Date).toISOString() : null,
      sessionId: row.sessionId ?? null,
      attendance: row.attendance,
      notes: row.notes ?? null,
    }),
  }),
]
