# Theme 9 — HR Talent Strategy & People Operations: Theme Overview

## Executive Summary

Theme 9 documents the **internal People function** of SalisAuto / SLIS-GMS — the way the company recruits, develops, rewards, and offboards its own employees — as distinct from the HR product module that SalisAuto sells to garage customers at `/hr-management`. The two are easily confused: both deal with staff lifecycles, both reference GOSI and Iqama, both surface payroll, leave, and performance reviews. But one is product (a multi-tenant SaaS feature serving 70 demo staff across 24 roles in two demo garages) and the other is operations (how we manage approximately 65–80 SalisAuto employees across Riyadh, Khobar, and a small Lahore engineering pod). Theme 9 is the operational side.

The eleven documents in this theme describe SalisAuto's hiring playbook, Saudization strategy under Nitaqat Platinum, performance management cycle anchored on quarterly check-ins plus annual review, engineering and product career ladders E1–E7 / P1–P6, compensation philosophy benchmarked against Mercer and Radford KSA, mental health and wellbeing programs adapted for KSA cultural context, DEI under realistic Gulf constraints, hybrid policy with a 3-2 in-office default, structured onboarding through 90-day plans with buddy assignments, and leadership development from first-time manager training through executive coaching. A discovery file captures 18 additional opportunities ranging from internal mobility marketplaces through alumni networks to AI-assisted talent intelligence.

This overview sets context: what the People function is, why it matters at our stage, where SalisAuto sits on the maturity curve today, and how the theme integrates with adjacent themes (Saudi regulatory, founder/executive operating system, customer lifecycle, and process excellence).

## Table of Contents

1. The Two HRs — Product vs Function
2. Why People Is a Theme At All
3. The People Function Maturity Model
4. Where SalisAuto Sits Today
5. Operating Model and Org Design
6. Headcount Plan FY2026–FY2028
7. Theme Architecture (11 documents)
8. KPIs and Health Metrics
9. Adjacencies to Other Themes
10. Common Anti-Patterns We Avoid
11. Use Cases
12. Related Topics, Sources, Audiences

---

## 1. The Two HRs — Product vs Function

There is a recurring confusion at SalisAuto that needs to be settled at the top of this theme: the company has **two distinct HR surfaces**, and conflating them produces poor decisions.

The **HR product module** lives at `/hr-management` and is documented exhaustively in `_TOPIC_FULL/17_hr_management.md`. It is a multi-tenant SaaS feature shipped to every garage customer, seeded with 70 demonstration staff distributed across 24 professional roles in two demo garages. It owns leave workflows, Iqama renewal alerts, GOSI submission, payroll runs that post to the 5300 series in the chart of accounts, and end-of-service gratuity calculations against Saudi Labour Law Article 84. The HR Manager persona inside a customer garage uses this module daily. It is a piece of software we sell.

The **People function** — the subject of Theme 9 — is a tiny team inside SalisAuto Limited (Riyadh HQ) that manages the lifecycle of SalisAuto's own employees: the engineers building the platform, the sales reps closing garage owners, the customer success managers running the post-sale relationship, the implementation consultants in Khobar, the marketing pod in Riyadh, and the back-office finance, legal, and people staff. As of this writing (May 2026), SalisAuto employs roughly 72 people, of whom 41 are in KSA (Riyadh: 29, Khobar: 12) and 31 are remote or quasi-remote (Lahore engineering pod: 24, Dubai sales coverage: 4, Cairo content: 3). The People function is what makes this group hire well, perform well, get paid fairly, develop their careers, and stay healthy.

| Dimension | HR Product Module (`/hr-management`) | People Function (Theme 9) |
|---|---|---|
| Audience | Customer garages | SalisAuto employees |
| Owner | Product Manager — HR vertical | Head of People |
| Documented in | `17_hr_management.md` | This theme |
| Staff count | 70 demo + customer real | ~72 (May 2026) |
| Tech stack | SLIS-GMS itself + Qiwa, GOSI | BambooHR + Lever + Lattice + Carta |
| Compliance | Saudi Labour Law for clients | Saudi + Pakistan + UAE + Egypt |
| Budget owner | R&D and revenue | G&A (people line) |

Both rely on the same underlying Saudi compliance regime — Nitaqat, Mowarad, Qiwa portal, GOSI, HRDF (now called Doroob/HRDF), Wage Protection System, Article 84 EoSB — but they live in different organisational worlds.

When a document in this theme mentions "HR," it means the People function unless explicitly stated. When a document mentions "the HR module," it means the SaaS feature.

---

## 2. Why People Is a Theme At All

At ~72 people, SalisAuto has crossed a threshold. Below 50 people, founder-led hiring and informal one-on-ones cover most of what an HR function does. Between 50 and 150, the wheels fall off if there is no structured People function: hiring becomes random, levels become political, comp drifts, performance reviews become a once-a-year guilt ritual, and the founders end up doing five hours a week of HR firefighting instead of selling.

The theme exists because:

- **Hiring at velocity is the highest-leverage activity.** We plan to roughly double headcount over the next 24 months. A bad hire at level E5 costs us approximately SAR 600K in salary, six months of opportunity cost, and the morale tax on the team. A great hire compounds for years. Hiring needs a playbook.
- **Saudization is a regulated, scored game.** We sit in the Platinum band of Nitaqat under the IT services classification. Drop a band and we lose access to fast-track Iqama issuance, we cannot transfer expat staff between sponsors, and our enterprise customers (who screen vendors on Saudization) start asking pointed questions. Hiring Saudis is not virtue — it is licence-to-operate.
- **The career ladder is the spine of culture.** If engineers cannot see how to advance from E3 to E5, they leave. If a manager promotes a friend over a stronger IC, the team stops trusting the system. The ladder, the calibration sessions, and the promotion committee are how we keep the system trustworthy.
- **Comp benchmarking is the difference between retention and churn.** Riyadh's tech compensation has compressed by ~22% gap to Dubai over the past 24 months. If we anchor on yesterday's bands, we lose senior talent to Careem, Tabby, Foodics, and the PIF-backed entities. Mercer and Radford KSA benchmarks need refreshing twice a year.
- **Wellbeing is no longer optional.** The 2025 KSA Vision-aligned employer-of-choice metric explicitly measures wellbeing programs. Government tenders ask for it. Junior Saudi talent screens employers on it.

These five forces together make People a strategic theme, not an admin function.

---

## 3. The People Function Maturity Model

The literature distinguishes five maturity stages for the People function inside a tech company. We use a slightly compressed four-stage version internally.

```
┌─────────────────────────────────────────────────────────────────┐
│ STAGE 1 — FOUNDER-LED (0–20 employees)                          │
│ • CEO hires everyone, often informally                          │
│ • No HR system; spreadsheet of contracts                        │
│ • Comp set by gut, no bands                                     │
│ • No structured reviews                                         │
│ • Compliance via external PRO/payroll vendor                    │
├─────────────────────────────────────────────────────────────────┤
│ STAGE 2 — FIRST HR HIRE (20–60 employees)                       │
│ • One People Ops generalist hired                               │
│ • HRIS implemented (BambooHR or similar)                        │
│ • ATS implemented (Lever or Greenhouse)                         │
│ • Basic comp bands drafted                                      │
│ • Annual performance review                                     │
│ • Saudization tracked weekly                                    │
├─────────────────────────────────────────────────────────────────┤
│ STAGE 3 — PEOPLE TEAM (60–200 employees) ← SalisAuto today      │
│ • Head of People + 2–3 specialists                              │
│ • Recruiting, People Ops, L&D separated                         │
│ • Career ladders published                                      │
│ • Calibration sessions, promotion committee                     │
│ • EAP, wellbeing budget                                         │
│ • Quarterly check-ins + annual                                  │
│ • DEI metrics tracked                                           │
├─────────────────────────────────────────────────────────────────┤
│ STAGE 4 — CHRO ORG (200+ employees)                             │
│ • CHRO reporting to CEO                                         │
│ • Talent acquisition, Comp & Ben, L&D, HRBPs, People Ops         │
│ • Workday or SuccessFactors                                     │
│ • Workforce planning function                                   │
│ • Internal mobility, succession at scale                        │
└─────────────────────────────────────────────────────────────────┘
```

Each stage transition requires deliberate investment. The most common failure mode at SalisAuto's size is to skip Stage 3 — to remain at Stage 2 with one overworked People Ops generalist until the company is at 150 employees and the wheels are visibly off.

---

## 4. Where SalisAuto Sits Today

We sit at **Stage 3 early** — meaning we have just made the transition. The People team consists of:

- **Head of People** (Maha Al-Faraj, Riyadh, joined Q3 2025) — owns strategy, comp, executive coaching, and is the calibration session facilitator.
- **Senior People Ops Manager** (Riyadh) — owns HRIS, payroll coordination with Finance, GOSI/WPS, leave administration, onboarding logistics.
- **Talent Acquisition Lead** (Riyadh) — owns the requisition pipeline, the Lever ATS, university partnerships, and the recruiter-coordinator pair.
- **Recruiter** (Riyadh) — sources, screens, manages candidate experience.
- **Recruiting Coordinator** (Lahore, remote) — schedules, handles offers, manages reference checks.
- **L&D Specialist** (Riyadh, joined Q1 2026) — owns the leadership development program, the first-time manager curriculum, and the wellbeing budget.

Total People function: 6 people for ~72 employees = ratio of 1:12, which is heavy for our stage but appropriate given the heavy compliance load (Nitaqat reporting, Mowarad updates, four-country payroll). Industry benchmark for Stage 3 tech is 1:60 for People generalist headcount; we are intentionally over-invested because Saudi compliance complexity demands it and because the next 18 months of doubling headcount will absorb the slack.

**Maturity gaps we acknowledge:**

- No formal workforce planning function — done ad-hoc by the Head of People with the CFO.
- No HR Business Partner model — managers self-serve through the Head of People.
- Calibration sessions are still maturing — only one full cycle completed (Q1 2026).
- The career ladder for sales is still in draft.
- No formal internal mobility / job-posting marketplace.
- DEI reporting is manual.

These gaps are tracked in `99_discovered_additional_opportunities.md`.

---

## 5. Operating Model and Org Design

The Head of People reports to the COO (not the CEO) — a deliberate choice to keep the CEO focused on customer and capital. The COO reviews People metrics monthly in the COO operating review (see Theme 17, Founder/Executive).

```
                    CEO
                     │
            ┌────────┼─────────┬───────────┐
            │        │         │           │
           COO      CTO       CRO         CFO
            │
   ┌────────┼──────────┬───────────────┐
   │        │          │               │
 Head of  Head of   Head of Cust.   Head of Ops
 People   Marketing   Success       (Implementation)
   │
 People team (5 reports)
```

The People function uses a **shared services + light HRBP** model: Talent Acquisition, People Ops, and L&D are central; managers serve as their own first-line HRBP, with the Head of People as escalation point. We will move to a true HRBP model around 150 employees.

**Decision rights** are codified in a RACI in `04_career_ladder.md` for promotion decisions and `05_compensation_philosophy.md` for compensation decisions. The high-level RACI is:

| Decision | Responsible | Accountable | Consulted | Informed |
|---|---|---|---|---|
| Headcount approval | Function head | CFO | COO, Head of People | CEO |
| Hire decision (IC) | Hiring manager | Function head | Head of People, interview panel | — |
| Hire decision (Director+) | CEO | CEO | COO, Head of People, panel | Board |
| Promotion (IC) | Promotion committee | Head of People | Manager, skip-level | Employee |
| Comp band changes | Head of People | CFO | Function heads | Board |
| Termination (for cause) | Manager | Function head | Head of People, Legal | CEO |

---

## 6. Headcount Plan FY2026–FY2028

The headcount plan is the seed of every other People function activity. Below is the published plan as of May 2026, reviewed quarterly in the COO operating review.

| Function | May 2026 (actual) | EOY 2026 | EOY 2027 | EOY 2028 |
|---|---|---|---|---|
| Engineering (KSA + Lahore) | 32 | 42 | 60 | 78 |
| Product & Design | 6 | 9 | 14 | 20 |
| Sales | 8 | 14 | 24 | 36 |
| Customer Success | 5 | 9 | 16 | 24 |
| Implementation/Pro Services | 7 | 12 | 20 | 30 |
| Marketing | 4 | 6 | 9 | 12 |
| Finance & Legal | 3 | 4 | 6 | 9 |
| People | 6 | 7 | 10 | 14 |
| Operations / G&A | 1 | 2 | 3 | 4 |
| **Total** | **72** | **105** | **162** | **227** |
| Saudization % (KSA staff only) | 41% | 45% | 50% | 55% |
| Female % (overall) | 26% | 30% | 33% | 35% |

This plan drives the Talent Acquisition annual hiring plan (`01_hiring_playbook.md`), the Saudization roadmap (`02_saudization_hiring_strategy.md`), and the compensation budget envelope (`05_compensation_philosophy.md`).

---

## 7. Theme Architecture (11 Documents)

```
theme_09_hr_talent_strategy/
├── 00_theme_overview.md           ← you are here
├── 01_hiring_playbook.md          ← TA process, rubrics, interview loops
├── 02_saudization_hiring_strategy ← Nitaqat, universities, HRDF
├── 03_performance_management_cycle← quarterly + annual, calibration
├── 04_career_ladder.md            ← E1–E7, P1–P6, S1–S5
├── 05_compensation_philosophy.md  ← bands, equity, bonus, benchmarking
├── 06_mental_health_wellbeing.md  ← EAP, mental-health days, KSA context
├── 07_diversity_equity_inclusion  ← gender, nationality, age, measurable
├── 08_remote_hybrid_policy.md     ← 3-2 split, tax/legal, equipment
├── 09_new_hire_onboarding.md      ← Day 1, 30-60-90, buddy
├── 10_leadership_development.md   ← first-time mgr, succession, coaching
└── 99_discovered_additional_…    ← 18 expansion opportunities
```

Each document is independently complete and stands on its own; cross-references appear in the "Related Topics" section of each file.

---

## 8. KPIs and Health Metrics

The People function reports a fixed set of metrics monthly to the COO and quarterly to the board.

**Talent acquisition:**

- Time to fill (median days from req open to offer accepted), target ≤ 45 days.
- Offer acceptance rate, target ≥ 80%.
- Source mix (referral / inbound / outbound / agency), target referral ≥ 30%.
- Quality of hire (12-month retention × first-cycle performance rating), target ≥ 80%.

**Retention and engagement:**

- 12-month regretted attrition, target ≤ 8%.
- Engagement score (Lattice pulse), target ≥ 75.
- eNPS, target ≥ +30.
- Manager effectiveness score, target ≥ 4.0 / 5.

**Compliance:**

- Nitaqat band (Platinum required for IT services).
- Saudization % vs target.
- GOSI registration accuracy (zero defects).
- Iqama renewal on-time (zero overdue).
- WPS exception count (zero per month).

**Diversity:**

- Female % overall and by function.
- Nationality mix in engineering.
- Pay equity ratio (M/F, Saudi/expat) within ±3% target.

**Development:**

- % employees with current goals in Lattice, target ≥ 95%.
- % managers completed first-time manager program.
- Internal mobility rate, target ≥ 12% of openings.

---

## 9. Adjacencies to Other Themes

Theme 9 is most adjacent to:

- **Theme 1 — Saudi Regulatory.** Nitaqat, GOSI, Iqama, Mowarad, Wage Protection are documented in detail there. Theme 9 references them but does not redefine them.
- **Theme 14 — Process Excellence.** The People function consumes process methodology (RACI, value-stream maps, SOPs) from Theme 14.
- **Theme 17 — Founder/Executive.** The CEO and COO operating reviews consume People dashboards. Board reporting on people metrics is documented in Theme 17.
- **Theme 5 — Customer Lifecycle.** The CSM ladder, the Sales ladder, and the Implementation ladder all reference the customer-facing job families.
- **Theme 6 — Brand & Marketing.** Employer brand, careers site, social presence (LinkedIn especially) are co-owned with Marketing.

Theme 9 is **distinct from** but should not be confused with `_TOPIC_FULL/17_hr_management.md` (the product module) and `_TOPIC_FULL/13_the_24_roles.md` (the 24-role catalogue inside customer garages).

---

## 10. Common Anti-Patterns We Avoid

The literature on early-stage People functions is full of well-documented anti-patterns. We name them explicitly so we do not slide into them:

1. **"Hire fast, fire fast"** as an excuse for sloppy hiring. We hire deliberately and fire reluctantly (but cleanly when needed). The hidden cost of a bad hire is morale, not just salary.
2. **Comp-as-secret.** Bands are published internally. Refusing to share bands creates information asymmetry that benefits the company short-term and corrodes trust long-term.
3. **Performance review as the only feedback.** If a review surprises someone, the manager failed. Continuous feedback is the rule.
4. **Saudization as box-ticking.** Hiring under-qualified Saudis to hit a number is unfair to them, to the team, and to the company. We hire qualified Saudis and invest in those with potential.
5. **Mental health as benefits-bolt-on.** Wellbeing is integrated into manager training and operating rhythm, not just a paid EAP.
6. **DEI as quarterly slogan.** Measurable goals with named accountability. If a number does not move, we revisit the strategy, not the slogan.
7. **Remote-as-second-class.** Lahore engineers are not "remote staff," they are engineers. Same comp band (locality-adjusted), same career path, same promotion process.

---

## 11. Use Cases

1. **New COO orientation, June 2026.** Incoming COO reads `00_theme_overview.md` as a one-document orientation to where the People function sits, what shape it is in, where the gaps are, and what the headcount plan looks like for the next 24 months. Avoids three hours of catch-up meetings.

2. **Board pack appendix.** Q3 2026 board pack appendix uses Section 6 (Headcount Plan), Section 8 (KPIs), and the maturity model from Section 3 to give the board a one-pager on the People function. Eliminates a separate People board deck.

3. **Investor due diligence response.** Series B due diligence asks for "your People strategy." Theme 9 (eleven documents totalling ~46K words) is the answer.

4. **Internal manager onboarding.** Newly promoted manager reads the theme overview as the first 30 minutes of their first-time manager program (`10_leadership_development.md`), then drills into the four files most relevant to their daily work (hiring, performance, comp, career ladder).

5. **Annual planning kickoff.** Head of People uses Theme 9 as the spine of the FY2027 annual planning cycle: review the maturity model, identify the next stage transitions, draft the budget envelope.

---

## 12. Related Topics, Sources, Audiences

**Related topics:**

- `_TOPIC_FULL/17_hr_management.md` — the HR *product* module.
- `_TOPIC_FULL/13_the_24_roles.md` — the 24 customer-side roles.
- `_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/` — Nitaqat, GOSI, Iqama deep dives.
- `_TOPIC_EXPANSION_FULL/theme_17_founder_executive/` — operating reviews, board pack.
- `_TOPIC_EXPANSION_FULL/theme_14_process_excellence/` — RACI methodology.

**Sources:**

- Mercer Saudi Arabia Total Remuneration Survey, 2025 edition.
- Radford KSA Technology Compensation Database, Spring 2026 cut.
- Aon Hewitt KSA Engagement Benchmark, 2025.
- HRDF / Doroob program documentation (https://www.hrdf.org.sa/).
- Nitaqat Programme classification document, Ministry of Human Resources and Social Development.
- "First, Break All the Rules" (Buckingham & Coffman) — manager effectiveness framing.
- "Work Rules!" (Bock) — calibration and OKR framing adapted for our stage.
- "An Elegant Puzzle" (Larson) — engineering org design.

**Audiences:**

- **CEO and COO** — for org maturity and headcount plan context.
- **Head of People and the People team** — daily reference.
- **All managers at SalisAuto** — for orientation on the system they operate in.
- **Board** — quarterly People metrics and once-a-year deep dive.
- **Prospective investors** — Series B due diligence response.
- **Senior new hires (Director+)** — onboarding reading.
