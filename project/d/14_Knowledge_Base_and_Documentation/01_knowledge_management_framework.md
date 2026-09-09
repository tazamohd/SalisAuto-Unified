# Knowledge Management Framework

| | |
|---|---|
| **Audience** | Leadership, operations, every document owner at SALIS AUTO |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_documentation_standards.md](02_documentation_standards.md), [03_kb_article_templates.md](03_kb_article_templates.md), [../17_Help_Center_and_Support/README.md](../17_Help_Center_and_Support/README.md), [../99_Archive/01_archive_policy_and_retention.md](../99_Archive/01_archive_policy_and_retention.md) |

## Summary

This document defines how SALIS AUTO captures, organizes, owns, and retires knowledge across the company. It sets the workspace architecture, the document types we recognize, the lifecycle rules that keep content trustworthy, and the maturity model we use to judge progress. It exists because a 156-module, 24-role platform serving Arabic-first customers cannot be supported, sold, or audited from tribal memory.

## Principles

1. **Write it down once, link to it forever.** Duplicated content drifts; links do not.
2. **Owners are named; orphan documents are deleted.** Every page carries an owner field and a review date.
3. **Searchability beats taxonomy purity.** A shallow tree with good tags outperforms a deep, "correct" hierarchy nobody navigates.
4. **Decisions are documented as decisions**, not buried in meeting notes.
5. **Process exists to enable.** If a rule slows the right answer, the rule changes.
6. **Arabic and English are peers.** Customer-facing knowledge is Arabic-first; internal engineering knowledge may be English-first, but the glossary binds both.

## Knowledge architecture

The internal workspace (Notion or Confluence, decision per stage) uses twelve top-level areas. Numbering is stable so links survive renames.

| Area | Holds | Primary owner |
|---|---|---|
| 01_Company | Mission, values, OKRs, index of plans | Founder / Ops |
| 02_Product | Specs, PRDs, ADRs, telemetry, glossary | Product |
| 03_Engineering | Runbooks, on-call, infrastructure, engineering handbook | Tech Lead |
| 04_Sales | Battlecards, playbooks, pricing, demo scripts | GTM lead |
| 05_Marketing | Campaigns, calendar, brand voice, press kit | Marketing |
| 06_Customer Success | Onboarding playbooks, health scoring, training | Head of CS |
| 07_Operations | SOPs, RACI, vendor master | Ops |
| 08_Finance | Close, AR/AP, VAT, Zakat, treasury | Finance |
| 09_People | Handbook, policies, onboarding, career ladders | People Ops |
| 10_Legal & Compliance | Policies, contracts, compliance register, PDPL records | Legal |
| 11_Field Manuals | Arabic/English customer-facing manuals and KB seeds | CS + Docs |
| 99_Archive | Versioned, time-stamped retired content | Ops |

This handbook (`PROJECT/d`) mirrors the same idea at the corporate level: the numbered folders 01 to 26 are the "front door" pages, and `99_Archive` is the retirement area.

## Document types

Each page declares exactly one type. The type determines the template, the review cadence, and who may approve changes.

| Type | Purpose | Review cadence | Template home |
|---|---|---|---|
| Plan | Strategic intent, tactics, KPIs (the 100 numbered project plans) | Annually or on strategy change | `_PROJECT_PLANS/` |
| Spec / PRD | Product feature with acceptance criteria | Per release | `PROJECT/2/prd.md` pattern |
| ADR | Architecture Decision Record: chosen option, alternatives, rationale, status | On supersession | [03_kb_article_templates.md](03_kb_article_templates.md) |
| SOP | Repeatable task with numbered steps and owner | Quarterly to annually | [03_kb_article_templates.md](03_kb_article_templates.md) |
| Runbook | On-call action for a specific alert or scenario | After every incident that used it | `03_Engineering` |
| Playbook | Sales, CS, or marketing motion with sequenced steps | Quarterly | Function area |
| Policy | Rule, scope, owner, review cadence | Annually | `10_Legal & Compliance` |
| Reference | Domain knowledge: taxonomies, glossaries, regulator lists | As facts change | `26_Appendices_References_Resources` |
| Note | Meeting or decision capture | Promoted to a higher type if it survives 30 days of use, otherwise archived | Team pages |

## Ownership and lifecycle

1. **Creation.** Author picks a type, fills the template, sets an owner (may be themselves) and a `next review` date.
2. **Publication.** A second person reviews anything customer-facing or policy-grade. Engineering docs go through pull-request review under docs-as-code.
3. **Review reminder.** Owners are notified at the review date. A page 90 days past its review date receives a soft-archive prompt.
4. **Soft archive.** Thirty days after the prompt with no action, the page moves to `99_Archive` with its original path recorded.
5. **Deletion.** Archived pages are deleted only under the retention rules in [../99_Archive/01_archive_policy_and_retention.md](../99_Archive/01_archive_policy_and_retention.md).

Required metadata on every page: `type`, `owner`, `status` (draft / published / superseded / archived), `last-reviewed`, `next-review`, and `language` (ar, en, or bilingual).

## Decision logs

A material decision gets a single page, cross-linked from every plan or spec that depends on it:

- Title written verb-first ("Adopt PostHog for product analytics").
- Date and decider.
- Context in one paragraph.
- Options considered.
- Decision.
- Consequences, intended and risky.
- Status: proposed, decided, or superseded (with a link to the successor).

Target: at least one decision log per material decision, checked quarterly.

## Meeting hygiene

- Every recurring meeting owns one living document with agenda, last-time decisions, and open items.
- Every meeting ends with decisions, action items (owner plus date), and links to the documents that changed.
- Quarterly cull: a recurring meeting that has produced no decisions for six weeks is reviewed for cancellation.

## Permissions and privacy

| Content class | Default | Restriction |
|---|---|---|
| General company knowledge | Open to all staff | None |
| HR (compensation, performance) | Restricted | People Ops and line manager |
| Legal active matters | Restricted | Legal and Founder |
| Security incident details | Restricted | Security and incident commander |
| Finance credentials and banking | Restricted | Finance only, never in the wiki body |
| Customer data | PDPL rules apply | Reference IDs only; no personal data pasted into pages |

External sharing uses expiring links with watermarks. Nothing customer-identifying leaves the workspace without Legal sign-off.

## Internal AI use policy

- LLM-assisted drafting is permitted and must be disclosed in the page history.
- A human reviews every LLM-generated passage before publication.
- No customer personal data goes into external LLMs; only approved internal endpoints may see it.
- No source code containing secrets is pasted into any external tool.
- AI-assistance logs are retained for audit, consistent with the AI Governance framework v2.0.0.

## Maturity model

We assess documentation on a six-level scale drawn from the wave-1 documentation deep dive.

| Level | Name | What an auditor sees |
|---|---|---|
| 0 | None | Knowledge lives in heads and chat threads |
| 1 | Ad-hoc | Scattered docs, no owners, no templates |
| 2 | Structured | Templates, owners, taxonomy exist; coverage uneven |
| 3 | Versioned and tested | Docs-as-code, CI lint (Vale), review dates enforced |
| 4 | Measured and optimized | Page analytics, helpfulness votes, deflection tracking drive the backlog |
| 5 | Docs drive product | Documentation gaps surface product gaps before customers do |

Current self-assessment: between Level 2 and Level 3. Target: Level 4 for customer-facing docs by end of 2027, Level 3 for internal docs on the same horizon.

## KPIs

| KPI | Target |
|---|---|
| SOPs with named owner and review date | 100% |
| SOPs reviewed within cadence | 90% or better |
| Employee search-resolution rate (survey) | 80% or better |
| Decision-log adoption | 1 per material decision |
| Archive purity (soft-archived pages cleaned quarterly) | 100% |
| New-hire time-to-productivity | under 30 days |

## Open items

- Confirm the workspace tool (Notion vs Confluence) and the KB platform for customers (Notion, Helpjuice, or Zendesk Guide) `[to confirm]`.
- Decide whether Arabic is mandatory for internal SOPs or only for customer-facing knowledge `[to confirm]`.
- Assign owners to the twelve workspace areas by name.
