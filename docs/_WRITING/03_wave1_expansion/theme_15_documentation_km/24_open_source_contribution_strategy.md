# Open-Source Contribution Strategy

## Executive Summary

SalisAuto consumes ~3,400 open-source dependencies across its engineering stack. Without an OSS contribution strategy, the company is a free rider: pulling code, hitting bugs, and waiting silently for maintainers to fix them. With a strategy, OSS becomes a brand amplifier, a recruiting channel, a path to influence the projects we depend on, and — done well — a contribution to the global commons. This document codifies the SLIS-GMS open-source contribution strategy: where to contribute, the four contribution levels, brand-benefit calculus, governance through an OSS Review Board, and the legal guardrails around contributor license agreements (CLAs).

## Table of Contents

1. Why Contribute — The Five Benefits
2. Where to Contribute — Selection Criteria
3. The Four Contribution Levels
4. Governance — The OSS Review Board
5. Legal and IP Guardrails
6. Measurement and Communication
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Why Contribute — The Five Benefits

| Benefit | Description |
|---------|-------------|
| Influence | Shape projects we depend on (Postgres, Linux, etc.) |
| Recruiting | Attract engineers who self-select via OSS |
| Brand | "SalisAuto Engineering" visible globally |
| Resilience | Internal capability to patch dependencies |
| Civic | Genuine contribution to the commons |

The civic benefit is real — companies that take without giving back damage the ecosystem they depend on. SLIS-GMS commits to net-positive contribution measured by lines/commits accepted versus lines consumed.

## 2. Where to Contribute — Selection Criteria

```
Decide what to contribute to using:
  - Strategic dependency? (we rely on it heavily)
  - Active and healthy upstream? (recent releases, responsive maintainers)
  - License compatibility? (Apache 2.0, MIT, BSD preferred; check copyleft)
  - Local talent fit? (do our engineers have the skill / interest?)
  - Brand alignment? (does the project resonate with our values?)
```

Priority projects 2026:

| Project | Why | Effort Tier |
|---------|-----|-------------|
| Postgres | Core data platform | High |
| Kafka | Event backbone | High |
| Apache Camel | Integration patterns | Medium |
| Caddy (web server) | Edge | Medium |
| OpenStreetMap (KSA data) | Mapping | High (civic) |
| Arabic NLP tooling | Localization needs | High |
| Saudi PDPL OSS compliance tools | Regulatory commons | Medium |

OpenStreetMap KSA contribution sits in the civic category — branch locations, road updates, EV charger nodes all add public value.

## 3. The Four Contribution Levels

| Level | Description | Time / engineer / quarter |
|-------|-------------|---------------------------|
| 1 — File issues | Report bugs with reproductions | 4-8 h |
| 2 — Submit fixes | Small bug fixes, doc updates | 16-24 h |
| 3 — Feature contribution | Larger features, design discussion | 60+ h |
| 4 — Maintainership | Recognised committer / maintainer | 25%+ of role |

Engineers above the Senior level are encouraged to operate at Level 2 minimum. Staff and Principal engineers may negotiate Level 4 maintainership time with their manager.

## 4. Governance — The OSS Review Board

A monthly OSS Review Board (CTO + Head of Eng + Legal + Engineering Director) approves:

- New OSS projects to contribute to
- Internal projects to open-source
- License selections for new internal OSS
- Contribution time allocations above 10% of role
- Public engineering blog posts about OSS work

```
Contribution Idea
    |
    v
Manager + engineer fill out OSS proposal form
    |
    v
OSS Review Board monthly meeting
    |
    v
Approve / defer / decline (with rationale)
    |
    v
If approved: time allocation + legal sign-off + brand sign-off
```

## 5. Legal and IP Guardrails

- All contributions go out through an engineer's company email
- CLAs are reviewed by legal before signing
- Contributions to GPL projects require explicit legal review
- Patented techniques cannot be contributed without CTO + Legal approval
- Customer / employee data MUST NEVER be part of a contribution
- License selection for SalisAuto-originated OSS defaults to Apache 2.0

## 6. Measurement and Communication

| Metric | Target |
|--------|--------|
| Net commit balance (accepted vs consumed dep weight) | Positive |
| Engineers with at least 1 merged PR / quarter | ≥ 30% |
| OSS projects with SalisAuto committer | ≥ 5 |
| Internal projects open-sourced | ≥ 2 / year |
| Engineering blog posts about OSS | 1 / month |

Annual OSS report published with engineering brand outreach.

## Use Cases

**UC-1 — Postgres Performance Patch.** Senior DBA contributed a query-plan optimization specifically helping ZATCA-style time-series invoice queries. Merged into Postgres 17. Cited in engineering blog; helped recruit two senior engineers.

**UC-2 — Arabic Tokenizer for Elasticsearch.** SLIS-GMS engineer contributed Saudi-Arabic specific extensions to Elastic's Arabic analyzer. Used internally and externally. Project now maintained by SLIS-GMS staff engineer; aided platform credibility with regional partners.

**UC-3 — OSM KSA Mapping Sprint.** Quarterly OSM mapping sprint added 220 EV chargers and 14 SalisAuto branch nodes to OpenStreetMap. Improved navigation for customers using OSM-based apps; civic-benefit highlighted in MEWA partnership conversations.

## Related Topics

- `theme_15_documentation_km/23_developer_relations_devrel.md`
- `theme_03_devops_engineering/dependency_security.md`
- `theme_09_hr_talent_strategy/engineering_brand.md`

## Sources

- Apache Software Foundation Contributor Guidelines
- Linux Foundation OSPO Maturity Model
- TODO Group Resources for OSPO
- SLIS-GMS Engineering Standard SLIS-GMS-PLT-024

## Audiences

CTO, Head of Engineering, OSS Review Board members, Engineering Directors, Legal, Recruitment, Engineering Marketing.
