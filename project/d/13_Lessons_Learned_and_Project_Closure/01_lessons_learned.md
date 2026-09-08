# Lessons Learned

| | |
|---|---|
| **Audience** | Leadership, product, engineering, customer success, future project teams |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_closure_checklist_and_handover.md](02_closure_checklist_and_handover.md) · [../02_Project_Management_and_Strategy/02_strategic_plan.md](../02_Project_Management_and_Strategy/02_strategic_plan.md) · [../07_Quality_Assurance_and_Testing/03_bug_triage_and_release_criteria.md](../07_Quality_Assurance_and_Testing/03_bug_triage_and_release_criteria.md) · [../10_Customer_Support_and_Experience/03_voice_of_customer_program.md](../10_Customer_Support_and_Experience/03_voice_of_customer_program.md) |

## Summary

This document gathers the lessons SALIS AUTO recorded across the post-launch closure report, five engineering handoffs, the folder-health reviews of April 2026, the QA timeline, and the retrospective written on completing the hundred-plan planning library. Each lesson states what happened, what it taught, and what practice now follows from it, so future projects inherit the habit rather than rediscover the pain.

## Results the lessons are drawn from

| Metric | Target | Achieved |
|---|---|---|
| MRR | $100K | $120K |
| Uptime | 99.5% | 99.7% |
| CSAT | 85% or higher | 88% |
| Feature adoption | 70% | 75% |
| Support response | Under 4 h | 3.5 h |
| Three-month retention | 85% | 90% |
| Year 1 revenue | $1.5M | $1.6M |
| CAC | $200 | $180 |
| CLTV | $2,000 | $2,300 |
| Net profit margin | 20% | 22% |

Five recognised achievements: high user adoption, predictive maintenance reducing fleet downtime 20%, CSAT 88%, financial milestones exceeded, 99.7% uptime.

## Product and customer lessons

| Lesson | What happened | Practice now |
|---|---|---|
| Invest heavily in role-based training and onboarding | Adoption gains tracked directly to training investment | Role tracks, certification programme, persona-specific onboarding paths, activation criteria |
| Expand the early beta phase | Beta caught critical improvements before launch | Design-partner-led releases; three-partner evidence rule in the roadmap rubric; public beta before paid launch |
| Saudi-first is a constraint, not a flavour | Plans written generically and localised later were weaker | Arabic copy in Definition of Ready; native Arabic review in Definition of Done; compliance in the spine of every plan |
| Reporting and mobile are the weak spots | Both rated 3.8 / 5 against 4.6 to 4.7 for scheduling and inventory | Roadmap priority on customisable reporting and mobile polish |
| Retention is worth more than acquisition | Most revenue comes from existing customers expanding | Health scoring, renewal cadence, expansion plays, CAB, VoC rhythm |

## Engineering lessons

| Lesson | What happened | Practice now |
|---|---|---|
| Plan infrastructure scalability from the start | Early planning prevented bottlenecks as growth accelerated | Capacity headroom of 30%, DORA metrics, maturity path to platform engineering |
| Decompose the monolith deliberately | A 10,680-line schema file and an 11,752-line storage file were split into barrels; 17+ domain route files now take priority over the legacy route monolith | Hybrid router pattern; modular routes for all new work; monolith shrinks release by release |
| Fix API-call conventions once | 70+ reversed request calls across 36 files were corrected and a generic CRUD mutation hook added | Shared helpers; lint rules; two reviewers on hot paths |
| Query keys must serialise safely | A query-key join flattened filter objects into malformed URLs, breaking a 250-record list and detail views | Rewritten key-to-URL logic with tests for single, query-param, and multi-segment keys |
| Test the compliance path hardest | ZATCA, billing, auth, and isolation defects are the costliest | Highest test density there; ZATCA conformance suite gated in CI; heightened-risk release rules |
| Every incident adds a test | Repeat defects came from patched-but-untested fixes | Regression test before closing any bug; post-incident test requirement |
| Do not confuse a demo build with a release | An audit dashboard and server scripts verified 154 of 154 modules but were never committed | Definition of Done requires merged, reviewed code; no local-only deliverables |

## Governance and documentation lessons

| Lesson | What happened | Practice now |
|---|---|---|
| Protect the repository and its access | 150+ modified files sat uncommitted on a branch; a token lacked scopes needed for PRs and CI; one deliverable existed only locally with no remote | Branch policy with PRs only; access scopes checked at onboarding; nothing of value lives only on one machine |
| Do not delete what you have not diffed | Six 379 MB text exports looked like duplicates but differed on full diff; build artifacts contained real code | Cleanup reviews require full diffs; nothing deleted on filename similarity |
| Organise documents by topic, not by file type | Seven by-type folders hid content; a 19-bucket topic hierarchy was proposed | This handbook's numbered structure; the source libraries organised by theme |
| Arabic documentation was almost absent | 98% of 11,790 files were English-only; 0% Arabic coverage in executive, technical, legal, marketing, and training categories | Three-phase translation roadmap: executive, legal, training first; then technical, product, marketing; then supporting material |
| Discipline compounds | The first twenty plans were hard, the last fifty easy because each fitted a structure the earlier ones built | Keep the library alive: annual re-baseline of strategic plans, quarterly refresh of operating plans |
| Write the narrative and the moat first | The master narrative and moat analysis were written late but should have come first | New initiatives start with a narrative and a moat statement |
| Do not over-weight far-horizon plans | AI strategy received more attention than a Year-2 surface warranted at the time | Effort follows the roadmap horizon |
| Plans serve the work | When a plan and reality diverged, reality won and the plan was refreshed | Plans are refreshed, never defended |

## Risk and AI lessons

- AI must stay advisory. The human-rights impact assessment produced the mandatory human-approval workflow; technician over-reliance was rated the highest-priority risk.
- Vendor outages (LLM provider) need graceful degradation and feature toggles.
- Arabic AI quality gaps are real and require Arabic evaluation sets, not translated English benchmarks.
- A 5% weekly manual review of AI recommendations by senior technicians catches drift early.

## Honest weaknesses still open

- Some documents repeat each other (governance fragments across several plans).
- KPIs across plans are not perfectly aligned (tier names, revenue currency, role counts).
- Saudi-specific facts date faster than generic SaaS facts and need a refresh cadence.
- Some detailed plans were over-invested relative to company size while a few strategic plans deserve more depth.

## How lessons are captured going forward

1. Every Sev-1 or Sev-2 post-mortem records at least one lesson and one test.
2. Every quarterly retrospective adds to this document; the owner is the Head of Product.
3. Closure reports for major programmes (country launches, major releases) use the closure checklist in the next document.
4. Lessons that change a practice are reflected in the relevant handbook section within one quarter.

## Open items

- Confirm current status of the translation roadmap phases `[to confirm]`.
- Assign the owner of the lessons register `[to confirm]`.
