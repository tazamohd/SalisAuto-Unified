# Insurance Program Design Deep Dive

**Document type:** Risk category deep dive — Insurance portfolio architecture
**Audience:** Board, Audit Committee, Founder/CEO, CFO, General Counsel, Broker of record, Reinsurance underwriters, Saudi Central Bank (SAMA) insurance division
**Status:** v1.0 — May 2026
**Owner:** Founder (acting Chief Risk Officer) → CFO upon Series A close
**Review cadence:** Quarterly broker review, annual full portfolio rebid, ad-hoc upon material change (M&A, new geography, breach)

---

## Executive Summary

Insurance is the residual-risk transfer leg of SalisAuto's three-line risk strategy (avoid → mitigate → transfer). The current portfolio is materially under-built for a Saudi B2B SaaS handling ZATCA-regulated financial data, PDPL-regulated PII, and AI-generated technical recommendations that touch vehicle safety. This document inventories the seven-policy target portfolio (Cyber, Tech E&O / Professional Indemnity, Directors & Officers, Business Interruption, Property & Equipment, Crime / Fidelity, Employment Practices Liability), models coverage limits against FAIR-quantified loss scenarios, defines the broker-selection scoring rubric, and establishes the annual program-review calendar. Aggregate target premium is SAR 285K/year (2.4% of projected ARR) — within board-approved insurance-spend ceiling of 3% of ARR. Two coverage gaps are flagged Critical: (1) absence of Tech E&O leaves SalisAuto exposed to professional-services claims arising from AI-generated repair recommendations (uncapped tort liability under Saudi Commercial Code Article 102), and (2) absence of Cyber liability transfer means the full SAR 5M PDPL fine exposure sits on the balance sheet. Target portfolio bind date is Q3 2026 ahead of Series A diligence. Three brokers shortlisted: Marsh KSA, Aon Middle East, Trust Re-affiliated local broker.

---

## Table of Contents

1. Insurance as Risk-Transfer Leg
2. Coverage Inventory and Gap Analysis
3. Cyber Liability Coverage Architecture
4. Technology E&O / Professional Indemnity
5. Directors & Officers (D&O) Coverage
6. Business Interruption, Property, Crime, EPLI
7. Broker Selection and Management
8. Premium Modeling and Allocation
9. Annual Review Calendar and Renewal Playbook
10. Use Cases
11. Related Topics
12. Sources & References
13. Audiences

---

## 1. Insurance as Risk-Transfer Leg

The SalisAuto Enterprise Risk Management framework (Theme 10 Overview) defines four treatment dispositions: Avoid, Mitigate, Transfer, Accept. Insurance is the primary mechanism for the Transfer disposition. Three structural principles govern its use:

**Principle 1 — Insurance is for low-frequency, high-severity tail risk, not for hygiene.** Routine operational losses (small disputed invoices, low-value laptop theft) are self-insured below SAR 50K per event. Premium dollars are bought only where a single event could threaten going-concern status.

**Principle 2 — Coverage limits must exceed FAIR-modeled 95th percentile loss for each ranked risk.** The board has approved a single-event loss-tolerance ceiling of SAR 1.2M. Any risk where the 95th percentile loss exceeds SAR 1.2M must be insured to at least that delta.

**Principle 3 — Insurance is a procurement gate, not just risk transfer.** Enterprise dealer groups and Saudi government tender bids require evidence of liability coverage as a precondition to contract. Coverage limits are therefore a sales-enablement asset.

The portfolio architecture reflects three concentric loss-protection bands. Band 1 (self-insured) absorbs SAR 0–50K per event. Band 2 (primary insurance layer) absorbs SAR 50K–5M, sized to the policy aggregates below. Band 3 (excess and catastrophe layer) is acquired Series B onward.

---

## 2. Coverage Inventory and Gap Analysis

The target portfolio has seven policies. As of May 2026, only two are bound. The gap is the single largest unaddressed line item on the Risk Register.

### 2.1 Current vs. target portfolio

| # | Policy | Current status | Target limit (SAR) | Target premium (SAR/yr) | Gap rating |
|---|---|---|---:|---:|---|
| 1 | Cyber Liability + Privacy | Not bound | 10M aggregate / 5M per event | 95,000 | Critical |
| 2 | Technology E&O / Professional Indemnity | Not bound | 5M aggregate | 65,000 | Critical |
| 3 | Directors & Officers (D&O) | Not bound | 5M (Side A/B/C) | 45,000 | High |
| 4 | Business Interruption | Not bound | 3M / 90-day waiting | 22,000 | High |
| 5 | Property & Equipment | Bound (basic) | 500K replacement value | 8,000 | Acceptable |
| 6 | Crime / Fidelity / Computer Fraud | Not bound | 2M aggregate | 18,000 | Medium |
| 7 | Employment Practices Liability (EPLI) | Not bound | 2M aggregate | 14,000 | Medium |
| 8 | Workers Compensation (statutory) | Bound | Statutory | 18,000 | n/a |
| **Total** | | | **27.5M aggregate** | **285,000** | |

### 2.2 Coverage heat map (residual liability after mitigation)

```
                     Low Limit        Adequate        Excess
High Frequency    | EPLI(M)        | Property(L)    |              |
                  |                |                |              |
Medium Frequency  | Crime(M)       | BI(H)          |              |
                  |                |                |              |
Low Frequency     | D&O(H)         | E&O(C)         | Cyber(C)     |
                  | Workers(L)     |                |              |
```

Legend: C=Critical gap; H=High; M=Medium; L=Low.

### 2.3 Why the gaps exist (and why they close in Q3 2026)

The under-built portfolio reflects bootstrap-stage capital conservation. With Series A diligence imminent, the cost-benefit reverses: a missing E&O policy could either (a) reduce valuation by 0.5–1.0x ARR multiple during diligence or (b) trigger a covenant requiring binding within 60 days of close. Pre-empting both, the board approved a SAR 285K insurance budget allocation in the May 2026 finance review.

---

## 3. Cyber Liability Coverage Architecture

Cyber liability is the most consequential single policy. The Saudi PDPL fine ceiling alone is SAR 5M; a multi-tenant breach affecting 30,000 customers could trigger that ceiling plus class-action exposure plus notification costs plus forensic costs plus 18-month brand-recovery revenue suppression. FAIR modeling places the 95th percentile loss at SAR 4.1M.

### 3.1 Cyber policy modules required

| Module | Coverage description | Target sublimit (SAR) |
|---|---|---:|
| First-party breach response | Forensics, notification, credit monitoring, legal | 2,000,000 |
| First-party business interruption | Lost revenue during outage | 1,500,000 |
| First-party data restoration | Cost to rebuild lost data | 500,000 |
| First-party cyber extortion | Ransomware negotiation + payment | 1,000,000 |
| Third-party privacy liability | PDPL fines (where insurable) + civil claims | 5,000,000 |
| Third-party network security | Customer suits for transmitted malware | 3,000,000 |
| Third-party media liability | Defamation, IP infringement | 1,000,000 |
| Third-party regulatory defense | SAMA, NCA, ZATCA investigation costs | 1,500,000 |
| **Aggregate** | | **10,000,000** |

### 3.2 Underwriting evidence package

Brokers require the following to bind cyber coverage at competitive rates:

- SOC2 Type I report (held; Type II in progress)
- Penetration test executive summary (last 12 months)
- MFA enforcement evidence (100% staff, 23% customer)
- Backup architecture diagram with immutability evidence
- Incident response plan with named external IR retainer
- Top-10 cyber risk register (Theme 10 doc 01)
- Vendor risk inventory (Theme 10 doc 08)

Each missing artifact adds approximately 8-15% to the premium. Full evidence package brings premium to the SAR 95K target. Without it, indicative quote received from Marsh is SAR 165K — a SAR 70K annual penalty for incomplete security documentation.

### 3.3 Coverage exclusions to negotiate

- **War exclusion** — Push for cyber-war carve-back; nation-state attribution should not auto-exclude.
- **Voluntary parting** — Limit to gross negligence rather than any voluntary disclosure.
- **Bodily injury** — Carve-back for automotive recommendation injury (see Section 4 E&O overlap).
- **Cryptocurrency** — Ensure ransomware crypto payment is covered when made under duress.

### 3.4 PDPL fine insurability question

Saudi law is silent on whether regulatory fines may be insured. SAMA has not issued explicit prohibition. Lloyd's market binds PDPL fine coverage subject to "where insurable by law" clauses. SalisAuto's broker brief includes obtaining counsel opinion from Al Tamimi & Co confirming or qualifying insurability before bind date.

---

## 4. Technology E&O / Professional Indemnity

Tech E&O is the second Critical gap. SalisAuto's AI-generated repair recommendations create a novel liability vector: if the recommendation is followed and produces vehicle damage or driver injury, the company faces professional-services tort liability uncapped by general commercial law.

### 4.1 Coverage scope

| Component | Description |
|---|---|
| Wrongful act | Negligent rendering of professional services including AI recommendations |
| Errors & omissions | Bugs, defects, integration failures causing client loss |
| Intellectual property infringement | Third-party IP claims (overlaps with Cyber media) |
| Breach of warranty | SLA breach claims (cyber primary, E&O drop-down) |
| Failure to deliver | Implementation project failure |

### 4.2 The "AI recommendation" liability stack

SalisAuto's E&O exposure has three loss scenarios modeled:

**Scenario A — Vehicle damage from incorrect part recommendation.** AI recommends incompatible filter; technician installs; engine damage. Expected loss range SAR 15K–250K per incident. Frequency: estimated 1 every 800,000 recommendations at current accuracy. Annual ALE: SAR 38K.

**Scenario B — Safety incident from missed defect.** AI fails to flag brake-pad wear in inspection assistance; subsequent accident. Severity escalates dramatically — potentially > SAR 2M per incident if bodily injury. Frequency: estimated 1 every 5M inspections. Annual ALE: SAR 24K but tail risk dominates.

**Scenario C — Class-action style claim.** Systematic recommendation defect affects thousands of customers (e.g., wrong oil viscosity batch). 99.7th percentile loss: SAR 6M+. Annual ALE: SAR 9K but binary outcome.

Aggregate annual ALE across E&O scenarios: SAR 71K. Premium of SAR 65K against SAR 5M limit is therefore at-rate.

### 4.3 The retro date question

Tech E&O is written on claims-made basis. Retro date should be set to company founding date (2024) to cover all historical activity. Each year without coverage adds an uninsured tail. Cost differential between 2-year and 5-year retro is approximately SAR 8K/yr, recommended to accept.

### 4.4 Defense costs inside or outside limits

Strongly negotiate defense costs OUTSIDE limits. With Saudi court timelines averaging 14 months and complex tech cases requiring expert witnesses, defense costs alone could consume SAR 800K — eroding the indemnity limit by 16%. Defense-outside-limits typically adds 12% to premium; recommend acceptance.

---

## 5. Directors & Officers (D&O) Coverage

D&O is the personal-liability protection for the Founder, Board members (including investor-nominated directors post-Series A), and senior officers. Without D&O, qualified independent directors will not join — making it a Series A precondition.

### 5.1 Side A/B/C structure

| Side | Covers | Why it matters for SalisAuto |
|---|---|---|
| Side A | Direct payment to individual directors when company can't indemnify (bankruptcy) | Protects individuals if SalisAuto insolvent |
| Side B | Reimburses company for indemnification it pays to directors | Protects balance sheet from indemnification costs |
| Side C | Direct payment to company for securities claims | Important post-Series A with preferred-stock holders |

### 5.2 Key clauses for Saudi context

- **Severability** — One director's misconduct should not void coverage for innocent co-directors.
- **Shareholder derivative coverage** — Expected in seed/Series A round.
- **Investigation costs** — Cover SAMA / CMA investigation defense (not just trial).
- **Outside directorships** — If founder sits on partner-company boards, extend coverage.
- **PDPL / regulatory** — Same insurability carve-out as cyber.

### 5.3 D&O premium drivers

| Driver | Effect | SalisAuto status |
|---|---|---|
| Revenue size | + with revenue | Small (favorable) |
| Public/private | Public 5-8x premium | Private (favorable) |
| Industry — tech | Higher than industrial | Tech (modest unfavorable) |
| Jurisdiction risk | KSA moderate, US/EU high | KSA-only (favorable) |
| Prior claims | History increases | None (favorable) |
| Financial health | Cash + runway lengthens | 14 months runway (acceptable) |

Indicative premium SAR 45K for SAR 5M limit. Recommend bind concurrent with Series A close (broker to commit 60-day quote validity from term sheet signing).

---

## 6. Business Interruption, Property, Crime, EPLI

### 6.1 Business Interruption (BI)

Covers lost revenue and continuing fixed costs during covered-peril outage. For SalisAuto, the primary BI trigger is dependent BI — outage at AWS, OpenAI, or Stripe causing SalisAuto outage. Traditional property-based BI is small (no factory floor); dependent BI is the key feature.

| Coverage element | Target value |
|---|---:|
| Indemnity period | 12 months |
| Waiting period | 90 days for dependent BI, 24h for own-cause |
| Sub-limit dependent BI | SAR 1,500,000 |
| Sub-limit extra expense | SAR 500,000 |
| Sub-limit forensic accounting | SAR 100,000 |

### 6.2 Property & Equipment

Existing policy covers SalisAuto office equipment, laptops, server hardware. Current limit SAR 500K replacement value appropriate. No upgrade required this cycle.

### 6.3 Crime / Fidelity / Computer Fraud

Covers employee theft, third-party fraud, computer-funds-transfer fraud, social engineering fraud (CEO impersonation wire fraud is a known Saudi pattern). Coverage of social-engineering sub-limit is the negotiation focus — many policies sublimit social engineering at SAR 100-250K versus full limits for traditional theft.

| Coverage element | Target value |
|---|---:|
| Employee theft | 2,000,000 |
| Computer fraud | 2,000,000 |
| Funds transfer fraud | 2,000,000 |
| Social engineering | 1,000,000 (sublimit) |
| Forgery / counterfeit | 1,000,000 |

### 6.4 Employment Practices Liability (EPLI)

Covers wrongful termination, discrimination, harassment claims. With Saudization quotas and a multi-national workforce, EPLI exposure is non-trivial. KSA-specific clauses: Saudi Labor Law compliance disputes, GOSI determinations, sponsorship transfer disputes.

---

## 7. Broker Selection and Management

### 7.1 Broker selection rubric (100-point scoring)

| Criterion | Weight | Marsh KSA | Aon ME | Local Broker |
|---|---:|---:|---:|---:|
| KSA market presence | 15 | 14 | 14 | 15 |
| Tech / cyber specialty | 20 | 18 | 19 | 10 |
| Carrier panel breadth | 15 | 14 | 13 | 11 |
| Claims advocacy track record | 15 | 13 | 14 | 11 |
| Reporting infrastructure | 10 | 9 | 9 | 6 |
| Fee transparency | 10 | 8 | 8 | 9 |
| Account team seniority | 10 | 9 | 8 | 7 |
| Cultural fit | 5 | 4 | 4 | 5 |
| **Total** | **100** | **89** | **89** | **74** |

Marsh and Aon tied at 89; Marsh selected on basis of named cyber lead (15-year KSA tenure) and stronger SAMA regulatory access.

### 7.2 Broker engagement model

- Quarterly business reviews (QBR)
- 60-day pre-renewal kickoff
- Real-time claims notification protocol
- Annual market update presentation to Audit Committee
- Independent broker benchmark every 3 years (avoid stagnation)

### 7.3 Fee versus commission disclosure

Saudi market norm is commission-based broker compensation (typically 12-18% of premium). For programs > SAR 200K/yr, negotiate fee-based with commission rebate — typically saves 4-7% net premium. Marsh agreed to fee-based at SAR 35K flat + premium rebate; net annual saving SAR 12K.

---

## 8. Premium Modeling and Allocation

### 8.1 Premium-to-revenue ratio benchmark

| Stage | Typical SaaS P:R ratio | SalisAuto target |
|---|---:|---:|
| Seed | 0.8 - 1.5% | n/a |
| Series A | 1.5 - 2.5% | 2.4% |
| Series B | 2.0 - 3.0% | tba |
| Series C+ | 1.5 - 2.5% (scale efficiency) | tba |

SalisAuto's 2.4% sits at upper-mid of the band, justified by AI-recommendation risk premium and Saudi market risk loading.

### 8.2 Internal allocation by cost center

For management accounting, premium is allocated as follows:

| Policy | Allocated to | Rationale |
|---|---|---|
| Cyber | Engineering 60%, G&A 40% | Driven by tech architecture |
| Tech E&O | Product 70%, G&A 30% | Driven by AI feature shipping |
| D&O | G&A 100% | Corporate governance overhead |
| BI | All revenue cost centers pro-rata | Revenue protection |
| Property | G&A 100% | Facilities |
| Crime / EPLI | G&A 100% | People & process |

### 8.3 FAIR-anchored coverage adequacy

| Policy | 95th percentile single loss (SAR) | Target limit (SAR) | Adequacy |
|---|---:|---:|---|
| Cyber | 4,100,000 | 5,000,000 per event / 10M agg | Adequate |
| Tech E&O | 2,800,000 | 5,000,000 | Adequate |
| D&O | 3,500,000 | 5,000,000 | Adequate |
| BI | 1,900,000 | 3,000,000 | Adequate |

Each policy clears its 95th percentile loss with at least 15% headroom; portfolio aligned with risk appetite.

---

## 9. Annual Review Calendar and Renewal Playbook

### 9.1 12-month review calendar

| Month | Activity |
|---|---|
| -90 days | Renewal kickoff with broker, set objectives |
| -75 days | Update underwriting submission package |
| -60 days | Broker markets to carriers |
| -45 days | Receive indicative quotes, negotiation strategy session |
| -30 days | Final quotes, board approval if material change |
| -15 days | Bind orders issued |
| 0 | Policies inception |
| +30 days | Policy reviews verified, certificates distributed |
| +90 days | Q1 stewardship report |
| +180 days | Q2 stewardship + mid-year market update |
| +270 days | Q3 stewardship + benchmark review |

### 9.2 Material change triggers (interim review required)

- New geographic market (Egypt, UAE entry)
- New product category (insurance, financing)
- Series A / B / C close (D&O retro re-set)
- M&A activity
- Material breach (cyber re-underwriting)
- Headcount > 2x change
- Revenue > 2x change
- Senior management change

### 9.3 Renewal negotiation playbook (5 levers)

1. **Tenure leverage** — Always include 3-year incumbent loyalty discount request
2. **Loss-history leverage** — Clean-loss-record discount typically 5-15%
3. **Multi-policy bundling** — Same carrier across Cyber + E&O typically 8-12% discount
4. **Retention increase** — Self-insured retention up by 50% typically saves 10-15% premium
5. **Co-insurance offer** — Voluntarily co-insure 10% to signal alignment, save 8%

---

## 10. Use Cases

### Use Case 1 — Series A diligence insurance review (week 4 of diligence)
Investor counsel requests certificates of insurance for D&O, Cyber, Tech E&O. Founder pulls binders from shared drive; gap identified for Cyber and E&O. Broker provides 30-day binder commitment letter contingent on Series A close — closes diligence finding without delaying term sheet.

### Use Case 2 — Cyber claim notification (suspected OpenAI key compromise)
Anomalous-usage alert fires at 02:30. Founder on-call. Within 60 minutes, broker notified per policy notification clause. Forensic IR firm appointed under panel counsel. First-party costs (forensics, notification mailing, credit-monitoring purchase) covered with SAR 50K retention. Total claim ultimately SAR 380K, all reimbursed except retention.

### Use Case 3 — Wrongful-termination EPLI claim
Departing engineer files Saudi Labor Court action alleging discriminatory termination. EPLI policy assigns panel labor counsel; defends Labor Court process over 11 months; settles at SAR 180K. EPLI covers SAR 130K after SAR 50K retention. Without EPLI: full SAR 180K + SAR 95K defense costs on balance sheet.

### Use Case 4 — Quarterly broker stewardship review
Broker presents claims pipeline (0 open), benchmark report (premium 8% below GCC tech SaaS peer median), upcoming market hardening alert (Cyber +12% projected at renewal), Audit Committee Q&A. 45-minute session captured in board pack.

### Use Case 5 — Material change rebroke (Series A close)
Series A closes with 2 investor directors joining board. D&O policy reissued mid-term: limit raised SAR 5M → SAR 10M, retro date confirmed, securities-claim coverage activated. Pro-rata premium increase SAR 38K covered out of closing-cost budget.

---

## 11. Related Topics

- `theme_10_risk_management/00_enterprise_risk_framework.md` — overall risk strategy
- `theme_10_risk_management/01_cybersecurity_risk.md` — cyber coverage rationale
- `theme_10_risk_management/02_fraud_risk_deep_dive.md` — Crime policy linkage
- `theme_10_risk_management/03_insider_threat.md` — EPLI + Crime linkage
- `theme_11_audit_compliance_playbooks/*` — D&O regulatory defense triggers
- `theme_12_dr_bcp_tabletop/*` — BI claim activation

---

## 12. Sources & References

- COSO Enterprise Risk Management — Integrating with Strategy and Performance (2017)
- FAIR Institute — Open FAIR Body of Knowledge v3.0
- NAIC Insurance Glossary 2025
- Marsh Global Insurance Market Index Q1 2026 (GCC supplement)
- Aon Global Risk Management Survey 2025
- SAMA Insurance Implementing Regulation (2023)
- KSA Companies Law (Royal Decree M/3) — Director liability articles
- KSA Personal Data Protection Law (PDPL) — Articles 35-37 (penalties)
- Lloyd's Market Bulletin Y5439 — Cyber war exclusion language
- ISO 31000:2018 — Risk Management Guidelines

---

## 13. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 1, 2, 8 | Approve portfolio bind plan |
| Founder / CEO | All | Sign binders, executive sponsor |
| CFO (post-Series A) | 2, 7, 8 | Own program, broker QBRs |
| General Counsel | 3, 4, 5 | Negotiate exclusions, review wording |
| Broker of record | 7, 9 | Execute renewal cadence |
| Series A investors | 5, 8 | Confirm D&O activation |
| Enterprise customers | 2, 4 | Receive certificates as procurement evidence |
| SAMA | 3 (PDPL insurability) | Regulator awareness |

---

*End of Insurance Program Design Deep Dive.*
