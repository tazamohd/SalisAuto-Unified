<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — hr

**Status:** GENERATED · **Sources as of:** 2026-10-27 · 81 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/commissions/rules` | hr:v | token | — | — | — | `server/src/routes/commissions.ts` |
| POST | `/api/v1/commissions/rules` | hr:c | token | — | — | — | `server/src/routes/commissions.ts` |
| PATCH | `/api/v1/commissions/rules/:id` | hr:e | token | — | — | — | `server/src/routes/commissions.ts` |
| GET | `/api/v1/commissions/statement` | hr:v | token | — | — | — | `server/src/routes/commissions.ts` |
| GET | `/api/v1/employees` | hr:v | token | `employees` | — | 19 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/employees` | hr:c | token | `employees` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/employees/:id` | hr:d | token | `employees` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/employees/:id` | hr:v | token | `employees` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/employees/:id` | hr:e | token | `employees` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/employees/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/employees/bulk-delete` | hr:d | token | `employees` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/employees/bulk-update` | hr:e | token | `employees` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/employees/export` | hr:x | token | `employees` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/hr/reports/timesheet-summary` | hr:v | token | — | — | 1 | `server/src/routes/hr-reports.ts` |
| GET | `/api/v1/leave-requests` | hr:v | token | `leaveRequests` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/leave-requests` | hr:c | token | `leaveRequests` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/leave-requests/:id` | hr:d | token | `leaveRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/leave-requests/:id` | hr:v | token | `leaveRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/leave-requests/:id` | hr:e | token | `leaveRequests` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/leave-requests/:id/approve` | hr:a | token | — | — | 2 | `server/src/routes/leave.ts` |
| GET | `/api/v1/leave-requests/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/leave-requests/:id/reject` | hr:a | token | — | — | 2 | `server/src/routes/leave.ts` |
| POST | `/api/v1/leave-requests/bulk-delete` | hr:d | token | `leaveRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/leave-requests/bulk-update` | hr:e | token | `leaveRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/leave-requests/export` | hr:x | token | `leaveRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/lines` | hr:v | token | `payrollLines` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/payroll/lines` | hr:c | token | `payrollLines` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/payroll/lines/:id` | hr:d | token | `payrollLines` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/lines/:id` | hr:v | token | `payrollLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/payroll/lines/:id` | hr:e | token | `payrollLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/lines/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/payroll/lines/bulk-delete` | hr:d | token | `payrollLines` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/payroll/lines/bulk-update` | hr:e | token | `payrollLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/lines/export` | hr:x | token | `payrollLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/runs` | hr:v | token | `payrollRuns` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/payroll/runs` | hr:c | token | `payrollRuns` | — | 16 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/payroll/runs/:id` | hr:d | token | `payrollRuns` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/runs/:id` | hr:v | token | `payrollRuns` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/payroll/runs/:id` | hr:e | token | `payrollRuns` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/runs/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/payroll/runs/:id/post` | hr:e | token | — | — | 6 | `server/src/routes/payroll.ts` |
| POST | `/api/v1/payroll/runs/bulk-delete` | hr:d | token | `payrollRuns` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/payroll/runs/bulk-update` | hr:e | token | `payrollRuns` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/runs/export` | hr:x | token | `payrollRuns` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/performance/criteria` | hr:v | token | `performanceCriteria` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/performance/criteria` | hr:c | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/performance/criteria/:id` | hr:d | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/performance/criteria/:id` | hr:v | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/performance/criteria/:id` | hr:e | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/performance/criteria/:id/history` | hr:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/performance/criteria/bulk-delete` | hr:d | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/performance/criteria/bulk-update` | hr:e | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/performance/criteria/export` | hr:x | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/reports/technician-leaderboard` | hr:v | token | — | — | 1 | `server/src/routes/technician-leaderboard.ts` |
| GET | `/api/v1/timesheets` | hr:v | token | `timesheets` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/timesheets` | hr:c | token | `timesheets` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/timesheets/:id` | hr:d | token | `timesheets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/timesheets/:id` | hr:v | token | `timesheets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/timesheets/:id` | hr:e | token | `timesheets` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/timesheets/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/timesheets/bulk-delete` | hr:d | token | `timesheets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/timesheets/bulk-update` | hr:e | token | `timesheets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/timesheets/export` | hr:x | token | `timesheets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/courses` | hr:v | token | `trainingCourses` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/training/courses` | hr:c | token | `trainingCourses` | — | 13 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/training/courses/:id` | hr:d | token | `trainingCourses` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/courses/:id` | hr:v | token | `trainingCourses` | — | 12 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/training/courses/:id` | hr:e | token | `trainingCourses` | — | 13 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/courses/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/training/courses/bulk-delete` | hr:d | token | `trainingCourses` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/training/courses/bulk-update` | hr:e | token | `trainingCourses` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/courses/export` | hr:x | token | `trainingCourses` | — | 12 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/enrolments` | hr:v | token | `trainingEnrolments` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/training/enrolments` | hr:c | token | `trainingEnrolments` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/training/enrolments/:id` | hr:d | token | `trainingEnrolments` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/enrolments/:id` | hr:v | token | `trainingEnrolments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/training/enrolments/:id` | hr:e | token | `trainingEnrolments` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/enrolments/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/training/enrolments/bulk-delete` | hr:d | token | `trainingEnrolments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/training/enrolments/bulk-update` | hr:e | token | `trainingEnrolments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/enrolments/export` | hr:x | token | `trainingEnrolments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| employees | `/employees` | `employeeNumber`, `name`, `nameAr`, `title` | `employeeNumber`, `name`, `status`, `hireDate`, `createdAt` | `status`, `departmentId` | createdAt asc | yes |
| payrollRuns | `/payroll/runs` | `period`, `status` | `period`, `status`, `netHalalas`, `createdAt` | `status`, `period` | period desc | yes |
| payrollLines | `/payroll/lines` | `employeeName` | `employeeName`, `netHalalas`, `createdAt` | `payrollRunId`, `employeeId` | createdAt asc | yes |
| timesheets | `/timesheets` | `employeeName` | `workDate`, `employeeName`, `minutes`, `createdAt` | `employeeId`, `status` | workDate desc | yes |
| leaveRequests | `/leave-requests` | `employeeName`, `type` | `startDate`, `employeeName`, `status`, `createdAt` | `employeeId`, `status`, `type` | startDate desc | yes |
| trainingCourses | `/training/courses` | `code`, `title`, `titleAr` | `code`, `title`, `category`, `durationMinutes`, `status`, `createdAt` | `status`, `category` | code asc | yes |
| trainingEnrolments | `/training/enrolments` | `employeeName`, `courseCode` | `employeeName`, `courseCode`, `status`, `completedAt`, `createdAt` | `courseCode`, `employeeId`, `status` | createdAt asc | yes |
| performanceCriteria | `/performance/criteria` | `code`, `label`, `labelAr` | `sort`, `code`, `createdAt` | `active` | sort asc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
