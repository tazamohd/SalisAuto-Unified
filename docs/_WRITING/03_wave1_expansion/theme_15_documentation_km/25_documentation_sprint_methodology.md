# Documentation Sprint Methodology — Co-Authoring & Quality Discipline

## Executive Summary

Documentation rots between releases. Engineers ship features; nobody updates docs; six months later the docs are wrong; trust evaporates; teams stop using docs. The SLIS-GMS solution is the documentation sprint: a time-boxed, cross-functional intensive that produces, refreshes, or retires a defined slice of the knowledge base. This document defines the sprint methodology: pre-sprint readiness checks, the 5-day sprint pattern, roles (champion, SMEs, technical writer, reviewer, illustrator), co-authoring discipline, quality gates, and post-sprint maintenance. Eight sprints in FY2025 produced 412 reviewed pages and reduced documentation-related support tickets by 47%.

## Table of Contents

1. When to Sprint vs Incrementally Update
2. The 5-Day Sprint Pattern
3. Roles and Composition
4. Co-Authoring Discipline
5. Quality Gates
6. Post-Sprint Maintenance
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. When to Sprint vs Incrementally Update

Sprint when:

- A new product/feature/policy launches and 20+ pages need fresh content
- An audit or external review demands a defined doc set
- The current docs have decayed past usefulness (>40% pages stale)
- A platform change (e.g., new design system) requires uniform reformatting

Incrementally update when:

- A single feature changes
- A bug-fix in docs is needed
- A reader-flagged correction comes in

The wrong tool kills doc quality. Sprinting for one-off fixes burns out staff; incrementally updating to fix a 60-page mess never finishes.

## 2. The 5-Day Sprint Pattern

```
Mon  | Pre-sprint readiness review + scope lock
     | Outline all pages; assign authors and SMEs
Tue  | Drafting day - heads-down writing, SMEs available
Wed  | Drafting day - first reviewer pass on completed pages
Thu  | Editing + integration day - tone, style, links
Fri  | Quality gate + publish + retrospective
```

The sprint must end with merged docs in production. Anything not merged by Friday 16:00 returns to backlog — no scope creep into a 6th day.

## 3. Roles and Composition

| Role | Count | Responsibility |
|------|-------|----------------|
| Sprint champion | 1 | Owns outcome, removes blockers |
| Technical writer | 1-2 | Drafting / editing / standards |
| SME (rotating) | 3-5 | Source of truth for each topic |
| Reviewer | 1-2 | Independent peer / staff engineer |
| Illustrator | 1 | Diagrams, screenshots, ASCII art |
| Localization editor | 1 | Arabic translation review |
| Operations / support voice | 1 | Reader empathy, ticket data |

7-10 people total. Smaller and quality suffers; bigger and coordination overwhelms.

## 4. Co-Authoring Discipline

Two engineers writing one page produces a stronger page than each writing alone. SLIS-GMS co-authoring rules:

- Pair = author + SME for each page
- Author writes; SME reviews paragraph-by-paragraph in real-time
- One person on keyboard at a time; switch every 25 min (Pomodoro)
- Disagreements logged in a "to-resolve" list, not in line
- Avoid passive voice and noun-stacking
- Lead with the reader's question, not the system's anatomy

Tools: docs-as-code (Markdown + Git), Pull Requests as review unit, automatic spell/grammar/style linting (Vale + custom SalisAuto rules).

## 5. Quality Gates

```
+---- Sprint Quality Gates ----+
|                              |
|  G1 Outline approval (Mon)   |
|  G2 SME accuracy check (Wed) |
|  G3 Reviewer pass (Thu)      |
|  G4 Style + link lint (Fri)  |
|  G5 Localization sign-off    |
|  G6 Final champion merge     |
|                              |
+------------------------------+
```

A page must pass all six gates to publish. No "ship now, fix later." Pages failing G2 (accuracy) are pulled and reassigned. Pages failing G5 (localization) ship in English-only and queue for Arabic in next sprint.

Style rules sample:

- Each page has a 100-word executive summary
- Headings are question-framed for customer-facing
- Tables capped at 8 rows; longer goes into expandable list
- Code blocks have a runnable companion in the samples repo
- Last-modified and owner footer on every page

## 6. Post-Sprint Maintenance

Each published page enters a maintenance schedule:

| Cadence | Action |
|---------|--------|
| Per release | Owner reviews for accuracy |
| Quarterly | Search Curator reviews search performance |
| Annually | Champion-led freshness sweep |
| On demand | Reader-flagged corrections within 5 days |

Ownership is named on the page. Orphaned pages (owner left, no successor) are flagged at quarterly review and reassigned or sunset.

## Use Cases

**UC-1 — Partner API Launch Sprint.** 5-day sprint produced 48 reference pages, 6 tutorials, and 2 video scripts. DSAT for docs at launch was 4.7/5 — among highest in any DevRel benchmark study cited internally.

**UC-2 — MEWA Audit Doc Sprint.** Compliance team requested 22 pages reformatted to audit-ready structure. Single sprint delivered; MEWA inspector signed off without revision. Saved 4-6 weeks of incremental rework.

**UC-3 — Knowledge-Base Localization Sprint.** Arabic-localization sprint translated 60 highest-traffic pages. Saudi-dialect FAQ traffic rose 38%; voice-search Arabic capture lift cited in VSO case study.

## Related Topics

- `theme_15_documentation_km/21_voice_search_optimization_docs.md`
- `theme_15_documentation_km/22_internal_search_optimization.md`
- `theme_15_documentation_km/23_developer_relations_devrel.md`
- `theme_14_process_excellence/23_a3_problem_solving.md`

## Sources

- Google Tech Writing One-Pager Style Guide
- "Docs for Developers" by various Google authors
- Write the Docs community guidance
- SLIS-GMS Documentation Standard SLIS-GMS-DOC-025

## Audiences

Documentation Lead, Technical Writers, Engineering Managers (SME providers), Localization Editors, Customer Support, Search Curator, Sprint Champions.
