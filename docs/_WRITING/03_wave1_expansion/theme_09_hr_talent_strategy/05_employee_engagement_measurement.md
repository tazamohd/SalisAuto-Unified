# Employee Engagement Measurement — Surveys, eNPS, Action, Manager Scorecards

## Executive Summary

Engagement at SalisAuto is measured because what is not measured cannot be managed, and what is measured but never acted upon is worse than nothing — it teaches employees that surveys are theatre. This document defines SalisAuto's engagement measurement program: the annual full-population engagement survey delivered via Lattice (with CultureAmp as a benchmark-only alternative under evaluation), the quarterly pulse surveys, the eNPS instrument, the manager scorecard derived from team-level results, the action-planning cadence that closes the loop, and the governance rails that prevent gaming. The program is anchored on a single non-negotiable principle: every survey result is communicated back to participants within 30 days, with at least one observable action taken on it within 90 days. The target metric: 80% participation in the annual survey, eNPS ≥ +30, manager-effectiveness composite ≥ 4.0/5.0, and 100% of teams with a published action plan within 60 days of survey close.

## Table of Contents

1. The Measurement Stack
2. The Annual Engagement Survey
3. Quarterly Pulses and eNPS
4. Lattice vs. CultureAmp — Tooling Decision
5. Manager Scorecards
6. Acting on Results — The 30/60/90 Closure
7. Anonymity, Confidentiality, and Gaming Resistance
8. Governance and Cadence
9. Use Cases
10. Anti-Patterns and Watch-Outs
11. Related Topics, Sources, Audiences

---

## 1. The Measurement Stack

SalisAuto's engagement measurement is a layered stack, not a single instrument:

```
Layer                Frequency       Instrument          Population
───────────────────────────────────────────────────────────────────
Always-on listening  Continuous     Slack signals,      All
                                    1:1 themes,
                                    skip-level notes
Real-time pulse      Monthly        2-question pulse    All
                                    (Lattice)
Quarterly pulse      Quarterly      10-question pulse   All
                                    + eNPS
Annual deep dive     Annually       50–60 question      All
                                    full survey
Lifecycle surveys    Event-driven   Onboarding (D30,    Specific cohorts
                                    D90), exit, mid-
                                    tenure, post-promo
Manager 360          Bi-annually    Multi-rater         People-managers
                                    feedback
Stay interviews      Ad-hoc         Structured 1:1      High-retention-
                                    by HoP              priority employees
```

Each layer serves a different purpose. Annual surveys give depth and benchmark-ability. Quarterly pulses catch trends. Monthly 2-question pulses keep the temperature visible. Lifecycle surveys capture moments. Stay interviews preserve relationships with people whose departure would hurt.

Together, the stack provides multiple data sources, so no single survey controls the narrative — and gaming any single layer is harder.

---

## 2. The Annual Engagement Survey

The flagship instrument. Run in October each year; results back to employees by mid-November; action plans in place by mid-December.

**Instrument design:**

- 55 questions across 8 themes (each 5–8 questions): Purpose, Manager, Team, Recognition, Growth, Wellbeing, Resources, Strategy.
- 5-point Likert scale (Strongly Disagree → Strongly Agree).
- 3 open-text questions: "What is one thing you would change?"; "What is one thing you love?"; "What is one thing you want leadership to know?"
- Demographic questions: tenure band, role family, location, manager (auto-filled from BambooHR).

**Theme-level question samples:**

| Theme | Sample question |
|---|---|
| Purpose | "I understand how my work contributes to SalisAuto's strategy." |
| Manager | "My manager gives me regular, specific feedback." |
| Team | "I trust my teammates to do high-quality work." |
| Recognition | "I am recognised when I do good work." |
| Growth | "I have a clear growth path inside SalisAuto." |
| Wellbeing | "I can sustain my current workload over the next 12 months." |
| Resources | "I have the tools and information I need to do my job well." |
| Strategy | "Senior leaders make decisions that are good for the long term." |

**Specific SalisAuto items:**

In addition to the standard themes, we include 6 items that map to known SalisAuto risk surfaces:

- "I understand my total compensation." (TR literacy — feeds `01_total_rewards_communication.md`.)
- "I see opportunities for internal moves at SalisAuto." (Internal mobility — feeds `02_internal_mobility_program.md`.)
- "I feel my voice is heard regardless of my nationality." (DEI signal — feeds `07_diversity_equity_inclusion.md`.)
- "I am proud to tell people I work at SalisAuto." (Brand / advocacy.)
- "I see a future for myself here in 2+ years." (Retention indicator.)
- "I would recommend SalisAuto as a place to work." (eNPS root.)

**Administration:**

- Tool: Lattice (primary) — see § 4 for evaluation.
- Survey window: 14 days.
- Reminders: day 3, day 7, day 12.
- Mobile-optimised; Arabic and English; 18 minutes median time-to-complete.
- Open during the workday — explicit "this is paid time" message.

**Target participation:** 80%. We achieve 75–78% historically; the gap is mostly Customer Support shift workers (we now pre-book survey windows into their shifts to close this).

---

## 3. Quarterly Pulses and eNPS

Between annual surveys, we run quarterly 10-question pulses. The pulse is a subset of the annual survey items rotated through the year, plus the eNPS question.

**eNPS — Employee Net Promoter Score:**

The single most important quarterly question:

> On a scale of 0–10, how likely are you to recommend SalisAuto as a place to work to a friend or former colleague?

Scoring:

- Promoters: 9–10.
- Passives: 7–8.
- Detractors: 0–6.
- eNPS = %Promoters − %Detractors.

**eNPS benchmarks (industry, 2025):**

- World-class SaaS companies: +50 to +75.
- Healthy: +20 to +50.
- At-risk: 0 to +20.
- Crisis: < 0.

SalisAuto FY25 baseline: +27 (healthy / lower end of healthy). Target: +30 by end FY26; +40 by end FY27.

**eNPS interpretation cautions:**

eNPS is a single number; it should never be the only metric. We pair it with two diagnostic items:

- "What is the single most important reason you gave that score?"
- "What would move your score up by 2 points?"

Free-text responses are themed quarterly; recurring themes drive action.

---

## 4. Lattice vs. CultureAmp — Tooling Decision

We evaluated both Lattice and CultureAmp through FY24–FY25 and currently use Lattice as the primary instrument with CultureAmp as a comparative benchmark only.

**Decision factors:**

| Factor | Lattice | CultureAmp |
|---|---|---|
| Price (250 EE, USD/year) | ~$60K all-in (Performance + Engage) | ~$45K (Engage only) |
| Performance management integration | Native | Integration required |
| Saudi-specific benchmarks | Limited | Better MENA dataset |
| Arabic language | Available | Available |
| Manager dashboard | Excellent | Very good |
| Survey design flexibility | Moderate | Excellent |
| Action-planning workflow | Native | Native |
| Anonymity controls | Threshold of 5 by default | Threshold of 4 by default |

**Decision:**

Lattice wins on consolidation with our performance management system (we use Lattice for goals, performance cycles, 1:1s, and engagement together). The integrated stack is worth the price premium and the lighter MENA benchmark dataset; we supplement with a CultureAmp annual benchmark report purchased standalone (~$8K) once per year for external comparison.

**Re-evaluation cadence:** every 24 months. The next review is FY27.

---

## 5. Manager Scorecards

Engagement data is most actionable at the team level. We produce a Manager Scorecard for every people-manager with five or more direct reports, derived from the annual survey and the quarterly pulses.

**Scorecard contents (one page per manager):**

```
MANAGER SCORECARD — FY26 H1
Manager: Khalid Al-Mansour · Senior Engineering Manager
Team size: 9 (8 responded, 89% participation)
────────────────────────────────────────────────────────────

ENGAGEMENT INDEX (team avg)
  Annual survey composite       4.21 / 5.00     ▲ +0.13 YoY
  eNPS (team)                   +44             ▲ +9 YoY

THEME SCORES (team vs company avg)
  Purpose                       4.4 vs 4.2  (Team higher)
  Manager                       4.6 vs 4.0  (Team higher) ★
  Team                          4.3 vs 4.1
  Recognition                   3.7 vs 3.6
  Growth                        4.0 vs 3.8
  Wellbeing                     3.9 vs 3.7
  Resources                     4.5 vs 4.2
  Strategy                      3.8 vs 3.9

TOP STRENGTH SIGNAL
  "My manager gives me regular, specific feedback" — 4.8/5.0
  Highest in the company in this team.

TOP DEVELOPMENT SIGNAL
  "I see opportunities for internal moves" — 3.3/5.0
  Below company avg (3.7).

RETENTION INDICATORS
  Team voluntary attrition (last 12 mo): 1 of 9 (11%)
  "I see a future here in 2+ years": 4.2 (vs co avg 3.9)

MANAGER 360 (from H1)
  Composite: 4.3 / 5.0
  Strongest dimension: Coaching
  Development dimension: Strategic communication

──────────────────────────────────────────────────────
Scorecard owner: Manager
Reviewed with: skip-level (VP Engineering), HoP partner
Cadence: bi-annual (post-annual survey, post-pulse Q2)
```

**Usage of scorecards:**

- Confidential to: the manager, their skip-level, the Head of People partner.
- Reviewed in a 1-hour conversation between manager and skip-level after each annual survey.
- Manager develops a team-level action plan based on scorecard themes.
- Scorecard themes are a calibration input at the annual leadership-team review, but not the dominant input — scorecards measure team perception, which can lag substance.

**Boundary against weaponization:**

The scorecard is a development tool, not a performance verdict. We do not terminate managers solely because their engagement composite dropped. We do investigate sharp deltas (a drop of ≥ 0.5 across two consecutive cycles triggers a coaching conversation; a drop of ≥ 1.0 triggers a Head of People intervention).

---

## 6. Acting on Results — The 30/60/90 Closure

The single highest-failure mode in engagement programs is the "survey-with-no-action" pattern. Survey, share PowerPoint, do nothing, employees disengage from future surveys. To prevent this, we operate a published 30/60/90 closure cadence:

```
Day 0   Survey closes
        ──────────────────────────────────────────
Day 14  Results back to leadership team
        Aggregate + theme + manager-level
        ──────────────────────────────────────────
Day 30  Results communicated to all employees
        • All-hands presentation by CEO + HoP
        • Top-line numbers, top-line themes
        • Honest about what was harder
        • Commitment to specific actions
        ──────────────────────────────────────────
Day 45  Team-level results to each manager
        Team-level conversations
        ──────────────────────────────────────────
Day 60  Team action plans published
        Each team has 1–3 specific actions
        ──────────────────────────────────────────
Day 90  Action progress check-in
        At least one observable action taken
        across the company
        ──────────────────────────────────────────
Day 180 Mid-cycle pulse on the action themes
```

**Action plan format (per team):**

- Theme being addressed (chosen from team's lowest 2–3 scores).
- One specific action with named owner and date.
- One measurement of whether the action worked (next pulse score change, or a specific behavioral observation).

**Company-level action plans:**

The leadership team commits to 2–3 company-wide actions each cycle. Examples from past cycles:

- 2024: TR literacy was a low score; response was the TR statement program (now `01_total_rewards_communication.md`).
- 2025: Internal mobility was a low score; response was the formal internal mobility program (now `02_internal_mobility_program.md`).
- 2025: Manager feedback frequency was a low score; response was weekly 1:1 enforcement and a manager training cycle.

The traceability from low score → action → next-cycle improvement is the single most important credibility lever. Employees see, year over year, that the survey produced specific changes.

**The "we are not addressing this" honesty:**

When a theme is raised that the leadership team consciously chooses not to address (sometimes for strategic, financial, or other reasons), we say so. Pretending to act on something we are not acting on is worse than declining to act with a reason.

---

## 7. Anonymity, Confidentiality, and Gaming Resistance

**Anonymity guarantees:**

- Individual responses are never visible to anyone, including the HoP.
- Results are reported only at team aggregates with a minimum of 5 respondents.
- Teams with < 5 respondents are rolled up to the next-level team for reporting.
- Demographic cuts (gender, nationality, tenure band) are only reported when at least 5 respondents fall into the cell.

**What we tell employees about anonymity:**

> "Your individual responses are stored by Lattice, which we audit. No SalisAuto employee — including the CEO and Head of People — can see your individual responses. Team-level results are only shared when at least 5 people on a team have responded. We use this approach so that you can be candid without worry."

**Gaming resistance:**

Engagement surveys can be gamed in two directions:

1. **Manager pressure to score high.** A manager who explicitly or implicitly pressures their team. Catches: skip-level conversations, anonymous "did anyone pressure you" pulse item, sharp score increases without corresponding cultural changes (which are surfaced in the manager 1:1 with HoP).

2. **Manager pressure to score low.** Rare but possible — a manager who is positioning a discontent narrative to justify a request. Catches: same as above, plus cross-checks with attrition, performance ratings, and skip-level data.

Detection thresholds for manager-level anomalies: a swing of > 0.7 in one cycle without an explanatory event (re-org, manager change, major company event), or sub-scores that move in ways inconsistent with company-level patterns.

**Confidentiality boundaries:**

- The Head of People sees all team-level and theme-level data.
- The CEO sees company-level data and the top/bottom 10% manager scorecards.
- Managers see only their own scorecard.
- Skip-levels see the scorecards of their direct-report managers.
- Aggregate data may be cited externally (e.g., in recruiting marketing); identifiable team-level data may not.

---

## 8. Governance and Cadence

**Roles:**

- Head of People — program owner, instrument design, results communication.
- People Ops Specialist — administration, reminders, data quality.
- CEO — accountable sponsor; co-presents annual results; owns company-level actions.
- Leadership team — owns function-level results and actions.
- Each people-manager — owns team-level scorecard and action plan.

**Annual cadence:**

```
Month       Activity
──────────────────────────────────────────────────────
January     Q1 pulse; annual results action progress check
April       Q2 pulse
July        Q3 pulse; manager 360 cycle
October     Annual engagement survey (14-day window)
November    Results communication; team scorecards
December    Action plans finalized
```

**Reporting to the Board:**

The People & Compensation Committee receives:

- Annual engagement composite and eNPS.
- Top 3 themes by importance, top 3 by gap-to-target.
- Company-level action commitments.
- Manager-effectiveness composite distribution.

The Board does not see individual manager scorecards or individual employee data.

---

## 9. Use Cases

1. **2025 annual survey reveals TR literacy is the lowest theme (3.1/5.0).** Day-30 all-hands acknowledges the gap; CEO commits to a TR communication program. Day-60 team action plans focus on equity literacy sessions. By H1 2026 mid-cycle pulse, TR-literacy score has moved to 3.9; the formal TR communication program (now `01_total_rewards_communication.md`) launches in January 2026. By end of FY26, the score is 4.2.

2. **Manager scorecard shows sharp drop for a Senior Engineering Manager in Khobar.** Composite drops from 4.1 to 3.4 in one cycle. HoP convenes a 1:1 with the manager and a separate skip-level conversation. Root cause identified: a poorly-communicated re-org consolidated two teams under this manager without sufficient role-clarity work. Manager and skip-level run a 30/60/90 role-clarity workshop with the merged team. Next pulse shows composite back to 3.9; team free-text responses confirm the re-org clarity improvement.

3. **eNPS drops from +31 to +18 in Q3 pulse.** Triggers an urgent free-text deep-dive. Themes identified: schooling-allowance policy ambiguity (affects expat Director population); customer-success workload spike from a major implementation crunch. Two targeted actions: a clarified schooling-allowance policy memo within 2 weeks, and a Customer Success contractor wave to relieve workload. Q4 pulse shows eNPS recovered to +29.

---

## 10. Anti-Patterns and Watch-Outs

- **Survey theater.** Running the instrument, reporting results, taking no action. Employee belief in the survey collapses; participation drops year-over-year. Prevention: the 30/60/90 closure is non-negotiable, and at least one company-level action must be committed and tracked publicly.
- **Score obsession.** Focusing on the composite number and ignoring themes. The composite can rise while specific risk areas decline. Prevention: theme-level governance, not composite-level.
- **Quarterly survey fatigue.** Over-surveying. We cap surveys at the published cadence and refuse ad-hoc additional surveys without HoP approval.
- **Manager weaponization.** Using engagement scores as performance verdicts. Mitigation: clear separation between development tool and performance tool, articulated annually.
- **Demographic over-cutting.** Cutting data by nationality / gender / tenure / role / location until n is too small to be meaningful, then over-interpreting noise. We enforce the n≥5 rule strictly.
- **Pressuring participation.** Going from "encouraged" to "required" participation breaks the candor compact. Mitigation: encourage strongly, never require, never penalize non-participation.
- **Surveys without follow-up communication.** The leadership team sees the results, employees never do. This corrodes trust faster than any other failure. Prevention: the 30-day all-hands is on the calendar before the survey opens.

---

## 11. Related Topics, Sources, Audiences

**Related:**

- `01_total_rewards_communication.md` — TR-literacy item feeds the engagement instrument.
- `02_internal_mobility_program.md` — internal-mobility item feeds the engagement instrument.
- `04_succession_planning.md` — engagement signals feed potential assessment.
- `04_career_ladder.md` — growth-path items reference the ladder.
- `10_leadership_development.md` — manager scorecards feed leadership development.
- `07_diversity_equity_inclusion.md` — DEI-themed items feed the DEI dashboard.

**Sources:**

- Gallup Q12 framework (2024 update).
- Lattice Customer Benchmarks 2025.
- CultureAmp Benchmarks Report 2025 (MENA cut).
- Bersin by Deloitte "High-Impact Employee Engagement" 2024.
- Mercer Talent Trends KSA 2025.
- SalisAuto internal engagement data 2023–2025.

**Audiences:**

- All employees (survey respondents; primary action recipients).
- People-managers (scorecard owners).
- Leadership team (function-level action owners).
- Head of People and CEO (program owners).
- Board People & Compensation Committee (oversight).
