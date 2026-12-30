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

# Domain — Invoicing and payments

**Status:** GENERATED · **Capability:** CAP-BILLING · **Sources as of:** 2026-12-29

## Purpose and scope

This domain serves the objective **OBJ-CASH** (Shorten the cash cycle). It comprises 13 screens, 93 API endpoints and 3 entities, gated by the `invoices`, `payments` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `invoices:vcedax` `payments:vcedax` |
| superadmin | platform | unlimited | `invoices:v` `payments:v` |
| manager | self | may not approve | `invoices:vceax` `payments:vcax` |
| advisor | branch | SAR 5,000 | `invoices:vc` `payments:vc` |
| accountant | all | SAR 25,000 | `invoices:vcedax` `payments:vcedax` |
| frontdesk | branch | may not approve | `invoices:vc` `payments:vc` |
| callcenter | all | may not approve | `invoices:v` |
| customer | self | may not approve | `invoices:v` |
| test | all | unlimited | `invoices:vcedax` `payments:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `invoices` | 46 | yes | yes | yes | yes | `subtotal_halalas`, `tax_halalas`, `discount_halalas`, `total_halalas`, `paid_halalas`, `credited_halalas`, `credit_applied_halalas` |
| `payments` | 17 | yes | yes | yes | yes | `amount_halalas` |
| `receipts` | 16 | yes | yes | yes | yes | `amount_halalas` |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `invoices` | `org_id` | `organizations` | mandatory | FK |
| `invoices` | `branch_id` | `branches` | optional | **convention only** |
| `invoices` | `customer_id` | `customers` | optional | **convention only** |
| `invoices` | `job_card_id` | `job_cards` | optional | **convention only** |
| `invoices` | `estimate_id` | `estimates` | optional | FK |
| `invoices` | `vehicle_id` | `vehicles` | optional | **convention only** |
| `invoices` | `discount_code_id` | `discount_codes` | optional | FK |
| `payments` | `org_id` | `organizations` | mandatory | FK |
| `payments` | `branch_id` | `branches` | optional | **convention only** |
| `payments` | `invoice_id` | `invoices` | optional | FK |
| `payments` | `partner_id` | `partners` | optional | **convention only** |
| `receipts` | `org_id` | `organizations` | mandatory | FK |
| `receipts` | `branch_id` | `branches` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/accounting/supplier-bills/:id/payments` | payments:c | explicit | yes | 10 |
| POST | `/api/v1/billing/disputes/:id/resolve` | invoices:e | explicit | — | 2 |
| GET | `/api/v1/billing/invoices/:id` | invoices:v | explicit | — | 2 |
| POST | `/api/v1/billing/invoices/:id/credit-notes` | invoices:e | explicit | — | 2 |
| GET | `/api/v1/billing/invoices/:id/disputes` | invoices:v | explicit | — | **0** |
| POST | `/api/v1/billing/invoices/:id/disputes` | invoices:e | explicit | — | **0** |
| POST | `/api/v1/billing/invoices/:id/fix-and-resubmit` | invoices:e | explicit | — | 2 |
| POST | `/api/v1/billing/invoices/:id/short-pay` | invoices:e | explicit | — | 2 |
| POST | `/api/v1/billing/invoices/:id/submit` | invoices:e | explicit | — | 2 |
| POST | `/api/v1/billing/jobs/:id/invoices` | invoices:c | explicit | — | 3 |
| GET | `/api/v1/billing/partners/:id/exposure` | invoices:v | explicit | — | 2 |
| PUT | `/api/v1/billing/partners/:id/hold` | invoices:e | explicit | — | 3 |
| GET | `/api/v1/billing/partners/:id/kpis` | invoices:v | explicit | — | 1 |
| GET | `/api/v1/billing/partners/:id/would-exceed` | invoices:v | explicit | — | 2 |
| POST | `/api/v1/billing/payments` | payments:c | explicit | yes | 2 |
| GET | `/api/v1/billing/payments/:id` | payments:v | explicit | — | 1 |
| POST | `/api/v1/billing/payments/:id/allocate` | payments:c | explicit | — | 2 |
| GET | `/api/v1/credit-notes` | invoices:v | explicit | — | 2 |
| GET | `/api/v1/credit-notes/:id` | invoices:v | explicit | — | 3 |
| POST | `/api/v1/credit-notes/:id/cancel` | invoices:e | explicit | — | 2 |
| POST | `/api/v1/credit-notes/:id/card-refund` | payments:c | explicit | yes | 6 |
| POST | `/api/v1/credit-notes/:id/issue` | invoices:e | explicit | — | 20 |
| POST | `/api/v1/credit-notes/:id/refund` | payments:c | explicit | yes | 9 |
| GET | `/api/v1/daily-close` | payments:v | explicit | — | 3 |
| POST | `/api/v1/daily-close` | payments:a | explicit | yes | 3 |
| GET | `/api/v1/debit-notes/:id` | invoices:v | explicit | — | 1 |
| POST | `/api/v1/debit-notes/:id/cancel` | invoices:e | explicit | — | 1 |
| GET | `/api/v1/debit-notes/:id/credit-notes` | invoices:v | explicit | — | 2 |
| POST | `/api/v1/debit-notes/:id/credit-notes` | invoices:e | explicit | yes | 5 |
| POST | `/api/v1/debit-notes/:id/issue` | invoices:e | explicit | — | 7 |
| POST | `/api/v1/debit-notes/:id/payments` | payments:c | explicit | yes | 6 |
| POST | `/api/v1/estimates/:id/invoice` | invoices:c | explicit | yes | 20 |
| GET | `/api/v1/fleet/billing` | invoices:v | explicit | — | 1 |
| POST | `/api/v1/fleet/payment-notices/:id/allocate` | payments:c | explicit | — | 1 |
| POST | `/api/v1/fleet/payment-notices/:id/reject` | payments:c | explicit | — | 1 |
| POST | `/api/v1/fleet/release-overrides/:id/decision` | invoices:a | explicit | — | 2 |
| POST | `/api/v1/fleet/statements/issue` | invoices:c | explicit | — | 2 |
| POST | `/api/v1/gateway-payments/:id/apply` | payments:c | explicit | — | 1 |
| POST | `/api/v1/gateway-payments/:id/cancel` | payments:c | explicit | — | 1 |
| POST | `/api/v1/gateway-payments/:id/confirm` | payments:c | explicit | — | 7 |
| POST | `/api/v1/gateway-payments/:id/refund-unapplied` | payments:c | explicit | yes | 1 |
| GET | `/api/v1/gateway-payments/:id/refunds` | payments:v | explicit | — | 1 |
| GET | `/api/v1/gateway-payments/attention` | payments:v | explicit | — | 2 |
| POST | `/api/v1/gateway-refunds/:id/resolve` | payments:c | explicit | — | 2 |
| POST | `/api/v1/insurance-claims/:id/pay` | payments:e | explicit | — | 7 |
| POST | `/api/v1/insurance/remittances` | payments:c | explicit | — | 2 |
| GET | `/api/v1/insurance/settlement` | invoices:v | explicit | — | 2 |
| GET | `/api/v1/invoice-lines` | invoices:? | generated | — | 2 |
| GET | `/api/v1/invoice-lines/:id` | invoices:? | generated | — | 2 |
| GET | `/api/v1/invoice-lines/:id/history` | invoices:v | explicit | — | 1 |
| GET | `/api/v1/invoice-lines/export` | invoices:? | generated | — | 2 |
| GET | `/api/v1/invoices` | invoices:? | generated | — | 31 |
| POST | `/api/v1/invoices` | invoices:c | explicit | yes | 93 |
| GET | `/api/v1/invoices/:id` | invoices:? | generated | — | 40 |
| PATCH | `/api/v1/invoices/:id` | invoices:e | explicit | — | 24 |
| DELETE | `/api/v1/invoices/:id/apply-discount-code` | invoices:c | explicit | — | 2 |
| POST | `/api/v1/invoices/:id/apply-discount-code` | invoices:c | explicit | — | 2 |
| POST | `/api/v1/invoices/:id/checkout` | payments:c | explicit | yes | 8 |
| GET | `/api/v1/invoices/:id/credit-notes` | invoices:v | explicit | — | 2 |
| POST | `/api/v1/invoices/:id/credit-notes` | invoices:e | explicit | yes | 20 |
| GET | `/api/v1/invoices/:id/debit-notes` | invoices:v | explicit | — | 2 |
| POST | `/api/v1/invoices/:id/debit-notes` | invoices:e | explicit | yes | 7 |
| GET | `/api/v1/invoices/:id/gateway-payments` | payments:v | explicit | — | 2 |
| GET | `/api/v1/invoices/:id/history` | invoices:v | explicit | — | 1 |
| POST | `/api/v1/invoices/:id/issue` | invoices:e | explicit | — | 64 |
| GET | `/api/v1/invoices/:id/lines` | invoices:v | explicit | — | 12 |
| GET | `/api/v1/invoices/:id/payments` | payments:v | explicit | — | 6 |
| POST | `/api/v1/invoices/:id/payments` | payments:c | explicit | yes | 43 |
| GET | `/api/v1/invoices/default-buyer` | invoices:c | explicit | — | 30 |
| GET | `/api/v1/invoices/default-due-date` | invoices:c | explicit | — | 33 |
| GET | `/api/v1/invoices/export` | invoices:? | generated | — | 29 |
| GET | `/api/v1/invoices/summary` | invoices:v | explicit | — | 34 |
| POST | `/api/v1/jobs/:id/insurance-claim/deductible-payment` | payments:c | explicit | — | 2 |
| GET | `/api/v1/payments` | payments:? | generated | — | 9 |
| GET | `/api/v1/payments/:id` | payments:? | generated | — | 6 |
| GET | `/api/v1/payments/:id/history` | payments:v | explicit | — | 1 |
| GET | `/api/v1/payments/export` | payments:? | generated | — | 2 |
| GET | `/api/v1/payments/gateway` | payments:v | explicit | — | 6 |
| GET | `/api/v1/receipts` | payments:? | generated | — | 9 |
| POST | `/api/v1/receipts` | payments:c | explicit | yes | 8 |
| GET | `/api/v1/receipts/:id` | payments:? | generated | — | 2 |
| POST | `/api/v1/receipts/:id/email` | payments:c | explicit | — | 1 |
| GET | `/api/v1/receipts/:id/history` | payments:v | explicit | — | 1 |
| GET | `/api/v1/receipts/export` | payments:? | generated | — | 2 |
| POST | `/api/v1/repair-cases/:id/payments` | payments:e | explicit | — | 2 |
| GET | `/api/v1/sales-targets` | invoices:v | explicit | — | 1 |
| POST | `/api/v1/sales-targets` | invoices:c | explicit | — | 1 |
| DELETE | `/api/v1/sales-targets/:id` | invoices:d | explicit | — | 1 |
| PATCH | `/api/v1/sales-targets/:id` | invoices:e | explicit | — | 1 |
| GET | `/api/v1/zatca/documents/:type/:id` | invoices:v | explicit | — | 2 |
| POST | `/api/v1/zatca/invoices/:id/cancel` | invoices:e | explicit | — | 2 |
| GET | `/api/v1/zatca/submissions` | invoices:v | explicit | — | 2 |
| POST | `/api/v1/zatca/submissions/drain` | invoices:e | explicit | — | 4 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

### `CREDIT_NOTE_STATUS_TRANSITIONS` (creditNote)

**Declared transition table** — 3 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> issued
  draft --> cancelled
```

### `DAILY_CLOSE_STATUS_TRANSITIONS` (daily-close)

**Declared transition table** — 2 states, 1 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  open --> closed
```

### `DEBIT_NOTE_STATUS_TRANSITIONS` (debitNote)

**Declared transition table** — 3 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> issued
  draft --> cancelled
```

### `INVOICE_STATUS_TRANSITIONS` (invoice)

**Declared transition table** — 9 states, 16 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> unpaid
  draft --> pending_clearance
  draft --> cancelled
  pending_clearance --> unpaid
  pending_clearance --> rejected
  rejected --> cancelled
  unpaid --> partial
  unpaid --> paid
  unpaid --> overdue
  unpaid --> credited
  partial --> paid
  partial --> overdue
  partial --> credited
  overdue --> partial
  overdue --> paid
  overdue --> credited
```

### `INVOICE_ZATCA_TRANSITIONS` (invoice)

**Declared transition table** — 5 states, 5 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending_clearance --> cleared
  pending_clearance --> reported
  pending_clearance --> rejected
  pending_reporting --> reported
  pending_reporting --> rejected
```

### `billingStatus` (billing)

**State set only** — states: `draft`, `sending`, `cleared`, `rejected`. No transition table is declared; legal moves are whatever the route handlers check.

### `disputeStatus` (billing)

**State set only** — states: `open`, `resolved`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-InvoiceCreate | `/invoice-create` | app | data-backed | yes | yes | yes | verified | yes |
| D-InvoiceDetail | `/invoice-detail` | app | data-backed | yes | yes | yes | verified | yes |
| D-InvoicePreview | `/invoice-preview` | app | data-backed | yes | yes | yes | verified | yes |
| D-Invoices | `/invoices` | app | data-backed | yes | yes | yes | verified | yes |
| D-Payments | `/payments` | app | data-backed | yes | yes | yes | verified | yes |
| D-Receipts | `/receipts` | app | data-backed | yes | yes | yes | verified | yes |
| D-FleetInvoice | `/fleet-invoice` | app | data-backed | yes | yes | yes | verified | yes |
| D-Daily-Close | `/daily-close` | app | data-backed | yes | yes | yes | verified | yes |
| D-RecordPayment | `/invoice-payment` | app | data-backed | yes | yes | yes | verified | yes |
| D-Fleet-Billing | `/fleet-billing` | app | mock | yes | yes | yes | verified | yes |
| F-052 | `/stripe-payment-processing` | app | external dependency | — | — | — | verified | yes |
| F-053 | `/refund-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-166 | `/sales-management` | app | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **1 of 13 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **2 of 93 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **2 lifecycles (`billingStatus`, `disputeStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **7 of 13 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **1 of 13 screens declare no error state**, and 1 declare no loading state. Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema/` |
| Endpoints and guards | `server/src/routes/payables.ts`, `server/src/routes/billing.ts`, `server/src/routes/invoices.ts`, `server/src/routes/payments.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
