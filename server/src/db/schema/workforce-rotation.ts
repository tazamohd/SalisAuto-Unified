/** Shift templates and staff rotation (`drizzle/0207`).
 *
 *  A template is a named shift; a pattern a repeating cycle of days for one
 *  branch; an assignment one employee on a pattern for a period. The generator
 *  (`modules/rotation`) turns assignments into draft `staff_schedules` rows.
 *  All four are invisible to the `own`/`assigned` scopes. Gated on
 *  `technicians`, like the roster they fill.
 *
 *  SQL only, because Drizzle cannot say them: the policies, the
 *  `UNIQUE (org_id, id)` keys, `NULLS NOT DISTINCT` on the template code index
 *  and the `rotation_assignments_no_overlap` exclusion. */
import { boolean, date, foreignKey, index, integer, pgTable, text, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { employees } from './hr'

export const shiftTemplates = pgTable('shift_templates', {
  ...tenant,
  code: varchar('code', { length: 16 }).notNull(),
  name: varchar('name', { length: 120 }).notNull(),
  nameAr: varchar('name_ar', { length: 120 }),
  startMinute: integer('start_minute').notNull(),
  endMinute: integer('end_minute').notNull(),
  breakMinutes: integer('break_minutes').notNull().default(0),
  roleLabel: varchar('role_label', { length: 80 }),
  active: boolean('active').notNull().default(true),
})

export const rotationPatterns = pgTable(
  'rotation_patterns',
  {
    ...tenant,
    name: varchar('name', { length: 120 }).notNull(),
    nameAr: varchar('name_ar', { length: 120 }),
    cycleDays: integer('cycle_days').notNull(),
    /** The date that is day 0 of the cycle. */
    anchorDate: date('anchor_date').notNull(),
    active: boolean('active').notNull().default(true),
    notes: text('notes'),
  },
  (t) => ({
    byBranch: index('rotation_patterns_branch_idx').on(t.orgId, t.branchId, t.active),
  }),
)

export const rotationPatternDays = pgTable(
  'rotation_pattern_days',
  {
    ...tenant,
    patternId: varchar('pattern_id', { length: ULID_LENGTH }).notNull(),
    dayIndex: integer('day_index').notNull(),
    /** Null is a rest day. */
    shiftTemplateId: varchar('shift_template_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    once: uniqueIndex('rotation_pattern_days_once_idx')
      .on(t.orgId, t.patternId, t.dayIndex)
      .where(sql`deleted_at is null`),
    pattern: foreignKey({
      name: 'rotation_pattern_days_pattern_fk',
      columns: [t.orgId, t.patternId],
      foreignColumns: [rotationPatterns.orgId, rotationPatterns.id],
    }).onDelete('restrict'),
    template: foreignKey({
      name: 'rotation_pattern_days_template_fk',
      columns: [t.orgId, t.shiftTemplateId],
      foreignColumns: [shiftTemplates.orgId, shiftTemplates.id],
    }).onDelete('restrict'),
  }),
)

export const rotationAssignments = pgTable(
  'rotation_assignments',
  {
    ...tenant,
    patternId: varchar('pattern_id', { length: ULID_LENGTH }).notNull(),
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    offsetDays: integer('offset_days').notNull().default(0),
    effectiveFrom: date('effective_from').notNull(),
    effectiveTo: date('effective_to'),
  },
  (t) => ({
    byPattern: index('rotation_assignments_pattern_idx').on(t.orgId, t.patternId),
    pattern: foreignKey({
      name: 'rotation_assignments_pattern_fk',
      columns: [t.orgId, t.patternId],
      foreignColumns: [rotationPatterns.orgId, rotationPatterns.id],
    }).onDelete('restrict'),
    employee: foreignKey({
      name: 'rotation_assignments_employee_fk',
      columns: [t.orgId, t.employeeId],
      foreignColumns: [employees.orgId, employees.id],
    }).onDelete('restrict'),
  }),
)
