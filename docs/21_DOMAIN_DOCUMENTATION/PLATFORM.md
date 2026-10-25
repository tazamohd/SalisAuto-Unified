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

# Domain — Administration and platform

**Status:** GENERATED · **Capability:** CAP-PLATFORM · **Sources as of:** 2026-10-25

## Purpose and scope

This domain serves the objective **OBJ-CONTROL** (Keep financial control auditable). It comprises 152 screens, 236 API endpoints and 5 entities, gated by the `admin`, `departments`, `settings`, `superadmin`, `dashboard`, `network`, `ungated`, `platform` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `admin:vcedax` `departments:vcedax` `settings:vcedax` `superadmin:vcedax` `dashboard:vedx` `network:vcedax` |
| superadmin | platform | unlimited | `admin:vcedax` `departments:vcedax` `settings:vcedax` `superadmin:vcedax` `dashboard:vedx` `network:v` |
| manager | branch | SAR 50,000 | `admin:v` `departments:v` `settings:ve` `dashboard:vedx` `network:vcedx` |
| advisor | branch | SAR 5,000 | `dashboard:ved` |
| technician | own | may not approve | `dashboard:ved` |
| qc | branch | may not approve | `dashboard:ved` |
| parts | branch | SAR 10,000 | `dashboard:ved` `network:vced` |
| accountant | all | SAR 25,000 | `departments:v` `dashboard:vedx` |
| hr | all | SAR 15,000 | `departments:vc` `dashboard:ved` |
| frontdesk | branch | may not approve | `dashboard:ved` |
| callcenter | all | may not approve | `dashboard:ved` |
| procurement | all | SAR 20,000 | `dashboard:ved` `network:vcedax` |
| supplier | external | may not approve | `network:vce` |
| test | all | unlimited | `admin:vcedax` `departments:vcedax` `settings:vcedax` `superadmin:vcedax` `dashboard:vcedax` `network:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `branches` | 30 | yes | yes | yes | yes | — |
| `departments` | 15 | yes | yes | yes | yes | — |
| `notifications` | 15 | yes | yes | yes | yes | — |
| `integrations` | 29 | yes | yes | yes | yes | — |
| `documents` | 19 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `branches` | `org_id` | `organizations` | mandatory | FK |
| `branches` | `branch_id` | `branches` | optional | **convention only** |
| `departments` | `org_id` | `organizations` | mandatory | FK |
| `departments` | `branch_id` | `branches` | optional | **convention only** |
| `notifications` | `org_id` | `organizations` | mandatory | FK |
| `notifications` | `branch_id` | `branches` | optional | **convention only** |
| `integrations` | `org_id` | `organizations` | mandatory | FK |
| `integrations` | `branch_id` | `branches` | optional | **convention only** |
| `documents` | `org_id` | `organizations` | mandatory | FK |
| `documents` | `branch_id` | `branches` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/admin/access-policy` | — | explicit | — | 1 |
| PATCH | `/api/v1/admin/access-policy` | — | explicit | — | 1 |
| GET | `/api/v1/admin/departments` | departments:v | generated | — | 2 |
| POST | `/api/v1/admin/departments` | departments:c | generated | — | 4 |
| DELETE | `/api/v1/admin/departments/:id` | departments:d | generated | — | 3 |
| GET | `/api/v1/admin/departments/:id` | departments:v | generated | — | 2 |
| PATCH | `/api/v1/admin/departments/:id` | departments:e | generated | — | 4 |
| GET | `/api/v1/admin/departments/:id/history` | departments:v | explicit | — | 1 |
| POST | `/api/v1/admin/departments/bulk-delete` | departments:d | generated | — | 2 |
| POST | `/api/v1/admin/departments/bulk-update` | departments:e | generated | — | 2 |
| GET | `/api/v1/admin/departments/export` | departments:x | generated | — | 2 |
| GET | `/api/v1/admin/feature-flags` | — | explicit | — | 1 |
| DELETE | `/api/v1/admin/feature-flags/:key` | — | explicit | — | 1 |
| PUT | `/api/v1/admin/feature-flags/:key` | — | explicit | — | 1 |
| GET | `/api/v1/admin/rbac-matrix` | — | explicit | — | 1 |
| POST | `/api/v1/admin/rbac-matrix` | — | explicit | — | 1 |
| GET | `/api/v1/admin/rbac-matrix/:id/history` | admin:v | explicit | — | **0** |
| GET | `/api/v1/admin/rbac-matrix/:module` | — | explicit | — | **0** |
| DELETE | `/api/v1/admin/rbac-matrix/:module/:role` | — | explicit | — | 2 |
| GET | `/api/v1/admin/rbac-matrix/:module/:role` | — | explicit | — | 1 |
| PATCH | `/api/v1/admin/rbac-matrix/:module/:role` | — | explicit | — | 2 |
| POST | `/api/v1/admin/rbac-matrix/bulk` | — | explicit | — | **0** |
| GET | `/api/v1/admin/staff` | admin:v | explicit | — | 2 |
| POST | `/api/v1/admin/staff` | admin:c | explicit | — | 6 |
| PATCH | `/api/v1/admin/staff/:id/expiry` | admin:e | explicit | — | 1 |
| POST | `/api/v1/admin/staff/:id/reset-password` | admin:e | explicit | — | 2 |
| GET | `/api/v1/admin/user-access-grants` | — | explicit | — | 1 |
| PUT | `/api/v1/admin/user-access-grants` | — | explicit | — | 1 |
| DELETE | `/api/v1/admin/user-access-grants/:id` | — | explicit | — | 2 |
| POST | `/api/v1/auth/impersonation/end` | — | explicit | — | 1 |
| GET | `/api/v1/backup/drills` | superadmin:v | explicit | — | 1 |
| POST | `/api/v1/backup/drills` | superadmin:c | explicit | — | 1 |
| GET | `/api/v1/branches` | dashboard:v | generated | — | 4 |
| POST | `/api/v1/branches` | dashboard:c | generated | — | 3 |
| GET | `/api/v1/branches/:id` | dashboard:v | generated | — | 3 |
| PATCH | `/api/v1/branches/:id` | dashboard:e | generated | — | 3 |
| GET | `/api/v1/branches/:id/history` | dashboard:v | explicit | — | 1 |
| POST | `/api/v1/branches/bulk-update` | dashboard:e | generated | — | 2 |
| GET | `/api/v1/branches/export` | dashboard:x | generated | — | 3 |
| GET | `/api/v1/brand-profile` | admin:v | explicit | — | 1 |
| PUT | `/api/v1/brand-profile` | admin:e | explicit | — | 1 |
| PUT | `/api/v1/brand-profile/branches/:branchId` | admin:e | explicit | — | 1 |
| GET | `/api/v1/branded-documents` | — | explicit | — | 1 |
| POST | `/api/v1/branded-documents` | — | explicit | — | 1 |
| GET | `/api/v1/branded-documents/:id/file` | — | explicit | — | 1 |
| POST | `/api/v1/branded-documents/:id/send` | — | explicit | — | 1 |
| POST | `/api/v1/branded-documents/preview` | — | explicit | — | 1 |
| PUT | `/api/v1/crm/loyalty/settings` | settings:e | explicit | — | 1 |
| GET | `/api/v1/dashboard-widgets` | dashboard:v | generated | — | 3 |
| GET | `/api/v1/dashboard-widgets/:id` | dashboard:v | generated | — | 3 |
| GET | `/api/v1/dashboard-widgets/:id/history` | dashboard:v | explicit | — | 1 |
| PUT | `/api/v1/dashboard-widgets/:widgetKey` | dashboard:e | explicit | — | 4 |
| GET | `/api/v1/dashboard-widgets/export` | dashboard:x | generated | — | 3 |
| POST | `/api/v1/data-import/:entity` | admin:c | explicit | — | 1 |
| DELETE | `/api/v1/devices/push-token` | — | explicit | — | 1 |
| POST | `/api/v1/devices/push-token` | — | explicit | — | 3 |
| GET | `/api/v1/devices/push-tokens` | — | explicit | — | 1 |
| POST | `/api/v1/discount-codes` | settings:e | explicit | — | 1 |
| PATCH | `/api/v1/discount-codes/:id` | settings:e | explicit | — | 1 |
| GET | `/api/v1/document-templates` | admin:v | generated | — | 1 |
| POST | `/api/v1/document-templates` | admin:c | generated | — | 3 |
| DELETE | `/api/v1/document-templates/:id` | admin:d | generated | — | 1 |
| GET | `/api/v1/document-templates/:id` | admin:v | generated | — | 2 |
| PATCH | `/api/v1/document-templates/:id` | admin:e | generated | — | 1 |
| GET | `/api/v1/document-templates/:id/history` | admin:v | explicit | — | **0** |
| POST | `/api/v1/document-templates/bulk-delete` | admin:d | generated | — | 1 |
| POST | `/api/v1/document-templates/bulk-update` | admin:e | generated | — | 1 |
| GET | `/api/v1/document-templates/export` | admin:x | generated | — | 2 |
| POST | `/api/v1/document-templates/preview` | admin:v | explicit | — | 1 |
| GET | `/api/v1/documents` | admin:v | generated | — | 1 |
| POST | `/api/v1/documents` | admin:c | generated | — | 1 |
| DELETE | `/api/v1/documents/:id` | admin:d | generated | — | 1 |
| GET | `/api/v1/documents/:id` | admin:v | generated | — | 2 |
| PATCH | `/api/v1/documents/:id` | admin:e | generated | — | 1 |
| GET | `/api/v1/documents/:id/file` | admin:v | explicit | — | 1 |
| GET | `/api/v1/documents/:id/history` | admin:v | explicit | — | **0** |
| POST | `/api/v1/documents/bulk-delete` | admin:d | generated | — | 1 |
| POST | `/api/v1/documents/bulk-update` | admin:e | generated | — | 1 |
| GET | `/api/v1/documents/export` | admin:x | generated | — | 2 |
| POST | `/api/v1/documents/upload` | admin:c | explicit | — | 3 |
| GET | `/api/v1/erasure-requests` | admin:v | explicit | — | 1 |
| POST | `/api/v1/erasure-requests` | admin:e | explicit | — | 1 |
| GET | `/api/v1/erasure-requests/:id` | admin:v | explicit | — | 1 |
| POST | `/api/v1/erasure-requests/:id/execute` | admin:x | explicit | — | 1 |
| POST | `/api/v1/erasure-requests/:id/identify` | admin:e | explicit | — | 1 |
| POST | `/api/v1/erasure-requests/:id/refuse` | admin:e | explicit | — | 1 |
| POST | `/api/v1/erasure-requests/:id/verify-identity` | admin:e | explicit | — | 1 |
| POST | `/api/v1/erasure-requests/:id/verify-identity-official` | admin:e | explicit | — | 1 |
| GET | `/api/v1/feature-flags` | — | explicit | — | 3 |
| GET | `/api/v1/franchise/royalty-summary` | admin:v | explicit | — | 1 |
| GET | `/api/v1/franchise/units` | admin:v | generated | — | 2 |
| POST | `/api/v1/franchise/units` | admin:c | generated | — | 2 |
| DELETE | `/api/v1/franchise/units/:id` | admin:d | generated | — | 1 |
| GET | `/api/v1/franchise/units/:id` | admin:v | generated | — | 2 |
| PATCH | `/api/v1/franchise/units/:id` | admin:e | generated | — | 1 |
| GET | `/api/v1/franchise/units/:id/history` | admin:v | explicit | — | **0** |
| POST | `/api/v1/franchise/units/bulk-delete` | admin:d | generated | — | 1 |
| POST | `/api/v1/franchise/units/bulk-update` | admin:e | generated | — | 1 |
| GET | `/api/v1/franchise/units/export` | admin:x | generated | — | 2 |
| GET | `/api/v1/integration-center` | settings:v | explicit | — | 1 |
| GET | `/api/v1/integration-center/:key` | settings:v | explicit | — | 1 |
| DELETE | `/api/v1/integration-center/:key/credentials` | settings:e | explicit | — | 1 |
| PUT | `/api/v1/integration-center/:key/credentials` | settings:e | explicit | — | 1 |
| GET | `/api/v1/integration-center/:key/events` | settings:v | explicit | — | 1 |
| POST | `/api/v1/integration-center/:key/health-check` | settings:e | explicit | — | 1 |
| POST | `/api/v1/integration-center/:key/sync` | settings:e | explicit | — | 1 |
| PUT | `/api/v1/integration-center/:key/sync` | settings:e | explicit | — | 1 |
| GET | `/api/v1/integrations` | settings:v | generated | — | 2 |
| GET | `/api/v1/integrations/:id` | settings:v | generated | — | 4 |
| GET | `/api/v1/integrations/:id/history` | settings:v | explicit | — | 2 |
| GET | `/api/v1/integrations/export` | settings:x | generated | — | 2 |
| POST | `/api/v1/integrations/oem-subscriptions` | settings:c | explicit | — | 3 |
| PATCH | `/api/v1/integrations/oem-subscriptions/:id` | settings:e | explicit | — | 2 |
| GET | `/api/v1/integrations/oem-subscriptions/summary` | settings:v | explicit | — | 1 |
| GET | `/api/v1/integrations/oem-tools` | settings:v | generated | — | 4 |
| GET | `/api/v1/integrations/oem-tools/:id` | settings:v | generated | — | 2 |
| GET | `/api/v1/integrations/oem-tools/:id/history` | settings:v | explicit | — | 1 |
| GET | `/api/v1/integrations/oem-tools/export` | settings:x | generated | — | 2 |
| PUT | `/api/v1/job-timer/settings` | settings:e | explicit | — | 2 |
| GET | `/api/v1/notification-preferences` | — | explicit | — | 1 |
| PUT | `/api/v1/notification-preferences/:category` | — | explicit | — | 1 |
| GET | `/api/v1/notifications` | dashboard:v | generated | — | 5 |
| POST | `/api/v1/notifications` | dashboard:c | generated | — | 3 |
| DELETE | `/api/v1/notifications/:id` | dashboard:d | generated | — | 2 |
| GET | `/api/v1/notifications/:id` | dashboard:v | generated | — | 5 |
| PATCH | `/api/v1/notifications/:id` | dashboard:e | generated | — | 2 |
| GET | `/api/v1/notifications/:id/history` | dashboard:v | explicit | — | 1 |
| POST | `/api/v1/notifications/bulk-delete` | dashboard:d | generated | — | 2 |
| POST | `/api/v1/notifications/bulk-update` | dashboard:e | generated | — | 2 |
| POST | `/api/v1/notifications/events` | dashboard:c | explicit | — | 2 |
| GET | `/api/v1/notifications/export` | dashboard:x | generated | — | 5 |
| GET | `/api/v1/org-decisions` | settings:v | explicit | — | 2 |
| GET | `/api/v1/org-settings` | settings:v | explicit | — | 3 |
| DELETE | `/api/v1/org-settings/branches/:branchId` | settings:e | explicit | — | 2 |
| PATCH | `/api/v1/org-settings/branches/:branchId` | settings:e | explicit | — | 2 |
| GET | `/api/v1/org-settings/effective` | — | explicit | — | 1 |
| PATCH | `/api/v1/org-settings/org` | settings:e | explicit | — | 4 |
| GET | `/api/v1/organization` | — | explicit | — | 5 |
| PATCH | `/api/v1/organization` | admin:e | explicit | — | 1 |
| POST | `/api/v1/part-warranties/:id/photos` | — | explicit | — | 1 |
| POST | `/api/v1/part-warranty-claims/:id/transition` | — | explicit | — | 1 |
| PUT | `/api/v1/part-warranty-settings` | settings:e | explicit | — | 1 |
| GET | `/api/v1/parts-network/members` | network:v | generated | — | 3 |
| POST | `/api/v1/parts-network/members` | network:c | generated | — | 4 |
| DELETE | `/api/v1/parts-network/members/:id` | network:d | generated | — | 3 |
| GET | `/api/v1/parts-network/members/:id` | network:v | generated | — | 3 |
| PATCH | `/api/v1/parts-network/members/:id` | network:e | generated | — | 4 |
| GET | `/api/v1/parts-network/members/:id/history` | network:v | explicit | — | 1 |
| POST | `/api/v1/parts-network/members/bulk-delete` | network:d | generated | — | 2 |
| POST | `/api/v1/parts-network/members/bulk-update` | network:e | generated | — | 2 |
| GET | `/api/v1/parts-network/members/export` | network:x | generated | — | 3 |
| GET | `/api/v1/parts-network/orders` | network:v | generated | — | 7 |
| POST | `/api/v1/parts-network/orders` | network:c | generated | — | 8 |
| DELETE | `/api/v1/parts-network/orders/:id` | network:d | generated | — | 3 |
| GET | `/api/v1/parts-network/orders/:id` | network:v | generated | — | 3 |
| PATCH | `/api/v1/parts-network/orders/:id` | network:e | generated | — | 4 |
| GET | `/api/v1/parts-network/orders/:id/history` | network:v | explicit | — | 1 |
| POST | `/api/v1/parts-network/orders/bulk-delete` | network:d | generated | — | 2 |
| POST | `/api/v1/parts-network/orders/bulk-update` | network:e | generated | — | 2 |
| GET | `/api/v1/parts-network/orders/export` | network:x | generated | — | 3 |
| GET | `/api/v1/parts-network/quotations` | network:v | generated | — | 7 |
| POST | `/api/v1/parts-network/quotations` | network:c | generated | — | 8 |
| DELETE | `/api/v1/parts-network/quotations/:id` | network:d | generated | — | 3 |
| GET | `/api/v1/parts-network/quotations/:id` | network:v | generated | — | 4 |
| PATCH | `/api/v1/parts-network/quotations/:id` | network:e | generated | — | 5 |
| POST | `/api/v1/parts-network/quotations/:id/accept` | network:a | explicit | — | 5 |
| GET | `/api/v1/parts-network/quotations/:id/history` | network:v | explicit | — | 1 |
| POST | `/api/v1/parts-network/quotations/bulk-delete` | network:d | generated | — | 2 |
| POST | `/api/v1/parts-network/quotations/bulk-update` | network:e | generated | — | 3 |
| GET | `/api/v1/parts-network/quotations/export` | network:x | generated | — | 4 |
| GET | `/api/v1/parts-network/requests` | network:v | generated | — | 16 |
| POST | `/api/v1/parts-network/requests` | network:c | generated | — | 9 |
| DELETE | `/api/v1/parts-network/requests/:id` | network:d | generated | — | 3 |
| GET | `/api/v1/parts-network/requests/:id` | network:v | generated | — | 3 |
| PATCH | `/api/v1/parts-network/requests/:id` | network:e | generated | — | 4 |
| GET | `/api/v1/parts-network/requests/:id/history` | network:v | explicit | — | 1 |
| POST | `/api/v1/parts-network/requests/bulk-delete` | network:d | generated | — | 2 |
| POST | `/api/v1/parts-network/requests/bulk-update` | network:e | generated | — | 2 |
| GET | `/api/v1/parts-network/requests/export` | network:x | generated | — | 3 |
| GET | `/api/v1/platform/audit` | — | explicit | — | 1 |
| GET | `/api/v1/platform/impersonation` | — | explicit | — | 1 |
| POST | `/api/v1/platform/impersonation` | — | explicit | — | 1 |
| DELETE | `/api/v1/platform/impersonation/:id` | — | explicit | — | 1 |
| GET | `/api/v1/platform/organizations` | — | explicit | — | 2 |
| GET | `/api/v1/platform/organizations/:id` | — | explicit | — | 1 |
| POST | `/api/v1/platform/organizations/:id/activate` | — | explicit | — | 1 |
| POST | `/api/v1/platform/organizations/:id/admin-ip-allowlist/disable` | — | explicit | — | 2 |
| POST | `/api/v1/platform/organizations/:id/suspend` | — | explicit | — | 1 |
| GET | `/api/v1/platform/registrations` | — | explicit | — | 1 |
| GET | `/api/v1/platform/registrations/:id` | — | explicit | — | 1 |
| POST | `/api/v1/platform/registrations/:id/registry-check` | — | explicit | — | 1 |
| POST | `/api/v1/platform/registrations/:id/verification/:state` | — | explicit | — | 1 |
| GET | `/api/v1/portal/customer/messages` | — | explicit | — | 1 |
| POST | `/api/v1/portal/customer/messages` | — | explicit | — | 1 |
| GET | `/api/v1/portal/customer/profile` | — | explicit | — | 1 |
| PATCH | `/api/v1/portal/customer/profile` | — | explicit | — | 1 |
| GET | `/api/v1/portal/customer/reminders` | — | explicit | — | 1 |
| GET | `/api/v1/portal/customer/reviews` | — | explicit | — | 1 |
| POST | `/api/v1/portal/customer/reviews` | — | explicit | — | 1 |
| GET | `/api/v1/portal/customer/summary` | — | explicit | — | 3 |
| GET | `/api/v1/portal/supplier/overview` | — | explicit | — | 2 |
| GET | `/api/v1/portal/technician/documentation` | — | explicit | — | 1 |
| GET | `/api/v1/portal/technician/parts` | — | explicit | — | 2 |
| GET | `/api/v1/portal/technician/software` | — | explicit | — | 1 |
| GET | `/api/v1/procurement/reports/price-compare` | network:v | explicit | — | 1 |
| GET | `/api/v1/public/estimates/:token` | — | explicit | — | 3 |
| POST | `/api/v1/public/estimates/:token/request-otp` | — | explicit | — | 3 |
| POST | `/api/v1/public/estimates/:token/sign` | — | explicit | — | 2 |
| POST | `/api/v1/public/estimates/:token/verify-otp` | — | explicit | — | 3 |
| POST | `/api/v1/public/leads` | — | explicit | — | 3 |
| GET | `/api/v1/public/waiting-room/:token` | — | explicit | — | 1 |
| GET | `/api/v1/registration` | admin:v | explicit | — | 1 |
| POST | `/api/v1/registration` | admin:e | explicit | — | 1 |
| GET | `/api/v1/registration/form` | admin:v | explicit | — | 1 |
| GET | `/api/v1/retention/policies` | admin:v | explicit | — | 1 |
| PUT | `/api/v1/retention/policies/:dataClass` | admin:e | explicit | — | 1 |
| GET | `/api/v1/retention/runs` | admin:v | explicit | — | 1 |
| POST | `/api/v1/retention/runs` | admin:e | explicit | — | 1 |
| GET | `/api/v1/security/admin-ip-allowlist` | — | explicit | — | 1 |
| PUT | `/api/v1/security/admin-ip-allowlist` | — | explicit | — | 1 |
| POST | `/api/v1/security/admin-ip-allowlist/rules` | — | explicit | — | 1 |
| DELETE | `/api/v1/security/admin-ip-allowlist/rules/:id` | — | explicit | — | 1 |
| GET | `/api/v1/security/summary` | — | explicit | — | 3 |
| GET | `/api/v1/subscription` | settings:v | explicit | — | 1 |
| POST | `/api/v1/subscription/requests` | settings:c | explicit | — | 2 |
| PUT | `/api/v1/time-clock/policy` | settings:e | explicit | — | 1 |
| POST | `/api/v1/webhooks/messaging/unifonic` | — | explicit | — | 2 |
| POST | `/api/v1/webhooks/payments/moyasar` | — | explicit | — | 2 |
| POST | `/api/v1/zatca/onboarding/compliance-checks` | admin:e | explicit | — | 1 |
| POST | `/api/v1/zatca/onboarding/compliance-csid` | admin:e | explicit | — | 1 |
| POST | `/api/v1/zatca/onboarding/csr` | admin:e | explicit | — | 1 |
| POST | `/api/v1/zatca/onboarding/production-csid` | admin:e | explicit | — | 1 |
| POST | `/api/v1/zatca/onboarding/revoke` | admin:e | explicit | — | 1 |
| GET | `/api/v1/zatca/status` | admin:v | explicit | — | 1 |
| GET | `/health` | — | explicit | — | 3 |
| GET | `/ready` | — | explicit | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

### `ERASURE_REQUEST_STATUS_TRANSITIONS` (erasure-request)

**Declared transition table** — 5 states, 7 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  received --> identity_pending
  received --> identity_verified
  received --> refused
  identity_pending --> identity_verified
  identity_pending --> refused
  identity_verified --> completed
  identity_verified --> refused
```

### `ORGANIZATION_STATUS_TRANSITIONS` (organization)

**Declared transition table** — 2 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> suspended
  suspended --> active
```

### `PART_WARRANTY_CLAIM_TRANSITIONS` (partWarranty)

**Declared transition table** — 6 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> submitted
  draft --> cancelled
  submitted --> accepted
  submitted --> rejected
  submitted --> cancelled
  accepted --> settled
```

### `PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS` (parts-network)

**Declared transition table** — 3 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending --> active
  pending --> suspended
  active --> suspended
  suspended --> active
```

### `PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS` (parts-network)

**Declared transition table** — 5 states, 8 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  open --> quoted
  open --> ordered
  open --> closed
  open --> cancelled
  quoted --> ordered
  quoted --> closed
  quoted --> cancelled
  ordered --> closed
```

### `PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS` (parts-network)

**Declared transition table** — 4 states, 3 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending --> accepted
  pending --> rejected
  pending --> withdrawn
```

### `PARTS_NETWORK_ORDER_STATUS_TRANSITIONS` (parts-network)

**Declared transition table** — 4 states, 5 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  placed --> shipped
  placed --> received
  placed --> cancelled
  shipped --> received
  shipped --> cancelled
```

### `VERIFICATION_STATUS_TRANSITIONS` (registration)

**Declared transition table** — 4 states, 11 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending --> in_review
  pending --> verified
  pending --> rejected
  in_review --> pending
  in_review --> verified
  in_review --> rejected
  verified --> in_review
  verified --> rejected
  rejected --> pending
  rejected --> in_review
  rejected --> verified
```

### `SUBSCRIPTION_REQUEST_STATUS_TRANSITIONS` (subscription)

**Declared transition table** — 3 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending --> approved
  pending --> rejected
```

### `templateStatus` (document-template)

**State set only** — states: `draft`, `active`, `archived`. No transition table is declared; legal moves are whatever the route handlers check.

### `franchiseStatus` (franchise)

**State set only** — states: `prospect`, `active`, `suspended`, `terminated`. No transition table is declared; legal moves are whatever the route handlers check.

### `oemSubscriptionStatus` (oem-subscription)

**State set only** — states: `active`, `trial`, `expired`, `cancelled`. No transition table is declared; legal moves are whatever the route handlers check.

### `retentionRunStatus` (retention)

**State set only** — states: `completed`, `failed`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-AccountLocked | `/account-locked` | auth | **mock** | — | — | — | verified | yes |
| D-AdvancedSettings | `/advanced-settings` | app | yes | yes | yes | yes | verified | yes |
| D-Backup | `/backup` | app | yes | yes | yes | yes | verified | yes |
| D-BiometricSetup | `/biometric-setup` | auth | **mock** | — | — | — | verified | yes |
| D-Branches | `/branches` | app | yes | yes | yes | yes | verified | yes |
| D-CookiePolicy | `/cookie-policy` | auth | **mock** | — | — | — | verified | yes |
| D-CreatePIN | `/create-pin` | auth | **mock** | — | — | — | verified | yes |
| D-CustomerRegister | `/customer-register` | auth | yes | yes | yes | yes | verified | yes |
| D-Dashboard | `/dashboard` | app | yes | yes | yes | yes | verified | yes |
| D-Error404 | `/error404` | auth | **mock** | — | — | — | verified | yes |
| D-FlowSpec | `/flow-spec` | reference | **mock** | — | — | — | verified | yes |
| D-ForcePasswordChange | `/force-password-change` | app | yes | yes | yes | yes | verified | yes |
| D-ForgotPassword | `/forgot-password` | auth | **mock** | — | — | — | verified | yes |
| D-GlobalSearch | `/global-search` | app | yes | yes | yes | yes | verified | yes |
| D-Index | `/index` | reference | **mock** | — | — | — | verified | yes |
| D-Integrations | `/integrations` | app | yes | yes | yes | yes | verified | yes |
| D-InviteAcceptance | `/invite-acceptance` | auth | **mock** | — | — | — | verified | yes |
| D-LanguageSelection | `/language-selection` | auth | **mock** | — | — | — | verified | yes |
| D-Login | `/login` | auth | **mock** | — | — | — | verified | yes |
| D-LogoutConfirmation | `/logout-confirmation` | auth | **mock** | — | — | — | verified | yes |
| D-Maintenance | `/maintenance` | auth | **mock** | — | — | — | verified | yes |
| D-NotificationCenter | `/notification-center` | app | yes | yes | yes | yes | verified | yes |
| D-OEMIntegrations | `/oemintegrations` | app | yes | yes | yes | yes | verified | yes |
| D-Onboarding | `/onboarding` | auth | **mock** | — | — | — | verified | yes |
| D-Organizations | `/organizations` | app | yes | yes | yes | yes | verified | yes |
| D-OrganizationSelection | `/organization-selection` | auth | **mock** | — | — | yes | verified | yes |
| D-OTPVerification | `/otpverification` | auth | **mock** | — | — | — | verified | yes |
| D-PartsNetwork | `/parts-network` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.Incoming | `/parts-network/incoming` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.Members | `/parts-network/members` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.Orders | `/parts-network/orders` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.Quotations | `/parts-network/quotations` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.Requests | `/parts-network/requests` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.SendRequest | `/parts-network/send-request` | app | yes | yes | yes | yes | verified | yes |
| D-PartsSupplyNetwork | `/parts-supply-network` | app | yes | yes | yes | yes | verified | yes |
| D-PrivacyPolicy | `/privacy-policy` | auth | **mock** | — | — | — | verified | yes |
| D-Profile | `/profile` | app | yes | yes | yes | yes | verified | yes |
| D-ProfileCompletion | `/profile-completion` | auth | **mock** | — | — | — | verified | yes |
| D-PublicPortal.About | `/public-portal/about` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Accounting | `/public-portal/accounting` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.AI | `/public-portal/ai` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Automation | `/public-portal/automation` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Blog | `/public-portal/blog` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.BookDemo | `/public-portal/book-demo` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Careers | `/public-portal/careers` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.CompanyStory | `/public-portal/story` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.ComparePlans | `/public-portal/compare-plans` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Contact | `/public-portal/contact` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.FindGarage | `/find-a-garage` | public | yes | yes | yes | yes | verified | yes |
| D-PublicPortal.CRM | `/public-portal/crm` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.CustomerPortal | `/public-portal/customer-portal` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.DealsOffers | `/public-portal/deals-offers` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.FAQ | `/public-portal/faq` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Features | `/public-portal/features` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Fleet | `/public-portal/fleet` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.GettingStarted | `/public-portal/getting-started` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Industries | `/public-portal/industries` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Insurance | `/public-portal/insurance` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Integrations | `/public-portal/integrations` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Landing | `/public-portal/landing` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Loans | `/public-portal/loans` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.MiniERP | `/public-portal/mini-erp` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.PartsAccessories | `/public-portal/parts-accessories` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Platform | `/public-portal/platform` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Pricing | `/public-portal/pricing` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Products | `/public-portal/products` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.RequestDemo | `/public-portal/request-demo` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Resources | `/public-portal/resources` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.RoiCalculator | `/public-portal/roi-calculator` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Security | `/public-portal/security` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Services | `/public-portal/services` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Solutions | `/public-portal/solutions` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.SpareParts | `/public-portal/spare-parts` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.SupplierPortal | `/public-portal/supplier-portal` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.SupplyChain | `/public-portal/supply-chain` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Support | `/public-portal/support` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.TechnicianPortal | `/public-portal/technician-portal` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Workshop | `/public-portal/workshop` | public | **mock** | — | — | — | verified | yes |
| D-RBACSpec | `/rbacspec` | reference | **mock** | — | — | — | verified | yes |
| D-RegionSelection | `/region-selection` | auth | **mock** | — | — | — | verified | yes |
| D-Register | `/register` | auth | **mock** | — | — | — | verified | yes |
| D-ResetPassword | `/reset-password` | auth | **mock** | — | — | — | verified | yes |
| D-RoleSelection | `/role-selection` | auth | **mock** | — | — | — | verified | yes |
| D-RolesPermissions | `/roles-permissions` | app | **mock** | — | — | — | verified | yes |
| D-SessionExpired | `/session-expired` | auth | **mock** | — | — | — | verified | yes |
| D-Settings | `/settings` | app | yes | yes | yes | yes | verified | yes |
| D-SocialLogin | `/social-login` | auth | **mock** | — | — | — | verified | yes |
| D-Splash | `/splash` | auth | **mock** | — | — | — | verified | yes |
| D-SSOLogin | `/ssologin` | auth | **mock** | — | — | — | verified | yes |
| D-Subscription | `/subscription` | app | yes | yes | yes | yes | verified | yes |
| D-SuperAdmin | `/super-admin` | app | yes | yes | yes | yes | verified | yes |
| D-SystemIntegrations | `/system-integrations` | app | yes | yes | yes | yes | verified | yes |
| D-Templates | `/templates` | app | yes | yes | yes | yes | verified | yes |
| D-TermsConditions | `/terms-conditions` | auth | **mock** | — | — | — | verified | yes |
| D-TwoFactorVerification | `/two-factor-verification` | auth | **mock** | — | — | — | verified | yes |
| D-UI.ActivityFeed | `/ui/activity-feed` | reference | **mock** | — | — | — | verified | yes |
| D-UI.AdvancedFilters | `/ui/advanced-filters` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.Attachments | `/ui/attachments` | reference | **mock** | — | — | — | verified | yes |
| D-UI.CalendarView | `/ui/calendar-view` | reference | **mock** | — | — | — | verified | yes |
| D-UI.CardView | `/ui/card-view` | reference | **mock** | — | — | — | verified | yes |
| D-UI.Charts | `/ui/charts` | reference | **mock** | — | — | — | verified | yes |
| D-UI.Comments | `/ui/comments` | reference | **mock** | — | — | — | verified | yes |
| D-UI.EmptyStates | `/ui/empty-states` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.ExportCenter | `/ui/export-center` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.FormValidation | `/ui/form-validation` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.ImportCenter | `/ui/import-center` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.KanbanView | `/ui/kanban-view` | reference | **mock** | — | — | — | verified | yes |
| D-UI.ListView | `/ui/list-view` | reference | **mock** | — | — | — | verified | yes |
| D-UI.LoadingStates | `/ui/loading-states` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.MapView | `/ui/map-view` | reference | **mock** | — | — | — | verified | yes |
| D-UI.MediaGallery | `/ui/media-gallery` | reference | **mock** | — | — | — | verified | yes |
| D-UI.Messages | `/ui/messages` | reference | **mock** | — | — | — | verified | yes |
| D-UI.Modals.Actions | `/ui/modals/actions` | reference | **mock** | — | — | — | verified | yes |
| D-UI.Modals.Capture | `/ui/modals/capture` | reference | **mock** | — | — | — | verified | yes |
| D-UI.Modals.CRUD | `/ui/modals/crud` | reference | **mock** | — | — | — | verified | yes |
| D-UI.Modals.Data | `/ui/modals/data` | reference | **mock** | — | — | — | verified | yes |
| D-UI.Modals.Lifecycle | `/ui/modals/lifecycle` | reference | **mock** | — | — | — | verified | yes |
| D-UI.Modals.Status | `/ui/modals/status` | reference | **mock** | — | — | — | verified | yes |
| D-UI.TableView | `/ui/table-view` | reference | **mock** | — | — | — | verified | yes |
| D-UI.TimelineView | `/ui/timeline-view` | reference | **mock** | — | — | — | verified | yes |
| D-Unauthorized | `/unauthorized` | auth | **mock** | — | — | — | verified | yes |
| D-UsersTeams | `/users-teams` | app | yes | yes | yes | yes | verified | yes |
| D-Welcome | `/welcome` | auth | **mock** | — | — | — | verified | yes |
| D-WorkspaceSelection | `/workspace-selection` | auth | yes | yes | yes | yes | verified | yes |
| F-001 | `/dashboard-home` | app | yes | yes | yes | yes | verified | yes |
| F-002 | `/welcome-page` | app | yes | yes | yes | yes | verified | yes |
| F-003 | `/dashboard-main` | app | yes | yes | yes | yes | verified | yes |
| F-040 | `/oem-software-subscriptions` | app | yes | yes | yes | yes | verified | yes |
| F-065 | `/parts-marketplace` | app | yes | yes | yes | yes | verified | yes |
| F-071 | `/parts-network-dashboard` | app | yes | yes | yes | yes | verified | yes |
| F-073 | `/parts-network-my-requests` | app | yes | yes | yes | yes | verified | yes |
| F-074 | `/parts-network-incoming-requests` | app | yes | yes | yes | yes | verified | yes |
| F-087 | `/purchase-agent-price-compare` | app | yes | yes | yes | yes | verified | yes |
| F-138 | `/staff-performance-review` | app | yes | yes | yes | yes | verified | yes |
| F-181 | `/notifications` | app | yes | yes | yes | yes | verified | yes |
| F-190 | `/franchise-management` | app | yes | yes | yes | yes | verified | yes |
| F-191 | `/globalization-layer` | app | yes | yes | yes | yes | verified | yes |
| F-214 | `/sustainable-energy-monitoring` | app | **mock** | — | — | — | verified | yes |
| F-215 | `/digital-signage` | app | **mock** | — | — | — | verified | yes |
| F-217 | `/security-cameras` | app | **mock** | — | — | — | verified | yes |
| F-218 | `/mobile-device-management` | app | **mock** | — | — | — | verified | yes |
| F-219 | `/document-management` | app | yes | yes | yes | yes | verified | yes |
| F-220 | `/document-ocr` | app | **mock** | — | — | — | verified | yes |
| F-221 | `/data-import-export` | app | yes | yes | yes | yes | verified | yes |
| F-222 | `/data-backup` | app | yes | yes | yes | yes | verified | yes |
| F-224 | `/user-profile` | app | yes | yes | yes | yes | verified | yes |
| F-225 | `/system-settings` | app | yes | yes | yes | yes | verified | yes |
| F-226 | `/user-settings` | app | **mock** | — | — | — | verified | yes |
| F-228 | `/security-settings` | app | yes | yes | yes | yes | verified | yes |
| F-229 | `/role-management` | app | yes | yes | yes | yes | verified | yes |
| F-233 | `/dashboard-widgets` | app | yes | yes | yes | yes | verified | yes |
| F-234 | `/sms-integration` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **102 of 152 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **6 of 236 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **4 lifecycles (`templateStatus`, `franchiseStatus`, `oemSubscriptionStatus`, `retentionRunStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **5 of 10 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **96 screens declare neither a loading nor an error state.** Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/access-policy.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/feature-flags.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
