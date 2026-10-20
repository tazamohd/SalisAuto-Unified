# Global Payroll Consolidation — UAE, KSA, Egypt Multi-Country Strategy

## Executive Summary

SalisAuto has historically run payroll through three disconnected systems: an in-country provider in KSA (GulfHR), a Dubai-based provider for the UAE entity (Mercans), and an ad-hoc arrangement in Egypt that has become unmanageable as headcount in Cairo grew from 12 to 84 employees in 18 months. As we add operations in Bahrain (planned Q4 2026) and consider Oman, the fragmentation has become a tax, audit, and finance-close problem. This document defines the multi-country payroll consolidation strategy: the case for moving from three providers to either a global EOR (Deel or Remote) for sub-50-employee jurisdictions plus a regional payroll platform (Papaya Global) for our two anchor countries, or alternatively to a single global platform. We cover the provider evaluation framework, the data architecture that integrates payroll with HRIS (Workday) and finance (NetSuite), the GOSI/WPS/MOL compliance touchpoints per country, the cutover plan, and the ongoing operating model. Decision deadline: Q3 2026 for cutover by Q1 2027.

## Table of Contents

1. The Consolidation Imperative
2. Country-by-Country Payroll Landscape
3. Provider Evaluation — Deel, Remote, Papaya, Mercans
4. Architecture — HRIS, Payroll, Finance, Banking
5. Compliance Touchpoints and Statutory Filings
6. Cutover Plan and Risk Management
7. Ongoing Operating Model and Governance
8. Use Cases
9. Related Topics, Sources, Audiences

---

## 1. The Consolidation Imperative

SalisAuto runs payroll in three countries today. Each runs on its own cycle, with its own portal, its own data format, and its own reconciliation pain point at month-end close. The current state was acceptable when total headcount was below 100 and each country had a single point person who lived in their own provider's portal. With headcount approaching 240 across three countries and expected to cross 400 within 12 months, the model has broken.

The four problems we are solving:

**Close speed.** Finance currently takes nine business days to close month-end, against a target of five. Two days of that gap are payroll-related: reconciling the three providers' month-end files against journal entries in NetSuite, chasing exception items, and waiting for late-arriving expense or benefit data from one or another provider.

**Audit defensibility.** Our 2025 financial audit (PwC) flagged a material observation: payroll controls were inconsistent across the three providers, with no single accountable owner for the end-to-end process. The audit recommended consolidation onto a smaller number of providers with consistent control framework. The 2026 audit will revisit this finding.

**Employee experience.** Cross-border movers (an employee transferring from Riyadh to Dubai) have to be off-boarded from one payroll and on-boarded onto another, often with a gap month, broken benefits continuity, and re-entry of personal data. The fix isn't a single provider per se, but a single architecture.

**New-country agility.** Standing up payroll in a new country (Bahrain, Egypt for net-new, Oman as planned) takes 60–90 days in the current model — provider selection, contracting, data setup, parallel runs. A consolidated platform brings this to under 30 days for an EOR setup and under 60 days for a full-entity setup.

```
Current state pain summary
─────────────────────────────────────────────────────
Dimension          Current state         Target state
─────────────────────────────────────────────────────
Providers          3 disconnected        1-2 integrated
Close days         9                     5
Cross-border move  ~30 days, manual      <5 days, automated
New country       60-90 days, painful   <30 days, repeatable
Audit findings     1 material            0
Employees serving  >40 hours/month       <15 hours/month
─────────────────────────────────────────────────────
```

---

## 2. Country-by-Country Payroll Landscape

The payroll landscape is materially different per country, and any consolidation must respect those differences.

**Kingdom of Saudi Arabia.** The largest single concentration (115 employees, growing to 200+). Payroll runs through GulfHR with monthly cycles, salaries paid via the Wage Protection System (WPS) of the Saudi Central Bank. Statutory filings: GOSI monthly contribution for Saudi nationals (employer 12%, employee 10%, plus 1% SANED unemployment insurance) and 2% occupational hazard for non-Saudis. Saudization (Nitaqat) tracking is critical — we are currently in the Green band on the Medium category. End-of-service gratuity is accrued monthly per Article 84 of the Labor Law. Zakat or tax implications minimal for the entity but material for cross-border employees.

**United Arab Emirates.** 65 employees, growing to 110+. Payroll runs through Mercans with monthly cycles, salaries paid via the UAE WPS through our banking partner (Emirates NBD). UAE has no individual income tax. Statutory filings: monthly WPS report, end-of-service gratuity accrual per Federal Decree-Law 33 of 2021, and the new DEWS (DIFC Employee Workplace Savings) for the DIFC-domiciled employees. Emiratization quotas apply to private-sector firms above 50 skilled employees — we crossed that threshold in Q1 2026 and are at 3% Emirati nationals against a target of 4%.

**Arab Republic of Egypt.** 84 employees, mostly in Cairo, growing to 150+. Payroll currently runs through an in-country accountant on spreadsheets — this is the unsustainable arrangement. Statutory filings: monthly social insurance contributions (employer 18.75%, employee 11%), monthly income tax withholding (progressive rates), quarterly social insurance reconciliation. EGP volatility and the difficulty of repatriating funds make Egypt finance especially sensitive. End-of-service indemnity differs from Gulf gratuity in calculation method.

**Bahrain (planned).** 8–15 employees by end of Q1 2027. Statutory filings via LMRA and SIO. Indemnity end-of-service. Considering an EOR rather than entity establishment for the first 12 months.

**Oman (under consideration).** 3–5 employees if approved. Likely EOR for the first 18 months. Statutory filings via PASI.

```
Per-country summary table
─────────────────────────────────────────────────────
Country  HC now  HC 24mo  Statutory body         Current provider
─────────────────────────────────────────────────────
KSA      115     200+     GOSI / MHRSD          GulfHR
UAE      65      110+     MOHRE / GPSSA-FAHR    Mercans
Egypt    84      150+     NSSA / Tax Authority  Local accountant
Bahrain  0       8-15     LMRA / SIO            TBD (EOR target)
Oman     0       3-5      PASI                  TBD (EOR target)
─────────────────────────────────────────────────────
```

---

## 3. Provider Evaluation — Deel, Remote, Papaya, Mercans

We evaluated four providers against a structured framework: regulatory depth in our core countries, platform architecture and integration capability, employee-facing experience, pricing and total cost of ownership, support model, and reference customers in our region.

**Deel.** Strong global EOR coverage, strong tech and integrations (native Workday integration). MENA coverage has improved materially in 2024–2025 — Deel now operates owned entities in UAE and KSA, with EOR availability across all five of our target countries. Weakness: Deel is still primarily an EOR (employer of record) platform — for our owned entities in KSA and UAE, we would be using their "Deel Global Payroll" product which is newer and less mature than their EOR core. Pricing: $599/employee/month for EOR, $29/employee/month for Global Payroll on our entities.

**Remote.** Comparable to Deel on EOR coverage and tech sophistication. MENA presence is weaker than Deel — Remote does not own a KSA entity (uses partner), which adds a layer for our largest country. Stronger reputation for engineering-led product velocity. Pricing similar to Deel.

**Papaya Global.** Differentiated as a payroll-first platform rather than EOR-first. Owns local payroll operations in KSA, UAE, Egypt, Bahrain, and Oman through entity or strategic partner. Strong fit for organizations with established owned entities (which we have in KSA and UAE). Native integrations to Workday, NetSuite, and Greenhouse. Pricing: approximately $25/employee/month for global payroll plus $650/employee/month for EOR where used.

**Mercans.** Our incumbent UAE provider. Strong on Gulf compliance depth, weaker on platform modernity (their portal is functional but not best-in-class) and on integrations (we have a custom-built Workday-Mercans connector that requires maintenance). Pricing competitive at approximately $20/employee/month all-in for owned-entity payroll.

```
Provider scorecard (1-5 scale, 5 best)
─────────────────────────────────────────────────────
Criterion              Deel  Remote  Papaya  Mercans
─────────────────────────────────────────────────────
KSA depth              4     3       5       4
UAE depth              5     4       5       5
Egypt depth            4     4       5       2
Bahrain coverage       4     3       5       3
Oman coverage          4     3       4       3
Workday integration    5     5       5       2
NetSuite integration   4     4       5       3
Employee experience    5     5       4       3
EOR maturity           5     5       4       2
Owned-entity payroll   3     3       5       4
Pricing competitive    3     3       4       5
Support model          4     4       4       3
─────────────────────────────────────────────────────
Total                  50    46      55      39
─────────────────────────────────────────────────────
```

**Recommendation.** Papaya Global as the primary platform for our owned entities (KSA, UAE, and Egypt once we establish a local entity), with Deel as the EOR partner for new-country expansion (Bahrain, Oman, and any one-off cross-border employees). This dual-vendor model balances depth in our anchor countries with agility for new geographies, and avoids vendor lock-in.

---

## 4. Architecture — HRIS, Payroll, Finance, Banking

The target architecture treats payroll as a system of record for the payroll cycle itself, fed by Workday (the master HR system), feeding NetSuite (general ledger and finance close), and triggering banking flows through our payment rails.

```
Target payroll architecture
─────────────────────────────────────────────────────

         ┌──────────────────────────────────────┐
         │  Workday (HRIS — master)             │
         │  - Employee data                     │
         │  - Compensation                      │
         │  - Org structure                     │
         │  - Time & absence                    │
         └──────────────┬───────────────────────┘
                        │ daily sync
            ┌───────────┴───────────┐
            │                       │
            ▼                       ▼
  ┌─────────────────┐     ┌─────────────────┐
  │ Papaya Global   │     │  Deel (EOR)     │
  │ KSA, UAE, EGY   │     │  BHR, OMN, x-b  │
  │ owned entities  │     │  employees      │
  └────────┬────────┘     └────────┬────────┘
           │                       │
           │  monthly journal       │  monthly invoice
           ▼                       ▼
  ┌──────────────────────────────────────┐
  │  NetSuite (general ledger)           │
  │  - Payroll journals                  │
  │  - Vendor payables (Deel)            │
  │  - Statutory accruals                │
  └──────────────┬───────────────────────┘
                 │
                 ▼
  ┌──────────────────────────────────────┐
  │  Banking rails                       │
  │  - WPS KSA (Riyad Bank)              │
  │  - WPS UAE (Emirates NBD)            │
  │  - EGP wire (CIB)                    │
  └──────────────────────────────────────┘
```

**Data flows.** Workday is the master for employee data, compensation, and org changes. A daily sync pushes deltas to Papaya and Deel. Time-and-absence data flows the same direction. The payroll providers run the monthly cycle, generate the bank file (or initiate the WPS upload directly), and push the journal entry to NetSuite via API. Finance reviews and posts the journal as part of close.

**Variance handling.** The reconciliation between Workday compensation data and the payroll cycle is run by the People Operations team three working days before pay date. Any variance > $50 or 0.5% (whichever is lower) is investigated and resolved before payroll is approved.

**Master data discipline.** No employee record exists in payroll without a corresponding record in Workday. No compensation change is processed in payroll without a corresponding Workday transaction approved by the right manager and HR partner. This sounds basic; it is the single most common point of payroll error in multi-system environments.

---

## 5. Compliance Touchpoints and Statutory Filings

Per-country statutory filings are the non-negotiable backbone of payroll compliance. Missing or late filings are personal liability events for officers of the company in most of our jurisdictions.

```
Statutory filings calendar (per country)
─────────────────────────────────────────────────────
Country  Filing                       Cadence    Due
─────────────────────────────────────────────────────
KSA      GOSI contribution            Monthly    Day 15
KSA      WPS submission               Monthly    Pay day
KSA      Nitaqat status review        Quarterly  End Q
KSA      End-of-service accrual       Monthly    With JE
KSA      Zakat (entity)               Annual     Apr 30
UAE      WPS submission               Monthly    Pay day
UAE      Emiratization report         Quarterly  End Q
UAE      DEWS contribution (DIFC)     Monthly    Day 15
UAE      End-of-service accrual       Monthly    With JE
EGY      Social insurance             Monthly    Day 15
EGY      Income tax withholding       Monthly    Day 15
EGY      Quarterly reconciliation     Quarterly  Day 30
EGY      Annual income tax return     Annual     Jan 31
BHR      LMRA fee                     Monthly    Day 15
BHR      SIO contribution             Monthly    Day 15
OMN      PASI contribution            Monthly    Day 15
─────────────────────────────────────────────────────
```

The payroll providers (Papaya for owned entities, Deel for EOR) handle the calculation and submission of these filings; the People Operations team maintains a master compliance calendar and confirms each filing within five working days of the deadline. A miss triggers an incident report and a root-cause analysis.

**Saudization and Emiratization.** These are the most operationally complex compliance items because they affect hiring decisions, not just payroll. Saudization status (Nitaqat band) determines our ability to issue work visas for non-Saudis; Emiratization quotas trigger AED 96,000-per-shortfall annual fees plus reputational and contracting consequences. The People Analytics team maintains a forward-looking model of headcount mix that informs hiring plans 6 months out.

**Cross-border tax.** Employees who work cross-border (a Dubai-resident employee who spends 90 days a year in Riyadh, for example) create individual tax exposure in some jurisdictions. The remote-work compliance framework (`03_remote_work_compliance.md`) defines the thresholds; payroll operations executes the implications, including dual reporting where required.

---

## 6. Cutover Plan and Risk Management

Cutover is high-risk because errors are visible to every employee on payday. The plan is sequenced, phased, and rehearsed.

```
Cutover sequence
─────────────────────────────────────────────────────
Phase 1 (M1-M2):  Contracting + data architecture
                  - Sign Papaya MSA + SOW
                  - Build Workday-Papaya integration
                  - Build Papaya-NetSuite integration
                  - Document chart-of-account mapping

Phase 2 (M3-M4): Parallel run — KSA
                  - Run both GulfHR and Papaya
                  - Reconcile to the cent
                  - Two consecutive clean cycles
                  - Sign-off by CFO and Head of People

Phase 3 (M5):     KSA cutover
                  - First production cycle on Papaya
                  - Daily monitoring; war room standby
                  - GulfHR remains active for 60 days
                    as fallback

Phase 4 (M6-M7):  Parallel run — UAE
                  - Same protocol as KSA

Phase 5 (M8):     UAE cutover
                  - Same protocol as KSA

Phase 6 (M9-M10): Egypt entity establishment + Papaya
                  - Establish Egyptian entity (separate
                    project track)
                  - Set up Papaya Egypt payroll
                  - Parallel run with local accountant

Phase 7 (M11):    Egypt cutover

Phase 8 (M12):    Decommission legacy providers
                  - Final data extracts
                  - Archive for 7-year retention
                  - Cancel contracts (with proper notice)
```

**Risk register.** The top five risks: (1) employees receive wrong or zero pay during cutover — mitigated by parallel runs and a same-day-correction protocol; (2) statutory filings missed in transition — mitigated by overlap of legacy provider responsibility for 60 days post-cutover; (3) integration breaks during a month-end close — mitigated by manual journal-entry fallback procedure documented in the runbook; (4) WPS upload rejected due to data format change — mitigated by pre-cutover test files validated with the bank; (5) employee-data privacy incident during migration — mitigated by signed DPA, encrypted transfer, and minimum-necessary data set.

**Communication.** Employees receive a 30-day notice before any cutover affecting their pay, including a one-pager explaining what to expect, when to expect it, and what to do if anything looks wrong. A dedicated payroll-help inbox is staffed for 60 days post-cutover.

---

## 7. Ongoing Operating Model and Governance

Post-consolidation, payroll operations consolidate into a centralized People Operations team of four (Manager + 3 specialists), with one specialist per country up to a per-specialist load of ~150 employees, and the Manager owning vendor relationships and continuous improvement.

**RACI for the monthly cycle:**

```
RACI — monthly payroll cycle
─────────────────────────────────────────────────────
Activity                  R          A          C/I
─────────────────────────────────────────────────────
Workday data sync         POps spec  POps Mgr   HRBP
Variance review           POps spec  POps Mgr   Finance
Approval to run           POps Mgr   Head of    Finance
                                     People
Cycle execution           Provider   POps Mgr   POps spec
Bank file release         Finance    CFO        POps Mgr
Statutory filing          Provider   POps Mgr   Compliance
Month-end JE post         Finance    Controller POps Mgr
Reconciliation            Finance    Controller POps spec
Exception resolution      POps spec  POps Mgr   HRBP
─────────────────────────────────────────────────────
```

**Governance forum.** A monthly Payroll Steering Committee — Head of People, CFO, Controller, People Operations Manager — reviews the prior month's KPIs (cycle accuracy, variance count, filing timeliness, employee inquiries), upcoming change items, and any open audit observations.

**KPIs.** Cycle accuracy ≥ 99.5% (defined as employees paid the correct amount on the correct date); variance count ≤ 5 per cycle; statutory filing timeliness 100%; employee payroll-inquiry resolution within 2 business days for 95% of cases.

**Vendor management.** Annual business review with Papaya and Deel covering performance against SLA, roadmap alignment, pricing, and any disputes. Quarterly operational reviews with the account-management teams.

---

## 8. Use Cases

**Use Case 1 — A KSA-to-UAE transfer.** A Senior Manager transfers from Riyadh to Dubai in March. In the legacy model, this required 30 days of manual coordination across GulfHR and Mercans, a likely gap in coverage, and re-entry of data in two systems. In the consolidated model, the HRBP processes the transfer in Workday with effective date and new location; Papaya picks up the change, runs the KSA exit with end-of-service settlement and the UAE on-boarding with new contract terms, both within the same monthly cycle. The employee experiences continuous pay, continuous benefits, and a clean transition.

**Use Case 2 — Standing up a Bahrain office.** Six engineers are hired in Manama to support a regional account. In the legacy model, this would have required entity establishment (60 days) and provider selection. In the consolidated model, we engage Deel EOR for the six employees within 14 days, run payroll through the EOR for 12–18 months while we evaluate volume, and convert to an owned entity once the business justifies it. People Operations does not need to learn Bahrain labor law in depth; Deel carries that capability.

**Use Case 3 — Audit observation closure.** PwC returns for the 2026 audit and tests the consolidated payroll control framework. The Papaya-NetSuite integration produces a complete audit trail per employee per cycle. The statutory filings register is current and complete. The control framework is consistent across KSA, UAE, and Egypt. The prior-year material observation is closed; the auditor notes the improvement in the management letter.

---

## 9. Related Topics, Sources, Audiences

**Related topics:** `03_remote_work_compliance.md` (cross-border work), `07_employee_handbook_template.md` (jurisdictional employment), `theme_08_finance/month_end_close.md`, `theme_07_legal/entity_structure.md`, `theme_05_security/data_classification.md` (PII handling for cross-border transfers).

**Sources:** Papaya Global and Deel commercial proposals (FY26); PwC management letter, FY25 financial audit; KSA GOSI Law and Implementing Regulations; UAE Federal Decree-Law 33 of 2021; Egypt Social Insurance Law 148 of 2019; Bahrain LMRA / SIO guidance; Workday Payroll Connect documentation.

**Audiences:** CFO, Controller, Head of People, People Operations team, HR Business Partners, Finance team, internal and external auditors, Comp Committee (for material pricing changes), regulators on request.

