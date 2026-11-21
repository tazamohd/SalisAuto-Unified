# 10 — Finance, dashboards & reporting

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Invoices/payments, claims, bank matching, accounting, dashboard reconciliation and report/export correctness.

**41 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [BOARD-040](10-finance-dashboards-and-reporting.md#board-040) | P1 | Port and verify Main |
| [BOARD-041](10-finance-dashboards-and-reporting.md#board-041) | P1 | Port and verify Dashboard |
| [BOARD-021](10-finance-dashboards-and-reporting.md#board-021) | P2 | Port and verify Invoices |
| [BOARD-022](10-finance-dashboards-and-reporting.md#board-022) | P2 | Port and verify InvoiceDetail |
| [BOARD-023](10-finance-dashboards-and-reporting.md#board-023) | P2 | Port and verify Receivables |
| [BOARD-024](10-finance-dashboards-and-reporting.md#board-024) | P2 | Port and verify Expenses |
| [BOARD-025](10-finance-dashboards-and-reporting.md#board-025) | P2 | Port and verify BankRecon |
| [BOARD-046](10-finance-dashboards-and-reporting.md#board-046) | P2 | Port and verify Quotes |
| [BOARD-047](10-finance-dashboards-and-reporting.md#board-047) | P2 | Port and verify QuoteNew |
| [BOARD-052](10-finance-dashboards-and-reporting.md#board-052) | P2 | Port and verify RecordPayment |
| [BOARD-053](10-finance-dashboards-and-reporting.md#board-053) | P2 | Port and verify ProfitLoss |
| [BOARD-071](10-finance-dashboards-and-reporting.md#board-071) | P2 | Port and verify DailyClose |
| [BOARD-026](10-finance-dashboards-and-reporting.md#board-026) | P2 | Port and verify ReportsHome |
| [BOARD-027](10-finance-dashboards-and-reporting.md#board-027) | P2 | Port and verify Claims |
| [BOARD-054](10-finance-dashboards-and-reporting.md#board-054) | P2 | Port and verify ReportExport |
| [BOARD-055](10-finance-dashboards-and-reporting.md#board-055) | P2 | Port and verify ClaimDetail |
| [BOARD-064](10-finance-dashboards-and-reporting.md#board-064) | P2 | Port and verify CustomerPay |
| [BOARD-068](10-finance-dashboards-and-reporting.md#board-068) | P2 | Port and verify RevenueReport |
| [BOARD-072](10-finance-dashboards-and-reporting.md#board-072) | P2 | Port and verify ClaimSubmit |
| [BOARD-073](10-finance-dashboards-and-reporting.md#board-073) | P2 | Port and verify ClaimSettlement |
| [BOARD-075](10-finance-dashboards-and-reporting.md#board-075) | P2 | Port and verify FleetInvoice |
| [LIVE-D01](10-finance-dashboards-and-reporting.md#live-d01) | P2 | Job counts formatted as currency |
| [LIVE-D02](10-finance-dashboards-and-reporting.md#live-d02) | P2 | Active-job totals disagree |
| [LIVE-D03](10-finance-dashboards-and-reporting.md#live-d03) | P2 | Rejected expense included in approved/pending breakdown |
| [LIVE-D11](10-finance-dashboards-and-reporting.md#live-d11) | P2 | Receipt and invoice demonstration records disagree |
| [API-001](10-finance-dashboards-and-reporting.md#api-001) | P1 | Dashboard live KPIs |
| [API-008](10-finance-dashboards-and-reporting.md#api-008) | P1 | Bank import and matching |
| [API-022](10-finance-dashboards-and-reporting.md#api-022) | P2 | Vehicle cost aggregation |
| [API-023](10-finance-dashboards-and-reporting.md#api-023) | P2 | Insurance reporting |
| [API-024](10-finance-dashboards-and-reporting.md#api-024) | P2 | Loan reporting |
| [API-032](10-finance-dashboards-and-reporting.md#api-032) | P2 | Financial statement export |
| [API-033](10-finance-dashboards-and-reporting.md#api-033) | P2 | Financial report export |
| [API-034](10-finance-dashboards-and-reporting.md#api-034) | P2 | Executive report export |
| [API-035](10-finance-dashboards-and-reporting.md#api-035) | P2 | Operational report export |
| [API-036](10-finance-dashboards-and-reporting.md#api-036) | P2 | BI export |
| [API-037](10-finance-dashboards-and-reporting.md#api-037) | P2 | Saved custom report definitions |
| [API-038](10-finance-dashboards-and-reporting.md#api-038) | P2 | Sales period/paid/balance aggregation |
| [API-039](10-finance-dashboards-and-reporting.md#api-039) | P2 | Tax return aggregation and net/VAT values |
| [API-040](10-finance-dashboards-and-reporting.md#api-040) | P2 | Workshop trend/QC/bay aggregation |
| [API-045](10-finance-dashboards-and-reporting.md#api-045) | P2 | Report analytics period aggregation |
| [SAL-07](10-finance-dashboards-and-reporting.md#sal-07) | P1 | Paid invoices expose payment and cancellation (Medium) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T04](02-engineering-ci-and-test-foundations.md#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T13](05-design-system-navigation-and-localization.md#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](05-design-system-navigation-and-localization.md#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T18](06-data-provenance-and-demo-policy.md#rem-t18) | 06 — Data provenance & demo-write policy |
| [SET-001](05-design-system-navigation-and-localization.md#set-001) | 05 — Design system, navigation & localization |
| [SET-002](05-design-system-navigation-and-localization.md#set-002) | 05 — Design system, navigation & localization |
| [SET-003](05-design-system-navigation-and-localization.md#set-003) | 05 — Design system, navigation & localization |
| [SET-004](05-design-system-navigation-and-localization.md#set-004) | 05 — Design system, navigation & localization |
| [SET-006](05-design-system-navigation-and-localization.md#set-006) | 05 — Design system, navigation & localization |
| [SET-007](05-design-system-navigation-and-localization.md#set-007) | 05 — Design system, navigation & localization |
| [SET-010](05-design-system-navigation-and-localization.md#set-010) | 05 — Design system, navigation & localization |
| [FIX-005](05-design-system-navigation-and-localization.md#fix-005) | 05 — Design system, navigation & localization |
| [FIX-014](05-design-system-navigation-and-localization.md#fix-014) | 05 — Design system, navigation & localization |
| [BOARD-076](05-design-system-navigation-and-localization.md#board-076) | 05 — Design system, navigation & localization |
| [BOARD-077](05-design-system-navigation-and-localization.md#board-077) | 05 — Design system, navigation & localization |
| [SAL-PARITY](14-qa-operations-documentation-and-release.md#sal-parity) | 14 — QA, operations, documentation & release |

## Full original task cards

### BOARD-040

**Port and verify Main**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; SET-003; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-040

Candidate: `Dashboard-Main` / `Dashboard-Home` / `Dashboard`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-041

**Port and verify Dashboard**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; SET-003; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-041

Candidate: `Dashboard-Main` / `Dashboard-Home` / `Dashboard`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-021

**Port and verify Invoices**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-021

Candidate: `Invoices` `/invoices`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations. Verify applicable ZATCA constraints on the affected invoice surface.

- [ ] Evidence and closure disposition recorded.

### BOARD-022

**Port and verify InvoiceDetail**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-022

Candidate: `InvoiceDetail` `/invoice-detail`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations. Verify applicable ZATCA constraints on the affected invoice surface.

- [ ] Evidence and closure disposition recorded.

### BOARD-023

**Port and verify Receivables**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-023

Candidate: `Accounts-Receivable`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-024

**Port and verify Expenses**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-024

Candidate: `Expenses` `/expenses`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-025

**Port and verify BankRecon**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-025

Candidate: `BankReconciliation`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-046

**Port and verify Quotes**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-046

Candidate: `Estimates` `/estimates`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-047

**Port and verify QuoteNew**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-047

Candidate: `Estimates` `/estimates`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-052

**Port and verify RecordPayment**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-052

Candidate: `Payments` `/payments`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-053

**Port and verify ProfitLoss**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-053

Candidate: `FinancialStatements`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-071

**Port and verify DailyClose**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-071

Candidate: finance. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-026

**Port and verify ReportsHome**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-026

Candidate: `Reports` `/reports`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-027

**Port and verify Claims**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-027

Candidate: `Insurance-Claims` `/insurance-claims`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-054

**Port and verify ReportExport**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-054

Candidate: `UI.ExportCenter`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-055

**Port and verify ClaimDetail**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-055

Candidate: `Insurance-Claims` detail. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-064

**Port and verify CustomerPay**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-064

Candidate: `CustomerApp.Wallet`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-068

**Port and verify RevenueReport**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-068

Candidate: reports. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-072

**Port and verify ClaimSubmit**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-072

Candidate: insurance. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-073

**Port and verify ClaimSettlement**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-073

Candidate: insurance. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-075

**Port and verify FleetInvoice**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-075

Candidate: fleet. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations. Verify applicable ZATCA constraints on the affected invoice surface.

- [ ] Evidence and closure disposition recorded.

### LIVE-D01

**Job counts formatted as currency**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18; SAL-PARITY; REM-T05
- Source: LIVE §D01; FOCUSED SAL-09

- Page: https://www.salisauto.app/bidashboard
- Under jobs by service, each category has one job but is labeled **SAR 1.00**.
- Expected: a job count, without a currency prefix or monetary formatting.
- Priority: P2. Confirmed display defect.

Acceptance: Render job counts as integers without SAR/currency; verify monetary series still use currency formatting. Focused SAL-09: A service with multiple jobs displays its integer count with no SAR/decimals; financial charts retain currency; Arabic formatting remains coherent.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>



### Source finding SAL-09 — Jobs by Service counts render as currency (Medium)

- **Evidence/source:** Every value is SAR 1.00. `app/src/screens/accounting/Reports.tsx` constructs integer counts and `app/src/components/ui/Charts.tsx` renders every Donut segment through `Money`. This root cause is confirmed by inspection.
- **Fix:** Add an explicit count formatter/value-kind API to Donut, or use a count-specific chart component. Preserve currency formatting for financial Donuts; do not strip SAR globally.
- **Files:** Both files above and `app/e2e/dashboard.spec.ts` or the proposed Batch 2 spec.
- **Owner/dependencies:** Frontend reporting engineer; QA.
- **Acceptance:** A service with multiple jobs displays its integer count with no SAR/decimals; financial charts retain currency; Arabic formatting remains coherent.
- **Regression:** `SAL-09-service-donut-formats-counts-not-money` with one multi-job fixture and one currency-Donut control case.

Regression lane mapping from source §9:

| SAL-09 | `SAL-09-service-donut-formats-counts-not-money` | Yes | Not required | Donut count and currency unit cases |

</details>

### LIVE-D02

**Active-job totals disagree**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D02

- Executive Reports and BI Dashboard label **5** jobs active/in the workshop.
- Workshop Reports says **3** active.
- Job Cards contains 2 in progress, 1 pending, 1 completed, and 1 delivered.
- URLs: /executive-reports, /bidashboard, /workshop-reports, /job-cards.
- Expected: a consistent definition of active jobs, with completed/delivered treatment explicit.
- Priority: P2. Confirmed inconsistency; business definition needs agreement.

Acceptance: Agree active-job lifecycle/status definition and reuse it across executive, BI, workshop reports and job list; totals reconcile under identical filters, with completed/delivered treatment tested.

- [ ] Evidence and closure disposition recorded.

### LIVE-D03

**Rejected expense included in approved/pending breakdown**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D03

- /expenses lists marketing expense EXP-0041 for **SAR 6,500** as rejected.
- /financial-reports includes Marketing **SAR 6,500** in a breakdown described as approved and pending claims.
- Expected: exclude rejected claims or correct the scope label.
- Priority: P2. Confirmed display/data-scope inconsistency.

Acceptance: Exclude rejected claims from approved/pending breakdown or correct the stated scope; test status changes and category totals.

- [ ] Evidence and closure disposition recorded.

### LIVE-D11

**Receipt and invoice demonstration records disagree**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D11

- /receipts has RCP-2026-0311 for the full SAR 1,840 against INV-2026-0142, marked reconciled.
- /invoices still shows INV-2026-0142 unpaid, with no balance value.
- /receipts associates INV-2026-0139 with Layla, while /invoices associates that invoice with Mohammed Hassan.
- Expected: consistent invoice/customer/payment linkage in sample records.
- Priority: P2. Persistence/payment reconciliation was not exercised.

Acceptance: Reconcile receipt/invoice/customer IDs and settlement balances across sample records; test real API payment linkage separately and preserve transactional financial invariants.

- [ ] Evidence and closure disposition recorded.

### API-001

**Dashboard live KPIs**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /dashboard. Related board tasks (coordinate; identity must be confirmed): BOARD-040, BOARD-041.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-008

**Bank import and matching**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /bank-reconciliation. Related board tasks (coordinate; identity must be confirmed): BOARD-025.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-022

**Vehicle cost aggregation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /vehicle-cost-report. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-023

**Insurance reporting**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /insurance-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-024

**Loan reporting**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /loan-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-032

**Financial statement export**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /financial-statements. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Download and inspect contents, filtering, localization and access scope; verify the print control separately.

- [ ] Evidence and closure disposition recorded.

### API-033

**Financial report export**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /financial-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Download and inspect contents, filtering, localization and access scope; verify the print control separately.

- [ ] Evidence and closure disposition recorded.

### API-034

**Executive report export**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /executive-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Download and inspect contents, filtering, localization and access scope; verify the print control separately.

- [ ] Evidence and closure disposition recorded.

### API-035

**Operational report export**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /operational-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Download and inspect contents, filtering, localization and access scope; verify the print control separately.

- [ ] Evidence and closure disposition recorded.

### API-036

**BI export**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /bidashboard. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Download and inspect contents, filtering, localization and access scope; verify the print control separately.

- [ ] Evidence and closure disposition recorded.

### API-037

**Saved custom report definitions**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /custom-reports. Related board tasks (coordinate; identity must be confirmed): BOARD-054.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-038

**Sales period/paid/balance aggregation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /sales-reports. Related board tasks (coordinate; identity must be confirmed): BOARD-068.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-039

**Tax return aggregation and net/VAT values**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /tax-management. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-040

**Workshop trend/QC/bay aggregation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /workshop-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-045

**Report analytics period aggregation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /reports-analytics. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### SAL-07

**Paid invoices expose payment and cancellation (Medium)**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; REM-T05
- Source: FOCUSED SAL-07

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 2. Source severity: Medium.

Acceptance: No forbidden actions in list/detail; direct API cancellation/payment of a paid invoice is refused and state remains paid with balance zero and unchanged payment count.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** Paid INV-2026-0140 and INV-2026-0138 expose both actions. `app/src/screens/finance/InvoiceActions.tsx` computes cancel as permission plus `!cancelled`, while pay uses `paymentBlockedReason`. The shared contract in `packages/contract/src/entities/invoice.ts` marks `paid` and `cancelled` final. `server/src/routes/invoices.ts` applies lifecycle/immutability checks, and `settleInvoice` checks payment eligibility, but direct paid-cancel/paid-payment attempts still need explicit regression evidence.
- **Fix:** Define one lifecycle eligibility function for pay/issue/cancel, driven by status and balance, and reuse it in list and detail. Paid, cancelled, and credited/final states expose neither payment nor cancellation. Preserve legal draft cancellation and valid unpaid/partial payment. Add direct API attempts against paid invoices and assert no ledger/payment/status change.
- **Files:** `app/src/screens/finance/InvoiceActions.tsx`, its payment helper/API module, `packages/contract/src/entities/invoice.ts` (reuse, not casually redefine), `server/src/routes/invoices.ts`, `server/tests/invoice-payment-flow.test.ts`, `app/e2e/invoices.spec.ts`, `app/e2e/live/invoice-paid.spec.ts`.
- **Owner/dependencies:** Full-stack finance engineer; Backend and QA; no payment gateway calls.
- **Acceptance:** No forbidden actions in list/detail; direct API cancellation/payment of a paid invoice is refused and state remains paid with balance zero and unchanged payment count.
- **Regression:** `SAL-07-paid-invoice-has-no-pay-or-cancel-action`, `SAL-07-paid-invoice-direct-cancel-and-payment-are-refused`, and extend the live paid-invoice scenario to assert Cancel is absent/refused.

Regression lane mapping from source §9:

| SAL-07 | `SAL-07-paid-invoice-has-no-pay-or-cancel-action`; `SAL-07-paid-invoice-direct-cancel-and-payment-are-refused` | Yes | Extend `invoice-paid` | Direct API state/payment-count assertions |

</details>

