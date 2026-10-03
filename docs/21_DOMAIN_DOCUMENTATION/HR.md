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

**Status:** GENERATED · **Capability:** CAP-HR · **Sources as of:** 2026-10-03

## Purpose and scope

This domain serves the objective **OBJ-CAPACITY** (Use technician capacity well). It comprises 23 screens, 151 API endpoints and 3 entities, gated by the `hr`, `technicians`, `performance`, `timeclock` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `hr:vcedax` `technicians:vcedax` `performance:vcedax` `timeclock:vcedax` |
| superadmin | platform | unlimited | `hr:v` `technicians:v` `timeclock:v` |
| manager | branch | SAR 50,000 | `hr:vx` `technicians:vcedax` `performance:vce` `timeclock:vcex` |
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
| `technicians` | 14 | yes | yes | yes | yes | — |
| `employees` | 18 | yes | yes | yes | yes | `salary_halalas` |
| `timesheets` | 16 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `technicians` | `org_id` | `organizations` | mandatory | FK |
| `technicians` | `branch_id` | `branches` | optional | **convention only** |
| `technicians` | `user_id` | `users` | optional | **convention only** |
| `employees` | `org_id` | `organizations` | mandatory | FK |
| `employees` | `branch_id` | `branches` | optional | **convention only** |
| `employees` | `department_id` | `departments` | optional | **convention only** |
| `employees` | `user_id` | `users` | optional | **convention only** |
| `timesheets` | `org_id` | `organizations` | mandatory | FK |
| `timesheets` | `branch_id` | `branches` | optional | **convention only** |
| `timesheets` | `employee_id` | `employees` | mandatory | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/employees` | hr:v | generated | — | 2 |
| POST | `/api/v1/employees` | hr:c | generated | — | 2 |
| DELETE | `/api/v1/employees/:id` | hr:d | generated | — | **0** |
| GET | `/api/v1/employees/:id` | hr:v | generated | — | **0** |
| PATCH | `/api/v1/employees/:id` | hr:e | generated | — | **0** |
| GET | `/api/v1/employees/:id/history` | hr:v | explicit | — | **0** |
| POST | `/api/v1/employees/bulk-delete` | hr:d | generated | — | **0** |
| POST | `/api/v1/employees/bulk-update` | hr:e | generated | — | **0** |
| GET | `/api/v1/employees/export` | hr:x | generated | — | **0** |
| GET | `/api/v1/hr/reports/timesheet-summary` | hr:v | explicit | — | 1 |
| GET | `/api/v1/leave-requests` | hr:v | generated | — | 4 |
| POST | `/api/v1/leave-requests` | hr:c | generated | — | 4 |
| DELETE | `/api/v1/leave-requests/:id` | hr:d | generated | — | **0** |
| GET | `/api/v1/leave-requests/:id` | hr:v | generated | — | **0** |
| PATCH | `/api/v1/leave-requests/:id` | hr:e | generated | — | **0** |
| POST | `/api/v1/leave-requests/:id/approve` | hr:a | explicit | — | 2 |
| GET | `/api/v1/leave-requests/:id/history` | hr:v | explicit | — | **0** |
| POST | `/api/v1/leave-requests/:id/reject` | hr:a | explicit | — | 1 |
| POST | `/api/v1/leave-requests/bulk-delete` | hr:d | generated | — | **0** |
| POST | `/api/v1/leave-requests/bulk-update` | hr:e | generated | — | **0** |
| GET | `/api/v1/leave-requests/export` | hr:x | generated | — | **0** |
| GET | `/api/v1/payroll/lines` | hr:v | generated | — | 2 |
| POST | `/api/v1/payroll/lines` | hr:c | generated | — | 2 |
| DELETE | `/api/v1/payroll/lines/:id` | hr:d | generated | — | **0** |
| GET | `/api/v1/payroll/lines/:id` | hr:v | generated | — | **0** |
| PATCH | `/api/v1/payroll/lines/:id` | hr:e | generated | — | **0** |
| GET | `/api/v1/payroll/lines/:id/history` | hr:v | explicit | — | **0** |
| POST | `/api/v1/payroll/lines/bulk-delete` | hr:d | generated | — | **0** |
| POST | `/api/v1/payroll/lines/bulk-update` | hr:e | generated | — | **0** |
| GET | `/api/v1/payroll/lines/export` | hr:x | generated | — | **0** |
| GET | `/api/v1/payroll/runs` | hr:v | generated | — | 3 |
| POST | `/api/v1/payroll/runs` | hr:c | generated | — | 3 |
| DELETE | `/api/v1/payroll/runs/:id` | hr:d | generated | — | **0** |
| GET | `/api/v1/payroll/runs/:id` | hr:v | generated | — | **0** |
| PATCH | `/api/v1/payroll/runs/:id` | hr:e | generated | — | **0** |
| GET | `/api/v1/payroll/runs/:id/history` | hr:v | explicit | — | **0** |
| POST | `/api/v1/payroll/runs/:id/post` | hr:e | explicit | — | **0** |
| POST | `/api/v1/payroll/runs/bulk-delete` | hr:d | generated | — | **0** |
| POST | `/api/v1/payroll/runs/bulk-update` | hr:e | generated | — | **0** |
| GET | `/api/v1/payroll/runs/export` | hr:x | generated | — | **0** |
| GET | `/api/v1/performance-reviews` | performance:v | generated | — | 1 |
| POST | `/api/v1/performance-reviews` | performance:c | generated | — | 1 |
| DELETE | `/api/v1/performance-reviews/:id` | performance:d | generated | — | **0** |
| GET | `/api/v1/performance-reviews/:id` | performance:v | generated | — | **0** |
| PATCH | `/api/v1/performance-reviews/:id` | performance:e | generated | — | **0** |
| POST | `/api/v1/performance-reviews/:id/acknowledge` | — | explicit | — | **0** |
| GET | `/api/v1/performance-reviews/:id/history` | performance:v | explicit | — | **0** |
| POST | `/api/v1/performance-reviews/:id/submit` | performance:e | explicit | — | **0** |
| POST | `/api/v1/performance-reviews/bulk-delete` | performance:d | generated | — | **0** |
| POST | `/api/v1/performance-reviews/bulk-update` | performance:e | generated | — | **0** |
| GET | `/api/v1/performance-reviews/export` | performance:x | generated | — | **0** |
| GET | `/api/v1/performance-reviews/mine` | — | explicit | — | 1 |
| GET | `/api/v1/performance/criteria` | hr:v | generated | — | 1 |
| POST | `/api/v1/performance/criteria` | hr:c | generated | — | 1 |
| DELETE | `/api/v1/performance/criteria/:id` | hr:d | generated | — | **0** |
| GET | `/api/v1/performance/criteria/:id` | hr:v | generated | — | **0** |
| PATCH | `/api/v1/performance/criteria/:id` | hr:e | generated | — | **0** |
| GET | `/api/v1/performance/criteria/:id/history` | hr:v | explicit | — | **0** |
| POST | `/api/v1/performance/criteria/bulk-delete` | hr:d | generated | — | **0** |
| POST | `/api/v1/performance/criteria/bulk-update` | hr:e | generated | — | **0** |
| GET | `/api/v1/performance/criteria/export` | hr:x | generated | — | **0** |
| GET | `/api/v1/reports/technician-leaderboard` | hr:v | explicit | — | 1 |
| GET | `/api/v1/staff-schedules` | technicians:v | generated | — | 1 |
| POST | `/api/v1/staff-schedules` | technicians:c | generated | — | 1 |
| DELETE | `/api/v1/staff-schedules/:id` | technicians:d | generated | — | **0** |
| GET | `/api/v1/staff-schedules/:id` | technicians:v | generated | — | **0** |
| PATCH | `/api/v1/staff-schedules/:id` | technicians:e | generated | — | **0** |
| GET | `/api/v1/staff-schedules/:id/history` | technicians:v | explicit | — | **0** |
| POST | `/api/v1/staff-schedules/bulk-delete` | technicians:d | generated | — | **0** |
| POST | `/api/v1/staff-schedules/bulk-update` | technicians:e | generated | — | **0** |
| GET | `/api/v1/staff-schedules/export` | technicians:x | generated | — | **0** |
| GET | `/api/v1/technician/docs` | technicians:v | generated | — | **0** |
| POST | `/api/v1/technician/docs` | technicians:c | generated | — | **0** |
| DELETE | `/api/v1/technician/docs/:id` | technicians:d | generated | — | **0** |
| GET | `/api/v1/technician/docs/:id` | technicians:v | generated | — | **0** |
| PATCH | `/api/v1/technician/docs/:id` | technicians:e | generated | — | **0** |
| GET | `/api/v1/technician/docs/:id/history` | technicians:v | explicit | — | **0** |
| POST | `/api/v1/technician/docs/bulk-delete` | technicians:d | generated | — | **0** |
| POST | `/api/v1/technician/docs/bulk-update` | technicians:e | generated | — | **0** |
| GET | `/api/v1/technician/docs/export` | technicians:x | generated | — | **0** |
| GET | `/api/v1/technician/parts` | technicians:v | generated | — | **0** |
| POST | `/api/v1/technician/parts` | technicians:c | generated | — | **0** |
| DELETE | `/api/v1/technician/parts/:id` | technicians:d | generated | — | **0** |
| GET | `/api/v1/technician/parts/:id` | technicians:v | generated | — | **0** |
| PATCH | `/api/v1/technician/parts/:id` | technicians:e | generated | — | **0** |
| GET | `/api/v1/technician/parts/:id/history` | technicians:v | explicit | — | **0** |
| POST | `/api/v1/technician/parts/bulk-delete` | technicians:d | generated | — | **0** |
| POST | `/api/v1/technician/parts/bulk-update` | technicians:e | generated | — | **0** |
| GET | `/api/v1/technician/parts/export` | technicians:x | generated | — | **0** |
| GET | `/api/v1/technician/performance` | technicians:v | generated | — | **0** |
| POST | `/api/v1/technician/performance` | technicians:c | generated | — | **0** |
| DELETE | `/api/v1/technician/performance/:id` | technicians:d | generated | — | **0** |
| GET | `/api/v1/technician/performance/:id` | technicians:v | generated | — | **0** |
| PATCH | `/api/v1/technician/performance/:id` | technicians:e | generated | — | **0** |
| GET | `/api/v1/technician/performance/:id/history` | technicians:v | explicit | — | **0** |
| POST | `/api/v1/technician/performance/bulk-delete` | technicians:d | generated | — | **0** |
| POST | `/api/v1/technician/performance/bulk-update` | technicians:e | generated | — | **0** |
| GET | `/api/v1/technician/performance/export` | technicians:x | generated | — | **0** |
| GET | `/api/v1/technician/software` | technicians:v | generated | — | **0** |
| POST | `/api/v1/technician/software` | technicians:c | generated | — | **0** |
| DELETE | `/api/v1/technician/software/:id` | technicians:d | generated | — | **0** |
| GET | `/api/v1/technician/software/:id` | technicians:v | generated | — | **0** |
| PATCH | `/api/v1/technician/software/:id` | technicians:e | generated | — | **0** |
| GET | `/api/v1/technician/software/:id/history` | technicians:v | explicit | — | **0** |
| POST | `/api/v1/technician/software/bulk-delete` | technicians:d | generated | — | **0** |
| POST | `/api/v1/technician/software/bulk-update` | technicians:e | generated | — | **0** |
| GET | `/api/v1/technician/software/export` | technicians:x | generated | — | **0** |
| GET | `/api/v1/technicians` | technicians:v | generated | — | 4 |
| GET | `/api/v1/technicians/:id` | technicians:v | generated | — | **0** |
| GET | `/api/v1/technicians/:id/history` | technicians:v | explicit | — | **0** |
| GET | `/api/v1/technicians/export` | technicians:x | generated | — | **0** |
| POST | `/api/v1/time-clock/break/end` | timeclock:c | explicit | — | 1 |
| POST | `/api/v1/time-clock/break/start` | timeclock:c | explicit | — | 1 |
| POST | `/api/v1/time-clock/clock-in` | timeclock:c | explicit | — | 1 |
| POST | `/api/v1/time-clock/clock-out` | timeclock:c | explicit | — | 1 |
| GET | `/api/v1/time-clock/current` | timeclock:v | explicit | — | 1 |
| GET | `/api/v1/time-clock/entries` | timeclock:v | generated | — | 1 |
| GET | `/api/v1/time-clock/entries/:id` | timeclock:v | generated | — | **0** |
| POST | `/api/v1/time-clock/entries/:id/correct` | timeclock:e | explicit | — | **0** |
| GET | `/api/v1/time-clock/entries/:id/history` | timeclock:v | explicit | — | **0** |
| POST | `/api/v1/time-clock/entries/:id/void` | timeclock:e | explicit | — | **0** |
| GET | `/api/v1/time-clock/entries/export` | timeclock:x | generated | — | 1 |
| GET | `/api/v1/time-clock/policy` | timeclock:v | explicit | — | 1 |
| GET | `/api/v1/time-clock/summary` | timeclock:v | explicit | — | 1 |
| GET | `/api/v1/timesheets` | hr:v | generated | — | 2 |
| POST | `/api/v1/timesheets` | hr:c | generated | — | 2 |
| DELETE | `/api/v1/timesheets/:id` | hr:d | generated | — | **0** |
| GET | `/api/v1/timesheets/:id` | hr:v | generated | — | **0** |
| PATCH | `/api/v1/timesheets/:id` | hr:e | generated | — | **0** |
| GET | `/api/v1/timesheets/:id/history` | hr:v | explicit | — | **0** |
| POST | `/api/v1/timesheets/bulk-delete` | hr:d | generated | — | **0** |
| POST | `/api/v1/timesheets/bulk-update` | hr:e | generated | — | **0** |
| GET | `/api/v1/timesheets/export` | hr:x | generated | — | **0** |
| GET | `/api/v1/training/courses` | hr:v | generated | — | 2 |
| POST | `/api/v1/training/courses` | hr:c | generated | — | 2 |
| DELETE | `/api/v1/training/courses/:id` | hr:d | generated | — | **0** |
| GET | `/api/v1/training/courses/:id` | hr:v | generated | — | **0** |
| PATCH | `/api/v1/training/courses/:id` | hr:e | generated | — | **0** |
| GET | `/api/v1/training/courses/:id/history` | hr:v | explicit | — | **0** |
| POST | `/api/v1/training/courses/bulk-delete` | hr:d | generated | — | **0** |
| POST | `/api/v1/training/courses/bulk-update` | hr:e | generated | — | **0** |
| GET | `/api/v1/training/courses/export` | hr:x | generated | — | **0** |
| GET | `/api/v1/training/enrolments` | hr:v | generated | — | 2 |
| POST | `/api/v1/training/enrolments` | hr:c | generated | — | 2 |
| DELETE | `/api/v1/training/enrolments/:id` | hr:d | generated | — | **0** |
| GET | `/api/v1/training/enrolments/:id` | hr:v | generated | — | **0** |
| PATCH | `/api/v1/training/enrolments/:id` | hr:e | generated | — | **0** |
| GET | `/api/v1/training/enrolments/:id/history` | hr:v | explicit | — | **0** |
| POST | `/api/v1/training/enrolments/bulk-delete` | hr:d | generated | — | **0** |
| POST | `/api/v1/training/enrolments/bulk-update` | hr:e | generated | — | **0** |
| GET | `/api/v1/training/enrolments/export` | hr:x | generated | — | **0** |

## Business rules

| ID | Rule | Kind | Enforced in |
| --- | --- | --- | --- |
| BR-HR-checkShiftFree | Is the candidate shift clear of the employee's other shifts? Every shift becomes an absolute minute range from its day, so an overnight shift on the 1st that runs to 06:00 collides with a 05:00 start on the 2nd exactly as it should. Ranges are half-open — `[start, end)` — so a shift ending at 16:00 and one starting at 16:00 *touch* and are allowed, the same bounds the database's `tsrange` exclusion constraint uses, so the rule and the constraint cannot disagree. Pure: the caller passes the employee's name for the sentence and the shifts it could read, and gets the first clash back as the 422 shape. | GUARD | `packages/contract/src/rules/hr.ts` |
| BR-HR-payrollLineNetHalalas | A payroll line's net pay: earnings plus allowances, less deductions. Every input is integer halalas, so the result is too — no rounding, no float. | HELPER | `packages/contract/src/rules/hr.ts` |
| BR-HR-sumPayrollLines | `sumPayrollLines` | HELPER | `packages/contract/src/rules/hr.ts` |

## Lifecycles

### `PERFORMANCE_REVIEW_STATUS_TRANSITIONS` (staff)

**Declared transition table** — 3 states, 3 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> submitted
  submitted --> acknowledged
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

**Declared transition table** — 4 states, 7 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  enrolled --> in_progress
  enrolled --> completed
  enrolled --> withdrawn
  in_progress --> completed
  in_progress --> withdrawn
  completed --> withdrawn
```


## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-Departments | `/departments` | app | yes | yes | yes | yes | verified | yes |
| D-HRPayroll | `/hrpayroll` | app | yes | yes | yes | yes | verified | yes |
| D-TechnicianKB | `/technician-kb` | app | yes | yes | yes | yes | verified | yes |
| D-Technicians | `/technicians` | app | yes | yes | yes | yes | verified | yes |
| D-TechnicianSchedule | `/technician-schedule` | app | yes | yes | yes | yes | verified | yes |
| F-092 | `/technician-portal-time-clock` | app | yes | yes | yes | — | verified | yes |
| F-093 | `/technician-portal-parts` | app | yes | yes | yes | yes | verified | yes |
| F-094 | `/technician-portal-documentation` | app | yes | yes | yes | yes | verified | yes |
| F-096 | `/technician-portal-attendance` | app | yes | yes | yes | yes | verified | yes |
| F-098 | `/technician-portal-software` | app | yes | yes | yes | yes | verified | yes |
| F-099 | `/technician-management` | app | yes | yes | yes | yes | verified | yes |
| F-100 | `/technician-leaderboards` | app | yes | yes | yes | yes | verified | yes |
| F-101 | `/technician-performance` | app | yes | yes | yes | yes | verified | yes |
| F-105 | `/technician-app-clock` | app | yes | yes | yes | — | verified | yes |
| F-134 | `/productivity-tracker` | app | yes | yes | yes | yes | verified | yes |
| F-135 | `/hr-management` | app | yes | yes | yes | yes | verified | yes |
| F-136 | `/staff-directory` | app | yes | yes | yes | yes | verified | yes |
| F-137 | `/staff-scheduling` | app | yes | yes | yes | yes | verified | yes |
| F-139 | `/timesheet-management` | app | yes | yes | yes | yes | verified | yes |
| F-140 | `/timeclock-payroll` | app | yes | yes | yes | yes | verified | yes |
| F-141 | `/payroll-management` | app | yes | yes | yes | yes | verified | yes |
| F-142 | `/leave-requests` | app | yes | yes | yes | yes | verified | yes |
| F-143 | `/training-lms` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **116 of 151 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **7 of 10 relationships have no foreign key.** Integrity depends on application code; nothing cascades.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/hr-reports.ts`, `server/src/routes/leave.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | `packages/contract/src/rules/hr.ts` |
| Screens | `project-control/MASTER_REGISTRY.json` |
