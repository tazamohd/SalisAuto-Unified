# Discovered Additional Opportunities — Documentation & Knowledge Management

**Document type:** Discovery catalogue / backlog
**Audience:** Documentation leadership, knowledge engineers, product strategy, CTO, Head of Customer Success
**Status:** Open backlog (subject to prioritisation)
**Related:** All documents in `theme_15_documentation_km/`

---

## Executive Summary

While drafting Theme 15, additional documentation and knowledge-management topics surfaced that did not warrant a standalone pillar but materially affect SalisAuto's documentation operations. Each entry below identifies the topic, the gap or opportunity, the rough effort estimate, the audience served, and the prioritisation signal. These are candidates for future expansion either as standalone documents within this theme, as additions to existing pillars, or as discrete projects in the documentation roadmap.

The catalogue runs to twenty-two entries spanning content architecture, contribution workflows, knowledge-base design, in-product help, video and visual documentation, accessibility, search engineering, and adjacent disciplines (community, education, certification). Each is sized rather than detailed; this is a backlog, not a treatise. Prioritisation should be performed by the Head of Documentation in collaboration with Customer Success and Engineering, using the editorial-backlog framework from `05_documentation_metrics.md`.

---

## Table of Contents

1. How This Catalogue Was Generated
2. The Twenty-Two Topics
3. Prioritisation Guidance
4. Related Topics
5. Audiences

---

## 1. How This Catalogue Was Generated

During the drafting of the eight pillar documents in Theme 15, every reference to "this is a topic in its own right" or "covered separately" or "out of scope for this document" was captured. The captures were de-duplicated, clustered, sized, and recorded below. The intent is not that all topics be expanded — some will be folded into existing pillars; some will be deferred indefinitely; some will trigger product work rather than documentation work. The intent is that nothing is lost.

## 2. The Twenty-Two Topics

### 2.1 Knowledge Base Architecture and Taxonomy

**Gap.** The SalisAuto KB has accumulated organically. Taxonomy was retrofitted rather than designed. As article count grows past five hundred, findability degrades.

**Opportunity.** Design a deliberate taxonomy (facets: audience, feature area, severity, language, recency). Implement faceted search. Re-tag existing articles.

**Effort.** Medium — one writer-month for design plus two writer-months for re-tagging.

**Audience served.** Support agents (faster article location), customers (faster self-serve).

**Priority signal.** Medium-high — pays off as KB grows.

### 2.2 In-Product Contextual Help

**Gap.** Documentation lives at `docs.salisauto.com`. Customers in the product must context-switch to find it. Many do not.

**Opportunity.** Embed contextual help in the product UI: hover-cards on complex fields, side-panel help that reads the current route, "?" icons that deep-link to relevant docs.

**Effort.** Large — requires product engineering involvement, design system work, and content adaptation.

**Audience served.** Workshop owners, technicians, fleet managers (in-context help dramatically improves task completion).

**Priority signal.** High — among the highest-RODI documentation investments because it intercepts confusion at the point of need.

### 2.3 Video Documentation Strategy

**Gap.** Brief mention in `02_docs_style_guide.md`. No comprehensive strategy for when video adds value, when it does not, and how it is produced, captioned, hosted, maintained, and translated.

**Opportunity.** A full video documentation strategy covering tutorial videos, feature walkthroughs, customer-success training, internal training, production workflow, hosting (Cloudflare Stream vs YouTube), captioning pipelines, and freshness management.

**Effort.** Medium — one writer-month for strategy plus ongoing production costs.

**Audience served.** Visual learners; Arabic-speaking technicians (videos with Arabic narration are particularly valuable); new-hire training.

**Priority signal.** Medium.

### 2.4 Interactive Sandboxes and Playgrounds

**Gap.** API documentation is mostly static. Some endpoints have "try it out" widgets via Redoc, but there is no comprehensive sandbox where developers can run real flows against a SalisAuto test environment.

**Opportunity.** A managed sandbox with seed data, partner test accounts, replayable scenarios. Integrated into the docs site as "try this flow live".

**Effort.** Large — requires platform investment, ongoing operational cost.

**Audience served.** External developers, BNPL partners, insurance partners.

**Priority signal.** Medium — partner-onboarding accelerator.

### 2.5 Changelog Discipline Across Surfaces

**Gap.** API changelog is established (`03_api_documentation_philosophy.md`). Product changelog (for end-users), SDK changelog, partner-API changelog, internal-engineering changelog are not consistently structured.

**Opportunity.** A canonical changelog framework applied to each surface, with appropriate audience tuning. RSS, email, webhook publication.

**Effort.** Small — process-heavy rather than tool-heavy.

**Audience served.** All audiences; particularly partners and integrations.

**Priority signal.** Medium-high — low effort, high consistency benefit.

### 2.6 Documentation Onboarding for New Engineers

**Gap.** New engineers are pointed to "the docs" without a curated onboarding path. They drift.

**Opportunity.** A first-week curriculum: which ADRs to read, which architecture pages, which runbooks to be familiar with, which contribution standards to follow. Tracked with checklists.

**Effort.** Small — one engineer-week for curriculum design.

**Audience served.** New engineers.

**Priority signal.** High — accelerates ramp time meaningfully.

### 2.7 Customer Success Documentation

**Gap.** Customer Success has playbooks (onboarding, escalation, churn-rescue) that exist in scattered Notion pages. They are not treated as part of the documentation system.

**Opportunity.** Pull CS playbooks into the docs-as-code system with the same discipline as engineering runbooks.

**Effort.** Medium — three writer-weeks to migrate and standardise.

**Audience served.** Customer Success Managers, support agents.

**Priority signal.** High — CS effectiveness scales with playbook quality.

### 2.8 Sales Enablement Documentation

**Gap.** Sales has its own knowledge surface (battle cards, objection handling, competitive intelligence). Currently in a sales-enablement tool (e.g., Highspot, Seismic) separate from the docs system.

**Opportunity.** Consider whether sales enablement should remain separate or share infrastructure with docs. Define the boundary.

**Effort.** Small — architectural decision rather than build.

**Audience served.** Sales team.

**Priority signal.** Low — sales-specific tooling has strong existing markets; integration may not be net-positive.

### 2.9 Compliance Documentation Lineage

**Gap.** Compliance evidence (ZATCA configurations, SAMA Open Banking attestations, PDPL records) is documented but the lineage to the operating system is not always traceable.

**Opportunity.** A lineage layer linking compliance documentation to runtime evidence (logs, configurations, monitoring data). Critical for SOC 2 and PCI DSS audits.

**Effort.** Large — requires engineering, compliance, and documentation collaboration.

**Audience served.** Auditors, compliance team.

**Priority signal.** High — driven by audit cadence.

### 2.10 Decision Logs Beyond ADRs

**Gap.** ADRs cover architectural decisions. Many decisions (product, commercial, organisational) are made without an ADR-equivalent record.

**Opportunity.** Decision log discipline across functions: product DRs, commercial DRs, organisational DRs.

**Effort.** Small — process design.

**Audience served.** Future selves; new hires; leadership consistency.

**Priority signal.** Medium.

### 2.11 Postmortem Library and Cross-Referencing

**Gap.** Post-mortems exist (`04_internal_wiki_vs_public_docs.md`) but are not aggressively cross-referenced or surfaced as a learning corpus.

**Opportunity.** A post-mortem library with tagging by service, root cause, contributing factors, and follow-up status. Periodic readouts (monthly post-mortem review).

**Effort.** Small — process plus tagging.

**Audience served.** Engineering org, on-call rotation.

**Priority signal.** High — incidents are expensive; learning from them compounds.

### 2.12 Visual System and Diagrams Library

**Gap.** Diagrams across the docs are inconsistent in style. Some are ASCII, some Mermaid, some Excalidraw, some PowerPoint imports.

**Opportunity.** A visual system: standard colours, fonts, shapes, conventions. A diagrams library that can be reused. A tool selection guide (when to use which diagrammer).

**Effort.** Medium — designer-week plus writer-week.

**Audience served.** Every audience (visuals aid comprehension).

**Priority signal.** Medium.

### 2.13 Accessibility Auditing for Docs

**Gap.** WCAG AA compliance is asserted but not regularly audited. Screen-reader testing is occasional.

**Opportunity.** A quarterly accessibility audit programme: automated (axe, Lighthouse) plus manual (screen-reader walkthrough).

**Effort.** Small — quarterly cadence.

**Audience served.** Users with disabilities; regulatory compliance (some jurisdictions have legal requirements).

**Priority signal.** Medium — modest cost, real benefit.

### 2.14 SEO for Documentation

**Gap.** Public docs SEO is incidental. We do not actively optimise for organic discovery.

**Opportunity.** SEO programme: keyword research per page, meta descriptions, structured data (schema.org SoftwareApplication, HowTo, FAQPage), sitemaps, internal linking, Arabic SEO considerations.

**Effort.** Medium — three writer-weeks plus ongoing tuning.

**Audience served.** Prospective customers in the discovery phase, integration developers searching for Saudi automotive APIs.

**Priority signal.** Medium-high — top-of-funnel acquisition driver.

### 2.15 Documentation Branding

**Gap.** Docs site visual identity is functional but not branded. Misses an opportunity for trust signalling.

**Opportunity.** Brand-aligned docs theme with SalisAuto identity, Saudi-aware visual elements, dark mode, RTL polish.

**Effort.** Small — design-week plus implementation-week.

**Audience served.** Every reader; trust effect.

**Priority signal.** Low — cosmetic but cumulatively valuable.

### 2.16 Community Forum / Q&A

**Gap.** No customer-to-customer Q&A. Every question routes to support.

**Opportunity.** A community forum (Discourse, Discord, or in-product) where customers help each other. Moderated, with SalisAuto staff participation.

**Effort.** Large — requires moderation capacity, operational discipline, integration with docs and KB.

**Audience served.** Customer ecosystem.

**Priority signal.** Low-medium — depends on customer base appetite. May be premature.

### 2.17 Education and Certification

**Gap.** No formal customer education programme. Partners and customers learn ad-hoc.

**Opportunity.** A SalisAuto Academy with structured courses, certifications, badges. Particularly valuable for the BNPL and insurance partner channels.

**Effort.** Large — multi-quarter programme.

**Audience served.** Partners, customer admins, integration developers.

**Priority signal.** Medium — strategic; deferred until partner ecosystem maturity warrants.

### 2.18 Documentation for AI Agents

**Gap.** Documentation is written for humans. As more customer and partner interactions are mediated by AI agents (their own AI assistants reading our docs), the docs may need adaptation.

**Opportunity.** Add machine-readable annotations, llms.txt files, structured data optimised for retrieval-augmented generation by external agents.

**Effort.** Small — incremental annotations.

**Audience served.** AI agents acting on behalf of users.

**Priority signal.** Medium — emerging concern.

### 2.19 Documentation Roadmap Publication

**Gap.** Customers do not know what documentation is coming. They cannot plan around it.

**Opportunity.** A public documentation roadmap, similar to a product roadmap. "Coming next: BNPL integration guide refresh; Q3: Arabic technician training videos."

**Effort.** Small — process plus a page.

**Audience served.** Partners, customers planning integrations.

**Priority signal.** Low — nice to have.

### 2.20 Glossary Coverage Expansion

**Gap.** Glossary covers 287 terms. Many more domain terms warrant entries.

**Opportunity.** A systematic glossary expansion: pull every capitalised noun and every domain-specific phrase from the corpus, evaluate for glossary inclusion, add or document the rationale for exclusion.

**Effort.** Medium — two writer-months.

**Audience served.** Translators, writers, AI augmentation prompts.

**Priority signal.** Medium-high — leverages every downstream tool.

### 2.21 Internal Knowledge Capture from Slack and Meetings

**Gap.** Significant operational knowledge lives in Slack threads and meeting recordings. It is not captured in documentation.

**Opportunity.** A pipeline (potentially AI-assisted) that identifies high-value Slack discussions and meeting outcomes, drafts documentation candidates, surfaces them to the writer team.

**Effort.** Medium — process plus AI tooling.

**Audience served.** Internal engineering, future hires.

**Priority signal.** Medium — addresses the largest source of undocumented knowledge.

### 2.22 Documentation Governance Charter

**Gap.** Documentation governance is implicit. There is no single charter document defining roles, responsibilities, escalation paths, and review cadences.

**Opportunity.** A documentation governance charter: who owns what, who reviews what, how disagreements are resolved, how the model evolves.

**Effort.** Small — one document.

**Audience served.** Documentation team, partners, governance committee.

**Priority signal.** High — codifies the implicit, prevents drift.

## 3. Prioritisation Guidance

Prioritising twenty-two topics requires sequencing. A suggested sequence based on RODI and prerequisite chains:

**Immediate (next quarter):**
- 2.22 Documentation Governance Charter (codifies what is implicit)
- 2.6 Engineering Onboarding Curriculum (high ramp-time benefit, low cost)
- 2.11 Postmortem Library (incidents are expensive; this compounds learning)
- 2.5 Changelog Discipline (low effort, high consistency)

**Next two quarters:**
- 2.2 In-Product Contextual Help (highest-RODI customer-facing investment)
- 2.7 Customer Success Documentation (CS effectiveness)
- 2.9 Compliance Lineage (audit cadence)
- 2.20 Glossary Expansion (leverages everything else)
- 2.14 SEO for Documentation (acquisition lever)

**Year two:**
- 2.1 KB Taxonomy
- 2.3 Video Documentation Strategy
- 2.4 Interactive Sandboxes
- 2.12 Visual System
- 2.18 Documentation for AI Agents

**Defer or deprioritise:**
- 2.8 Sales Enablement (separate tooling may serve better)
- 2.15 Branding (cosmetic)
- 2.16 Community Forum (premature for current customer-base scale)
- 2.17 Education and Certification (strategic deferral)
- 2.19 Documentation Roadmap Publication (nice-to-have)

This sequencing is a starting point. Actual prioritisation should be performed by the Head of Documentation using current data (search analytics, support ticket clusters, partner feedback) and the editorial-backlog framework from `05_documentation_metrics.md`.

## 4. Related Topics

- All other documents in `theme_15_documentation_km/`
- `theme_05_customer_lifecycle/` — CS and KB topics
- `theme_03_devops_engineering/` — runbook and incident topics
- `theme_11_audit_compliance_playbooks/` — compliance evidence
- `theme_06_brand_marketing_assets/` — visual system and branding

## 5. Audiences

- Documentation leadership (primary)
- Knowledge engineers
- Product strategy
- CTO
- Head of Customer Success
- Engineering managers (for engineering-adjacent items)
