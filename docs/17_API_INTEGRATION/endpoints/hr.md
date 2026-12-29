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

**Status:** GENERATED · **Sources as of:** 2026-12-28 · 102 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/certifications/documents` | hr:? | token | — | — | 1 | `server/src/routes/certifications.ts` |
| GET | `/api/v1/certifications/records` | hr:? | token | — | — | 1 | `server/src/routes/certifications.ts` |
| POST | `/api/v1/certifications/records` | hr:? | token | — | — | 1 | `server/src/routes/certifications.ts` |
| PATCH | `/api/v1/certifications/records/:id` | hr:? | token | — | — | 1 | `server/src/routes/certifications.ts` |
| GET | `/api/v1/certifications/records/:id/file` | hr:? | token | — | — | 1 | `server/src/routes/certifications.ts` |
| POST | `/api/v1/certifications/records/:id/revoke` | hr:? | token | — | — | 1 | `server/src/routes/certifications.ts` |
| GET | `/api/v1/certifications/types` | hr:? | token | — | — | 1 | `server/src/routes/certifications.ts` |
| POST | `/api/v1/certifications/types` | hr:? | token | — | — | 1 | `server/src/routes/certifications.ts` |
| PATCH | `/api/v1/certifications/types/:id` | hr:? | token | — | — | 1 | `server/src/routes/certifications.ts` |
| GET | `/api/v1/commissions/rules` | hr:v | token | — | — | 2 | `server/src/routes/commissions.ts` |
| POST | `/api/v1/commissions/rules` | hr:c | token | — | — | 2 | `server/src/routes/commissions.ts` |
| PATCH | `/api/v1/commissions/rules/:id` | hr:e | token | — | — | 2 | `server/src/routes/commissions.ts` |
| GET | `/api/v1/commissions/statement` | hr:v | token | — | — | 1 | `server/src/routes/commissions.ts` |
| GET | `/api/v1/employee-cost-breakdowns` | hr:v | token | — | — | 2 | `server/src/routes/employee-cost.ts` |
| GET | `/api/v1/employees` | hr:? | token | `employees` | — | 25 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/employees` | hr:? | token | `employees` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/employees/:id` | hr:? | token | `employees` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/employees/:id` | hr:? | token | `employees` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/employees/:id` | hr:? | token | `employees` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/employees/:id/cost-breakdown` | hr:v | token | — | — | 2 | `server/src/routes/employee-cost.ts` |
| PUT | `/api/v1/employees/:id/cost-breakdown` | hr:e | token | — | — | 2 | `server/src/routes/employee-cost.ts` |
| GET | `/api/v1/employees/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/employees/bulk-delete` | hr:? | token | `employees` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/employees/bulk-update` | hr:? | token | `employees` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/employees/export` | hr:? | token | `employees` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/hr/reports/timesheet-summary` | hr:v | token | — | — | 2 | `server/src/routes/hr-reports.ts` |
| GET | `/api/v1/leave-requests` | hr:? | token | `leaveRequests` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/leave-requests` | hr:? | token | `leaveRequests` | — | 10 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/leave-requests/:id` | hr:? | token | `leaveRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/leave-requests/:id` | hr:? | token | `leaveRequests` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/leave-requests/:id` | hr:? | token | `leaveRequests` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/leave-requests/:id/approve` | hr:a | token | — | — | 2 | `server/src/routes/leave.ts` |
| GET | `/api/v1/leave-requests/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/leave-requests/:id/reject` | hr:a | token | — | — | 2 | `server/src/routes/leave.ts` |
| POST | `/api/v1/leave-requests/bulk-delete` | hr:? | token | `leaveRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/leave-requests/bulk-update` | hr:? | token | `leaveRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/leave-requests/export` | hr:? | token | `leaveRequests` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/lines` | hr:? | token | `payrollLines` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/payroll/lines` | hr:? | token | `payrollLines` | — | 10 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/payroll/lines/:id` | hr:? | token | `payrollLines` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/lines/:id` | hr:? | token | `payrollLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/payroll/lines/:id` | hr:? | token | `payrollLines` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/lines/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/payroll/lines/bulk-delete` | hr:? | token | `payrollLines` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/payroll/lines/bulk-update` | hr:? | token | `payrollLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/lines/export` | hr:? | token | `payrollLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/runs` | hr:? | token | `payrollRuns` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/payroll/runs` | hr:? | token | `payrollRuns` | — | 22 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/payroll/runs/:id` | hr:? | token | `payrollRuns` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/runs/:id` | hr:? | token | `payrollRuns` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/payroll/runs/:id` | hr:? | token | `payrollRuns` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/payroll/runs/:id/draft` | hr:e | token | — | — | 3 | `server/src/routes/payroll.ts` |
| GET | `/api/v1/payroll/runs/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/payroll/runs/:id/post` | hr:a | token | — | — | 10 | `server/src/routes/payroll.ts` |
| POST | `/api/v1/payroll/runs/bulk-delete` | hr:? | token | `payrollRuns` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/payroll/runs/bulk-update` | hr:? | token | `payrollRuns` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payroll/runs/export` | hr:? | token | `payrollRuns` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/performance/criteria` | hr:? | token | `performanceCriteria` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/performance/criteria` | hr:? | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/performance/criteria/:id` | hr:? | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/performance/criteria/:id` | hr:? | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/performance/criteria/:id` | hr:? | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/performance/criteria/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/performance/criteria/bulk-delete` | hr:? | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/performance/criteria/bulk-update` | hr:? | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/performance/criteria/export` | hr:? | token | `performanceCriteria` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/reports/technician-kpis/:technicianId/board` | hr:v | token | — | — | 2 | `server/src/routes/technician-kpis.ts` |
| GET | `/api/v1/reports/technician-kpis/:technicianId/series` | hr:v | token | — | — | 1 | `server/src/routes/technician-kpis.ts` |
| GET | `/api/v1/reports/technician-leaderboard` | hr:v | token | — | — | 1 | `server/src/routes/technician-leaderboard.ts` |
| GET | `/api/v1/timesheets` | hr:? | token | `timesheets` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/timesheets` | hr:? | token | `timesheets` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/timesheets/:id` | hr:? | token | `timesheets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/timesheets/:id` | hr:? | token | `timesheets` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/timesheets/:id` | hr:? | token | `timesheets` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/timesheets/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/timesheets/bulk-delete` | hr:? | token | `timesheets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/timesheets/bulk-update` | hr:? | token | `timesheets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/timesheets/export` | hr:? | token | `timesheets` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/courses` | hr:? | token | `trainingCourses` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/training/courses` | hr:? | token | `trainingCourses` | — | 14 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/training/courses/:id` | hr:? | token | `trainingCourses` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/courses/:id` | hr:? | token | `trainingCourses` | — | 14 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/training/courses/:id` | hr:? | token | `trainingCourses` | — | 15 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/courses/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/training/courses/bulk-delete` | hr:? | token | `trainingCourses` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/training/courses/bulk-update` | hr:? | token | `trainingCourses` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/courses/export` | hr:? | token | `trainingCourses` | — | 14 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/enrolments` | hr:? | token | `trainingEnrolments` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/training/enrolments` | hr:? | token | `trainingEnrolments` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/training/enrolments/:id` | hr:? | token | `trainingEnrolments` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/enrolments/:id` | hr:? | token | `trainingEnrolments` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/training/enrolments/:id` | hr:? | token | `trainingEnrolments` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/enrolments/:id/history` | hr:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/training/enrolments/bulk-delete` | hr:? | token | `trainingEnrolments` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/training/enrolments/bulk-update` | hr:? | token | `trainingEnrolments` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/enrolments/export` | hr:? | token | `trainingEnrolments` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/training/sessions` | hr:? | token | — | — | 1 | `server/src/routes/training-sessions.ts` |
| POST | `/api/v1/training/sessions` | hr:? | token | — | — | 1 | `server/src/routes/training-sessions.ts` |
| PATCH | `/api/v1/training/sessions/:id` | hr:? | token | — | — | 1 | `server/src/routes/training-sessions.ts` |
| POST | `/api/v1/training/sessions/:id/enrolments` | hr:? | token | — | — | 1 | `server/src/routes/training-sessions.ts` |
| DELETE | `/api/v1/training/sessions/:id/enrolments/:enrolmentId` | hr:? | token | — | — | 1 | `server/src/routes/training-sessions.ts` |
| PATCH | `/api/v1/training/sessions/:id/enrolments/:enrolmentId` | hr:? | token | — | — | 1 | `server/src/routes/training-sessions.ts` |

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
