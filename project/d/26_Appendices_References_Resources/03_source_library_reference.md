# Source Library Reference

| | |
|---|---|
| **Audience** | Documentation owners, anyone verifying a claim in this handbook |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `04_templates_index.md`, `../14_Knowledge_Base_and_Documentation/`, `../../c/File Analysis/` |

## Summary

This handbook was written from three source libraries plus the original project documents. When a claim needs verifying, this document says where to look.

## The writing library

Held outside this workspace, at a documentation path on the same machine. Its structure:

| Section | Contents |
|---|---|
| Topic briefs | Thirty dense briefs of roughly 8 kilobytes each, distilled from the master documentation. Covers product identity, market, financials, architecture, navigation, modules, AI, design system, Saudi localisation, integrations, mobile, security, the 24 roles, workflows, service operations, accounting, HR, reporting, white label, training, customer experience, emerging technology, runbooks, testing, governance, sales material, pricing and service levels, the API surface, the data model, and power-user features |
| Full topics | The same thirty subjects at full length |
| Wave one expansion | Seventeen thematic deep-dive folders: Saudi regulatory, vertical plays, DevOps engineering, AI operations and governance, customer lifecycle, brand and marketing assets, partner and channel, multi-country, HR and talent, risk management, audit and compliance playbooks, disaster recovery and continuity, hardware infrastructure, process excellence, documentation and knowledge management, user journeys, and founder and executive material |
| Wave two discoveries | Further deep dives, concentrated on regulatory, verticals, DevOps, risk, audit, continuity, hardware, and founder material |
| Project plans | One hundred numbered plans covering strategy, product, technical, development, go-to-market, marketing, sales, operations, financial, HR, risk, quality, security, customer success, localisation, analytics, partnerships, fundraising, three-year and decade planning, brand, design system, personas, workshop domain, knowledge management, legal, intellectual property, public affairs, continuity, crisis communications, insurance, treasury, cap table, academy, enterprise onboarding, public sector sales, API strategy, mobile roadmap, AI governance, data catalogue, country entry packages, career ladders, Saudization, employer brand, internal communications, facilities, objectives framework, annual reporting, sustainability, mergers, events, content, advisory board, translation operations, signage, telematics, manufacturer relations, insurance ecosystem, references, winback, sales and marketing operations, engineering handbook, product analytics, tender responses, narrative, moat analysis, unit economics, category creation, pitch script, scenario planning, listing readiness, decade roadmap, founder operating system, lifetime strategy, coalitions, executive summary, support operations, security awareness, garage marketing toolkit, reseller enablement, pricing laboratory, board management, product-led growth, acquisition targets, engineering ladders, persona onboarding, satisfaction methodology, press kit, interview library, e-invoicing phase three, compliance calendar, lifecycle emails, succession, brand voice, objectives question bank, and milestone retrospective |
| Design brief | The visual and interface direction |
| Project management methods | Reference notes across agile, scrum, framework-scaled agile, the project management body of knowledge, structured project methods, kanban, lean, six sigma, waterfall, and development operations |

## The engineering documentation library

Also held outside this workspace. Written from the codebase, and the authority for anything technical.

| Document or set | Contents |
|---|---|
| Deployment | Container image, production compose stack with proxy, database, cache and availability monitoring, first deploy, health checks, migrations, backups, platform hosting options |
| Database | Driver selection, the shared schema of 407 tables, the storage layer, migration workflow, sessions table |
| Frontend | Client structure, routing, layouts, server-state library, seven-language internationalisation with Arabic right to left, component library, conventions |
| Endpoints | Orientation plus a modular catalogue of about 483 endpoints across roughly 110 route files in nine domains, and a legacy catalogue of about 1,100 routes in the monolithic file |
| Manual | Sixteen task-oriented chapters, one per menu area |
| Training | Orientation, five role tracks, and assessments |
| Knowledge base | How-to series for front and back office, questions and troubleshooting, power-user material |
| Marketing | Marketing plan, ninety-day go-to-market plan, video scenarios |

Two facts from this library are worth repeating because they are commonly got wrong: there are seven interface languages, not two; and the container and compose stack invoke a migrate script that the package manifest does not yet define, which must be fixed before the next production image build.

## The original project documents

Held in this workspace, in the folder numbered 2. Product requirements, software requirements, user stories, architecture and master architecture, the access control matrix, the execution plan, business, strategic, market, competitive, marketing and sales plans, product overview, feature highlights, press kit, case study template, and a database hardening sprint record. Also published versions in portable document format, promotional video, and an interactive architecture view.

## The legacy archive

Inventoried in a tree listing at the root of this workspace, covering seventeen sections and roughly 1,900 entries. Mapped in `../99_Archive/02_legacy_document_map.md`.

## Precedence when sources disagree

1. The running system, for anything about current behaviour.
2. The engineering documentation library, for anything technical.
3. The core reference set in this workspace, for the current stated position.
4. The writing library, for depth and background.
5. The legacy archive, for history only.

Where a number differs between sources, the most recent and most specific wins, and the discrepancy is noted rather than silently resolved. The table count is the standing example: the original documentation says 320 or more, the shipped schema has 407. Use 407.

## Open items

- Confirm whether the writing and engineering libraries are backed up outside the local machine `[to confirm]`.
