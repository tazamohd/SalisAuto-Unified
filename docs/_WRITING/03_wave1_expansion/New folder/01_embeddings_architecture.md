# Embeddings Architecture

## Executive Summary

Embeddings are the connective tissue of every retrieval, recommendation, and semantic-search feature at SalisAuto. They power the staff AI assistant's search over repair manuals, the parts-recommendation engine (96% accuracy benchmark), the customer-history lookup in the chatbot, the sentiment topic clustering (92% accuracy benchmark), and the duplicate-detection logic in the CRM. Choosing an embedding model is therefore not a one-time research question but an architectural decision with operational consequences: cost, latency, multilingual quality (especially Arabic), and vector-database compatibility. SalisAuto runs a hybrid stack: OpenAI `text-embedding-3-large` for English-dominant general retrieval, BGE-M3 for Arabic-heavy automotive content, pgvector inside the primary Postgres tenancy for transactional workloads, and Qdrant as the dedicated semantic-search cluster for cross-tenant catalogue and knowledge corpora. This document is the operating manual: model selection, dimensionality choices, Arabic-English handling, vector-DB architecture, cost model per million tokens, indexing strategy, and the operational guardrails that keep embeddings useful as the data and the models drift.

## Table of Contents

1. Why Embeddings Are an Architectural Concern
2. The Four Embedding Surfaces at SalisAuto
3. Embedding Model Selection Criteria
4. The Embedding Model Shortlist
5. Vector Database Selection: pgvector vs Pinecone vs Qdrant
6. Arabic + English: Bilingual Embedding Strategy
7. Indexing, Chunking, and Update Pipelines
8. Cost Model Per Million Tokens
9. Quality Monitoring and Drift Detection
10. Roles and Workflow
11. Practical Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Why Embeddings Are an Architectural Concern

An embedding is a fixed-length numeric vector that represents a piece of content (a word, a sentence, an image, a customer note) in a high-dimensional space such that semantically similar items end up near each other. The mechanical definition is unremarkable; the architectural consequences are not.

Once embeddings enter a system, they become a hard dependency:

- **Re-embedding is expensive.** Switching from one embedding model to another invalidates every stored vector. A catalogue of 1.2 million parts re-embedded with a 1,536-dimensional model is roughly 6 GB of new vector storage, ~$120 of compute on OpenAI's API, and 8-12 hours of pipeline work. SalisAuto's full corpus (parts + manuals + bulletins + history) is closer to 9 million chunks, and a full re-embed is ~$900 plus a half-week of engineering time.
- **Dimensionality is a long-term commitment.** Vector-database indexes are built around a fixed dimensionality. Changing it requires re-indexing.
- **Latency is on the critical path.** The chatbot's "search my history" feature must return in < 300 ms p95. The embedding model's API latency plus the vector-DB query latency plus the LLM call latency must fit under that budget.
- **Quality is measurable but not absolute.** Recall@10 on a domain test set is the workhorse metric, but a model that scores 89% on English may score 72% on Arabic automotive terminology and 81% on dialectal customer notes. The numbers that matter are the numbers on SalisAuto's actual corpus, not the leaderboard.

For all these reasons, the embedding stack is treated as foundational infrastructure: version-pinned, monitored, and changed only via the same migration discipline used for the primary database.

## 2. The Four Embedding Surfaces at SalisAuto

The platform runs four logical embedding surfaces, each with different requirements.

### 2.1 Parts Catalogue Semantic Search

**Corpus:** ~1.2 million parts across 87 manufacturers, with multilingual descriptions, alternate names, OEM cross-references, and supersession chains.

**Query pattern:** Staff types "left front strut for 2018 Camry" or speaks "كشاف يمين كامري 2018" ("right headlight Camry 2018"); system returns ranked candidates plus alternates.

**Performance target:** p95 < 200 ms end-to-end; Recall@5 ≥ 92%.

**Powers:** Parts Recommendation engine (96% accuracy benchmark), Service Advisor parts lookup, Voice Commands parts queries.

### 2.2 Service History and Customer Notes

**Corpus:** Every job card, technician note, customer feedback message, and call log across the tenancy — roughly 4.6 million chunks today, growing by ~80,000 per week.

**Query pattern:** "Find similar repairs for this VIN's symptom" or "show customers with similar complaints in the last 90 days."

**Performance target:** p95 < 350 ms; Recall@10 ≥ 88%.

**Powers:** Staff Assistant, AI Service Advisor evidence-citation, Sentiment topic clustering, churn-risk scoring.

### 2.3 Knowledge Base: Repair Manuals, OEM Bulletins, SOPs

**Corpus:** ~3 million chunks from OEM workshop manuals, technical service bulletins, internal SOPs, training material. Mixed languages, heavy automotive terminology, tabular data, diagrams referenced by ID.

**Query pattern:** "Torque spec for the rear caliper bracket on the 2020 Tahoe" or RAG queries from the Staff Assistant.

**Performance target:** p95 < 500 ms; Recall@10 ≥ 90% on the curated benchmark.

**Powers:** Staff Assistant RAG (see Document 02), AI Service Advisor citations.

### 2.4 Cross-Tenant Aggregations

**Corpus:** Anonymised aggregated data used for benchmarking and predictive maintenance models — ~600K chunks.

**Query pattern:** "Across all tenants, find the 50 most similar engine-failure patterns to this one."

**Performance target:** p95 < 1 s; offline / async tolerated.

**Powers:** Predictive Maintenance (89% accuracy benchmark), industry-trend dashboards.

## 3. Embedding Model Selection Criteria

A model enters the shortlist if it satisfies five criteria:

1. **Recall@10 on the SalisAuto Arabic+English automotive benchmark ≥ 85%.** The benchmark is 1,200 query-document pairs spanning the four surfaces, half Arabic, half English, manually curated by the AI/ML team and reviewed quarterly.
2. **Cost ≤ $0.50 per million input tokens** at current usage profile, or local inference within the engineering team's capacity.
3. **p95 API latency ≤ 250 ms** at SalisAuto's typical batch size, measured from the Riyadh region.
4. **Dimensionality ≤ 1,536** to keep vector-DB storage and index size manageable. (Models with higher native dimensionality must support Matryoshka truncation.)
5. **License compatible with commercial use** including the cross-tenant aggregated workload.

Models that do not meet all five are tracked but not deployed. The shortlist is reviewed every quarter; a new candidate must beat the incumbent on the benchmark by ≥ 1.5 percentage points to justify a migration.

## 4. The Embedding Model Shortlist

Four models are in active production or pilot. Two more are tracked.

| Model | Provider | Dim | Languages | Use at SalisAuto | Cost / 1M tok |
|---|---|---|---|---|---|
| `text-embedding-3-large` | OpenAI | 3,072 (truncated to 1,536) | 100+ | Knowledge base, customer notes | $0.13 |
| `text-embedding-3-small` | OpenAI | 1,536 | 100+ | Sentiment clustering, low-cost paths | $0.02 |
| `embed-multilingual-v3.0` | Cohere | 1,024 | 100+ | Parts catalogue (multilingual heavy) | $0.10 |
| `BGE-M3` | BAAI (self-hosted) | 1,024 | 100+ inc. Arabic | Arabic-heavy retrieval, knowledge base | ~$0.04 incl. infra |
| `voyage-3` | Voyage AI | 1,024 | English-dominant | Tracked | $0.06 |
| `Falcon-Embed` (Arabic) | TII / pilot | 1,024 | Arabic-strong | Pilot Q3 2026 | self-hosted |

### 4.1 `text-embedding-3-large` (OpenAI)

The workhorse for English-heavy retrieval and any surface where convenience and quality dominate cost. Native 3,072 dimensions are truncated to 1,536 via Matryoshka to halve storage and index size with < 0.4pp quality loss. Strong on general English and adequate on Arabic; weaker on automotive-specific Arabic jargon than BGE-M3.

### 4.2 `text-embedding-3-small` (OpenAI)

The cost-optimised option for high-volume, low-stakes paths: sentiment clustering, duplicate detection in the CRM, content-moderation similarity. Roughly 6.5× cheaper than the large variant for ~3pp lower recall on the benchmark.

### 4.3 `embed-multilingual-v3.0` (Cohere)

Selected for the parts catalogue because it handles the mix of English part names, Arabic descriptions, OEM cross-reference strings, and numeric part numbers more robustly than either OpenAI variant on our benchmark. Bundles well with Cohere's Rerank API used downstream (see Document 02).

### 4.4 `BGE-M3` (BAAI, self-hosted)

The Arabic specialist. Self-hosted on a 2-GPU A10G node in the Riyadh region, this open-source model gives both dense and sparse representations from a single encoder and significantly outperforms the closed-source options on Arabic dialectal customer notes (`+4.6pp Recall@10`). Cost is hardware plus operations rather than per-token, which makes it economical at SalisAuto's volume on the customer-notes surface. Used in production for Arabic-dominant retrieval and as a quality fallback if OpenAI is degraded.

## 5. Vector Database Selection: pgvector vs Pinecone vs Qdrant

The vector store is not a single product at SalisAuto. Each surface has different transactional and scaling characteristics, so different stores are appropriate. The decision matrix:

| Dimension | pgvector | Pinecone | Qdrant |
|---|---|---|---|
| Operational model | Same Postgres the app uses | SaaS | Self-hosted or managed |
| Strong consistency with app data | Yes | No (separate system) | No (separate system) |
| Cost at SalisAuto scale | ~$0 marginal | ~$2,400/mo at 9M vectors | ~$700/mo self-hosted |
| Recall@10 at our settings | 87-89% | 91-93% | 91-93% |
| Filtering by tenant_id | Native SQL | Metadata filter | Payload filter |
| KSA data-residency control | Yes (same cluster) | US/EU only | Yes (self-hosted Riyadh) |
| Maintenance burden | Low | Zero | Medium |

### 5.1 pgvector — Transactional Workloads

Used inside the primary Postgres tenancy for embeddings that must stay strongly consistent with transactional data:

- Customer notes attached to specific records.
- Service-history chunks within a tenant's history.
- CRM duplicate-detection vectors.

The advantage is that vector search and SQL filters (tenant_id, status, date range) compose in a single query, and the data lives where PDPL data-residency requires it.

### 5.2 Qdrant — Cross-Tenant Catalogue and Knowledge

Used for embedding corpora that are read-heavy, large, and shared (with anonymisation) across tenants:

- Parts catalogue (1.2M vectors).
- Repair manuals and OEM bulletins (3M vectors).
- Cross-tenant aggregations (0.6M vectors).

Qdrant is self-hosted in the Riyadh region with replication to Jeddah. Payload filters express tenant-visibility rules. HNSW index parameters: `m=16`, `ef_construct=128`, `ef_search=64` (tuned for the parts-catalogue surface).

### 5.3 Pinecone — Not Used in Production

Pinecone was evaluated and rejected on three grounds: data-residency (no KSA region as of evaluation), cost at our scale, and the operational complexity of having a third system in the loop. It remains an option if SalisAuto expands into a region where neither Postgres nor self-hosted Qdrant is suitable.

### 5.4 Architecture Diagram

```
                +--------------------------+
                |  Application Tier        |
                |  (Staff Assistant,       |
                |   Chatbot, Parts Rec)    |
                +-----------+--------------+
                            |
            +---------------+----------------+
            |                                |
            v                                v
   +----------------+              +-------------------+
   | pgvector       |              | Qdrant Cluster    |
   | (Postgres)     |              | (Riyadh + Jeddah) |
   |                |              |                   |
   | * customer     |              | * parts catalogue |
   |   notes        |              | * repair manuals  |
   | * tenant       |              | * OEM bulletins   |
   |   history      |              | * cross-tenant    |
   | * CRM dedupe   |              |   aggregations    |
   +-------+--------+              +---------+---------+
           |                                 |
           v                                 v
   +-------------------------------------------+
   |        Embedding Service Layer            |
   |                                           |
   |  OpenAI 3-large  |  Cohere v3  |  BGE-M3 |
   |  (API)           |  (API)      |  (GPU)  |
   +-------------------------------------------+
```

## 6. Arabic + English: Bilingual Embedding Strategy

A naive bilingual strategy embeds Arabic and English text through the same model and hopes cross-lingual retrieval works. In automotive, this fails frequently: an English query "rear brake caliper" must retrieve Arabic descriptions of the same part for a Saudi parts catalogue, and many embedding models drift apart on terminology between languages.

SalisAuto's strategy uses three patterns depending on the surface:

### 6.1 Pattern A — Unified Multilingual Embedding

For the parts catalogue, all part descriptions (English, Arabic, transliterated) are embedded with the same model (`embed-multilingual-v3.0`). The catalogue indexer also stores a normalised part name in both languages where available; the embedding sees concatenated strings: `"{english_name} | {arabic_name} | {oem_number}"`. Recall@10 on cross-lingual queries: 89.4%.

### 6.2 Pattern B — Dual-Embed With Score Fusion

For repair manuals and OEM bulletins (where Arabic and English documents cover overlapping content but were never translated against each other), each chunk is embedded once. A query in English is embedded with OpenAI 3-large; a query in Arabic is embedded with BGE-M3. Results from both are merged using Reciprocal Rank Fusion (RRF). This boosts cross-lingual recall by ~5pp over Pattern A on this surface, at the cost of an extra index.

### 6.3 Pattern C — Language-Detect-and-Route

For customer notes and chatbot history, the input language is detected and routed:

- Arabic detected → BGE-M3 → pgvector index `notes_ar`.
- English detected → OpenAI 3-large → pgvector index `notes_en`.
- Mixed / code-switched → BGE-M3 (its sparse component handles code-switching better in our benchmarks).

Pattern C produces better intra-language recall than Pattern A at the cost of separate indexes per language. The overhead is acceptable because the customer-notes surface is per-tenant and per-language volume rarely exceeds a few million vectors per tenant.

## 7. Indexing, Chunking, and Update Pipelines

Embeddings without a clean ingest pipeline rot. The platform runs one of two pipelines per surface.

### 7.1 Batch Ingest Pipeline (Catalogue, Knowledge)

```
[Source files / S3] -> [Parser] -> [Chunker] -> [Embed Service] 
                                                       |
                                                       v
                              [Qdrant Upsert] <- [Vector Cache]
                                       |
                              [Quality Probe Sample]
```

Runs nightly. Idempotent — chunks are keyed by source-document hash plus chunk index. Failed chunks land in a dead-letter queue and are retried with exponential backoff.

### 7.2 Streaming Pipeline (Customer Notes, Service History)

```
[App write] -> [Outbox event] -> [Kafka topic: embed-stream]
                                          |
                                          v
                            [Embed Worker (k8s deployment)]
                                          |
                                          v
                            [pgvector UPSERT inside same tx]
```

The outbox pattern keeps the embedding consistent with the original write: if the embedding fails permanently, the original record is flagged and the staff UI surfaces a "search index pending" indicator. End-to-end latency from write to searchable: < 2 s p95.

### 7.3 Chunking Strategy

Chunking strategy varies by content type — full detail is in Document 02 (RAG). At a high level: customer notes are kept whole (typically under 600 tokens), service-history records are chunked semantically by job-card section, repair manuals use a hybrid of semantic + sliding-window with overlap, and parts catalogue entries are kept whole with structured metadata in the payload.

## 8. Cost Model Per Million Tokens

Embeddings look cheap individually and add up quickly at platform scale. The cost model has three components.

### 8.1 Component 1 — Per-Token Compute (Embedding Generation)

At current volumes (May 2026):

| Surface | Tokens/month | Model | Cost/month |
|---|---|---|---|
| Customer notes (streaming) | 240M | OpenAI 3-large | $31.20 |
| Customer notes (Arabic, streaming) | 180M | BGE-M3 (self-hosted) | $0 marginal |
| Parts catalogue (batch) | 60M (delta) | Cohere v3 | $6.00 |
| Knowledge base (batch) | 90M (delta) | OpenAI 3-large | $11.70 |
| Cross-tenant aggregations | 40M (batch) | OpenAI 3-small | $0.80 |
| Sentiment clustering (streaming) | 95M | OpenAI 3-small | $1.90 |
| **Total per-token cost** | | | **~$51.60/month** |

Annual run-rate: ~$620 — embedding generation is not the cost driver. The cost drivers are storage, query, and re-embed events.

### 8.2 Component 2 — Storage and Index Cost

| Component | Size | Monthly cost |
|---|---|---|
| Qdrant vectors (4.8M × 1,024 × 4 bytes) | ~19 GB raw | Included in cluster cost |
| Qdrant cluster (3-node, Riyadh+Jeddah) | — | ~$700 |
| pgvector storage (4.6M × 1,536 × 4 bytes) | ~28 GB raw | Included in Postgres |
| BGE-M3 GPU inference (2× A10G) | — | ~$1,100 |
| **Total infra** | | **~$1,800/month** |

### 8.3 Component 3 — Re-Embed Events

Roughly twice a year, an embedding-model upgrade or schema migration triggers a full re-embed of one or more corpora. Estimated cost per full re-embed event:

| Event | Tokens | Cost |
|---|---|---|
| Parts catalogue full re-embed | 1.8B | ~$180 (Cohere) |
| Knowledge base full re-embed | 4.5B | ~$585 (OpenAI 3-large) |
| Customer notes full re-embed | 12B | $0 (BGE-M3) |

Engineering time is the larger cost: a full re-embed event consumes ~40 hours of MLE time including validation, blue/green index swap, and rollback rehearsal.

### 8.4 Per-Million-Tokens Reference Table

| Model | Cost per 1M input tokens |
|---|---|
| OpenAI `text-embedding-3-large` | $0.130 |
| OpenAI `text-embedding-3-large` (truncated 1,536) | $0.130 |
| OpenAI `text-embedding-3-small` | $0.020 |
| Cohere `embed-multilingual-v3.0` | $0.100 |
| Voyage `voyage-3` | $0.060 |
| BGE-M3 (self-hosted) | ~$0.040 amortised |

## 9. Quality Monitoring and Drift Detection

Embeddings drift in two senses: the model behind the API drifts (snapshot updates), and the underlying content distribution drifts (new vehicle generations, new dialects in notes). Both are monitored.

**Daily probe.** A fixed set of 1,200 query-document pairs (the SalisAuto benchmark) is replayed nightly against the live index. Recall@10 and Recall@5 are recorded per surface and per language. A drop of > 1.5pp from the trailing 14-day median triggers an investigation.

**Weekly drift check.** A random sample of 5,000 production queries is replayed; the distribution of cosine similarities to top-1 results is compared to the prior week. Distribution shifts above a threshold (KS-test p < 0.01) page the on-call MLE.

**Monthly review.** The AI/ML team reviews surface-level KPIs: Recall@K, latency, cost per query, and qualitative spot-checks of 50 queries per surface.

**Snapshot pinning.** OpenAI embedding-model snapshots are pinned by the version string in the embedding config (`embed_models.json`). A snapshot upgrade is a planned migration, not a passive accept of whatever the API currently returns.

## 10. Roles and Workflow

| Activity | R | A | C | I |
|---|---|---|---|---|
| Embedding model selection | AI/ML Specialist | Head of AI | Eng, Security | Product |
| Vector-DB architecture | Staff Eng (Infra) | Head of Eng | AI/ML, Security | Product |
| Indexing pipeline ownership | Data Eng | Head of Eng | AI/ML | Ops |
| Daily quality probe | Automated → AI/ML on-call | Head of AI | — | Ops |
| Cost monitoring | FinOps | CFO | Head of AI, Eng | Exec |
| Full re-embed events | AI/ML Specialist | Head of AI | Data Eng, Infra | Product |
| Annual model shortlist review | AI/ML Specialist | Head of AI | All eng leads | Exec |

## 11. Practical Use Cases

### Use Case 1 — Arabic Customer Asks About a Recurring Noise

A customer messages the chatbot in Najdi dialect about a recurring engine noise after a recent oil change. The chatbot detects Arabic, embeds the message with BGE-M3, and queries the `notes_ar` pgvector index restricted to the customer's vehicle history. Three prior notes are retrieved including one mentioning a loose heat shield. The Service Advisor surfaces this with citation and recommends a 10-minute inspection. Result: 87% intent-resolution captured here without escalation, including the citation path.

### Use Case 2 — Parts Lookup From Voice Command

A technician speaks "abreshi yameen Camry 2018 model" (mixed Arabic-English voice). Whisper transcribes; the parts surface uses Cohere multilingual embeddings to retrieve. Top-3 returns the correct part (96% Parts Rec accuracy benchmark) including a supersession to a newer SKU and stock location. End-to-end < 1 second from speech start to bay-display result.

### Use Case 3 — Repair Procedure Retrieval With Cross-Lingual Fusion

A senior technician asks the Staff Assistant for the rear-suspension torque specs on a 2022 Tahoe. The query is English; the manual chunk that contains the exact spec exists in both an English OEM manual and a translated Arabic technical bulletin. Pattern B (dual-embed + RRF) fuses results from both indexes. The top result is the OEM manual chunk with the bulletin chunk in slot 2 for cross-reference. The Staff Assistant cites both — see Document 02 for citation discipline.

### Use Case 4 — Migrating from OpenAI 3-small to 3-large on Customer Notes

After a quality probe shows Recall@10 lagging by 4pp on Arabic notes, the AI/ML team decides to migrate the streaming customer-notes pipeline from OpenAI 3-small to OpenAI 3-large + BGE-M3 hybrid. A blue/green re-embed runs over four days against a parallel index; a 10% canary cuts over; KPIs hold; full cutover completes in week 2. Net cost increase: ~$28/month. Net recall improvement: +4.6pp.

### Use Case 5 — Predictive Maintenance Pattern Match

A vehicle presents an unusual symptom set. The Predictive Maintenance system embeds the symptom vector and queries the cross-tenant aggregation index (Qdrant) for the 50 most similar historical patterns across all tenants. The pattern is matched to a known turbo-actuator failure precursor; the customer is warned proactively. Predictive Maintenance accuracy benchmark: 89%.

## 12. Related Topics

- Document 02 (RAG for Staff Assistant) — consumes embeddings produced by this stack.
- Document 03 (AI Red Team Program) — covers embedding-leakage and inversion attacks.
- Document 04 (AI Pricing Strategy) — embedding cost is a tier-input.
- Document 05 (Evaluation Harness) — Recall@K is part of the eval matrix.
- Theme 01 (KSA Regulatory) — PDPL data-residency drives Qdrant being self-hosted in Riyadh.

## 13. Sources

- `07_ai_and_automation.md` — surface-level accuracy benchmarks.
- OpenAI embeddings documentation (public).
- Cohere embed v3 model card (public).
- BAAI BGE-M3 model card and paper (public).
- Qdrant deployment guide; pgvector documentation.
- Internal: `embed_models.json`, `vector_index_config.yaml`.

## 14. Audiences

- AI/ML Specialists and MLEs — primary operating manual.
- Data Engineers — for the ingest pipelines.
- Infrastructure Engineers — for the vector-DB topology.
- FinOps — for the cost model.
- Heads of AI / CTO — for governance and architecture decisions.
- Security Engineers — for embedding-leakage threat surface.
