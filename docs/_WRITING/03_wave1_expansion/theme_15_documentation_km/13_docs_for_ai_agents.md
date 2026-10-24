# Docs for AI Agents: RAG-Friendly Structure and Semantic Chunking

## Executive Summary

Our documentation increasingly has two audiences: humans browsing a portal, and AI agents (internal copilots, customer support bots, technician assistants, RAG-powered search) consuming via retrieval. Optimizing only for humans starves the AI; optimizing only for AI alienates the humans. This document defines SalisAuto's "dual-audience" documentation architecture: structure conventions, metadata, chunking strategy, embedding choices, retrieval evaluation, freshness signals, and the cultural shift that comes with treating AI as a first-class reader. The goal: every doc we write is consumable, citable, and verifiable by both humans and AI within a year.

## Table of Contents

1. The Dual-Audience Problem
2. RAG Mechanics in 90 Seconds
3. Structure Conventions for AI-Friendly Docs
4. Metadata, Front-Matter, and Hierarchies
5. Semantic Chunking Strategy
6. Embedding, Indexing, and Retrieval Stack
7. Evaluation, Freshness, and Anti-Patterns
8. Use Cases, Sources, Audiences

## 1. The Dual-Audience Problem

A doc written purely for humans tends to:

- Bury key facts in narrative prose.
- Reference implicit prior knowledge.
- Use varied terminology for the same concept.
- Mix evergreen and time-bound content without flagging.
- Skip explicit definitions ("you know what we mean").

A doc written purely for AI tends to:

- Read like JSON: dry, list-heavy, no flow.
- Repeat boilerplate so chunks self-contain context.
- Avoid examples that humans need to make ideas concrete.
- Become brittle to edit (rewording breaks retrieval).

The dual-audience target: prose that humans enjoy, with explicit semantic structure, clean terminology, and chunk-friendly section sizes.

```
+----- Dual-Audience Doc -----+
|                             |
|  Human-friendly prose       |
|     + headings (semantic)   |
|     + glossary terms        |
|     + explicit definitions  |
|     + small, focused sections|
|     + machine-readable meta |
|                             |
+-----------------------------+
```

## 2. RAG Mechanics in 90 Seconds

Retrieval-Augmented Generation is the pattern by which an AI agent answers a question:

```
User question
   v
Embed the question into a vector
   v
Search a vector index for similar chunks
   v
Retrieve top-K chunks
   v
Pass chunks + question to LLM
   v
LLM answers using the retrieved context
```

For the answer to be correct:

- The right chunks must exist in the index.
- They must be findable by similarity.
- They must contain self-sufficient context.
- They must be recent / fresh.
- The LLM must respect them over its training memory.

Each of these is a docs concern, not just an engineering concern.

## 3. Structure Conventions for AI-Friendly Docs

Conventions we adopt across all docs:

**Headings are semantic, not decorative.** H2 sections are roughly self-contained "topics"; an H2 plus its prose is a candidate chunk.

**Section length sweet spot**: 150-600 words per H2 section. Too short = thin chunks; too long = chunk truncation.

**Explicit definitions at first use.** "ECC (Essential Cybersecurity Controls)" not just "ECC". The expanded form gives semantic anchors.

**Lists for facts, prose for reasoning.** Tables for comparisons. ASCII diagrams for structures.

**Self-contained examples.** Each example should be readable without scrolling up for context.

**Internal links use canonical paths.** Same path, every time. (Helps both human and agent navigation.)

**No "as discussed above" or "see below"**. Use explicit headings/links. Pronoun-heavy text confuses chunkers.

**Terminology consistency.** One term per concept; rely on the glossary (see file 10).

```
+--- Section as Self-Contained Chunk ---+
|                                       |
|  Topic sentence (the H2)              |
|     |                                 |
|     v                                 |
|  Definition / context                 |
|     v                                 |
|  Key facts (lists/tables)             |
|     v                                 |
|  Example                              |
|     v                                 |
|  Cross-references (explicit paths)    |
|                                       |
+---------------------------------------+
```

## 4. Metadata, Front-Matter, and Hierarchies

Every doc begins with structured front-matter (YAML or JSON-LD). Example:

```
---
title: "Docs for AI Agents"
slug: "docs-for-ai-agents"
audience: ["docs-team", "engineering", "support"]
domain: "knowledge-management"
tags: ["rag", "ai", "semantic-search"]
last_reviewed: 2026-05-29
review_owner: "km-lead@salisauto.com"
freshness_sla_days: 180
sensitivity: "internal"
canonical_url: "https://docs.salisauto.com/km/docs-for-ai-agents"
related:
  - "docs/km/glossary-terminology-management"
  - "docs/km/postmortem-library"
---
```

This metadata is consumed by:

- Indexers (to filter, route, weight)
- Doc-portal sort and filter
- Freshness dashboards (alert when SLA exceeded)
- Audit logs (sensitivity)
- The agent itself (to cite source, link out, request human verify)

Hierarchies also matter for navigation by both humans and agents: predictable paths (e.g., `theme_15_documentation_km/13_docs_for_ai_agents.md`) outperform unpredictable ones.

## 5. Semantic Chunking Strategy

Naive chunkers split by character count and shred meaning. Semantic chunking respects structure.

Our approach:

```
1. Parse markdown into a node tree.
2. Walk H2 sections as candidate chunks.
3. If section > 800 tokens, split at H3 boundaries.
4. If still > 800 tokens, split at paragraph boundaries.
5. Each chunk carries:
   - title path (doc title > H2 > H3)
   - canonical link
   - front-matter inheritance
   - chunk_id (stable across re-index)
6. Append a small "context prefix" to each chunk:
   "From doc <title> > <H2>: ..."
   so a retrieved chunk can stand alone.
```

Chunk sizing target: 250-700 tokens. Overlap: 50-100 tokens between adjacent chunks to reduce boundary loss.

```
+---- Chunk Size Distribution Target ----+
|                                        |
|   <200 tokens:  <10% (avoid)           |
|   200-500:      ~50% (sweet)           |
|   500-800:      ~35% (sweet)           |
|   >800:         <5% (split further)    |
|                                        |
+----------------------------------------+
```

## 6. Embedding, Indexing, and Retrieval Stack

Embedding model choice for bilingual content (Arabic + English):

| Model | Bilingual Strength | Dimensions | Notes |
|---|---|---|---|
| OpenAI text-embedding-3-large | Very Good | 3072 | Hosted, cost moderate |
| Cohere multilingual v3 | Very Good | 1024 | Hosted, strong multilingual |
| BAAI BGE-M3 | Very Good | 1024 | Open-source, self-hostable |
| Google text-embedding-004 | Good | 768 | Hosted |
| Voyage AI multilingual-2 | Excellent | 1024 | Newer, strong |

We default to **BGE-M3** (self-hosted, KSA region, no data egress) with **Cohere multilingual v3** as a hosted fallback.

Vector store: pgvector on Postgres for small/medium scale (under ~5M chunks); migrate to Qdrant or Weaviate as scale grows.

Retrieval pipeline:

```
+---- Hybrid Retrieval ----+
|                          |
| BM25 keyword search ---+ |
|                       v  |
| Vector similarity ----+--> Re-rank by cross-encoder
|                       ^  |
| Metadata filters ----+   |
|                          |
+--------------------------+
```

Re-rankers (BGE-reranker, Cohere rerank) bump top-K relevance substantially. Always re-rank before sending to LLM.

## 7. Evaluation, Freshness, and Anti-Patterns

Evaluation: maintain a regression set of 200-500 question/answer pairs spanning major doc domains. Re-run after every embedding model change, chunker change, or major doc refactor. Track NDCG@10, MRR, recall@K.

Freshness: front-matter `last_reviewed` plus `freshness_sla_days` produces an automated "stale doc" dashboard. Owners ping every 30 days; team review monthly.

Anti-patterns to avoid:

- **Wall-of-text page**: 8,000-word doc with no H2 structure — chunker shreds, retrieval misses.
- **Implicit prior knowledge**: "Standard SOPs apply." — what SOPs? Where?
- **Stale screenshots embedded as images**: agent can't read; humans get misled.
- **Time-bound facts without dates**: "Latest pricing is..." with no timestamp.
- **Duplicate content**: 3 different docs say similar things slightly differently — retrieval gets confused, humans get inconsistent answers.
- **Hidden in PDF**: scanned PDFs require OCR pipeline; extra failure points.
- **Forgotten archive**: outdated docs left in the index outrank the new ones.

## Three Use Cases

**Use Case A: Technician Field Question.** A tech in a customer parking lot asks the in-glass assistant, "What torque on the 2022 Camry sump bolt?" RAG-friendly OEM service-data doc returns the exact spec with citation in 2 seconds; tech proceeds.

**Use Case B: Customer Support Co-Pilot.** A support agent's copilot fields a query about a parts warranty edge case; cross-doc retrieval finds the warranty policy, a relevant past resolution from the post-mortem library, and the glossary definition of the part code; agent has the answer ready before re-reading.

**Use Case C: Compliance Self-Service.** A new product manager asks the internal agent, "What do we need to do for an NCA ECC audit?" The agent pulls together the relevant audit-prep doc, the policy set links, and our last audit's findings — and warns about freshness on one section.

## Related Topics

- `theme_15_documentation_km/06_kb_taxonomy_information_architecture.md`
- `theme_15_documentation_km/10_glossary_terminology_management.md`
- `theme_15_documentation_km/12_postmortem_library.md`
- `theme_04_aiml_ops_governance/`

## Sources

- LangChain and LlamaIndex documentation on RAG
- Anthropic guidance on RAG and grounding
- BAAI BGE-M3 paper
- Voyage AI embedding benchmarks
- Microsoft Build sessions on enterprise RAG
- Internal SalisAuto RAG pilot retros

## Audiences

- KM Lead and Documentation team (primary)
- AI / ML platform engineering
- Internal copilot product owner
- Support, sales, and field enablement leads (consumers)
- Security / data-governance for sensitivity gating
