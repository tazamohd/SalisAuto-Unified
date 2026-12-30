/** HR and payroll: technicians, employees, payroll, timesheets, leave,
 *  training, time clock, scheduling, performance reviews and commissions. */
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import type { TechnicianSkill } from '@salis/contract'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { users } from './tenancy'
import { creditNotes, invoices } from './invoicing'
import { cannedJobs } from './jobs'
import { rotationAssignments, shiftTemplates } from './workforce-rotation'

export const technicians = pgTable(
  'technicians',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    specialty: varchar('specialty', { length: 160 }),
    /* Never written or read since LIVE-D07: a technician's workload is counted
     * from their job cards (`withOpenJobCounts`, registry/derive.ts). */
    activeJobs: integer('active_jobs').notNull().default(0),
    rating: doublePrecision('rating'),
    userId: varchar('user_id', { length: ULID_LENGTH }),
    /** What they can do, in the order written. `level` is 1 to 3, or null. */
    skills: jsonb('skills').$type<TechnicianSkill[]>().notNull().default([]),
  },
  (t) => ({
    byOrg: index('technicians_org_idx').on(t.orgId, t.branchId),
    skillsAreArray: check('technicians_skills_is_array', sql`jsonb_typeof(${t.skills}) = 'array'`),
    /* ADR-009 Tier 2 (`drizzle/0138`): the `own`/`assigned` data scope keys
     *  off this column, so the link must be same-tenant by construction. */
    user: foreignKey({
      name: 'technicians_user_fk',
      columns: [t.orgId, t.userId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
  }),
)

/** Employees — a member of staff who belongs to a department (the existing
 *  `departments` collection) and a branch. **Salary is sensitive**: the
 *  `Employee salary` field rule hides `salaryHalalas` from the roles it names,
 *  and the server nulls it on the way out (`GLOBAL_REDACTIONS`). Money is integer
 *  halalas. Gated on `hr`. */
export const employees = pgTable(
  'employees',
  {
    ...tenant,
    employeeNumber: varchar('employee_number', { length: 40 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    title: varchar('title', { length: 160 }),
    departmentId: varchar('department_id', { length: ULID_LENGTH }),
    hireDate: date('hire_date'),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    salaryHalalas: money('salary_halalas').notNull().default(0),
    /** The login this employee signs in with, if any (BLK-013 pack U,
     *  `drizzle/0040`). What lets a performance review refuse self-review and
     *  lets an employee read their own reviews. Nullable — most employees have
     *  no login — unique per org when set, and a composite FK to
     *  `users (org_id, id)` so a link is same-tenant by construction. */
    userId: varchar('user_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('employees_org_number_idx').on(t.orgId, t.employeeNumber),
    /* BLK-013 pack U: one employee per login per org (`drizzle/0040`). */
    oneEmployeePerUser: uniqueIndex('employees_org_user_idx')
      .on(t.orgId, t.userId)
      .where(sql`${t.userId} is not null and ${t.deletedAt} is null`),
    /* `id` is already the primary key, so this adds no uniqueness. It exists to
     * be a legal foreign-key *target*: `training_enrolments` references
     * `(org_id, id)` rather than `(id)` alone (BLK-004,
     * `drizzle/0026_training_lms.sql`), which makes that reference same-tenant
     * by construction — `org_id` is part of the key, so no row can point at
     * another organization's employee whatever a writer does. Postgres accepts
     * only a constraint as an FK target, which is why this is declared here and
     * created as `ALTER TABLE ... ADD CONSTRAINT` in the migration. */
    orgScopedId: uniqueIndex('employees_org_id_key').on(t.orgId, t.id),
    byOrg: index('employees_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Payroll runs — one calendar month. The totals (gross, allowances,
 *  deductions, net) are the column sums of the run's lines, computed by the
 *  server and **frozen when the run is posted**. A posted run cannot be reopened
 *  or edited (§5b invariant); the transition is the bespoke `/payroll/runs/:id/
 *  post` route. Money is integer halalas. Gated on `hr`. */
export const payrollRuns = pgTable(
  'payroll_runs',
  {
    ...tenant,
    /** `YYYY-MM`. */
    period: varchar('period', { length: 7 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    grossHalalas: money('gross_halalas').notNull().default(0),
    allowancesHalalas: money('allowances_halalas').notNull().default(0),
    deductionsHalalas: money('deductions_halalas').notNull().default(0),
    netHalalas: money('net_halalas').notNull().default(0),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    postedBy: varchar('posted_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    periodPerOrg: uniqueIndex('payroll_runs_org_period_idx').on(t.orgId, t.period),
    byOrg: index('payroll_runs_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `payroll_lines.payroll_run_id`. */
    orgScopedId: uniqueIndex('payroll_runs_org_id_key').on(t.orgId, t.id),
  }),
)

/** Payroll lines — one employee's pay within a run. The net is computed by the
 *  server as `gross + allowances − deductions`, never sent by the client. Money
 *  is integer halalas; the run's totals are these summed. Gated on `hr`. */
export const payrollLines = pgTable(
  'payroll_lines',
  {
    ...tenant,
    payrollRunId: varchar('payroll_run_id', { length: ULID_LENGTH }).notNull(),
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    grossHalalas: money('gross_halalas').notNull().default(0),
    allowancesHalalas: money('allowances_halalas').notNull().default(0),
    deductionsHalalas: money('deductions_halalas').notNull().default(0),
    netHalalas: money('net_halalas').notNull().default(0),
  },
  (t) => ({
    byRun: index('payroll_lines_run_idx').on(t.orgId, t.payrollRunId),
    /* ADR-009 Tier 1 (`drizzle/0137`): a posted run's totals are frozen from
     *  these lines, and each pays one of this organization's employees. */
    run: foreignKey({
      name: 'payroll_lines_run_fk',
      columns: [t.orgId, t.payrollRunId],
      foreignColumns: [payrollRuns.orgId, payrollRuns.id],
    }).onDelete('restrict'),
    employee: foreignKey({
      name: 'payroll_lines_employee_fk',
      columns: [t.orgId, t.employeeId],
      foreignColumns: [employees.orgId, employees.id],
    }).onDelete('restrict'),
  }),
)

/** Timesheets — a day's clock-in/out or worked minutes for one employee. Worked
 *  minutes are stored as an integer, so no fractional-hour float. Gated on
 *  `hr`. */
export const timesheets = pgTable(
  'timesheets',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    workDate: date('work_date').notNull(),
    clockIn: varchar('clock_in', { length: 5 }),
    clockOut: varchar('clock_out', { length: 5 }),
    minutes: integer('minutes').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('submitted'),
  },
  (t) => ({
    byEmployee: index('timesheets_employee_idx').on(t.orgId, t.employeeId, t.workDate),
    /* ADR-009 Tier 2 (`drizzle/0138`): whose hours a row records. */
    employee: foreignKey({
      name: 'timesheets_employee_fk',
      columns: [t.orgId, t.employeeId],
      foreignColumns: [employees.orgId, employees.id],
    }).onDelete('restrict'),
  }),
)

/** Leave requests — a range of days an employee asks off. The approval (approve
 *  / reject) is the bespoke router, gated on the `hr` `a` grant and audited; the
 *  approver is recorded for segregation of duties. Gated on `hr`. */
export const leaveRequests = pgTable(
  'leave_requests',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    type: varchar('type', { length: 24 }).notNull().default('annual'),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    days: integer('days').notNull().default(1),
    status: varchar('status', { length: 16 }).notNull().default('submitted'),
    reason: text('reason'),
    approverId: varchar('approver_id', { length: ULID_LENGTH }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => ({
    byEmployee: index('leave_requests_employee_idx').on(t.orgId, t.employeeId, t.status),
    /* ADR-009 Tier 2 (`drizzle/0138`): whose leave this is, and who decided
     *  it — the approver link is what makes the duties separable. */
    employee: foreignKey({
      name: 'leave_requests_employee_fk',
      columns: [t.orgId, t.employeeId],
      foreignColumns: [employees.orgId, employees.id],
    }).onDelete('restrict'),
    approver: foreignKey({
      name: 'leave_requests_approver_fk',
      columns: [t.orgId, t.approverId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
  }),
)

/** Training courses (BLK-004) — the staff course catalogue `TrainingLMS.tsx`
 *  rendered as a hardcoded eight-row array in which every `enrolled` head count
 *  and every `completion` percentage was invented, and from which it then
 *  computed its KPIs.
 *
 *  This table records only what is a property of the *course*: code, title,
 *  subject, how long it takes to sit, and where it is in its publish/archive
 *  lifecycle. It carries **no head count and no completion percentage** — both
 *  are aggregates over `training_enrolments`, so a column here would be a
 *  second, drifting answer to a question the roster already answers, and would
 *  be wrong the moment anyone enrolled or finished.
 *
 *  `duration_minutes` is the one recorded number, and correctly so: nothing in
 *  the roster knows how long a course takes. Zero means "not stated", which the
 *  screen renders as a dash rather than `0 hrs`. `published_at`/`archived_at`
 *  are derived from the status transition in `writers.ts`, never posted.
 *  Gated on `hr`. */
export const trainingCourses = pgTable(
  'training_courses',
  {
    ...tenant,
    /** `TRN-0001` — the catalogue code, and what `training_enrolments`
     *  references. */
    code: varchar('code', { length: 16 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    titleAr: varchar('title_ar', { length: 200 }),
    /** `safety` · `technical` · `customer_service` · `compliance`. */
    category: varchar('category', { length: 24 }).notNull().default('safety'),
    durationMinutes: integer('duration_minutes').notNull().default(0),
    /** `draft` · `active` · `archived` — the course's own lifecycle, and
     *  nothing about how full or how complete it is. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('training_courses_org_code_idx').on(t.orgId, t.code),
    byOrg: index('training_courses_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Training enrolments (BLK-004) — one row per (employee, course). This is the
 *  table that makes a course's head count and completion rate *derived*: the
 *  count is the enrolments naming a course, and the completion is how many of
 *  them reached `completed`. Neither number is stored anywhere, so neither can
 *  drift from the roster it describes.
 *
 *  Both references are composite in `drizzle/0026_training_lms.sql` —
 *  `(org_id, course_code)` → `training_courses (org_id, code)` and
 *  `(org_id, employee_id)` → `employees (org_id, id)` — so each is same-tenant
 *  by construction rather than by a writer remembering to check.
 *  `employee_name` is read from the referenced employee at enrolment, the
 *  denormalised shape `timesheets`/`leave_requests` already carry.
 *  `completed_at` is derived from the status transition and cleared when the
 *  enrolment moves back out of `completed`. `withdrawn` is a state rather than
 *  a deletion, and is excluded from both the head count and the completion
 *  denominator. Gated on `hr`. */
export const trainingEnrolments = pgTable(
  'training_enrolments',
  {
    ...tenant,
    courseCode: varchar('course_code', { length: 16 }).notNull(),
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    /** `enrolled` · `in_progress` · `completed` · `withdrawn`. */
    status: varchar('status', { length: 16 }).notNull().default('enrolled'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    /** The training session this enrolment is booked on (0211). */
    sessionId: varchar('session_id', { length: ULID_LENGTH }),
    /** `pending` · `attended` · `absent` · `excused`, for that session. */
    attendance: varchar('attendance', { length: 12 }).notNull().default('pending'),
    notes: text('notes'),
  },
  (t) => ({
    bySession: index('training_enrolments_session_idx')
      .on(t.orgId, t.sessionId)
      .where(sql`${t.sessionId} is not null and ${t.deletedAt} is null`),
    /* One live enrolment per employee per course: a head count derived from the
     * roster is only trustworthy if the roster cannot hold the same person
     * twice. Partial, so a soft-deleted enrolment does not block a new one. */
    oncePerEmployee: uniqueIndex('training_enrolments_org_course_employee_idx')
      .on(t.orgId, t.courseCode, t.employeeId)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('training_enrolments_org_idx').on(t.orgId, t.branchId, t.status),
    byEmployee: index('training_enrolments_employee_idx').on(t.orgId, t.employeeId),
  }),
)

/* ── BLK-013 pack T: time & attendance ── */

/** The raw punch ledger behind the technician Time Clock / Attendance screens
 *  (`drizzle/0039_time_clock.sql`, which carries the long-form reasoning).
 *
 *  Deliberately NOT `timesheets`: that table is HR's approved, per-day record —
 *  `employee_id` (no link from employees to technicians or users exists),
 *  'HH:MM' strings on a `work_date`, a PATCH-editable approval lifecycle, and
 *  an `hr` gate with no own-scope policy. A punch needs a server timestamp, an
 *  open state, breaks, shifts across midnight and an own-scope read.
 *
 *  Every time here comes from the database's `now()` (`routes/time-clock.ts`),
 *  never from a request body; only an audited manager correction writes
 *  another value, and it keeps the first-recorded times in `original*`.
 *
 *  `(org_id, technician_id)` references `technicians (org_id, id)` through the
 *  `technicians_org_id_key` unique constraint that lives in the migration only
 *  — the existing `technicians` pgTable above is not edited for it. `userId`
 *  is the punching principal and the own-scope anchor (`r_own`); it carries no
 *  foreign key because it is the verified token's subject. */
export const timeClockEntries = pgTable(
  'time_clock_entries',
  {
    ...tenant,
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    /** Read from the technician row at clock-in, never posted. */
    technicianName: varchar('technician_name', { length: 200 }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    /** The clock-in's local date in the policy time zone; a shift crossing
     *  midnight counts on the day it started. Recomputed on correction. */
    workDate: date('work_date').notNull(),
    clockInAt: timestamp('clock_in_at', { withTimezone: true }).notNull(),
    clockOutAt: timestamp('clock_out_at', { withTimezone: true }),
    /** Non-null exactly while `status = 'on_break'` (a CHECK pins it). */
    breakStartedAt: timestamp('break_started_at', { withTimezone: true }),
    breakMinutes: integer('break_minutes').notNull().default(0),
    /** Null while the shift is open; computed at clock-out and on correction. */
    workedMinutes: integer('worked_minutes'),
    status: varchar('status', { length: 16 }).notNull().default('open'),
    note: text('note'),
    correctedAt: timestamp('corrected_at', { withTimezone: true }),
    correctedBy: varchar('corrected_by', { length: ULID_LENGTH }),
    correctionReason: text('correction_reason'),
    correctionCount: integer('correction_count').notNull().default(0),
    /** Captured on the FIRST correction only, so the punch as originally
     *  recorded survives any number of later corrections. */
    originalClockInAt: timestamp('original_clock_in_at', { withTimezone: true }),
    originalClockOutAt: timestamp('original_clock_out_at', { withTimezone: true }),
    /* ── CC-05: location and biometric evidence, recorded at punch time only ── */
    latMicro: integer('lat_micro'),
    lngMicro: integer('lng_micro'),
    accuracyM: integer('accuracy_m'),
    locationStatus: varchar('location_status', { length: 16 }),
    outsideReason: text('outside_reason'),
    biometricVerified: boolean('biometric_verified'),
    /** The verified authenticator's credential id (base64url). No biometric
     *  data is ever stored. */
    biometricCredentialId: text('biometric_credential_id'),
    /** The clock-out punch's own evidence, so a shift's two GPS-stamped
     *  boundaries are each recorded at their own instant. */
    clockOutLatMicro: integer('clock_out_lat_micro'),
    clockOutLngMicro: integer('clock_out_lng_micro'),
    clockOutAccuracyM: integer('clock_out_accuracy_m'),
    clockOutLocationStatus: varchar('clock_out_location_status', { length: 16 }),
    clockOutOutsideReason: text('clock_out_outside_reason'),
    clockOutBiometricVerified: boolean('clock_out_biometric_verified'),
    clockOutBiometricCredentialId: text('clock_out_biometric_credential_id'),
    approvalStatus: varchar('approval_status', { length: 16 }).notNull().default('none'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvalReason: text('approval_reason'),
    /* ── end CC-05 ── */
  },
  (t) => ({
    /* The "one open shift per technician" rule, enforced by the index so two
     * simultaneous clock-ins cannot both win. */
    oneOpen: uniqueIndex('time_clock_entries_one_open_idx')
      .on(t.orgId, t.technicianId)
      .where(sql`${t.status} in ('open','on_break') and ${t.deletedAt} is null`),
    byOrg: index('time_clock_entries_org_idx').on(t.orgId, t.branchId, t.workDate),
    byTech: index('time_clock_entries_tech_idx').on(t.orgId, t.technicianId, t.clockInAt),
    byUser: index('time_clock_entries_user_idx').on(t.orgId, t.userId),
  }),
)

/** The org's attendance policy: every business number the attendance summary
 *  uses. No row means `TIME_CLOCK_POLICY_DEFAULTS` (packages/contract) apply
 *  and the API reports `configured: false`. Lateness and overtime stay
 *  uncomputed until `shiftStartMinute` / `standardDayMinutes` are set — no
 *  labour-law figure is hardcoded. Org-level only (`branch_id IS NULL` CHECK). */
export const timeClockPolicies = pgTable(
  'time_clock_policies',
  {
    ...tenant,
    timeZone: varchar('time_zone', { length: 64 }).notNull().default('Asia/Riyadh'),
    /** 0 = Sunday … 6 = Saturday. */
    weekStartsOn: smallint('week_starts_on').notNull().default(0),
    shiftStartMinute: integer('shift_start_minute'),
    lateGraceMinutes: integer('late_grace_minutes').notNull().default(0),
    standardDayMinutes: integer('standard_day_minutes'),
    paidBreaks: boolean('paid_breaks').notNull().default(false),
    /** An open shift older than this is flagged "needs correction" — never
     *  auto-closed, which would invent a clock-out time. */
    maxShiftMinutes: integer('max_shift_minutes').notNull().default(960),
  },
  (t) => ({
    perOrg: uniqueIndex('time_clock_policies_org_idx').on(t.orgId).where(sql`${t.deletedAt} is null`),
  }),
)

/** The fields a technician maintains about themselves — a phone and an
 *  emergency contact, nothing else. The whitelist in
 *  `technicianProfileSelfUpdate` is the security boundary; name, specialty and
 *  rating stay on `technicians`. Same migration-only FK to technicians. */
export const technicianProfiles = pgTable(
  'technician_profiles',
  {
    ...tenant,
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    phone: varchar('phone', { length: 32 }),
    emergencyContactName: varchar('emergency_contact_name', { length: 200 }),
    emergencyContactPhone: varchar('emergency_contact_phone', { length: 32 }),
  },
  (t) => ({
    perTech: uniqueIndex('technician_profiles_org_technician_idx')
      .on(t.orgId, t.technicianId)
      .where(sql`${t.deletedAt} is null`),
    byUser: index('technician_profiles_user_idx').on(t.orgId, t.userId),
  }),
)
/* ── end pack T ── */

/* ── BLK-013 pack U: staff scheduling & reviews ── */

/** One shift on the roster (`drizzle/0040_staff_scheduling_reviews.sql`).
 *
 *  `workDate` plus `startMinute`/`endMinute`, minutes from that day's midnight;
 *  an overnight shift carries `endMinute` past 1440 (at most 24 hours after its
 *  start). Two shifts for one employee may touch but never overlap — the writer
 *  checks it under the caller's RLS and names the clash, and the migration's
 *  `EXCLUDE USING gist` constraint (`staff_schedules_no_overlap`) holds it across
 *  branches the caller cannot see.
 *
 *  Lives only in SQL, deliberately: the exclusion constraint, the CHECKs
 *  (`branch_required`, `start_in_day`, `end_after_start`, `published_at`), the
 *  two generated `starts_at`/`ends_at` columns the exclusion ranges over (never
 *  written, so never declared here — an insert through Drizzle leaves them to
 *  the database), and the `r_published` policy that hides draft shifts from the
 *  `own`/`assigned` scopes. `branchId` is required and set by the writer from
 *  the employee's branch. Gated on `technicians`. */
export const staffSchedules = pgTable(
  'staff_schedules',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    workDate: date('work_date').notNull(),
    startMinute: integer('start_minute').notNull(),
    endMinute: integer('end_minute').notNull(),
    roleLabel: varchar('role_label', { length: 80 }),
    bay: varchar('bay', { length: 32 }),
    published: boolean('published').notNull().default(false),
    /** Derived from `published` by the writer; the CHECK keeps them in step. */
    publishedAt: timestamp('published_at', { withTimezone: true }),
    publishedBy: varchar('published_by', { length: ULID_LENGTH }),
    notes: text('notes'),
    /** `rotation` for a generated shift, `manual` otherwise — and a generated
     *  one becomes `manual` once a person changes or deletes it (`drizzle/0209`). */
    source: varchar('source', { length: 12 }).notNull().default('manual'),
    rotationAssignmentId: varchar('rotation_assignment_id', { length: ULID_LENGTH }),
    shiftTemplateId: varchar('shift_template_id', { length: ULID_LENGTH }),
    /** The day of the rotation this shift was generated for. Set by the
     *  generator and never changed, so it outlives a move of `workDate`. */
    rotationDate: date('rotation_date'),
  },
  (t) => ({
    byDay: index('staff_schedules_org_day_idx').on(t.orgId, t.branchId, t.workDate),
    byEmployee: index('staff_schedules_employee_idx').on(t.orgId, t.employeeId, t.workDate),
    rotationDrafts: index('staff_schedules_rotation_draft_idx')
      .on(t.orgId, t.branchId, t.workDate)
      .where(sql`source = 'rotation' and not published and deleted_at is null`),
    rotationDay: uniqueIndex('staff_schedules_rotation_day_idx')
      .on(t.orgId, t.rotationAssignmentId, t.rotationDate)
      .where(sql`deleted_at is null`),
    rotationDateLinked: check(
      'staff_schedules_rotation_date_linked',
      sql`(${t.rotationAssignmentId} is null) = (${t.rotationDate} is null)`,
    ),
    rotationAssignment: foreignKey({
      name: 'staff_schedules_rotation_assignment_fk',
      columns: [t.orgId, t.rotationAssignmentId],
      foreignColumns: [rotationAssignments.orgId, rotationAssignments.id],
    }).onDelete('restrict'),
    shiftTemplate: foreignKey({
      name: 'staff_schedules_shift_template_fk',
      columns: [t.orgId, t.shiftTemplateId],
      foreignColumns: [shiftTemplates.orgId, shiftTemplates.id],
    }).onDelete('restrict'),
    sourceKnown: check('staff_schedules_source_known', sql`${t.source} in ('manual','rotation')`),
    rotationLinked: check(
      'staff_schedules_rotation_linked',
      sql`${t.source} = 'manual' or ${t.rotationAssignmentId} is not null`,
    ),
  }),
)

/** What a performance review rates — organisation configuration, not a list in
 *  the source. `code` is the jsonb key a rating is stored under
 *  (`^[A-Z][A-Z0-9_]{0,23}$`, a CHECK in SQL). Retired with `active = false`
 *  rather than deleted, which is why the code index is not partial. Org-wide:
 *  the writer stores `branchId` NULL. Gated on `hr`. */
export const performanceCriteria = pgTable(
  'performance_criteria',
  {
    ...tenant,
    code: varchar('code', { length: 24 }).notNull(),
    label: varchar('label', { length: 120 }).notNull(),
    labelAr: varchar('label_ar', { length: 120 }),
    description: text('description'),
    sort: integer('sort').notNull().default(0),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({
    codePerOrg: uniqueIndex('performance_criteria_org_code_idx').on(t.orgId, t.code),
  }),
)

/** One review of one employee for one period.
 *
 *  `ratings` is `{criterionCode: 1..5}`; the SQL function
 *  `performance_ratings_valid` backs a CHECK that every value is an integer from
 *  1 to 5. `status` is draft → submitted → acknowledged, moved only by the two
 *  actions in `routes/performance-reviews.ts`. `employeeUserId` copies the
 *  employee's login and is what the self-review CHECK and the
 *  `r_subject_draft` policy (nobody reads a draft about themselves) compare;
 *  the `employees_user_link_to_reviews` trigger (drizzle/0040) re-copies it
 *  onto open reviews whenever `employees.user_id` changes.
 *  Both the CHECKs and that policy live only in SQL. Gated on `performance`. */
export const performanceReviews = pgTable(
  'performance_reviews',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    employeeUserId: varchar('employee_user_id', { length: ULID_LENGTH }),
    reviewerId: varchar('reviewer_id', { length: ULID_LENGTH }).notNull(),
    reviewerName: varchar('reviewer_name', { length: 200 }).notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    ratings: jsonb('ratings').$type<Record<string, number>>().notNull().default({}),
    comments: text('comments'),
    employeeComment: text('employee_comment'),
    /** `draft` · `submitted` · `acknowledged`. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
  },
  (t) => ({
    oncePerPeriod: uniqueIndex('performance_reviews_once_per_period_idx')
      .on(t.orgId, t.employeeId, t.periodStart, t.periodEnd)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('performance_reviews_org_idx').on(t.orgId, t.branchId, t.status),
    bySubject: index('performance_reviews_subject_idx').on(t.orgId, t.employeeUserId),
  }),
)
/* ── end pack U ── */

/* ── CC-07: technician and advisor commissions ── */

/** A commission rule. `scope` says which invoices qualify (`role` = every
 *  issued invoice, `service` = the invoice's job card service, `canned_job` =
 *  the invoice line's canned-job provenance); `earnerRole` says who earns
 *  (technician or advisor), and `employeeId` may pin a specific employee.
 *  `type`/`rateBps`/`fixedHalalas` decide the amount; `base` decides what it is
 *  a percentage of; `trigger` is the invoice state the garage chose. Gated on
 *  `hr`; written by `routes/commissions.ts`. */
export const commissionRules = pgTable(
  'commission_rules',
  {
    ...tenant,
    name: varchar('name', { length: 160 }).notNull(),
    earnerRole: varchar('earner_role', { length: 16 }).notNull(),
    scope: varchar('scope', { length: 16 }).notNull(),
    service: varchar('service', { length: 32 }),
    cannedJobId: varchar('canned_job_id', { length: ULID_LENGTH }),
    employeeId: varchar('employee_id', { length: ULID_LENGTH }),
    type: varchar('type', { length: 16 }).notNull(),
    /** Basis points for a percentage rule (`1000` = 10 %). */
    rateBps: integer('rate_bps'),
    fixedHalalas: money('fixed_halalas'),
    base: varchar('base', { length: 16 }).notNull(),
    trigger: varchar('trigger', { length: 16 }).notNull().default('paid'),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `canned_job_id`. */
    cannedJob: foreignKey({
      name: 'commission_rules_canned_job_fk',
      columns: [t.orgId, t.cannedJobId],
      foreignColumns: [cannedJobs.orgId, cannedJobs.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose commission the rule earns.
     *  A single-column key until `0189`. */
    employee: foreignKey({
      name: 'commission_rules_employee_fk',
      columns: [t.orgId, t.employeeId],
      foreignColumns: [employees.orgId, employees.id],
    }).onDelete('restrict'),
    byOrg: index('commission_rules_org_idx').on(t.orgId, t.active),
    byCannedJob: index('commission_rules_canned_job_idx').on(t.orgId, t.cannedJobId),
    byEmployee: index('commission_rules_employee_idx').on(t.orgId, t.employeeId),
    /* ADR-009 (`drizzle/0188`): a legal target for `commission_lines`'
     *  composite key. `id` is already the primary key, so this adds an index
     *  and no new uniqueness. */
    orgScopedId: uniqueIndex('commission_rules_org_id_key').on(t.orgId, t.id),
  }),
)

/** A derived commission line. Accruals are positive, reversals negative
 *  (`status: 'reversed'`, with `creditNoteId` and `reversesLineId` set). One
 *  live accrual per (invoice, rule, trigger) is held by a partial unique index
 *  in SQL. Server-derived, read-only through the generic router. */
export const commissionLines = pgTable(
  'commission_lines',
  {
    ...tenant,
    commissionRuleId: varchar('commission_rule_id', { length: ULID_LENGTH }).notNull(),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH }),
    reversesLineId: varchar('reverses_line_id', { length: ULID_LENGTH }),
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    period: varchar('period', { length: 7 }).notNull(),
    baseKind: varchar('base_kind', { length: 16 }).notNull(),
    baseAmountHalalas: money('base_amount_halalas').notNull(),
    type: varchar('type', { length: 16 }).notNull(),
    rateBps: integer('rate_bps'),
    fixedHalalas: money('fixed_halalas'),
    amountHalalas: money('amount_halalas').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('accrued'),
    trigger: varchar('trigger', { length: 16 }).notNull(),
    earnedAt: timestamp('earned_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byInvoice: index('commission_lines_invoice_idx').on(t.orgId, t.invoiceId),
    byEmployeePeriod: index('commission_lines_employee_period_idx').on(t.orgId, t.employeeId, t.period),
    byRule: index('commission_lines_rule_idx').on(t.orgId, t.commissionRuleId),
    /* ADR-009 Tier 1 (`drizzle/0188`): every reference on a commission line
     *  carries money — the rule supplies the rate, the invoice the base, the
     *  employee is who is owed. Each was a single-column key until `0188`,
     *  which accepts another tenant's id (foreign-key checks run as the table
     *  owner and ignore RLS); the composite shape is same-tenant by
     *  construction. */
    orgScopedId: uniqueIndex('commission_lines_org_id_key').on(t.orgId, t.id),
    rule: foreignKey({
      name: 'commission_lines_commission_rule_fk',
      columns: [t.orgId, t.commissionRuleId],
      foreignColumns: [commissionRules.orgId, commissionRules.id],
    }).onDelete('restrict'),
    invoice: foreignKey({
      name: 'commission_lines_invoice_fk',
      columns: [t.orgId, t.invoiceId],
      foreignColumns: [invoices.orgId, invoices.id],
    }).onDelete('restrict'),
    employee: foreignKey({
      name: 'commission_lines_employee_fk',
      columns: [t.orgId, t.employeeId],
      foreignColumns: [employees.orgId, employees.id],
    }).onDelete('restrict'),
    creditNote: foreignKey({
      name: 'commission_lines_credit_note_fk',
      columns: [t.orgId, t.creditNoteId],
      foreignColumns: [creditNotes.orgId, creditNotes.id],
    }).onDelete('restrict'),
    /* Self-reference: the line this one reverses, whose amount it negates. */
    reverses: foreignKey({
      name: 'commission_lines_reverses_line_fk',
      columns: [t.orgId, t.reversesLineId],
      foreignColumns: [t.orgId, t.id],
    }).onDelete('restrict'),
    onceAccrued: uniqueIndex('commission_lines_once_accrued_idx')
      .on(t.invoiceId, t.commissionRuleId, t.trigger)
      .where(sql`${t.status} = 'accrued' and ${t.deletedAt} is null`),
  }),
)
/* ── end CC-07 ── */

/* ── HR: employee cost breakdown (`drizzle/0182`) ── */

/** One employee's cost profile: what the monthly cost and billing rate are
 *  worked out from, besides the basic salary (`employees.salaryHalalas`) and
 *  the lines below. One live row per employee. `annualLeaveDays` null means
 *  the Labour Law default (21 days, 30 after five completed years); the
 *  monthly figures are never stored, `computeCostBreakdown` in
 *  `@salis/contract/rules` works them out on read. The nationality, leave-days
 *  and markup CHECKs are SQL only. Gated on `hr`; RLS denies the own, self and
 *  external scopes outright. */
export const employeeCostProfiles = pgTable(
  'employee_cost_profiles',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    /** `saudi` · `non_saudi`. */
    nationality: varchar('nationality', { length: 12 }).notNull().default('non_saudi'),
    annualLeaveDays: smallint('annual_leave_days'),
    overheadHalalas: money('overhead_halalas').notNull().default(0),
    /** 1000 = 10%. */
    markupBasisPoints: integer('markup_basis_points').notNull().default(0),
    notes: text('notes'),
  },
  (t) => ({
    onePerEmployee: uniqueIndex('employee_cost_profiles_org_employee_idx').on(t.orgId, t.employeeId),
    employee: foreignKey({
      name: 'employee_cost_profiles_employee_fk',
      columns: [t.orgId, t.employeeId],
      foreignColumns: [employees.orgId, employees.id],
    }).onDelete('restrict'),
  }),
)

/** The lines of an employee's cost breakdown: allowances, provisions,
 *  amortised benefits and government fees. A save replaces the whole set
 *  (the old rows are soft-deleted). `amountHalalas` is the monthly amount for
 *  `monthly`, the actual cost for `amortised` (spread over `periodMonths`),
 *  and 0 for the derived bases (`leave_provision`, `eos_provision`,
 *  `percent_of_wage`). The code, category, basis and shape CHECKs are SQL
 *  only. Gated on `hr`. */
export const employeeCostLines = pgTable(
  'employee_cost_lines',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    code: varchar('code', { length: 24 }).notNull(),
    label: varchar('label', { length: 120 }).notNull(),
    labelAr: varchar('label_ar', { length: 120 }),
    category: varchar('category', { length: 16 }).notNull(),
    basis: varchar('basis', { length: 20 }).notNull(),
    amountHalalas: money('amount_halalas').notNull().default(0),
    periodMonths: smallint('period_months'),
    rateBasisPoints: integer('rate_basis_points'),
    inWageBase: boolean('in_wage_base').notNull().default(false),
    active: boolean('active').notNull().default(true),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({
    codePerEmployee: uniqueIndex('employee_cost_lines_org_employee_code_idx')
      .on(t.orgId, t.employeeId, t.code)
      .where(sql`${t.code} <> 'CUSTOM' and ${t.deletedAt} is null`),
    byEmployee: index('employee_cost_lines_employee_idx').on(t.orgId, t.employeeId, t.sort),
    employee: foreignKey({
      name: 'employee_cost_lines_employee_fk',
      columns: [t.orgId, t.employeeId],
      foreignColumns: [employees.orgId, employees.id],
    }).onDelete('restrict'),
  }),
)
