/** BLK-013 pack U: staff scheduling and performance reviews.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { meta } from '../../present'
import { minuteLabel, presentPerformanceReview } from '../present'
import { define, type CollectionDef } from '../types'

export const STAFF_REVIEW_COLLECTIONS: readonly CollectionDef[] = [
  /* ── BLK-013 pack U: staff scheduling & reviews ── */

  /* Staff schedules — one shift per row, the roster `StaffScheduling.tsx`
   * reads a day at a time (`?filter[workDate]=YYYY-MM-DD`). Gated on the
   * existing `technicians` module: owner, manager and test schedule
   * (`vcedax`), hr too (`vcedx`), and the floor roles read. A manager's
   * `branch` scope confines them to their own branch's roster by RLS, which is
   * "a branch manager edits their branch" with no code of its own. A
   * technician (`own` scope) reads only *published* shifts — `r_published` in
   * `drizzle/0040`.
   *
   * `startTime`/`endTime` are formatted here from the stored minutes;
   * `overnight` says the end falls on the next day, so `22:00 – 06:00` is not
   * read as a shift that ends before it starts. */
  define({
    key: 'staffSchedules',
    path: 'staff-schedules',
    table: s.staffSchedules,
    module: 'technicians',
    entity: 'staff_schedule',
    search: ['employeeName', 'roleLabel', 'bay'],
    sortable: ['workDate', 'startMinute', 'employeeName', 'createdAt'],
    filterable: ['workDate', 'employeeId', 'published'],
    defaultSort: { column: 'workDate', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      /* ISO, not `dateUS`: the day picker holds a `YYYY-MM-DD`, sends it as
       * `filter[workDate]`, and compares rows against it — a display string
       * here would be one more format to parse back. */
      workDate: String(row.workDate),
      startMinute: row.startMinute,
      endMinute: row.endMinute,
      startTime: minuteLabel(row.startMinute),
      endTime: minuteLabel(row.endMinute),
      overnight: row.endMinute > 1440,
      roleLabel: row.roleLabel ?? null,
      bay: row.bay ?? null,
      published: row.published,
      publishedAt: row.publishedAt ? new Date(row.publishedAt as string | Date).toISOString() : null,
      notes: row.notes ?? null,
    }),
  }),

  /* The criteria a review is rated against — organisation configuration,
   * org-wide (the writer stores `branchId` NULL, so every branch reads the same
   * list). Under `hr`: owner and hr write, manager, accountant and superadmin
   * read. Nothing is provisioned for a new tenant; the demo seed adds four. */
  define({
    key: 'performanceCriteria',
    path: 'performance/criteria',
    table: s.performanceCriteria,
    module: 'hr',
    entity: 'performance_criterion',
    search: ['code', 'label', 'labelAr'],
    sortable: ['sort', 'code', 'createdAt'],
    filterable: ['active'],
    defaultSort: { column: 'sort', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      code: row.code,
      label: row.label,
      labelAr: row.labelAr ?? null,
      description: row.description ?? null,
      sort: row.sort,
      active: row.active,
    }),
  }),

  /* Performance reviews under the new `performance` module (owner, hr and test
   * everything; manager `vce`; nobody else). The two moves — submit and
   * acknowledge — are `routes/performance-reviews.ts`, never a PATCH. The
   * employee reviewed reads their own through `GET /performance-reviews/mine`,
   * which needs no module grant; this list is the management view.
   *
   * `averageRating` is derived here from the stored ratings and never stored,
   * and is null — not 0 — while nothing is rated. `employeeUserId` is not
   * presented: it is the join the policies use, not something a screen needs. */
  define({
    key: 'performanceReviews',
    path: 'performance-reviews',
    table: s.performanceReviews,
    module: 'performance',
    entity: 'performance_review',
    search: ['employeeName', 'reviewerName'],
    sortable: ['periodEnd', 'employeeName', 'status', 'createdAt'],
    filterable: ['status', 'employeeId', 'reviewerId'],
    defaultSort: { column: 'periodEnd', dir: 'desc' },
    writable: true,
    present: (row) => presentPerformanceReview(row),
  }),

  /* ── end pack U ── */
]
