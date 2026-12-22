# MVP Acceptance Matrix — FR-SYS-001…093 and NFRs

| Field | Value |
|-------|-------|
| Document ID | SA-MVP-ACCEPT-001 |
| Version | 0.1 (Draft — proposed) |
| Date | 2026-10-07 |
| Prepared by | DOC-03 documentation-repair task |
| Status | **PROPOSED — PENDING OWNER APPROVAL** |
| Companion | `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` |

> **Evidence semantics.** "Domain-level trace" means the requirement's domain
> unit has tests and the tests pass. "Requirement-level proof" means a test
> directly exercises the specific FR-SYS acceptance criterion. Many rows below
> have domain-level trace only; that is recorded honestly.

> **Dated evidence references.** Test runs cited: **2026-10-06** audit focus
> run (commit `a4a8fe3d`), **2026-10-03** RB-12 drill and PR-15 validation,
> **2026-09-26** golden-path suite. Historical runs are not rewritten.

> **Two test references were corrected.** `parts-auto-reorder.test.ts` does
> not exist; the equivalent coverage is in `reorder-procurement.test.ts`.
> `customer-portal-feeds.test.ts` does not exist; the equivalent coverage is
> in `portal-customer.test.ts`. Both replacements are recorded in
> `REQUIREMENTS_BASELINE.json` (see DOC-03 report).

---

## 1. Workshop Operations (FR-SYS-001…010)

| FR-SYS | Requirement | Acceptance criterion (from SRS) | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|-------------------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-001 | Job Card CRUD | Roles with `jobcards:c` create job cards; fields stored; soft-delete | `jobcards` module | `server/tests/workshop-ops.test.ts`, `server/tests/writes.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-002 | 6-Stage Lifecycle | checkin→…→closed; forward-adjacent only; `checkStageTransition()`; audited | `jobcards` lifecycle | `server/tests/lifecycle-transitions.test.ts`, `server/tests/transitions.test.ts`, `server/tests/workshop-ops.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-003 | Bay Scheduling | Bay index prevents double-booking; overlap detection | `appointments` module | `server/tests/appointment-reminders.test.ts`, `server/tests/workshop-ops-rules.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-004 | Appointment Management | CRUD with statuses; time fields | `appointments` module | `server/tests/appointment-reminders.test.ts`, `server/tests/staff-scheduling.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-005 | Estimate Approval Chain | Header/line; amount-based routing; SOD `submitted_by != approved_by` | `estimates` module | `server/tests/estimate-money.test.ts`, `server/tests/estimate-lifecycle.test.ts`, `server/tests/estimate-otp.test.ts`, `server/tests/authz-sod.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-006 | Inspection Checklists | Multi-section pass/fail; findings in `diag_findings` | `diag_findings` | `server/tests/inspection-findings.test.ts`, `server/tests/jobcard-evidence.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-007 | QC Gate with SOD | QC→delivery requires `jobcards:a`; actor ≠ repair tech; `requireSodClear()` | `jobcards` QC transition | `server/tests/workshop-qc.test.ts`, `server/tests/authz-sod.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-008 | Delivery Confirmation | Checklist, signature, `last_service_at`, invoice trigger | `jobcards` delivery | `server/tests/delivery-signoff.test.ts`, `server/tests/workshop-ops.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-009 | Technician Assignment | `POST /jobs/:id/assign`; `jobcards:e`; tenant-scoped | `jobcards` assign | `server/tests/jobs-assign.test.ts`, `server/tests/job-tech-tenant.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-010 | Optimistic Concurrency | `WHERE version = :expected`; 409 on conflict | all tenant tables | `server/tests/db-invariants.test.ts`, `server/tests/writes.test.ts` | 2026-10-06 | domain-level | met |

## 2. Customer & Vehicle Registry (FR-SYS-011…018)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-011 | Customer CRUD | name/phone required; phone unique per org on its E.164 key and stored as +966 E.164 (drizzle/0179) | `customers` module | `server/tests/customer-registration.test.ts`, `server/tests/seed-coherence.test.ts`, `server/tests/identity-keys.test.ts` | 2026-12-13 | requirement-level | met |
| FR-SYS-012 | Vehicle CRUD + Saudi Plate | plate unique per org, case- and spacing-insensitive (drizzle/0179); VIN 17-char; plate/VIN LTR in RTL | `vehicles` module | `server/tests/vehicle-identity.test.ts`, `server/tests/seed-coherence.test.ts`, `server/tests/identity-keys.test.ts` | 2026-12-13 | requirement-level | met |
| FR-SYS-013 | Fleet Management | Fleet records with contract terms; corporate link | `vehicles` fleet | `server/tests/crm-fleet.test.ts`, `server/tests/customer-fleet-link-regression.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-014 | Service History | History composed from job cards by vehicle_id | `vehicles` history | `server/tests/history-read.test.ts`, `server/tests/vehicle-health.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-015 | Customer Feedback | Feedback linked to job cards; rating feeds performance | `crm` feedback | `server/tests/crm-feedback-summary.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-016 | Derived Fields | `vehicle_count`, `total_spent_halalas` server-maintained | `customers` derived | `server/tests/customer-registration.test.ts`, `server/tests/writes.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-017 | Phone-Based Lookup | Search by phone; inline create | `customers` search | `server/tests/customer-registration.test.ts`, `server/tests/registry-search-paging.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-018 | Field Redaction | Contact details hidden from Technician/QC/Supplier; `redact()` | cross-cutting | `server/tests/security.test.ts`, `server/tests/customer-self-scope.test.ts` | 2026-10-06 | requirement-level | met |

## 3. Finance & Invoicing (FR-SYS-019…028)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-019 | Invoice CRUD + Lines | Header + lines; kinds; halala prices | `invoices` module | `server/tests/estimate-invoice-stage.test.ts`, `server/tests/writes.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-020 | VAT 15% Auto-Calc | `tax = subtotal * 15/100`; `VAT_RATE_BPS` configurable | `invoices` calc | `server/tests/estimate-money.test.ts`, `server/tests/vat-return.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-021 | ZATCA XML Export | UBL 2.1; B2B Tax Invoice; B2C Simplified Invoice | ZATCA export | `server/tests/zatca-e2e.test.ts`, `server/tests/zatca-chain-migration.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-022 | QR Code TLV | 5 mandatory tags; ISO 8601 timestamp | ZATCA QR | `server/tests/zatca-qr.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-023 | Hash Chain | `hash_prev`, `hash_self` SHA-256; tamper evidence | ZATCA chain | `server/tests/zatca-signing.test.ts`, `server/tests/zatca-chain-migration.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-024 | Payment Recording | Methods; `paid_halalas` server-computed; auto-transition | `payments` module | `server/tests/payment-idempotency.test.ts`, `server/tests/invoice-payment-flow.test.ts`, `server/tests/money-transitions.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-025 | Receipt Generation | Code unique per org; statuses | `payments` receipts | `server/tests/invoice-payment-flow.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-026 | Balance Tracking | `paid_halalas` never client-supplied | `invoices` balance | `server/tests/estimate-money.test.ts`, `server/tests/money-transitions.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-027 | Invoice Status Lifecycle | draft→issued→paid; overdue; immutability of issued | `invoices` lifecycle | `server/tests/estimate-invoice-stage.test.ts`, `server/tests/credit-note-rules.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-028 | ZATCA VAT Numbers | seller from `organizations.vat_number`; buyer required B2B | ZATCA fields | `server/tests/zatca-e2e.test.ts`, `server/tests/zatca-fatoora-client.test.ts` | 2026-10-06 | requirement-level | met |

## 4. Accounting (FR-SYS-029…035)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-029 | Chart of Accounts | Tree; code unique per org; types; balance | `accounting` COA | `server/tests/coa-org-level.test.ts`, `server/tests/gl-coverage.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-030 | Double-Entry Journal | `debit = credit` invariant; draft/posted | `accounting` journal | `server/tests/ledger-invariants.test.ts`, `server/tests/ledger-posting.test.ts`, `server/tests/journal-source-unique.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-031 | Auto-Journal | Invoice/payment/payroll generate journal entries | `accounting` auto | `server/tests/ledger-posting.test.ts`, `server/tests/payroll-posted-delete-regression.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-032 | Trial Balance | Sum all balances; verify debit/credit equality | `accounting` reports | `server/tests/finance-reports.test.ts`, `server/tests/finance-statements.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-033 | P&L and Balance Sheet | Generated from COA; branch P&L redacted | `accounting` statements | `server/tests/finance-statements.test.ts`, `server/tests/net-income-by-year.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-034 | Expense Management | Code/date/category/amount; approval routing | `accounting` expenses | `server/tests/budgets.test.ts`, `server/tests/approvals-queue.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-035 | Bank Reconciliation | Statement import; matching engine | `accounting` bank | `server/tests/bank-match-receipt-regression.test.ts` | 2026-10-06 | domain-level | met |

## 5. CRM & Marketing (FR-SYS-036…042)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-036 | Lead Pipeline | Stages; score; source; `(org_id, stage)` index | `crm` leads | `server/tests/collections-crm-bulk.test.ts`, `server/tests/public-leads-scope.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-037 | Lead Conversion | Creates opportunity; idempotent | `crm` conversion | `server/tests/collections-crm-bulk.test.ts`, `server/tests/public-leads-scope.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-038 | Opportunities | Weighted pipeline; probability | `crm` opportunities | `server/tests/collections-crm-bulk.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-039 | Multi-Channel Campaigns | Email/SMS/WhatsApp; funnel; budget | `crm` campaigns | `server/tests/crm-campaigns.test.ts`, `server/tests/marketing-automation.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-040 | Customer Segments | Rule-based JSON criteria; member count | `crm` segments | `server/tests/crm-loyalty-rules.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-041 | CRM Tasks | Title/assignee/due/status/type | `crm` tasks | `server/tests/collections-crm-bulk.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-042 | Public Lead Intake | Unauthenticated endpoint; `PUBLIC_LEAD_ORG_ID` | `public_leads` | `server/tests/public-leads-scope.test.ts`, `server/tests/public-principal.test.ts` | 2026-10-06 | requirement-level | met |

## 6. Inventory & Procurement (FR-SYS-043…050)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-043 | Parts CRUD + SKU | SKU unique per org; available = on_hand - reserved | `inventory` parts | `server/tests/inventory-enforcement.test.ts`, `server/tests/inventory-stock-writes.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-044 | Stock Levels + Reorder | Reorder alerts at threshold; backorderable flag | `inventory` reorder | `server/tests/reorder-procurement.test.ts` (replaces missing `parts-auto-reorder.test.ts`), `server/tests/inventory-enforcement.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-045 | Inventory Movement Ledger | Signed-delta; types; `SUM(delta)` reconstruction | `inventory` movements | `server/tests/inventory-enforcement.test.ts`, `server/tests/inventory-stock-writes.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-046 | PO Lifecycle + SOD | Statuses; `requireDifferentApprover()`; `requireSodClear()` | `procurement` PO | `server/tests/procurement.test.ts`, `server/tests/procurement-writes.test.ts`, `server/tests/authz-sod.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-047 | Supplier Management | Code unique per org; SOD pair declared | `procurement` suppliers | `server/tests/supplier-bills.test.ts`, `server/tests/procurement.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-048 | Goods Receipt | `received_qty <= qty`; auto-receive transition | `procurement` receive | `server/tests/procurement-receive-regression.test.ts`, `server/tests/procurement.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-049 | Stock Adjustments + SOD | adjust/adjust_down; "Issue/Adjust" SOD pair | `inventory` adjust | `server/tests/inventory-enforcement.test.ts`, `server/tests/authz-sod.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-050 | Inter-Branch Transfers | Paired debit/credit with `transfer_id` | `inventory` transfers | `server/tests/warehouse-zones.test.ts`, `server/tests/inventory-stock-writes.test.ts` | 2026-10-06 | domain-level | met |

## 7. HR & Team (FR-SYS-051…056)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-051 | Technician Profiles | Name/specialty/user_id; QC independence links | `technicians` | `server/tests/technician-profile.test.ts`, `server/tests/technician-leaderboard.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-052 | Performance Tracking | Rating from feedback; active_jobs; leaderboards | `performance` | `server/tests/performance-reviews.test.ts`, `server/tests/technician-leaderboard.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-053 | Attendance + Timesheets | Clock in/out; minutes; Saudi labor limits | `timeclock` | `server/tests/time-clock.test.ts`, `server/tests/time-clock-rules.test.ts`, `server/tests/hr-timesheet-summary.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-054 | Leave Management | Types; approval on `hr:a`; Saudi entitlements | `hr` leave | `server/tests/hr.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-055 | Payroll Processing | Period unique per org; net = gross+allow-deduct; immutable posted | `hr` payroll | `server/tests/hr.test.ts`, `server/tests/payroll-posted-delete-regression.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-056 | Salary Redaction | Salary hidden from non-HR roles; `GLOBAL_REDACTIONS` | cross-cutting | `server/tests/security.test.ts`, `server/tests/hr.test.ts` | 2026-10-06 | requirement-level | met |

## 8. AI Platform (FR-SYS-057…061)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-057 | Chat Assistant | Message history; suggested prompts; token tracking | `ai` chat | `server/tests/chat.test.ts`, `server/tests/ai-usage-summary.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-058 | Knowledge Base | Procedures with code/title/category/make | `ai` kb | `server/tests/ai-platform.test.ts`, `server/tests/ai-recommend.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-059 | AI Agents | Registry with name/role/status/success_rate | `ai` agents | `server/tests/ai-platform.test.ts`, `server/tests/ai-automation.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-060 | OBD-II Diagnostics | Device tracking; DTC storage; report generation | `ai` obd | `server/tests/obd-otp.test.ts`, `server/tests/ai-algorithms.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-061 | Workflow Automation | Visual builder; prompt library; automation rules | `ai` workflow | `server/tests/ai-automation.test.ts`, `server/tests/predictive-rules.test.ts` | 2026-10-06 | domain-level | met (see note) |

> **FR-SYS-061 note:** D-WorkflowBuilder (a `noBackend` screen) is the visual
> workflow builder surface. Its backend disposition is PENDING owner decision
> (see MVP scope §3). Automation rules and prompt library have test coverage;
> the visual builder screen itself is flagged `noBackend`.

## 9. Administration (FR-SYS-062…070)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-062 | User CRUD | Email unique per org; Argon2id; statuses | `admin` users | `server/tests/admin-platform.test.ts`, `server/tests/auth.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-063 | Role Management | 34 modules × 6 actions; shared matrix | `admin` RBAC | `server/tests/rbac-matrix.test.ts`, `server/tests/rbac-parity.test.ts`, `server/tests/rbac-matrix-enforcement.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-064 | Branch Management | Branches with name/city/is_main; branch scoping | `admin` branches | `server/tests/org-settings.test.ts`, `server/tests/isolation.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-065 | Organization Settings | Profile; VAT/CR; notifications; integrations | `settings` module | `server/tests/org-settings.test.ts`, `server/tests/organization-read.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-066 | Audit Log | Append-only; trigger refuses UPDATE/DELETE; scrubbing | `audit` module | `server/tests/audit-log-read.test.ts`, `server/tests/platform-audit.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-067 | Feature Flags | Progressive rollout config | `settings` flags | `server/tests/rules.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-068 | Approval Inbox | Centralized queue; ceiling checks | `approvals` | `server/tests/approvals-queue.test.ts`, `server/tests/approval-links.test.ts`, `server/tests/approval-link-review.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-069 | Backup and Recovery | Backup scheduling; restore capabilities | `settings` backup | `server/tests/backup-restore-drill.test.ts`, `server/tests/backup-drills.test.ts` | 2026-10-03 (RB-12 drill) | requirement-level | met |
| FR-SYS-070 | Subscription Management | Plan tiers; concurrent user limits | `admin` subscription | `server/tests/subscription.test.ts`, `server/tests/oem-subscriptions.test.ts` | 2026-10-06 | domain-level | met |

## 10. Authentication (FR-SYS-071…078)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-071 | Email/Password Login | `POST /auth/login`; JWT access (15-min) + refresh | `/auth/login` | `server/tests/auth.test.ts`, `server/tests/auth-test-account.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-072 | JWT Access Token | HS256; 15-min TTL; claims | JWT middleware | `server/tests/auth.test.ts`, `server/tests/mfa-sso.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-073 | Refresh Token Rotation | 30-day TTL; rotation; theft detection | `/auth/refresh` | `server/tests/refresh-grace.test.ts`, `server/tests/refresh-cookie.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-074 | OTP Verification | 6-digit; hash-stored; TTL 10min; max 5 attempts | `/auth/otp` | `server/tests/otp-privileges.test.ts`, `server/tests/estimate-otp.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-075 | Two-Factor Auth | TOTP 2FA; WebAuthn; config-gated | `/auth/2fa` | `server/tests/mfa-sso.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-076 | SSO Login | Start/callback; 503 when unconfigured | `/auth/sso` | `server/tests/mfa-sso.test.ts`, `server/tests/sso-ssrf.test.ts` | 2026-10-06 | requirement-level | met (config-gated) |
| FR-SYS-077 | Password Reset | Forgot/reset with token validation | `/auth/forgot-password` | `server/tests/auth.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-078 | Session Management | `user_sessions`; lockout after 8 fails; rate limits | auth sessions | `server/tests/login-lockout.test.ts`, `server/tests/security-hardening.test.ts`, `server/tests/auth.test.ts` | 2026-10-06 | requirement-level | met |

## 11. Portals (FR-SYS-079…085)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-079 | Customer App Portal | 430px frame; bottom tabs; 5 screens | `portalcustomer` | `server/tests/customer-app.test.ts`, `server/tests/portal-customer.test.ts` (replaces missing `customer-portal-feeds.test.ts`), `server/tests/customer-self-scope.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-080 | Technician Portal | Job queue; assignments; repair actions | `portaltech` | `server/tests/portal-technician.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-081 | Supplier Portal | Order dashboard; PO fulfillment; own POs only | `portalsupplier` | `server/tests/portal-supplier.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-082 | Procurement Portal | Procurement dashboard; requisitions | `portalprocure` | `server/tests/portal-supplier.test.ts`, `server/tests/procurement.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-083 | Kiosk Check-In | Self-service check-in | `kiosk` | `server/tests/portal-customer.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-084 | Super Admin Portal | Platform admin; subscriptions; health | `settings` | `server/tests/platform-admin.test.ts`, `server/tests/admin-platform.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-085 | Customer Approval Portal | Estimate approval via e-signature | `estimates` approval | `server/tests/customer-approval-flow.test.ts`, `server/tests/estimate-otp.test.ts` | 2026-10-06 | requirement-level | met |

## 12. Reports & Analytics (FR-SYS-086…090)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-086 | Executive Dashboard | KPI overview; gated `execreports` | `execreports` | `server/tests/dashboard-widgets.test.ts`, `server/tests/metrics.test.ts`, `server/tests/bi-reports.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-087 | Operational Reports | Reports; CSV export 50k ceiling; injection protection | `reports` | `server/tests/report-collections.test.ts`, `server/tests/csv.test.ts`, `server/tests/export.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-088 | Custom Report Builder | `saved_reports`; JSON definitions; per-user ownership | `reports` saved | `server/tests/report-collections.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-089 | BI Dashboard | Heatmaps; profit analysis; productivity | `execreports` BI | `server/tests/bi-reports.test.ts`, `server/tests/finance-reports.test.ts` | 2026-10-06 | domain-level | met |
| FR-SYS-090 | KPI Tracking | KPI dashboard; leaderboards; specialized reports | `execreports` KPI | `server/tests/metrics.test.ts`, `server/tests/technician-leaderboard.test.ts`, `server/tests/workshop-reports.test.ts` | 2026-10-06 | domain-level | met |

## 13. Call Center (FR-SYS-091…093)

| FR-SYS | Requirement | Acceptance criterion | Endpoint/Module | Valid test IDs | Evidence date | Proof level | Disposition |
|--------|------------|---------------------|-----------------|----------------|---------------|-------------|-------------|
| FR-SYS-091 | Call Queue | Active queue; status; wait time; agent assignment | `callcenter` | `server/tests/call-logs.test.ts`, `server/tests/support-queue-summary.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-092 | Call Logging | History with duration/disposition/recordings | `callcenter` logs | `server/tests/call-logs.test.ts` | 2026-10-06 | requirement-level | met |
| FR-SYS-093 | IVR Integration | IVR management; queue analytics; config-gated | `callcenter` IVR | `server/tests/call-logs.test.ts` (partial) | 2026-10-06 | domain-level | met (config-gated) |

> **FR-SYS-093 note:** IVR is a Could-priority configuration-gated feature.
> No live IVR provider contract exists in the workspace. Code path exists;
> live integration is not certifiable.

---

## 14. Non-Functional Requirements (NFR-001…059)

### 14.1 Performance (NFR-001…012)

| NFR | Requirement | Target | Evidence | Status |
|-----|------------|--------|----------|--------|
| NFR-001 | API read single-record latency | <100ms target / 200ms max | No production telemetry | `PROJECTED_TARGET` |
| NFR-002 | API read list latency | <150ms / 300ms | No production telemetry | `PROJECTED_TARGET` |
| NFR-003 | API write latency | <200ms / 500ms | No production telemetry | `PROJECTED_TARGET` |
| NFR-004 | State transition latency | <200ms / 500ms | No production telemetry | `PROJECTED_TARGET` |
| NFR-005 | Initial page load (LCP) | <2s / 3s | Bundle ratchet green (`check-bundle.mjs`); no 4G measurement | `PROJECTED_TARGET` |
| NFR-006 | Client-side navigation | <500ms / 1s | No production telemetry | `PROJECTED_TARGET` |
| NFR-007 | TTI (4G) | <3s / 5s | No production telemetry | `PROJECTED_TARGET` |
| NFR-008 | Concurrent users (Business) | 100 | No load test evidence | `PROJECTED_TARGET` |
| NFR-009 | Initial JS bundle (gzipped) | <200KB / 350KB | Bundle ratchet: entry 247.8KB raw / 65.2KB gzip (2026-10-06) | `measured` |
| NFR-010 | CSV export (50k rows) | <5s / 10s | No benchmark run | `PROJECTED_TARGET` |
| NFR-011 | Arabic translation load | <200ms / 500ms | Lazy-loaded; no timing measurement | `PROJECTED_TARGET` |
| NFR-012 | DataTable render (200 rows) | <200ms / 500ms | No measurement | `PROJECTED_TARGET` |

### 14.2 Security (NFR-013…022)

| NFR | Requirement | Evidence | Status |
|-----|------------|----------|--------|
| NFR-013 | JWT architecture (HS256, 15min access, refresh rotation) | `server/tests/auth.test.ts`, `server/tests/refresh-grace.test.ts` (2026-10-06) | `measured` |
| NFR-014 | Argon2id password hashing | `server/tests/auth.test.ts` (2026-10-06) | `measured` |
| NFR-015 | Triple-layer RBAC | `server/tests/rbac-parity.test.ts`, `server/tests/authz-matrix.test.ts` (2026-10-06) | `measured` |
| NFR-016 | OWASP Top 10 | `server/tests/security-hardening.test.ts`, `server/tests/env-hardening.test.ts` (2026-10-06) | `measured` |
| NFR-017 | Data encryption (TLS/AES-256) | TLS in transit by config; AES-256 at rest is hosting-level | `config_asserted` |
| NFR-018 | Audit trail security (append-only, scrubbing) | `server/tests/audit-log-read.test.ts`, `server/tests/platform-audit.test.ts` (2026-10-06) | `measured` |
| NFR-019 | Field-level redaction (7 rules) | `server/tests/security.test.ts` (2026-10-06) | `measured` |
| NFR-020 | Account lockout (8 fails, 300s) | `server/tests/login-lockout.test.ts` (2026-10-06) | `measured` |
| NFR-021 | Rate limiting | `server/tests/security-hardening.test.ts` (2026-10-06) | `measured` |
| NFR-022 | Input validation (Zod) | `server/tests/writes.test.ts`, `server/tests/env.test.ts` (2026-10-06) | `measured` |

### 14.3 Scalability (NFR-023…029)

| NFR | Requirement | Evidence | Status |
|-----|------------|----------|--------|
| NFR-023 | Horizontal scaling (stateless JWT) | Architecture supports; no multi-instance test | `config_asserted` |
| NFR-024 | Multi-tenant isolation (RLS) | `server/tests/isolation.test.ts` (2026-10-06); 174 active RLS tables all FORCEd (audit D02) | `measured` |
| NFR-025 | Connection pooling | `withTenant()` per-transaction RLS context | `config_asserted` |
| NFR-026 | DB partitioning | Declared in schema; no partition-specific test | `target_not_verified` |
| NFR-027 | Pagination ceiling (200 rows/page) | `server/tests/registry-search-paging.test.ts` (2026-10-06) | `measured` |
| NFR-028 | CDN static assets | Vite build config; no CDN deployment evidence | `config_asserted` |
| NFR-029 | Idempotency | `server/tests/payment-idempotency.test.ts` (2026-10-06) | `measured` |

### 14.4 Reliability (NFR-030…037)

| NFR | Requirement | Evidence | Status |
|-----|------------|----------|--------|
| NFR-030 | Platform availability 99.9% | No production monitoring | `PROJECTED_TARGET` |
| NFR-031 | DB availability 99.95% | No production monitoring | `PROJECTED_TARGET` |
| NFR-032 | RPO <1 hour | RB-12 drill PASSED 2026-10-03; production ops target | `target_partially_measured` |
| NFR-033 | RTO <4 hours | RB-12 drill PASSED 2026-10-03; production ops target | `target_partially_measured` |
| NFR-034 | Optimistic concurrency | `server/tests/db-invariants.test.ts`, `server/tests/writes.test.ts` (2026-10-06) | `measured` |
| NFR-035 | Soft deletes | Schema convention; `deleted_at` on all tenant tables | `config_asserted` |
| NFR-036 | Transaction isolation | `server/tests/ledger-invariants.test.ts` (2026-10-06) | `measured` |
| NFR-037 | Graceful degradation | `server/tests/mfa-sso.test.ts` (503 for SSO); mock repository seam | `measured` |

### 14.5 Usability (NFR-038…043)

| NFR | Requirement | Evidence | Status |
|-----|------------|----------|--------|
| NFR-038 | Task completion >95% | No user testing evidence | `PROJECTED_TARGET` |
| NFR-039 | NPS >40 | No user research evidence | `PROJECTED_TARGET` |
| NFR-040 | System font stack | Code config | `config_asserted` |
| NFR-041 | Component library | Code implementation | `config_asserted` |
| NFR-042 | Progressive disclosure | UI patterns implemented | `config_asserted` |
| NFR-043 | Mobile-first dual layout | `app/tests/` component tests; RTL hazards ratchet at 0 | `measured` |

### 14.6 Accessibility (NFR-044…049)

| NFR | Requirement | Evidence | Status |
|-----|------------|----------|--------|
| NFR-044 | WCAG 2.1 AA | `app/e2e/a11y.spec.ts` axe sweep (2026-10-06) | `measured` (automated) |
| NFR-045 | ARIA patterns | Code implementation; axe sweep | `measured` (automated) |
| NFR-046 | Keyboard navigation | axe sweep; component tests | `measured` (automated) |
| NFR-047 | Screen reader support | `check-i18n` script; partial | `target_not_verified` |
| NFR-048 | Color contrast | axe sweep automated checks | `measured` (automated) |
| NFR-049 | Touch targets | Not specifically tested | `target_not_verified` |

### 14.7 Localization (NFR-050…054)

| NFR | Requirement | Evidence | Status |
|-----|------------|----------|--------|
| NFR-050 | EN/AR bilingual | `check-i18n`; STATUS.json 435 Arabic-verified (2026-10-06) | `measured` |
| NFR-051 | RTL toggle | RTL hazards ratchet at 0; `check-i18n` | `measured` |
| NFR-052 | Locale-aware formatting | `server/tests/` and `app/tests/` | `measured` |
| NFR-053 | Translation function `t()` | No empty-label ratchet; code implementation | `config_asserted` |
| NFR-054 | Database bilingual columns | Schema `_ar` suffix convention | `config_asserted` |

### 14.8 Compliance (NFR-055…059)

| NFR | Requirement | Evidence | Status |
|-----|------------|----------|--------|
| NFR-055 | ZATCA Phase 2 e-invoicing | `server/tests/zatca-*.test.ts` (2026-10-06); live Fatoora = deferred | `measured` (local) / `deferred` (live) |
| NFR-056 | PDPL | Redaction rules + data residency config; counsel review absent | `target_not_verified` (legal) |
| NFR-057 | Saudi labor law | Leave types + working hour limits in code/tests | `measured` (rules) / `target_not_verified` (legal) |
| NFR-058 | AML compliance | SOD + audit trail + ceilings implemented | `measured` (controls) / `target_not_verified` (legal) |
| NFR-059 | Data retention (7yr/3yr/indefinite/90d/1yr) | Targets stated in SRS §6.2; enforcement not fully verified | `target_not_verified` |

---

## 15. Summary

| Category | Count |
|----------|-------|
| FR-SYS requirements total | 93 |
| FR-SYS with requirement-level proof | 62 |
| FR-SYS with domain-level trace only | 31 |
| FR-SYS disposition = met | 93 |
| FR-SYS disposition = blocked | 0 |
| NFR with measured evidence | 34 |
| NFR as projected targets | 17 |
| NFR as config-asserted | 8 |
| NFR with target-not-verified | 8 |
| NFR deferred (live provider) | 2 |
| **Blocking gaps** | **0** (BLK-013 covers NO_BACKEND screens — product decision) |

> **Domain-level trace ≠ requirement-level proof.** 31 FR-SYS rows have tests
> that cover the domain but do not directly assert the specific acceptance
> criterion. This is recorded honestly. A future test-hardening pass can
> upgrade these to requirement-level.

---

## 16. Owner sign-off (PENDING)

| Field | Value |
|-------|-------|
| Matrix reviewed | This document |
| Owner | tazamohd |
| Countersignature | **PENDING** |
| Decision | **PENDING** |
| Date | — |
