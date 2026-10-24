# Theme 15 — Documentation & Knowledge Management Practices: Overview

**Document type:** Theme overview / navigation document
**Audience:** CTO, VP Engineering, Head of Customer Success, technical writers, knowledge engineers, support leadership, training & enablement managers, acquirer technical due-diligence reviewers
**Status:** Production reference
**Related canonical topics:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/23_operations_runbooks.md`, `_TOPIC_FULL/25_customer_success.md`, `_TOPIC_FULL/19_api_reference.md`

---

## Executive Summary

SalisAuto (SLIS-GMS) has accumulated, over its build-out, a documentation surface that mirrors the scale of the platform itself: 290+ tables, 1,198 API endpoints, 174 portal pages, 24 distinct roles, ZATCA Phase 2 e-invoicing flows, NHTSA VIN decoding, neural-network failure prediction, Tabby/Tamara BNPL integrations, bilingual Arabic/English UI. None of this is operable — by a buyer's principal engineer, by a support agent on shift two, by an integration partner, by an acquirer's auditor — unless the documentation is itself a first-class system: discoverable, versioned, tested, owned, measured.

This theme codifies how SalisAuto treats documentation. Not as a side artefact written when the product manager remembers, but as code — versioned in git, reviewed in pull requests, linted by Vale and Markdownlint, link-checked in CI, deployed by Docusaurus or MkDocs, searched by Algolia DocSearch, measured by the same observability stack that measures the product. The nine companion documents in this folder expand on docs-as-code mechanics, the SalisAuto style guide, OpenAPI-driven API documentation, the internal/public boundary, documentation metrics, Arabic translation pipelines, AI-assisted maintenance, and a five-level documentation maturity model. Together they form the answer to a question every enterprise buyer eventually asks: *"How do we operate this thing on day-one after acquisition?"*

---

## Table of Contents

1. Why Documentation Discipline Matters at Scale
2. The Diátaxis Framework — Four Modes of Documentation
3. The Documentation Maturity Model
4. SalisAuto's Documentation Lineage — The Consolidation Work Itself
5. The Nine Documentation Pillars
6. The Docs-as-Ecosystem Mental Model
7. Audiences and the Audience Matrix
8. How To Use This Theme — Navigation Guide
9. Related Topics & Cross-References
10. Sources & Further Reading
11. Audiences

---

## 1. Why Documentation Discipline Matters at Scale

Documentation is the lowest-status, highest-leverage artefact in a software business. Nobody on a sales call asks to see your style guide. Nobody on an investor pitch asks to see your runbook index. Nobody at a product review asks how many "was this helpful?" votes the API reference accumulated last quarter. Yet every meaningful interaction the platform has with the outside world — every support ticket resolved, every integration shipped by a partner, every audit defended, every on-call escalation answered at 02:00, every new hire ramped in their first month — flows through documentation. When the documentation is good, everything downstream is cheap. When the documentation is bad, everything downstream is expensive.

SalisAuto sits at a particularly acute version of this curve. Consider what the platform demands documentation for:

**Regulatory documentation.** ZATCA Phase 2 e-invoicing has a 600-page technical specification. SAMA Open Banking has a 300-page security framework. PDPL has an executive regulation issued in 2023. Aramco's third-party-risk questionnaire alone runs to 180 questions. Every enterprise procurement process surfaces hundreds of compliance questions, and the answers must be findable, current, citation-grade, and bilingual. A platform that cannot produce a one-page security summary on demand loses deals to one that can.

**Product documentation.** Twenty-four roles, 174 portal pages, 1,198 endpoints. A workshop owner needs a getting-started flow. A service-bay technician needs a job-card walkthrough in Arabic. A fleet customer needs an SLA-grade integration guide. A BNPL partner needs an API reference with code samples in PHP, Python, JavaScript, and curl. A SAMA examiner needs an audit-trail explanation. Each of those is a different docset for a different audience.

**Operational documentation.** Postgres has a primary and a replica. BullMQ has six worker classes. The neural network has a training pipeline. There are runbooks for invoice-email failures, payment-gateway timeouts, ZATCA platform outages, AWS region degradation, OpenAI quota exhaustion. An on-call engineer who cannot find the runbook in 60 seconds may as well not have one.

**Internal knowledge.** Why is the multi-tenant schema scoped by `tenant_id` rather than schema-per-tenant? Why did we choose Drizzle over Prisma in 2024? Why is the BullMQ queue named `outbound-zatca-v2`? Without architecture decision records (ADRs), every new hire re-litigates settled debates and every long-tenured engineer becomes a single point of knowledge failure.

**Customer-facing knowledge.** A self-serve customer who cannot find the answer in docs submits a support ticket. A support ticket costs the business roughly $15–40 in agent-time, in opportunity cost, and in customer dissatisfaction. The marginal cost of resolving the question through a well-indexed docs article is approximately zero. The Return on Documentation Investment (RODI) at the customer-success layer is one of the highest in software economics, and we measure it.

**Salability documentation.** Day-one of an acquirer's diligence, the room demands the docs index. Days two-through-ten, they read it. If the docs are sparse, fragmented, stale, untestable, the diligence team marks down the platform's quality. If the docs are organised, current, internally consistent, version-controlled, search-indexed, the diligence team treats the platform as enterprise-grade. The valuation multiple swings on this.

Documentation, in other words, is not a cost centre. It is one of the cheapest sources of compounding leverage in the entire business. The companies that figured this out — Stripe, Twilio, GitHub, Auth0, Cloudflare — built brand equity, partner ecosystems, developer trust, and acquisition multiples on the back of documentation. The companies that did not figured out instead that they were paying for it in every support ticket, every churned customer, every botched integration, every diligence markdown, every new-hire ramp cycle. SalisAuto chooses to treat documentation as infrastructure.

## 2. The Diátaxis Framework — Four Modes of Documentation

Most documentation is bad because it tries to be everything at once. A page that mixes a tutorial with reference material confuses the beginner and frustrates the expert. A page that mixes how-to instructions with conceptual explanation buries the task in theory and the theory in tasks. The Diátaxis framework, articulated by Daniele Procida and now adopted by Django, Cloudflare, Gatsby, NumPy, and dozens of other major projects, asserts that documentation has exactly four irreducible modes, distinguished by two axes: practical-vs-theoretical and study-vs-work.

```
                  PRACTICAL                  THEORETICAL
            +----------------------+----------------------+
   STUDY    |     TUTORIALS        |     EXPLANATION      |
  (acquire) |  ("learn by doing")  |   ("understanding")  |
            +----------------------+----------------------+
   WORK     |     HOW-TO GUIDES    |     REFERENCE        |
  (apply)   |  ("solve a problem") |   ("look it up")     |
            +----------------------+----------------------+
```

**Tutorials** are lessons. They take a beginner from zero to a first success, guaranteed. The user is studying, not working. The tutorial author guarantees the outcome, takes responsibility for every detail, makes choices on the user's behalf. A tutorial does not say "you can configure this in five ways"; it picks one. A tutorial is judged by whether the learner completes it.

**How-to guides** are recipes. They assume the user has a problem and competence. They produce a result through a series of steps. They do not teach concepts; they assume them. They are not lessons; they are work. A how-to guide ("How to enable ZATCA Phase 2 e-invoicing for an existing tenant") presupposes the user understands what e-invoicing is and is working through a real situation.

**Reference** is description. It is the information needed to use the tool — API endpoints, configuration parameters, schema fields, error codes, CLI flags. Reference is dry, accurate, exhaustive. It does not explain; it documents. The API reference for `POST /invoices` lists every field, every constraint, every response code, in the same structure as every other endpoint. Users do not read reference; they search it.

**Explanation** is discussion. It illuminates the *why*. It is the document an engineer reads on Sunday with a coffee. It connects concepts, explores trade-offs, traces history. Explanation does not teach a beginner how to do anything (that is the tutorial's job), and it does not help someone solve a current problem (that is the how-to's job). It builds the mental model that makes everything else cohere.

SalisAuto's documentation is organised along Diátaxis. Tutorials live under `/docs/tutorials/` and are owned by Customer Success. How-to guides live under `/docs/guides/` and are owned by whichever team owns the underlying feature. Reference lives under `/docs/reference/` and is largely generated from the OpenAPI specification and the database schema. Explanation lives under `/docs/explanation/` and is owned by Engineering — the architecture decision records, the data-model discussion, the security model. A new contributor learns the framework on day-one of onboarding. Every new doc, before merge, is tagged with its Diátaxis mode, and reviewers reject pages that mix modes. The structure compounds: as the platform grows, the docs grow predictably rather than chaotically.

## 3. The Documentation Maturity Model

Documentation, like any engineering practice, can be assessed against a maturity model. The model we use (detailed in `08_documentation_maturity_model.md`) is a five-level adaptation of the CMMI / DocOps maturity ladders:

| Level | Name | Description | Typical Org |
|------:|------|-------------|-------------|
| 0 | None | No documentation. Tribal knowledge only. | Pre-seed startup |
| 1 | Ad-hoc | Documentation exists but is scattered, stale, ungoverned. | Seed-stage |
| 2 | Structured | Single source of truth, basic style guide, search works. | Series A |
| 3 | Versioned & Tested | Docs-as-code, CI link-checking, content reviews. | Series B/C |
| 4 | Measured & Optimised | Analytics drive content prioritisation, NPS tracked. | Late-stage |
| 5 | Docs-Driven Product | Docs surface gaps before product does. | Stripe / Twilio class |

SalisAuto today sits between Level 2 and Level 3. Most domain documentation exists; the OpenAPI spec is current; the architecture overview is written; the runbook index is partial. We have not yet implemented CI-enforced link-checking or Vale-driven prose linting on every PR. We do not have unified analytics across the internal and public docs. We have made no investment in translation memory. The target state, against which we are working, is Level 4 for customer-facing docs by end-2026 and Level 4 across all docsets by end-2027.

The maturity model is not a vanity exercise. Each level corresponds to specific investments — tooling, FTE, processes — and to specific outcomes — first-contact-resolution rates, partner integration time, on-call MTTR, new-hire ramp. Acquirers, when they perform technical diligence, increasingly use documentation maturity as a proxy for engineering maturity. A platform at Level 4 commands a higher multiple than a platform at Level 2.

## 4. SalisAuto's Documentation Lineage — The Consolidation Work Itself

A reflexive note. The documentation in `C:\docs\_ORGANIZED\` and `C:\docs\_TOPIC_FULL\` and the expansion in `C:\docs\_TOPIC_EXPANSION_FULL\` is itself the largest single act of documentation engineering in SalisAuto's history. It began with a sprawl: README files, scattered Markdown notes, screenshots, half-finished investor decks, ZATCA compliance write-ups, vendor responses, board memos. The consolidation effort organised this into a navigable corpus: thirty-four canonical topics in `_TOPIC_FULL/`, briefs in `_TOPIC_BRIEFS/`, seventeen expansion themes (of which this is theme fifteen), each with eight to twelve subtopics, each subtopic a standalone four-thousand-to-five-thousand-word document with executive summary, table of contents, sections, tables, ASCII diagrams, use cases, related-topics cross-references, sources, and audience tags.

This act of consolidation has produced, as a side-effect, a SalisAuto-specific demonstration of documentation discipline. We can show, to any acquirer, partner, or auditor:

- A discoverable hierarchy — themes, topics, subtopics.
- Cross-references that resolve — every "see also" link points to a real document.
- Audience tags on every document — the reader knows whether the document is for them.
- A consistent structure — every document of a given type follows the same template.
- A canonical glossary and bilingual considerations.
- A clear lineage between source material (the original notes) and consolidated documents.

The act of producing this corpus *is* the proof-of-concept for the practices documented in this theme. We did not write a docs-style-guide and then ignore it; we wrote it and then used it on the consolidation itself. We did not write a Diátaxis-aware organisation and then mix modes; we wrote it and then sorted documents accordingly. The artefact in your hand is the practice it describes.

The lineage matters for a second reason: it tells acquirers and auditors that the documentation is not theatre. Companies frequently produce a polished "executive overview" deck for diligence and have nothing behind it. SalisAuto's documentation goes from one-page executive summaries down through topic briefs, full topics, and theme expansions, with every layer cross-referencing the next. An auditor who pulls thread A on page one can follow it through five layers of detail without losing context. That is what enterprise-grade documentation looks like.

## 5. The Nine Documentation Pillars

This theme is structured into nine companion documents (plus a discovered-opportunities catalogue). Each pillar addresses a specific dimension of documentation practice that SalisAuto must operationalise.

```
+--------------------------+----------------------------------+
| Pillar                   | Subject                          |
+--------------------------+----------------------------------+
| 01 Docs as Code          | git, PR review, CI, linters      |
| 02 Style Guide           | voice, tone, structure, glossary |
| 03 API Documentation     | OpenAPI, generated + handwritten |
| 04 Internal vs Public    | audience boundaries              |
| 05 Documentation Metrics | analytics, NPS, ROI              |
| 06 Translation/L10n      | Arabic, RTL, glossary, memory    |
| 07 AI-Assisted Docs      | Claude/GPT, RAG search, gaps     |
| 08 Maturity Model        | Level 0 -> 5, investments        |
| 09 Additional Topics     | discovered opportunities         |
+--------------------------+----------------------------------+
```

**Pillar 1 — Documentation as Code** treats docs as software. Markdown files in git, pull-request review, CI link-checking, Vale prose linting, Markdownlint, broken-link automation, anchor-link discipline, MDX where component embedding is needed, plain Markdown everywhere else. This is the foundational layer; everything above it depends on it.

**Pillar 2 — Style Guide** is the SalisAuto voice. Bilingual considerations, terminology (the official platform glossary), sentence-length norms, active vs passive voice, how to write a runbook, how to write an API reference, how to write a how-to vs a concept doc. The style guide enforces consistency across thousands of pages and dozens of authors.

**Pillar 3 — API Documentation Philosophy** establishes OpenAPI/Swagger as the single source of truth for the 1,198 endpoints. Generated reference + handwritten guides. Code samples in curl, JavaScript, Python, PHP. Versioning. Deprecation notices. A maintained changelog.

**Pillar 4 — Internal Wiki vs Public Docs** draws the audience boundaries. Architecture decision records and post-mortems stay internal. User guides, integration guides, API references go public. Each audience needs different voice, structure, depth, and security review before publication.

**Pillar 5 — Documentation Metrics** quantifies the impact. Page views, search queries, helpful-vote scores, time-to-resolution for support tickets resolved by docs, documentation NPS, RODI. What gets measured gets prioritised.

**Pillar 6 — Translation & Localization** addresses the Arabic reality. Saudi customers read in Arabic. Technical translation is hard: which Arabic term for "API endpoint" or "neural network"? RTL display. Glossary management. Translation-memory tools (Crowdin, Lokalise, Phrase). In-context translation reviews.

**Pillar 7 — AI-Assisted Documentation** leverages Claude, GPT, and embedding-based RAG to maintain freshness, generate drafts, detect gaps, summarise pages, power semantic search. AI does not replace the technical writer; it makes the technical writer ten times more productive.

**Pillar 8 — Documentation Maturity Model** is the assessment lens. Where are we today? Where should we be? What does each level cost? What does each level return?

**Pillar 9 — Discovered Additional Opportunities** catalogues the ten-to-twenty-five topics that surfaced during this theme's writing but did not warrant a standalone pillar — knowledge-base architecture, video documentation, interactive sandboxes, changelog discipline, etc.

## 6. The Docs-as-Ecosystem Mental Model

A useful frame, articulated by the Write the Docs community, is that documentation is not a single artefact but an ecosystem. A user with a problem rarely follows a single linear path through documentation. They land somewhere — perhaps a Google search result, perhaps a link from a support ticket, perhaps a colleague's Slack message — read enough to orient, jump to a related page, scan a code sample, copy it, paste it, fail, search for the error message, land on a troubleshooting page, succeed, and move on.

This means documentation must be designed as a graph, not a tree. Every page must answer three questions immediately:

1. **What is this?** A one-sentence summary at the top.
2. **Who is this for?** An explicit audience tag.
3. **What else might I want?** A "related topics" footer.

Every page must be discoverable from multiple paths. Every page must work as an entry point. Every page must terminate gracefully — sending the user onward to the next likely page, not leaving them stranded.

The ecosystem model is what makes the difference between a docs site that frustrates and one that delights. The frustrating docs site requires the user to know the table of contents. The delightful docs site lets the user enter anywhere and reach anywhere. This is achievable only through deliberate cross-referencing — what we call the "related topics discipline" — and through full-text search (Algolia DocSearch, Typesense, MeiliSearch) that indexes the entire corpus, including the explanation content that conventional documentation systems often hide.

## 7. Audiences and the Audience Matrix

SalisAuto's documentation serves nine primary audiences. Each has different needs.

| Audience | Cares About | Wants Format |
|----------|-------------|--------------|
| Workshop owner (Arabic) | Daily ops, billing, ZATCA | Step-by-step in Arabic, screenshots |
| Workshop owner (English) | Daily ops, billing, ZATCA | Step-by-step, screenshots |
| Service technician | Job-card flow | Mobile-friendly, Arabic |
| Fleet customer (enterprise) | Integration, SLA, reporting | Reference + how-to |
| BNPL/payment partner | API spec, code samples | OpenAPI + samples |
| Insurance partner | Claims integration | API + workflow guides |
| Internal engineer | Architecture, runbooks | Markdown in git |
| Support agent | Troubleshooting, FAQs | KB articles, search |
| Auditor / acquirer | Controls, lineage | Executive PDFs |

The audience matrix governs every documentation decision. A how-to written for a workshop owner uses screenshots, simple Arabic, no technical jargon. A how-to written for a BNPL partner uses code samples, OpenAPI references, security considerations. The same underlying feature may have three or four documentation surfaces, each tuned to its audience. This is not duplication; it is service.

## 8. How To Use This Theme — Navigation Guide

If you are a **technical writer or knowledge engineer** joining SalisAuto, read in order: 01 (docs-as-code mechanics), 02 (style guide), 03 (API), then the rest.

If you are a **CTO or VP Engineering**, read the overview (this document), 04 (internal vs public boundary), 08 (maturity model). Use the maturity model to set quarterly targets.

If you are a **head of customer success**, read 05 (metrics) and 06 (translation), because most of the support-resolution gains live there.

If you are an **acquirer's technical diligence reviewer**, read the overview, then 08 (maturity model), then 04 (governance). Audit the consolidation lineage itself by browsing `_ORGANIZED/`, `_TOPIC_FULL/`, and `_TOPIC_EXPANSION_FULL/` and verifying the cross-references resolve.

If you are an **AI/automation engineer**, read 07 (AI-assisted docs) and consider where to apply RAG search, freshness checks, and draft generation.

## 9. Related Topics & Cross-References

- `_TOPIC_FULL/04_platform_architecture.md` — the system the documentation describes
- `_TOPIC_FULL/19_api_reference.md` — the API documentation surface
- `_TOPIC_FULL/23_operations_runbooks.md` — the operational documentation surface
- `_TOPIC_FULL/25_customer_success.md` — the documentation-as-deflection layer
- `theme_03_devops_engineering/` — engineering practices that documentation supports
- `theme_05_customer_lifecycle/` — where customer-facing docs deliver value
- `theme_14_process_excellence/` — the broader process discipline that includes docs
- `theme_11_audit_compliance_playbooks/` — the auditor's view of documentation evidence

## 10. Sources & Further Reading

- Procida, Daniele. "Diátaxis: A Systematic Framework for Technical Documentation Authoring." https://diataxis.fr/
- Write the Docs community. "Documentation Guide." https://www.writethedocs.org/guide/
- Bloch, Heidi. "Docs as Code." https://www.docslikecode.com/
- Google. "Technical Writing Courses." https://developers.google.com/tech-writing
- Microsoft. "Microsoft Writing Style Guide." https://learn.microsoft.com/style-guide
- Stripe Docs and Twilio Docs as exemplars.
- Forrester. "The Business Value of Documentation." 2024.
- DORA / DevOps Research and Assessment. State of DevOps Report (annual).
- Vale (https://vale.sh/), Markdownlint, Docusaurus, MkDocs, Algolia DocSearch.

## 11. Audiences

- CTO / VP Engineering — strategic prioritisation
- Head of Customer Success — support deflection
- Technical writers and knowledge engineers — practitioners
- Engineering managers — owners of internal docs
- Acquirer technical diligence reviewers — evidence of maturity
- Localization leads — Arabic and bilingual considerations
- AI/automation engineers — RAG and AI-assisted maintenance
