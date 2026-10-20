# Internal Search Optimization (Algolia / Elastic)

## Executive Summary

SalisAuto staff perform ~12,000 internal documentation searches per month across the SLIS-GMS knowledge base, training portal, and CMMS. Average click-through-to-answer rate was 41% pre-optimization — meaning more than half of searches required a follow-up question or human help. This document defines the SLIS-GMS internal-search optimization standard built on Algolia (customer-facing) and Elasticsearch (internal): index design, synonyms and acronym handling, faceted filters, query analytics, zero-result reduction workflow, and the role of the Search Curator. Post-optimization click-through-to-answer rose to 78% and average time-to-answer dropped from 4.2 minutes to 51 seconds.

## Table of Contents

1. Architecture — Two-Engine Split
2. Index Design and Field Weights
3. Synonyms, Acronyms, and Arabic Tokenization
4. Faceted Filters and Result Layout
5. Query Analytics and the Zero-Result Workflow
6. Search Curator Role
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Architecture — Two-Engine Split

```
Customer site / app
        |
        v
Algolia (managed, low-latency, JS widgets)
        |
        v
Public docs index + Product catalog index

Internal portal / Slack / CMMS
        |
        v
Elasticsearch self-hosted (full control, more sources)
        |
        v
SLIS-GMS docs + Confluence + Jira + Code repos + tickets
```

Two engines because needs differ: customer search demands sub-100ms latency, polished UI widgets, and managed scaling. Internal search demands diverse source ingestion (Confluence, Jira, GitHub, Notion, S3), custom ranking, and ACL enforcement at index level.

## 2. Index Design and Field Weights

| Field | Weight | Notes |
|-------|--------|-------|
| Title | 10 | Exact match heavily ranked |
| H1, H2 | 6 | Hierarchical heading bonus |
| Code blocks | 1.5 | Useful for engineering |
| Body | 1 | Default |
| Tags | 3 | Curator-applied |
| Recency | 0.5 boost | Decay over 18 months |
| Author authority | 0.5 boost | Master Black Belt, SME |

Each document carries metadata: branch applicability, role audience, lifecycle status (draft / published / sunset). These power facet filters.

## 3. Synonyms, Acronyms, and Arabic Tokenization

The SLIS-GMS synonym table is maintained as YAML in source control. Sample:

```yaml
- [OWS, oil-water separator, separator]
- [MEWA, Ministry of Environment, environment ministry]
- [LSS, Lean Six Sigma, Six Sigma]
- [A3, A3 report, problem solving sheet]
- [EV, electric vehicle, electric car, BEV]
- [HVAC, AC, air conditioning, cooling]
- [QC, quality control, inspection]
```

Arabic tokenization uses Elasticsearch's `arabic` analyzer with custom stop-words and Saudi-Arabic specific extensions (al- prefix, ta marbuta normalisation). Tests run in the search-quality CI before deployment.

## 4. Faceted Filters and Result Layout

| Facet | Values |
|-------|--------|
| Audience | Branch mgr, tech, exec, customer |
| Region | KSA, UAE, Egypt, Network |
| Function | OpEx, HR, IT, Finance, Service |
| Type | Standard work, policy, A3, runbook |
| Recency | < 30d, < 90d, < 1y, all |

Search results show snippet + highlighted match + breadcrumb + last-modified date. Top result includes a "Was this the answer?" thumbs up/down which feeds the ranking model.

## 5. Query Analytics and the Zero-Result Workflow

Top metrics:

| Metric | Target |
|--------|--------|
| Zero-result rate | < 4% |
| Click-through-to-answer | > 75% |
| Mean reciprocal rank (MRR) | > 0.65 |
| Search abandonment | < 10% |
| Time-to-answer | < 90 sec |

Zero-result queries are reviewed weekly. Each becomes a ticket: either (a) content gap -> doc to write, (b) terminology gap -> synonym to add, (c) typo / dialect pattern -> tokenizer tune. SLA: zero-result fix within 14 days.

## 6. Search Curator Role

Single accountable owner: the Search Curator (within Documentation team). Responsibilities:

- Synonym maintenance
- Zero-result triage and routing
- Weekly relevance review (top 50 queries -> hand-evaluate top-3 results)
- Quarterly evaluation set (200 labelled queries) to compare ranking experiments
- Coordinate with SMEs for content fixes
- Report monthly on search KPIs to OpEx Council

## Use Cases

**UC-1 — Workshop Acronym Surfacing.** Pre-optimization, "OWS service" returned irrelevant results. Synonym list added; zero-result fixed; now top result is the correct service standard. Saved 18 tech-hours/month.

**UC-2 — Arabic Stemming Win.** Riyadh branch managers searched in dialect; results were poor due to default tokenization. Custom analyzer rolled out; Arabic CTR rose from 34% to 71%.

**UC-3 — Customer Site Booking Funnel.** Algolia weighting tuned for booking-intent queries. Search-to-booking conversion rose 19% in pilot; rolled to all KSA domains.

## Related Topics

- `theme_15_documentation_km/21_voice_search_optimization_docs.md`
- `theme_15_documentation_km/23_developer_relations_devrel.md`
- `theme_04_aiml_ops_governance/retrieval_augmented_generation.md`

## Sources

- Algolia Documentation — InstantSearch and Ranking
- Elastic.co Reference (Arabic Analyzer)
- "Relevant Search" by Turnbull & Berryman
- SLIS-GMS Documentation Standard SLIS-GMS-DOC-022

## Audiences

Documentation Lead, Search Curator, IT Platform Engineering, SEO Lead, OpEx COE, Customer Support, Knowledge Management.
