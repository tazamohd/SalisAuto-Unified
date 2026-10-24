# Remote Work Compliance — Cross-Border Tax, Labour, and PE Risk

## Executive Summary

SalisAuto employs ~250 people across three legal-resident populations (KSA, Egypt, Pakistan) and tolerates a fourth: employees who reside in one jurisdiction but quietly work for sustained periods in another. The most common pattern is a Saudi-payrolled engineer who spends three months a year in Cairo with family, or a Riyadh-based expat Egyptian who works extended periods from Alexandria. In aggregate, these arrangements have created exposure across four risk surfaces: corporate tax (permanent establishment risk in the work-from country), individual income tax (personal residency triggers in the work-from country), labour law (entitlements, social insurance, and termination rights of the work-from country attaching to the employee), and immigration (visa and work-permit violations). This document codifies the SalisAuto remote-work compliance policy: who is allowed to work from where for how long, what documentation is required, what triggers escalation to outside counsel, and what we will not authorize. The target outcome: zero PE crystallization events, zero individual tax surprises requiring SalisAuto support, and a documented register of every cross-border work arrangement updated quarterly.

## Table of Contents

1. The Risk Landscape — Four Surfaces
2. Default Policy by Employee Population
3. Day-Count Rules and Triggers
4. Permanent Establishment Risk Management
5. Individual Tax Residency and Income Tax
6. Social Insurance, Benefits, and Labour Law
7. Immigration and Work Permits
8. The Cross-Border Work Register
9. Approval Workflow and Documentation
10. Enforcement and Remediation
11. Use Cases
12. Related Topics, Sources, Audiences

---

## 1. The Risk Landscape — Four Surfaces

Remote work across borders is not a single risk. It is four distinct risk categories with different triggers, owners, and remediation paths. Conflating them is the source of most of the bad advice on the topic.

```
                    The Four Surfaces
─────────────────────────────────────────────────────────────
 1. Corporate tax        Risk that the employee's work
    (Permanent           creates a taxable presence for
    Establishment, PE)   SalisAuto in the work-from country.
                         Trigger: dependent agent, fixed
                         place of business, project-specific
                         services exceeding threshold days.
                         Owner: CFO + outside counsel.

 2. Individual tax       Risk that the employee personally
    (income, residency)  becomes taxable in the work-from
                         country, with employer withholding
                         obligations.
                         Trigger: typically 183 days, but
                         many countries assert sooner.
                         Owner: Employee + Head of People.

 3. Labour law           Risk that work-from country labour
                         protections attach to the employee
                         (minimum entitlements, social
                         insurance, termination protections).
                         Trigger: jurisdictional, fact-based.
                         Owner: Head of People + counsel.

 4. Immigration          Risk that the employee is working
                         on a tourist or visit visa, in
                         violation of work-permit laws.
                         Trigger: immediate upon working
                         under the wrong visa class.
                         Owner: Employee + People Ops.
─────────────────────────────────────────────────────────────
```

Each surface has its own day-count, its own facts-and-circumstances test, its own remediation. The policy below addresses each independently.

---

## 2. Default Policy by Employee Population

The starting position by population:

| Population | Default permission | Comment |
|---|---|---|
| KSA-payrolled, Saudi nationals | Up to 14 days/quarter outside KSA | Standard annual-leave travel pattern; no special approval. |
| KSA-payrolled, KSA-resident expats | Up to 14 days/quarter outside KSA, of which max 14 days in home country | Anything beyond requires written approval. |
| KSA-payrolled, residing in Lahore (remote) | KSA work only via short visits up to 30 days/year on visit visa | Detailed in § 7. |
| Egypt-payrolled, Egypt-resident | Up to 14 days/quarter outside Egypt | Standard. |
| Egypt-payrolled, working from KSA | Not permitted without temporary work permit | KSA work permits are sponsor-tied. |
| Cross-border "stretches" (e.g., KSA employee assigned to Egypt project for 8 weeks) | Permitted with documented assignment letter | See § 6. |

**Three blanket prohibitions:**

1. **Working from Israel, Iran, or any OFAC-sanctioned jurisdiction.** Absolute prohibition. Termination event.
2. **Working from jurisdictions where SalisAuto has no legal presence and no Employer of Record (EoR), for more than 30 days in any rolling 12-month period.** This is the PE trigger we cannot reverse cheaply.
3. **Working from a jurisdiction while on a tourist or visit visa, for any role with regular customer-facing or revenue-generating activity.** Tourism visas universally prohibit gainful employment.

---

## 3. Day-Count Rules and Triggers

Day-counts are the operational language of cross-border compliance. Five day-count thresholds drive different consequences:

| Threshold | Trigger | Consequence |
|---|---|---|
| 14 days/quarter | Personal travel allowance | None — fully permitted within population defaults. |
| 30 days in any rolling 12-month period in a non-payroll country | Cross-border work register entry required | Logged in the register; reviewed by People Ops. |
| 60 days in any rolling 12-month period | CFO + outside counsel notification | Tax memo refresh; PE analysis. |
| 90 days in any rolling 12-month period | Heightened review | Strong presumption against further days; alternative arrangements explored (e.g., EoR conversion). |
| 183 days in a calendar year | Personal tax-residency presumption in most jurisdictions | Employee receives tax-residency advisory; may trigger tax-equalization arrangement. |

**How we count days:**

- A "day" is any calendar day on which the employee performs work-related activities (email, calls, code, meetings) from the work-from country, regardless of duration.
- Travel-in and travel-out days count if any work is performed.
- Pure annual leave days do not count, even if the employee is in the country.
- Days are counted rolling 12 months, not calendar year, for PE and labour analyses; calendar year for personal tax-residency analyses (where local law specifies).
- The employee is responsible for keeping a personal day-log. People Ops audits annually.

**The 60-day trigger** is the most important. Many jurisdictions assert a PE risk around the 60-day mark of project-specific services or dependent-agent activities; the OECD model convention's 183-day rule is widely overridden by domestic law.

---

## 4. Permanent Establishment Risk Management

Permanent Establishment (PE) is the corporate-tax risk that an employee's activities in a foreign country create a taxable presence for SalisAuto, triggering corporate income tax filing, payroll registration, VAT/GST registration, and ongoing compliance obligations in that country.

**Three PE triggers we monitor:**

1. **Fixed place of business.** The employee uses a SalisAuto-named office, co-working desk leased in SalisAuto's name, or operates from a fixed location identified with SalisAuto. Even a home office that is the employee's primary business location can qualify in some jurisdictions.

2. **Dependent agent.** The employee has, and habitually exercises, authority to conclude contracts in the name of SalisAuto. Sales and BD roles are the highest-risk; engineering and support roles are lower-risk but not zero.

3. **Services PE.** The employee provides services on a project that exceeds a threshold (typically 183 days in 12 months under OECD convention; some bilateral treaties have shorter thresholds).

**Our mitigation principles:**

- **No employee outside their primary jurisdiction may negotiate or sign contracts on behalf of SalisAuto.** Sales contracts in particular must route through Riyadh signatories.
- **No SalisAuto-named lease or co-working membership is taken in a non-presence country.** Employees may use coffee shops, personal home offices, or pay for their own co-working — but never with a SalisAuto-named billing relationship.
- **Cross-border project assignments are time-bounded and documented.** An Egypt employee assigned to a Saudi customer's project for 90 days carries an assignment letter scoped to the project end-date.
- **Annual PE risk review.** External tax counsel (Big-4 KSA + local-country counsel where needed) reviews the cross-border work register annually. Threshold for ad-hoc review: any 60-day trigger from § 3.

**What we will not do:**

- Allow indefinite remote work from a non-presence country (e.g., a SalisAuto-payrolled engineer permanently relocating to UAE without a KSA-UAE arrangement).
- Open new legal entities reactively because an employee has migrated.
- Use Employer of Record (EoR) arrangements as a permanent workaround for senior roles where the PE risk surfaces are highest.

**What we will do:**

- Use EoR (Deel, Remote.com, Velocity Global) for short-to-mid-term arrangements (3–18 months) for individual contributors where the work-from country has a developed EoR market and no managerial / contract-signing scope.
- Open a permanent local entity if and only if we want to grow a population in a country (e.g., the SLIS Egypt LLC for Cairo population).

---

## 5. Individual Tax Residency and Income Tax

Personal tax residency is the employee's risk, not SalisAuto's — but we have a duty of care to flag the risk early, and in some jurisdictions we have an employer-withholding obligation that crystallizes the moment an employee establishes residency.

**Why this matters at SalisAuto:**

- KSA has no personal income tax. A Saudi-payrolled employee who spends 6 months in Egypt may become Egyptian-tax-resident and face Egyptian personal income tax (0–25% progressive) on their KSA-paid salary. SalisAuto cannot pay it for them, but the employee will arrive at year-end with a tax bill they did not expect.
- A Pakistani national working from Lahore on a KSA payroll faces Pakistani income tax on global income (Pakistan is residence-based). The arrangement requires careful structuring and documentation.
- Cross-border movers between SalisAuto entities (KSA ↔ Egypt) have prior-year residency implications that affect their full-year tax position.

**Our approach:**

1. **Pre-move advisory.** Any employee planning ≥ 60 days in a non-payroll country in a 12-month period is required to consult with a SalisAuto-provided tax advisor before traveling. Cost: SalisAuto covers up to SAR 5,000 of advisory fees per employee per fiscal year.

2. **No tax equalization (default).** SalisAuto does not equalize personal income tax across jurisdictions. The employee bears their own personal tax cost.

3. **Tax equalization (exception, Director+ only).** For Director+ employees temporarily assigned to a higher-tax jurisdiction, a tax-equalization arrangement may be approved by CFO. Maximum 5 active equalizations at any time across the company.

4. **Withholding clarity.** People Ops works with payroll providers (Mihnati for KSA; Edara for Egypt) to confirm withholding obligations in source-and-destination scenarios. Where in doubt, withhold at source; the employee reconciles personally.

5. **Tax-year-end statement.** Every employee with ≥ 30 days of cross-border activity receives a tax-year-end statement summarizing days worked in each jurisdiction, with a recommendation to consult a personal tax advisor.

---

## 6. Social Insurance, Benefits, and Labour Law

The labour-law surface is the most insidious because it accumulates silently. A KSA-payrolled employee who works 5 months from Cairo may, on the facts, acquire Egyptian-labour-law protections (notice periods, severance, social-insurance entitlements) that SalisAuto did not contemplate.

**Three principles:**

**1. Employment contract jurisdiction is anchored to payroll.** A KSA-payrolled employee has a KSA employment contract subject to KSA Labour Law. We do not voluntarily attorn to another jurisdiction's labour law.

**2. Facts-and-circumstances overrides.** A court in the work-from country may, in a labour dispute, assert jurisdiction regardless of the contract's choice-of-law clause. The risk is highest when (a) the employee was hired while in that country, (b) the work is substantially performed in that country, (c) the employee has tax-residency in that country, or (d) the work has continued for years.

**3. Benefits gap.** A KSA-payrolled employee in Cairo for 6 months is registered with KSA GOSI but not with Egyptian social insurance. If a benefit-triggering event occurs (workplace injury, medical event, maternity leave), the employee may have neither KSA coverage (because they were not physically in KSA) nor Egyptian coverage (because they were not registered).

**Our mitigations:**

- **Short cross-border stretches (≤ 30 days): no action.** The employee's home-jurisdiction coverage is generally portable for short trips; travel insurance bridges medical gaps.
- **Medium stretches (30–90 days): top-up insurance.** SalisAuto provides international medical top-up insurance covering the trip, sourced via Bupa Global. Cost: SAR 1,800 per trip.
- **Long stretches (> 90 days) or recurring patterns: structured arrangement.** Either (a) a documented project-assignment letter with a tightly time-bounded scope, (b) a temporary transfer to the host-country entity (if present), or (c) an EoR arrangement.
- **Permanent cross-border situations: contractual restructure.** Move the employee onto a contract appropriate to their physical-presence jurisdiction. This may mean transferring from KSA payroll to SLIS Egypt LLC, or onboarding an EoR.

**KSA-specific note on End-of-Service Benefits (EOSB):**

KSA Labour Law mandates EOSB based on tenure. A KSA-payrolled employee who has spent material time outside KSA is still entitled to EOSB calculated on their full KSA service tenure. We do not pro-rate EOSB by physical presence. The accounting accrual is full.

**Egypt-specific note:**

Egyptian Labour Law (Law No. 12 of 2003 and amendments) protects employees who perform work in Egypt regardless of payroll source, particularly on notice and severance. A KSA-payrolled employee residing in Egypt for years may, on termination, have claims under Egyptian labour law. The mitigation is to restructure the arrangement before such claims can crystallize.

---

## 7. Immigration and Work Permits

Immigration is the most binary risk surface: either the employee has the right to work in the country they are working from, or they do not.

**KSA — Iqama and work permits:**

- KSA work is permitted only under a valid Iqama (residence permit) sponsored by a registered employer.
- A non-resident may visit KSA on a Visit Visa (Sharekni / business visit) for up to 90 days, but visit visas universally prohibit gainful employment.
- A Lahore-resident employee visiting Riyadh on a 2-week trip on a business-visit visa may attend meetings but may not "work" in the deeper sense. Our interpretation: attending meetings, customer events, and training is acceptable; sustained day-to-day work output is not.
- Iqama transfers between KSA employers go through the Qiwa portal (typically 5 working days).

**Egypt — work permits:**

- Egyptian nationals require no work permit.
- Non-Egyptians require a work permit issued by the Ministry of Manpower, tied to a sponsor.
- A KSA-resident employee visiting Cairo to support an Egyptian customer engagement for ≤ 30 days may do so on a tourist visa; sustained engagements require a work permit.

**Pakistan — for the Lahore population:**

- Pakistani nationals working in Pakistan require no permits.
- KSA-based employees visiting Lahore for collaboration are on visit visas; up to 90 days standard.

**UAE — the recurring scenario:**

A common pattern: KSA-resident expat employees with family in UAE. Working from UAE on a UAE residence visa (sponsored by a spouse) is grey-zone — the residence visa permits living but not necessarily working for a non-UAE employer. We treat UAE work as permitted for short visits (≤ 14 days per quarter) and require an EoR or local arrangement for anything longer.

**Enforcement:**

People Ops audits Iqama status quarterly. Any expiring Iqama within 90 days is flagged for renewal. Visa-violation discoveries trigger immediate cessation of work activities, consultation with immigration counsel, and remediation (correct visa class, repatriation, or local entity restructure).

---

## 8. The Cross-Border Work Register

The single operational artifact that makes this policy enforceable is the Cross-Border Work Register, maintained by People Ops in BambooHR's custom-fields module and reviewed quarterly by the Head of People.

**Register entry per employee:**

| Field | Example |
|---|---|
| Employee ID | E-1042 |
| Payroll jurisdiction | KSA (SLIS Saudi) |
| Primary residence | Riyadh, KSA |
| Visa / Iqama status | Iqama valid through 2027-04-15 |
| Days outside payroll jurisdiction (rolling 12 mo) | 47 days |
| Days in each non-payroll country | UAE 22, Egypt 18, Pakistan 7 |
| Most recent advisory date | 2025-09-12 (Egypt residency advisory) |
| Active assignment letters | Egypt customer project, 2025-11 to 2026-01 |
| Risk flag | None / Yellow (60-day approaching) / Red (90+ day exposure) |

**Quarterly review:**

- Head of People reviews all Yellow- and Red-flagged employees with the CFO and outside counsel.
- Pattern-level review: which countries are seeing the most cross-border days; which manager teams have the most cross-border work; what new policy adjustments are needed.

**Annual audit:**

- External audit by Big-4 tax practice in conjunction with the annual financial-statement audit.
- Register reconciled against payroll records, travel-expense records, and Iqama / visa stamping data.

---

## 9. Approval Workflow and Documentation

| Trigger | Approver | Required documentation |
|---|---|---|
| ≤ 14 days/quarter cross-border (annual leave pattern) | None (informational) | None |
| 15–30 days in a rolling 12 months in any single non-payroll country | Manager + People Ops | Cross-border work register entry |
| 31–60 days in a rolling 12 months | Head of People | Above + travel advisory completed |
| 61–90 days in a rolling 12 months | Head of People + CFO | Above + tax memo from external counsel |
| > 90 days | Head of People + CFO + General Counsel | Above + structural alternative (EoR / assignment letter / contract restructure) |
| Cross-entity move (KSA → Egypt, etc.) | HoP + CFO + GC | Full transfer documentation per `02_internal_mobility_program.md` § 7 |
| Permanent relocation to a non-presence country | CFO + CEO | EoR onboarding or termination of current contract |

The principle: as exposure grows, approver seniority grows. Employees do not face a maze of bureaucracy for normal travel; the system only activates as risk thresholds are crossed.

---

## 10. Enforcement and Remediation

Compliance discoveries fall into three categories:

**Category 1: Innocent oversight.** Employee did not realize they had exceeded a threshold; no contractual or tax events crystallized. Remediation: register update, advisory completed, threshold reset.

**Category 2: Material exposure.** A 100+ day exposure without prior approval. Remediation: tax memo, possible voluntary disclosure to host-country tax authority, restructuring of work arrangement, written record of incident. No employment consequence unless repeat.

**Category 3: Wilful violation.** Employee knowingly worked from a prohibited jurisdiction, or worked on a visa class prohibiting employment, or signed contracts in a non-presence country. Consequence: corrective action up to and including termination. Specific instances of OFAC-sanctioned jurisdiction work, contract-signing in non-presence countries, or fraud regarding location reporting are termination events.

**Self-disclosure incentive:** An employee who voluntarily discloses an exposure they have created (e.g., "I have been working from Egypt for 4 months and did not realize it was an issue") receives Category 1 treatment regardless of duration, provided they fully cooperate with remediation. Discovery via audit, by contrast, raises the category by one step.

---

## 11. Use Cases

1. **KSA engineer working three months from Cairo with family.** Day-count exceeds 60 in a rolling 12 months. Triggers tax memo. External counsel confirms PE risk is low for an individual engineer with no contract-signing scope, but Egyptian personal income tax may attach. Employee receives advisory; SalisAuto reimburses SAR 5,000 of advisory fees. Employee files Egyptian personal return. SalisAuto's exposure: zero corporate exposure, employee's personal cost ~SAR 12,000 in Egyptian tax. Outcome documented; arrangement made tighter for next year (max 60 days).

2. **Saudi-payrolled VP of Sales planning extended UAE stay.** Sales-role + 90+ days = high PE risk (dependent-agent + services PE). External counsel recommends one of three: (a) cap UAE days at 45 in a 12-month period and require all UAE customer-contract signing to route through Riyadh; (b) onboard via UAE EoR for the extended period; (c) decline the arrangement. CFO selects option (a). Documented in cross-border register, register flag changed to Yellow.

3. **Lahore-resident developer discovered to be working from Bahrain for 7 weeks.** Discovered via VPN logs by IT. No prior approval. People Ops triages: Bahrain has no SalisAuto presence; the employee was on a 30-day tourist visa, which expired with 3 weeks remaining; clear immigration violation. Employee directed to return to Lahore immediately. People Ops notifies counsel; counsel confirms Bahraini tax exposure is minimal but immigration violation is serious. Disciplinary action issued; employee returns; arrangement formalized into a documented 14-days-per-quarter Bahrain allowance for next year only.

---

## 12. Related Topics, Sources, Audiences

**Related:**

- `02_internal_mobility_program.md` § 7 — cross-geography moves.
- `08_remote_hybrid_policy.md` — general remote-work policy.
- `05_compensation_philosophy.md` — geographic comp differentials and equalization.
- `09_new_hire_onboarding.md` — visa and Iqama onboarding steps.
- `legal:vendor-check` and `legal:compliance-check` — cross-entity employment governance.

**Sources:**

- OECD Model Tax Convention on Income and Capital (2017, with 2025 commentary).
- KSA Labour Law (Royal Decree M/51 of 1426H) and 2024 amendments.
- Egyptian Labour Law No. 12 of 2003 with subsequent amendments.
- KSA Tax Authority (ZATCA) circulars on PE 2023–2025.
- Deloitte Middle East "Remote Work Tax Implications" 2025 paper.
- Mercer Global Mobility Survey 2025.
- SalisAuto external counsel memos (Latham & Watkins KSA, Matouk Bassiouny Egypt) 2024 and 2025.

**Audiences:**

- All employees (policy applies universally).
- People-managers (first line of awareness for team members planning travel).
- People Ops and Head of People (register owners).
- CFO and General Counsel (escalation and governance).
- External tax and immigration counsel.
