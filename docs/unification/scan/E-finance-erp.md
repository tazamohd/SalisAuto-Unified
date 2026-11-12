# Agent E — Finance, Mini ERP, HR, Fleet, Insurance

> **Superseded (finance F1-09, H7, 2026-11-07).** This read-only scan predates the finance build. The finance and accounting model is now Odoo's (chart of accounts with groups, journals, moves and journal items, partners, payment terms, taxes, payments and matching, the trial balance by period and the General Ledger) and is described by `docs/finance/BACKLOG.md`, `docs/finance/DECISIONS.md` and the package docs `docs/finance/packages/F1-01.md` to `F1-09.md`. Do not use the finance rows below as the current state; they are kept as history.

Read-only scan. Root product = `app/` + `server/` + `packages/contract` (SlClNe main line, per root `README.md`).
`legacy/salis-gms/` is the Replit-era GMS; `apps-v2/` and `platform/super-app/` are not on the launch line.

Scope of "first six months": accurate invoices, payments, ZATCA Phase 2, supplier balances, and only the
HR/fleet/insurance that garage + spare-parts flows actually touch.

---

## 1. Capability table

| Capability | In scope (6mo) | UI path | API route | DB table | Test evidence | STATUS | Evidence note |
|---|---|---|---|---|---|---|---|
| Invoice draft create (server-computed totals) | YES | `/invoice-create` (`app/src/screens/finance/InvoiceCreate.tsx`) | `POST /invoices` (`server/src/routes/invoices.ts:81`) | `invoices`, `invoice_lines` (`server/src/db/schema.ts:303,336`) | `server/tests/api.test.ts`, `app/tests/finance-integrity.test.ts:72` | VERIFIED | Totals from `computeInvoiceTotals`, never client-supplied (`routes/invoices.ts:93`). |
| Invoice edit / immutability after issue | YES | `/invoice-detail` | `PATCH /invoices/:id` (`invoices.ts:159`) | `invoices` | `api.test.ts:508` "refuses to edit an issued invoice" | VERIFIED | `invoices.ts:172` refuses and says "raise a credit note" — but no credit-note endpoint exists. |
| Invoice issue (status, hash chain, QR) | YES | `/invoice-detail` | `POST /invoices/:id/issue` (`invoices.ts:228`) | `invoices.hash_prev/hash_self/qr_code/issued_at` (`schema.ts:324-328`) | `api.test.ts:403-410` asserts only `typeof qrCode === 'string'` | PARTIAL | Chain + QR exist but are not ZATCA-conformant (see §2). No test asserts QR or hash content. |
| Approval ceiling on issue | YES | — | `invoices.ts:241` `requireApproval` | — | `api.test.ts:524`, `server/tests/rules.test.ts:107` | VERIFIED | Ceiling applied at issue, not only in the approvals inbox. |
| Payment against invoice (row-locked, idempotent) | YES | `/payments`, `RecordPaymentModal.tsx` | `POST /invoices/:id/payments` (`invoices.ts:290`) | `payments` (`schema.ts:356`) | `api.test.ts:392`, `app/tests/finance-integrity.test.ts:145`, `rules.test.ts:65` | VERIFIED | Invoice row locked before update (`invoices.ts:307`); `Idempotency-Key` via `server/src/http/idempotency.ts`; DB check `payments_amount_positive` (`drizzle/0013:12`). |
| Payment list | YES | `/payments` | `GET /invoices/:id/payments` (`invoices.ts:393`) | `payments` | `api.test.ts` | VERIFIED | — |
| Receipt / refund | YES | `RaiseReceiptModal.tsx` | `POST /receipts` (`invoices.ts:410`) | `receipts` (`schema.ts:373`) | `rules.test.ts:86` refund ≤ collected | IMPLEMENTED_UNVERIFIED | Rule unit-tested; no API-level refund test found. |
| Credit note / debit note (ZATCA 381/383) | YES | — | — | — | — | ABSENT | `invoices.ts:172` instructs the user to raise one; nothing implements it. |
| Quotation / estimate → invoice | YES | `/estimates`, `WorkshopEstimate.tsx` | `server/src/routes/estimates.ts` | `estimates`, `estimate_lines` (`schema.ts:256,284`) | `server/tests/estimate-money.test.ts` | VERIFIED | Shares `nextCode` and `computeInvoiceTotals` with invoices. |
| VAT computation (15%, discounted net, round once) | YES | derived in UI from API | `packages/contract/src/rules/money.ts:31-48` | — | `rules.test.ts:36-64`, `finance-integrity.test.ts:85-144`, `app/tests/finance-money.test.ts` (parity) | VERIFIED | Correct rounding discipline. See §3 for the rate-source conflict. |
| VAT rate configurability | YES | `/vat-settings` (`compliance/VATSettings.tsx`) | `GET /accounting/tax/return` echoes `env.VAT_RATE_BPS` (`server/src/env.ts:65`) | — | — | CONFLICTING | Invoices charge the hardcoded `VAT_RATE_BPS = 1500` (`packages/contract/src/rules/money.ts:8`); the tax-return endpoint reports `env.VAT_RATE_BPS`. Changing the env var silently desynchronises reporting from charging. |
| VAT return / output-VAT summary | YES | `/tax-management` | `GET /accounting/tax/return` (`routes/finance-reports.ts:171`) | `invoices` | `server/tests/finance-reports.test.ts` | VERIFIED | Sums stored `tax_halalas`; excludes draft/cancelled. |
| Invoice summary (AR-ish) | YES | `/invoices` | `GET /invoices/summary` (`finance-reports.ts:86`) | `invoices` | `finance-reports.test.ts` | IMPLEMENTED_UNVERIFIED | Present; not a true ageing-bucket report. |
| Trial balance | DEFERRED | `/trial-balance` | `GET /accounting/reports/trial-balance` (`finance-reports.ts:228`) | `chart_of_accounts` (`schema.ts:707`) | `finance-reports.test.ts` | PARTIAL | Reads the stored `balance_halalas` column; nothing posts to it (see next row). |
| Double-entry GL posting (invoice/payment → journal) | DEFERRED | `/general-ledger`, `/journal-entries` | none | `journal_entries` (`schema.ts:721`) | `rules.test.ts:91` (debits=credits rule only) | SCAFFOLDED | `journalEntries` appears only in `registry.ts`, `db/seed.ts`, `db/schema.ts`, `routes/finance-reports.ts` — no writer. Balances are seeded, not derived. |
| Chart of accounts CRUD | DEFERRED | `/chart-of-accounts` | generic `accounting/coa` (`server/src/registry.ts:590`) | `chart_of_accounts` | `server/tests/collections.test.ts` | PARTIAL | Read/list works; not `writable: true`. |
| Balance sheet / P&L / cash flow | DEFERRED | `/balance-sheet`, `/income-statement`, `/cash-flow-statement` | none | — | — | SCAFFOLDED | Screens exist in `app/src/screens/accounting/`; no matching server route. |
| Accounts receivable / payable screens | DEFERRED | `/accounts-receivable`, `/accounts-payable` | none | — | — | SCAFFOLDED | UI only. |
| Supplier master | YES | `/supplier-portal` | generic `procurement/suppliers` (`registry.ts:1342`, `writable: true`) | `suppliers` (`schema.ts:458`) | `server/tests/procurement.test.ts` | VERIFIED | — |
| **Supplier balance / AP position** | YES | — | — | — | — | **ABSENT** | `suppliers` has no balance column (`schema.ts:458-476`) and the presenter exposes none (`registry.ts:1353-1363`). No supplier-payment table, no PO→payable link. |
| Purchase orders + goods receipt | YES | `/purchase-orders` | `routes/procurement.ts:296,434,472` | `purchase_orders`, `purchase_order_lines` (`schema.ts:520,548`) | `procurement.test.ts` | VERIFIED | Receipt moves stock; PO totals server-computed. |
| Requisitions + approval | YES | `/requisitions` | `routes/procurement.ts:90-279` | `requisitions` (`schema.ts:479`) | `procurement.test.ts`, `authz-sod.test.ts` | VERIFIED | — |
| Bank statement import + match | DEFERRED | `/bank-reconciliation` | `POST /bank-statements/:id/match` (`routes/bank.ts:29`) | `bank_statements` (`schema.ts:757`) | `server/tests/collections.test.ts` | IMPLEMENTED_UNVERIFIED | Matching endpoint exists; no import endpoint. |
| Expenses | DEFERRED | `/expenses` | generic `accounting/expenses` (`registry.ts:634`) | `expenses` (`schema.ts:736`) | `collections.test.ts` | PARTIAL | List/read only. |
| Employees master (salary field-redacted) | YES | `/staff-directory` | generic `employees` (`registry.ts:858`) | `employees` (`schema.ts:915`) | `server/tests/hr.test.ts`, `rbac-matrix.test.ts` | VERIFIED | Salary redaction rule at `registry.ts:1455`. |
| Payroll run post (freeze totals once) | YES | `/payroll-management`, `/hrpayroll` | `POST /payroll/runs/:id/post` (`routes/payroll.ts:40`) | `payroll_runs`, `payroll_lines` (`schema.ts:939,962`) | `hr.test.ts` | VERIFIED | Totals summed in SQL, integer halalas, single-post invariant. |
| GOSI / WPS / end-of-service | DEFERRED | — | — | — | — | ABSENT | No hit for `gosi|wps|end-of-service` anywhere under `server/src` or `app/src`. |
| Leave requests approve/reject | YES | `/leave-requests` | `routes/leave.ts:36,75` | `leave_requests` (`schema.ts:1002`) | `hr.test.ts`, `app/tests/hr-api.test.ts` | VERIFIED | Needed because leave blocks technician scheduling. |
| Timesheets | YES | `/timesheet-management` | generic `timesheets` (`registry.ts:955`) | `timesheets` (`schema.ts:982`) | `hr.test.ts` | PARTIAL | List/read; no clock-in/out write endpoint. |
| Training / LMS | DEFERRED | `/training-lms` | none | none | — | ABSENT | Screen `hr/TrainingLMS.tsx` only. |
| Technician performance / leaderboards | DEFERRED | `/technician-leaderboards`, `/technician-performance` | none | — | — | SCAFFOLDED | UI only. |
| Fleet master + contract renew | YES | `/fleet-management`, `/fleet-contract` | `POST /fleets/:id/renew` (`routes/fleets.ts:27`), generic `fleets` (`registry.ts:151`) | `fleets` (`schema.ts:130`) | `server/tests/crm-fleet.test.ts` | VERIFIED | Needed: fleet customers drive job cards + invoices. |
| Loaner vehicles / towing | DEFERRED | `/loaner-vehicles`, `/towing-services` | none | — | — | SCAFFOLDED | `app/src/screens/fleet/` UI only. |
| Insurance policies | YES | `/insurance-reports` | generic `insurance-policies` (`registry.ts:718`) | `insurance_policies` (`schema.ts:800`) | `server/tests/insurance-loans.test.ts` | VERIFIED | Needed: a policy backs a claim on a repair. |
| Insurance claims lifecycle (create/approve/reject/pay) | YES | `/insurance-claims` | `routes/insurance-claims.ts:49,106,165,200` | `insurance_claims` (`schema.ts:829`) | `insurance-loans.test.ts`, `app/tests/insurance-api.test.ts` | VERIFIED | Approval ceiling enforced on approve. |
| Loans / instalments | DEFERRED | — | generic `loanContracts`/`loanRepayments` (`registry.ts:788,819`) | `loan_contracts`, `loan_repayments` (`schema.ts:863,889`) | `insurance-loans.test.ts` | IMPLEMENTED_UNVERIFIED | Not on the garage/parts critical path. |
| ZATCA settings screen | YES | `/zatca-settings` | none | none | — | SCAFFOLDED | `app/src/screens/compliance/ZATCASettings.tsx:9-15` is a hardcoded `SETTINGS` object (TIN, VAT no., "Connected", "Last Sync"). It displays compliance that does not exist. |
| Zakat settings | DEFERRED | `/zakat-settings` | none | none | — | SCAFFOLDED | UI only. |
| Money helper duplication | YES | — | — | — | `app/tests/finance-money.test.ts` (parity) | DUPLICATE (managed) | `app/src/screens/finance/money.ts` deliberately transcribes `packages/contract/src/rules/money.ts`; its header (lines 3-23) documents the parity test as the guard. Acceptable, but a live drift risk if that test is deleted. |

---

## 2. ZATCA Phase 2 deep dive

**Bottom line: the root product does not implement ZATCA Phase 2. It implements a placeholder shaped like it.**
The only substantive Phase 2 code in this repo lives in `legacy/salis-gms/`, and even that is incomplete.

### Root product (`server/`, `app/`) — the launch line

| Requirement | Status | File:line | Detail |
|---|---|---|---|
| Invoice UUID (`cbc:UUID`, RFC 4122) | **ABSENT** | `server/src/db/schema.ts:303-334` | No UUID column. The PK is a ULID (`varchar(ULID_LENGTH)`). ZATCA requires a separate document UUID. |
| Invoice Counter Value (ICV) | **ABSENT** | `schema.ts:321-328` | No counter column. Gapless per-taxpayer sequence not modelled. |
| Previous-invoice-hash chain (PIH) | **PARTIAL** | `server/src/routes/invoices.ts:488-511`, `243-252` | `hash_prev`/`hash_self` are written. But (a) the hash is a bespoke SHA-256 over `previous\|id\|code\|customerName\|total\|tax` (`invoices.ts:499-511`), **not** the base64 SHA-256 of the canonicalized UBL XML ZATCA defines; (b) it is hex, ZATCA wants base64; (c) no genesis PIH — the first invoice gets `null` rather than base64 of sha256("0"); (d) `previousHash` does `order by issued_at desc limit 1` with no lock and ignores its `_orgId` argument (`invoices.ts:489`) — isolation relies solely on RLS, and two concurrent issues in one org can read the same predecessor and fork the chain. |
| QR TLV encoding | **PARTIAL / INCORRECT** | `server/src/routes/invoices.ts:514-527` | Only tags 1-5 emitted. Phase 2 requires tag 6 (invoice XML hash), 7 (ECDSA signature), 8 (public key) and, for simplified invoices, 9 (certificate signature) — all absent. **Tag 1 must be the seller name; the code writes `invoice.customerName`** (`invoices.ts:518`). Tag 3 is `new Date().toISOString()` — the moment of encoding, not the issue timestamp (`invoices.ts:520`). Tag 2 emits `''` when `seller_vat_number` is null. |
| UBL 2.1 XML generation | **ABSENT** | — | No XML anywhere under `server/src`. |
| Cryptographic stamp / ECDSA signing | **ABSENT** | — | No signing code, no key handling in `server/src`. |
| CSID / onboarding (CSR → compliance CSID → production CSID) | **ABSENT** | — | No onboarding path; `server/src/env.ts` carries only `VAT_RATE_BPS`, no ZATCA credentials. |
| Clearance (standard) / Reporting (simplified) API | **ABSENT** | — | No FATOORA client. `POST /invoices/:id/issue` writes locally and returns. |
| Simplified (B2C) vs standard (B2B) split | **ABSENT** | `schema.ts:303-334` | No `invoice_type` / `InvoiceTypeCode` column, so neither clearance-vs-reporting routing nor the tag-9 rule can be applied. |
| Seller VAT field | **PARTIAL** | `schema.ts:322` | `seller_vat_number varchar(20)` exists but is nullable and unvalidated (ZATCA: 15 digits, leading 3). |
| Buyer VAT field | **PARTIAL** | `schema.ts:323` | Exists, nullable, unvalidated; surfaced at `app/src/screens/finance/InvoicePreview.tsx:158-166` with a "No buyer VAT number on file" state. Mandatory for standard invoices — not enforced. |
| Bilingual (Arabic mandatory) layout | **PARTIAL** | `app/src/screens/finance/InvoicePreview.tsx:222`, `app/src/components/ui/PrintLayout.tsx:11,51` | Layout is RTL-aware and `invoice_lines.description_ar` exists (`schema.ts:340`), but the preview renders `rtl && line.ar ? line.ar : line.desc` — Arabic only when the *viewer's* locale is Arabic. ZATCA requires Arabic present regardless of viewer. |
| QR rendered as a scannable code | **ABSENT** | `app/src/screens/finance/InvoicePreview.tsx:185-191` | The base64 payload is printed as truncated monospace text beside a `QrCode` icon. Nothing renders an actual QR bitmap, so a printed invoice cannot be scanned. |
| ZATCA status UI | **SCAFFOLDED (misleading)** | `app/src/screens/compliance/ZATCASettings.tsx:9-15` | Hardcoded TIN, VAT number, `integrationStatus: 'Connected'`, `phase: 'Phase 2'`, `lastSync: '2026-08-17 14:32'`. Displays compliance that is not implemented. |
| Test coverage of any of the above | **ABSENT** | `server/tests/api.test.ts:410` | Only assertion is `expect(typeof issued.json().qrCode).toBe('string')`. No test decodes the TLV, checks tag order, or verifies the hash chain. |

### `legacy/salis-gms/` — the only substantive implementation

| Requirement | Status | File:line |
|---|---|---|
| UUID (`cbc:UUID`) | implemented | `server/services/zatca-phase2.ts:149,168,520` (`crypto.randomUUID()`) |
| ICV | implemented (caller-supplied) | `zatca-phase2.ts:146,171-174` |
| PIH chain + genesis PIH | implemented | `zatca-phase2.ts:108-112` (`ZATCA_INITIAL_PIH` = base64 of sha256 hex of `"0"`), `176-183` |
| UBL 2.1 XML | implemented | `zatca-phase2.ts:144-249` (ProfileID, InvoiceTypeCode 388/381, supplier/customer party, tax subtotals; `buildLineItemXml:460`, `buildBuyerXml:492`) |
| Invoice hash | **PARTIAL** | `zatca-phase2.ts:524-526` — `sha256(xml)` base64 over the **raw** string; no XML C14N and none of the ZATCA-prescribed element removals, so the hash will not match ZATCA's. |
| Enveloped XAdES signature inside the XML | **ABSENT** | No `ext:UBLExtensions` / `ds:Signature` block anywhere in `zatca-phase2.ts`; `getCertificateSignature` is imported (`:15`) only for QR tag 9. The XML as generated will be rejected on submission. |
| ECDSA signing / public key / cert signature | implemented | `server/services/zatca-signing.ts:51` (`signInvoiceHash`), `:74` (`getPublicKeyDer`), `:86` (`getCertificateSignature`), `:124` (ephemeral keypair) |
| Full 9-tag Phase 2 QR | implemented | `zatca-phase2.ts:428-457` (`generatePhase2QR`); 5-tag compliance QR at `:369`; TLV helpers `tlvEntry:407` / `decodeTlv:414`; shared 5-tag encoder `shared/zatcaUtils.ts:27`, decoder `:125`, validator `:167` |
| CSID / onboarding | implemented (script) | `server/scripts/zatca-onboard.ts:58-101` (openssl CSR, env-specific `TSTZATCA`/`PREZATCA`/`ZATCA-Code-Signing` template), `:111-133` (POST `/compliance`, then production-CSID guidance) |
| Clearance vs reporting split | implemented | `zatca-phase2.ts:119-129` (`zatcaEndpointFor`), `:262-300` (`submitToClearance`; `Clearance-Status: 1` only for non-simplified; Basic auth with CSID). **Falls back to a stub response when no CSID is configured** (`:283-286`). |
| Simplified vs standard invoice split | implemented | `zatca-phase2.ts:31-81` (`invoiceType`), `:167` (388 vs 381) |
| Seller/buyer VAT fields | implemented | `zatca-phase2.ts:197-201` (seller `CompanyID`), `buildBuyerXml:492` |
| Clearance-state persistence | implemented | `legacy/salis-gms/shared/schema.ts:1272-1278` (`zatca_clearance_status`, `zatca_clearance_id`, `zatca_invoice_hash`, `zatca_qr_code`, `zatca_cleared_at`) |
| API surface | implemented | `server/routes/saudi.ts:176` (validate), `:237` (QR), `:296` (submit), `:451` (VAT summary) |
| Tests | present | `shared/zatcaUtils.test.ts`, `server/__tests__/zatca-phase2-signing.test.ts`, `server/routes/__tests__/zatca-validators.test.ts`, `server/__tests__/invoice-number-per-garage.test.ts` |

**Net:** legacy covers roughly 70% of Phase 2 and is missing the two hardest correctness items (canonicalized hash, enveloped XAdES signature). Root covers roughly 10% and has an outright bug in QR tag 1.

---

## 3. Money representation

**Root product — sound.** The rule is stated at `server/src/db/schema.ts:9-10`: *"Money is an integer count of halalas. Any column holding money is `bigint` and named `*_halalas`."*

- Helper: `const money = (name: string) => bigint(name, { mode: 'number' })` — `server/src/db/schema.ts:76`. Postgres type `bigint`, JS type `number`.
- Every money column uses it. Non-exhaustive: `invoices.subtotal/tax/discount/total/paid_halalas` (`schema.ts:314-320`), `invoice_lines.unit_price_halalas` (`:346`), `payments.amount_halalas` (`:365`), `receipts.amount_halalas` (`:382`), `parts.price/cost_halalas` (`:398,418`), `purchase_orders` totals (`:532-534`), `purchase_order_lines.unit_price_halalas` (`:569`), `chart_of_accounts.balance_halalas` (`:714`), `journal_entries.debit/credit_halalas` (`:729-730`), `expenses.amount_halalas` (`:744`), `bank_statements.amount_halalas` (`:765`), `insurance_policies.premium/coverage_halalas` (`:813-814`), `insurance_claims.amount_claimed/approved_halalas` (`:840-842`), `loan_contracts.principal/monthly_instalment_halalas` (`:871,878`), `loan_repayments.amount_due/paid_halalas` (`:898-899`), `employees.salary_halalas` (`:926`), `payroll_runs` and `payroll_lines` gross/allowances/deductions/net (`:946-949`, `:969-972`), `fleets.contract_value_halalas` (`:140`), `customers.total_spent_halalas` (`:163`).
- No `numeric`, `decimal`, `real` or `float` column holds money in `server/src/db/schema.ts`.
- Computation: `packages/contract/src/rules/money.ts:31-48`. Subtotal rounded once, discount clamped to `[0, subtotal]`, tax on the discounted net, `roundHalfUp` (`:12-14`). VAT rate in basis points with a `10_000` divisor (`:8-9`), so the rate itself is exact.
- Aggregation: SQL `sum(...)::bigint` then `Number(...)` — `server/src/routes/payroll.ts:59-71`, `routes/finance-reports.ts:191-197`. Exact to 2^53 halalas (≈ SAR 90 trillion).
- DB guards: `server/drizzle/0013_money_and_quantity_invariants.sql` — `payments_amount_positive`, `receipts_amount_non_negative`, `invoice_lines_unit_price_non_negative`, `estimate_lines_unit_price_non_negative`, `po_lines_*`, `parts_price/cost_non_negative`.

**Float usage — three flags, one real:**

1. **`qty` is `doublePrecision`** — `schema.ts:292` (estimate_lines), `:344` (invoice_lines), and the equivalents on PO/requisition lines. Money is then computed as `line.qty * line.unitPriceHalalas` in JS float64 (`packages/contract/src/rules/money.ts:37`) before a single `roundHalfUp`. For fractional labour hours this can land on a `.5` boundary and round opposite to a decimal calculation. Blast radius is one halala, but it is the only float on the money path. `numeric(12,3)` for `qty` removes it.
2. `roundHalfUp` uses `Math.sign(v) * Math.round(Math.abs(v))` (`money.ts:12-14`) — deliberate half-away-from-zero rather than JS's half-toward-+∞. Tested at `app/tests/finance-integrity.test.ts:137`.
3. `(invoice.totalHalalas / 100).toFixed(2)` in the QR encoder (`server/src/routes/invoices.ts:521-522`) — float division for display only, exact below 2^53. Not a defect.

**Legacy — different and worse.** `legacy/salis-gms/shared/schema.ts:1247-1264` stores invoice money as `decimal(10,2)`; Drizzle returns these as **strings**, so arithmetic requires parsing, and `precision 10` caps a single figure at SAR 99,999,999.99. Two incompatible money representations exist across the two lines. The root's integer-halalas model is the one to keep, and **every legacy finance port must convert `decimal` → `*_halalas` bigint at the boundary.**

---

## 4. In `legacy/salis-gms` but not in the root product

| Legacy module | Verdict | Reason |
|---|---|---|
| `server/services/zatca-phase2.ts` + `zatca-signing.ts` + `scripts/zatca-onboard.ts` + `shared/zatcaUtils.ts` | **MIGRATE — highest priority** | It is the only real Phase 2 code in the repo; rebuilding UBL/XAdES/CSID from scratch is the single biggest launch risk. |
| `server/routes/saudi.ts` (validate / QR / submit) | **MIGRATE (ZATCA endpoints only)** | Gives the `submit` and `qr` endpoints the root has no equivalent of; leave the Hijri and labour-dashboard parts behind. |
| `server/services/tax-config.ts` + `routes/tax-config.routes.ts` (`vat_config`, `il_config`) | **MIGRATE (VAT half only)** | Gives VAT one configurable source and fixes the rate conflict in §1; leave GOSI. |
| `server/routes/supplier-payments.ts` + `supplier-portal.ts` | **MIGRATE (payments half)** | The root has no supplier balance at all; this is the nearest existing model to copy. |
| `server/routes/financial.ts` (GL, balance sheet, P&L, trial balance, cash flow, AR, AP) | **DEFER** | Root already has trial balance; the rest is month-end reporting no launch loop blocks on, and it reads legacy `decimal` money. |
| `server/routes/payments-gateway.routes.ts` (initiate / webhook / status) | **DEFER (revisit month 4)** | Online collection is a revenue feature; recording cash/transfer already works. |
| `server/routes/quotations.ts` (quotation-requests, supplier-quotations) | **DEFER** | Root `estimates` covers the customer quotation; supplier RFQ is a procurement optimisation. |
| `server/routes/warranty.ts` (contracts, claims, stats) | **DEFER** | No garage or spare-parts loop blocks on warranty tracking in six months. |
| `server/routes/currency.ts` (rates, convert, transactions) | **DEFER** | Single-currency launch; multi-currency would contaminate the halala invariant. |
| `server/routes/training-lms.routes.ts` (modules, certifications, attempts) | **DEFER** | Root has the `/training-lms` screen only; certification does not gate a job card. |
| `server/modules/hr` (+ `il_config` GOSI rates) | **DEFER, except leave** | Root already has employees/payroll/leave/timesheets with tests; GOSI/WPS filing is a month-6+ obligation. |
| `server/modules/fleet-management`, `fleet-tracking`, `telematics` | **DEFER** | Root `fleets` + renew covers the fleet-customer billing relationship; GPS tracking is a separate product. |
| `server/modules/insurance` (broader than root's claims) | **DEFER** | Root's policy + claim lifecycle is tested and covers repair-against-a-policy. |
| `server/routes/gate-pass.routes.ts`, `licensing`, `subscriptions`, `franchise` | **DEFER** | Platform/monetisation concerns, not garage finance. |
| `client/src/lib/pdfExport.ts` (ZATCA-aware invoice PDF) | **MIGRATE (assess)** | Root prints via `PrintLayout` and cannot render a scannable QR; this is the nearest existing solution. |

---

## 5. DEFERRED — must not block the launch loops

| Deferred | Why it must stay off the critical path |
|---|---|
| Full double-entry GL posting engine | Nothing in the invoice → payment → tax-return path reads `journal_entries`; the VAT return is computed from `invoices` directly (`routes/finance-reports.ts:171-200`). A posting engine buys accounting elegance, not a correct invoice. |
| Balance sheet, income statement, cash flow, retained earnings, equity, capital, partners' current account, cost centres, budgets, assets, liabilities | ~30 screens under `app/src/screens/accounting/` with no server route. Month-end reporting; a garage can operate and file VAT without them. |
| AR / AP ageing screens | `GET /invoices/summary` plus the invoice list already tells an operator who owes what. Ageing buckets are presentation. |
| Zakat settings and Zakat filing | Annual obligation; no launch loop touches it. |
| Multi-currency | Every column is halalas of SAR. Introducing FX pre-launch breaks the strongest invariant in the schema. |
| Online payment gateways (Mada / Apple Pay / webhooks) | Recording a payment is implemented and tested; collecting it online is growth. |
| GOSI, WPS/Mudad file generation, end-of-service | Real obligations, but they follow the first payroll cycle, not launch day. Payroll posting already freezes correct integer totals. |
| Training / LMS, technician leaderboards, productivity trackers, performance reviews | HR-development surfaces; a job card does not check a certification today. |
| Loaner vehicles, towing dispatch, fleet GPS/telematics | UI-only in root. A fleet customer can be invoiced without them. |
| Loans / instalment contracts | Implemented and tested, but no garage or spare-parts flow reaches them. Leave as-is; do not extend. |
| Warranty contracts and claims | Deferred module in legacy; no root equivalent; nothing blocks on it. |
| Supplier RFQ / quotation comparison | Requisition → PO already works. |
| Bank statement *import* (CSV/MT940) | Matching exists (`routes/bank.ts:29`); reconciliation can start from manual entry. |
| `apps-v2/` Prisma finance code | Parallel line per root `README.md`. Finance work landing there before parity is work done twice. |
| De-duplicating `app/src/screens/finance/money.ts` | The parity test (`app/tests/finance-money.test.ts`) already prevents drift; removing the copy means editing `app/package.json`, which that file's header (lines 14-18) says is serialised through the orchestrator. Cost > benefit now. |

---

## 6. Top 8 in-scope gaps, ranked

**1. ZATCA Phase 2 is absent from the launch line — invoicing is not legal without it.**
Smallest change: port `legacy/salis-gms/server/services/zatca-phase2.ts`, `zatca-signing.ts`, `shared/zatcaUtils.ts` and `scripts/zatca-onboard.ts` into a new `packages/zatca`; add `invoice_uuid`, `icv`, `invoice_type`, `xml`, `clearance_status`, `clearance_id`, `cleared_at` to `invoices` in one migration (mirroring `legacy/.../shared/schema.ts:1272-1278`); call it from `POST /invoices/:id/issue` (`server/src/routes/invoices.ts:228`) behind a `ZATCA_ENABLED` env flag. Port, do not rewrite.

**2. QR tag 1 carries the buyer's name instead of the seller's — every QR produced so far is wrong.**
Smallest change: one line. `server/src/routes/invoices.ts:518` → seller name from the `organizations` row (`schema.ts:45`), not `invoice.customerName`. Add a TLV-decoding test asserting tag 1 = seller and tag 3 = `issued_at`.

**3. The invoice hash is a field concatenation, not the ZATCA XML hash — the chain is non-submittable and append-only, so it cannot be fixed after go-live.**
Smallest change: replace `invoiceHash` (`server/src/routes/invoices.ts:499-511`) with base64 SHA-256 of the canonicalized UBL XML from gap 1, and seed the genesis PIH from `ZATCA_INITIAL_PIH` (`legacy/.../zatca-phase2.ts:108`) instead of `null`. Must land before the first production invoice.

**4. Supplier balances do not exist — the spare-parts loop cannot answer "what do we owe this supplier?".**
Smallest change: add a `supplier_payments` table (`supplier_id`, `purchase_order_id`, `amount_halalas`, `paid_on`, `method`) and a `POST /procurement/suppliers/:id/payments` handler modelled on the invoice-payment handler (`server/src/routes/invoices.ts:290-390` — keep the row lock and `Idempotency-Key`); expose `balance = sum(received PO totals) − sum(payments)` in the suppliers presenter (`server/src/registry.ts:1353`). No posting engine needed.

**5. The hash-chain read races: `previousHash` selects without a lock and ignores its `orgId` argument.**
Smallest change: `server/src/routes/invoices.ts:488-497` — stop shadowing the argument as `_orgId`, add an explicit `eq(invoices.orgId, orgId)`, and either take a per-org advisory lock or select a monotonic ICV column `FOR UPDATE`. Two concurrent issues in one org currently fork the chain silently.

**6. Two sources of truth for the VAT rate — invoices charge a constant, the tax return reports an env var.**
Smallest change: pass `env().VAT_RATE_BPS` into `computeInvoiceTotals` at all four call sites (`server/src/routes/invoices.ts:93,182`; `routes/estimates.ts:44,130` — the parameter already exists at `packages/contract/src/rules/money.ts:34`), plus a startup assertion that `env.VAT_RATE_BPS === VAT_RATE_BPS` until config-driven rates land.

**7. No credit note, while the API tells the user to raise one.**
Smallest change: `POST /invoices/:id/credit-notes` creating a negative-signed invoice row with `invoice_type = 381` and a `billing_reference` to the original, reusing `computeInvoiceTotals` and the same issue path. Closes the loop `server/src/routes/invoices.ts:172` already promises, and is a ZATCA document type you need regardless.

**8. The printed invoice cannot be scanned and is not reliably bilingual.**
Smallest change: render the `qrCode` payload as an actual QR bitmap in `app/src/screens/finance/InvoicePreview.tsx:185-191` (local encoder, not a CDN image); change line 222 from `rtl && line.ar ? line.ar : line.desc` to always show `line.desc` with `line.ar` beneath; and flip `app/src/screens/compliance/ZATCASettings.tsx:9-15` from a hardcoded "Connected" to the real integration state — a screen claiming compliance the system lacks is worse than no screen.

---

### Cross-agent notes

- `app/src/screens/finance/money.ts` duplicates `packages/contract/src/rules/money.ts` **by design**, guarded by `app/tests/finance-money.test.ts`. Do not "fix" it without reading that file's header (lines 1-19).
- Root and `legacy/salis-gms` use incompatible money types (bigint halalas vs `decimal(10,2)` strings). Every legacy port must convert at the boundary.
- `platform/super-app` contributes ZATCA only as planning prose (`platform/docs/program-plan.md`, 17 mentions). No code.
