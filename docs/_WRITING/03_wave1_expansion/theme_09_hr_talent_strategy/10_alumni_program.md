# Alumni Program — Boomerang Hiring, Referrals, and Advocacy

## Executive Summary

Every year SalisAuto loses about 12% of its workforce to voluntary attrition — roughly 28 people in FY25, growing to a projected 50 in FY26. Most of those leavers walk out the door and become part of a forgotten cohort. A disciplined alumni program changes that. The premise is simple: someone who chose to work here once is more likely than a random candidate to return (as a "boomerang"), to refer talent into the company, to recommend SalisAuto in their professional network, and — for those who land at customers, partners, or investors — to influence commercial outcomes in our favor. This document defines the alumni program: eligibility and on-ramp at the exit interview, the alumni community platform, the quarterly cadence of touchpoints, the boomerang hiring playbook (with measured 35–45% lower time-to-fill and 60% higher 6-month retention than external hires), the referral channel, and the advocacy and customer-introduction loop. Target: 60% of leavers join the alumni network within 60 days of exit; 8% of FY28 hires are boomerangs.

## Table of Contents

1. The Strategic Case for Alumni
2. Who Is an Alumni and How They Join
3. Alumni Platform and Community Architecture
4. Quarterly Cadence and Programming
5. Boomerang Hiring Playbook
6. Referrals, Advocacy, and Commercial Loops
7. Measurement, Privacy, and Governance
8. Use Cases
9. Related Topics, Sources, Audiences

---

## 1. The Strategic Case for Alumni

A worker who has spent 18 months or more at SalisAuto carries something a fresh candidate does not: an internalised understanding of how we make decisions, how our tech stack is structured, who the people are, what the customer cares about, and how to navigate the dual-country complexity of KSA and UAE operations. When that person leaves, much of that knowledge walks out with them. A well-run alumni program does not stop the departure — that is the wrong fight — but it preserves a relationship that has tangible commercial, recruiting, and reputational value.

The evidence base is consistent across the literature and across our own pilot data:

- **Boomerang hires have lower time-to-fill.** Internal pilot data from a small sample of seven boomerang hires across FY24–FY25 shows average time-to-fill of 19 days vs 33 days for comparable external hires. The boomerang has already passed our culture and craft bars; the process is more confirmation than discovery.
- **Boomerang hires retain better at the 6-month mark.** Of our seven boomerangs, six were still employed and rated "meets or exceeds" at 6 months, against an external-hire benchmark of approximately 80%.
- **Alumni referrals close at a higher rate.** Alumni-referred candidates show a screen-to-offer conversion of 17%, vs 9% for the broader referral channel — driven by the alumni's accurate calibration of who fits SalisAuto.
- **Alumni-influenced commercial outcomes.** Three customer wins in the past 18 months were directly traceable to alumni now working at the customer organization who introduced or vouched for SalisAuto.

```
The alumni value chain
─────────────────────────────────────────────────────
Phase             Value                  Owner
─────────────────────────────────────────────────────
Exit (T-0)        Knowledge handover     Manager + HR
                  Network preservation
─────────────────────────────────────────────────────
0-6 months        Goodwill maintenance   Alumni mgr
                  Light contact          Comms
─────────────────────────────────────────────────────
6-24 months       Referrals              Alumni mgr
                  Boomerang potential    Recruiting
                  Customer warm intros   Sales (where
                                         applicable)
─────────────────────────────────────────────────────
24+ months        Advocacy               Comms
                  Speaking, content      Marketing
                  Senior boomerangs      Recruiting
─────────────────────────────────────────────────────
```

The cost of running the program is modest — one program manager (0.5 FTE), platform tooling at approximately $1,000/month, quarterly event budget around $25,000/year. The expected return — 4–6 boomerang hires per year by FY28 plus a single mid-six-figure commercial introduction — comfortably justifies the investment.

---

## 2. Who Is an Alumni and How They Join

The alumni population is defined precisely to avoid ambiguity at the edges.

**Eligible alumni.** Any former employee who completed at least 12 months of continuous service at SalisAuto or SLIS-GMS and who departed in good standing. "Good standing" is operationalized as: not terminated for cause, no outstanding investigations or substantiated misconduct findings, no breach of post-employment obligations, and a constructive exit interview.

**Excluded.** Former employees terminated for cause, those with substantiated misconduct findings, those who breached confidentiality or non-compete obligations post-exit, or those who explicitly opted out of alumni contact.

**Edge cases.** Former interns who completed their internship in good standing are eligible after 6 months (not 12). Former contractors who worked exclusively at SalisAuto for 12+ months can be invited at the Head of People's discretion. Former employees who departed before the alumni program existed (pre-FY26) are invited via a backfill campaign.

**Joining the alumni program.** The exit process is the on-ramp. During the exit interview (conducted by HR within the final 5 working days), the departing employee is offered three options:

```
Exit options offered at the exit interview
─────────────────────────────────────────────────────
Option A:  Full alumni — opt-in to community platform,
           quarterly events, jobs digest, content
Option B:  Light contact — annual update only, no
           platform access
Option C:  No contact — full opt-out, anonymised in
           our records
─────────────────────────────────────────────────────
```

The choice is recorded in the HRIS with a clear consent statement that complies with KSA Personal Data Protection Law (PDPL), UAE Data Protection Law, and equivalent regimes. The default is "Light contact"; full participation requires explicit opt-in. The choice can be changed at any time by the alumni member.

Personal email and LinkedIn contact data are captured (with consent) at exit; we do not retain the company email beyond the standard 90-day forwarding period.

---

## 3. Alumni Platform and Community Architecture

The platform is the daily home of the alumni community. We have evaluated three categories: dedicated alumni-platform vendors (PeopleConnect, EnterpriseAlumni, Vaave), repurposed community tools (Circle, Mighty Networks), and adjacent LinkedIn-native solutions (LinkedIn Talent Insights with a private LinkedIn Group).

**Recommendation: PeopleConnect** for the alumni-specific functionality (member directory, jobs board, opportunities board, content hub, events module, mentorship matching), with a secondary private LinkedIn Group for those who prefer LinkedIn-native engagement.

**Architecture:**

```
Alumni platform architecture
─────────────────────────────────────────────────────

  ┌────────────────────────────────────────────┐
  │  Workday HRIS (source of truth on alumni   │
  │  eligibility, exit reason, consent)        │
  └─────────────────┬──────────────────────────┘
                    │ daily sync (consented only)
                    ▼
  ┌────────────────────────────────────────────┐
  │  PeopleConnect Alumni Platform             │
  │  - Member directory (opt-in fields)        │
  │  - Jobs board (Greenhouse-fed)             │
  │  - Events & RSVPs                          │
  │  - Content hub (company updates)           │
  │  - Mentorship matching                     │
  │  - Referral submission                     │
  └─────────────────┬──────────────────────────┘
                    │
                    ├──── Greenhouse (referrals)
                    ├──── LinkedIn Group (parallel)
                    ├──── Email (quarterly newsletter)
                    └──── Eventbrite (event RSVPs)
```

**Identity.** Alumni log in with a personal email; we do not retain or sync company-email-based identities. Member profile fields include current employer, current role, location, areas of interest (hiring, mentoring, customer intro, advocacy), and an "open to a SalisAuto conversation" flag that surfaces them to Recruiting and Sales.

**Privacy posture.** Alumni control their own profile visibility. Recruiting and Sales access is governed by a use-case audit log: every recruiter or salesperson lookup is recorded, and the alumni member can see who has looked at their profile in their own activity feed. We do not sell, share, or commercialise alumni data outside the company.

**Moderation.** Community guidelines published on the platform. The Alumni Program Manager moderates with a 24-hour response SLA on flagged content. Standards mirror the workplace Code of Conduct (`07_employee_handbook_template.md`) where relevant.

---

## 4. Quarterly Cadence and Programming

The alumni community is sustained by a predictable rhythm. The quarterly cadence balances "in your life enough to matter" with "not so much that you tune out."

```
Quarterly alumni program calendar
─────────────────────────────────────────────────────
Quarter 1 (Jan-Mar)
  Newsletter (Feb)         Year in review, year ahead
  Annual gathering         Hybrid event in Riyadh +
                           Dubai + Cairo, Mar
  Jobs digest              Monthly
  Content drops            Monthly (eng, product,
                           commercial perspectives)

Quarter 2 (Apr-Jun)
  Newsletter (May)         Q1 results, product news
  Regional dinner          Riyadh AND Dubai, separate
                           evenings (~30 per city)
  Mentorship cohort        New 6-month cohort launch
  Jobs digest              Monthly

Quarter 3 (Jul-Sep)
  Newsletter (Aug)         Mid-year update
  Tech talk / craft event  Hybrid technical talk
                           open to alumni + employees
  Jobs digest              Monthly
  Boomerang push           Active outreach to candidate
                           alumni for current open roles

Quarter 4 (Oct-Dec)
  Newsletter (Nov)         Forward look, holiday note
  Year-end gathering       Riyadh + Dubai (one each)
  Jobs digest              Monthly
  Alumni survey            Annual NPS + program survey
```

**Annual gathering.** The flagship event. Held in three cities (Riyadh + Dubai + Cairo) in the same week each March. Format: networking + a substantive program element (a fireside with the CEO, a strategy update, a product demo). Target attendance: 60–80 alumni across the three cities. Co-located with employee events to encourage mixing.

**Mentorship.** Twice-yearly mentorship cohorts pair alumni with current employees who request mentoring in specific areas (career development, founding-a-company, navigating a specific industry segment). Six-month commitment, monthly check-ins, lightweight matchmaking by the Alumni Program Manager.

**Content.** Monthly content drops to the alumni community combine substantive company updates (product launches, market moves, leadership changes) with thought-leadership content from current employees and alumni (the latter is solicited; alumni who contribute become more engaged contributors over time).

**Jobs digest.** A monthly email featuring open roles, weighted toward roles where boomerang or alumni-referred candidates would be especially well-suited. Includes a "talk to a current employee" CTA — alumni interested in a role get a 30-minute conversation with someone currently in the function before being pushed into the formal pipeline.

---

## 5. Boomerang Hiring Playbook

Boomerang hires receive a specific, defined path that is faster and warmer than a cold external candidate's path but does not skip the assessment integrity that any new hire must pass.

```
Boomerang hiring path
─────────────────────────────────────────────────────
Stage              Boomerang path        External path
─────────────────────────────────────────────────────
Lead source        Alumni platform,      Inbound,
                   referral, ATS         outbound,
                   reconnect             referral
Recruiter screen   30 min — confirm      30 min — full
                   role fit, comp,
                   timing
Hiring manager     45 min — context      45 min —
                   reset, role fit       discovery
Craft interview    1-2 interviews        2-3 interviews
                   (calibrated to role,  (full loop)
                   not redundant with
                   prior tenure)
Cross-functional   Optional based on     1-2 interviews
                   role
Executive          Optional based on     1 interview
                   role
Reference check    Internal — prior      External
                   manager and 2
                   colleagues from
                   prior tenure
Time to offer      ~12-15 days           ~18-25 days
─────────────────────────────────────────────────────
```

**Calibration.** A boomerang at the same level and function as their prior role typically does not require redundant craft interviews — the prior performance record substitutes for some of the discovery. A boomerang at a higher level or in a different function gets the full corresponding interview loop, because the prior record does not speak to the new responsibilities.

**Compensation.** Boomerangs are compensated against the current market band for the role, not against their prior compensation. We do not offer signing premiums to boomerangs (avoiding the perception that leaving and returning is a comp lever); we do honor prior tenure for benefits accrual purposes (gratuity, leave, equity refresher eligibility) per the local labor law in their employment country.

**Re-onboarding.** Boomerangs follow an abbreviated onboarding: standard compliance and IT setup, accelerated functional onboarding, but a deliberate re-introduction to the current team and current strategy. The prior network is an asset; the assumption that "nothing has changed" is a liability.

**Disqualifying conditions.** A former employee whose departure was followed by behaviour inconsistent with our values (public disparagement, breach of post-employment obligations, conduct toward former colleagues that violates dignity-at-work standards) is not eligible to return. The Head of People is the decision authority.

---

## 6. Referrals, Advocacy, and Commercial Loops

**Referral channel.** Alumni who refer a candidate get the same SAR 10,000 / AED 11,000 referral bonus that current employees get, paid 30 days after the referred candidate completes their probation. The referral is submitted through the alumni platform, attributed in Greenhouse with an "alumni-referral" source tag, and tracked through the recruiting funnel. Alumni referrals are flagged for priority screening (within 3 business days).

**Advocacy.** Alumni speaking at industry events, writing on SalisAuto's strategic positioning, or representing us at conferences are valuable amplifiers. The Marketing team maintains a small "alumni speaker bureau" of engaged alumni who are willing to be quoted, interviewed, or to participate in panels. Speakers are briefed but never scripted; the credibility of an alumni voice is precisely that it is independent.

**Customer introductions.** When an alumni works at a target customer or partner, the Sales team can request a warm introduction. The request goes to the Alumni Program Manager, who reaches out to the alumni member and asks whether they are willing to make the introduction. The alumni member's answer is respected — there is never a transactional ask, never a "you owe us" framing. Introductions that result in a deal are quietly tracked but never publicised in ways that expose the alumni member's role.

**Investor and partner overlap.** Alumni who join VC firms, family offices, or PE shops become part of our investor-relations map. The CEO and CFO maintain personal relationships with this subset and brief them annually as part of the broader investor-update cadence.

```
Advocacy and commercial loop governance
─────────────────────────────────────────────────────
Channel               Approver         Audit
─────────────────────────────────────────────────────
Referral submission   Auto-routed      Greenhouse log
Speaker engagement    Comms Lead       Speaker register
Customer warm intro   Alumni Mgr +     CRM with alumni
                      VP Sales         attribution flag
Investor warm intro   CEO              IR log
Disparaging content   Comms + Legal    Issue register
─────────────────────────────────────────────────────
```

---

## 7. Measurement, Privacy, and Governance

**Metrics dashboard (reviewed quarterly with Head of People):**

```
Alumni program KPIs
─────────────────────────────────────────────────────
Metric                          Target FY26   FY28
─────────────────────────────────────────────────────
Alumni opt-in rate at exit      55%           70%
Active alumni members           250           600
Quarterly event attendance      80            180
Alumni referrals submitted/yr   25            70
Alumni-referred hires/yr        5             15
Boomerang hires/yr              4             12
Boomerang 6-month retention     85%           90%
Customer intros via alumni      3             8
Alumni NPS (annual survey)      +45           +55
─────────────────────────────────────────────────────
```

**Privacy and consent.** All alumni data is held under explicit consent captured at exit and renewed annually. The consent statement specifies the permitted uses: community programming, jobs digest, mentorship matching, internal recruiter lookup, content distribution. Other uses (customer introduction outreach, investor mapping, marketing speaker requests) require additional opt-in flagged at the profile level. Compliance with KSA PDPL, UAE Federal Data Protection Law, and Egypt's data protection regime is the floor; the program operates a more protective posture by default.

**Governance.** The Alumni Program Manager reports to the Head of People with a dotted line to the Head of Talent (for the recruiting loop) and the VP Marketing (for the advocacy loop). A quarterly steering committee — Head of People, Head of Talent, VP Sales, VP Marketing, and the Alumni Program Manager — reviews KPIs, signs off on new programming, and resolves any cross-functional disputes.

**Sunset and reactivation.** Alumni who have not engaged with any program activity in 24 months are moved to a dormant status (no platform access, no jobs digest), with a single annual reactivation email. This keeps the active community high-signal.

---

## 8. Use Cases

**Use Case 1 — Boomerang hire after 26 months at a customer.** A former Senior Product Manager who left in 2024 to join a regional retail platform notices a Product Director role in the alumni jobs digest. She reaches out through the platform; the recruiter screens her in 30 minutes, the hiring manager (who is new since her departure) takes 45 minutes, she does one calibration craft conversation with a peer, and the offer is extended on day 12. She accepts, brings two years of customer-side perspective into the role, and the team gains a productive senior leader 14 days faster than the comparable external path would have allowed.

**Use Case 2 — Customer introduction via alumni.** Sales identifies a target account where a former SalisAuto engineering manager now leads platform engineering. The Alumni Program Manager reaches out to ask if she would be open to introducing the SalisAuto AE — no transactional framing, no quid-pro-quo. She agrees, sends a one-paragraph introduction, and joins a 30-minute conversation. The conversation lands a discovery meeting that ultimately becomes a SAR 4.2M annual contract. The alumni receives a personal thank-you from the CRO and is offered (and declines) a referral payment as a token.

**Use Case 3 — Annual alumni gathering during a critical hiring window.** The March annual gathering in Riyadh draws 38 alumni. The CEO presents a 20-minute strategic update; the CTO runs a 15-minute Q&A. Twelve alumni mention current hiring at their own organisations; four submit referrals into open SalisAuto roles in the following 60 days, three of which become hires. One alumni working in a sovereign-fund LP environment introduces the CFO to a contact relevant to the upcoming Series C process. Direct event cost: SAR 85,000. Direct value: 3 referral hires + 1 high-value warm introduction.

---

## 9. Related Topics, Sources, Audiences

**Related topics:** `05_employee_engagement_measurement.md` (exit interview process is the alumni on-ramp), `08_recruiter_operating_manual.md` (boomerang pipeline integration with the standard ATS), `04_succession_planning.md` (some alumni are succession candidates), `07_employee_handbook_template.md` (post-employment confidentiality and non-compete language), `theme_05_security/data_classification.md` (alumni data handling under PDPL).

**Sources:** Harvard Business Review research on alumni hiring; LinkedIn Talent Insights on boomerang patterns; PeopleConnect commercial proposal and reference customers (FY26); internal pilot data on the seven FY24-FY25 boomerang hires; KSA Personal Data Protection Law; UAE Federal Data Protection Law.

**Audiences:** Head of People, Head of Talent, Alumni Program Manager, VP Sales, VP Marketing, CEO and CFO (investor and customer-intro loops), People Operations team, alumni members themselves (the published community guidelines and FAQ).

