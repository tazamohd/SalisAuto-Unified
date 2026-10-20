# Engineering Onboarding Curriculum: Day 1 to Day 90

## Executive Summary

A new engineer at SalisAuto / SLIS-GMS must navigate a polyglot stack (TypeScript, Python, Go), a bilingual product, ZATCA-regulated invoicing logic, a real-time inventory engine, and a culture that mixes KSA-local domain context with international engineering practices. This curriculum compresses the time-to-productive-merge from a historical 47 days to a target of 21 days, while raising 90-day retention and 6-month performance scores. The plan is structured in four phases — Pre-Boarding, Foundation (Days 1-14), Domain Immersion (Days 15-45), and Ownership (Days 46-90) — with explicit graduation criteria, a buddy system, weekly check-ins, and a single source-of-truth onboarding tracker per hire.

## Table of Contents

1. Pre-Boarding and Day-Zero Setup
2. Phase 1 — Foundation (Days 1-14)
3. Phase 2 — Domain Immersion (Days 15-45)
4. Phase 3 — Ownership (Days 46-90)
5. Buddy System, Mentorship, and Check-Ins
6. Curriculum Catalog and Learning Paths
7. Assessment, Graduation, and Probation Review
8. Continuous Improvement of the Curriculum

---

## 1. Pre-Boarding and Day-Zero Setup

The first impression begins before Day 1. Two weeks before start date, the new hire receives a welcome package: laptop shipped to their address with all required software pre-installed, hardware token for SSO, a printed welcome book covering the company's mission, the auto-industry context in KSA, glossary of key terms (linked to doc 10), and the names and photos of their immediate team. A reading list of three documents — the product north-star memo, the ZATCA Phase 2 primer, and the engineering principles handbook — is shared with an invitation to skim but no obligation to read.

Day-zero IT readiness is treated as a P0 metric. By 9:00 AM on Day 1, every system the engineer needs (GitHub, GitLab CI, Linear, Notion, AWS console, staging databases, observability tools, VPN, Slack, Google Workspace, the bilingual design system Figma, and the internal dev portal) must be provisioned with role-correct permissions. A standing checklist owned by IT operations runs the day before each start; a miss triggers a Slack incident channel and a same-day fix. Historically 22% of onboardings had at least one missing access on Day 1; the goal is zero. Buddy assignments, hardware delivery confirmation, and access provisioning are tracked in a single shared sheet visible to the hiring manager.

## 2. Phase 1 — Foundation (Days 1-14)

The first two weeks build context, not code velocity. Day 1 is a half-day of orientation: welcome from the founder, security and PDPL training, finance/HR forms, photo for the directory, lunch with the team, and a guided product tour by a CSM showing the product the way a real customer uses it — not the way an engineer thinks about it. Day 2 begins technical environment setup with the buddy pairing for screen-share rather than reading docs alone.

The Foundation phase has five mandatory tracks running in parallel. **Track A: Environment** — local dev stack running, first commit pushed to a sandbox repo, CI green. **Track B: Codebase** — guided tour of the monorepo, the three primary services (web, api, workers), and the bilingual front-end. **Track C: Domain** — a structured set of customer-shadowing sessions where the engineer joins three real customer calls (with consent) covering workshop, accounting, and fleet personas. **Track D: People** — 1:1 coffee chats with eight people across product, design, support, sales, and ops, pre-scheduled by the hiring manager. **Track E: First PR** — a small, well-scoped bug fix or copy change from a curated "good first issue" queue, merged by end of Day 14 with a real reviewer.

```
Day-by-Day Foundation Phase
───────────────────────────
Day 1  : Orientation, security, product tour
Day 2  : Environment setup with buddy
Day 3  : Codebase tour, first read-only repo navigation
Day 4  : Customer call shadow #1 (workshop)
Day 5  : Pick first PR issue, scope with buddy
Day 6-8: Implement first PR, ZATCA primer reading
Day 9  : Customer call shadow #2 (accountant)
Day 10 : First PR code review, iterate
Day 11 : Merge first PR, celebrate
Day 12 : Customer call shadow #3 (fleet)
Day 13 : Architecture deep-dive session
Day 14 : Phase 1 review with manager, graduation
```

## 3. Phase 2 — Domain Immersion (Days 15-45)

Domain Immersion is where the engineer earns the right to design systems. The auto-aftermarket business in Saudi Arabia carries domain rules that no general-purpose engineer will guess: VAT treatment for spare parts vs labor, ZATCA Phase 2 e-invoicing format requirements, the four-tier parts grading (OEM, OES, aftermarket, used), Saber certification triggers, end-of-service settlement under KSA labor law, and the operational reality of Hajj-season parts shortages.

The curriculum during this phase mixes **structured learning** (instructor-led sessions on Tuesdays and Thursdays, 60 minutes each, recorded for asynchronous review) with **applied work** (taking on increasingly substantive tickets from the team's backlog under a senior engineer's review). Topics covered in the 12 instructor sessions: invoicing and ZATCA, parts catalog and supersession, inventory and reservations, scheduling and bays, customer comms (WhatsApp Business, SMS), payments and reconciliation, integrations (insurance, finance, parts suppliers), observability and SLOs, security and PDPL, data warehouse and analytics, mobile app for mechanics, and a postmortem-of-postmortems session covering the most instructive past incidents.

Each engineer additionally completes a **domain depth project**: a one-week investigation into a specific domain area of their choosing, culminating in a written report (1,500-2,500 words) shared with the team. Past examples include "Edge cases in ZATCA cancellation flows," "Counterfeit detection signals from supplier data," and "Why our Arabic invoice PDFs fail printer fonts in 3% of cases." This artifact serves as both learning evidence and a permanent contribution to the team's knowledge base.

## 4. Phase 3 — Ownership (Days 46-90)

By Day 46, the engineer has merged 8-15 PRs, completed shadowing, attended all immersion sessions, and produced their depth report. Phase 3 transitions them from "supported contributor" to "trusted owner." The engineer is assigned an **owned surface** — a slice of the product (e.g., the parts supersession service, the WhatsApp notification worker, the ZATCA submitter) that they become the named primary on. They lead at least one feature spec start-to-finish, run their first incident response (during business hours, with senior backup), and present at the engineering all-hands.

```
Phase 3 Ownership Milestones
────────────────────────────
Day 46-55 : Owned surface assigned, deep dive
Day 56-70 : Lead a spec, write design doc, get it reviewed
Day 71-80 : Implement and ship the spec to production
Day 81-85 : Run first on-call shift (paired with senior)
Day 86-90 : Present at engineering all-hands, 90-day review
```

The 90-day review is structured around four dimensions: **technical contribution** (PR throughput, code quality, design doc quality), **domain understanding** (informal quiz on the 12 immersion topics, peer assessment), **collaboration** (peer 360 from buddy, manager, and three teammates), and **growth trajectory** (self-assessment and goal-setting for the next 90 days). The review yields one of three outcomes: graduate with goals, extend phase 3 by 30 days with a specific improvement plan, or part ways with severance and references.

## 5. Buddy System, Mentorship, and Check-Ins

Every new engineer is paired with two people. The **buddy** is a peer-level engineer who has been at the company for at least six months — their job is day-to-day unblocking, "stupid question" channel, social inclusion, and norm-teaching. Buddies are compensated with a 10% target bonus modifier and recognized publicly. The **mentor** is a senior engineer (Staff or above) outside the new hire's direct team — their job is career-development conversation, architectural mentorship, and an independent perspective separate from the line manager.

Check-in cadence is structured: daily 15-minute standup with the team, weekly 30-minute buddy sync, bi-weekly 45-minute manager 1:1, monthly 45-minute mentor session, and 30-60-90 day formal reviews. The manager 1:1s use a standardized agenda for the first 90 days covering: blockers, learning, energy level, surprises (positive and negative), feedback on the onboarding itself, and one micro-goal for the next two weeks.

| Touchpoint | Cadence | Owner | Duration |
|---|---|---|---|
| Standup | Daily | Team | 15 min |
| Buddy sync | Weekly | Buddy | 30 min |
| Manager 1:1 | Bi-weekly | Manager | 45 min |
| Mentor session | Monthly | Mentor | 45 min |
| 30/60/90 review | Milestones | Manager + HR | 60 min |

## 6. Curriculum Catalog and Learning Paths

The curriculum is modular and reusable. Beyond the new-hire path, the same modules serve internal moves (a backend engineer rotating to mobile), promotion preparation, and refresher cycles. The catalog is hosted in the internal learning portal with each module carrying a learning objective, target persona, time-to-complete, format (video, doc, hands-on lab, instructor-led), and a brief quiz.

The most-used modules are also available as self-serve learning paths for engineers who want to deepen in adjacent areas — for example, the "ZATCA from scratch" path bundles five modules totaling 4 hours and includes a sandbox where engineers can submit test invoices to a ZATCA simulator. Completion is tracked but not gated except where compliance demands it (PDPL training annually, security awareness every 18 months).

## 7. Assessment, Graduation, and Probation Review

Assessment is not a single high-stakes test; it is continuous, low-stakes, and visible. Each phase has explicit graduation criteria documented in the onboarding tracker. The hiring manager reviews progress weekly and surfaces risks early. The buddy contributes a brief weekly note. The new hire self-assesses on the same criteria each week and the gap between self-assessment and observed performance is itself a coaching signal.

The 90-day mark coincides with the KSA labor law probation review window. The decision must be deliberate: extending probation, confirming the hire, or non-confirmation. Non-confirmation should be rare (target under 5% of hires) because the screening cost is high; when it happens, the post-mortem examines whether the warning signs were visible earlier (typically yes) and whether the manager and buddy gave honest, timely feedback (often not — coaching opportunity for management).

## 8. Continuous Improvement of the Curriculum

The curriculum itself is treated as a product. Every cohort completes an onboarding NPS survey at day 30 and day 90. Top friction points feed a backlog owned by the engineering learning lead. Past improvements driven by survey data include: adding the customer-call shadowing track (which lifted domain-understanding scores by 40%), shortening the orientation day from a full day to a half day (full day caused fatigue and lower Day-2 productivity), and introducing the depth-report artifact (which doubled retention of immersion content).

### Use Cases

**Use Case 1 — Senior backend hire from outside the auto industry.** Strong engineer, zero domain context. The curriculum's domain immersion track plus the customer shadowing accelerates context-building; the depth report focuses on parts catalog edge cases, producing a permanent team artifact and signaling readiness for ownership.

**Use Case 2 — Junior engineer from a KSA university.** Strong domain instinct, less production engineering exposure. Foundation track emphasizes CI/CD discipline, code review etiquette, and observability; buddy pairs aggressively on real bugs to build muscle.

**Use Case 3 — Internal rotation from data team to product engineering.** Skips much of Foundation, starts at Domain Immersion, with a customized track focused on web app architecture and the bilingual front end. Graduation at Day 60 rather than Day 90.

## Related Topics

- 05 Decision Logs and ADRs
- 06 KB Taxonomy and Information Architecture
- 10 Glossary and Terminology Management
- Engineering principles handbook (separate doc)

## Sources

- Historical onboarding survey data (last 24 hires)
- Industry benchmarks from comparable SaaS engineering orgs
- KSA labor law probation provisions
- Internal post-mortem archive

## Audiences

- Engineering Managers and Hiring Managers
- Engineering Learning Lead
- HR Operations and People Ops
- Buddies, Mentors, and Senior Engineers
