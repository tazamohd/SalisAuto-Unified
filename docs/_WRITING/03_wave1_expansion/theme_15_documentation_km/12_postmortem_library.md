# Post-Mortem Library: Architecture, Search, Pattern Detection

## Executive Summary

A post-mortem (or post-incident review) is the artifact that turns expensive failure into cheap learning. SalisAuto generates dozens per year — outages, customer escalations, security incidents, supplier failures, safety near-misses, project shortfalls. Without a structured library, post-mortems are written once, filed, and forgotten; the next incident repeats the lesson. A well-architected library indexes them, makes them searchable across years, and supports pattern detection: "we are accumulating recovery-procedure-was-stale findings — what does that mean?" This document defines the library architecture, the post-mortem template, taxonomy, search and retrieval, pattern detection, and the cultural commitments that produce honest writing.

## Table of Contents

1. Why a Library, Not Just Documents
2. The SalisAuto Post-Mortem Template
3. Taxonomy: Tags, Severity, Categories
4. Storage Architecture and Search
5. Pattern Detection: Methods and Cadence
6. Blameless Culture and Disclosure Rules
7. Governance, Metrics, and Examples
8. Use Cases, Sources, Audiences

## 1. Why a Library, Not Just Documents

A single post-mortem helps the team that wrote it. A library:

- Lets new engineers learn from prior incidents (onboarding accelerator).
- Surfaces recurrence patterns (the same root cause appearing across teams).
- Provides evidence for audits (NCA ECC, ISO 27001, ISO 22301 all expect lessons-learned cycles).
- Informs architectural decisions (what kinds of failures are we accumulating?).
- Supports executive risk reporting (trends matter more than individual events).

The library is *not* a graveyard. It is a living source of organizational memory.

```
+---- Library Value Cycle ----+
|                             |
|  Incident                   |
|     v                       |
|  Post-mortem written        |
|     v                       |
|  Indexed in library         |
|     v                       |
|  Discoverable to next team  |
|     v                       |
|  Patterns aggregated        |
|     v                       |
|  Architectural change       |
|     v                       |
|  Fewer / different incidents|
|                             |
+-----------------------------+
```

## 2. The SalisAuto Post-Mortem Template

A canonical template (markdown, in repo). Sections:

```
# Post-Mortem: <short title>
- Incident ID: 
- Date detected / resolved:
- Severity: SEV-1 / 2 / 3 / 4
- Status: Draft / Reviewed / Published
- Authors:
- Affected services / customers:

## 1. Summary (paragraph, plain English)
## 2. Impact (users, revenue, regulatory, brand)
## 3. Timeline (UTC + local times)
## 4. Detection (how, when, by whom)
## 5. Response (what we did, decision points)
## 6. Root Cause Analysis (5-Whys + contributing factors)
## 7. What Went Well
## 8. What Went Poorly
## 9. Action Items (owner, due date, type)
## 10. Lessons Learned
## 11. Glossary / Links
## 12. Tags
```

Key principles in the template:

- **Timezones explicit**: UTC primary, Riyadh local secondary.
- **Action items owned**: name + date; "team" or "everyone" not allowed.
- **Action item types**: prevention, detection, mitigation, recovery, knowledge.
- **5-Whys not as a script**: documented as a causal chain, not a checklist; multiple parallel causes welcome.
- **No blame language**: see §6.

## 3. Taxonomy: Tags, Severity, Categories

Severity scale (consistent across the company):

| Severity | Definition |
|---|---|
| SEV-1 | Major outage / safety incident / data breach |
| SEV-2 | Significant degradation, multi-customer |
| SEV-3 | Limited degradation, isolated customer |
| SEV-4 | Near miss, internal only |

Categories (the top-level taxonomy):

| Category | Examples |
|---|---|
| Availability | Service outage, DB failover |
| Performance | Latency, throughput |
| Security | Breach, suspicious access, vulnerability exploit |
| Data | Corruption, loss, restoration |
| Safety | Workshop injury, near-miss |
| Customer Experience | Major escalation, churn-risk event |
| Financial | Billing error, reporting error |
| Compliance | Audit finding, regulatory miss |
| Supplier | Vendor failure |
| People | Mass attrition, succession event |

Tags (free-form but governed): names of services, customer tiers, root-cause categories, contributing factors.

```
+-------- Tag Governance --------+
|                                |
|  Free-form initially           |
|  Quarterly review by KM Lead   |
|  Synonyms folded                |
|  Approved tags in dropdown     |
|                                |
+--------------------------------+
```

## 4. Storage Architecture and Search

Three-layer architecture:

```
+---- Post-Mortem Library Architecture ----+
|                                          |
|  Layer 1: Authoring                      |
|    Markdown files in Git repo            |
|    PR review, two-person sign-off        |
|                                          |
|  Layer 2: Indexing                       |
|    Build pipeline parses front-matter    |
|    Pushes to search index (Meilisearch / |
|      Algolia / OpenSearch)               |
|    Embedding model generates vectors     |
|      (semantic search)                   |
|                                          |
|  Layer 3: Discovery                      |
|    Web UI for browse + search            |
|    Filter by tag, severity, year         |
|    Semantic search box                   |
|    Similar-incident suggestions          |
|                                          |
+------------------------------------------+
```

Hybrid search: keyword + vector. Keyword catches exact terms (service name, error code); vector catches semantic similarity ("recovery was slow due to stale runbook" finds similar incidents even if worded differently).

Access control: SEV-1 and SEV-2 incidents may include sensitive content (customer names, regulatory references); access tiered. Public-safe versions optionally generated for broader sharing.

## 5. Pattern Detection: Methods and Cadence

Quarterly: KM Lead + on-call leadership pull library and look for patterns.

Methods:

- **Tag frequency analysis**: which contributing-factor tags trend up over time?
- **Root-cause clustering** (semi-automated): embed root-cause sections, cluster, label clusters.
- **Action-item completion audit**: how many action items from prior post-mortems were actually completed? Open ones revisited.
- **Recurrence map**: same service appearing in multiple incidents — architectural debt signal.
- **MTTR / MTTD trend**: mean time to detect and resolve, by category and severity.

```
+------ Pattern Detection Outputs ------+
|                                       |
|  Trends report (quarterly):           |
|    - Recurring contributing factors   |
|    - Action item completion rate      |
|    - Recurrence by service            |
|    - MTTD/MTTR trends                 |
|    - "Watch list" of services         |
|                                       |
|  Architectural proposals:             |
|    - From trends, eng team proposes   |
|      systemic changes                 |
|                                       |
+---------------------------------------+
```

The output is brought to ExCo as a risk and learning report; specific architectural proposals get prioritized for the next planning cycle.

## 6. Blameless Culture and Disclosure Rules

Library health depends on writers being honest. Honesty depends on safety.

**Blameless principles**:

- The system, not the individual, is the unit of analysis.
- People did the best they could with the information they had at the time.
- Names appear as role + context, not as targets.
- Disagreement on root cause is welcomed and documented.
- Punishment for honest mistakes destroys the library; punishment for negligence remains via separate HR processes (not the post-mortem).

**Disclosure rules**:

- Internal-by-default; published broadly inside the company.
- Customer-facing version for SEV-1/2 affecting customers; reviewed by Legal, CSM, comms.
- Public version for major incidents (transparency builds trust); reviewed by Legal + comms.
- Never expose individual customer PII; aggregate or pseudonymize.
- Never name individual employees in detail.

This balance — internal honesty, external prudence — protects both the learning and the company.

## 7. Governance, Metrics, and Examples

Governance:

- **Knowledge Management Lead** owns the library.
- **Incident Commanders** own writing their incident's post-mortem within 5 business days (SEV-1) / 10 BDs (SEV-2/3).
- **Action item owners** report progress at monthly engineering / ops reviews.
- **ExCo Risk Committee** reviews quarterly pattern report.

Metrics:

| Metric | Target |
|---|---|
| Post-mortem completion rate (SEV-1/2) | 100% |
| Time-to-publish (SEV-1) | < 7 BDs |
| Action items completed on time | > 85% |
| Library readers per quarter | tracked, trend up |
| Semantic search NDCG@10 | > 0.8 |
| Duplicate-incident rate | trend down |

Sample library entries that build the muscle:

- "DB cluster failover under load: split-brain misdiagnosed (2024-08-14)"
- "Customer onboarding cohort billing miscalculation (2025-02-03)"
- "Riyadh ISP fiber cut: workshop POS impact (2024-11-22)"
- "Workshop oxy-acetylene near-miss: PPE protocol gap (2025-06-09)"
- "Supplier truck driver detention: 4-day parts delay (2025-09-30)"

## Three Use Cases

**Use Case A: New SRE Onboards.** Day 4, the new SRE searches the library for "database failover" and reads five past incidents in 90 minutes — learns the failure modes, the misdiagnoses, and the eventual fixes. Avoids repeating a similar mistake during their first on-call rotation.

**Use Case B: Pattern Detected.** Pattern analysis surfaces that "stale runbook" appears as a contributing factor in 11 incidents over 6 months. The KM Lead proposes a monthly runbook freshness sweep program. ExCo funds it; incidence drops.

**Use Case C: Audit Evidence.** ISO 27001 surveillance auditor asks for evidence of operational learning from incidents. The library + quarterly pattern report + completed action items closes the requirement cleanly.

## Related Topics

- `theme_15_documentation_km/05_decision_logs_adrs.md`
- `theme_15_documentation_km/06_kb_taxonomy_information_architecture.md`
- `theme_12_dr_bcp_tabletop/` (incident scenarios)
- `theme_10_risk_management/`

## Sources

- Google SRE Book chapter on post-mortems
- Etsy "Debriefing Facilitation Guide" (John Allspaw)
- Atlassian "Incident Management Handbook"
- ISO 27001 Annex A.16 (incident management)
- Meilisearch / OpenSearch documentation
- Sidney Dekker, "The Field Guide to Understanding 'Human Error'"

## Audiences

- KM Lead and engineering leadership (primary)
- Incident commanders
- SRE / ops teams
- Legal & comms (disclosure)
- ExCo Risk Committee
