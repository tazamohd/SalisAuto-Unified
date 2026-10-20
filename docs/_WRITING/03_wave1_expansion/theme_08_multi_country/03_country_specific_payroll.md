# Theme 8.W2.3 — Country-Specific Payroll Operations

> **The payroll playbook for a multi-country group.** This document is the operating manual for running compliant payroll across the GCC and the wider expansion footprint. It covers per-country wage-protection regimes (KSA Qiwa and Mudad-WPS, UAE WPS via MOHRE, Kuwait via Public Authority for Manpower), social-insurance regimes (KSA GOSI, UAE GPSSA for nationals, Bahrain SIO, Oman PASI, Qatar GRSIA, Kuwait PIFSS), local-national quotas (Saudization Nitaqat, Emiratisation, Bahrainisation, Omanisation, Qatarisation, Kuwaitisation), the choice of in-house payroll vs Employer-of-Record (EOR) vs payroll bureau, and the controls that prevent payroll fraud and regulatory breach.

---

## Executive Summary

Multi-country payroll is the single most regulated operational function in a GCC SaaS group: wage-protection regimes mandate that salaries flow through government-monitored channels, social-insurance contributions are non-discretionary, and local-national hiring quotas are enforced via licensing penalties. The recommended approach is country-specific compliant payroll from day one — there is no defensible shortcut. The recommended provider stack is: **Mudad WPS** + **Qiwa Compliance** for KSA via a SOCPA-registered local payroll provider (Mercans KSA, Mercer KSA, or Bayzat-KSA); **MOHRE WPS** for UAE via Bayzat, Mercans UAE, or PayrollPlus; **PIFSS-aligned** local payroll provider for Kuwait (when an entity is incorporated); **PASI-aligned** Oman payroll via Mercans Oman; **SIO-aligned** Bahrain payroll via local bureau (Keypoint, KPMG payroll services); **QFC payroll** for Qatar QFC entity. Employer-of-Record providers (Deel, Remote, Oyster) are appropriate for the first 1–3 hires in a new country before a local entity is established, with material cost implications ($600–$1,200 per employee per month vs $50–$200 once direct payroll is set up). Localnational quotas — Saudization Nitaqat Green Tier, Emiratisation 2% annual increase, Omanisation 25–35% — require active hiring management and are enforced through licence renewal gates.

---

## Table of Contents

1. Why Payroll Is the Most-Regulated Operational Function in the GCC
2. KSA Payroll — Qiwa, Mudad/WPS, GOSI, Nitaqat
3. UAE Payroll — MOHRE WPS, GPSSA, Emiratisation
4. Bahrain Payroll — LMRA, SIO, Bahrainisation
5. Oman Payroll — Ministry of Labour, PASI, Omanisation
6. Qatar Payroll — Ministry of Labour, GRSIA, Qatarisation
7. Kuwait Payroll — Public Authority for Manpower, PIFSS, Kuwaitisation
8. The Provider Decision — In-House vs EOR vs Local Bureau vs Global Payroll Platform
9. Use Cases — Realistic Payroll Decisions
10. Related Topics and Adjacent Documents
11. Sources
12. Audiences

---

## 1. Why Payroll Is the Most-Regulated Operational Function in the GCC

Payroll in the GCC is not "send a wire and email a payslip." Every GCC country mandates that salaries flow through a Wage Protection System (WPS), a government-supervised channel that verifies that the amount paid matches the registered employment contract, that the timing is within the regulatory window (typically within 10–15 days after month-end), and that no deductions exist outside permitted categories. Late WPS files trigger penalties; mismatched files trigger blocked future work-permit applications; persistent non-compliance triggers entity-level penalties up to licence suspension.

The reason for this regulatory architecture is the historical experience of wage theft against expatriate workers in low-skill sectors (construction, domestic services). The GCC governments built WPS in response — KSA's WPS launched in 2013 via Mudad with progressive enforcement; UAE's WPS launched in 2009 through MOHRE; Bahrain's launched in 2007 through LMRA; the others followed. The systems were designed for blue-collar wage protection but now apply universally — including to senior expatriate executives paid AED 100K+ per month. There is no opt-out. The CFO of a Dubai SaaS startup runs the same MOHRE WPS file as the construction-contractor with 500 labourers in Sharjah.

The second regulatory layer is **social insurance**. Every GCC country runs a social-insurance regime that is mandatory for national employees and optional (in differing ways) for expatriates. KSA's General Organization for Social Insurance (GOSI) requires contributions of 22% of monthly wage for Saudi employees (9% employee, 13% employer) with separate rates for occupational hazards and unemployment (Saned). UAE's General Pension and Social Security Authority (GPSSA) requires contributions of 20% for UAE nationals (5% employee, 12.5% employer, 2.5% government). Expatriate end-of-service gratuity is paid lump-sum at end of employment per the local labour law. The contributions are non-discretionary, calculated on the registered salary, and reconciled monthly.

The third regulatory layer is **local-national hiring quotas**. KSA's Saudization Nitaqat regime tiers companies by Saudi-employee ratio and links the tier to work-permit allocations, fee schedules, and government-contract eligibility. UAE's Emiratisation rules (under the Cabinet Decision 18 of 2022 and subsequent updates) require private-sector companies with 50+ employees to increase Emirati representation by 2% per year toward a 10% target by 2026, with monthly per-vacancy fines for non-compliance (AED 7,000 per month per missed slot in 2024–2025). Bahrainisation, Omanisation, Qatarisation, and Kuwaitisation regimes vary in stringency but all impose real hiring constraints.

The fourth regulatory layer is **payslip and contract content** requirements. Every payroll cycle produces a payslip that must be in compliant format (Arabic plus English in most jurisdictions, with specific data elements: gross, deductions, net, social-insurance contribution, hours if applicable). Employment contracts must follow the local labour-code template and be filed with the relevant ministry (Qiwa in KSA, MOHRE in UAE, LMRA in Bahrain).

A SaaS group running multi-country payroll faces compounding obligations. The recommended approach is to outsource execution to country-specialist providers and run a thin internal payroll operations function that owns the controls and the SLA management.

## 2. KSA Payroll — Qiwa, Mudad/WPS, GOSI, Nitaqat

KSA payroll is administered through four government touchpoints: (1) **Qiwa** — the Ministry of Human Resources and Social Development platform for employment-contract registration, work-permit management, and Saudization compliance reporting; (2) **Mudad** — the Wage Protection System operator, regulated by SAMA and the MHRSD, through which all salary payments must flow; (3) **GOSI** — the social-insurance authority handling pension and occupational-hazard contributions; (4) **Muqeem** — the Ministry of Interior platform for iqama (residence-permit) management.

**Process flow.** (1) HR completes a Qiwa-compliant employment contract per the standardised template. (2) The contract is uploaded to Qiwa for registration. (3) The employee is enrolled in GOSI within the prescribed window (1 month). (4) Monthly, payroll calculates gross, deductions (income tax does not apply — KSA has no personal income tax), GOSI contributions, and net. (5) The payroll file is generated in WPS format and uploaded to Mudad, which validates and routes to the employee's local bank account. (6) GOSI contributions are remitted via the GOSI portal. (7) Payslips (in Arabic and English) are distributed via the chosen HRIS or via Mudad's e-payslip module.

**Saudization Nitaqat.** Companies are tiered by Saudi-to-expatriate ratio against a sector-specific target. The current tier names are Platinum / Green / Yellow / Red (or specific sub-tiers under the updated 2024 Nitaqat policy). Platinum tier gets the most favourable treatment (fastest work-permit issuance, lowest fees, eligibility for government contracts); Red tier faces work-permit blocks. SalisAuto's target is Green tier minimum, Platinum if achievable. The mid-2020s sectoral target for technology services is approximately 15–30% Saudi nationals depending on the activity classification.

**Provider recommendation.** Mercans KSA, BIPO KSA, or Bayzat-KSA for payroll execution. ADP and PayrollPlus also operate. The provider integrates with Qiwa, Mudad and GOSI APIs, processes monthly payroll, and delivers payslips. Estimated cost: SAR 75–150 per employee per month.

```
KSA PAYROLL FLOW
                  ┌──────────────────────────┐
                  │  HR / HRIS (BambooHR /   │
                  │  Workday / Bayzat)        │
                  └────────────┬──────────────┘
                               │
                  ┌────────────▼──────────────┐
                  │  Payroll Provider (Mercans│
                  │  / Bayzat / BIPO)         │
                  └────┬──────────┬──────────┬┘
                       │          │          │
                       ▼          ▼          ▼
                    Qiwa       Mudad WPS    GOSI
                  (contract  (salary file) (contribution
                   register)                 file)
                       │          │          │
                       └──────────┼──────────┘
                                  ▼
                          Employee bank account
                          (Al Rajhi / SNB / NCB)
```

## 3. UAE Payroll — MOHRE WPS, GPSSA, Emiratisation

UAE payroll is administered through (1) **MOHRE** — the Ministry of Human Resources and Emiratisation, which operates the WPS for mainland employers; (2) **GDRFA / ICA** — the residence/visa authorities; (3) **GPSSA** — the General Pension and Social Security Authority for UAE-national social insurance; (4) free-zone-specific authorities for free-zone employees (DMCC, ADGM, IFZA each have their own employment-contract registration).

**WPS specifics.** Salaries must be transferred via WPS through an Emirates ID-linked bank account. WPS files are uploaded to a UAE Central Bank-licensed WPS agent (most banks operate WPS agents; specialist providers include Telegraph WPS Solutions and PayLink). The file format is the SIF (Salary Information File) standard. Late or non-compliant WPS files trigger MOHRE alerts to the employer's licence file.

**Emiratisation.** Cabinet Decision 18 of 2022 (Nafis programme) requires private-sector companies with 50+ employees to achieve 2% Emiratisation by end of each year, increasing toward 10% by 2026. Companies below quota pay AED 7,000 per month per missed Emirati slot. Nafis subsidies provide salary support for hired Emiratis (typically AED 5K–10K per month for the first year). SalisAuto's UAE entity targets compliance from the headcount-50 threshold onward; below 50 employees, the requirement does not formally apply.

**Provider recommendation.** Bayzat, Mercans UAE, PayrollPlus, Cooper Fitch, or a free-zone-specific provider (DMCC's preferred payroll partners). Cost SAR-equivalent AED 80–200 per employee per month.

## 4. Bahrain Payroll — LMRA, SIO, Bahrainisation

Bahrain's payroll regulatory stack: (1) **LMRA** — the Labour Market Regulatory Authority, which administers work permits via the Expat Management System (EMS) and enforces wage-protection; (2) **SIO** — the Social Insurance Organisation, which administers social-insurance contributions for Bahrainis and provides expatriate end-of-service settlement; (3) **Ministry of Labour and Social Development** — overall labour code enforcement.

**Bahrainisation.** Sector-specific targets via the LMRA quota system. Technology and services sectors typically require 20–25% Bahrainisation. Compliance is checked at work-permit issuance and renewal; non-compliance blocks new permits.

**Provider recommendation.** Keypoint, KPMG Payroll, or Mercans Bahrain. Cost BHD 30–50 per employee per month (~$80–$130).

## 5. Oman Payroll — Ministry of Labour, PASI, Omanisation

Oman's payroll regulatory stack: (1) **Ministry of Labour** — work-permit issuance, labour-code enforcement; (2) **PASI** — the Public Authority for Social Insurance for Omani nationals; (3) **Wage Protection System** — operational since 2013, salaries flow through licensed banks.

**Omanisation.** Sector-specific quotas; technology services typically 25–35%. The Omani Ministry of Labour's portal publishes per-activity targets. Non-compliance gates work-permit issuance and renewal.

**Provider recommendation.** Mercans Oman, BDO Oman Payroll, or KPMG. Cost OMR 30–50 per employee per month (~$80–$130).

## 6. Qatar Payroll — Ministry of Labour, GRSIA, Qatarisation

Qatar's payroll regulatory stack: (1) **Ministry of Labour** — work permits, labour-code, and the Qatar Wage Protection System (WPS) introduced in 2015; (2) **GRSIA** — the General Retirement and Social Insurance Authority for Qatari nationals; (3) **QFC employment regulations** — separate for QFC-licensed entities, with their own contract and HR framework administered by the QFC Employment Standards Office.

**Qatarisation.** Sector-specific targets administered through the Ministry of Labour. Technology and services typically 5–10% Qatari nationals (lower targets than other GCC due to smaller national workforce). The QFC has its own Qatarisation framework that is somewhat more flexible.

**Provider recommendation.** Mercans Qatar, Aon Hewitt Qatar, or QFC-specific bureau for QFC entity. Cost QAR 350–600 per employee per month (~$95–$165).

## 7. Kuwait Payroll — Public Authority for Manpower, PIFSS, Kuwaitisation

Kuwait's payroll regulatory stack: (1) **PAM** — the Public Authority for Manpower, which administers work permits and the Wage Protection System; (2) **PIFSS** — the Public Institution for Social Security for Kuwaiti nationals; (3) **Ministry of Social Affairs and Labour** — labour-code enforcement.

**Kuwaitisation.** Sector-specific targets; for technology services typically 15–25% but enforced with variable rigour. Kuwaitisation compliance is gated through work-permit renewal at PAM.

**WPS specifics.** Kuwait's WPS requires salaries to flow through Kuwaiti-bank accounts of work-permit holders. Late or non-compliant filings trigger PAM penalties.

**Provider recommendation.** Mercans Kuwait, Aon Hewitt Kuwait. Cost KWD 25–45 per employee per month (~$80–$150). Note: SalisAuto's Kuwait engagement is partner-only initially, so direct payroll is not required until KDIPA entity is established.

## 8. The Provider Decision — In-House vs EOR vs Local Bureau vs Global Payroll Platform

The provider decision drives cost, control, and compliance. Four main paths:

**Path A — Employer-of-Record (EOR).** Providers like Deel, Remote, Oyster, and Multiplier act as the legal employer in countries where SalisAuto does not have its own entity. The EOR handles payroll, tax, social insurance, contracts, and compliance for a fee per employee per month (typically $600–$1,200 in the GCC). EOR is appropriate for the first 1–3 hires in a new country (before the group entity is incorporated), for short-duration roles (under 18 months), or for senior contractors in specialised geographies. EOR is expensive at scale but provides immediate compliance with no entity setup.

**Path B — Local payroll bureau.** Country-specific providers (Mercans, Bayzat, Keypoint, BIPO) operate the payroll function for an entity that the group already owns. The bureau handles the country-specific WPS filing, social-insurance contributions, and payslip generation, while the employee is on the group entity's payroll. Cost is typically $80–$200 per employee per month. Recommended once a country's headcount exceeds 5+ employees and the group has the entity in place.

**Path C — Global payroll platform.** Providers like Deel, Remote, Papaya Global, Rippling, and ADP Streamline offer a single platform consolidating payroll across multiple countries. The platform integrates with the group's HRIS, runs country-compliant payroll either directly (where the provider has its own entity-of-record infrastructure) or through local partners. Cost is typically $100–$300 per employee per month plus per-country setup fees. Appropriate when the group operates in 4+ countries and wants single-pane consolidation.

**Path D — In-house payroll team.** A dedicated payroll team in the Group Finance function runs payroll directly. Appropriate at scale (200+ employees) and when in-house payroll expertise is available. Not appropriate for SalisAuto in Year 2–3.

**Recommended SalisAuto stack.** Year 2–3: Deel or Remote for new-country hires before entities are live; Bayzat KSA + Bayzat UAE for the two largest entities; country-specific local bureaus (Keypoint Bahrain, Mercans Oman) for the smaller entities. Year 4+: consolidate to a single global platform (Papaya Global or Rippling Global) once the multi-country headcount exceeds 50.

```
PROVIDER DECISION MATRIX
                   │ EOR     │ Local Bureau│ Global Platform│ In-house │
────────────────────┼─────────┼─────────────┼────────────────┼──────────┤
Cost per FTE/month │ $600–1.2K│ $80–$200    │ $100–$300      │ Variable │
Entity required    │   No    │   Yes       │ Mixed          │   Yes    │
Setup time         │  Days   │ 2–4 weeks   │ 4–8 weeks      │  Months  │
Best fit           │ Pre-    │ Established │ 4+ countries   │ 200+ FTE │
                   │ entity  │ entity      │                │          │
```

## 9. Use Cases — Realistic Payroll Decisions

**Use case 1 — Hiring the first UAE Country Manager before the DMCC entity is live.** The HR Director engages Deel as EOR for the CM hire. Deel signs the CM as their employee in the UAE on SalisAuto's behalf, handles MOHRE registration, WPS, GPSSA-equivalent, and visa. Cost: AED 4,500 per month EOR fee plus the CM's salary and benefits. The arrangement runs 4 months until the DMCC entity is incorporated, then the CM is transferred to the DMCC entity's direct payroll. Total EOR cost: ~AED 18K — worth it to launch faster.

**Use case 2 — A KSA payroll bureau missed a Mudad filing deadline by 3 days.** The Bureau's SLA breach triggers an automatic penalty notice on the SalisAuto KSA entity (SAR 2,000 fine). The HR Director and Group CFO review the bureau's incident report, claim the penalty back from the bureau per the contracted SLA, and update the monthly payroll calendar to include a 5-day pre-deadline buffer.

**Use case 3 — Emiratisation quota approaching enforcement.** The UAE entity has grown to 52 employees with 0 UAE nationals. The Nafis programme penalty is about to apply at AED 7,000 per month per missed slot (the AED 7K x 5 missed slots = AED 35K monthly run-rate from the headcount-50 threshold). The HR Director engages a recruiting partner specialising in Emirati talent, sources two UAE-national hires (a customer-success role and a marketing role), claims the Nafis subsidy (~AED 5K per month per hire), and updates the Emiratisation roadmap to add one hire per quarter through 2026.

**Use case 4 — A senior engineer relocates from Riyadh to Dubai for personal reasons (cross-references the use case in `02_per_country_legal_entities.md`).** The HR Director sets up UAE payroll via Bayzat-UAE on the DMCC entity, handles the work-permit, and arranges intercompany cost recovery from the KSA entity per the updated ICSA. The engineer's KSA GOSI registration is closed; UAE GPSSA does not apply (the engineer is not Emirati); end-of-service entitlement begins fresh in the UAE.

**Use case 5 — Saudization tier drops from Green to Yellow.** The KSA entity's Saudi-to-expatriate ratio drops below the Green-tier threshold after a wave of expat hires. Work-permit issuance is restricted; new expat hires are blocked. The HR Director engages with Mojaz (the MHRSD-authorised Saudization-staffing partner programme), accelerates the Saudi-hiring pipeline (target 3 Saudi hires in the next quarter), and applies for tier-restoration once the ratio is back above threshold. Lessons-learned: monthly Saudization tier monitoring is added to the HR scorecard.

## 10. Related Topics and Adjacent Documents

- `01_gcc_expansion_sequencing.md` (Wave 1) — country expansion timing that drives payroll setup.
- `02_per_country_legal_entities.md` (this wave) — entities that employ the payrolled staff.
- `04_country_manager_playbook.md` (this wave) — first country hire and compensation.
- Theme 9 — HR scorecard and Saudization KPI management.
- Theme 7 — partner-mode arrangements where the partner employs the local team.

## 11. Sources

- KSA Ministry of Human Resources and Social Development — Qiwa portal documentation (2024 edition).
- SAMA — Mudad WPS technical specifications.
- KSA GOSI — contribution rates and Saned unemployment insurance regulations.
- UAE MOHRE — Cabinet Decision 18 of 2022 (Nafis Emiratisation programme) and subsequent updates.
- UAE GPSSA — pension contribution regulations.
- Bahrain LMRA — Expat Management System documentation.
- Bahrain SIO — social-insurance contribution regulations.
- Oman Ministry of Labour — Omanisation circulars and WPS regulations.
- Oman PASI — social-insurance contribution regulations.
- Qatar Ministry of Labour — WPS regulations.
- Qatar GRSIA — pension regulations.
- Kuwait PAM and PIFSS — work-permit and social-insurance regulations.
- Deel, Remote, Papaya Global — GCC country guides (2024–2025).

## 12. Audiences

- **CHRO / Head of People** — operating manual for the function.
- **CFO** — payroll cost and controls oversight.
- **Country Managers** — country-specific payroll and quota obligations.
- **General Counsel** — labour-law compliance.
- **HR Coordinators** — day-to-day execution per country.
- **External Auditors** — payroll controls testing.
