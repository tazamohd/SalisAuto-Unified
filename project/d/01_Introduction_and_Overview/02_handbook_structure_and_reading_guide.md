# Handbook Structure and Reading Guide

| | |
|---|---|
| **Audience** | Everyone who opens the Corporate Handbook for the first time |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_product_and_company_overview.md](01_product_and_company_overview.md) · [../README.md](../README.md) · [../13_Lessons_Learned_and_Project_Closure/README.md](../13_Lessons_Learned_and_Project_Closure/README.md) |

## Summary

The Corporate Handbook is the formal, comprehensive reference set for SALIS AUTO. It is organised as 26 numbered sections, an archive, and several self-contained sub-programs. This guide explains how the sections are grouped, which ones each role should read, how documents are formatted, and how the handbook relates to the other documentation libraries the company maintains.

## The 26 sections at a glance

| Block | Sections | Theme |
|---|---|---|
| Foundations | 01 to 04 | Overview, strategy, business model, investor and legal |
| Product | 05 to 07 | Architecture and design, requirements, quality |
| Operations | 08 to 11 | DevOps, security and compliance, customer support, training |
| Forward-looking | 12 to 13 | AI and innovation, lessons learned and closure |
| Knowledge and reach | 14 to 19 | Knowledge base, dashboards, localisation, help centre, learning, partnerships |
| Responsibility and resilience | 20 to 23 | Sustainability, crisis and continuity, exit and succession, IP and contracts |
| Data and community | 24 to 26 | Analytics and reports, community playbooks, appendices |

Beyond the numbered sections sit `99_Archive` (superseded material), `Complete_Project_Business_Development`, `Lettered_Project_Structure`, and the versioned foundations `v1_Foundations`, `v2_Developer_Pack`, and `v3_AI_Layer`.

## Reading paths by role

| Role | Read first | Then | Reference as needed |
|---|---|---|---|
| Executive or board member | 01, 02, 03 | 04, 13 | 09, 12 |
| Engineer | 01, 05 | 07, 08 | 06, 09 |
| Product manager | 01, 06 | 02, 12 | 05, 10 |
| Sales or partnerships | 01, 03 | 10, 04 | 06 |
| Customer success or support | 01, 10 | 11, 06 | 07 |
| Compliance or security officer | 01, 09 | 08, 04 | 12 |
| New hire (any function) | 01, 11 | your functional section | 13 |
| Auditor or enterprise buyer | 01, 09, 08 | 07, 04 | 05 |

Estimated reading time for the foundations block is about two hours.

## Document format conventions

Every non-README document follows the same skeleton so that readers can scan quickly.

1. **Title** as an H1.
2. **Metadata table** with Audience, Status, Last updated, and Related links.
3. **Summary** of two to four sentences stating what the document is for.
4. **Three to six substantive sections** using tables, numbered procedures, and checklists.
5. **Open items** listing anything still to confirm or decide.

Every folder has a `README.md` index listing its files with one-line descriptions and links to related folders.

Filenames use a two-digit prefix and snake case, for example `01_system_architecture.md`. Status values are Draft, Review, or Approved with a version number.

## Facts, sources, and precedence

- The product fact sheet in section 01 is authoritative. When a document quotes a number that differs from it, the document must say so in one line.
- Documents synthesise from the company's source libraries rather than copying them. Numbers, names, and dates are kept accurate to the source.
- Where a fact is not established, documents write `[to confirm]` rather than inventing it.
- Environment variables and integrations are referred to by name only. No credentials, tokens, or connection strings appear anywhere in the handbook.

Order of precedence when sources disagree:

1. The most recent engineering document produced from the codebase.
2. The product fact sheet.
3. The most specific plan or brief on the topic.
4. Older strategy or whitepaper material (noted as historical).

## Related documentation libraries

The handbook is one of several libraries. Knowing which to open saves time.

| Library | What it holds | When to use it |
|---|---|---|
| Corporate Handbook (this set) | Formal, comprehensive, cross-functional reference | Onboarding, governance, audits, due diligence |
| Topic briefs and full topics | Thirty dense topic summaries and their long forms | Quick facts on a single subject |
| Numbered project plans (1 to 101) | Strategy, finance, GTM, people, compliance plans | Planning, fundraising, operating rhythm |
| Engineering docs from the codebase | Deployment, database, frontend, endpoint catalog, user manual, training | Day-to-day engineering and support |
| Wave deep dives | Themed expansions (regulatory, DevOps, AI governance, customer lifecycle, and more) | Enterprise questionnaires, specialist research |
| Project folder 2 | PRD, SRS, user stories, architecture, RBAC matrix, business and sales plans | Requirements traceability |

## Maintenance rules

- Each section has an owner who reviews it at least quarterly; strategic sections are re-baselined annually.
- A change to a fact in the fact sheet triggers a search-and-update across the handbook.
- Superseded documents move to `99_Archive` with a one-line note explaining what replaced them.
- Arabic versions are produced for executive, legal, and training material first, following the three-phase translation roadmap recorded in the project history.
- Handbook changes are proposed through the normal review process; the owner of the section approves.

## Quick-start checklist for a new reader

- [ ] Read the product and company overview.
- [ ] Skim the top-level README to see all 32 folders.
- [ ] Read the sections in your role's reading path.
- [ ] Note any `[to confirm]` markers relevant to your work and raise them with the section owner.
- [ ] Bookmark the engineering docs and user manual if your role touches the product daily.

## Open items

- Section owners for 14 to 26 are assigned by the respective writers `[to confirm]`.
- Arabic translation schedule for the handbook itself `[to confirm]`.
