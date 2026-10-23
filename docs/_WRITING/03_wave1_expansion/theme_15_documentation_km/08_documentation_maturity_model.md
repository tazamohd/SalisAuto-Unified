# Documentation Maturity Model — Level 0 to Level 5

**Document type:** Assessment / strategic planning reference
**Audience:** CTO, VP Engineering, Head of Customer Success, Head of Documentation, executive leadership, acquirer technical diligence reviewers, investors performing technical evaluation
**Status:** Production reference
**Related:** `00_theme_overview.md`, all subtopics in `theme_15_documentation_km/`

---

## Executive Summary

Without a maturity model, documentation investment is an emotional decision. The CTO believes docs matter and wants more; the CFO sees the cost line and asks what we get; the writers feel underwater and ask for headcount; the support team complains that customers cannot find answers. Each is right, but without a shared framework the conversation is irreducible. A maturity model gives the organisation a common language for where it is, where it could be, what each level costs, and what each level returns.

This document presents SalisAuto's six-level documentation maturity model (Level 0 through Level 5). At Level 0 there is no documentation; at Level 5, documentation actively drives product decisions and surfaces gaps in the platform before customers do. Each level is defined by capabilities (what the docs system can do), evidence (what an auditor or acquirer would see), investments (what it costs to operate at that level), and returns (what the business gets back). We then assess SalisAuto against the model — where we sit today (between Levels 2 and 3), where we are headed (Level 4 by end-2027), and what investments the trajectory requires. We close with an audience-specific maturity plan: customer-facing docs may sit at Level 4 while internal docs sit at Level 3, with different roadmaps for each. The maturity model is also a diligence artefact — it tells acquirers and investors precisely what they are buying.

---

## Table of Contents

1. Why a Maturity Model
2. The Six Levels at a Glance
3. Level 0 — None
4. Level 1 — Ad-hoc
5. Level 2 — Structured
6. Level 3 — Versioned and Tested
7. Level 4 — Measured and Optimised
8. Level 5 — Docs Drive Product
9. Assessment Methodology
10. SalisAuto's Current State
11. SalisAuto's Target State
12. Investment Plan per Level Transition
13. Audience-Specific Maturity Targets
14. Anti-Patterns and How to Avoid Them
15. Use Cases
16. Related Topics
17. Sources
18. Audiences

---

## 1. Why a Maturity Model

A maturity model exists to do three things.

First, it provides **a common vocabulary**. When the CTO says "our docs need work," the CFO does not know what that means in operational or financial terms. When the CTO says "we are at Level 2.5 against the model; the transition to Level 3 costs SAR X and returns SAR Y over Z months," the conversation becomes tractable.

Second, it provides **a roadmap**. Maturity does not jump; it climbs. An organisation at Level 1 cannot leap to Level 4. The model tells you the prerequisite — Level 2 must be functional before Level 3 makes sense — and prevents wasted investment in capabilities that the foundation cannot support.

Third, it provides **an external signal**. Acquirers, investors, partners, and auditors increasingly evaluate documentation as a proxy for engineering and operational maturity. A platform that can articulate its documentation level — and back it with evidence — receives credit that the platform without the framework does not.

The model below borrows from CMMI (Capability Maturity Model Integration), from the DocOps maturity ladders published by I'd Rather Be Writing and by Write the Docs, and from observations across the SaaS industry. It is calibrated to SalisAuto's reality — a mid-stage vertical SaaS company with bilingual demands and Saudi-specific compliance dimensions.

## 2. The Six Levels at a Glance

```
Level 0 — None
   No documentation. Tribal knowledge only.

Level 1 — Ad-hoc
   Documentation exists but scattered, stale, ungoverned.

Level 2 — Structured
   Single source of truth, basic style guide, search works.

Level 3 — Versioned and Tested
   Docs-as-code, CI link-checking, content reviews.

Level 4 — Measured and Optimised
   Analytics drive prioritisation; NPS, RODI tracked.

Level 5 — Docs Drive Product
   Docs surface gaps before product does.
```

Each level is cumulative — Level 3 includes everything from Level 2, plus more. Each level has a characteristic failure mode that signals it is time to move up.

## 3. Level 0 — None

**Description.** No formal documentation. Knowledge lives in heads, in chat history, in scattered notes. New hires ramp by sitting next to senior engineers. Customers learn by support tickets.

**Evidence.**
- Searching for any topic in the docs returns no results because there is no docs site.
- Onboarding takes weeks per hire.
- The same questions surface in customer support repeatedly.
- The same questions surface internally repeatedly.

**Investments.** Zero (by definition).

**Returns.** Negative. The organisation pays a hidden tax in every interaction.

**Typical organisation.** Pre-seed or seed startups. The founders carry the knowledge; the team is small enough that proximity substitutes for documentation.

**Failure mode that signals move up.** The team grows past five or six people. The founder cannot personally onboard everyone or answer every question. Documentation drift starts to feel painful.

**Cost of remaining at Level 0.** Roughly 5–10% of engineering capacity is spent on knowledge transfer that documentation would automate. Roughly 30–50% of customer support tickets are repeat questions that documentation would deflect.

## 4. Level 1 — Ad-hoc

**Description.** Documentation exists but is scattered. There may be a wiki (Confluence, Notion, GitBook), some READMEs, some Google Docs. There is no governance. No style guide. No review process. Pages are stale because nobody owns them. Search returns inconsistent results.

**Evidence.**
- Multiple docs systems exist (Confluence + Notion + READMEs + Google Docs).
- Same topic documented in multiple places, often contradictorily.
- Authors write in their own style.
- No CI; no version control on most content.
- New hires are told "check the wiki" and spend their first week navigating chaos.
- Audits and diligence processes are painful — assembling evidence requires hunting.

**Investments at Level 1.** Whatever the tools cost (Notion ~SAR 100/user/month, Confluence similar). Effectively no labour budget — documentation is everyone's part-time job and nobody's full-time job.

**Returns.** Mediocre. Some content is helpful, some is harmful (stale content actively misleads).

**Typical organisation.** Series A, scaling from 10 to 30 employees. The founders have grown out of being able to personally hold the knowledge but have not yet invested in a documentation function.

**Failure mode that signals move up.** A meaningful incident is caused by stale documentation. An auditor or acquirer complains about documentation quality. The CTO realises that engineering productivity is being eaten by knowledge friction.

**Cost of remaining at Level 1.** Comparable to Level 0 on customer-facing waste, slightly better on internal waste. The hidden organisational tax is 5–8% of total engineering and support capacity.

## 5. Level 2 — Structured

**Description.** Documentation has a single source of truth (or two — internal and public). There is a style guide. The system is searchable. Categories exist. Authoring is more consistent. But there is no CI, no review process, no metrics.

**Evidence.**
- A primary docs site (Docusaurus, MkDocs, Confluence with structure).
- A style guide document, even if minimal.
- A consistent authoring pattern.
- Search works (Algolia DocSearch, Confluence search, GitBook search).
- Audience awareness — pages are written for someone.
- Pages have authors; updates happen on schedule.

**Investments at Level 2.** Tooling: SAR 50,000–100,000/year (Docusaurus is free; the cost is hosting and the Algolia DocSearch tier). Labour: 0.5–1 FTE technical writer.

**Returns.** Real but limited. Self-serve support starts to deflect tickets; new-hire ramp shortens; partner integration becomes possible without intensive hand-holding.

**Typical organisation.** Series B, 50–150 employees. A first technical writer or knowledge engineer is hired. The CTO has decided that documentation is a function, not a side task.

**Failure mode that signals move up.** Drift returns. The docs site is structured but content goes stale because no automation forces freshness. Style violations creep in because no linter catches them. The team realises they have built a fragile asset.

**Cost of remaining at Level 2.** The docs deliver maybe 30–50% of the value they could. Stale content periodically misleads. The hidden tax drops but does not disappear.

## 6. Level 3 — Versioned and Tested

**Description.** Documentation is treated as code (`01_documentation_as_code.md`). Markdown in git, pull-request review, CI link-checking, Vale prose linting, Markdownlint, broken-link automation, anchor-link discipline. The style guide is enforced. API documentation is generated from OpenAPI (`03_api_documentation_philosophy.md`). The internal/public boundary is governed (`04_internal_wiki_vs_public_docs.md`).

**Evidence.**
- All docs in git repositories.
- CI pipeline for docs (link-check, Vale, Markdownlint, build verification).
- PR template with audience tag, Diátaxis mode, review checklist.
- Style guide enforced by Vale.
- OpenAPI as source of truth for API reference.
- Internal/public/partner tier separation with publication workflow.
- Bilingual content with translation memory and freshness tracking (`06_translation_localization_of_docs.md`).
- Quarterly content audits.

**Investments at Level 3.** Tooling: SAR 100,000–200,000/year (Crowdin or Lokalise license, CI infrastructure, vector store for AI-assisted features, Algolia DocSearch enterprise tier). Labour: 2–4 FTE technical writers + part-time documentation tooling owner from platform engineering.

**Returns.** Substantial. Documentation freshness becomes structural rather than aspirational. Style consistency is enforced rather than negotiated. New API endpoints have generated docs automatically. The diligence-readiness improves materially.

**Typical organisation.** Series C, 150–500 employees. Documentation is a recognised function with its own budget and metrics.

**Failure mode that signals move up.** The docs are clean and current but the organisation cannot tell whether they are *useful*. Editorial decisions are still based on intuition rather than data. RODI is asserted rather than measured.

**Cost of remaining at Level 3.** Better than Level 2 by a factor of two or three. The cost is opportunity — the team is leaving 30% of potential value on the table because they cannot measure and prioritise.

## 7. Level 4 — Measured and Optimised

**Description.** Documentation has analytics (`05_documentation_metrics.md`). Engagement, outcome, deflection, and strategic metrics flow into dashboards. The editorial backlog is prioritised by data. RODI is calculated and reported. Documentation NPS is tracked. AI augmentation is in production (`07_ai_assisted_docs.md`). The docs system actively improves itself.

**Evidence.**
- Per-page analytics with helpful-vote tracking.
- Search-query analytics including zero-result queries.
- Support-ticket integration showing deflection and time-to-resolution improvements.
- Quarterly RODI calculation reported to leadership.
- Documentation NPS surveyed quarterly.
- AI-assisted drafting, freshness, gap detection in production.
- RAG search for in-product Q&A.
- Editorial-backlog prioritisation framework.
- A documentation-aware product process — product changes notify documentation; documentation changes notify product.

**Investments at Level 4.** Tooling: SAR 200,000–400,000/year (adds AI service costs, analytics tooling, in-product survey tooling). Labour: 4–8 FTE technical writers + 1 documentation engineer + 0.5 FTE documentation data analyst.

**Returns.** Multiplicative. Each editorial decision is informed by data; each gap is identified before it becomes a churn driver; each piece of investment is justified by RODI. Partner onboarding time drops further. Support deflection improves measurably. Customer NPS lifts.

**Typical organisation.** Late-stage SaaS or public companies. Stripe, Twilio, GitHub, Cloudflare, Atlassian operate around this level.

**Failure mode that signals move up.** The team is doing everything right but documentation is still reactive — responding to product changes after they ship. The next step is making documentation a leading indicator and driver of product.

**Cost of remaining at Level 4.** Modest. Most of the value is captured. The marginal step to Level 5 is hard and expensive.

## 8. Level 5 — Docs Drive Product

**Description.** Documentation is integrated into product development as a co-equal artefact. Specifications are written as docs. Design reviews include docs reviews. The act of writing the documentation for a feature surfaces design flaws — if the doc is hard to write, the feature is poorly designed. The docs corpus is used as input to product decisions (where do users get stuck? what are they confused about?). Some companies practise documentation-driven-development (DDD) where the doc precedes the code.

**Evidence.**
- Product specs are written in docs format and reviewed for docs quality.
- Feature kick-offs include "draft the customer-facing docs first" as a step.
- Docs writers participate in product planning.
- Product roadmap is informed by docs analytics.
- The phrase "the docs would be embarrassing to write for this feature" is a recognised veto signal in design reviews.
- Customer Q&A from docs RAG feeds product backlog directly.

**Investments at Level 5.** Tooling: similar to Level 4 plus integration with product and design tools (Figma plugins, product spec template integrations). Labour: 8+ FTE technical writers + multiple writers embedded in product teams + a Head of Documentation participating in product leadership.

**Returns.** Compound. Product quality improves because docs catch design flaws early. Customer satisfaction improves because product and docs ship together. Time-to-market improves because the documentation work is done in parallel with development rather than after.

**Typical organisation.** Best-in-class. Few companies operate consistently at this level. Those that do — Stripe, GitHub at its best, Basecamp — treat docs as central to product, not adjacent.

**Cost of moving to Level 5.** Organisational culture change. Not a tooling problem; a structure problem. Most companies stall at Level 4 because the leap to Level 5 requires the CEO and CPO to value documentation as a product input, not just an output.

## 9. Assessment Methodology

How does an organisation assess its current level? A structured assessment.

**Capability assessment.** For each of the six levels, check the capabilities listed. The organisation is at the highest level where it meets all (or most) of the capability checks.

**Evidence audit.** Independent review of evidence — sampled docs pages, CI configurations, metrics dashboards, NPS surveys. The audit either confirms the self-assessment or flags gaps.

**Stakeholder interviews.** Talk to docs producers (writers, engineers writing docs) and docs consumers (customers, partners, internal staff). The lived experience often differs from the org-chart picture.

**Quantitative metrics.** Where measurable, compute: average page age, helpful-vote rate, search zero-result rate, time-to-first-success for new integrators, new-hire ramp time. Compare to industry benchmarks.

**Diligence test.** Run a simulated diligence exercise: an acquirer asks for the documentation index, runbook list, post-mortem catalogue, API reference, integration guide. How quickly and completely can the organisation respond? The answer is highly indicative of maturity level.

SalisAuto's assessment, current state, conducted in March 2026:

| Capability | Status | Level |
|------------|--------|------:|
| Single source of truth | Yes | 2 |
| Style guide exists | Yes | 2 |
| Searchable | Yes | 2 |
| Docs in git | Yes | 3 |
| CI link-checking | Partial (per-PR, not nightly) | 2.5 |
| Vale enforced | Partial | 2.5 |
| OpenAPI as source of truth | Yes | 3 |
| Internal/public tiering | Yes | 3 |
| Bilingual with TM | Partial (Crowdin adoption in progress) | 2.5 |
| Per-page analytics | Partial (Plausible deployed; helpful-votes not yet) | 2.5 |
| Search analytics | Partial | 2.5 |
| Support deflection tracking | No | 2 |
| Documentation NPS | No | 2 |
| RODI calculated | No | 2 |
| AI augmentation | Partial (RAG search in beta) | 3 |
| Docs-driven product | No | 4 |

Overall: **Level 2.5**, with strong elements of Level 3 in API documentation, internal/public tiering, and the consolidation work itself. Gaps lie in metrics, NPS, RODI, and full AI augmentation rollout.

## 10. SalisAuto's Current State

The current state is shaped by SalisAuto's specific history. The consolidation work itself (the `_ORGANIZED`, `_TOPIC_FULL`, and `_TOPIC_EXPANSION_FULL` corpora) demonstrates Level 3 capability in execution: discoverable structure, audience tags, cross-references, consistent style. But the supporting infrastructure has not yet fully caught up. We have produced a corpus that demonstrates Level 3 discipline; we are now operationalising the tooling, metrics, and processes that sustain Level 3 over time and progress toward Level 4.

The strengths are:

- The corpus structure (themes, topics, subtopics) is mature.
- API documentation is OpenAPI-driven.
- Internal/public tiering is governed.
- The style guide and glossary are mature.
- Bilingual content exists across customer-facing docs.

The gaps are:

- Per-page analytics with helpful-vote tracking are partial.
- Support-deflection metrics are not joined to docs analytics.
- Documentation NPS is not yet measured.
- RODI is asserted but not calculated.
- AI-assisted use cases beyond RAG search are not in production.
- Crowdin adoption is in progress but not complete.
- Some legacy content predates the style guide and has not been brought into compliance.

These gaps are the work plan for the next twelve months.

## 11. SalisAuto's Target State

The target state, end-2027:

- **Customer-facing docs:** Level 4 (analytics, NPS, RODI, AI augmentation, optimised editorial backlog).
- **API and developer docs:** Level 4 (full SDK generation, OpenAPI-driven, samples in four languages, partner onboarding under five business days).
- **Internal docs:** Level 3 (versioned, tested, structured, with full ADR and runbook coverage).
- **Compliance docs:** Level 3 (audit-trail-grade, with evidence repository integrated to compliance management).

We do not target Level 5 across the board. Level 5 requires organisational culture change that does not happen on a roadmap; it emerges from sustained Level 4 practice. The aspiration is Level 5 for the API documentation surface (where it has the most leverage on partner ecosystem) by end-2028.

## 12. Investment Plan per Level Transition

Rough investment estimates for SalisAuto's specific path.

**Level 2.5 → Level 3 (customer-facing docs).** Timeline: 6 months. Investment: SAR 250,000 (Crowdin license fully deployed, CI pipeline hardened, content audit of legacy pages, Vale rules expanded, additional 1 FTE writer for catch-up). Returns: tighter content quality, deflection-rate uplift estimated at 15%.

**Level 3 → Level 3.5 (analytics foundation).** Timeline: 4 months. Investment: SAR 150,000 (helpful-vote widget rollout, support-system integration, Plausible expansion, dashboards). Returns: first quantitative editorial prioritisation, RODI baseline established.

**Level 3.5 → Level 4 (measured and optimised).** Timeline: 8 months. Investment: SAR 400,000 (NPS programme, AI-augmented use cases beyond RAG, additional 1 FTE writer to operate the AI-augmented workflow, data analyst part-time). Returns: documented RODI of 8x–12x, measurable customer NPS lift, faster partner onboarding.

**Level 4 → Level 5 (selected surfaces).** Timeline: 12 months. Investment: SAR 600,000 (embedded writers in product teams, product process changes, leadership commitment). Returns: difficult to attribute precisely but commonly associated with 10–20% improvement in product quality metrics.

Total investment through end-2028: roughly SAR 1.4M. Compared against the SAR 19,000/month (~SAR 230,000/year) of currently-measurable AI-augmented savings alone, the payback is favourable on a multi-year horizon.

## 13. Audience-Specific Maturity Targets

Different audiences justify different investment levels. Not every docset needs to be at the same maturity.

**Customer-facing docs (Saudi workshop owners, technicians).** Target: Level 4. High volume, direct revenue impact via retention.

**Partner integration docs (BNPL, insurance, fleet).** Target: Level 4 → Level 5. Each partner is high LTV; documentation directly affects integration speed.

**Internal engineering docs.** Target: Level 3. Sufficient for engineering productivity; further investment has diminishing returns inside the company.

**Internal operations docs (runbooks).** Target: Level 3 with reliability discipline (quarterly drills). The drills matter more than the absolute level.

**Compliance and audit evidence.** Target: Level 3 with audit-trail-grade integrity. Append-only, signed, retained per regulatory requirements.

**HR and people docs.** Target: Level 2. Low rate of change; high accuracy requirement; not a candidate for AI augmentation.

The audience-specific targets prevent over-investment in surfaces that don't return it and under-investment in surfaces that do.

## 14. Anti-Patterns and How to Avoid Them

**Anti-pattern: Tooling without governance.** Deploying Docusaurus, Vale, Crowdin, and Algolia does not produce maturity if there is no editorial process. Fix: process before tooling.

**Anti-pattern: Style guide without enforcement.** A style guide on the shelf does nothing. Fix: Vale rules; PR review checklist.

**Anti-pattern: Metrics without action.** Collecting analytics that no one acts on. Fix: editorial-backlog framework that consumes metrics weekly.

**Anti-pattern: AI without review.** Shipping AI-drafted content directly to public docs. Fix: human-in-the-loop on every public AI output.

**Anti-pattern: Translation as an afterthought.** Building English-first and translating later as a separate project. Fix: bilingual authoring model.

**Anti-pattern: Maturity-model theatre.** Self-assessing as Level 4 to look good in diligence without operating at Level 4. Fix: external audit; evidence-based assessment.

**Anti-pattern: Premature Level 5 ambition.** Trying to make docs drive product before the foundation is in place. Fix: stair-step. Get Level 3 right, then Level 4, before reaching for Level 5.

## 15. Use Cases

**Use Case 1 — Quarterly maturity review.** The Head of Documentation runs the assessment against the capability checklist. Reports to CTO and Board: "We have moved from Level 2.5 to Level 3 on customer-facing docs. Next quarter target: complete analytics foundation."

**Use Case 2 — Diligence response.** An acquirer's diligence team asks about documentation maturity. The Head of Documentation presents the model, the current-state assessment, evidence, and the trajectory. The acquirer credits the maturity in the diligence score.

**Use Case 3 — Budget defence.** The CFO asks why documentation should get an additional headcount. The Head of Documentation presents the Level 3 → Level 4 transition plan with quantified returns. Approval follows.

**Use Case 4 — Hiring framework.** When hiring a technical writer, the JD references the maturity model: "Driving SalisAuto's customer-facing docs from Level 3 to Level 4 over twelve months." Candidates self-select.

**Use Case 5 — Investor pitch.** In a fundraise, the CTO references documentation maturity as evidence of operational discipline. Investors familiar with the model recognise the signal.

## 16. Related Topics

- All other documents in `theme_15_documentation_km/` — each defines a capability at one or more levels
- `theme_14_process_excellence/` — broader process maturity context
- `theme_11_audit_compliance_playbooks/` — audit-grade documentation
- `theme_03_devops_engineering/` — engineering maturity parallel

## 17. Sources

- CMMI Institute. "CMMI Capability Maturity Model Integration".
- Information Mapping. "DocOps Maturity Model".
- Write the Docs. "Documentation Maturity".
- I'd Rather Be Writing (Tom Johnson). "Maturity Models for Technical Documentation".
- DORA / Accelerate research on engineering maturity (parallel framework).
- "Docs Like Code" — Anne Gentle.
- "Modern Technical Writing" — Andrew Etter.
- Forrester "Total Economic Impact of Documentation" reports.

## 18. Audiences

- CTO and VP Engineering
- Head of Customer Success
- Head of Documentation
- CFO (investment justification)
- CEO (strategic context)
- Acquirer technical diligence reviewers
- Investors performing technical evaluation
- Documentation leadership at peer companies (benchmarking)
