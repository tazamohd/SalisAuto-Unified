# Data Model

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-DM-001 |
| Type | Reference |
| Owner | 05 Backend & Data (facts) / 24 Documentation (structure) |
| Source of truth | `server/src/db/schema.ts` |
| Specification | [`project/handoff/DATA_MODEL.md`](../project/handoff/DATA_MODEL.md) |
| Generated | No — hand-maintained, will drift |
| Last verified | 2026-09-05 against `7d83317a` |

Related: [Database](DATABASE.md) · [State Machines](STATE_MACHINES.md) · [Business Rules](MASTER_BUSINESS_RULES.md)

> **Two documents, two jobs.** `project/handoff/DATA_MODEL.md` is the *design
> specification* and is what code comments cite (for example `jobCard.ts`
> §JOBS). This document describes what is *implemented* today. When they
> disagree, the schema is the fact and the divergence is a finding.

---

## 1. Shape

68 tables in `server/src/db/schema.ts` (1,443 lines).

### Conventions

| Concern | Rule |
|---------|------|
| Primary key | ULID, `text` |
| Tenant column | `org_id` on every tenant-owned table |
| Branch column | `branch_id` where the entity is branch-scoped |
| Money | Integer halalas (`*_halalas`), never float, never numeric-as-string |
| Quantity | Integer |
| Bilingual text | `name` plus optional `name_ar` |
| Concurrency | Row version, claimed via `If-Match-Version` |
| Timestamps | Created/updated, UTC |

Every tenant-owned table is governed by RLS policies keyed on `org_id`, and
where applicable `branch_id` and the caller's scope. See
[Database](DATABASE.md).

---

## 2. Tables by domain

### Tenancy and identity

| Table | Notes |
|-------|-------|
| `organizations` | The tenant root |
| `branches` | Branch within an organization |
| `users` | Principals |
| `user_sessions` | Refresh/session records |
| `departments` | Organisational grouping |
| `technicians` | Workshop staff profile |

### Customers and vehicles

| Table | Notes |
|-------|-------|
| `customers` | |
| `vehicles` | |
| `fleets` | Fleet contracts and membership |
| `customer_feedback` | Rating constrained to 1–5 |

### Workshop

| Table | Notes |
|-------|-------|
| `job_cards` | Central workshop entity; carries both `status` and `stage` |
| `appointments` | |
| `services` | Service catalogue |
| `diag_stages` | Diagnosis workflow stages |
| `diag_findings` | |
| `diag_parts` | |
| `diag_labour` | |
| `diag_copies` | |
| `kb_procedures` | Technician knowledge base |

### Estimates, invoicing and payment

| Table | Notes |
|-------|-------|
| `estimates` | |
| `estimate_lines` | `qty > 0`, `est_unit_price_halalas >= 0` |
| `invoices` | |
| `invoice_lines` | `qty > 0`, `unit_price_halalas >= 0` |
| `payments` | `amount_halalas > 0` |
| `receipts` | |

### Inventory

| Table | Notes |
|-------|-------|
| `parts` | `on_hand >= 0`, `reserved >= 0`, `reorder_level >= 0` |
| `inventory_movements` | Append-only movement ledger |

### Procurement

| Table | Notes |
|-------|-------|
| `suppliers` | Server assigns `SUP-0001` style codes when none supplied |
| `requisitions` | |
| `requisition_lines` | `qty >= 1` |
| `purchase_orders` | |
| `purchase_order_lines` | `received_qty >= 0`; receiving may not exceed ordered |
| `approval_lines` | Approval chain entries |

### Finance and accounting

| Table | Notes |
|-------|-------|
| `chart_of_accounts` | |
| `journal_entries` | |
| `expenses` | |
| `bank_statements` | |
| `saved_reports` | |

### CRM and marketing

| Table | Notes |
|-------|-------|
| `leads` | Authenticated CRM leads |
| `public_leads` | Unauthenticated marketing leads; always written to `PUBLIC_LEAD_ORG_ID` |
| `opportunities` | |
| `campaigns` | |
| `segments` | |
| `crm_tasks` | |

### Insurance, fleet and loans

| Table | Notes |
|-------|-------|
| `insurance_policies` | |
| `insurance_claims` | Claimed and approved amounts are separate columns |
| `loan_contracts` | |
| `loan_repayments` | |

### HR and payroll

| Table | Notes |
|-------|-------|
| `employees` | |
| `payroll_runs` | `posted` is terminal |
| `payroll_lines` | |
| `timesheets` | |
| `leave_requests` | |

### Diagnostics and integrations

| Table | Notes |
|-------|-------|
| `obd_devices` | |
| `obd_dtc_readings` | |
| `dtc_codes` | Reference data |
| `oem_tools` | |
| `integrations` | Integration registry and configured state |

### Public site and support

| Table | Notes |
|-------|-------|
| `garage_applications` | |
| `supplier_applications` | |
| `subscription_requests` | |
| `support_tickets` | |
| `system_health` | |

### AI

| Table | Notes |
|-------|-------|
| `ai_agents` | |
| `conversations` | |

### Platform

| Table | Notes |
|-------|-------|
| `otp_challenges` | Stores a SHA-256 of the code, never the code |
| `audit_log` | Append-only, statement-level triggers |
| `idempotency_keys` | Key + endpoint + body hash + original response, per org |

---

## 3. Money

All monetary columns are integer halalas. There is no floating-point money
anywhere in the schema, and no currency column — the deployment is
single-currency (SAR).

VAT is not hard-coded in a handler. `VAT_RATE_BPS` (default 1500 = 15%) is a
deployment setting, and the tax-return endpoint echoes the rate it computed
under. Totals, discount, VAT, rounding, allocation and refunds are server-owned
(`packages/contract/src/rules/money.ts`).

---

## 4. Identifiers a user sees

Human-facing codes (`SUP-0001` and similar) are assigned by the server, not the
client, so two clients cannot mint the same code. The ULID remains the key; the
code is a label.

---

## 5. Known gaps

- **This document is hand-maintained.** There is no `docs:generate` step
  producing it from `schema.ts`, so it will drift. Regenerating it from the
  schema is the fix, and is required by the execution plan.
- No entity-relationship diagram is generated. The relationship set above is
  described per-table, not drawn.
- Column-level documentation lives in code comments in `schema.ts` and is not
  extracted anywhere.
- The handoff specification and the implemented schema have not been formally
  reconciled; divergences are unrecorded.
