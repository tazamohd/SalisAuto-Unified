<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/domains.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/CAPABILITY_REGISTRY.json
       - project-control/API_REGISTRY.json
       - project-control/ENTITY_REGISTRY.json
       - project-control/PERMISSION_REGISTRY.json
       - project-control/BUSINESS_RULES.json
       - project-control/MASTER_REGISTRY.json
-->

# Domain — HR and payroll

**Status:** GENERATED · **Capability:** CAP-HR · **Sources as of:** 2026-12-29

## Purpose and scope

This domain serves the objective **OBJ-CAPACITY** (Use technician capacity well). It comprises 23 screens, 171 API endpoints and 3 entities, gated by the `hr`, `technicians`, `performance`, `timeclock` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `hr:vcedax` `technicians:vcedax` `performance:vcedax` `timeclock:vcedax` |
| superadmin | platform | unlimited | `hr:v` `technicians:v` `timeclock:v` |
| manager | self | may not approve | `hr:vx` `technicians:vcedax` `performance:vce` `timeclock:vcex` |
| advisor | branch | SAR 5,000 | `technicians:v` |
| technician | own | may not approve | `technicians:v` `timeclock:vc` |
| qc | branch | may not approve | `technicians:v` |
| accountant | all | SAR 25,000 | `hr:vx` |
| hr | all | SAR 15,000 | `hr:vcedax` `technicians:vcedx` `performance:vcedax` `timeclock:vex` |
| frontdesk | branch | may not approve | `technicians:v` |
| test | all | unlimited | `hr:vcedax` `technicians:vcedax` `performance:vcedax` `timeclock:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `technicians` | 15 | yes | yes | yes | yes | — |
| `employees` | 18 | yes | yes | yes | yes | `salary_halalas` |
| `timesheets` | 16 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `technicians` | `org_id` | `organizations` | mandatory | FK |
| `technicians` | `branch_id` | `branches` | optional | **convention only** |
| `technicians` | `user_id` | `users` | optional | FK |
| `employees` | `org_id` | `organizations` | mandatory | FK |
| `employees` | `branch_id` | `branches` | optional | **convention only** |
| `employees` | `department_id` | `departments` | optional | **convention only** |
| `employees` | `user_id` | `users` | optional | **convention only** |
| `timesheets` | `org_id` | `organizations` | mandatory | FK |
| `timesheets` | `branch_id` | `branches` | optional | **convention only** |
| `timesheets` | `employee_id` | `employees` | mandatory | FK |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/certifications/documents` | hr:? | explicit | — | 1 |
| GET | `/api/v1/certifications/records` | hr:? | explicit | — | 1 |
| POST | `/api/v1/certifications/records` | hr:? | explicit | — | 1 |
| PATCH | `/api/v1/certifications/records/:id` | hr:? | explicit | — | 1 |
| GET | `/api/v1/certifications/records/:id/file` | hr:? | explicit | — | 1 |
| POST | `/api/v1/certifications/records/:id/revoke` | hr:? | explicit | — | 1 |
| GET | `/api/v1/certifications/types` | hr:? | explicit | — | 1 |
| POST | `/api/v1/certifications/types` | hr:? | explicit | — | 1 |
| PATCH | `/api/v1/certifications/types/:id` | hr:? | explicit | — | 1 |
| GET | `/api/v1/commissions/rules` | hr:v | explicit | — | 2 |
| POST | `/api/v1/commissions/rules` | hr:c | explicit | — | 2 |
| PATCH | `/api/v1/commissions/rules/:id` | hr:e | explicit | — | 2 |
| GET | `/api/v1/commissions/statement` | hr:v | explicit | — | 1 |
| GET | `/api/v1/employee-cost-breakdowns` | hr:v | explicit | — | 2 |
| GET | `/api/v1/employees` | hr:? | generated | — | 25 |
| POST | `/api/v1/employees` | hr:? | generated | — | 7 |
| DELETE | `/api/v1/employees/:id` | hr:? | generated | — | 3 |
| GET | `/api/v1/employees/:id` | hr:? | generated | — | 3 |
| PATCH | `/api/v1/employees/:id` | hr:? | generated | — | 7 |
| GET | `/api/v1/employees/:id/cost-breakdown` | hr:v | explicit | — | 2 |
| PUT | `/api/v1/employees/:id/cost-breakdown` | hr:e | explicit | — | 2 |
| GET | `/api/v1/employees/:id/history` | hr:v | explicit | — | 1 |
| POST | `/api/v1/employees/bulk-delete` | hr:? | generated | — | 3 |
| POST | `/api/v1/employees/bulk-update` | hr:? | generated | — | 3 |
| GET | `/api/v1/employees/export` | hr:? | generated | — | 3 |
| GET | `/api/v1/hr/reports/timesheet-summary` | hr:v | explicit | — | 2 |
| GET | `/api/v1/job-timer/current` | timeclock:v | explicit | — | 3 |
| POST | `/api/v1/job-timer/pause` | timeclock:c | explicit | — | 2 |
| POST | `/api/v1/job-timer/pauses/:id/approve` | timeclock:a | explicit | — | 1 |
| POST | `/api/v1/job-timer/pauses/:id/reject` | timeclock:a | explicit | — | 1 |
| GET | `/api/v1/job-timer/pauses/pending` | timeclock:a | explicit | — | 1 |
| GET | `/api/v1/job-timer/reasons` | timeclock:v | explicit | — | 1 |
| POST | `/api/v1/job-timer/resume` | timeclock:c | explicit | — | 2 |
| GET | `/api/v1/job-timer/settings` | timeclock:v | explicit | — | 1 |
| POST | `/api/v1/job-timer/start` | timeclock:c | explicit | — | 6 |
| POST | `/api/v1/job-timer/stop` | timeclock:c | explicit | — | 5 |
| GET | `/api/v1/leave-requests` | hr:? | generated | — | 7 |
| POST | `/api/v1/leave-requests` | hr:? | generated | — | 10 |
| DELETE | `/api/v1/leave-requests/:id` | hr:? | generated | — | 2 |
| GET | `/api/v1/leave-requests/:id` | hr:? | generated | — | 3 |
| PATCH | `/api/v1/leave-requests/:id` | hr:? | generated | — | 3 |
| POST | `/api/v1/leave-requests/:id/approve` | hr:a | explicit | — | 2 |
| GET | `/api/v1/leave-requests/:id/history` | hr:v | explicit | — | 1 |
| POST | `/api/v1/leave-requests/:id/reject` | hr:a | explicit | — | 2 |
| POST | `/api/v1/leave-requests/bulk-delete` | hr:? | generated | — | 2 |
| POST | `/api/v1/leave-requests/bulk-update` | hr:? | generated | — | 2 |
| GET | `/api/v1/leave-requests/export` | hr:? | generated | — | 3 |
| GET | `/api/v1/payroll/lines` | hr:? | generated | — | 4 |
| POST | `/api/v1/payroll/lines` | hr:? | generated | — | 10 |
| DELETE | `/api/v1/payroll/lines/:id` | hr:? | generated | — | 5 |
| GET | `/api/v1/payroll/lines/:id` | hr:? | generated | — | 2 |
| PATCH | `/api/v1/payroll/lines/:id` | hr:? | generated | — | 3 |
| GET | `/api/v1/payroll/lines/:id/history` | hr:v | explicit | — | 1 |
| POST | `/api/v1/payroll/lines/bulk-delete` | hr:? | generated | — | 3 |
| POST | `/api/v1/payroll/lines/bulk-update` | hr:? | generated | — | 2 |
| GET | `/api/v1/payroll/lines/export` | hr:? | generated | — | 2 |
| GET | `/api/v1/payroll/runs` | hr:? | generated | — | 4 |
| POST | `/api/v1/payroll/runs` | hr:? | generated | — | 22 |
| DELETE | `/api/v1/payroll/runs/:id` | hr:? | generated | — | 3 |
| GET | `/api/v1/payroll/runs/:id` | hr:? | generated | — | 5 |
| PATCH | `/api/v1/payroll/runs/:id` | hr:? | generated | — | 6 |
| POST | `/api/v1/payroll/runs/:id/draft` | hr:e | explicit | — | 3 |
| GET | `/api/v1/payroll/runs/:id/history` | hr:v | explicit | — | 1 |
| POST | `/api/v1/payroll/runs/:id/post` | hr:a | explicit | — | 10 |
| POST | `/api/v1/payroll/runs/bulk-delete` | hr:? | generated | — | 3 |
| POST | `/api/v1/payroll/runs/bulk-update` | hr:? | generated | — | 2 |
| GET | `/api/v1/payroll/runs/export` | hr:? | generated | — | 5 |
| GET | `/api/v1/performance-reviews` | performance:? | generated | — | 2 |
| POST | `/api/v1/performance-reviews` | performance:? | generated | — | 2 |
| DELETE | `/api/v1/performance-reviews/:id` | performance:? | generated | — | 1 |
| GET | `/api/v1/performance-reviews/:id` | performance:? | generated | — | 2 |
| PATCH | `/api/v1/performance-reviews/:id` | performance:? | generated | — | 1 |
| POST | `/api/v1/performance-reviews/:id/acknowledge` | — | explicit | — | 1 |
| GET | `/api/v1/performance-reviews/:id/history` | performance:v | explicit | — | 1 |
| POST | `/api/v1/performance-reviews/:id/submit` | performance:e | explicit | — | 1 |
| POST | `/api/v1/performance-reviews/bulk-delete` | performance:? | generated | — | 1 |
| POST | `/api/v1/performance-reviews/bulk-update` | performance:? | generated | — | 1 |
| GET | `/api/v1/performance-reviews/export` | performance:? | generated | — | 2 |
| GET | `/api/v1/performance-reviews/mine` | — | explicit | — | 2 |
| GET | `/api/v1/performance/criteria` | hr:? | generated | — | 2 |
| POST | `/api/v1/performance/criteria` | hr:? | generated | — | 1 |
| DELETE | `/api/v1/performance/criteria/:id` | hr:? | generated | — | 1 |
| GET | `/api/v1/performance/criteria/:id` | hr:? | generated | — | 1 |
| PATCH | `/api/v1/performance/criteria/:id` | hr:? | generated | — | 1 |
| GET | `/api/v1/performance/criteria/:id/history` | hr:v | explicit | — | 1 |
| POST | `/api/v1/performance/criteria/bulk-delete` | hr:? | generated | — | 1 |
| POST | `/api/v1/performance/criteria/bulk-update` | hr:? | generated | — | 1 |
| GET | `/api/v1/performance/criteria/export` | hr:? | generated | — | 1 |
| GET | `/api/v1/reports/technician-kpis/:technicianId/board` | hr:v | explicit | — | 2 |
| GET | `/api/v1/reports/technician-kpis/:technicianId/series` | hr:v | explicit | — | 1 |
| GET | `/api/v1/reports/technician-kpis/day-lengths` | technicians:v | explicit | — | 1 |
| GET | `/api/v1/reports/technician-leaderboard` | hr:v | explicit | — | 1 |
| GET | `/api/v1/rotation` | technicians:v | explicit | — | 1 |
| POST | `/api/v1/rotation-assignments` | technicians:c | explicit | — | 1 |
| DELETE | `/api/v1/rotation-assignments/:id` | technicians:d | explicit | — | 1 |
| PATCH | `/api/v1/rotation-assignments/:id` | technicians:e | explicit | — | 1 |
| POST | `/api/v1/rotation-patterns` | technicians:c | explicit | — | 1 |
| DELETE | `/api/v1/rotation-patterns/:id` | technicians:d | explicit | — | 1 |
| PATCH | `/api/v1/rotation-patterns/:id` | technicians:e | explicit | — | 1 |
| POST | `/api/v1/rotation/generate` | technicians:c | explicit | — | 1 |
| POST | `/api/v1/rotation/preview` | technicians:c | explicit | — | 1 |
| POST | `/api/v1/shift-templates` | technicians:c | explicit | — | 1 |
| DELETE | `/api/v1/shift-templates/:id` | technicians:d | explicit | — | 1 |
| PATCH | `/api/v1/shift-templates/:id` | technicians:e | explicit | — | 1 |
| GET | `/api/v1/staff-schedules` | technicians:? | generated | — | 1 |
| POST | `/api/v1/staff-schedules` | technicians:? | generated | — | 3 |
| DELETE | `/api/v1/staff-schedules/:id` | technicians:? | generated | — | 2 |
| GET | `/api/v1/staff-schedules/:id` | technicians:? | generated | — | 2 |
| PATCH | `/api/v1/staff-schedules/:id` | technicians:? | generated | — | 2 |
| GET | `/api/v1/staff-schedules/:id/history` | technicians:v | explicit | — | 1 |
| POST | `/api/v1/staff-schedules/bulk-delete` | technicians:? | generated | — | 2 |
| POST | `/api/v1/staff-schedules/bulk-update` | technicians:? | generated | — | 2 |
| GET | `/api/v1/staff-schedules/export` | technicians:? | generated | — | 2 |
| GET | `/api/v1/technicians` | technicians:? | generated | — | 14 |
| POST | `/api/v1/technicians` | technicians:? | generated | — | 7 |
| DELETE | `/api/v1/technicians/:id` | technicians:? | generated | — | 4 |
| GET | `/api/v1/technicians/:id` | technicians:? | generated | — | 4 |
| PATCH | `/api/v1/technicians/:id` | technicians:? | generated | — | 3 |
| GET | `/api/v1/technicians/:id/history` | technicians:v | explicit | — | 1 |
| PUT | `/api/v1/technicians/:id/skills` | technicians:e | explicit | — | 1 |
| POST | `/api/v1/technicians/bulk-delete` | technicians:? | generated | — | 3 |
| POST | `/api/v1/technicians/bulk-update` | technicians:? | generated | — | 2 |
| GET | `/api/v1/technicians/export` | technicians:? | generated | — | 4 |
| POST | `/api/v1/time-clock/break/end` | timeclock:c | explicit | — | 2 |
| POST | `/api/v1/time-clock/break/start` | timeclock:c | explicit | — | 2 |
| POST | `/api/v1/time-clock/clock-in` | timeclock:c | explicit | — | 7 |
| POST | `/api/v1/time-clock/clock-out` | timeclock:c | explicit | — | 4 |
| GET | `/api/v1/time-clock/current` | timeclock:v | explicit | — | 2 |
| GET | `/api/v1/time-clock/entries` | timeclock:? | generated | — | 1 |
| GET | `/api/v1/time-clock/entries/:id` | timeclock:? | generated | — | 1 |
| POST | `/api/v1/time-clock/entries/:id/correct` | timeclock:e | explicit | — | 2 |
| GET | `/api/v1/time-clock/entries/:id/history` | timeclock:v | explicit | — | 1 |
| POST | `/api/v1/time-clock/entries/:id/location-approval` | timeclock:e | explicit | — | 1 |
| POST | `/api/v1/time-clock/entries/:id/void` | timeclock:e | explicit | — | 2 |
| GET | `/api/v1/time-clock/entries/export` | timeclock:? | generated | — | 1 |
| GET | `/api/v1/time-clock/policy` | timeclock:v | explicit | — | 1 |
| GET | `/api/v1/time-clock/summary` | timeclock:v | explicit | — | 1 |
| GET | `/api/v1/timesheets` | hr:? | generated | — | 4 |
| POST | `/api/v1/timesheets` | hr:? | generated | — | 6 |
| DELETE | `/api/v1/timesheets/:id` | hr:? | generated | — | 2 |
| GET | `/api/v1/timesheets/:id` | hr:? | generated | — | 3 |
| PATCH | `/api/v1/timesheets/:id` | hr:? | generated | — | 4 |
| GET | `/api/v1/timesheets/:id/history` | hr:v | explicit | — | 1 |
| POST | `/api/v1/timesheets/bulk-delete` | hr:? | generated | — | 2 |
| POST | `/api/v1/timesheets/bulk-update` | hr:? | generated | — | 2 |
| GET | `/api/v1/timesheets/export` | hr:? | generated | — | 3 |
| GET | `/api/v1/training/courses` | hr:? | generated | — | 4 |
| POST | `/api/v1/training/courses` | hr:? | generated | — | 14 |
| DELETE | `/api/v1/training/courses/:id` | hr:? | generated | — | 11 |
| GET | `/api/v1/training/courses/:id` | hr:? | generated | — | 14 |
| PATCH | `/api/v1/training/courses/:id` | hr:? | generated | — | 15 |
| GET | `/api/v1/training/courses/:id/history` | hr:v | explicit | — | 1 |
| POST | `/api/v1/training/courses/bulk-delete` | hr:? | generated | — | 11 |
| POST | `/api/v1/training/courses/bulk-update` | hr:? | generated | — | 11 |
| GET | `/api/v1/training/courses/export` | hr:? | generated | — | 14 |
| GET | `/api/v1/training/enrolments` | hr:? | generated | — | 6 |
| POST | `/api/v1/training/enrolments` | hr:? | generated | — | 6 |
| DELETE | `/api/v1/training/enrolments/:id` | hr:? | generated | — | 4 |
| GET | `/api/v1/training/enrolments/:id` | hr:? | generated | — | 3 |
| PATCH | `/api/v1/training/enrolments/:id` | hr:? | generated | — | 5 |
| GET | `/api/v1/training/enrolments/:id/history` | hr:v | explicit | — | 1 |
| POST | `/api/v1/training/enrolments/bulk-delete` | hr:? | generated | — | 3 |
| POST | `/api/v1/training/enrolments/bulk-update` | hr:? | generated | — | 3 |
| GET | `/api/v1/training/enrolments/export` | hr:? | generated | — | 3 |
| GET | `/api/v1/training/sessions` | hr:? | explicit | — | 1 |
| POST | `/api/v1/training/sessions` | hr:? | explicit | — | 1 |
| PATCH | `/api/v1/training/sessions/:id` | hr:? | explicit | — | 1 |
| POST | `/api/v1/training/sessions/:id/enrolments` | hr:? | explicit | — | 1 |
| DELETE | `/api/v1/training/sessions/:id/enrolments/:enrolmentId` | hr:? | explicit | — | 1 |
| PATCH | `/api/v1/training/sessions/:id/enrolments/:enrolmentId` | hr:? | explicit | — | 1 |
| GET | `/api/v1/workshop/technicians/board` | technicians:v | explicit | — | 1 |

## Business rules

| ID | Rule | Kind | Enforced in |
| --- | --- | --- | --- |
| BR-HR-checkShiftFree | Is the candidate shift clear of the employee's other shifts? Every shift becomes an absolute minute range from its day, so an overnight shift on the 1st that runs to 06:00 collides with a 05:00 start on the 2nd exactly as it should. Ranges are half-open — `[start, end)` — so a shift ending at 16:00 and one starting at 16:00 *touch* and are allowed, the same bounds the database's `tsrange` exclusion constraint uses, so the rule and the constraint cannot disagree. Pure: the caller passes the employee's name for the sentence and the shifts it could read, and gets the first clash back as the 422 shape. | GUARD | `packages/contract/src/rules/hr.ts` |
| BR-HR-payrollLineNetHalalas | A payroll line's net pay: earnings plus allowances, less deductions. Every input is integer halalas, so the result is too — no rounding, no float. | HELPER | `packages/contract/src/rules/hr.ts` |
| BR-HR-sumPayrollLines | `sumPayrollLines` | HELPER | `packages/contract/src/rules/hr.ts` |
| BR-TECHNICIAN-BOARD-lateMinutes | Minutes a job waiting for a technician is past due, or null when it is not. It is due at the earlier of its booked start and the time promised to the customer; a car with neither has no due time and is never called late. | HELPER | `packages/contract/src/rules/technician-board.ts` |
| BR-TECHNICIAN-BOARD-TECHNICIAN_BOARD_STATES | What a technician is doing right now, as the technicians and bays board (BOARD-049) states it. Pure: the server reads the facts and passes them in. - `working` — a job timer is running. - `paused` — the job timer is paused: on the job, not working on it. - `on_break` — the shift is on a break. It outranks the job timer, because a person on a break is not at the car whatever the timer says. - `available` — clocked in, with no live job timer. - `on_leave` — approved leave covers today and nobody clocked in. Someone who came in anyway is described by what they are doing. - `off` — none of the above. | CONSTANT | `packages/contract/src/rules/technician-board.ts` |
| BR-TECHNICIAN-BOARD-technicianBoardState | `technicianBoardState` | HELPER | `packages/contract/src/rules/technician-board.ts` |
| BR-TECHNICIAN-KPIS-attendanceBps | *Attendance** — clocked against rostered time. attendance = attended minutes / scheduled minutes The numerator is the same clocked attendance productivity uses; the denominator is the published roster (`staff_schedules`, draft shifts excluded — an unpublished shift is not a commitment). Null when the technician has no published shift in the window, or no `employees` row linking them to one: a garage that does not roster has no attendance percentage, and inventing a denominator would invent the number. | HELPER | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-avgRatingTenths | *Rating** — the customer's rating of the visits, in tenths. rating = sum of ratings / rated jobs Customer feedback on the jobs assigned to them (1…5 stars), summed as integers and divided once. This rates the *visit*, attributed to the technician the job was assigned to; it is not an appraisal, and it is not `technicians.rating`, which is a stored number nothing computes. Null when none of their jobs has been rated — an average over no ratings is undefined, not 0.0. | HELPER | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-efficiencyBps | *Efficiency** — expected against net worked time, the brief's definition. efficiency = expected minutes of completed jobs / net minutes on them `netMinutes` is CC-01's net time, and its exact definition matters here because this is the figure that divides into it: floored whole clocked minutes less the summed minutes of the pauses whose status is `auto` or `approved`. A **pending** pause and a **rejected** pause are both working time and never enter that sum, so either pulls efficiency down — and approving a pause after the timer stopped lowers the already-stopped row's net minutes, which raises this ratio retrospectively. That is correct, not a drift: the supervisor's decision is what says whether the time was worked. `jobNetMinutes` in `rules/job-timer.ts` is the one place that sum is defined. Above 10_000 bps means the work beat its expectation. Null when no timer was ever stopped on those jobs — `net_minutes` is NULL until a stop, so there is nothing to divide by, which is exactly why this column could not exist before CC-01. | HELPER | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-EXPECTED_MINUTES_MAX | `EXPECTED_MINUTES_MAX` | CONSTANT | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-EXPECTED_MINUTES_MIN | Minutes a garage will accept as an expected duration for one job card. The upper bound is a day of clock time; a longer job is recorded as the work it is, not as one expectation nobody can read. Mirrored by the `job_cards_expected_minutes_chk` CHECK in drizzle/0106. | CONSTANT | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-FASTER_SERVICE_MIN_BPS | `FASTER_SERVICE_MIN_BPS` | CONSTANT | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-FASTER_SERVICE_MIN_JOBS | Completed jobs of one service before a technician's speed on it is worth a suggestion, and how far under the expected time it must be. | CONSTANT | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-fasterService | The service a technician finishes furthest under its expected time, or null when none has enough jobs and a wide enough margin. | HELPER | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-KPI_FORMULAS | The formulas as the API states them and the help text prints them — one source, so the screen cannot describe a different division from the one above. `expression` is deliberately not translated: it is arithmetic over named quantities, and the sentence beside it on the screen is what gets an Arabic translation. | CONSTANT | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-kpiFigures | `kpiFigures` | HELPER | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-kpiSeries | Every day of `from`..`to`, folded into day or week buckets. A day with no records is still in its bucket, as zeroes. `days` outside the range are ignored. | HELPER | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-medianMinutes | The median of a list of whole minutes, rounded half-up on an even count. A median, not a mean: one job that sat overnight because the part was late would drag a mean into a duration nobody should be held to, and the pause that made it late may well have been rejected (so it is in the net time by CC-01's rule). The median ignores it. Null for an empty list. | HELPER | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-productivityBps | *Productivity** — how much of the time the technician was at work turned into expected job time. productivity = expected minutes of completed jobs / attended minutes `attendedMinutes` is the clocked attendance from `time_clock_entries` (`worked_minutes`, which is already net of breaks), not the job timer. This is the classic "sold hours over attended hours": it falls when a technician is at the workshop without booked work against them. Null when they clocked no attendance in the window. | HELPER | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-qualityBps | *Quality** — first-time-right share. quality = (completed jobs − completed jobs with a comeback) / completed jobs Not one minus rework, and the difference is the point: rework counts *comebacks* (a job redone twice contributes two), quality counts *jobs* that came back at all (that job contributes one). A technician with few jobs each redone repeatedly scores far worse on rework than on quality, and a reader who sees both knows which it is. Always within 0…10_000 bps by construction, since `jobsWithComeback <= completedJobs`. | HELPER | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-reworkBps | *Rework** — how often work came back. rework = comeback jobs raised against their completed jobs / completed jobs A comeback is a job card whose `redoes_job_card_id` points at an earlier job card: the second visit says, as a record, which first visit it redoes. The comeback counts against the technician of the *original* job, which is the only attribution that answers "did this work hold?". Can exceed 10_000 bps when one job is redone more than once; not clamped. | HELPER | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-suggestedExpectedMinutes | The suggested expected duration for a service: the median net time of the garage's completed jobs of that service, once there are at least `SUGGESTION_MIN_SAMPLES` of them. Returns null below that sample size — the garage keeps setting the duration by hand, and the screen says how many more jobs are needed rather than offering a median of one job as if it were history. The caller passes the net minutes it read; this function never decides which jobs count. | HELPER | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-SUGGESTION_MIN_SAMPLES | How many completed jobs of the same service a garage needs before the median of their net times is offered as a suggestion. Three is the brief's number, and it is the smallest sample with a median that is not just one of two values. Below it no suggestion is produced — not a weaker one. | CONSTANT | `packages/contract/src/rules/technician-kpis.ts` |
| BR-TECHNICIAN-KPIS-technicianKpis | Applies all six formulas to one technician's summed inputs. Productivity and efficiency are withheld (null) when none of the completed jobs carries an expected duration: `expectedMinutes` would be 0, and 0% productivity is a claim about the technician rather than about the missing expectation. A garage that has not started setting durations therefore sees "—" in those two columns and the reason in the help text, which is the behaviour the old screen had for efficiency — for the same reason, now stated per row instead of brand-wide. | HELPER | `packages/contract/src/rules/technician-kpis.ts` |

## Lifecycles

### `COMMISSION_LINE_STATUS_TRANSITIONS` (commission)

**Declared transition table** — 2 states, 0 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
```

### `EMPLOYMENT_STATUS_TRANSITIONS` (hr)

**Declared transition table** — 4 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending --> active
  pending --> terminated
  active --> on_leave
  active --> terminated
  on_leave --> active
  on_leave --> terminated
```

### `PAYROLL_RUN_STATUS_TRANSITIONS` (hr)

**Declared transition table** — 2 states, 1 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> posted
```

### `TIMESHEET_STATUS_TRANSITIONS` (hr)

**Declared transition table** — 3 states, 3 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  submitted --> approved
  submitted --> rejected
  rejected --> submitted
```

### `LEAVE_STATUS_TRANSITIONS` (hr)

**Declared transition table** — 3 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  submitted --> approved
  submitted --> rejected
```

### `JOB_TIMER_STATUS_TRANSITIONS` (job-timer)

**Declared transition table** — 3 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  running --> paused
  running --> stopped
  paused --> running
  paused --> stopped
```

### `PERFORMANCE_REVIEW_STATUS_TRANSITIONS` (staff)

**Declared transition table** — 3 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> submitted
  submitted --> acknowledged
```

### `TIME_CLOCK_STATUS_TRANSITIONS` (time-clock)

**Declared transition table** — 4 states, 7 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  open --> on_break
  open --> closed
  open --> voided
  on_break --> open
  on_break --> closed
  on_break --> voided
  closed --> voided
```

### `TRAINING_COURSE_STATUS_TRANSITIONS` (training)

**Declared transition table** — 3 states, 5 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> active
  active --> draft
  active --> archived
  archived --> active
  archived --> draft
```

### `TRAINING_ENROLMENT_STATUS_TRANSITIONS` (training)

**Declared transition table** — 4 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  enrolled --> in_progress
  enrolled --> completed
  enrolled --> withdrawn
  in_progress --> completed
  in_progress --> withdrawn
  completed --> withdrawn
```

### `jobPauseStatus` (job-timer)

**State set only** — states: `auto`, `pending`, `approved`, `rejected`. No transition table is declared; legal moves are whatever the route handlers check.

### `timeClockLocationStatus` (time-clock)

**State set only** — states: `inside`, `outside`. No transition table is declared; legal moves are whatever the route handlers check.

### `timeClockApprovalStatus` (time-clock)

**State set only** — states: `none`, `pending`, `approved`, `rejected`. No transition table is declared; legal moves are whatever the route handlers check.

### `trainingSessionStatus` (training-session)

**State set only** — states: `scheduled`, `held`, `cancelled`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-HRPayroll | `/hrpayroll` | app | data-backed | yes | yes | yes | verified | yes |
| D-HRReports | `/hr-reports` | app | data-backed | yes | yes | yes | verified | yes |
| D-TechnicianKB | `/technician-kb` | app | data-backed | yes | yes | yes | verified | yes |
| D-Technicians | `/technicians` | app | data-backed | yes | yes | yes | verified | yes |
| D-TechnicianSchedule | `/technician-schedule` | app | data-backed | yes | yes | yes | verified | yes |
| D-Certifications | `/certifications` | app | data-backed | yes | yes | yes | verified | yes |
| F-092 | `/technician-portal-time-clock` | app | data-backed | yes | yes | yes | verified | yes |
| F-096 | `/technician-portal-attendance` | app | data-backed | yes | yes | yes | verified | yes |
| F-099 | `/technician-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-100 | `/technician-leaderboards` | app | data-backed | yes | yes | yes | verified | yes |
| F-101 | `/technician-performance` | app | data-backed | yes | yes | yes | verified | yes |
| F-105 | `/technician-app-clock` | app | data-backed | yes | yes | yes | verified | yes |
| F-134 | `/productivity-tracker` | app | data-backed | yes | yes | yes | verified | yes |
| F-135 | `/hr-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-136 | `/staff-directory` | app | data-backed | yes | yes | yes | verified | yes |
| F-137 | `/staff-scheduling` | app | data-backed | yes | yes | yes | verified | yes |
| F-139 | `/timesheet-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-140 | `/timeclock-payroll` | app | data-backed | yes | yes | yes | verified | yes |
| F-141 | `/payroll-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-142 | `/leave-requests` | app | data-backed | yes | yes | yes | verified | yes |
| F-143 | `/training-lms` | app | data-backed | yes | yes | yes | verified | yes |
| F-144 | `/wearable-integration` | app | external dependency | — | — | — | verified | yes |
| F-208 | `/ar-repair-guide` | app | external dependency | — | — | — | verified | yes |

## Known gaps in this domain

- **4 lifecycles (`jobPauseStatus`, `timeClockLocationStatus`, `timeClockApprovalStatus`, `trainingSessionStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **5 of 10 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **2 of 23 screens declare no error state**, and 2 declare no loading state. Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema/` |
| Endpoints and guards | `server/src/routes/certifications.ts`, `server/src/routes/commissions.ts`, `server/src/routes/employee-cost.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | `packages/contract/src/rules/hr.ts`, `packages/contract/src/rules/technician-board.ts`, `packages/contract/src/rules/technician-kpis.ts` |
| Screens | `project-control/MASTER_REGISTRY.json` |
