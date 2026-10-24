# Internal Mobility Program — Posting, Transfers, Career Moves

## Executive Summary

At 250 employees, SalisAuto is small enough that "talking to your manager" can theoretically substitute for a formal internal mobility process. It does not. Without a published process, internal moves become political: the well-networked engineer hears about the opening in Riyadh from a Slack DM; the high-potential CSM in Khobar does not, because no one in Riyadh thought to tell her. This document defines the Internal Mobility Program — the rules, postings, eligibility, transfer mechanics, and manager protocols that let internal candidates compete fairly for every opening. We commit to an internal-first posting window of 7 days before any external job advertisement goes live, define tenure and performance eligibility, lay out the "release process" that handles the awkward conversation between sending and receiving managers, and codify the Manager Skill-Loss Management protocol — what a sending manager is owed when their best person moves to another team. The target metric: 25% of all open requisitions filled by internal candidates by FY27, vs. an estimated 8% baseline today.

## Table of Contents

1. Why Internal Mobility Matters
2. Eligibility and the Tenure-Performance Gate
3. Internal Job Posting Mechanics
4. The Application and Interview Process
5. The Release Process — Sending and Receiving Managers
6. Manager Skill-Loss Management
7. Transfers Across Geographies and Entities
8. Lateral Moves, Promotions, and Career Pivots
9. Measurement and Governance
10. Anti-Patterns and Watch-Outs
11. Use Cases
12. Related Topics, Sources, Audiences

---

## 1. Why Internal Mobility Matters

Internal mobility is a force-multiplier across three SalisAuto goals:

**Retention.** Industry data consistently shows that employees who make an internal move stay 2.5–3.5x longer than those who do not. Our 2025 attrition exit interviews showed that "no growth path visible to me" was cited by 41% of regretted leavers — the single largest theme. An internal mobility program makes growth paths visible by definition.

**Saudization quality.** Hiring a Saudi national externally is expensive and slow (45–90 days from req to start). Promoting or moving a Saudi national internally is fast (10 days) and preserves Nitaqat headcount continuity. Internal mobility is one of the highest-leverage Saudization levers we have (see `02_saudization_hiring_strategy.md`).

**Speed of execution.** A new external hire takes ~90 days to reach 80% productivity. An internal mover with existing context (product, customers, culture, systems) reaches 80% productivity in ~30 days. For a Director-grade role, the 60-day delta is worth ~SAR 80K of accelerated impact.

Without a program, three failure modes dominate:

- The "tap-on-the-shoulder" pattern, where managers hand-pick internal candidates without a posting, denying others the chance to apply.
- The "blocking-manager" pattern, where a manager refuses to release a strong performer, who then leaves for an external offer within 6 months.
- The "internal-second-class" pattern, where internal candidates are interviewed perfunctorily as a formality before the external hire is made anyway.

The program below addresses all three.

```
Internal mobility flywheel
─────────────────────────────────────────────
                       Internal mover
                              │
                              ▼
                    Faster productivity
                              │
                              ▼
                  Stronger engagement signal
                              │
                              ▼
                 Lower attrition, more posts
                              │
                              ▼
                 More moves possible per year
                              │
                              ▼
                  (returns to top of flywheel)
```

---

## 2. Eligibility and the Tenure-Performance Gate

Not every employee can apply for every internal opening. We use a simple two-axis gate:

**Tenure gate:**

| Move type | Minimum tenure in current role |
|---|---|
| Lateral within same team / manager | 12 months |
| Lateral across teams | 18 months |
| Promotion (up one level) | 12 months at current level |
| Cross-function move (e.g., engineer → PM) | 24 months |
| Cross-geography move (Riyadh ↔ Khobar ↔ Lahore) | 18 months |

**Performance gate:**

The employee's last complete performance cycle must show a rating of "meets expectations" or above. If a performance-improvement plan is active, the employee is not eligible. If the prior cycle was rated "exceeds" or "strong exceeds," the tenure gate is shortened by 3 months.

**Override mechanism:**

A hiring manager and a sending manager can jointly request an override from the Head of People for an employee who has not met the tenure gate. Overrides are granted only in writing, with the rationale recorded. Maximum 10% of internal moves per quarter can be overrides; the cap prevents the override from becoming the new norm.

**Special cases:**

- New hires (< 6 months) are not eligible for any internal move. They are eligible to be considered for "stretch assignments" on other teams (≤ 20% of their time) but not for a transfer.
- Employees on visa-tied work permits who would require a separate visa transfer (e.g., expat moving from Lahore to Riyadh) are eligible but must factor the 30–60 day visa processing into start dates.
- Employees inside their probation period for a recent role change are not eligible until probation completes.

---

## 3. Internal Job Posting Mechanics

The single most important commitment: **every requisition is posted internally for at least 7 calendar days before any external advertising begins.**

**Posting flow:**

1. Hiring manager opens the requisition in Lever (see `01_hiring_playbook.md` § 2).
2. The recruiter publishes the role to the Internal Jobs Board (a dedicated Notion page mirrored to the company intranet).
3. Slack #internal-jobs channel receives an automated post.
4. A weekly Friday email digest goes to all employees with the open postings.
5. After 7 days, if no internal candidate has applied, or if the internal pipeline does not meet bar at recruiter screen, the role is posted externally.
6. If internal candidates apply, the role can still be posted externally in parallel — but internal candidates are interviewed first and given a decision before any external offer is extended.

**Posting content (identical to external):**

- Role title and level (career-ladder language).
- Reporting line.
- Location and remote eligibility.
- "Why this role exists" paragraph.
- Must-haves and nice-to-haves.
- Salary band (visible internally; in line with our band-transparent posture per `01_total_rewards_communication.md` § 6).
- Process and timeline.

**Exceptions to the 7-day internal-first rule (rare):**

- Critical-criticality replacements where a function is uncovered (e.g., the only Senior Compliance Engineer leaves and KSA personal data work is blocked). Head of People approval required and recorded.
- Roles where no plausible internal candidate exists at any level (e.g., a Chief Medical Officer for a healthcare initiative). External-only postings still announced internally so employees know the search is happening.

The 7-day window may seem to slow execution. In practice, it slows execution by 7 days; the offset is dramatically better internal-candidate experience and a measurable mobility rate.

---

## 4. The Application and Interview Process

Internal candidates apply through the same Lever portal as external candidates, with their internal employee ID. The application triggers an automatic notification to the candidate's current manager. **The notification is informational — it does not require approval to apply.**

Internal candidates run a modified interview loop:

| Round | External candidate | Internal candidate |
|---|---|---|
| Recruiter screen | 30 min | Replaced by a "fit conversation" with the TA Lead (15 min) |
| Hiring manager | 45 min | 45 min — same |
| Technical / craft | Same as external | Same — internal does not skip the rigour |
| Behavioural | Same as external | Same |
| Bar raiser | Same as external | Same |
| Reference checks | External references | Internal: 360 references from current manager, current peers, and one cross-functional partner |

**The 360 reference loop** is the most important difference. For internal candidates, we have rich context already inside the company. The HM or TA Lead conducts 30-minute conversations with:

- Current manager — performance, growth trajectory, areas where the move would be a stretch.
- 2 current peers — collaboration, conflict navigation, team dynamics.
- 1 cross-functional partner (PM, designer, sales — depending on the candidate's role) — execution quality, communication.

These are not perfunctory. They are structured per the same reference questions used externally (see `01_hiring_playbook.md` § 10), and they carry the same weight in the debrief.

**Internal candidate communication:**

- Application acknowledged within 24 hours.
- Status updates at minimum once per week.
- Decision communicated within 5 working days of debrief — never longer.
- If declined, the recruiter delivers the news verbally, with the HM available for follow-up within 48 hours.
- Declined internal candidates receive a documented development plan covering what would close the gap for a future move.

A declined internal candidate badly handled is worse than a declined external candidate. The external candidate goes home; the internal candidate continues working alongside the team that rejected them. The development conversation is mandatory.

---

## 5. The Release Process — Sending and Receiving Managers

The most operationally fraught moment in internal mobility is the conversation between the sending manager (currently losing a team member) and the receiving manager (gaining one). Done badly, these conversations become turf wars that poison cross-team relationships for quarters.

**Release protocol:**

1. **Application phase.** The employee applies. The sending manager is notified. The sending manager is **not** consulted before the application is accepted.
2. **Interview phase.** The sending manager is not consulted on whether the employee should be interviewed. (Veto power at this stage would chill applications.)
3. **Decision phase.** Before the offer is extended, the sending manager is consulted by the receiving manager in a structured 30-minute "release conversation," chaired by the TA Lead.
4. **Negotiation of timing.** The standard release window is 30 days from offer acceptance. The sending manager may request up to 60 days for critical-coverage reasons.
5. **Resolution.** Disagreements are escalated to the Head of People for a binding decision within 5 working days.

**Release conversation script:**

```
Sending manager opens (5 min):
  • Employee's current scope and projects in flight
  • Critical knowledge that needs transfer
  • Coverage plan during transition

Receiving manager responds (5 min):
  • Why this person, why now
  • Start-date needs
  • Onboarding plan

Joint (15 min):
  • Negotiate release date (30 / 45 / 60 days)
  • Identify hand-over priorities
  • Identify backfill timeline for sending team

TA Lead documents (5 min):
  • Release date, hand-over scope, backfill commitment
```

**The "no-block" principle:**

A sending manager may not refuse to release an eligible employee. They may negotiate timing. They may flag concerns to the Head of People. They may not say "no." This is the single most important cultural rail in the program; without it, the whole system collapses into "manager controls career."

In return for the no-block principle, sending managers receive:

- Priority backfill (their req goes to top of the recruiter's queue).
- A "mobility credit" — a tracked statistic showing managers who release talent. Mobility-credit-rich managers are flagged for future promotion-readiness conversations as evidence of growing a team that develops people.
- Documented hand-over support from the TA Lead's coordination.

---

## 6. Manager Skill-Loss Management

When a strong performer moves teams, the sending team experiences real productivity loss. We address it explicitly rather than pretending it does not exist.

**The skill-loss audit (sending team):**

Within 5 days of the release conversation, the sending manager completes a one-page skill-loss audit:

| Skill area | Current depth | Post-departure depth | Mitigation |
|---|---|---|---|
| Saudi PDPL compliance | 2 (mover) + 1 (junior) | 1 (junior) | External contractor for 90 days + senior re-skill |
| Customer escalation handling | 3 strong | 2 strong | Promote one IC to lead escalations |
| Lead PR reviewer | 1 (mover) | 0 | Cross-team rotation from sister team |
| Domain context on customer X | 1 (mover) | 0 | Documented hand-over + intro calls with new owner |

The audit is reviewed jointly with the Head of People. Mitigations are tracked as a 90-day action plan with weekly check-ins.

**Backfill prioritization:**

The sending manager's backfill requisition is treated as a priority-1 search, with TA Lead daily attention and elevated time-to-fill targets (target 30 days vs. standard 45). If the backfill cannot be hired within 60 days, the Head of People convenes a coverage discussion — possible options include an external contractor, a temporary loan from another team, or a re-prioritization of the team's roadmap.

**The "trade" — rare but available:**

Occasionally, two managers can negotiate a trade — manager A releases an employee to manager B, in exchange for manager B releasing a different employee to manager A. The Head of People reviews trades to ensure they are net-positive for the involved employees (not just convenient for the managers); trades initiated for manager convenience but not aligned with employee preference are rejected.

**Manager performance — losing talent is not a negative signal:**

We explicitly recognize that managers who consistently grow people who move on are doing the company a service. Manager scorecards (see `05_employee_engagement_measurement.md` § 6) include a "talent export" metric that is a positive signal at calibration.

---

## 7. Transfers Across Geographies and Entities

SalisAuto operates two primary legal entities: SLIS Saudi (Riyadh + Khobar offices, KSA labour law) and SLIS Egypt LLC (Cairo office, Egyptian labour law). Lahore operates as a third location under the Saudi entity through a remote-work agreement (see `03_remote_work_compliance.md`).

**Inter-office moves within KSA (Riyadh ↔ Khobar):**

- Standard release process applies.
- 60-day relocation window.
- Relocation package: SAR 25,000 (single) / SAR 40,000 (family), plus 30 days of corporate-housing.
- Iqama sponsorship transfer triggered through Qiwa portal — usually 5 working days.
- School-year considerations honored: if a family has school-age children, transfer effective dates can be moved up to a school-year boundary.

**Cross-entity moves (KSA ↔ Egypt):**

- Significantly more complex. Treated as a resign-and-rehire at the legal level — Saudi exit visa or final settlement, Egyptian onboarding, GOSI cancellation, new social insurance enrollment.
- Tenure for SalisAuto purposes is preserved — equity vesting continues uninterrupted, accrued leave transfers, performance history transfers.
- Compensation re-pegged to local market band, with a "no-loss" floor: gross take-home pay must not decrease (accounting for cost-of-living and tax differential).
- Minimum 60-day transition window; often longer for senior roles.
- Legal review (see `legal:vendor-check`-style governance for cross-border employment) required for every cross-entity move.

**Cross-jurisdiction stretches and short-term assignments:**

A KSA-based employee assigned to support an Egypt project for 8 weeks is a "stretch assignment," not a transfer. The employee remains under their original employment contract. Permanent establishment risk is monitored (see `03_remote_work_compliance.md` § 5).

---

## 8. Lateral Moves, Promotions, and Career Pivots

Three flavors of internal mobility:

**Lateral moves (same level, different team or function):**

The most common type. An L4 engineer on the Compliance team moves to an L4 engineer role on the Platform team. No comp change. No title change. New manager, new scope. This is the foundation of internal mobility — the most fluid, lowest-stakes, highest-frequency move.

**Promotions through posting:**

An L3 PM applies for an L4 PM opening on another team. If they win the role, the move is a promotion with full comp adjustment (see `05_compensation_philosophy.md`). Promotions through posting are common when the internal candidate has the skills but not the open headcount on their own team.

**Career pivots (cross-function):**

The hardest and most career-defining moves. An L4 engineer becomes an L3 PM (one-level demotion to recognize the discipline reset). A senior CSM moves to product. A finance analyst moves to BizOps. We support these moves with:

- A 30-day "exploration" period before formal application — coffee chats, ride-alongs, a small project.
- Reduced tenure gate (18 months vs. 24, per § 2) if the receiving manager and sending manager both sponsor.
- A 6-month structured development plan from the receiving manager.
- Comp protection: in a one-level demotion, base salary does not decrease, but bonus target and equity grant adjust to the new role.

Career pivots are rare (3–5 per year) but disproportionately retention-positive. The employee who successfully pivots tends to stay 5+ years.

---

## 9. Measurement and Governance

| Metric | Target | Owner | Source |
|---|---|---|---|
| Internal-fill rate (% of reqs filled internally) | 25% by FY27 | TA Lead | Lever |
| Internal-application rate (applications per opening) | 1.5 per req on average | TA Lead | Lever |
| Internal-mover 12-month retention | ≥ 90% | Head of People | BambooHR |
| Time from internal application to decision | ≤ 25 days | TA Lead | Lever |
| Manager-export count (talent released per FY) | Tracked, not targeted | Head of People | BambooHR |
| Override rate (tenure-gate overrides) | ≤ 10% of moves per quarter | Head of People | Lever |

**Governance cadence:**

- Monthly: TA Lead reviews internal pipeline metrics with the Head of People.
- Quarterly: Internal mobility report to the leadership team — moves completed, manager-export leaders, blocked-move escalations.
- Annually: Full program review including employee survey (Lattice; see `05_employee_engagement_measurement.md`) on "I have a clear growth path inside SalisAuto" question.

---

## 10. Anti-Patterns and Watch-Outs

- **Internal-as-formality.** Posting internally for 7 days while the recruiter is already actively interviewing external candidates. Catches: published time-stamps on external job ads, employee complaints. Prevention: external sourcing does not start until day 8.
- **Manager-as-gatekeeper.** A manager who indicates verbally that "you should not apply" or "I'd never release you." Catches: skip-level conversations, anonymous feedback. Prevention: explicit no-block training, escalation channel to Head of People.
- **Internal candidates lowered bar.** Treating an internal candidate as a sure thing and lowering the rubric. Result: a mismatched internal move that fails within 6 months. Prevention: the bar raiser is mandatory for internal loops.
- **Decisions delivered by email.** Declined internal candidate gets a cold automated rejection. Result: the candidate disengages permanently. Prevention: verbal-first delivery by HM within 5 days.
- **No backfill commitment.** Sending manager releases the employee, then the backfill takes 90+ days, sending manager's team is over-stretched. Prevention: backfill commitment recorded in release conversation, priority-1 search status, weekly Head-of-People check-ins until filled.
- **Equity / tenure resets.** Cross-entity moves accidentally trigger equity re-vesting because of payroll system confusion. Always validated by the Comp Analyst before close.

---

## 11. Use Cases

1. **L3 Engineer in Khobar applies for L4 Engineer on the Platform team in Riyadh.** Saudi national, 18 months at current level, last cycle rated "exceeds." Eligible. Applies through Lever. Sending manager notified. 30-day release conversation held. Loop run within 18 days. Offered. Relocates Khobar → Riyadh on a 45-day timeline with relocation package. Backfill req opened priority-1 the day after release conversation. Internal mover starts in Riyadh on day 47.

2. **Senior CSM in Riyadh pivots to Product Management.** 3 years as CSM, deep SLIS-GMS knowledge, MBA-relevant credentials. After 30-day exploration shadow with the PM team, applies for an open L3 PM role (down from L4 CSM). Sending and receiving managers both sponsor; HoP approves the cross-function gate exception. Loop run with full PM rubric. Hired at L3 PM with base preserved and bonus / equity adjusted to PM band. 6-month structured development plan with the new manager.

3. **Compliance Engineer L4 declines a release.** Sending manager attempts to block release of the only PDPL-fluent engineer to a new opening on the Customer Data Platform team. Escalated to Head of People within 24 hours. HoP enforces the no-block principle. Release happens, with a 60-day extended transition and an external contractor onboarded to bridge PDPL coverage for 90 days. Backfill hired in 38 days.

---

## 12. Related Topics, Sources, Audiences

**Related:**

- `01_hiring_playbook.md` — external hiring process, interview rubrics, debrief.
- `04_career_ladder.md` — level definitions referenced in tenure gates and posting language.
- `05_compensation_philosophy.md` — comp adjustments for moves and promotions.
- `04_succession_planning.md` — internal mobility as a feeder for succession.
- `02_saudization_hiring_strategy.md` — internal moves as a Saudization preservation lever.

**Sources:**

- LinkedIn Workplace Learning Report 2025 — internal mobility and retention correlation.
- Gartner ReimagineHR 2024 — talent-marketplace platforms benchmarks.
- Mercer KSA Talent Trends 2025.
- SalisAuto 2025 exit interview analysis.
- Lattice customer benchmarks on internal-fill rate (private, shared with permission).

**Audiences:**

- All employees (eligible applicants).
- People-managers (sending and receiving).
- TA Lead and Recruiters (process owners).
- Head of People and COO (governance owners).
- Leadership team (quarterly readout consumers).
