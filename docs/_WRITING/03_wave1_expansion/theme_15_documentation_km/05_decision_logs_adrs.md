# Decision Logs and Architecture Decision Records — ADR Template, Cadence, Lessons Over Time

**Document type:** Discovery / knowledge-engineering practice
**Audience:** Engineering leads, architects, product managers, technical writers, knowledge engineers, new hires
**Status:** Production reference (canonical)
**Related:** `04_changelog_release_notes_discipline.md`, `theme_03_developer_platform/api_design_principles.md`, `theme_14_engineering_practices/code_review_norms.md`

---

## Executive Summary

Most of what a senior engineer knows is not the decisions themselves but the reasons behind them. Why is the worker queue split into `fast` and `slow` lanes? Why does the API use cursor pagination rather than offset? Why was ZATCA Phase 2 implemented as a sidecar rather than in-process? The codebase shows what was decided; only an Architecture Decision Record shows why. Without ADRs, every new engineer relitigates settled questions, every architect forgets the constraints that shaped the design, and every retrospective takes longer than it should. This document defines SalisAuto's ADR practice — the template (Michael Nygard's, adapted), the review cadence, the search and discoverability infrastructure, the lessons-learned process that revisits old ADRs as the context changes, and the governance that keeps the ADR collection from becoming a graveyard.

---

## Table of Contents

1. Why ADRs Matter
2. The Template
3. Lifecycle and Status
4. Review Cadence
5. Searchability and Discoverability
6. Lessons Learned Over Time
7. Anti-Patterns and Governance
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why ADRs Matter

Engineering organisations make hundreds of architectural decisions per year — choosing technologies, designing APIs, selecting libraries, defining schemas, picking concurrency models. Most of these decisions are good. Many are non-obvious. Almost all of them are tied to a specific context: the team size at the time, the constraints from a particular customer commitment, the limitations of an integration partner, the cost envelope, the regulatory deadline.

A year later, the context has shifted. The team is larger. The constraints have moved. The integration partner has changed APIs. A new engineer, encountering the decision, asks: "Why is it this way?" In the absence of an ADR, the answer is one of three:

1. Nobody remembers. The decision is rationalised post-hoc.
2. Somebody remembers, but only one person, and that person is on vacation.
3. The decision is reversed because the original reasons are invisible.

Each outcome is bad. The first ossifies the decision into received wisdom. The second creates a bus-factor problem. The third risks reintroducing the problem the original decision solved.

An ADR addresses all three. It records the decision, the date, the alternatives considered, the constraints in play, the consequences foreseen. A reader six months or six years later can reconstruct the situation. They can then judge whether the decision should still hold. They can decide to keep it, supersede it, or reverse it — with knowledge of what is at stake.

ADRs are also a teaching artefact. A new senior engineer reading the ADR collection learns the organisation's thinking style faster than any other documentation. They learn what counts as a real tradeoff. They learn which constraints are negotiable. They learn the vocabulary the architects use to describe the system. The ADR collection is the architect's memoir.

## 2. The Template

SalisAuto's ADR template is Michael Nygard's 2011 format with three additions specific to our context: a bilingual title field, a "regulatory implications" section reflecting our high regulatory exposure, and a "review-by" date that drives the lifecycle.

```markdown
# ADR-NNN: <Decision title — verb + noun>

**Status:** Proposed | Accepted | Deprecated | Superseded by ADR-MMM
**Date:** YYYY-MM-DD
**Author(s):** <name> <name>
**Reviewers:** <name> <name>
**Review-by:** YYYY-MM-DD (target: 12 months after Accepted)
**Tags:** [architecture, infrastructure, api, security, data, etc.]

## Context

What is the issue we are seeing that motivates this decision? What are the
forces at play (technical, business, regulatory, team)? Two to four paragraphs.

## Decision

What is the change we are making? Stated in active voice — "We will adopt
cursor pagination for list endpoints." Not "It is recommended that
cursor pagination be adopted."

## Alternatives Considered

The options we evaluated and why they were rejected.

### Alternative 1 — <name>
Brief description. Why we did not choose it.

### Alternative 2 — <name>
Brief description. Why we did not choose it.

## Consequences

What becomes easier or harder as a result?

### Positive
- Specific benefit
- Specific benefit

### Negative
- Specific cost
- Specific cost

### Risks
- Risk and likely magnitude

## Regulatory Implications

(Required for any decision touching customer data, payments, e-invoicing,
or compliance surfaces.) Does this decision affect ZATCA, SAMA, PDPL,
or other regulatory positions? How is the regulator-facing audit trail
preserved?

## Implementation Notes

Concrete next steps. Linked tickets. Migration plan if applicable.

## Related ADRs

- ADR-NNN supersedes this
- ADR-NNN is related
- ADR-NNN provides background

## References

External sources, RFCs, papers, vendor documentation.
```

### 2.1 What makes a good ADR

The defining quality of a good ADR is honesty about uncertainty. The author writes what they actually believe at the time, not what reads well in retrospect. The Alternatives section names options that were genuinely considered, not strawmen erected to be knocked down. The Consequences section names downsides, including the ones the author finds inconvenient.

An ADR is short — typically 800 to 1,500 words. ADRs longer than 2,500 words are likely conflating multiple decisions or wandering into reference territory. The instinct to write a comprehensive design document instead of an ADR is a sign that the writer is producing the wrong artefact.

### 2.2 What is not an ADR

- A how-to guide. ADRs explain why; how-tos explain how.
- A reference page. ADRs document decisions; reference documents the resulting interface.
- A retrospective. ADRs are forward-looking at the time of writing; retrospectives are backward-looking.
- A meeting note. ADRs distil the decision; meeting notes capture the discussion.
- A roadmap item. ADRs document a decision that has been made; roadmaps document intentions.

## 3. Lifecycle and Status

An ADR moves through a defined lifecycle. The Status field is the source of truth for its current state.

```
+-----------+        +----------+
| Proposed  | -----> | Accepted |
+-----------+        +----------+
     |                    |
     v                    v
+-----------+        +-------------+        +------------+
| Rejected  |        | Deprecated  | -----> | Superseded |
+-----------+        +-------------+        +------------+
```

- **Proposed.** The author has drafted the ADR and circulated it for review. Discussion happens in PR comments. The ADR may be revised based on feedback. A Proposed ADR is not yet binding.

- **Accepted.** The ADR has been reviewed and approved. The decision is in effect. The codebase, infrastructure, or process aligns with it.

- **Rejected.** The proposal was not accepted. The ADR remains in the collection (not deleted) as a record of an option considered and declined. This is valuable: a future engineer considering the same option can read why it was rejected.

- **Deprecated.** The decision is no longer the active recommendation, but no replacement has been promulgated. This is an interim state, often used when an old decision has been recognised as inadequate but a new ADR is still being drafted.

- **Superseded by ADR-MMM.** The decision has been replaced by a newer ADR. Both ADRs remain in the collection. The superseding ADR explicitly cites the one it replaces.

ADR numbers are never reused. Number gaps from rejected ADRs are preserved.

## 4. Review Cadence

ADRs are not write-once artefacts. The context that justified a decision can shift. A periodic review keeps the collection honest.

| Cadence | Activity | Owner |
|---------|----------|-------|
| Per PR | New ADR review | Tech lead, architect, reviewers listed |
| Weekly | Architecture sync — ADRs proposed in the last week | Architecture group |
| Monthly | "Review-by" date scan — ADRs reaching their review date | Knowledge engineer |
| Quarterly | ADR collection health review | Engineering leadership |
| Yearly | Audit of accepted ADRs for ongoing fitness | Architecture group |

### 4.1 Per-PR review

Every ADR is a PR. The PR template enforces the schema; CI lints the metadata; a minimum of two named reviewers must approve. The PR discussion is preserved as part of the historical record — the GitHub PR URL is referenced from the ADR's footer.

### 4.2 The monthly review-by scan

Every ADR has a `Review-by` date, typically twelve months after Accepted. A monthly automation walks the collection, identifies ADRs whose review date has passed, opens a "review needed" issue, and assigns it to the original author (or their team if the author has moved on).

The review can have four outcomes:

1. Reaffirm. The ADR remains valid; the Review-by date is extended.
2. Amend. The ADR receives an addendum noting changes in context or implementation.
3. Deprecate. The ADR is marked Deprecated; a follow-up ADR will replace it.
4. Supersede. A new ADR is drafted; on acceptance, the old ADR moves to Superseded.

### 4.3 The yearly fitness audit

Once per year, the architecture group walks the entire Accepted collection. They cluster ADRs by domain (data, API, infrastructure, security) and ask: are the decisions in each cluster consistent? Have any decisions been quietly subverted? Do any clusters reveal an unstated meta-decision that should itself be an ADR?

The yearly audit is also where the team identifies missing ADRs — significant decisions that were made but never written up. These backfills are added with the original decision date and a clear note that the ADR was retroactively recorded.

## 5. Searchability and Discoverability

An ADR collection that cannot be searched is a collection that does not exist for practical purposes. SalisAuto's ADR infrastructure invests heavily in discoverability.

### 5.1 Storage

ADRs live in a dedicated repo, `salisauto-adrs`, mirrored read-only into the documentation site under `/adrs/`. The dedicated repo permits broad reader access (every engineer can clone) and curated write access (PRs require architecture-group review).

### 5.2 Numbering and titles

Filenames follow `NNNN-short-kebab-title.md`. Examples:

- `0001-record-architecture-decisions.md`
- `0023-adopt-cursor-pagination.md`
- `0042-bullmq-worker-queue-split.md`
- `0078-zatca-phase-2-sidecar.md`

The four-digit number gives ample headroom; we are at ADR-0142 as of 2026-05-31.

### 5.3 Indexes

Three indexes are auto-generated from the ADR metadata:

- **Chronological** — the full list by date.
- **By status** — Accepted, Proposed, Deprecated, Superseded, Rejected.
- **By tag** — every tag (architecture, data, api, security, etc.) produces a filtered list.

A graph visualisation shows the supersession relationships — clicking an ADR shows the chain of ancestors and descendants.

```
+-----------------------------------------------------------+
|  Supersession chain — pagination decisions                 |
+-----------------------------------------------------------+
|                                                            |
|  ADR-0007 (2023-04-12) Offset pagination                   |
|       Status: Superseded by ADR-0023                       |
|       |                                                    |
|       v                                                    |
|  ADR-0023 (2024-02-18) Cursor pagination                   |
|       Status: Accepted                                     |
|       Review-by: 2026-02-18 (overdue — review issue open)  |
|                                                            |
+-----------------------------------------------------------+
```

### 5.4 Full-text search

The documentation site search includes ADRs by default. ADR-specific search filters allow restricting to ADRs only, or to a specific tag. The search corpus indexes the full text of every ADR, including Rejected and Superseded — historical decisions remain discoverable.

### 5.5 Cross-links

ADRs link densely. A decision that builds on an earlier one cites the earlier one. A how-to guide that explains the resulting behaviour links to the ADR that explains why. A runbook for an incident that surfaces a tradeoff that an ADR documented links to the ADR.

The link density is not vanity. When an engineer encountering a strange behaviour follows the link from the how-to to the ADR, they understand the design in five minutes rather than five hours.

## 6. Lessons Learned Over Time

The most valuable property of an ADR collection emerges only over time. Five years of ADRs constitute an institutional memory richer than any individual engineer's recollection. SalisAuto explicitly mines that memory.

### 6.1 The annual ADR retrospective

Once per year, the engineering organisation runs an ADR retrospective. The retrospective walks through a sample of the year's ADRs and asks:

- For each Accepted ADR: were the predicted consequences accurate? Did unforeseen consequences emerge?
- For each Superseded ADR: what changed in the context that justified the supersession?
- For each Rejected ADR: in retrospect, was the rejection correct? Should we revisit?

The output is a "lessons learned" appendix appended to each ADR reviewed — a short paragraph describing how the decision aged. The appendix does not modify the original; it sits below the references section as a separate dated block.

```markdown
## Lessons Learned (Added 2025-12-10)

The cursor-pagination decision (ADR-0023, accepted 2024-02-18) held up well.
Performance characteristics matched predictions; the migration friction
was lower than anticipated because the SDK clients handled the cursor
opacity transparently. The principal unforeseen consequence was that
analytics consumers — who had been quietly relying on stable offsets for
incremental dumps — required a separate export API. This was eventually
addressed by ADR-0089 (bulk export endpoints).
```

### 6.2 Patterns of recurring decision

The ADR collection, viewed in aggregate, reveals patterns. Repeated decisions about queue topology, repeated decisions about pagination, repeated decisions about retry semantics — these patterns surface a meta-question: should there be a single architectural principle that subsumes all of them? The yearly fitness audit explicitly looks for these patterns and proposes consolidating ADRs.

### 6.3 ADRs as onboarding material

Every new engineer joining SalisAuto is given a curated reading list of approximately twenty foundational ADRs covering the architectural pillars of the platform. The reading list is itself maintained — ADRs are added or removed as the foundational set evolves. The reading list is the fastest way to onboard architectural context.

### 6.4 ADRs in interviews

ADRs sometimes appear in the senior-engineer interview loop. A candidate is shown a redacted ADR and asked to discuss the decision: what would they have considered, what they agree with, what they would have done differently. This reveals architectural thinking more reliably than abstract whiteboard questions.

## 7. Anti-Patterns and Governance

ADRs can fail in characteristic ways. SalisAuto governs against each.

**The post-hoc rationalisation.** The decision was made in a meeting; the ADR is written afterward to justify the conclusion. The ADR reads as advocacy rather than deliberation; the Alternatives Considered section enumerates strawmen. Governance: the ADR is required before significant work begins; PRs for the implementation cite the ADR by number. ADRs filed after the fact are flagged as retroactive and the reviewer is asked to validate that the alternatives section is honest.

**The placeholder ADR.** The ADR is filed to satisfy process but the content is thin. The Context section is one sentence; the Consequences section is empty. Governance: the architecture group reviews ADRs for content density. ADRs failing the bar are sent back for revision.

**The orphaned ADR.** An ADR is Accepted but no code or process actually reflects it. The decision is in the document and nowhere else. Governance: the ADR review checklist includes "linked tickets" and "implementation evidence". ADRs without linked implementation are flagged.

**The stale ADR.** An ADR is Accepted and never revisited. The codebase has long since diverged. New engineers read the ADR and assume it reflects reality; they are misled. Governance: the Review-by mechanism. ADRs more than three months past their review date are visibly flagged in the index.

**The proliferation problem.** Every micro-decision becomes an ADR; the collection swells; nobody can find anything. Governance: a definition of "architectural" is enforced. Decisions that affect a single function or a single team's internal practice are not ADRs; they belong in code comments or team wikis. The architecture group has authority to reject ADRs that should not exist.

**The siloed collection.** The ADRs exist but are unknown outside the architecture group. Product managers, support engineers, technical writers do not consult them. Governance: ADRs are linked from documentation; new-hire onboarding includes the foundational reading list; weekly engineering all-hands surfaces a recent ADR.

## 8. Use Cases

**Use Case 1 — New engineer questions a worker queue split.** A backend engineer joining the team observes that the worker layer has two queues, `fast` and `slow`. They consider proposing a unified queue with priority semantics. Before opening the PR, they search the ADR collection and find ADR-0042, which documents the split decision two years prior. The ADR explains that a unified queue with priority was considered and rejected because Redis-backed priority queues are not perfectly reliable under contention; the operational simplicity of two queues was preferred. The engineer reads the ADR, understands the context, decides the original reasoning still holds, and does not file the PR. Time saved: approximately a week of implementation followed by a rollback.

**Use Case 2 — Architecture group reviews ZATCA decisions.** ZATCA announces an upcoming Phase 3 requirement. The architecture group convenes; they pull up ADR-0078 (the Phase 2 sidecar decision) and ADR-0091 (the e-invoice queue prioritisation decision). The lessons-learned appendices on both show how the decisions held up. The group can quickly assess whether the existing architecture extends to Phase 3 or whether a new ADR is needed. They draft ADR-0143 with explicit reference to its predecessors.

**Use Case 3 — Retroactive ADR for a historical decision.** During the yearly fitness audit, the architecture group realises there is no ADR for the decision to use PostgreSQL row-level security for tenant isolation — a foundational design choice made in the company's first year. The decision is fundamental; it shapes every query, every migration, every authorisation check. The group commissions a retroactive ADR, ADR-0140, dated as of writing but explicitly labelled "retroactive for a 2023 decision". The ADR captures the constraints (small team, strong consistency requirement, multi-tenant), the alternatives (separate databases per tenant, application-layer filtering), and the consequences as they have unfolded over three years. The ADR closes a gap that had been invisible until the audit.

## 9. Related Topics

- `04_changelog_release_notes_discipline.md` — release notes referencing ADRs
- `theme_03_developer_platform/api_design_principles.md` — API decisions captured as ADRs
- `theme_14_engineering_practices/code_review_norms.md` — ADR review in the PR flow
- `theme_14_engineering_practices/onboarding_engineering.md` — ADR reading list for new hires
- `theme_05_customer_lifecycle/compliance_audit_trail.md` — regulatory implications across ADRs

## 10. Sources

- Michael Nygard, "Documenting Architecture Decisions" (2011).
- ThoughtWorks Technology Radar — ADR adoption.
- "Fundamentals of Software Architecture" — Mark Richards and Neal Ford.
- Joel Parker Henderson, "Architecture Decision Record" GitHub collection.
- AWS Prescriptive Guidance — ADR templates and usage.
- Spotify Engineering — internal blog posts on ADR practice.
- Atlassian DACI framework — adjacent decision-recording practice.

## 11. Audiences

- Engineering leads (ADR authors and reviewers)
- Architects (ADR ownership at the platform level)
- Product managers (consumers of ADRs that affect roadmap)
- Technical writers (linkers of ADRs into documentation)
- Knowledge engineers (collection stewards)
- New hires (readers of the foundational reading list)
- Compliance and audit (ADRs as evidence of design rationale)
