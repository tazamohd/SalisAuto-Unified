# ZATCA Corporate Income Tax Audit Prep — SalisAuto / SLIS-GMS

## Executive Summary

The Saudi Zakat, Tax and Customs Authority (ZATCA) audit of corporate income tax requires comprehensive preparation across financial records, intercompany transactions, transfer pricing documentation, and related-party disclosures. SalisAuto/SLIS-GMS operates across multiple legal entities, has B2B and B2C revenue streams, and engages in cross-border services and intercompany cost allocations — all factors that increase audit complexity. This playbook covers pre-audit readiness, evidence preparation, transfer pricing documentation standards, common audit areas of focus, and the response workflow during an active audit. Maintaining audit-ready posture year-round (not just at notice) reduces business disruption, preserves defensible positions, and minimizes assessment risk.

## Table of Contents

1. ZATCA Audit Context
2. Pre-Audit Readiness
3. Transfer Pricing Documentation
4. Evidence Management
5. Common Areas of Audit Focus
6. Active Audit Response Workflow
7. Use Cases

## 1. ZATCA Audit Context

ZATCA audits corporate income tax (and zakat where applicable) on a risk-based selection model. Selection factors include: size of taxpayer, sector risk profile, prior audit outcomes, related-party transaction volumes, sudden shifts in margin or deduction profile, and industry-wide enforcement priorities. The standard audit window covers the most recent filed return year, with the right to extend to prior years where issues are identified.

SalisAuto/SLIS-GMS is a mid-to-large taxpayer with the following characteristics relevant to audit selection:

- Multi-entity structure within Saudi Arabia
- Material intercompany services (technology platform shared across operating entities)
- Foreign-related-party arrangements (OEM data licenses, software licenses, cloud services)
- Mixed revenue streams (services, marketplace commissions, parts margins)
- Capital allocation between operating and platform entities

These factors raise the probability of audit and the likely depth of related-party scrutiny.

## 2. Pre-Audit Readiness

Audit readiness is maintained year-round through a five-element discipline:

```
+------------------+------------------------+
| Element          | Cadence                |
+------------------+------------------------+
| Books closure    | Monthly, hard-closed   |
|                  | within 10 business days|
+------------------+------------------------+
| Reconciliations  | Monthly, signed-off    |
+------------------+------------------------+
| Documentation    | Continuous; quarterly  |
| review           | spot-check by Finance  |
+------------------+------------------------+
| TP files         | Annual refresh,        |
|                  | benchmarking refresh   |
|                  | every 2 years          |
+------------------+------------------------+
| Audit simulation | Annual internal mock   |
|                  | audit                  |
+------------------+------------------------+
```

**Books and records.** Saudi tax law requires retention of accounting records for at least 10 years from the end of the relevant fiscal year. Records must be available in Arabic on request. SalisAuto maintains bilingual general ledger structure with Arabic mappings for primary accounts.

**Reconciliations.** Bank, intercompany, payroll, VAT-vs-CIT, and revenue system reconciliations are signed monthly with evidence attached. Open reconciling items aged >30 days are escalated.

**Substance documentation.** For entities providing intercompany services, substance evidence is maintained: org chart with roles in each entity, FTE count, payroll evidence, decision rights matrix, contracts, board minutes.

**Annual internal mock audit.** Finance and Tax run an annual mock audit using ZATCA's typical questionnaire structure, identifying gaps before they become assessment risk.

## 3. Transfer Pricing Documentation

Saudi transfer pricing regulations require a three-tier documentation set for in-scope taxpayers: Master File, Local File, and Country-by-Country Report (where the global group meets the threshold). SalisAuto's group structure currently triggers Master File and Local File obligations; CbCR threshold is monitored.

**Master File.** Provides a high-level overview of the multinational group: organizational structure, business description, intangibles, financing, and consolidated financial position. Refreshed annually within 12 months of fiscal year end.

**Local File.** Detailed information on the Saudi taxpayer's controlled transactions: nature, amounts, parties, functions/assets/risks (FAR) analysis, transfer pricing methods applied, comparability analysis, and arm's length conclusions.

**Disclosure Form.** Filed with the annual return, summarizing controlled transactions.

**Method selection.** SalisAuto's controlled transactions and selected methods:

| Transaction Category | Method | Rationale |
|---|---|---|
| Intercompany platform services | TNMM (cost+) | Reliable cost base, internal benchmarks |
| OEM data licenses (in) | CUP where available, else TNMM | Some comparable third-party arrangements |
| Cloud cost re-allocation | Cost contribution arrangement | Pro-rata to user base |
| Shared services (corporate) | TNMM (cost+) | Routine services, modest markup |
| Brand/IP licensing | Royalty (CUP) | Comparable license data available |

**Benchmarking.** External benchmarking studies refreshed every 24 months minimum. Interim review annually to confirm continued reasonableness of comparable set.

**Year-end adjustments.** Where actual margins drift outside interquartile range, a year-end adjustment is booked with documented rationale.

## 4. Evidence Management

Evidence supporting tax positions is organized in an audit-ready file structure:

```
/tax-audit-ready/{fiscal-year}/
   /00-index/                  -- master index, contacts
   /01-financials/             -- trial balance, GL extracts
   /02-reconciliations/        -- signed monthly recs
   /03-revenue/                -- revenue recognition memos
   /04-deductions/             -- support for material deductions
   /05-intercompany/           -- contracts, invoices, allocations
   /06-transfer-pricing/       -- master file, local file, benchmarks
   /07-vat-cit-reconciliation/ -- bridge between VAT returns and CIT
   /08-payroll-related/        -- GOSI, end-of-service, payroll
   /09-related-party/          -- related party listings, agreements
   /10-prior-correspondence/   -- ZATCA correspondence archive
```

Each file is named with date, content descriptor, and version. Files older than 10 years are reviewed for retention.

The audit-ready file is updated at month-end close. The annual freeze (at fiscal year filing) creates an immutable snapshot used in any subsequent audit.

## 5. Common Areas of Audit Focus

Based on internal mock audits and industry experience, the following areas typically receive scrutiny:

**Revenue recognition timing.** Marketplace commissions, deferred revenue from prepaid services, multi-element arrangements. Documentation must clearly tie revenue to delivery events.

**Intercompany markup levels.** Whether the cost-plus markup applied to platform services is supportable. Requires benchmarking, FAR analysis, and demonstration of substance.

**Deductibility of management fees.** Whether intra-group management fees represent services actually rendered and at arm's length. Substance evidence is critical.

**Bad debt provisions.** Aging analysis, collection effort documentation, write-off authorization.

**Capitalization vs expense.** Treatment of software development costs, customizations, platform builds.

**Withholding tax.** Cross-border payments to non-residents; correct WHT rate application; double-tax-treaty access; certificates of residence on file.

**Related-party transaction completeness.** Whether all related-party transactions are disclosed; whether arms-length analysis covers the full set.

```
       Likely Focus Areas (heat by typical audit emphasis)
       
       Transfer pricing        ##########  
       WHT compliance          ########
       Revenue recognition     ########
       Intercompany services   ##########
       Deductions support      ######
       Provisions              #####
       Capital vs expense      ######
```

## 6. Active Audit Response Workflow

When a ZATCA audit notice is received, the following workflow is invoked:

**Day 0-1.** Audit notice logged. Internal tax + legal review of scope. Initial response acknowledging receipt within statutory deadline. Audit response team assembled (Head of Tax, CFO, external tax advisor, Legal).

**Day 1-5.** Initial information request response. Establish single point of contact with ZATCA inspector. Set up secure document sharing channel. Create a privileged work file documenting all internal analysis and communications.

**Ongoing.** All information requests routed through the single point of contact. No verbal commitments without follow-up written confirmation. Working papers maintained showing reasoning behind each position.

**Position responses.** Where ZATCA challenges a position, response is structured: (a) restate the ZATCA observation, (b) state SalisAuto's position, (c) provide evidence, (d) provide legal/regulatory basis, (e) offer alternative analysis where relevant.

**Closing meeting.** Pre-closing review of any preliminary findings. Negotiation of any factual or interpretive disagreements before assessment.

**Post-assessment.** Assessment review. If contested, formal objection process under statutory timelines.

## 7. Use Cases

**Use Case A — Transfer Pricing Audit of Platform Services.** ZATCA examines intercompany platform service charges. SalisAuto provides FAR analysis showing platform entity bears development risk and IP ownership, TNMM benchmarking confirming markup within interquartile range, contracts and substance evidence. Audit closes without adjustment. Documentation reused in subsequent year audits with annual refresh.

**Use Case B — Withholding Tax on Foreign Software License.** ZATCA queries whether WHT was correctly applied on payments to a foreign software vendor. SalisAuto provides classification analysis (royalty vs service), DTT residency certificate, WHT calculation. ZATCA agrees with treatment for prior year; SalisAuto refines documentation process for ongoing payments to ensure consistency.

**Use Case C — Bad Debt Write-Off Documentation.** ZATCA challenges a material bad debt write-off in the B2B Parts business. SalisAuto provides aging report, collection effort log, legal opinion on uncollectibility, and approval authority documentation. ZATCA accepts the write-off as deductible. Process strengthened to capture collection effort documentation at the point of write-off rather than retrospectively.

## Related Topics

- Theme 11 / Doc 22: PDPL Data Subject Request Audit
- Theme 11 / Doc 23: PCI DSS v4 Audit Prep
- Theme 10 / Doc 24: Residual Risk Acceptance (tax position acceptance)

## Sources

- Saudi Income Tax Law and Implementing Regulations
- ZATCA Transfer Pricing Bylaws
- ZATCA Transfer Pricing Guidelines
- OECD Transfer Pricing Guidelines (referenced by ZATCA)
- SalisAuto Tax Policy Manual
- Internal mock audit reports

## Audiences

- CFO
- Head of Tax
- Finance Leadership
- External tax advisors
- Internal Audit
- Board Audit & Risk Committee
- Legal
