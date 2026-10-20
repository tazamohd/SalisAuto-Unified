# Public Documentation Roadmap Planning: Customer Requests and Prioritisation

## Executive Summary

Public documentation is never finished. New product features, customer questions, regulatory changes, ecosystem partners, accumulating debt — all create demand for new and revised pages. Without a disciplined roadmap, the docs team becomes reactive, writes a lot but ships nothing strategic, and ends up with a docs site that is broad but shallow. This document specifies the SalisAuto public-docs roadmap process: input sources, intake and prioritisation, the quarterly OKR and weekly cadence, capacity planning, customer-request management, public communication of the roadmap, success measurement, and the rituals that keep the roadmap honest.

## Table of Contents

1. The Inputs to a Docs Roadmap
2. Intake, Triage and Prioritisation
3. Quarterly Planning and OKRs
4. Capacity Planning
5. Customer Request Management
6. Public Roadmap and Communication
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. The Inputs to a Docs Roadmap

A docs roadmap is fed by many sources. SalisAuto's structured intake:

| Source | Signal | Owner |
|---|---|---|
| Product roadmap | New features needing docs | Docs PM with Product PM |
| Customer support | Tickets that should have been docs | CS lead |
| Forum (Discourse) | Unanswered or repeated questions | Community manager |
| Search analytics | High-frequency searches with no result | Docs PM |
| Page feedback | "Was this helpful? No" + comment | Writer |
| Sales / SE | "Customer asked X during eval" | Solutions engineering |
| Implementation partners | "Our team needed X" | Partner manager |
| Regulatory | KSA PDPL changes, ZATCA, MoMRA | Compliance |
| Engineering | Internal docs to be public | Eng tech lead |
| Doc audit | Stale or low-quality pages | Docs PM |

Each source feeds into a single backlog — not multiple ones — to keep prioritisation honest.

## 2. Intake, Triage and Prioritisation

### Intake

A "Docs Request" form (or via slash command in chat) captures:

- Description.
- Source / requester.
- Why it matters (revenue, customer, compliance).
- Suggested target audience.
- Suggested format (concept, tutorial, reference, runbook).
- Urgency.

### Triage

Weekly 30-minute triage. Docs PM + lead writer + community manager + a rotating engineer review the new requests:

- Reject (out of scope, duplicate, not docs problem).
- Accept (add to backlog with sizing).
- Defer (worth doing later; tagged for the next quarter review).

### Prioritisation

A simple scoring rubric:

| Factor | Weight | Range |
|---|---|---|
| Customer impact | 3 | 1-5 |
| Strategic alignment | 2 | 1-5 |
| Volume (requests, search misses) | 2 | 1-5 |
| Effort (inverse: smaller = better) | 1 | 1-5 |
| Risk if not done (compliance, brand) | 1 | 1-5 |

Score = sum(weight × factor). High score floats to top. Not algorithmic — informs discussion.

### Cadence

- Weekly triage: micro-decisions, this-week prioritisation.
- Monthly review: backlog grooming.
- Quarterly OKR: high-level direction.

## 3. Quarterly Planning and OKRs

### OKR examples

**Q3 2026 docs OKRs (example):**

- Objective: "Reduce time-to-first-API-call by 50%."
  - KR 1: Quickstart completion ≥ 65% (from 41%).
  - KR 2: 90% of new developers complete first API call within 30 minutes.
  - KR 3: Quickstart ranks #1 on Google for "SLIS-GMS API getting started".
- Objective: "Make SLIS-GMS docs the reference for KSA workshop digital ops."
  - KR 1: 30 new pages on KSA-specific topics.
  - KR 2: 4 partner case studies published.
  - KR 3: Organic traffic from `.sa` domains +60%.

The OKRs constrain the backlog. A request that doesn't serve an OKR can still be done but goes second.

### Themes

Each quarter has 1-2 themes that signal focus:

- Q1: Developer onboarding.
- Q2: Operational reference completeness.
- Q3: Bilingual parity.
- Q4: Compliance and KSA-specific.

Themes are publicly stated; community knows what's coming.

## 4. Capacity Planning

### The docs team

A typical SalisAuto docs team:

- 1 PM.
- 4 technical writers (2 English-primary, 2 Arabic-primary, all functional in both).
- 1 designer (shared with brand).
- 1 developer (docs site, tooling).
- Rotating engineer "doc liaison" — 5h/week from each product squad.

### Velocity

Average page size and time:

| Type | Average time | Average size |
|---|---|---|
| Reference page | 4-8 hours | 800-1500 words |
| Concept page | 8-16 hours | 1500-2500 words |
| Tutorial | 16-32 hours | 2000-3500 words + code |
| Runbook | 8-16 hours | 1500-2500 words |
| Bilingual mirror | +50% of original | same |

Net capacity: ~25 page-equivalents per writer per quarter. Team of 4 writers ≈ 100 page-equivalents per quarter. Half goes to OKR work, ~25% to roadmap support, ~25% to maintenance.

### Maintenance

Stale-page reviews and update sprints are explicitly budgeted. Without this, the site grows but the per-page quality declines.

```
   Quarter capacity (100 page-equivalents)

   +-----+-----+-----+-----+
   | OKR | OKR | RoadMap | Maint |
   |  50%      |  25%   | 25%   |
   +-----+-----+-----+-----+
```

## 5. Customer Request Management

### Public channel

Customers submit requests through:

- "Suggest a doc" link on every page.
- Forum category `docs-feedback`.
- Support tickets are forwarded with consent.

### Acknowledgment

Every request gets a public acknowledgment within 3 business days. The acknowledgement says: thank you, our position (accepted / declined / deferred), expected timing if accepted, the public roadmap location.

### Tracking

Requests link to a public Linear board (read-only). Customers can subscribe to updates. When the doc ships, the requester receives a thank-you note and the docs page link.

### Vote up

A public "vote" button on requests helps surface what the community wants. Votes inform but don't determine — a single critical compliance need can outweigh many votes for a nice-to-have.

## 6. Public Roadmap and Communication

### Public roadmap

A read-only Linear / Notion view shows:

- "Now" (in flight this sprint).
- "Next" (this quarter).
- "Later" (next quarter and beyond).
- "Released" (history).

Each item shows title, summary, expected audience, target language coverage, and (where relevant) ship date.

### Communication cadence

- **Weekly:** community manager posts "what shipped this week".
- **Monthly:** docs PM posts roadmap update.
- **Quarterly:** docs PM posts OKR retrospective.
- **Annually:** "year in docs" recap with metrics and stories.

### Customer notifications

Customers who requested or voted on an item are notified directly when it ships.

### Internal stakeholders

- Product team: Friday Slack summary.
- Sales / CS: monthly digest in the enablement Slack channel.
- Executive team: in the CCO Tier-3 dashboard.

```
   +------ Public Docs Roadmap ------+
   |  NOW  -> Quickstart re-write     |
   |       -> ZATCA invoicing concept |
   |  NEXT -> Partner integration tut |
   |       -> ADAS calibration runbook|
   |  LATER-> Arabic parity (Tier-2)  |
   +----------------------------------+
```

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Forum signal becomes Q-priority.** Triage identifies 18 forum questions about "configuring workshop tax rates in ZATCA". Search shows 320 monthly null-result queries. Compliance flags upcoming ZATCA phase-2 changes. The page is fast-tracked into the Q's roadmap; ships in 3 weeks; tickets and forum questions on the topic drop 70%.

**Use case 2 — Customer-requested case study.** A partner asks for a case study showing how a 12-bay workshop migrated from legacy DMS to SLIS-GMS. Docs PM + Solutions Engineering + customer collaborate; ships in 6 weeks. Becomes the most-shared SalisAuto doc on LinkedIn that quarter.

**Use case 3 — Capacity protection.** A heroic "let's document everything new in this release" request would have consumed the team's full quarter. Docs PM negotiates with Product PM: 6 of 10 new features will have full docs, 4 will have minimal release-note pages with "coming soon" promised by Q+1. The plan is publicly stated. No customer was misled, and the docs team delivered against OKRs.

### Related topics

- `16_docs_branding_marketing.md` — How shipped docs are marketed.
- `17_community_forum_design.md` — Forum as feedback channel.
- `18_education_certification_program.md` — Learner feedback into docs.
- `20_glossary_expansion_management.md` — Glossary is its own roadmap stream.

### Sources

- Doerr, *Measure What Matters*.
- Pichler, *Strategize*.
- *Docs Like Code* (Anne Gentle).
- Stripe / dbt / Twilio public docs roadmap patterns.

### Audiences

- Docs PM and writers
- Product management
- Customer support and community
- Sales and partner enablement
- Executive sponsors (CCO/CTO)
