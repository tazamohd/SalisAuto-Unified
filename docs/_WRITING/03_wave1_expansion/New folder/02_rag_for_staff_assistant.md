# RAG for the Staff AI Assistant

## Executive Summary

The Staff AI Assistant is the most-used internal AI surface at SalisAuto. Technicians, service advisors, and managers issue several thousand queries per day against a corpus of OEM repair manuals, parts catalogues, technical service bulletins, internal SOPs, customer history, and prior job cards. The accuracy and trustworthiness of those answers depend less on the LLM itself than on the retrieval-augmented generation (RAG) pipeline that feeds it. This document is the production specification of that pipeline: which knowledge sources are indexed, how they are chunked, how dense embeddings are combined with sparse keyword search, how Cohere Rerank elevates the right passages to the top of the context window, and how citation discipline and hallucination mitigation are enforced. The Staff Assistant ships at the 87% chatbot intent-resolution benchmark; on technical retrieval it hits Recall@10 = 91% and 94% citation correctness on the curated SalisAuto eval set. The mechanics behind those numbers are documented below.

## Table of Contents

1. Why RAG, Not Fine-Tuning
2. Knowledge Sources In Scope
3. Ingest and Chunking Strategy
4. Retrieval Pipeline: Hybrid Search + Reranking
5. Prompt Assembly and Context Window Budget
6. Citation Discipline
7. Hallucination Mitigation
8. Latency Budget and Caching
9. Evaluation and Continuous Improvement
10. Roles and Workflow
11. Practical Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Why RAG, Not Fine-Tuning

The temptation, when asked to build a domain-specific assistant, is to fine-tune a model on the domain corpus. SalisAuto chose RAG over fine-tuning for five reasons grounded in operational reality.

**1. The corpus changes faster than fine-tuning cycles.** OEM bulletins update weekly. New SOPs ship monthly. A fine-tuned model would be stale within a quarter; RAG indexes a new bulletin within an hour of upload.

**2. Citations matter.** A technician torquing a wheel hub to a manufacturer spec wants to see the manufacturer document, not a model's confident assertion. RAG produces traceable citations natively; fine-tuned models do not.

**3. Per-tenant isolation is enforceable.** A tenant's job cards and customer notes must never leak into another tenant's results. RAG enforces this through metadata filters on the vector store; a fine-tuned model would either need a per-tenant fine-tune (expensive) or run with a leakage risk.

**4. Cost is bounded.** RAG cost scales with queries, not training runs. Fine-tuning a Llama-class model on the SalisAuto corpus would cost tens of thousands of dollars per refresh; RAG infra is < $2K/month inclusive of the staff-assistant share.

**5. Hallucination is more controllable.** When the retrieval surfaces no relevant passages, the assistant is instructed to say "I don't have a documented answer; here's how to find it." A fine-tuned model would confidently produce something — accuracy on out-of-distribution queries is much worse.

Fine-tuning remains in scope for narrow tasks (intent classification, sentiment, voice intent — see other documents). For knowledge work, RAG.

## 2. Knowledge Sources In Scope

Six source categories feed the Staff Assistant. Each is treated as a separately indexed collection with its own ingest pipeline, refresh cadence, and access-control rules.

### 2.1 OEM Workshop Manuals

**Volume:** ~120 manuals covering 87 brands and ~14,000 model-years. Source format: PDF, sometimes scanned, sometimes structured.

**Refresh:** Major brand bulletins push quarterly; SalisAuto ingests within 48 hours.

**Access control:** Available to all tenants (licensed across the platform).

### 2.2 Technical Service Bulletins (TSBs)

**Volume:** ~28,000 active bulletins, growing by ~150/month.

**Refresh:** Weekly polling of OEM feeds plus a manual reconciliation queue.

**Access control:** Brand-specific; surfaces only to tenants who service that brand.

### 2.3 SalisAuto Parts Catalogue

**Volume:** 1.2M parts (covered in Document 01).

**Refresh:** Daily delta.

**Access control:** Catalogue searchable platform-wide; pricing and stock per-tenant.

### 2.4 Internal SOPs and Training Material

**Volume:** ~3,400 documents — per-tenant SOPs, training videos with transcripts, onboarding material.

**Refresh:** On-write (streaming).

**Access control:** Strictly per-tenant.

### 2.5 Job Cards and Service History

**Volume:** ~4.6M chunks (covered in Document 01).

**Refresh:** Streaming.

**Access control:** Per-tenant, with anonymised aggregations available for predictive use cases.

### 2.6 Customer Notes and Communication

**Volume:** ~2.1M chunks.

**Refresh:** Streaming.

**Access control:** Per-tenant, per-customer where staff role demands.

## 3. Ingest and Chunking Strategy

Chunking is the single most consequential RAG decision. Bad chunks produce confident hallucinations; good chunks produce grounded answers. The strategy differs per source type.

### 3.1 Workshop Manuals — Semantic + Heading-Aware

PDFs are parsed by a layout-aware OCR pipeline (Tesseract for scanned, native text extraction for structured PDFs). Section headings are preserved as metadata. Chunks are formed using a semantic chunker that respects:

- Heading hierarchy (no chunk crosses an H2 boundary).
- Table integrity (tables stay whole; if oversize, split by logical row groups).
- Sentence boundaries.
- Target chunk size: 450-650 tokens.
- Overlap: 80 tokens (sliding-window).

Each chunk's payload stores the source document ID, page number, heading path, and a stable chunk hash. The hash is the key for the vector store and the citation pointer.

### 3.2 Technical Service Bulletins — Fixed Whole-Document

TSBs are short (typically 1-3 pages). They are kept as whole documents with no internal chunking. Each TSB is one vector with a payload containing brand, model-years affected, symptom, fix, and parts list. This avoids losing structural context that bulletins depend on.

### 3.3 Parts Catalogue — Whole-Entry With Structured Payload

One vector per part entry. Embedding sees the concatenated string: English name | Arabic name | OEM number | description. Payload carries make/model compatibility, supersession chain, and supplier links.

### 3.4 SOPs — Hybrid Semantic / Fixed

SOPs vary in size. The chunker tries semantic chunking first (heading-aware, target 500 tokens). If a document has no usable structure, it falls back to fixed-size 500-token chunks with 75-token overlap.

### 3.5 Job Cards — Section-Keyed

Job cards have a known schema. Each chunk corresponds to a logical section: complaint, diagnosis, parts used, labour, technician notes, customer comments. Section type is stored in the payload, enabling filtered queries ("show me prior `diagnosis` chunks for this VIN").

### 3.6 Customer Notes — Whole-Message

Notes are usually short. Each note is one chunk; longer notes (> 800 tokens) are split at sentence boundaries.

### 3.7 Chunking Summary Table

| Source | Strategy | Target tokens | Overlap |
|---|---|---|---|
| Workshop manuals | Semantic + heading-aware | 450-650 | 80 |
| TSBs | Whole-doc | n/a | 0 |
| Parts catalogue | Whole-entry | n/a | 0 |
| SOPs | Hybrid semantic / fixed | 500 | 75 |
| Job cards | Section-keyed | variable | 0 |
| Customer notes | Whole-message | < 800 | 0 |

## 4. Retrieval Pipeline: Hybrid Search + Reranking

A single retrieval method always underperforms a hybrid. The Staff Assistant pipeline combines dense vector search with sparse keyword (BM25) search and finishes with a cross-encoder reranker.

### 4.1 Pipeline Diagram

```
        User query
           |
           v
  +-----------------+
  | Query Expander  |  <- adds synonyms, OEM number normalisation,
  +--------+--------+     part-name alternates
           |
           +---------------------+
           |                     |
           v                     v
  +-----------------+   +-----------------+
  | Dense Retrieval |   | Sparse (BM25)   |
  | (embeddings)    |   | Retrieval       |
  +--------+--------+   +--------+--------+
           |                     |
           v                     v
  Top 30 per source         Top 30 per source
           |                     |
           +---------+-----------+
                     v
            +-----------------+
            | RRF Fusion      |  <- merges to single
            +--------+--------+     candidate list (~60)
                     |
                     v
            +-----------------+
            | Cohere Rerank   |  <- cross-encoder, returns
            +--------+--------+     top-10 by relevance
                     |
                     v
            +-----------------+
            | Context Builder |  <- assembles LLM prompt
            +--------+--------+     within token budget
                     |
                     v
            +-----------------+
            | LLM (GPT-4o)    |  <- generates answer with
            +--------+--------+     citation tokens
                     |
                     v
            +-----------------+
            | Citation Linker |  <- maps citation tokens to
            +-----------------+     UI-ready references
```

### 4.2 Query Expansion

Before retrieval, the query is expanded:

- OEM number normalisation: `BV6Z-19E561-B` is queried as-is plus variants without dashes and with brand prefix.
- Synonym injection: domain dictionary maps `caliper` <-> `كاليبر`, `noise` <-> `صوت / خشخشة / تخويش`.
- Year-range broadening: `2018 Camry` retrieves chunks tagged `2017-2019 Camry` where applicable.

Query expansion is cheap and adds ~3pp Recall@10 on the SalisAuto eval set.

### 4.3 Dense Retrieval

Dense retrieval uses the embeddings defined in Document 01. The query is embedded and the vector store returns top-30 per relevant collection (manuals, TSBs, SOPs, etc.) with tenant and visibility filters applied.

### 4.4 Sparse Retrieval (BM25)

A parallel BM25 search runs against an OpenSearch index built on the same chunks. BM25 wins where the user query is highly specific (part numbers, exact model names) where embeddings sometimes blur.

### 4.5 RRF Fusion

Dense and sparse results are merged via Reciprocal Rank Fusion (RRF). The formula:

```
RRF_score(d) = Σ over retrievers r:   1 / (k + rank_r(d))
where k = 60 (Cormack et al recommended value)
```

The output is a ~60-document candidate set ordered by combined rank.

### 4.6 Reranking with Cohere Rerank

The top-60 candidates are passed to `rerank-multilingual-v3.0` (Cohere). The reranker is a cross-encoder: it scores each query-document pair jointly, which is more accurate than the original retrievers but too expensive to run on the full corpus.

The reranker returns the top-10 by relevance score. Empirically on the SalisAuto eval set:

- Dense only: Recall@10 = 82.4%, NDCG@10 = 0.71
- Sparse only: Recall@10 = 78.1%, NDCG@10 = 0.66
- Hybrid (RRF): Recall@10 = 88.6%, NDCG@10 = 0.79
- Hybrid + Rerank: Recall@10 = 91.4%, NDCG@10 = 0.86

The rerank step adds ~140 ms p95 to the pipeline and ~$0.002 per query.

## 5. Prompt Assembly and Context Window Budget

The top-10 reranked chunks are assembled into the LLM prompt. Total context budget for the Staff Assistant is 12,000 tokens (well below the GPT-4o limit but chosen to keep latency and cost predictable).

### 5.1 Budget Breakdown

| Component | Tokens (typical) |
|---|---|
| System prompt | 1,100 |
| Tool definitions | 600 |
| Conversation history (last 6 turns) | 1,800 |
| Retrieved context (10 chunks × avg 450 tokens) | 4,500 |
| Citation metadata | 200 |
| User message | 200 |
| Headroom (model output, safety) | 3,600 |
| **Total budget** | **12,000** |

### 5.2 Context Format

Retrieved chunks are inserted with explicit fences and citation IDs:

```
<CONTEXT id="C1" source="OEM-Toyota-Camry-2018-WSM" page="184" 
          section="Brake System / Front Caliper">
The front caliper bolt torque specification is 122 N·m (90 ft·lbf). 
Re-torque after road test...
</CONTEXT>

<CONTEXT id="C2" source="TSB-Toyota-T-SB-0089-21" 
          applies="2017-2019 Camry">
Customers may report a noise during cold-weather braking. 
Inspect for...
</CONTEXT>
```

The LLM is instructed to cite these IDs in its answer using inline markers like `[C1]`. The post-processor converts those markers into UI citation chips with click-through to the source.

### 5.3 Chunk Ordering

Chunks are ordered by rerank score descending. Inside the top-10, near-duplicate chunks (cosine similarity > 0.95 to a higher-ranked chunk) are filtered out to avoid wasting context budget on repetition.

## 6. Citation Discipline

Citation is what makes the Staff Assistant trustworthy. The discipline has four rules.

### 6.1 Rule 1 — Every Factual Claim Cites a Chunk

The system prompt instructs the LLM: "Every claim about a specification, a procedure, a part, or a fact must end with a citation marker. If you cannot cite, you must say 'I do not have a documented source for that.'" The eval set tests this on ~400 cases per release.

### 6.2 Rule 2 — Citations Map to Real Chunks

Post-processing rejects any citation marker that does not map to a chunk delivered in the current prompt. A response with an unmapped `[C12]` either falls back to the next-best response or returns an "I could not find a documented answer" message. Citation hallucination is treated as a hard failure in the eval harness.

### 6.3 Rule 3 — Source Provenance Is Surfaced

Each citation displayed to the user shows: source document title, section / page, last-updated date. Manuals older than 5 years carry a "verify with latest TSB" pill in the UI.

### 6.4 Rule 4 — Multi-Citation for Critical Claims

For safety-critical specifications (torques, fluid capacities, brake-system geometry), the assistant is required to cite at least two sources where available. The eval harness measures this on the safety-critical subset.

## 7. Hallucination Mitigation

Citation discipline is the strongest single mitigation, but four supporting techniques reduce hallucination further.

### 7.1 Refuse-When-Empty

If the rerank step returns no chunks above a score threshold (0.42 in current config), the assistant does not attempt a generation. It returns: "I don't have a documented answer for that. Try [X]." This single rule eliminated ~70% of the worst hallucinations measured in pre-launch eval.

### 7.2 Self-Check Pass

For high-stakes queries (detected by an intent classifier — torque specs, fluid capacities, safety procedures), a second LLM call verifies that each citation marker in the draft answer maps to a chunk that supports the claim. Mismatches trigger a regeneration with stricter instructions. This costs ~$0.004 per high-stakes query and reduces hallucination on that slice by ~6pp.

### 7.3 Confidence Tagging

The assistant is instructed to add a confidence tag (HIGH / MEDIUM / LOW) to any answer. MEDIUM and LOW answers are rendered with a yellow border in the UI and an explicit "verify before acting" reminder. This shifts the human-in-the-loop responsibility appropriately.

### 7.4 Negative Examples in System Prompt

The system prompt includes 8 negative few-shot examples — past incidents where the assistant hallucinated and the corrected behaviour. The set is curated quarterly. See Document 02 (Prompt Engineering for Production) for the few-shot library governance.

## 8. Latency Budget and Caching

The Staff Assistant must feel responsive at the parts counter and on the shop floor. The latency budget:

| Stage | p95 budget |
|---|---|
| Query expansion | 30 ms |
| Dense retrieval | 80 ms |
| Sparse retrieval (parallel) | 80 ms |
| RRF fusion | 5 ms |
| Cohere Rerank | 140 ms |
| Context assembly | 15 ms |
| LLM first token | 600 ms |
| LLM streaming (avg full answer) | 1,800 ms |
| **End-to-end first token** | **~870 ms** |
| **End-to-end full answer** | **~2,650 ms** |

### 8.1 Caching Strategy

Three caches reduce average latency:

- **Embedding cache:** Query embeddings are keyed by normalised query text; cache hit rate ~38% (technicians ask similar questions). Saves ~70 ms when hit.
- **Retrieval cache:** Full retrieval candidate list cached for 30 s per `(normalised_query, tenant_id)`. Hit rate ~22%.
- **Answer cache:** Full LLM answers cached for 10 min on a strict set of "frequently asked" queries (torque specs, common diagnostic codes). Hit rate ~9%. Aggressive invalidation when underlying chunks update.

Caches collectively reduce average end-to-end latency by ~32%.

## 9. Evaluation and Continuous Improvement

The RAG pipeline is evaluated on three layers — see Document 05 (Evaluation Harness) for the harness design. Briefly:

- **Retrieval layer:** Recall@K, NDCG@K, MRR on a 1,200-query benchmark.
- **Generation layer:** answer correctness against a curated answer key (judged by a stronger model + human spot-check).
- **Citation layer:** citation precision, citation recall, citation hallucination rate.

Each layer has a release gate. A PR cannot promote to production if any layer regresses > 1pp from the baseline.

Quarterly, the team adds 200 new queries to the eval set drawn from production logs (anonymised) — selected to cover new failure modes that production surfaces. The eval set grows; the goalposts are kept honest.

## 10. Roles and Workflow

| Activity | R | A | C | I |
|---|---|---|---|---|
| Source onboarding | Data Eng | Head of Eng | AI/ML, Legal | Product |
| Chunking strategy | AI/ML Specialist | Head of AI | Domain expert | Eng |
| Retrieval pipeline ownership | MLE | Head of AI | Infra | Eng |
| Rerank model selection | AI/ML Specialist | Head of AI | FinOps | Eng |
| Citation discipline rules | AI/ML + Domain expert | Head of AI | Legal | Product |
| Hallucination eval | QA | Head of AI | AI/ML | Exec |
| Latency / cost monitoring | SRE | Head of Eng | FinOps | Exec |
| Eval set curation | AI/ML + Domain | Head of AI | All | Eng |
| Quarterly source review | Data Eng + Domain | Head of AI | Legal | Exec |

## 11. Practical Use Cases

### Use Case 1 — Junior Technician Looks Up Torque Spec

A junior tech asks the Staff Assistant for the front caliper bracket torque on a 2022 Highlander. Query expansion normalises the model year, hybrid retrieval surfaces the OEM manual chunk plus a related TSB. Rerank elevates the manual chunk to #1. The answer cites both sources with page numbers. Confidence: HIGH. Time from question to answer: 1.6 s. The benchmark intent-resolution figure (87%) holds because the answer is precise and cited.

### Use Case 2 — Service Advisor Investigates Recurring Customer Complaint

A service advisor asks: "Has this VIN had any prior issues with the AC system?" Pipeline retrieves from the per-tenant job-card index. Three prior diagnoses surface, two referencing a TSB about evaporator drains. The advisor sees the pattern and proactively quotes the customer for the drain fix. AI Service Advisor's P1-P4 prioritisation (see Document 02 — Prompt Engineering) uses this RAG output as evidence.

### Use Case 3 — Parts Counter Finds a Supersession Chain

A parts associate asks: "What replaces the BV6Z-19E561-B?" Query expansion normalises the part number. Sparse retrieval scores the exact part hit at the top of the BM25 results; rerank confirms. The parts catalogue payload contains the supersession chain — three superseded SKUs and current stock per warehouse. Time: 0.9 s. Parts Recommendation accuracy: 96% benchmark held.

### Use Case 4 — Manager Authors a Procedure SOP

A workshop manager asks the Staff Assistant to draft an SOP for "post-rain test drive checklist." The assistant retrieves SOPs from neighbouring categories, drafts a six-step checklist with explicit "based on" citations to the source SOPs. The manager edits and publishes. The new SOP enters the streaming ingest pipeline and is searchable within 2 s.

### Use Case 5 — Refuse-When-Empty Behaviour

A technician asks about a vehicle make SalisAuto has never serviced. Retrieval returns nothing above the score threshold. The assistant responds: "I don't have a documented answer for that. The OEM contact for this brand is X; consider escalating to the brand specialist." No hallucination; correct expectation set. This is the benchmark behaviour the eval harness tests on ~80 out-of-domain queries per release.

## 12. Related Topics

- Document 01 (Embeddings Architecture) — produces the vectors RAG retrieves.
- Document 02 (Prompt Engineering for Production) — the system prompt that drives the assistant.
- Document 03 (AI Red Team Program) — adversarial RAG attacks.
- Document 04 (AI Pricing Strategy) — RAG cost per query feeds tier economics.
- Document 05 (Evaluation Harness) — the harness this pipeline is gated by.

## 13. Sources

- `07_ai_and_automation.md` — accuracy benchmarks.
- Cohere Rerank model card (public).
- "Reciprocal Rank Fusion outperforms Condorcet and individual rank learning methods" — Cormack et al, 2009 (public).
- OWASP Top 10 for LLM Applications — retrieval poisoning items.
- Internal: `rag_pipeline_config.yaml`, `eval_set_v6.json`.

## 14. Audiences

- AI/ML Specialists and MLEs — primary operating manual.
- Backend Engineers — for pipeline integration.
- Domain Experts (master techs, parts leads) — for chunking and citation rules.
- Product Managers — for UI surfacing of citations and confidence.
- Heads of AI / CTO — for architecture and quality governance.
- Customer Success — for explaining citations to staff users.
