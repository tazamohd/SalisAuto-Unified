# Core Entities and Relationships

| | |
|---|---|
| **Audience** | Backend engineers, analysts, integration partners, trainers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_data_model_overview.md](01_data_model_overview.md) · [04_data_governance_and_hardening.md](04_data_governance_and_hardening.md) · `../02_Requirements/02_functional_requirements_by_module.md` |

## Summary

This document walks the operational spine of the SALIS AUTO data model, Customer to Vehicle to Job Card to Estimate to Invoice to Payment, and the cross-cutting entities around it: people and roles, parts and procurement, accounting, HR, CRM and platform tables. It records cardinalities, junction tables, unique keys and the indexes that keep the spine fast.

## The operational spine

```
customers 1--* vehicles 1--* job_cards 1--* estimates
                                  |            |
                                  |            +--> customer approval (e-signature)
                                  +--* job_card_services (labour lines)
                                  +--* job_card_parts  (from spare_parts)
                                  +--1 invoices 1--* payments
                                                 +--* journal_entries (on posting)
```

| Relationship | Cardinality | Notes |
|---|---|---|
| Customer to vehicles | one to many | Customer owns fleet or single car; loyalty and LTV hang off the customer |
| Vehicle to job cards | one to many | Service history is the ordered set of job cards per vehicle |
| Job card to services | one to many | Labour lines with technician, hours, rate |
| Job card to parts | one to many | Reserved from `spare_parts`; movement recorded in stock history |
| Job card to estimates | one to many | Revisions until customer approval; approved estimate gates repair |
| Job card to invoice | one to one (typically) | Invoice references job card, customer and vehicle |
| Invoice to payments | one to many | Partial and split payments; each payment references the invoice |
| Invoice to ZATCA clearance | one to one | Clearance record stores UUID, hash, QR and Fatoora response |
| Appointment to job card | one to one (optional) | Appointment converts to job card at check-in |

Job card lifecycle values: Draft, Pending Approval, In Progress, QC Check, Ready, Completed. Every transition is written to the audit log in the same transaction.

## People, tenancy and access

| Entity | Purpose | Key relationships |
|---|---|---|
| `garages` | Tenant root; holds VAT number and Saudi TRN | one to many `branches`, `users`, all operational tables |
| `branches` | Physical location | scopes job cards, inventory, staff |
| `users` | Login identity; `preferredLanguage`, `twoFactorEnabled` | many to many roles per branch through `user_role_branch` |
| `roles`, `permissions` | RBAC with scope System, Garage, Branch, Franchise | `role_permissions` junction |
| `sessions` | Server session store | `sid` key, JSON session, expiry |
| `employees`, `technicians` | HR record and workshop skill profile | `technician_skills` junction; shifts via `shift_assignments` |
| `tenant_branding` | White-label logo, colours, typography, favicon | one per tenant |

## Parts, inventory and procurement

```
suppliers 1--* purchase_orders 1--* purchase_order_lines --> spare_parts
spare_parts 1--* inventory_movements (receipt, issue, adjustment, transfer)
spare_parts 1--* inventory_reorder_rules --> demand_forecasts
```

- `spare_parts.part_number` (SKU) is unique per tenant.
- Requisitions raised from job cards become purchase orders when stock is short; approval routes by SAR ceiling and the raise / approve SOD pair is enforced.
- Accounts payable matches purchase order, goods receipt and vendor invoice (3-way match).
- The B2B parts network exposes selected inventory to other tenants through listing tables, never by sharing the base rows.

## Accounting

| Entity | Purpose |
|---|---|
| `chart_of_accounts` | Assets, liabilities, equity, revenue, expenses with sub-accounts |
| `journal_entries` and lines | Double entry; status Draft, Posted, Approved; types standard, adjusting, closing, reversing |
| general ledger | Running debit and credit per account |
| AR and AP aging | Buckets current, 30, 60, 90+; DSO and DPO metrics |
| `cost_centers` | Service bays, parts warehouse, administration, diagnostic lab, marketing |
| `budgets` | Category budgets vs actuals with forecast |
| `bank_statements`, `expenses` | Reconciliation and expense tracking |

Invoices post revenue and VAT (15%) journals on finalisation; payments post cash journals; refunds post reversing entries. Zakat (2.5%) calculations read from the ledger.

## CRM, marketing and customer experience

`leads` and `public_leads` (from the website), `opportunities`, `campaigns` (email, SMS, WhatsApp), `segments`, `crm_tasks`, `loyalty_programs` and `loyalty_tiers` (Bronze, Silver, Gold, Platinum), referrals, reviews, feedback with sentiment score, and `notifications` with `push_notification_tokens` for mobile devices.

## AI and platform tables

- `ai_chat_conversations` for customer and staff chatbots; `kb_procedures` for the repair knowledge base; `ai_agents`; AI estimations, predictions and fraud cases.
- `obd_devices` and telematics readings for diagnostics and predictive maintenance.
- `custom_reports` and `report_schedules` for the report builder and scheduled exports.
- `audit_log` (append-only), `idempotency_keys`, `system_health`, feature flags and backup records.

## Unique keys and indexes

| Table | Unique | Rationale |
|---|---|---|
| `users` | email, username (per tenant in the prototype) | One login per tenant |
| `customers` | phone per tenant | Match on +966 mobile |
| `vehicles` | registration number, VIN (per tenant) | One record per car |
| `job_cards` | job number per tenant | Human-readable reference |
| `spare_parts` | part number per tenant | SKU integrity |
| `invoices` | invoice number per tenant | ZATCA sequence integrity |
| `purchase_orders` | code per tenant | Procurement reference |
| `payroll_runs` | period per tenant | One run per period |

Index policy: every tenant-scoped table has `idx_<table>_tenant`; the spine is indexed on customer, vehicle and job card foreign keys (`idx_vehicles_customer`, `idx_job_cards_customer`, `idx_invoices_customer`, `idx_payments_invoice`, task assignment and customer indexes). The hardening sprint prioritises composite tenant-prefixed indexes such as `(org_id, customer_id)` on vehicles, job cards, estimates, invoices and appointments, and indexes on `audit_log.entity_id`, `audit_log.actor_id` and `user_sessions.family_id`, each justified by a real query and verified with `EXPLAIN (ANALYZE, BUFFERS)`.

Foreign-key delete rules: RESTRICT by default, CASCADE only for true cleanup chains (for example lines under a deleted draft), SET NULL only for optional links.

## Open items

- Confirm whether appointments map one to one or one to many with job cards in the current schema `[to confirm]`.
- Confirm which of the prototype's per-tenant unique constraints (for example `customers(org_id, phone)`) are already enforced in the production schema `[to confirm]`.
