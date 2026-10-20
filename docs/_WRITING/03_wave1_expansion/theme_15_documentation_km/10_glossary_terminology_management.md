# Master Glossary and Terminology Management

## Executive Summary

A bilingual product operating in a regulated, industry-specific domain lives or dies by terminology discipline. At SalisAuto / SLIS-GMS, the gap between "invoice" and "tax invoice," between "part" and "spare part" (and their Arabic counterparts), between "service" and "labor," is the difference between ZATCA acceptance and rejection, between customer comprehension and confusion, between a junior translator's instinct and the legal team's intent. This document defines the master glossary — its governance, structure, term ownership model, translation workflow, integration with product UI and documentation, and the metrics that govern its health. The glossary is the single source of truth for every English-Arabic term used in product, marketing, documentation, contracts, and customer comms.

## Table of Contents

1. Why a Master Glossary Exists
2. Glossary Structure and Metadata
3. Term Ownership and Approval Workflow
4. Translation Control and Bilingual Parity
5. Integration with Product, Docs, and Contracts
6. Tooling, Search, and Surfacing
7. Governance, Disputes, and Versioning
8. Metrics, Maintenance, and Health

---

## 1. Why a Master Glossary Exists

Without centralized terminology, every team invents its own dialect. Engineering names a database field; the designer labels the UI differently; the technical writer documents a third term; the support agent uses a fourth in macros; the lawyer drafts contracts with a fifth. The customer sees five names for one concept and concludes — correctly — that the company does not have its act together. The cost surfaces in support volume ("what is the difference between line item and invoice item"), in failed translations (the Arabic word chosen by the Riyadh marketer is rejected by the Jeddah technical writer), and in regulatory risk (ZATCA validators are unforgiving of inconsistent invoice-element labels).

A master glossary solves four problems simultaneously: **internal coherence** (everyone refers to the same concept the same way), **bilingual parity** (every English term has one approved Arabic translation, not three), **regulatory anchoring** (terms with legal weight have explicit citations), and **onboarding speed** (a new employee learns the company's vocabulary in days, not months). The glossary is not a dictionary or an encyclopedia — it is a controlled vocabulary with binding authority.

## 2. Glossary Structure and Metadata

Each glossary entry carries 14 fields. The **canonical term** (the official English label, lowercase unless proper noun). The **canonical Arabic** (the official Arabic translation). The **definition** (one to three sentences in plain language, both EN and AR). The **part of speech** (noun, verb, adjective). The **status** (approved, draft, deprecated, contested). The **domain** (invoicing, parts, vehicles, scheduling, payments, integrations, security, HR, legal). The **owner** (a specific person, not a team). The **synonyms** (acceptable alternatives, EN and AR). The **forbidden synonyms** (terms specifically banned and why — useful when there is an obvious-but-wrong alternative). The **abbreviation** (if any, with rules for when abbreviation is appropriate). The **regulatory anchor** (URL or doc reference, if the term has legal weight). The **first introduced** (date the term entered the glossary). The **last reviewed**. And the **example sentence** (one EN and one AR sentence demonstrating correct use).

```
Sample Glossary Entry
─────────────────────
Term      : tax invoice
Arabic    : فاتورة ضريبية
Definition: A ZATCA-compliant invoice that includes
            VAT calculation and the supplier's VAT
            registration number.
Status    : approved
Domain    : invoicing
Owner     : Finance PM
Synonyms  : (none — "VAT invoice" forbidden)
Forbidden : "VAT invoice" (non-canonical, see ZATCA glossary)
Anchor    : ZATCA E-Invoicing Regulation Article 1
Last rev. : 2026-04-18
Example   : "The tax invoice must be submitted to ZATCA
            within 24 hours of issuance."
```

The glossary is structured, not free-form. A new entry cannot be saved with empty mandatory fields, and the controlled-vocabulary fields (status, domain) accept only the configured values.

## 3. Term Ownership and Approval Workflow

Each term has exactly one owner — a person with domain authority. Owners are listed publicly and accountable for accuracy, freshness, and dispute resolution. When a domain spans multiple owners (invoicing terms might involve Finance PM, Legal Counsel, and Compliance Lead), one is designated primary and the others are listed as reviewers.

Creating or modifying a term follows a controlled workflow. A drafter (any employee) proposes a new entry or change. The proposal enters a review queue visible to the relevant owners and a small terminology committee (representatives from product, engineering, design, legal, and localization). The committee meets weekly to triage proposals; common changes get approved in under 24 hours, contested changes go to a 7-day async discussion, and unresolved disputes escalate to the CPO or General Counsel depending on domain.

Approved terms are immediately published to the canonical glossary. The change history is preserved — every term carries an audit trail of who changed what when, and the prior canonical form is accessible for one year as a deprecated entry to support customers and integrators who may still be using the old terminology in their own docs.

## 4. Translation Control and Bilingual Parity

Bilingual parity is the hardest discipline. Arabic translations are not produced by tools — they are produced by qualified bilingual specialists who understand both general Modern Standard Arabic and Saudi-market industry usage. The auto-aftermarket domain in particular has a mix of MSA, Saudi colloquial usage, and English loanwords ("بريك" for brake, "إكستازي" for exhaust — both common in mechanic shops, both inappropriate in a tax invoice).

Translation decisions follow three rules. **Formality matches surface**: a tax invoice uses formal MSA; a mechanic mobile app uses approachable but professional language; an in-app empty-state message can use friendly tone. **Loanwords are documented**: when an English loanword is the dominant industry term, we adopt it explicitly with Arabic script transliteration as the canonical, and we document why MSA was rejected. **Dialect is constrained**: regional Saudi dialect is not used in canonical terminology — though dialect is allowed in support-agent free-text responses and marketing campaigns targeting specific regions.

Every approved English term must have an approved Arabic counterpart before either can be marked "approved." Drafts with only one language stay in "draft" status. This forces translation discipline up-front rather than as an after-thought.

## 5. Integration with Product, Docs, and Contracts

The glossary is useless if not surfaced where work happens. We integrate at five points. **In the design system**, every component that displays a label pulls from the glossary; a designer cannot publish a Figma component with a label that conflicts with canonical terminology. **In the engineering codebase**, i18n keys reference glossary IDs, and a CI lint flags any new UI string that does not match a glossary entry. **In documentation authoring**, a markdown lint detects use of forbidden synonyms and suggests the canonical term. **In contract templates**, defined terms are pulled from the glossary; a clause that introduces a term not in the glossary is flagged for review. **In customer comms templates**, the macro library references glossary entries — a macro using a forbidden synonym fails publish.

This deep integration means terminology drift gets caught at the moment it is introduced, not three months later when the customer asks why two product surfaces show different labels for the same concept.

## 6. Tooling, Search, and Surfacing

The glossary lives in a single CMS-style portal with a web UI, an API, and a CLI for engineers. The web UI supports search across EN, AR, and synonyms; faceted filtering by status, domain, and owner; and visual diffs of recent changes. The API powers the design-system, codebase, docs lint, and customer-comms integrations. The CLI lets engineers add a forbidden-synonym check to their pre-commit hooks.

For non-employees (translators, contractors, partners), a read-only export is published quarterly as a TBX (TermBase eXchange) file — a standard format consumed by CAT tools and translation management systems. This means external translators working on case studies or marketing content respect the same canonical terminology.

## 7. Governance, Disputes, and Versioning

The terminology committee is a real governance body, not a rubber stamp. It meets weekly for 30 minutes. The agenda is drafted by the localization lead from the queue. Decisions are recorded. Dissents are documented. The committee's authority is binding within its remit and overridable only by the CEO (in practice, only ever for regulatory anchoring disputes).

When a term changes — say, the canonical English shifts from "service order" to "repair order" because customer interviews showed strong preference — the change is versioned. Version 1 is preserved as deprecated; version 2 becomes the new canonical. The product UI is updated through the design system in the next release cycle, with a release note explaining the change to customers and a 90-day window where the old term redirects in search.

Contested terms get a special status: `contested`. This signals to all consumers (designers, engineers, writers) that the term is under active dispute and that the current canonical may change. Contested status motivates the committee to resolve disputes within 14 days rather than letting them linger.

```
Change Workflow
───────────────
draft ──► proposal ──► committee review ──► approved
                              │
                              └──► contested ──► resolution ──► approved
                                                              ──► rejected
```

## 8. Metrics, Maintenance, and Health

The glossary health dashboard tracks four metrics. **Coverage**: % of canonical UI strings backed by a glossary entry (target 95%). **Bilingual parity**: % of approved terms with both EN and AR (target 100% for approved). **Freshness**: % of entries within their review-due window (default 365 days, 180 days for regulatory). **Conflict rate**: number of CI/lint failures per 1,000 commits caused by glossary violations (a leading indicator of drift).

Maintenance is a weekly habit, not an annual project. The localization lead runs a weekly review of new draft proposals, stale entries, and dispute resolution. Quarterly, a deeper audit catches drift between glossary, product, and docs. Annually, an external auditor (often a vendor specializing in technical terminology) reviews the glossary for completeness and quality.

### Use Cases

**Use Case 1 — Designer prototyping a new invoice screen.** Opens Figma, adds a label, and the design system warns that "VAT invoice" is forbidden — the canonical is "tax invoice." Designer fixes it before review. Saves one round of design crit and one round of dev rework.

**Use Case 2 — Translation vendor working on case studies.** Receives the quarterly TBX export, loads it into their CAT tool, and produces translations consistent with internal terminology without back-and-forth. Saves two weeks of review cycles.

**Use Case 3 — Legal counsel reviewing a new MSA clause.** Notices a term used that is not in the glossary. Proposes it as a new entry. Committee reviews and approves within five business days. The clause is now backed by a defined term reused across all future contracts.

## Related Topics

- 06 KB Taxonomy and Information Architecture
- 01 In-product Contextual Help
- 04 Changelog and Release Notes Discipline
- Engineering principles handbook

## Sources

- ZATCA E-Invoicing Regulation glossary
- Internal customer research interviews
- Industry terminology standards (TBX, ISO 30042)
- Bilingual product reviews from native-Arabic editors

## Audiences

- Localization Lead and Translators
- Designers, Engineers, Technical Writers
- Legal Counsel and Compliance
- Product Marketing and Customer Marketing
