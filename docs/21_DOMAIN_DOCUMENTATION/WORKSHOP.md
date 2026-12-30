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

# Domain — Workshop operations

**Status:** GENERATED · **Capability:** CAP-WORKSHOP · **Sources as of:** 2026-12-29

## Purpose and scope

This domain serves the objective **OBJ-THROUGHPUT** (Increase workshop throughput). It comprises 59 screens, 338 API endpoints and 3 entities, gated by the `jobcards`, `appointments`, `estimates`, `signonbehalf` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `jobcards:vcedax` `appointments:vcedax` `estimates:vcedax` `signonbehalf:vc` |
| superadmin | platform | unlimited | `jobcards:v` `appointments:v` `estimates:v` |
| manager | self | may not approve | `jobcards:vcedax` `appointments:vcedax` `estimates:vceax` `signonbehalf:vc` |
| advisor | branch | SAR 5,000 | `jobcards:vcea` `appointments:vced` `estimates:vce` `signonbehalf:vc` |
| technician | own | may not approve | `jobcards:ve` `appointments:v` `estimates:v` |
| qc | branch | may not approve | `jobcards:va` |
| parts | branch | SAR 10,000 | `jobcards:v` `estimates:v` |
| accountant | all | SAR 25,000 | `jobcards:vx` `estimates:vx` |
| frontdesk | branch | may not approve | `jobcards:vc` `appointments:vced` `estimates:v` |
| callcenter | all | may not approve | `jobcards:v` `appointments:vced` `estimates:v` |
| customer | self | may not approve | `jobcards:v` `appointments:vc` `estimates:v` |
| test | all | unlimited | `jobcards:vcedax` `appointments:vcedax` `estimates:vcedax` `signonbehalf:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `services` | 14 | yes | yes | yes | yes | `price_halalas` |
| `appointments` | 32 | yes | yes | yes | yes | — |
| `estimates` | 33 | yes | yes | yes | yes | `subtotal_halalas`, `tax_halalas`, `discount_halalas`, `total_halalas` |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `services` | `org_id` | `organizations` | mandatory | FK |
| `services` | `branch_id` | `branches` | optional | **convention only** |
| `appointments` | `org_id` | `organizations` | mandatory | FK |
| `appointments` | `branch_id` | `branches` | optional | **convention only** |
| `appointments` | `customer_id` | `customers` | optional | **convention only** |
| `appointments` | `vehicle_id` | `vehicles` | optional | **convention only** |
| `appointments` | `bay_id` | `service_bays` | optional | FK |
| `appointments` | `technician_id` | `technicians` | optional | **convention only** |
| `appointments` | `series_id` | `appointment_series` | optional | FK |
| `estimates` | `org_id` | `organizations` | mandatory | FK |
| `estimates` | `branch_id` | `branches` | optional | **convention only** |
| `estimates` | `job_card_id` | `job_cards` | optional | **convention only** |
| `estimates` | `customer_id` | `customers` | optional | **convention only** |
| `estimates` | `vehicle_id` | `vehicles` | optional | **convention only** |
| `estimates` | `discount_code_id` | `discount_codes` | optional | FK |
| `estimates` | `customer_signed_by_user_id` | `users` | optional | FK |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/damage-assessments` | jobcards:v | explicit | — | 2 |
| POST | `/api/v1/ai/damage-assessments` | jobcards:c | explicit | — | 2 |
| POST | `/api/v1/ai/damage-assessments/:id/discard` | jobcards:e | explicit | — | 1 |
| GET | `/api/v1/ai/predict/diagnostics` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/ai/recommend/assignment` | jobcards:v | explicit | — | 2 |
| GET | `/api/v1/ai/recommend/parts` | estimates:v | explicit | — | 2 |
| GET | `/api/v1/ai/recommend/schedule` | appointments:v | explicit | — | 1 |
| GET | `/api/v1/appointment-reminders` | appointments:v | explicit | — | 2 |
| POST | `/api/v1/appointment-reminders/:id/send` | appointments:e | explicit | — | 1 |
| GET | `/api/v1/appointment-series` | appointments:? | generated | — | 2 |
| POST | `/api/v1/appointment-series` | appointments:c | explicit | — | 6 |
| GET | `/api/v1/appointment-series/:id` | appointments:? | generated | — | 1 |
| POST | `/api/v1/appointment-series/:id/end` | appointments:e | explicit | — | 1 |
| GET | `/api/v1/appointment-series/:id/history` | appointments:v | explicit | — | 1 |
| GET | `/api/v1/appointment-series/:id/occurrences` | appointments:v | explicit | — | 1 |
| POST | `/api/v1/appointment-series/:id/occurrences/cancel` | appointments:e | explicit | — | 1 |
| POST | `/api/v1/appointment-series/:id/occurrences/skip` | appointments:e | explicit | — | 1 |
| GET | `/api/v1/appointment-series/export` | appointments:? | generated | — | 1 |
| GET | `/api/v1/appointments` | appointments:? | generated | — | 25 |
| POST | `/api/v1/appointments` | appointments:? | generated | — | 33 |
| DELETE | `/api/v1/appointments/:id` | appointments:? | generated | — | 4 |
| GET | `/api/v1/appointments/:id` | appointments:? | generated | — | 15 |
| PATCH | `/api/v1/appointments/:id` | appointments:? | generated | — | 12 |
| POST | `/api/v1/appointments/:id/arrive` | appointments:c | explicit | — | 2 |
| GET | `/api/v1/appointments/:id/history` | appointments:v | explicit | — | 2 |
| POST | `/api/v1/appointments/:id/job-card` | jobcards:c | explicit | — | 18 |
| POST | `/api/v1/appointments/:id/reminders` | appointments:c | explicit | — | 1 |
| POST | `/api/v1/appointments/bulk-delete` | appointments:? | generated | — | 4 |
| POST | `/api/v1/appointments/bulk-update` | appointments:? | generated | — | 4 |
| GET | `/api/v1/appointments/counts` | appointments:v | explicit | — | 14 |
| GET | `/api/v1/appointments/export` | appointments:? | generated | — | 13 |
| GET | `/api/v1/arrival-signoffs` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/arrival-signoffs/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/arrival-signoffs/:id/history` | jobcards:v | explicit | — | **0** |
| GET | `/api/v1/arrival-signoffs/export` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/canned-jobs` | estimates:? | generated | — | 4 |
| POST | `/api/v1/canned-jobs` | estimates:c | explicit | — | 5 |
| GET | `/api/v1/canned-jobs/:id` | estimates:? | generated | — | 3 |
| PATCH | `/api/v1/canned-jobs/:id` | estimates:e | explicit | — | 4 |
| GET | `/api/v1/canned-jobs/:id/history` | estimates:v | explicit | — | 2 |
| GET | `/api/v1/canned-jobs/:id/lines` | estimates:v | explicit | — | 5 |
| GET | `/api/v1/canned-jobs/export` | estimates:? | generated | — | 3 |
| GET | `/api/v1/checklist-templates` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/checklist-templates` | jobcards:? | generated | — | 4 |
| DELETE | `/api/v1/checklist-templates/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/checklist-templates/:id` | jobcards:? | generated | — | 1 |
| PATCH | `/api/v1/checklist-templates/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/checklist-templates/:id/history` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/checklist-templates/bulk-delete` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/checklist-templates/bulk-update` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/checklist-templates/export` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/declined-jobs` | estimates:? | generated | — | 7 |
| POST | `/api/v1/declined-jobs` | estimates:? | generated | — | 5 |
| DELETE | `/api/v1/declined-jobs/:id` | estimates:? | generated | — | 2 |
| GET | `/api/v1/declined-jobs/:id` | estimates:? | generated | — | 3 |
| PATCH | `/api/v1/declined-jobs/:id` | estimates:? | generated | — | 4 |
| GET | `/api/v1/declined-jobs/:id/history` | estimates:v | explicit | — | 2 |
| POST | `/api/v1/declined-jobs/bulk-delete` | estimates:? | generated | — | 2 |
| POST | `/api/v1/declined-jobs/bulk-update` | estimates:? | generated | — | 2 |
| GET | `/api/v1/declined-jobs/export` | estimates:? | generated | — | 3 |
| GET | `/api/v1/delivery-signoffs` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/delivery-signoffs` | jobcards:? | generated | — | 2 |
| DELETE | `/api/v1/delivery-signoffs/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/delivery-signoffs/:id` | jobcards:? | generated | — | 4 |
| PATCH | `/api/v1/delivery-signoffs/:id` | jobcards:? | generated | — | 5 |
| GET | `/api/v1/delivery-signoffs/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/delivery-signoffs/:id/signature` | jobcards:v | explicit | — | 4 |
| POST | `/api/v1/delivery-signoffs/bulk-delete` | jobcards:? | generated | — | 2 |
| POST | `/api/v1/delivery-signoffs/bulk-update` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/delivery-signoffs/export` | jobcards:? | generated | — | 4 |
| GET | `/api/v1/diagnostics/copies` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/copies/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/copies/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/diagnostics/copies/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/devices` | jobcards:? | generated | — | 3 |
| GET | `/api/v1/diagnostics/devices/:id` | jobcards:? | generated | — | 3 |
| POST | `/api/v1/diagnostics/devices/:id/clear-codes` | jobcards:e | explicit | — | 3 |
| GET | `/api/v1/diagnostics/devices/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/diagnostics/devices/:id/readings` | jobcards:v | explicit | — | 4 |
| POST | `/api/v1/diagnostics/devices/:id/rescan` | jobcards:e | explicit | — | 3 |
| GET | `/api/v1/diagnostics/devices/export` | jobcards:? | generated | — | 3 |
| GET | `/api/v1/diagnostics/findings` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/findings/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/findings/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/diagnostics/findings/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/hub-summary` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/diagnostics/integrations` | jobcards:v | explicit | — | 8 |
| GET | `/api/v1/diagnostics/labour` | jobcards:? | generated | — | 3 |
| GET | `/api/v1/diagnostics/labour/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/labour/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/diagnostics/labour/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/parts` | jobcards:? | generated | — | 3 |
| GET | `/api/v1/diagnostics/parts/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/parts/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/diagnostics/parts/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/readings` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/readings/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/readings/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/diagnostics/readings/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/stages` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/stages/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/diagnostics/stages/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/diagnostics/stages/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/discount-codes` | estimates:v | explicit | — | 1 |
| GET | `/api/v1/discount-codes/:id/redemptions` | estimates:v | explicit | — | 1 |
| POST | `/api/v1/discount-codes/validate` | estimates:v | explicit | — | 1 |
| POST | `/api/v1/estimate-versions/:id/decisions` | estimates:a | explicit | — | 7 |
| POST | `/api/v1/estimate-versions/:id/request-revision` | estimates:a | explicit | — | 1 |
| POST | `/api/v1/estimate-versions/:id/send` | estimates:e | explicit | — | 8 |
| GET | `/api/v1/estimate-videos` | estimates:? | generated | — | 1 |
| GET | `/api/v1/estimate-videos/:id` | estimates:? | generated | — | 1 |
| GET | `/api/v1/estimate-videos/:id/file` | estimates:v | explicit | — | 1 |
| GET | `/api/v1/estimate-videos/:id/history` | estimates:v | explicit | — | 1 |
| GET | `/api/v1/estimate-videos/export` | estimates:? | generated | — | 1 |
| GET | `/api/v1/estimates` | estimates:? | generated | — | 19 |
| POST | `/api/v1/estimates` | estimates:c | explicit | — | 54 |
| GET | `/api/v1/estimates/:id` | estimates:? | generated | — | 15 |
| PATCH | `/api/v1/estimates/:id` | estimates:e | explicit | — | 29 |
| DELETE | `/api/v1/estimates/:id/apply-discount-code` | estimates:c | explicit | — | 2 |
| POST | `/api/v1/estimates/:id/apply-discount-code` | estimates:c | explicit | — | 4 |
| POST | `/api/v1/estimates/:id/approve` | estimates:a | explicit | — | 27 |
| POST | `/api/v1/estimates/:id/customer-sign` | estimates:e | explicit | — | 3 |
| GET | `/api/v1/estimates/:id/history` | estimates:v | explicit | — | 3 |
| POST | `/api/v1/estimates/:id/issue-approval-link` | estimates:e | explicit | — | 12 |
| GET | `/api/v1/estimates/:id/lines` | estimates:v | explicit | — | 12 |
| POST | `/api/v1/estimates/:id/lines/:lineId/decline` | estimates:a | explicit | — | 10 |
| POST | `/api/v1/estimates/:id/passkey-sign` | — | explicit | — | 2 |
| POST | `/api/v1/estimates/:id/passkey-sign/options` | — | explicit | — | 1 |
| POST | `/api/v1/estimates/:id/reject` | estimates:a | explicit | — | 8 |
| POST | `/api/v1/estimates/:id/request-approval-otp` | estimates:e | explicit | — | 9 |
| POST | `/api/v1/estimates/:id/revoke-approval-link` | estimates:e | explicit | — | 2 |
| POST | `/api/v1/estimates/:id/sign-on-behalf` | signonbehalf:c | explicit | — | 7 |
| POST | `/api/v1/estimates/:id/sign-with-pin` | — | explicit | — | 2 |
| POST | `/api/v1/estimates/:id/supplements` | estimates:e | explicit | — | 6 |
| POST | `/api/v1/estimates/:id/verify-approval-otp` | estimates:e | explicit | — | 4 |
| GET | `/api/v1/estimates/:id/versions` | estimates:v | explicit | — | 6 |
| POST | `/api/v1/estimates/:id/versions` | estimates:e | explicit | — | 8 |
| POST | `/api/v1/estimates/:id/videos` | estimates:e | explicit | — | 1 |
| GET | `/api/v1/estimates/export` | estimates:? | generated | — | 15 |
| POST | `/api/v1/fleet/check-ins` | jobcards:c | explicit | — | 2 |
| POST | `/api/v1/fleet/jobs/:id/collector-check` | jobcards:e | explicit | — | 1 |
| GET | `/api/v1/fleet/jobs/:id/release` | jobcards:v | explicit | — | 2 |
| POST | `/api/v1/fleet/jobs/:id/release-overrides` | jobcards:e | explicit | — | 2 |
| GET | `/api/v1/gate-passes` | jobcards:? | generated | — | 3 |
| GET | `/api/v1/gate-passes/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/gate-passes/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/gate-passes/export` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/gate-passes/scan` | jobcards:e | explicit | — | 2 |
| GET | `/api/v1/inspection-findings` | jobcards:? | generated | — | 7 |
| POST | `/api/v1/inspection-findings` | jobcards:? | generated | — | 3 |
| DELETE | `/api/v1/inspection-findings/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/inspection-findings/:id` | jobcards:? | generated | — | 6 |
| PATCH | `/api/v1/inspection-findings/:id` | jobcards:? | generated | — | 7 |
| POST | `/api/v1/inspection-findings/:id/advisor-release` | estimates:e | explicit | — | 5 |
| GET | `/api/v1/inspection-findings/:id/history` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/inspection-findings/:id/media` | jobcards:c | explicit | — | 8 |
| POST | `/api/v1/inspection-findings/:id/request-check` | jobcards:e | explicit | — | 6 |
| POST | `/api/v1/inspection-findings/:id/supervisor-decision` | jobcards:a | explicit | — | 5 |
| POST | `/api/v1/inspection-findings/bulk-delete` | jobcards:? | generated | — | 2 |
| POST | `/api/v1/inspection-findings/bulk-update` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/inspection-findings/export` | jobcards:? | generated | — | 4 |
| GET | `/api/v1/inspection-findings/summary` | jobcards:v | explicit | — | 6 |
| GET | `/api/v1/inspection-media` | jobcards:? | generated | — | 2 |
| POST | `/api/v1/inspection-media` | jobcards:? | generated | — | 2 |
| DELETE | `/api/v1/inspection-media/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/inspection-media/:id` | jobcards:? | generated | — | 2 |
| PATCH | `/api/v1/inspection-media/:id` | jobcards:? | generated | — | 3 |
| GET | `/api/v1/inspection-media/:id/file` | jobcards:v | explicit | — | 7 |
| GET | `/api/v1/inspection-media/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/inspection-media/:id/url` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/inspection-media/bulk-delete` | jobcards:? | generated | — | 2 |
| POST | `/api/v1/inspection-media/bulk-update` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/inspection-media/export` | jobcards:? | generated | — | 2 |
| POST | `/api/v1/job-cards/:id/delivery-signoff` | jobcards:e | explicit | — | 8 |
| POST | `/api/v1/job-cards/:id/diagnostic-copies` | jobcards:e | explicit | — | 1 |
| POST | `/api/v1/job-cards/:id/diagnostic-findings` | jobcards:e | explicit | — | 1 |
| POST | `/api/v1/job-cards/:id/diagnostic-labour` | jobcards:e | explicit | — | 2 |
| POST | `/api/v1/job-cards/:id/diagnostic-parts` | jobcards:e | explicit | — | 2 |
| POST | `/api/v1/job-cards/:id/diagnostic-stages` | jobcards:e | explicit | — | 1 |
| POST | `/api/v1/job-cards/:id/gate-pass` | jobcards:e | explicit | — | 11 |
| POST | `/api/v1/job-cards/:id/inspection-findings` | jobcards:c | explicit | — | 12 |
| POST | `/api/v1/job-cards/:id/part-warranties` | jobcards:e | explicit | — | 3 |
| POST | `/api/v1/job-holds/:id/release` | jobcards:e | explicit | — | 2 |
| GET | `/api/v1/job-totals` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/job-totals/:id` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/jobs` | jobcards:? | generated | — | 28 |
| POST | `/api/v1/jobs` | jobcards:? | generated | — | 57 |
| DELETE | `/api/v1/jobs/:id` | jobcards:? | generated | — | 11 |
| GET | `/api/v1/jobs/:id` | jobcards:? | generated | — | 39 |
| PATCH | `/api/v1/jobs/:id` | jobcards:? | generated | — | 17 |
| POST | `/api/v1/jobs/:id/assign` | jobcards:e | explicit | — | 14 |
| GET | `/api/v1/jobs/:id/assignment` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/jobs/:id/assignment/answer` | jobcards:e | explicit | — | 1 |
| POST | `/api/v1/jobs/:id/assignment/respond` | jobcards:e | explicit | — | 2 |
| PUT | `/api/v1/jobs/:id/bay` | jobcards:e | explicit | — | 3 |
| POST | `/api/v1/jobs/:id/cancel` | — | explicit | — | 1 |
| GET | `/api/v1/jobs/:id/cancellation` | jobcards:v | explicit | — | 1 |
| PUT | `/api/v1/jobs/:id/comeback` | jobcards:e | explicit | — | 2 |
| GET | `/api/v1/jobs/:id/expected-duration` | jobcards:v | explicit | — | 2 |
| GET | `/api/v1/jobs/:id/health-check-report` | jobcards:v | explicit | — | 5 |
| GET | `/api/v1/jobs/:id/history` | jobcards:v | explicit | — | 4 |
| POST | `/api/v1/jobs/:id/holds` | jobcards:e | explicit | — | 5 |
| GET | `/api/v1/jobs/:id/issued-parts` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/jobs/:id/notes` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/jobs/:id/notes` | jobcards:e | explicit | — | 1 |
| GET | `/api/v1/jobs/:id/payer` | jobcards:v | explicit | — | 2 |
| PUT | `/api/v1/jobs/:id/payer` | jobcards:e | explicit | — | 4 |
| POST | `/api/v1/jobs/:id/qc-result` | jobcards:a | explicit | — | 4 |
| GET | `/api/v1/jobs/:id/qc-rounds` | jobcards:v | explicit | — | 2 |
| POST | `/api/v1/jobs/:id/qc-rounds` | jobcards:a | explicit | — | 6 |
| GET | `/api/v1/jobs/:id/release-gate` | jobcards:v | explicit | — | 2 |
| GET | `/api/v1/jobs/:id/repair-guides` | jobcards:v | explicit | — | 2 |
| GET | `/api/v1/jobs/:id/repair-guides/:guideId` | jobcards:v | explicit | — | 1 |
| PUT | `/api/v1/jobs/:id/repair-guides/:guideId/steps/:key` | jobcards:e | explicit | — | 1 |
| POST | `/api/v1/jobs/:id/transition` | jobcards:e | explicit | — | 39 |
| GET | `/api/v1/jobs/:id/work-lines` | jobcards:v | explicit | — | 12 |
| POST | `/api/v1/jobs/:id/work-lines/:lineId/done` | jobcards:e | explicit | — | 9 |
| POST | `/api/v1/jobs/:id/work-lines/:lineId/undone` | jobcards:e | explicit | — | 1 |
| POST | `/api/v1/jobs/bulk-delete` | jobcards:? | generated | — | 11 |
| POST | `/api/v1/jobs/bulk-update` | jobcards:? | generated | — | 11 |
| GET | `/api/v1/jobs/export` | jobcards:? | generated | — | 39 |
| GET | `/api/v1/kb/dtc` | jobcards:? | generated | — | 3 |
| GET | `/api/v1/kb/dtc/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/kb/dtc/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/kb/dtc/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/kb/procedures` | jobcards:? | generated | — | 4 |
| GET | `/api/v1/kb/procedures/:id` | jobcards:? | generated | — | 3 |
| GET | `/api/v1/kb/procedures/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/kb/procedures/export` | jobcards:? | generated | — | 3 |
| GET | `/api/v1/part-requests` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/part-requests/:id/approve` | jobcards:v | explicit | — | 2 |
| POST | `/api/v1/part-requests/:id/decline` | jobcards:v | explicit | — | 2 |
| GET | `/api/v1/part-warranties` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/part-warranties/:id` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/part-warranties/:id/close` | jobcards:e | explicit | — | 2 |
| GET | `/api/v1/part-warranties/:id/history` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/part-warranties/:id/photos` | — | explicit | — | 1 |
| GET | `/api/v1/part-warranties/export` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/part-warranty-settings` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/parts/requests/:id/decision` | estimates:a | explicit | — | 3 |
| GET | `/api/v1/parts/requests/:id/offer` | estimates:v | explicit | — | 2 |
| POST | `/api/v1/portal/technician/part-requests` | jobcards:e | explicit | — | 2 |
| GET | `/api/v1/quality-control` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/quality-control/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/quality-control/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/quality-control/export` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/reception/queue` | appointments:v | explicit | — | 2 |
| POST | `/api/v1/reception/queue` | appointments:c | explicit | — | 4 |
| POST | `/api/v1/reception/queue/:id/transition` | appointments:e | explicit | — | 3 |
| POST | `/api/v1/repair-guides` | jobcards:c | explicit | — | 1 |
| GET | `/api/v1/repair-guides/:id` | jobcards:v | explicit | — | 1 |
| PUT | `/api/v1/repair-guides/:id` | jobcards:c | explicit | — | 1 |
| GET | `/api/v1/reports/declined-jobs` | estimates:v | explicit | — | 1 |
| GET | `/api/v1/reports/workshop` | jobcards:v | explicit | — | 4 |
| GET | `/api/v1/service-bays` | jobcards:? | generated | — | 3 |
| POST | `/api/v1/service-bays` | jobcards:? | generated | — | 3 |
| DELETE | `/api/v1/service-bays/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/service-bays/:id` | jobcards:? | generated | — | 2 |
| PATCH | `/api/v1/service-bays/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/service-bays/:id/history` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/service-bays/bulk-delete` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/service-bays/bulk-update` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/service-bays/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/service-catalog` | appointments:? | generated | — | 1 |
| POST | `/api/v1/service-catalog` | appointments:? | generated | — | 3 |
| DELETE | `/api/v1/service-catalog/:id` | appointments:? | generated | — | 1 |
| GET | `/api/v1/service-catalog/:id` | appointments:? | generated | — | 1 |
| PATCH | `/api/v1/service-catalog/:id` | appointments:? | generated | — | 1 |
| GET | `/api/v1/service-catalog/:id/history` | appointments:v | explicit | — | **0** |
| POST | `/api/v1/service-catalog/bulk-delete` | appointments:? | generated | — | **0** |
| POST | `/api/v1/service-catalog/bulk-update` | appointments:? | generated | — | **0** |
| GET | `/api/v1/service-catalog/export` | appointments:? | generated | — | 1 |
| GET | `/api/v1/services` | jobcards:? | generated | — | 4 |
| GET | `/api/v1/services/:id` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/services/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/services/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/towing/providers` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/towing/providers` | jobcards:? | generated | — | 2 |
| DELETE | `/api/v1/towing/providers/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/towing/providers/:id` | jobcards:? | generated | — | 2 |
| PATCH | `/api/v1/towing/providers/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/towing/providers/:id/history` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/towing/providers/bulk-delete` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/towing/providers/bulk-update` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/towing/providers/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/towing/requests` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/towing/requests` | jobcards:? | generated | — | 2 |
| DELETE | `/api/v1/towing/requests/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/towing/requests/:id` | jobcards:? | generated | — | 2 |
| PATCH | `/api/v1/towing/requests/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/towing/requests/:id/history` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/towing/requests/bulk-delete` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/towing/requests/bulk-update` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/towing/requests/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/towing/route-plan` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/towing/summary` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/towing/trucks` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/towing/trucks` | jobcards:? | generated | — | 2 |
| DELETE | `/api/v1/towing/trucks/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/towing/trucks/:id` | jobcards:? | generated | — | 1 |
| PATCH | `/api/v1/towing/trucks/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/towing/trucks/:id/history` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/towing/trucks/bulk-delete` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/towing/trucks/bulk-update` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/towing/trucks/export` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/vehicle-checklists` | jobcards:? | generated | — | 2 |
| POST | `/api/v1/vehicle-checklists` | — | explicit | — | 3 |
| GET | `/api/v1/vehicle-checklists/:id` | jobcards:? | generated | — | 2 |
| POST | `/api/v1/vehicle-checklists/:id/answers` | — | explicit | — | 3 |
| GET | `/api/v1/vehicle-checklists/:id/history` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/vehicle-checklists/:id/photos` | — | explicit | — | 1 |
| GET | `/api/v1/vehicle-checklists/export` | jobcards:? | generated | — | 2 |
| GET | `/api/v1/vehicle-walkarounds` | jobcards:? | generated | — | 1 |
| POST | `/api/v1/vehicle-walkarounds` | — | explicit | — | 5 |
| GET | `/api/v1/vehicle-walkarounds/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/vehicle-walkarounds/:id/history` | jobcards:v | explicit | — | 1 |
| POST | `/api/v1/vehicle-walkarounds/:id/photos` | — | explicit | — | 2 |
| GET | `/api/v1/vehicle-walkarounds/export` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/video-estimates` | estimates:v | explicit | — | 1 |
| GET | `/api/v1/waiting-room/displays` | appointments:v | explicit | — | 1 |
| POST | `/api/v1/waiting-room/displays` | appointments:e | explicit | — | 2 |
| POST | `/api/v1/waiting-room/displays/:id/revoke` | appointments:e | explicit | — | 1 |
| GET | `/api/v1/workshop-photos` | jobcards:? | generated | — | 4 |
| GET | `/api/v1/workshop-photos/:id` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/workshop-photos/:id/file` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/workshop-photos/:id/history` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/workshop-photos/export` | jobcards:? | generated | — | 1 |
| GET | `/api/v1/workshop/bays/board` | jobcards:v | explicit | — | 3 |
| GET | `/api/v1/workshop/blocked-work` | jobcards:v | explicit | — | 2 |
| GET | `/api/v1/workshop/check-in-policy` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/workshop/checklists/summary` | jobcards:v | explicit | — | 2 |
| GET | `/api/v1/workshop/qc-checklist` | jobcards:v | explicit | — | 4 |
| GET | `/api/v1/workshop/qc/results` | jobcards:v | explicit | — | 2 |
| GET | `/api/v1/workshop/qc/summary` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/workshop/service-templates/summary` | estimates:v | explicit | — | 1 |
| GET | `/api/v1/workshop/stuck-jobs` | jobcards:v | explicit | — | 2 |
| GET | `/api/v1/workshop/unassigned-jobs` | jobcards:v | explicit | — | 1 |
| GET | `/api/v1/workshop/walkarounds/summary` | jobcards:v | explicit | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

### `APPOINTMENT_STATUS_TRANSITIONS` (appointment)

**Declared transition table** — 5 states, 8 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  awaiting --> confirmed
  awaiting --> cancelled
  awaiting --> no_show
  awaiting --> completed
  confirmed --> awaiting
  confirmed --> cancelled
  confirmed --> no_show
  confirmed --> completed
```

### `DECLINED_JOB_STATUS_TRANSITIONS` (declined-job)

**Declared transition table** — 7 states, 22 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  declined --> follow_up_scheduled
  declined --> contacted
  declined --> reconsidering
  declined --> approved_later
  declined --> permanently_declined
  declined --> expired
  follow_up_scheduled --> contacted
  follow_up_scheduled --> reconsidering
  follow_up_scheduled --> approved_later
  follow_up_scheduled --> permanently_declined
  follow_up_scheduled --> expired
  contacted --> follow_up_scheduled
  contacted --> reconsidering
  contacted --> approved_later
  contacted --> permanently_declined
  contacted --> expired
  reconsidering --> follow_up_scheduled
  reconsidering --> contacted
  reconsidering --> approved_later
  reconsidering --> permanently_declined
  reconsidering --> expired
  approved_later --> reconsidering
```

### `ESTIMATE_STATUS_TRANSITIONS` (estimate)

**Declared transition table** — 5 states, 10 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> sent
  draft --> approved
  draft --> rejected
  draft --> expired
  sent --> draft
  sent --> approved
  sent --> rejected
  sent --> expired
  expired --> draft
  expired --> rejected
```

### `INSPECTION_MEDIA_STAGE_TRANSITIONS` (inspection)

**Declared transition table** — 2 states, 0 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
```

### `INSPECTION_FINDING_REVIEW_TRANSITIONS` (inspection)

**Declared transition table** — 7 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  recorded --> check_requested
  check_requested --> supervisor_approved
  check_requested --> supervisor_declined
  supervisor_approved --> advisor_released
  advisor_released --> customer_approved
  advisor_released --> customer_declined
```

### `JOB_PART_REQUEST_STATUS_TRANSITIONS` (job-part-request)

**Declared transition table** — 4 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  requested --> approved
  requested --> declined
  approved --> issued
  approved --> declined
```

### `JOB_STATUS_TRANSITIONS` (jobCard)

**Declared transition table** — 5 states, 5 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending --> in_progress
  pending --> cancelled
  in_progress --> completed
  in_progress --> cancelled
  completed --> delivered
```

### `JOB_STAGE_TRANSITIONS` (jobCard)

**Declared transition table** — 8 states, 10 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  checkin --> inspection
  inspection --> estimate
  estimate --> repair
  estimate --> inspection
  repair --> qc
  repair --> estimate
  qc --> delivery
  qc --> repair
  delivery --> invoiced
  invoiced --> closed
```

### `JOB_ASSIGNMENT_STATUS_TRANSITIONS` (jobCard)

**Declared transition table** — 4 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  offered --> accepted
  offered --> rejected
  offered --> change_requested
  change_requested --> offered
  change_requested --> accepted
  change_requested --> rejected
```

### `DISCOUNT_CODE_STATUS_TRANSITIONS` (promotion)

**Declared transition table** — 2 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> paused
  paused --> active
```

### `TOW_TRANSITIONS` (towing)

**Declared transition table** — 7 states, 9 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  requested --> dispatched
  requested --> cancelled
  dispatched --> en_route
  dispatched --> cancelled
  en_route --> arrived
  en_route --> cancelled
  arrived --> towing
  arrived --> cancelled
  towing --> delivered
```

### `RECEPTION_QUEUE_TRANSITIONS` (workshop-floor)

**Declared transition table** — 4 states, 5 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  waiting --> called
  waiting --> left
  called --> served
  called --> waiting
  called --> left
```

### `reminderStatus` (crm-loyalty)

**State set only** — states: `queued`, `sent_mock`, `accepted`, `refused_unconfigured`, `failed`. No transition table is declared; legal moves are whatever the route handlers check.

### `fleetReleaseOverrideStatus` (fleet-flow)

**State set only** — states: `pending`, `approved`, `declined`, `used`. No transition table is declared; legal moves are whatever the route handlers check.

### `gatePassStatus` (gatePass)

**State set only** — states: `issued`, `used`. No transition table is declared; legal moves are whatever the route handlers check.

### `estimateVersionStatus` (job-core)

**State set only** — states: `draft`, `sent`, `revision_requested`, `decided`, `superseded`. No transition table is declared; legal moves are whatever the route handlers check.

### `towProviderStatus` (towing)

**State set only** — states: `active`, `inactive`. No transition table is declared; legal moves are whatever the route handlers check.

### `towTruckStatus` (towing)

**State set only** — states: `available`, `busy`, `out_of_service`. No transition table is declared; legal moves are whatever the route handlers check.

### `serviceBayStatus` (workshop-ops)

**State set only** — states: `active`, `blocked`. No transition table is declared; legal moves are whatever the route handlers check.

### `vehicleChecklistStatus` (workshop-ops)

**State set only** — states: `in_progress`, `completed`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-AppointmentCalendar | `/appointment-calendar` | app | data-backed | yes | yes | yes | verified | yes |
| D-Appointments | `/appointments` | app | data-backed | yes | yes | yes | verified | yes |
| D-DeclinedJobs | `/declined-jobs` | app | data-backed | yes | yes | yes | verified | yes |
| D-CannedJobs | `/canned-jobs` | app | data-backed | yes | yes | yes | verified | yes |
| D-HealthCheckReport | `/customer-portal/health-check-report` | app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerApproval | `/customer-approval` | app | data-backed | yes | yes | yes | verified | yes |
| D-DiagnosticReport | `/diagnostic-report` | app | data-backed | yes | yes | yes | verified | yes |
| D-EstimateDetail | `/estimate-detail` | app | data-backed | yes | yes | yes | verified | yes |
| D-Estimates | `/estimates` | app | data-backed | yes | yes | yes | verified | yes |
| D-JobCardDetail | `/job-card-detail` | app | data-backed | yes | yes | yes | verified | yes |
| D-JobCards | `/job-cards` | app | data-backed | yes | yes | yes | verified | yes |
| D-OBDDiagnostics | `/obddiagnostics` | app | data-backed | yes | yes | yes | verified | yes |
| D-Smart-Damage-Assessment | `/smart-damage-assessment` | app | data-backed | yes | yes | yes | verified | yes |
| D-WorkshopCheckIn | `/workshop-check-in` | app | data-backed | yes | yes | yes | verified | yes |
| D-WorkshopDelivery | `/workshop-delivery` | app | data-backed | yes | yes | yes | verified | yes |
| D-WorkshopEstimate | `/workshop-estimate` | app | data-backed | yes | yes | yes | verified | yes |
| D-WorkshopInspection | `/workshop-inspection` | app | data-backed | yes | yes | yes | verified | yes |
| D-WorkshopQC | `/workshop-qc` | app | data-backed | yes | yes | yes | verified | yes |
| D-WorkshopSignature | `/workshop-signature` | app | data-backed | yes | yes | yes | verified | yes |
| D-Blocked-Work | `/blocked-work` | app | data-backed | yes | yes | yes | verified | yes |
| D-Reception-Queue | `/reception-queue` | app | data-backed | yes | yes | yes | verified | yes |
| D-BookAppointment | `/book-appointment` | app | data-backed | yes | yes | yes | verified | yes |
| D-Floor-Board | `/floor-board` | app | data-backed | yes | yes | yes | verified | yes |
| D-GatePass | `/gate-pass` | app | data-backed | yes | yes | yes | verified | yes |
| D-Quotes | `/quotes` | app | data-backed | yes | yes | yes | verified | yes |
| D-Quote-New | `/quotes/new` | app | data-backed | yes | yes | yes | verified | yes |
| D-Fleet-Check-In | `/fleet-check-in` | app | mock | yes | yes | yes | verified | yes |
| D-Fleet-Estimate | `/fleet-estimate` | app | mock | yes | yes | yes | verified | yes |
| D-Fleet-Repair-QC | `/fleet-repair-qc` | app | mock | yes | yes | yes | verified | yes |
| D-Fleet-Release | `/fleet-release` | app | mock | yes | yes | yes | verified | yes |
| D-Fleet-Manager-Home | `/fleet-manager` | app | mock | yes | yes | yes | verified | yes |
| D-Fleet-Manager-Approvals | `/fleet-manager/approvals` | app | mock | yes | yes | yes | verified | yes |
| D-Fleet-Manager-Statement | `/fleet-manager/statement` | app | mock | yes | yes | yes | verified | yes |
| D-Insurer-Review | `/insurer-portal/review` | app | data-backed | yes | yes | yes | verified | yes |
| F-013 | `/appointment-reminders` | app | data-backed | yes | yes | yes | verified | yes |
| F-014 | `/calendar` | app | data-backed | yes | yes | yes | verified | yes |
| F-015 | `/workshop-calendar` | app | data-backed | yes | yes | yes | verified | yes |
| F-016 | `/ai-scheduling` | app | data-backed | yes | yes | yes | verified | yes |
| F-017 | `/smart-assignment` | app | data-backed | yes | yes | yes | verified | yes |
| F-018 | `/routing-optimizer` | app | data-backed | yes | yes | yes | verified | yes |
| F-021 | `/vehicle-inspections` | app | data-backed | yes | yes | yes | verified | yes |
| F-022 | `/vehicle-checklist` | app | data-backed | yes | yes | yes | verified | yes |
| F-032 | `/towing-assistance` | app | data-backed | yes | yes | yes | verified | yes |
| F-033 | `/towing-services` | app | data-backed | yes | yes | yes | verified | yes |
| F-035 | `/digital-vehicle-walkaround` | app | data-backed | yes | yes | yes | verified | yes |
| F-037 | `/diagnostics-obd-hub` | app | data-backed | yes | yes | yes | verified | yes |
| F-038 | `/predictive-diagnostics` | app | data-backed | yes | yes | yes | verified | yes |
| F-042 | `/service-templates` | app | data-backed | yes | yes | yes | verified | yes |
| F-043 | `/service-bay-dashboard` | app | data-backed | yes | yes | yes | verified | yes |
| F-044 | `/live-service-tracking` | app | data-backed | yes | yes | yes | verified | yes |
| F-045 | `/quality-control` | app | data-backed | yes | yes | yes | verified | yes |
| F-046 | `/computer-vision-qc` | app | data-backed | yes | yes | yes | verified | yes |
| F-049 | `/video-estimates` | app | data-backed | yes | yes | yes | verified | yes |
| F-057 | `/smart-parts-recommender` | app | data-backed | yes | yes | yes | verified | yes |
| F-058 | `/smart-parts-recommendations` | app | data-backed | yes | yes | yes | verified | yes |
| F-090 | `/technician-portal-dashboard` | app | data-backed | yes | yes | yes | verified | yes |
| F-091 | `/technician-portal-my-jobs` | app | data-backed | yes | yes | yes | verified | yes |
| F-207 | `/drone-inspection` | app | external dependency | — | — | — | verified | yes |
| R-job-detail | `/job-detail` | app | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **7 of 59 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **4 of 338 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **8 lifecycles (`reminderStatus`, `fleetReleaseOverrideStatus`, `gatePassStatus`, `estimateVersionStatus`, `towProviderStatus`, `towTruckStatus`, `serviceBayStatus`, `vehicleChecklistStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **9 of 16 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **1 of 59 screens declare no error state**, and 1 declare no loading state. Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema/` |
| Endpoints and guards | `server/src/routes/ai.ts`, `server/src/routes/appointment-reminders.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/appointment-series.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
