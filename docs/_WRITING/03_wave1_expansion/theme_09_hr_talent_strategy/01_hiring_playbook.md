# Hiring Playbook — Sourcing, Interviewing, Closing

## Executive Summary

This is the operating manual for hiring at SalisAuto. It covers four phases of the hiring funnel — sourcing, screening, interviewing, and closing — with the specific differences between hiring Saudi nationals and expatriate technical talent. We document sourcing channels by candidate type (LinkedIn, Wuzzuf, Bayt.com, KFUPM alumni networks, Lahore tech communities, GitHub passive sourcing), interview rubrics for each role family (engineering L1–L5, product, design, sales, customer success, customer support, finance, operations), structured interview methodology (panel of 4–6 with rotating focus areas, scorecard per competency, written debrief), the reference-check protocol (back-channel plus front-channel, 2–3 references minimum, structured questions), and the offer-and-closing sequence. The playbook reflects two SalisAuto realities: hiring at a 50-employee company in a market where senior tech talent has many options, and operating under Nitaqat Platinum constraints that make every Saudi hire strategically valuable. The target end-to-end time-to-fill is 45 days for IC roles and 75 days for Director+. Offer acceptance rate target is 80%. Quality-of-hire (defined as 12-month retention × first-cycle performance ≥ "meets expectations") target is 80%. Every hiring manager is expected to read this playbook before opening their first requisition.

## Table of Contents

1. The Hiring Funnel
2. Requisition Approval and Job Specification
3. Sourcing — Saudi National Channels
4. Sourcing — Expatriate Tech Talent Channels
5. Sourcing — Passive Outbound (Engineering)
6. Screening — Recruiter Phone Screen
7. The Structured Interview Loop
8. Role-Specific Rubrics
9. The Debrief
10. References and Background Checks
11. Offer Construction and Closing
12. Diversity Considerations in Hiring
13. Anti-Patterns and Watch-Outs
14. Use Cases
15. Related Topics, Sources, Audiences

---

## 1. The Hiring Funnel

A SalisAuto hire is approximately a 45-day, 6-stage process for an individual contributor and a 75-day, 8-stage process for a Director or above. The funnel is owned by the Talent Acquisition (TA) Lead, who is accountable for the process, with the hiring manager (HM) accountable for the decision.

```
Stage              Owner     Target time   Conversion expected
─────────────────────────────────────────────────────────────
Req approved       HM/CFO    Day 0         100 sourced
Sourcing           Recruiter  Day 0–10     100 → 30 screened
Recruiter screen   Recruiter  Day 5–15     30 → 12 HM screen
HM screen          HM        Day 10–18     12 → 6 onsite
Onsite loop        Panel     Day 15–25     6 → 2 finalists
Debrief & decide   Panel/HM  Day 20–28     2 → 1 offer
Offer + close      TA Lead   Day 25–40     1 → 1 accept (80%)
Background check   Coord.    Day 30–45     —
Start date         People Ops Day 45–90    —
```

A "100-to-1" funnel is realistic for an in-demand engineering role; for niche roles (Lead Compliance Engineer with Saudi PDPL experience, for example) the funnel is more like 40-to-1 and time-to-fill stretches to 70 days.

---

## 2. Requisition Approval and Job Specification

A requisition is a budgeted, approved opening in the headcount plan (see `00_theme_overview.md` § 6). It is not a "we should hire someone" thought; it is a row in the FY plan or an explicit incremental approval.

**Requisition approval flow:**

1. Hiring manager drafts a one-page job specification using the template (see § 2.1 below).
2. Function head signs off on the role definition and level.
3. CFO confirms budget availability.
4. Head of People reviews for level consistency with the career ladder and pay-band fit.
5. TA Lead opens the requisition in Lever.

**2.1 The Job Specification Template**

Every requisition starts with a 1-page job spec:

- **Role title and level** (use career ladder exactly; "Senior Engineer L4" not "Senior Engineer").
- **Reporting line** (manager and skip-level).
- **Location and remote eligibility** (Riyadh / Khobar / Lahore / hybrid / remote — referencing `08_remote_hybrid_policy.md`).
- **Saudi national required?** (Yes / Preferred / No — referencing `02_saudization_hiring_strategy.md`).
- **Why this role exists** (one paragraph — the business problem it solves).
- **What "great" looks like at 12 months** (three concrete outcomes).
- **Must-haves** (5–7 bullets, screenable).
- **Nice-to-haves** (3–5 bullets).
- **Salary band** (from the comp matrix, not a guess — see `05_compensation_philosophy.md`).
- **Equity band** (from the equity matrix).
- **Interview loop and rubric pointers**.

The public-facing job description is derived from this spec by the recruiter and reviewed by the hiring manager before posting.

---

## 3. Sourcing — Saudi National Channels

Sourcing Saudi nationals is structurally different from sourcing expats and uses a different channel mix. Reasons: (a) Saudis are more likely to use Bayt.com and LinkedIn-in-Arabic than GitHub; (b) university channels matter more for early-career; (c) referral networks are denser within Saudi tech alumni circles; (d) HRDF / Doroob-subsidised candidates are a meaningful pool for entry roles.

**Primary channels:**

- **LinkedIn (Arabic and English).** Dominant. Every recruiter has a Saudi-focused search saved. We pay for LinkedIn Recruiter seats for the TA Lead and Recruiter.
- **Bayt.com.** Strong for mid-career business and operations roles. We post all KSA roles to Bayt and pay for the Premium employer brand page.
- **Wuzzuf.** Cairo-rooted but increasingly KSA-active; useful for cross-border content/marketing roles.
- **Tanqeeb.** Aggregator; useful for visibility but rarely a primary source.
- **University partnerships:** KFUPM (Dhahran), KAUST (Thuwal), KSU (Riyadh), PSU (Riyadh), Effat (Jeddah for female engineering), Alfaisal (Riyadh business). Detailed in `02_saudization_hiring_strategy.md`.
- **Misk Academy alumni network.** Strong for product, design, and entrepreneurship-minded talent. We maintain a relationship with Misk's career office.
- **HRDF / Doroob.** Subsidy-backed sourcing for early-career Saudis. Hire-and-train model.
- **Internal referrals.** SAR 8,000 referral bonus for a successful Saudi hire (SAR 5,000 for non-Saudi). Paid 50% at start, 50% at 6 months.
- **Saudi Tech and Engineering communities:** Saudi Engineers Hub Slack, KSU-CS Telegram, KFUPM-ICS WhatsApp groups. Personal-network sourcing by current SalisAuto Saudi engineers.
- **Tahaluf / LEAP conference networking.** Annual high-density Saudi tech recruiting event.

**Channel mix target for Saudi hires:** 35% referral, 25% LinkedIn outbound, 20% university pipeline, 10% Bayt/Wuzzuf inbound, 10% other.

---

## 4. Sourcing — Expatriate Tech Talent Channels

Expat tech hiring divides into two sub-segments: (a) senior expats already in KSA who can transfer Iqama via Qiwa portal; (b) expats outside KSA who need a new work visa. The first is faster (10–20 days from offer to start); the second is slower (45–90 days, plus we absorb medical exam and visa stamping costs of ~SAR 9,000).

**Primary channels:**

- **LinkedIn.** Universal default. We use Boolean searches scoped to Riyadh, Khobar, Dubai, Doha, Cairo, Karachi, Lahore, Bangalore.
- **GitHub.** Passive sourcing for senior engineers. Saved searches by language (Go, TypeScript, Python) and Riyadh/Dubai geography. Personalised cold messages.
- **Stack Overflow Talent.** Less effective post-2024, used opportunistically.
- **Toptal / Andela.** Contractor-to-hire pipeline for specialised skills (typically Lahore engineering).
- **Cairo and Lahore tech communities.** Direct Telegram and Discord communities. Engineering Manager attends Cairo Code Conference annually.
- **Internal referrals.** Same SAR 5,000 referral bonus.
- **Boomerang alumni.** SalisAuto alumni Slack; we re-hire 2–3 alumni per year.
- **Agency partners (premium roles only).** Robert Walters and Michael Page KSA on retainer for VP+ roles. Fee: 25% of first-year base.

**Channel mix target for expat hires:** 30% LinkedIn outbound, 25% referral, 20% inbound, 15% community, 10% agency (for Director+).

---

## 5. Sourcing — Passive Outbound (Engineering)

Passive outbound is the single highest-leverage activity for senior engineering hires. The TA Lead and Recruiter together commit to 40 personalised outbound messages per week per open engineering req. Templates are not used; every message references something specific from the candidate's profile (a project, a blog post, a conference talk).

**Outbound message structure:**

- Line 1: name + specific reference (1 sentence).
- Line 2: why I am reaching out — what about SalisAuto might interest them (1 sentence).
- Line 3: low-friction ask — 20 minutes, no commitment.
- Line 4: link to a 1-pager or a recent press piece.

**Expected response rate:** 18–25% reply, 10–14% interested in chatting.

---

## 6. Screening — Recruiter Phone Screen

A 30-minute call by the recruiter to verify fit on five axes: motivation, level, comp expectations, location/visa, basic English/Arabic competency.

**Recruiter screen rubric** (each axis scored 1–4):

| Axis | Rubric anchor |
|---|---|
| Motivation | Why this role specifically vs. just any role at this level. |
| Level | Estimated career ladder level matches the req. |
| Comp expectations | Falls within or close to the published band. |
| Location/visa | Can be in Riyadh, Khobar, or Lahore as required; visa status known. |
| Communication | Clear, structured, comfortable in the working language. |

A candidate must score ≥ 3 on all five axes to proceed to the HM screen. Notes are captured in Lever within 24 hours; ambiguous candidates are flagged for the HM and TA Lead to consult.

---

## 7. The Structured Interview Loop

Structured interviewing is the single highest-quality-of-hire investment we make. Unstructured interviews have famously low predictive validity (~0.15 correlation with future performance per Schmidt & Hunter meta-analyses). Structured interviews with consistent rubrics get to ~0.50.

**Loop composition for an L4 engineer (template):**

```
Round 1 — HM Screen (45 min)
  • Career story + role fit
  • Hiring manager only

Round 2 — Coding (90 min)
  • Live coding in candidate's strongest language
  • Two senior engineers (one chair, one observer)
  • Standardised problem from the library

Round 3 — System Design (60 min)
  • Open-ended architecture question
  • Two staff/principal engineers

Round 4 — Behavioural / Values (60 min)
  • STAR-format questions on collaboration, conflict, ownership
  • Manager + cross-functional partner (PM or designer)

Round 5 — Bar Raiser (45 min)
  • Generalist senior leader outside the team
  • Veto power on hire decision

Round 6 — Skip-level / VP chat (30 min)
  • Selling round for finalists only
```

Loop length adjusts by level. L1–L3: 4 rounds. L4–L5: 5–6 rounds. Director+: 6–8 rounds plus exec dinner.

**Loop scheduling principles:**

- All onsite rounds completed within a single day if onsite, or within 5 working days if virtual.
- Every interviewer must have read the candidate's CV, the job spec, and previous interviewer notes.
- Every interviewer is assigned a specific competency to evaluate (no overlap).
- Interviewers must complete their scorecard in Lever within 24 hours of the interview.

---

## 8. Role-Specific Rubrics

The career ladder (`04_career_ladder.md`) defines the level descriptors. The hiring rubric translates them into interview-evaluable behaviours.

**8.1 Engineering L1–L5 — Competencies**

| Competency | L1 | L3 | L5 |
|---|---|---|---|
| Coding craft | Writes correct code with guidance | Writes idiomatic code, reviews peers | Defines code standards |
| System design | Reads designs | Designs a service end-to-end | Designs platform-level abstractions |
| Debugging | Solves bugs in own code | Roots problems across stack | Diagnoses cross-team failures |
| Collaboration | Asks for help appropriately | Mentors juniors | Influences across orgs |
| Domain knowledge | Learning curve expected | Subject-matter strong | Recognised expert in 1–2 areas |
| Impact horizon | Tasks | Features | Quarter-to-multi-quarter outcomes |

Each is scored 1–4 (Strong No Hire, No Hire, Hire, Strong Hire). The bar for hire: average ≥ 3 across all competencies, no single 1.

**8.2 Product Manager P1–P4 — Competencies**

- Customer obsession — uses customer evidence to make decisions.
- Strategic thinking — connects user problem to business outcome.
- Execution — ships on time with quality.
- Influence without authority — gets engineering and design aligned.
- Analytics — uses data fluently.
- Communication — written and verbal clarity.

**8.3 Designer (UX/UI) D1–D4 — Competencies**

- Craft (visual + interaction).
- Research literacy.
- Systems thinking (design system contribution).
- Cross-functional collaboration.
- Saudi/Arabic localisation sensitivity.
- Portfolio presentation.

**8.4 Sales (AE / Senior AE / Enterprise AE) — Competencies**

- Discovery skill (MEDDPICC fluency).
- Closing skill (negotiation and objection handling).
- Pipeline hygiene.
- KSA market knowledge (decision-maker mapping).
- Arabic language proficiency (often required, sometimes nice-to-have).
- Quota history (verified at reference check).

**8.5 Customer Success Manager (CSM) — Competencies**

- Stakeholder management with non-technical garage owners.
- Renewal and expansion playbook execution.
- Saudi cultural fluency.
- SLIS-GMS product depth.
- Crisis management under live escalation.
- Analytical (reads health-score data correctly).

**8.6 Customer Support — Competencies**

- Empathy and patience.
- Technical curiosity.
- Written Arabic and English fluency.
- Triage discipline.
- Documentation contribution.

**8.7 Finance Analyst / Manager — Competencies**

- Saudi GAAP / IFRS literacy.
- VAT and ZATCA exposure.
- Financial modelling.
- Process orientation.
- Reporting precision.

**8.8 Operations / Implementation Consultant — Competencies**

- Project management.
- Saudi customer service norms.
- SLIS-GMS configuration depth.
- Travel willingness (Riyadh, Khobar, Jeddah, occasionally regional).
- Change management literacy.

Each rubric is published in the Notion People wiki and linked from the requisition.

---

## 9. The Debrief

The debrief is a 45-minute meeting after the loop completes. It is held within 48 hours of the last interview. The HM chairs; the TA Lead facilitates; every interviewer attends. The TA Lead is the keeper of the structured process.

**Debrief rules:**

1. Interviewers write their scorecard in Lever **before** entering the debrief. Discussion does not change the written score; it adds context.
2. No interviewer speaks before the bar raiser shares their view. (Reverses anchoring bias.)
3. The HM speaks last, summarising the panel view and stating the decision (Hire / No Hire / Hold).
4. A "Hold" is permitted if a stronger candidate may still be in the pipeline; it expires in 7 days, after which the candidate is either offered or declined.
5. Strong No Hire from any interviewer triggers a no-hire by default. The HM may override but must document why.

The debrief output is a single Lever record summarising the decision, the strengths, the risks (every hire has risks), and the onboarding focus areas.

---

## 10. References and Background Checks

**Reference checks** are mandatory before offer extension for Director+ roles and before offer acceptance for all roles.

- Minimum 2 references for IC, 3 for manager, 4 for Director+.
- At least one must be a former direct manager.
- At least one back-channel reference (sourced by us, not provided by the candidate).
- 30-minute structured calls by the HM or Head of People (not the recruiter).

**Structured reference questions:**

1. In what context did you work with X and for how long?
2. What were they hired to do, and how did they perform?
3. How would you describe their strongest two qualities?
4. What would you coach them on?
5. Would you hire or work with them again? Under what conditions?
6. Is there anything we should know that we have not asked?

**Background checks** are run by Sterling KSA (or local equivalent) post-offer-acceptance and pre-start. Scope: identity, employment history verification, education credential verification, criminal record check (where legally permissible). Standard turnaround: 5–10 working days. Director+ adds a media-sweep check.

For Saudi nationals, the National Address registration is verified, and the Absher account is the identity anchor. For expats, the passport, current visa, and (if in-KSA) the Iqama are verified.

---

## 11. Offer Construction and Closing

The offer is constructed by the recruiter using the comp tool, signed off by the HM and Head of People, and presented by the HM directly to the candidate (never by the recruiter alone — the HM's enthusiasm matters).

**Offer components:**

- Base salary in SAR, within the published band, at a position appropriate to candidate level and tenure.
- Sign-on bonus (only for senior hires giving up unvested equity at current employer; capped at SAR 80K, vesting back over 12 months).
- Annual cash bonus target (10–25% of base depending on role).
- Equity grant in SalisAuto Limited stock options, vesting 4 years monthly with 1-year cliff (see `05_compensation_philosophy.md`).
- Benefits: medical (Bupa Gold), GOSI / SANED, transportation allowance, schooling allowance (Director+ expat), 30 days annual leave.
- Start date: usually 30–60 days from acceptance; up to 90 for senior hires with notice periods.

**Closing principles:**

- Make the call within 24 hours of debrief decision.
- Use a "soft offer" call first to confirm the candidate's continued interest and surface any objections before formalising paperwork.
- Reference the WHY: why we wanted them specifically, what they will own, who they will work with.
- Be willing to negotiate within ±10% of the initial number, with sign-off from Head of People. Do not negotiate equity.
- Set a 7-day acceptance deadline (longer for senior hires with multiple offers).

**Offer-acceptance levers** when a candidate is hesitating:

- Connecting the candidate to a peer they would work with.
- A 1-hour skip-level with the CEO or COO.
- Office visit with team lunch.
- Customer reference call (if relevant — "talk to one of our garage customers").

---

## 12. Diversity Considerations in Hiring

Hiring is the single highest-leverage moment for diversity. Once someone is hired, their gender, nationality, and age are fixed. Detailed strategy in `07_diversity_equity_inclusion.md`; key principles applied at the hiring loop:

- **Diverse slates.** Every shortlist of 4+ must include at least one female candidate and at least one Saudi national. If not, we restart sourcing.
- **Mixed-gender panels** where possible — at minimum, no all-male panel of 4+.
- **Job spec language audit.** Run job specs through a bias-detection tool (Textio-equivalent) before posting. Reject phrases like "rockstar" or "guru."
- **Structured rubrics.** Documented above. Single biggest debias intervention.
- **Pay-band discipline.** Offer the same band-position regardless of candidate's current comp. Do not "anchor on prior salary" — Saudi female candidates and early-career Saudis are systematically underpaid by prior employers, and replicating that perpetuates inequity.

---

## 13. Anti-Patterns and Watch-Outs

The most common hiring failures we have observed (in our own past hires and from industry case studies):

- **"He reminds me of me."** Hiring for similarity instead of capability. Mitigated by structured rubrics and diverse panels.
- **Schedule pressure.** "I need someone in this seat by Q-end." Result: hire the available candidate, not the right one. Mitigated by sourcing earlier and never reducing the bar.
- **Skipping the bar raiser.** Especially for "obvious" hires. The bar raiser exists precisely for the cases where the HM is confident. Never skipped.
- **Over-weighting reference flattery.** Front-channel references are almost always glowing. The back-channel and the structured behavioural questions matter more.
- **Promising too much at the offer.** Promotion timelines, scope, even reporting lines. Anything verbally promised becomes culturally enforceable. Be specific only on documented commitments.
- **Letting a candidate "shop the offer."** A 21-day decision window almost always means they took another offer. 7 days is firm for IC roles.
- **Skipping the recruiter screen** because "the candidate was referred by the CTO." Referred candidates get the same screen.

---

## 14. Use Cases

1. **Opening an L4 backend engineer requisition.** HM follows § 2 to write the spec, TA Lead opens in Lever, recruiter executes the sourcing mix from § 5, the loop runs per § 7 with the L4 rubric from § 8.1, debrief per § 9 yields a hire, offer per § 11 closed in 5 days. Time-to-fill: 39 days.

2. **First Senior Sales hire in Khobar.** Saudi national strongly preferred for cultural and Nitaqat reasons. Sourcing mix tilts heavily to KFUPM alumni, Eastern Province SaaS sales community, and referral from existing Khobar implementation consultant. Rubric per § 8.4.

3. **Hiring a Lead Designer.** No senior designer at SalisAuto yet — bar raiser must be a designer external to the company (a vetted advisor from the Misk network). Loop adapted per § 8.3. Skip-level with the CEO is the closing round.

4. **First Director of Customer Success.** Required to be in Riyadh, KSA-resident or willing to relocate. Loop extends to 8 rounds, executive dinner with COO. Agency engaged (per § 4).

5. **Bulk early-career hiring for the FY27 graduate program.** Separate process described in `02_saudization_hiring_strategy.md` § 6; this playbook is referenced for the screening and rubric components.

---

## 15. Related Topics, Sources, Audiences

**Related:**

- `02_saudization_hiring_strategy.md` — Saudi-national hiring at scale.
- `04_career_ladder.md` — level definitions used in rubrics.
- `05_compensation_philosophy.md` — pay bands referenced in offers.
- `09_new_hire_onboarding.md` — what happens after the offer is accepted.
- `07_diversity_equity_inclusion.md` — diverse-slate methodology.

**Sources:**

- Schmidt & Hunter (1998), "The Validity and Utility of Selection Methods in Personnel Psychology" — structured interview meta-analysis.
- Bock, "Work Rules!" (2015) — Google hiring methodology.
- Lever Talent Innovation Summit playbooks (2023, 2024).
- LinkedIn Talent Insights KSA market data (Q1 2026).
- Mercer KSA Talent Trends 2025.
- Internal SalisAuto 2025 hiring retrospective.

**Audiences:**

- Hiring managers (primary).
- Recruiters and TA team.
- Panel interviewers (everyone who interviews).
- Head of People and COO (process owners).
- New managers onboarding through `10_leadership_development.md`.
