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

**Status:** GENERATED · **Capability:** CAP-PLATFORM · **Sources as of:** 2026-12-30

## Purpose and scope

This domain serves the objective **OBJ-CONTROL** (Keep financial control auditable). It comprises 59 screens, 278 API endpoints and 5 entities, gated by the `admin`, `departments`, `settings`, `superadmin`, `dashboard`, `network`, `ungated`, `platform` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `admin:vcedax` `departments:vcedax` `settings:vcedax` `superadmin:vcedax` `dashboard:vedx` `network:vcedax` |
| superadmin | platform | unlimited | `admin:vcedax` `departments:vcedax` `settings:vcedax` `superadmin:vcedax` `dashboard:vedx` `network:v` |
| manager | self | may not approve | `admin:v` `departments:v` `settings:ve` `dashboard:vedx` `network:vcedx` |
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
| `documents` | 19 | yes | yes | yes | yes | — |
| `integrations` | 35 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `branches` | `org_id` | `organizations` | mandatory | FK |
| `branches` | `branch_id` | `branches` | optional | **convention only** |
| `departments` | `org_id` | `organizations` | mandatory | FK |
| `departments` | `branch_id` | `branches` | optional | **convention only** |
| `notifications` | `org_id` | `organizations` | mandatory | FK |
| `notifications` | `branch_id` | `branches` | optional | **convention only** |
| `documents` | `org_id` | `organizations` | mandatory | FK |
| `documents` | `branch_id` | `branches` | optional | **convention only** |
| `integrations` | `org_id` | `organizations` | mandatory | FK |
| `integrations` | `branch_id` | `branches` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/admin/access-policy` | admin:v | explicit | — | 1 |
| PATCH | `/api/v1/admin/access-policy` | admin:e | explicit | — | 1 |
| GET | `/api/v1/admin/departments` | departments:? | generated | — | 2 |
| POST | `/api/v1/admin/departments` | departments:? | generated | — | 4 |
| DELETE | `/api/v1/admin/departments/:id` | departments:? | generated | — | 3 |
| GET | `/api/v1/admin/departments/:id` | departments:? | generated | — | 2 |
| PATCH | `/api/v1/admin/departments/:id` | departments:? | generated | — | 4 |
| GET | `/api/v1/admin/departments/:id/history` | departments:v | explicit | — | 1 |
| POST | `/api/v1/admin/departments/bulk-delete` | departments:? | generated | — | 2 |
| POST | `/api/v1/admin/departments/bulk-update` | departments:? | generated | — | 2 |
| GET | `/api/v1/admin/departments/export` | departments:? | generated | — | 2 |
| GET | `/api/v1/admin/feature-flags` | admin:v | explicit | — | 1 |
| DELETE | `/api/v1/admin/feature-flags/:key` | admin:d | explicit | — | 1 |
| PUT | `/api/v1/admin/feature-flags/:key` | admin:e | explicit | — | 1 |
| GET | `/api/v1/admin/rbac-matrix` | admin:v | explicit | — | 1 |
| POST | `/api/v1/admin/rbac-matrix` | admin:c | explicit | — | 3 |
| GET | `/api/v1/admin/rbac-matrix/:id/history` | admin:v | explicit | — | 1 |
| GET | `/api/v1/admin/rbac-matrix/:module` | admin:v | explicit | — | 1 |
| DELETE | `/api/v1/admin/rbac-matrix/:module/:role` | admin:d | explicit | — | 3 |
| GET | `/api/v1/admin/rbac-matrix/:module/:role` | admin:v | explicit | — | 2 |
| PATCH | `/api/v1/admin/rbac-matrix/:module/:role` | admin:e | explicit | — | 3 |
| POST | `/api/v1/admin/rbac-matrix/bulk` | admin:e | explicit | — | 2 |
| DELETE | `/api/v1/admin/sso` | admin:e | explicit | — | 1 |
| GET | `/api/v1/admin/sso` | admin:v | explicit | — | 1 |
| PUT | `/api/v1/admin/sso` | admin:e | explicit | — | 2 |
| GET | `/api/v1/admin/staff` | admin:v | explicit | — | 3 |
| POST | `/api/v1/admin/staff` | admin:c | explicit | — | 14 |
| PATCH | `/api/v1/admin/staff/:id/expiry` | admin:e | explicit | — | 1 |
| POST | `/api/v1/admin/staff/:id/reset-password` | admin:e | explicit | — | 3 |
| GET | `/api/v1/admin/user-access-grants` | admin:v | explicit | — | 1 |
| PUT | `/api/v1/admin/user-access-grants` | admin:e | explicit | — | 1 |
| DELETE | `/api/v1/admin/user-access-grants/:id` | admin:d | explicit | — | 2 |
| GET | `/api/v1/backup/drills` | superadmin:v | explicit | — | 1 |
| POST | `/api/v1/backup/drills` | superadmin:c | explicit | — | 1 |
| GET | `/api/v1/branches` | dashboard:? | generated | — | 9 |
| POST | `/api/v1/branches` | admin:c | explicit | — | 8 |
| GET | `/api/v1/branches/:id` | dashboard:? | generated | — | 4 |
| PATCH | `/api/v1/branches/:id` | dashboard:? | generated | — | 4 |
| GET | `/api/v1/branches/:id/history` | dashboard:v | explicit | — | 1 |
| POST | `/api/v1/branches/bulk-update` | dashboard:? | generated | — | 2 |
| GET | `/api/v1/branches/export` | dashboard:? | generated | — | 4 |
| GET | `/api/v1/brand-profile` | admin:v | explicit | — | 1 |
| PUT | `/api/v1/brand-profile` | admin:e | explicit | — | 1 |
| PUT | `/api/v1/brand-profile/branches/:branchId` | admin:e | explicit | — | 1 |
| GET | `/api/v1/branded-documents` | admin:v | explicit | — | 2 |
| POST | `/api/v1/branded-documents` | (dynamic: MODULE_FOR_KIND[kind]):? | explicit | — | 2 |
| GET | `/api/v1/branded-documents/:id/file` | (dynamic: MODULE_FOR_KIND[kind]):? | explicit | — | 1 |
| POST | `/api/v1/branded-documents/:id/send` | (dynamic: MODULE_FOR_KIND[kind]):? | explicit | — | 1 |
| POST | `/api/v1/branded-documents/preview` | (dynamic: MODULE_FOR_KIND[kind]):? | explicit | — | 2 |
| GET | `/api/v1/card-accounts` | settings:v | explicit | — | 2 |
| POST | `/api/v1/card-accounts` | settings:e | explicit | — | 3 |
| DELETE | `/api/v1/card-accounts/:id` | settings:e | explicit | — | 3 |
| PATCH | `/api/v1/card-accounts/:id` | settings:e | explicit | — | 2 |
| POST | `/api/v1/card-accounts/:id/check` | settings:e | explicit | — | 3 |
| PUT | `/api/v1/card-accounts/:id/closed` | settings:e | explicit | — | 2 |
| PUT | `/api/v1/card-accounts/:id/enabled` | settings:e | explicit | — | 2 |
| PUT | `/api/v1/card-accounts/:id/keys` | settings:e | explicit | — | 2 |
| PUT | `/api/v1/card-accounts/branches/:branchId` | settings:e | explicit | — | 2 |
| GET | `/api/v1/certifications/mine` | — | explicit | — | 1 |
| PUT | `/api/v1/crm/loyalty/settings` | settings:e | explicit | — | 1 |
| GET | `/api/v1/dashboard-widgets` | dashboard:? | generated | — | 3 |
| GET | `/api/v1/dashboard-widgets/:id` | dashboard:? | generated | — | 3 |
| GET | `/api/v1/dashboard-widgets/:id/history` | dashboard:v | explicit | — | 1 |
| PUT | `/api/v1/dashboard-widgets/:widgetKey` | dashboard:e | explicit | — | 4 |
| GET | `/api/v1/dashboard-widgets/export` | dashboard:? | generated | — | 3 |
| POST | `/api/v1/data-import/:entity` | admin:c | explicit | — | 4 |
| DELETE | `/api/v1/devices/push-token` | — | explicit | — | 1 |
| POST | `/api/v1/devices/push-token` | — | explicit | — | 3 |
| GET | `/api/v1/devices/push-tokens` | — | explicit | — | 1 |
| GET | `/api/v1/diagnostics/observability` | settings:v | explicit | — | 1 |
| POST | `/api/v1/discount-codes` | settings:e | explicit | — | 4 |
| PATCH | `/api/v1/discount-codes/:id` | settings:e | explicit | — | 1 |
| GET | `/api/v1/document-templates` | admin:? | generated | — | 1 |
| POST | `/api/v1/document-templates` | admin:? | generated | — | 3 |
| DELETE | `/api/v1/document-templates/:id` | admin:? | generated | — | 1 |
| GET | `/api/v1/document-templates/:id` | admin:? | generated | — | 2 |
| PATCH | `/api/v1/document-templates/:id` | admin:? | generated | — | 1 |
| GET | `/api/v1/document-templates/:id/history` | admin:v | explicit | — | 1 |
| POST | `/api/v1/document-templates/bulk-delete` | admin:? | generated | — | 1 |
| POST | `/api/v1/document-templates/bulk-update` | admin:? | generated | — | 1 |
| GET | `/api/v1/document-templates/export` | admin:? | generated | — | 2 |
| POST | `/api/v1/document-templates/preview` | admin:v | explicit | — | 1 |
| GET | `/api/v1/documents` | admin:? | generated | — | 1 |
| POST | `/api/v1/documents` | admin:? | generated | — | 1 |
| DELETE | `/api/v1/documents/:id` | admin:? | generated | — | 1 |
| GET | `/api/v1/documents/:id` | admin:? | generated | — | 2 |
| PATCH | `/api/v1/documents/:id` | admin:? | generated | — | 1 |
| GET | `/api/v1/documents/:id/file` | admin:v | explicit | — | 2 |
| GET | `/api/v1/documents/:id/history` | admin:v | explicit | — | 1 |
| POST | `/api/v1/documents/bulk-delete` | admin:? | generated | — | 1 |
| POST | `/api/v1/documents/bulk-update` | admin:? | generated | — | 1 |
| GET | `/api/v1/documents/export` | admin:? | generated | — | 2 |
| POST | `/api/v1/documents/upload` | admin:c | explicit | — | 3 |
| GET | `/api/v1/erasure-requests` | admin:v | explicit | — | 1 |
| POST | `/api/v1/erasure-requests` | admin:e | explicit | — | 2 |
| GET | `/api/v1/erasure-requests/:id` | admin:v | explicit | — | 1 |
| POST | `/api/v1/erasure-requests/:id/execute` | admin:x | explicit | — | 2 |
| POST | `/api/v1/erasure-requests/:id/identify` | admin:e | explicit | — | 1 |
| POST | `/api/v1/erasure-requests/:id/refuse` | admin:e | explicit | — | 1 |
| POST | `/api/v1/erasure-requests/:id/verify-identity` | admin:e | explicit | — | 2 |
| POST | `/api/v1/erasure-requests/:id/verify-identity-official` | admin:e | explicit | — | 1 |
| GET | `/api/v1/feature-flags` | — | explicit | — | 6 |
| GET | `/api/v1/franchise/royalty-summary` | admin:v | explicit | — | 1 |
| GET | `/api/v1/franchise/units` | admin:? | generated | — | 2 |
| POST | `/api/v1/franchise/units` | admin:? | generated | — | 2 |
| DELETE | `/api/v1/franchise/units/:id` | admin:? | generated | — | 1 |
| GET | `/api/v1/franchise/units/:id` | admin:? | generated | — | 2 |
| PATCH | `/api/v1/franchise/units/:id` | admin:? | generated | — | 1 |
| GET | `/api/v1/franchise/units/:id/history` | admin:v | explicit | — | 1 |
| POST | `/api/v1/franchise/units/bulk-delete` | admin:? | generated | — | 1 |
| POST | `/api/v1/franchise/units/bulk-update` | admin:? | generated | — | 1 |
| GET | `/api/v1/franchise/units/export` | admin:? | generated | — | 2 |
| GET | `/api/v1/integration-center` | settings:v | explicit | — | 2 |
| GET | `/api/v1/integration-center/:key` | settings:v | explicit | — | 2 |
| DELETE | `/api/v1/integration-center/:key/credentials` | settings:e | explicit | — | 1 |
| PUT | `/api/v1/integration-center/:key/credentials` | settings:e | explicit | — | 2 |
| GET | `/api/v1/integration-center/:key/events` | settings:v | explicit | — | 1 |
| POST | `/api/v1/integration-center/:key/health-check` | settings:e | explicit | — | 2 |
| POST | `/api/v1/integration-center/:key/sync` | settings:e | explicit | — | 1 |
| PUT | `/api/v1/integration-center/:key/sync` | settings:e | explicit | — | 1 |
| GET | `/api/v1/integrations` | settings:? | generated | — | 5 |
| GET | `/api/v1/integrations/:id` | settings:? | generated | — | 4 |
| GET | `/api/v1/integrations/:id/history` | settings:v | explicit | — | 2 |
| GET | `/api/v1/integrations/export` | settings:? | generated | — | 2 |
| POST | `/api/v1/integrations/oem-subscriptions` | settings:c | explicit | — | 3 |
| PATCH | `/api/v1/integrations/oem-subscriptions/:id` | settings:e | explicit | — | 2 |
| GET | `/api/v1/integrations/oem-subscriptions/summary` | settings:v | explicit | — | 1 |
| GET | `/api/v1/integrations/oem-tools` | settings:? | generated | — | 4 |
| GET | `/api/v1/integrations/oem-tools/:id` | settings:? | generated | — | 2 |
| GET | `/api/v1/integrations/oem-tools/:id/history` | settings:v | explicit | — | 1 |
| GET | `/api/v1/integrations/oem-tools/export` | settings:? | generated | — | 2 |
| PUT | `/api/v1/job-timer/settings` | settings:e | explicit | — | 2 |
| GET | `/api/v1/notification-preferences` | — | explicit | — | 1 |
| PUT | `/api/v1/notification-preferences/:category` | — | explicit | — | 1 |
| GET | `/api/v1/notifications` | dashboard:? | generated | — | 10 |
| POST | `/api/v1/notifications` | dashboard:? | generated | — | 5 |
| DELETE | `/api/v1/notifications/:id` | dashboard:? | generated | — | 3 |
| GET | `/api/v1/notifications/:id` | dashboard:? | generated | — | 6 |
| PATCH | `/api/v1/notifications/:id` | dashboard:? | generated | — | 3 |
| GET | `/api/v1/notifications/:id/history` | dashboard:v | explicit | — | 2 |
| POST | `/api/v1/notifications/bulk-delete` | dashboard:? | generated | — | 2 |
| POST | `/api/v1/notifications/bulk-update` | dashboard:? | generated | — | 3 |
| POST | `/api/v1/notifications/events` | dashboard:c | explicit | — | 2 |
| GET | `/api/v1/notifications/export` | dashboard:? | generated | — | 5 |
| GET | `/api/v1/org-decisions` | settings:v | explicit | — | 2 |
| DELETE | `/api/v1/org-decisions/:key` | (dynamic: def.module):? | explicit | — | 3 |
| PUT | `/api/v1/org-decisions/:key` | (dynamic: def.module):? | explicit | — | 17 |
| GET | `/api/v1/org-settings` | settings:v | explicit | — | 5 |
| DELETE | `/api/v1/org-settings/branches/:branchId` | settings:e | explicit | — | 2 |
| PATCH | `/api/v1/org-settings/branches/:branchId` | settings:e | explicit | — | 2 |
| GET | `/api/v1/org-settings/effective` | — | explicit | — | 2 |
| PATCH | `/api/v1/org-settings/org` | settings:e | explicit | — | 12 |
| GET | `/api/v1/organization` | — | explicit | — | 6 |
| PATCH | `/api/v1/organization` | admin:e | explicit | — | 2 |
| PUT | `/api/v1/part-warranty-settings` | settings:e | explicit | — | 2 |
| GET | `/api/v1/parts-network/members` | network:? | generated | — | 4 |
| POST | `/api/v1/parts-network/members` | network:? | generated | — | 5 |
| DELETE | `/api/v1/parts-network/members/:id` | network:? | generated | — | 3 |
| GET | `/api/v1/parts-network/members/:id` | network:? | generated | — | 3 |
| PATCH | `/api/v1/parts-network/members/:id` | network:? | generated | — | 4 |
| GET | `/api/v1/parts-network/members/:id/history` | network:v | explicit | — | 1 |
| POST | `/api/v1/parts-network/members/bulk-delete` | network:? | generated | — | 2 |
| POST | `/api/v1/parts-network/members/bulk-update` | network:? | generated | — | 2 |
| GET | `/api/v1/parts-network/members/export` | network:? | generated | — | 3 |
| GET | `/api/v1/parts-network/orders` | network:? | generated | — | 9 |
| POST | `/api/v1/parts-network/orders` | network:? | generated | — | 10 |
| DELETE | `/api/v1/parts-network/orders/:id` | network:? | generated | — | 3 |
| GET | `/api/v1/parts-network/orders/:id` | network:? | generated | — | 5 |
| PATCH | `/api/v1/parts-network/orders/:id` | network:? | generated | — | 5 |
| GET | `/api/v1/parts-network/orders/:id/history` | network:v | explicit | — | 1 |
| POST | `/api/v1/parts-network/orders/bulk-delete` | network:? | generated | — | 2 |
| POST | `/api/v1/parts-network/orders/bulk-update` | network:? | generated | — | 2 |
| GET | `/api/v1/parts-network/orders/export` | network:? | generated | — | 5 |
| GET | `/api/v1/parts-network/quotations` | network:? | generated | — | 10 |
| POST | `/api/v1/parts-network/quotations` | network:? | generated | — | 12 |
| DELETE | `/api/v1/parts-network/quotations/:id` | network:? | generated | — | 3 |
| GET | `/api/v1/parts-network/quotations/:id` | network:? | generated | — | 5 |
| PATCH | `/api/v1/parts-network/quotations/:id` | network:? | generated | — | 6 |
| POST | `/api/v1/parts-network/quotations/:id/accept` | network:a | explicit | — | 6 |
| GET | `/api/v1/parts-network/quotations/:id/history` | network:v | explicit | — | 1 |
| POST | `/api/v1/parts-network/quotations/bulk-delete` | network:? | generated | — | 2 |
| POST | `/api/v1/parts-network/quotations/bulk-update` | network:? | generated | — | 3 |
| GET | `/api/v1/parts-network/quotations/export` | network:? | generated | — | 5 |
| GET | `/api/v1/parts-network/requests` | network:? | generated | — | 20 |
| POST | `/api/v1/parts-network/requests` | network:? | generated | — | 13 |
| DELETE | `/api/v1/parts-network/requests/:id` | network:? | generated | — | 3 |
| GET | `/api/v1/parts-network/requests/:id` | network:? | generated | — | 4 |
| PATCH | `/api/v1/parts-network/requests/:id` | network:? | generated | — | 5 |
| GET | `/api/v1/parts-network/requests/:id/history` | network:v | explicit | — | 1 |
| POST | `/api/v1/parts-network/requests/bulk-delete` | network:? | generated | — | 2 |
| POST | `/api/v1/parts-network/requests/bulk-update` | network:? | generated | — | 3 |
| GET | `/api/v1/parts-network/requests/export` | network:? | generated | — | 4 |
| POST | `/api/v1/parts/goods-receipt-lines/:id/return` | — | explicit | — | 3 |
| POST | `/api/v1/parts/lines/:id/pick` | — | explicit | — | 3 |
| POST | `/api/v1/parts/lines/:id/rfq` | — | explicit | — | 3 |
| POST | `/api/v1/parts/requests/:id/send` | — | explicit | — | 5 |
| POST | `/api/v1/parts/rfqs/:id/quotes` | — | explicit | — | 3 |
| GET | `/api/v1/platform/audit` | — | explicit | — | 1 |
| GET | `/api/v1/platform/impersonation` | — | explicit | — | 1 |
| POST | `/api/v1/platform/impersonation` | — | explicit | — | 3 |
| DELETE | `/api/v1/platform/impersonation/:id` | — | explicit | — | 1 |
| GET | `/api/v1/platform/organizations` | — | explicit | — | 3 |
| GET | `/api/v1/platform/organizations/:id` | — | explicit | — | 1 |
| POST | `/api/v1/platform/organizations/:id/activate` | — | explicit | — | 1 |
| POST | `/api/v1/platform/organizations/:id/admin-ip-allowlist/disable` | — | explicit | — | 2 |
| POST | `/api/v1/platform/organizations/:id/suspend` | — | explicit | — | 1 |
| GET | `/api/v1/platform/registrations` | — | explicit | — | 1 |
| GET | `/api/v1/platform/registrations/:id` | — | explicit | — | 1 |
| POST | `/api/v1/platform/registrations/:id/cr-dispute` | — | explicit | — | 1 |
| POST | `/api/v1/platform/registrations/:id/cr-number/release` | — | explicit | — | 1 |
| POST | `/api/v1/platform/registrations/:id/registry-check` | — | explicit | — | 1 |
| POST | `/api/v1/platform/registrations/:id/verification/:state` | — | explicit | — | 1 |
| GET | `/api/v1/portal/customer/claims/:id` | (persona: CUSTOMER):v | explicit | — | 1 |
| POST | `/api/v1/portal/customer/claims/:id/pay-deductible` | (persona: CUSTOMER):x | explicit | — | 1 |
| GET | `/api/v1/portal/customer/job-cards/:id/gate-pass` | (persona: CUSTOMER):v | explicit | — | 2 |
| GET | `/api/v1/portal/fleet/approvals` | — | explicit | — | 2 |
| GET | `/api/v1/portal/fleet/approvals/:versionId` | — | explicit | — | 1 |
| POST | `/api/v1/portal/fleet/approvals/:versionId/decision` | — | explicit | — | 2 |
| POST | `/api/v1/portal/fleet/estimates/:id/decision` | (persona: CUSTOMER):e | explicit | — | 1 |
| GET | `/api/v1/portal/fleet/garages` | — | explicit | — | 1 |
| GET | `/api/v1/portal/fleet/home` | — | explicit | — | 1 |
| POST | `/api/v1/portal/fleet/invoices/:id/disputes` | — | explicit | — | 2 |
| GET | `/api/v1/portal/fleet/overview` | (persona: CUSTOMER):v | explicit | — | 1 |
| POST | `/api/v1/portal/fleet/payments` | — | explicit | — | 1 |
| PUT | `/api/v1/portal/fleet/pickup-code` | — | explicit | — | 2 |
| GET | `/api/v1/portal/fleet/service-requests` | — | explicit | — | 1 |
| POST | `/api/v1/portal/fleet/service-requests` | — | explicit | — | 2 |
| POST | `/api/v1/portal/fleet/service-requests/:id/cancel` | — | explicit | — | 1 |
| GET | `/api/v1/portal/fleet/settings` | — | explicit | — | 1 |
| PUT | `/api/v1/portal/fleet/settings` | — | explicit | — | 2 |
| GET | `/api/v1/portal/fleet/statements` | — | explicit | — | 1 |
| GET | `/api/v1/portal/fleet/statements/:id` | — | explicit | — | 2 |
| GET | `/api/v1/portal/fleet/vehicles` | — | explicit | — | 1 |
| POST | `/api/v1/portal/fleet/walk-ins/:jobCardId/decision` | — | explicit | — | 1 |
| GET | `/api/v1/portal/insurer/claims` | — | explicit | — | 1 |
| GET | `/api/v1/portal/insurer/claims/:id` | — | explicit | — | 2 |
| POST | `/api/v1/portal/insurer/claims/:id/decision` | — | explicit | — | 3 |
| GET | `/api/v1/portal/insurer/claims/:id/photos/:mediaId` | — | explicit | — | 1 |
| GET | `/api/v1/procurement/reports/price-compare` | network:v | explicit | — | 2 |
| GET | `/api/v1/public/estimates/:token` | — | explicit | — | 14 |
| GET | `/api/v1/public/estimates/:token/photos/:photoId` | — | explicit | — | 1 |
| POST | `/api/v1/public/estimates/:token/quote` | — | explicit | — | 3 |
| POST | `/api/v1/public/estimates/:token/request-otp` | — | explicit | — | 7 |
| POST | `/api/v1/public/estimates/:token/sign` | — | explicit | — | 8 |
| POST | `/api/v1/public/estimates/:token/verify-otp` | — | explicit | — | 7 |
| GET | `/api/v1/public/vehicle-history/:token` | — | explicit | — | 2 |
| GET | `/api/v1/public/waiting-room/:token` | — | explicit | — | 2 |
| GET | `/api/v1/registration` | admin:v | explicit | — | 1 |
| POST | `/api/v1/registration` | admin:e | explicit | — | 1 |
| GET | `/api/v1/registration/form` | admin:v | explicit | — | 1 |
| GET | `/api/v1/retention/policies` | admin:v | explicit | — | 1 |
| PUT | `/api/v1/retention/policies/:dataClass` | admin:e | explicit | — | 1 |
| GET | `/api/v1/retention/runs` | admin:v | explicit | — | 1 |
| POST | `/api/v1/retention/runs` | admin:e | explicit | — | 1 |
| GET | `/api/v1/security/admin-ip-allowlist` | admin:v | explicit | — | 1 |
| PUT | `/api/v1/security/admin-ip-allowlist` | admin:e | explicit | — | 1 |
| POST | `/api/v1/security/admin-ip-allowlist/rules` | admin:e | explicit | — | 1 |
| DELETE | `/api/v1/security/admin-ip-allowlist/rules/:id` | admin:e | explicit | — | 1 |
| GET | `/api/v1/security/summary` | — | explicit | — | 3 |
| GET | `/api/v1/subscription` | settings:v | explicit | — | 3 |
| POST | `/api/v1/subscription/requests` | settings:c | explicit | — | 2 |
| GET | `/api/v1/system/status` | settings:v | explicit | — | 1 |
| PUT | `/api/v1/time-clock/policy` | settings:e | explicit | — | 1 |
| GET | `/api/v1/training/mine` | — | explicit | — | 1 |
| GET | `/api/v1/user-preferences` | dashboard:v | explicit | — | 1 |
| PATCH | `/api/v1/user-preferences` | dashboard:v | explicit | — | 1 |
| POST | `/api/v1/webhooks/messaging/unifonic` | — | explicit | — | 2 |
| POST | `/api/v1/webhooks/payments/moyasar/:workshop/:account` | — | explicit | — | 4 |
| POST | `/api/v1/workshop/qc/:jobId/photos` | — | explicit | — | 1 |
| POST | `/api/v1/workshop/qc/photos/:id/vision-score` | — | explicit | — | 1 |
| POST | `/api/v1/zatca/onboarding/compliance-checks` | admin:e | explicit | — | 9 |
| POST | `/api/v1/zatca/onboarding/compliance-csid` | admin:e | explicit | — | 9 |
| POST | `/api/v1/zatca/onboarding/csr` | admin:e | explicit | — | 10 |
| POST | `/api/v1/zatca/onboarding/production-csid` | admin:e | explicit | — | 9 |
| POST | `/api/v1/zatca/onboarding/revoke` | admin:e | explicit | — | 2 |
| GET | `/api/v1/zatca/status` | admin:v | explicit | — | 6 |
| GET | `/health` | — | explicit | — | 5 |
| GET | `/ready` | — | explicit | — | 3 |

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

### `ZATCA_UNIT_STATUS_TRANSITIONS` (zatca-admin)

**Declared transition table** — 5 states, 7 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  csr_generated --> compliance_issued
  csr_generated --> revoked
  compliance_issued --> compliance_checked
  compliance_issued --> revoked
  compliance_checked --> active
  compliance_checked --> revoked
  active --> revoked
```

### `ZATCA_SUBMISSION_STATUS_TRANSITIONS` (zatca-admin)

**Declared transition table** — 3 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending --> done
  pending --> rejected
```

### `templateStatus` (document-template)

**State set only** — states: `draft`, `active`, `archived`. No transition table is declared; legal moves are whatever the route handlers check.

### `fleetServiceRequestStatus` (fleet-flow)

**State set only** — states: `requested`, `checked_in`, `cancelled`. No transition table is declared; legal moves are whatever the route handlers check.

### `fleetWalkInStatus` (fleet-flow)

**State set only** — states: `awaiting_fleet_confirmation`, `confirmed`, `declined`. No transition table is declared; legal moves are whatever the route handlers check.

### `fleetVehicleStage` (fleet-flow)

**State set only** — states: `awaiting_fleet_confirmation`, `checked_in`, `awaiting_approval`, `in_repair`, `waiting_part`, `qc`, `ready_for_pickup`. No transition table is declared; legal moves are whatever the route handlers check.

### `fleetPaymentNoticeStatus` (fleet-flow)

**State set only** — states: `submitted`, `allocated`, `rejected`. No transition table is declared; legal moves are whatever the route handlers check.

### `fleetInvoicePaymentStatus` (fleet-flow)

**State set only** — states: `unpaid`, `partial`, `paid`, `overdue`, `credited`. No transition table is declared; legal moves are whatever the route handlers check.

### `franchiseStatus` (franchise)

**State set only** — states: `prospect`, `active`, `suspended`, `terminated`. No transition table is declared; legal moves are whatever the route handlers check.

### `insuranceInvoicePaymentStatus` (insurance-flow)

**State set only** — states: `paid`, `short_paid`, `overdue`, `within_terms`. No transition table is declared; legal moves are whatever the route handlers check.

### `oemSubscriptionStatus` (oem-subscription)

**State set only** — states: `active`, `trial`, `expired`, `cancelled`. No transition table is declared; legal moves are whatever the route handlers check.

### `retentionRunStatus` (retention)

**State set only** — states: `completed`, `failed`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-AdvancedSettings | `/advanced-settings` | app | data-backed | yes | yes | yes | verified | yes |
| D-Backup | `/backup` | app | data-backed | yes | yes | yes | verified | yes |
| D-Branches | `/branches` | app | data-backed | yes | yes | yes | verified | yes |
| D-Dashboard | `/dashboard` | app | data-backed | yes | yes | yes | verified | yes |
| D-Departments | `/departments` | app | data-backed | yes | yes | yes | verified | yes |
| D-ForcePasswordChange | `/force-password-change` | app | data-backed | yes | yes | yes | verified | yes |
| D-GlobalSearch | `/global-search` | app | data-backed | yes | yes | yes | verified | yes |
| D-Integrations | `/integrations` | app | data-backed | yes | yes | yes | verified | yes |
| D-NotificationCenter | `/notification-center` | app | data-backed | yes | yes | yes | verified | yes |
| D-OEMIntegrations | `/oemintegrations` | app | data-backed | yes | yes | yes | verified | yes |
| D-Organizations | `/organizations` | app | data-backed | yes | yes | yes | verified | yes |
| D-PartsNetwork | `/parts-network` | app | data-backed | yes | yes | yes | verified | yes |
| D-PartsNetwork.Incoming | `/parts-network/incoming` | app | data-backed | yes | yes | yes | verified | yes |
| D-PartsNetwork.Members | `/parts-network/members` | app | data-backed | yes | yes | yes | verified | yes |
| D-PartsNetwork.Orders | `/parts-network/orders` | app | data-backed | yes | yes | yes | verified | yes |
| D-PartsNetwork.Quotations | `/parts-network/quotations` | app | data-backed | yes | yes | yes | verified | yes |
| D-PartsNetwork.Requests | `/parts-network/requests` | app | data-backed | yes | yes | yes | verified | yes |
| D-PartsNetwork.SendRequest | `/parts-network/send-request` | app | data-backed | yes | yes | yes | verified | yes |
| D-PartsSupplyNetwork | `/parts-supply-network` | app | data-backed | yes | yes | yes | verified | yes |
| D-Profile | `/profile` | app | data-backed | yes | yes | yes | verified | yes |
| D-RolesPermissions | `/roles-permissions` | app | data-backed | yes | yes | yes | verified | yes |
| D-Settings | `/settings` | app | data-backed | yes | yes | yes | verified | yes |
| D-Subscription | `/subscription` | app | data-backed | yes | yes | yes | verified | yes |
| D-SuperAdmin | `/super-admin` | app | data-backed | yes | yes | yes | verified | yes |
| D-SystemIntegrations | `/system-integrations` | app | data-backed | yes | yes | yes | verified | yes |
| D-Templates | `/templates` | app | data-backed | yes | yes | yes | verified | yes |
| D-UsersTeams | `/users-teams` | app | data-backed | yes | yes | yes | verified | yes |
| D-Booking-Services | `/booking-services` | app | data-backed | yes | yes | yes | verified | yes |
| D-Notification-Settings | `/notification-settings` | app | data-backed | yes | yes | yes | verified | yes |
| D-System-Status | `/system-status` | app | data-backed | yes | yes | yes | verified | yes |
| D-My-Training | `/my-training` | app | no backend | yes | yes | yes | verified | yes |
| F-001 | `/dashboard-home` | app | data-backed | yes | yes | yes | verified | yes |
| F-002 | `/welcome-page` | app | data-backed | yes | yes | yes | verified | yes |
| F-003 | `/dashboard-main` | app | data-backed | yes | yes | yes | verified | yes |
| F-040 | `/oem-software-subscriptions` | app | data-backed | yes | yes | yes | verified | yes |
| F-065 | `/parts-marketplace` | app | data-backed | yes | yes | yes | verified | yes |
| F-071 | `/parts-network-dashboard` | app | data-backed | yes | yes | yes | verified | yes |
| F-073 | `/parts-network-my-requests` | app | data-backed | yes | yes | yes | verified | yes |
| F-074 | `/parts-network-incoming-requests` | app | data-backed | yes | yes | yes | verified | yes |
| F-087 | `/purchase-agent-price-compare` | app | data-backed | yes | yes | yes | verified | yes |
| F-138 | `/staff-performance-review` | app | data-backed | yes | yes | yes | verified | yes |
| F-181 | `/notifications` | app | data-backed | yes | yes | yes | verified | yes |
| F-190 | `/franchise-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-191 | `/globalization-layer` | app | data-backed | yes | yes | yes | verified | yes |
| F-214 | `/sustainable-energy-monitoring` | app | external dependency | — | — | — | verified | yes |
| F-215 | `/digital-signage` | app | external dependency | — | — | — | verified | yes |
| F-217 | `/security-cameras` | app | external dependency | — | — | — | verified | yes |
| F-218 | `/mobile-device-management` | app | external dependency | — | — | — | verified | yes |
| F-219 | `/document-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-220 | `/document-ocr` | app | external dependency | — | — | — | verified | yes |
| F-221 | `/data-import-export` | app | data-backed | yes | yes | yes | verified | yes |
| F-222 | `/data-backup` | app | data-backed | yes | yes | yes | verified | yes |
| F-224 | `/user-profile` | app | data-backed | yes | yes | yes | verified | yes |
| F-225 | `/system-settings` | app | data-backed | yes | yes | yes | verified | yes |
| F-226 | `/user-settings` | app | redirect | yes | — | yes | verified | yes |
| F-228 | `/security-settings` | app | data-backed | yes | yes | yes | verified | yes |
| F-229 | `/role-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-233 | `/dashboard-widgets` | app | data-backed | yes | yes | yes | verified | yes |
| F-234 | `/sms-integration` | app | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **1 of 59 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **10 lifecycles (`templateStatus`, `fleetServiceRequestStatus`, `fleetWalkInStatus`, `fleetVehicleStage`, `fleetPaymentNoticeStatus`, `fleetInvoicePaymentStatus`, `franchiseStatus`, `insuranceInvoicePaymentStatus`, `oemSubscriptionStatus`, `retentionRunStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **5 of 10 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **6 of 59 screens declare no error state**, and 5 declare no loading state. Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema/` |
| Endpoints and guards | `server/src/routes/access-policy.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/feature-flags.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
