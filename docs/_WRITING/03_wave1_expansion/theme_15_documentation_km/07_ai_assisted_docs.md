# AI-Assisted Documentation — Drafting, Maintenance, RAG Search, Gap Detection

**Document type:** Practice / tooling reference
**Audience:** Technical writers, knowledge engineers, AI engineers, CTO, head of customer success, head of documentation, acquirer technical diligence reviewers
**Status:** Production reference
**Related:** `00_theme_overview.md`, `01_documentation_as_code.md`, `05_documentation_metrics.md`

---

## Executive Summary

Large language models have changed the economics of documentation work. Tasks that previously required dedicated technical-writer time — first drafts, freshness sweeps, summarisation, gap detection, multilingual handoff — can now be performed by AI at a tenth the cost and a hundredth the latency. But the AI does not replace the technical writer. It augments them. An AI-generated draft requires human review for accuracy, voice, and Diátaxis correctness. An AI-summarised page needs a human to verify the summary captures the essentials. An AI-flagged "stale" page needs human judgement about what to update. The transformation is from "writer-as-author" to "writer-as-editor-and-curator".

This document specifies how SalisAuto deploys AI across the documentation lifecycle. We use Claude and GPT-class models for first-draft generation, freshness checks against source code, gap detection from search query analysis, content summary generation, in-product Q&A via retrieval-augmented generation (RAG) over the docs corpus, and multilingual quality checks. We address the failure modes — hallucination, terminology drift, style violations, security exposure — through structured prompts, glossary injection, output validation against Vale, and a human-in-the-loop review on every AI-generated artefact that reaches the public docs site. We close with a cost model, an evaluation framework, and a roadmap for the next twelve to twenty-four months as AI capabilities continue to evolve.

---

## Table of Contents

1. The AI-Augmented Writer Mental Model
2. Use Cases We Have Deployed
3. First-Draft Generation
4. Freshness Checks and Stale-Page Detection
5. Gap Detection from Search Queries and Tickets
6. Content Summary Generation
7. Retrieval-Augmented Generation (RAG) Search
8. Multilingual Quality Checks
9. Prompt Engineering for Documentation
10. Output Validation and Safety
11. Cost Model and ROI
12. Evaluation Framework
13. Common Failure Modes
14. Roadmap
15. Use Cases
16. Related Topics
17. Sources
18. Audiences

---

## 1. The AI-Augmented Writer Mental Model

The naïve framing is "AI replaces writers". This framing is wrong and produces bad outcomes. AI without writer review produces documentation that looks plausible, sounds confident, and is wrong in subtle, expensive ways. The most expensive bugs to fix are the ones that look correct. An AI-generated runbook that is 95% right and 5% wrong is more dangerous than no runbook at all, because the on-call engineer trusts it.

The correct framing is "AI augments writers". Specifically:

- AI does the **bulk work**: first drafts, summaries, scaffolds, restructurings, translations.
- AI does the **boring work**: link checks, terminology consistency sweeps, formatting normalisation.
- AI does the **scale work**: identifying patterns across thousands of pages that no human can hold in their head.
- The writer does the **judgement work**: voice, tone, accuracy verification, audience calibration, Diátaxis-mode assignment, glossary curation.

Under this model, a technical writer's productivity multiplies. A writer who previously produced two solid pages per week now reviews and finalises ten AI-drafted pages per week, plus performs the deeper editorial work the AI cannot do. The cost per page drops by roughly 70-80%; the quality is maintained because the writer remains the final filter.

The discipline that makes this work is rigorous human-in-the-loop review. Every AI artefact that lands in the public docs is reviewed by a writer. Every AI artefact in internal docs is reviewed by the doc's owner. There are no exceptions. The pipeline is structured so that the AI assists; it does not ship.

## 2. Use Cases We Have Deployed

The following AI-assisted use cases are in production at SalisAuto:

| Use Case | Model | Frequency | Human Review |
|----------|-------|-----------|--------------|
| First-draft of how-to from feature spec | Claude 4 | On-demand | Writer reviews fully |
| Freshness check against source code | Claude 4 (Haiku for cheap, Opus for complex) | Nightly batch | Writer reviews flags |
| Gap detection from zero-result queries | Claude 4 Haiku | Weekly | Writer triages |
| Content summarisation for hub pages | Claude 4 Haiku | On content change | Writer reviews |
| In-product Q&A via RAG | Claude 4 Haiku + Voyage embeddings | Real-time | Logged + sampled |
| Translation review (English-to-Arabic consistency) | Claude 4 | Per translation | Localization lead reviews |
| Style violation explanation | Claude 4 Haiku | On Vale flag | Writer accepts/rejects |
| Code-sample regeneration on API change | Claude 4 | On OpenAPI change | Engineer reviews |
| Release-note compilation from PRs | Claude 4 | Per release | Product manager reviews |
| KB article candidate from ticket cluster | Claude 4 | Weekly | Support lead reviews |

Each use case is implemented through a small TypeScript service deployed to AWS Lambda or as a GitHub Action. The services are versioned, observable, and have rollback capability if the AI behaviour drifts (a non-trivial concern as model versions change).

## 3. First-Draft Generation

The most common use. Given a feature spec, an API endpoint definition, or a bug fix, generate a first-draft how-to or KB article.

The prompt structure:

```
You are a senior technical writer for SalisAuto, a workshop-management
SaaS platform serving the Saudi automotive industry.

You will draft a how-to guide following the SalisAuto style guide.

Style guide:
[Inserted: relevant sections of 02_docs_style_guide.md, including glossary]

Document template:
[Inserted: how-to template from 02_docs_style_guide.md]

Audience: <inferred from feature spec>

Feature specification:
<inserted: feature spec from product manager>

Generate the first draft. Be precise, terse, second-person. Use the
glossary terminology. Mark any uncertainty with [VERIFY] tags.
```

The output is a Markdown file that the writer reviews. Typical edits:

- Verify [VERIFY] tags by checking against the actual implementation.
- Adjust voice — AI tends toward slightly formal; writer warms it up.
- Add screenshots and the specific UI navigation.
- Add cross-references to related pages.
- Verify code samples run.

The writer typically spends thirty to sixty minutes per draft; previously they would have spent two to four hours producing the same artefact. The compression factor is roughly 4x.

The risk: the AI hallucinates. It writes confident prose about API behaviour that does not exist. The mitigation: every API claim in the draft is verified against the OpenAPI specification (the AI is given the spec excerpt as context, but it can still invent). The writer's job is to verify.

## 4. Freshness Checks and Stale-Page Detection

A nightly job runs over the documentation corpus. For each page, it pulls:

- The page's current content.
- The last-modified date.
- The list of source-code files referenced (via path patterns and grep).
- The recent changes to those source files (git log).

The AI is then asked: "Given this page and these recent code changes, is the page still accurate? If not, what specifically might be stale?"

The output is a per-page freshness score and a list of concerns. Pages with high concern scores are added to the writer's backlog with the specific concerns flagged.

Example output:

```
Page: docs/guides/zatca-phase-2-setup.md
Score: 0.65 (likely stale)
Concerns:
- The page describes the configuration UI at /settings/zatca,
  but commit abc123 (3 weeks ago) renamed this to /settings/e-invoicing.
- The page mentions retry behavior "after 30 seconds" but commit def456
  (5 days ago) changed the retry interval to "after 60 seconds with jitter".
- The screenshot in the "Enable Phase 2" section may show outdated UI.
```

The writer reviews concerns, verifies (sometimes the AI is wrong about staleness), and updates as needed.

The cost of running this job nightly on the full corpus (currently 1,200 pages) is under SAR 200/month — trivial compared to the value of catching stale content before customers complain.

## 5. Gap Detection from Search Queries and Tickets

We covered the importance of zero-result queries in `05_documentation_metrics.md`. The AI augmentation: cluster the zero-result queries semantically, identify themes, propose documentation pages.

The pipeline:

1. Pull the week's zero-result queries (typically 100–500).
2. Embed each query via Voyage or OpenAI embeddings.
3. Cluster via HDBSCAN or simple k-means.
4. For each cluster, ask Claude: "What underlying user need does this cluster represent? Propose a documentation page title and brief."
5. Surface the proposals in the writer's weekly digest.

The writer evaluates each proposal:

- Is this a real need or a fluke?
- Does an existing page actually answer this but is poorly discoverable?
- Should this be a new page, a new section in an existing page, or a redirect?

For high-confidence proposals, the writer commissions the first draft (using the use case in section 3) and ships within the week.

The same pipeline runs over support tickets. Cluster recurring ticket themes; propose KB articles. This is the highest-RODI AI application in the documentation system — each KB article generated this way typically deflects 20–60 future tickets.

## 6. Content Summary Generation

Hub pages, landing pages, and section indexes need summaries. The AI generates them.

For each section of the docs (e.g., "Webhooks"), the AI is given the section's pages and asked: "Generate a one-paragraph summary that orients a reader to this section, and a list of recommended starting points based on common audiences."

The writer reviews, edits, and merges.

The summary is regenerated when the underlying section changes. Stale summaries on hub pages are a common silent failure; AI regeneration prevents them.

A second summarisation use case: per-page TL;DR. Every long page (over 1,500 words) gets a 50-word TL;DR generated by the AI and reviewed by the writer. The TL;DR is shown at the top of the page; readers who only need the headline get it; readers who need the depth scroll on.

## 7. Retrieval-Augmented Generation (RAG) Search

The most user-visible AI feature. The docs site has a "Ask AI" search alongside the traditional keyword search. The user types a natural-language question; the system retrieves relevant docs chunks; the AI synthesises an answer with citations.

The architecture:

```
+--------------------+    +-------------------+    +-------------------+
| User question      | -> | Embedding (Voyage)| -> | Vector search     |
+--------------------+    +-------------------+    | (top-K chunks)    |
                                                   +---------+---------+
                                                             |
+--------------------+    +-------------------+    +---------v---------+
| Answer + citations | <- | LLM (Claude Haiku)| <- | Chunks + question |
+--------------------+    +-------------------+    +-------------------+
```

Implementation details:

- **Chunking.** Each docs page is split into chunks of approximately 500 tokens with 100-token overlap. Chunks preserve heading context (the chunk knows what section it belongs to).
- **Embedding.** Voyage AI's `voyage-2` model. We tested OpenAI's `text-embedding-3-large` and Cohere's `embed-multilingual-v3`; Voyage performed best on our retrieval benchmark, particularly for Arabic queries.
- **Vector store.** PostgreSQL with pgvector extension. We considered Pinecone and Weaviate; the pgvector approach was simpler given our existing Postgres infrastructure.
- **Top-K retrieval.** K=8 chunks per query, re-ranked by Cohere Rerank to top-3.
- **LLM synthesis.** Claude 4 Haiku for cost. Claude 4 Opus is invoked for complex multi-source synthesis (about 5% of queries).
- **Citations.** Every claim in the answer is footnoted to the source chunk's page URL.
- **Refusal.** If retrieved chunks do not support a confident answer, the AI says so and directs the user to contact support.

Performance: median end-to-end latency is 2.1 seconds. Cost per query is approximately SAR 0.04 at our query volume. Helpful-vote rate on AI answers is 78% (compared to 71% on traditional search-result-then-page-view).

Privacy: the AI service is configured not to retain user queries beyond seven days, no model-training use of user data, and Saudi data residency for the Postgres instance.

## 8. Multilingual Quality Checks

AI checks the consistency of bilingual content. For each English page and its Arabic counterpart, the AI is asked:

- Does the Arabic translation preserve the meaning of the English?
- Are there terminology inconsistencies (English uses "job card", Arabic uses a different term than the glossary specifies)?
- Are there stylistic mismatches (English is concise; Arabic is verbose)?

Flags are routed to the localization lead. This catches drift that mechanical checks miss.

The AI is also used as a translation reviewer's assistant: when a translator submits, the AI is run as a first-pass reviewer producing a structured report. The human reviewer focuses on the AI's flags, accelerating their review by roughly 2x.

## 9. Prompt Engineering for Documentation

A few prompt patterns we have refined:

**Pattern 1: Inject the style guide.** Every prompt that produces docs content includes relevant sections of the style guide. The output is dramatically more in-style.

**Pattern 2: Inject the glossary.** Every prompt that produces docs content includes the glossary. The output uses canonical terminology.

**Pattern 3: Use [VERIFY] markers.** Instruct the AI to mark uncertainty with `[VERIFY]` rather than confabulate. The writer's review pass focuses on these markers.

**Pattern 4: Specify Diátaxis mode.** Tell the AI whether the output should be a tutorial, how-to, reference, or explanation. The structure follows automatically.

**Pattern 5: Specify audience.** Tell the AI who reads this. The voice tunes.

**Pattern 6: Few-shot examples.** Include one or two examples of the kind of output desired. The model's style alignment improves dramatically.

**Pattern 7: Structured output.** Request output in a specific schema (Markdown with specific frontmatter, JSON for proposals). Reduces post-processing.

**Pattern 8: Chain prompts.** Don't ask one prompt to do everything. Break it: outline first, then expand each section, then add examples, then verify links.

Prompts are versioned. When a prompt changes, the change is reviewed. The prompts live in `salisauto-docs/ai-prompts/` and are referenced by the AI services via hash.

## 10. Output Validation and Safety

Every AI output goes through validation before reaching the writer's review queue:

**Vale.** AI output is linted with Vale. Style violations are surfaced.

**Markdownlint.** Structural validity check.

**Link verification.** Internal links must resolve.

**Glossary consistency.** Terminology violations flagged.

**Schema validity.** If the AI produced JSON or YAML, it must parse.

**Sensitive content scan.** The output is scanned for patterns that suggest leaked internal data — customer names, vendor pricing, internal hostnames. If found, the output is quarantined and the prompt is reviewed for accidental data leakage.

**Hallucination detection.** For factual claims that map to OpenAPI or to the schema, the output is cross-referenced. Discrepancies are flagged.

A failed validation does not block the output; it surfaces alongside it. The writer sees the AI draft *and* the validation report, and adjudicates.

## 11. Cost Model and ROI

A rough monthly cost profile at SalisAuto's current scale (1,200 docs pages, 50,000 monthly visitors, 500 partner queries/month):

| Use Case | Monthly Cost (SAR) |
|----------|-------------------:|
| First-draft generation | 800 |
| Freshness checks | 200 |
| Gap detection | 150 |
| Summary generation | 100 |
| RAG search | 1,200 |
| Multilingual checks | 300 |
| Embeddings (vector store updates) | 200 |
| Cohere Rerank | 250 |
| **Total** | **~3,200** |

Against this, the time savings:

- ~20 hours/month of writer time on first drafts (at SAR 250/hour fully-loaded = SAR 5,000)
- ~15 hours/month of writer time on freshness audits (= SAR 3,750)
- ~10 hours/month on summarisation (= SAR 2,500)
- ~30 hours/month of support deflection via RAG search (at SAR 80 fully-loaded support cost × ~100 deflected tickets = SAR 8,000)

Total monthly value: roughly SAR 19,000 of avoided cost or savings.

Net: ~SAR 16,000/month of net benefit, or roughly 5x return on AI spend. This compounds as the corpus grows.

## 12. Evaluation Framework

How do we know the AI is performing well? An evaluation framework that runs continuously:

**Offline evaluation.** A test set of 200 representative documentation questions. Each AI use case is evaluated against ground truth produced by writers. Metrics: accuracy, citation correctness, style adherence, glossary compliance.

**Online evaluation.** RAG search includes thumbs-up/thumbs-down per answer. First-draft generation includes "was this useful?" per draft. Writers report friction. Quarterly review identifies use cases to deepen, deprecate, or pivot.

**Drift monitoring.** Model versions change. A regression test suite runs against new model versions before adoption. We do not auto-update; we manually upgrade after evaluation.

**Hallucination tracking.** Sampled outputs are independently fact-checked. Hallucination rate is tracked over time. If it rises, the prompt or model is re-tuned.

## 13. Common Failure Modes

**Symptom: AI confidently states something false.** Cause: hallucination. Fix: [VERIFY] markers; source-grounded prompts; human review.

**Symptom: AI outputs in the wrong voice.** Cause: style guide not injected. Fix: prompt template that always includes the style guide excerpt.

**Symptom: AI uses non-glossary terminology.** Cause: glossary not injected, or the glossary is not enforced in post-processing. Fix: both.

**Symptom: RAG search returns confident answers from outdated chunks.** Cause: vector store not refreshed. Fix: scheduled re-index on docs changes; chunk metadata includes last-updated dates.

**Symptom: AI drafts cost more than they save.** Cause: the use case is wrong — perhaps the doc is small enough that human time on first draft is shorter than human time reviewing AI draft. Fix: measure per-use-case and prune the unprofitable.

**Symptom: Writers stop reading AI output carefully because most of it is fine.** Cause: complacency. Fix: random spot-checks; structured review checklists; periodic "find the planted error" exercises.

**Symptom: AI introduces silent style drift across hundreds of pages.** Cause: prompt change not caught. Fix: prompts are versioned; output samples are reviewed when prompts change.

## 14. Roadmap

The next twelve to twenty-four months of AI-in-docs investment, in rough priority order:

**Q3 2026.** Full RAG search rollout with personalisation (the assistant remembers the user's tenant context, role, and integration history).

**Q4 2026.** Auto-generated changelogs from PR streams with human approval gate.

**Q1 2027.** Auto-detected runbook gaps from incident post-mortems.

**Q2 2027.** AI-driven docs prioritisation: integrate metrics, tickets, partner feedback into a single backlog the AI ranks weekly.

**Q3 2027.** Conversational tutorial mode: the docs site offers guided walk-throughs where the AI asks the user about their goal and produces a customised tutorial path.

**Q4 2027.** Internal "docs-aware coding assistant" integrated with the engineering IDE — the assistant knows what is documented and what is not, and prompts engineers to document new features as they code.

## 15. Use Cases

**Use Case 1 — A new endpoint is shipped; AI drafts the how-to.** Engineer ships endpoint with OpenAPI update. AI generates first-draft how-to within minutes. Writer reviews, refines, adds screenshots, merges. End-to-end: two hours instead of a day.

**Use Case 2 — Nightly freshness scan flags 15 stale pages.** Writer triages: 8 are genuinely stale and queued for update; 5 are false positives; 2 are stale-but-low-priority and deferred.

**Use Case 3 — Customer asks a question via "Ask AI".** RAG retrieves three relevant chunks; AI synthesises an answer with citations; customer marks helpful. No support ticket created. Cost: SAR 0.04.

**Use Case 4 — Quarterly content audit using AI clustering.** AI clusters all docs by topic and identifies five clusters with overlapping content. Writer reviews; decides to consolidate two clusters, leaving three pages where there were seven. Maintenance burden drops.

**Use Case 5 — A new translator joins.** AI assistant briefs them on the glossary, the style guide, and previous translation patterns. They are productive in week one rather than week four.

## 16. Related Topics

- `01_documentation_as_code.md` — AI services integrated with CI
- `05_documentation_metrics.md` — AI use of metrics signals
- `06_translation_localization_of_docs.md` — AI in the translation pipeline
- `theme_04_aiml_ops_governance/` — broader AI governance
- `theme_05_customer_lifecycle/` — AI-deflected support tickets

## 17. Sources

- Anthropic Claude documentation: https://docs.anthropic.com
- OpenAI documentation: https://platform.openai.com/docs
- Voyage AI: https://docs.voyageai.com
- Cohere Rerank: https://docs.cohere.com/docs/reranking
- "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" — Lewis et al., 2020.
- pgvector documentation: https://github.com/pgvector/pgvector
- LangChain and LlamaIndex framework documentation (architectural reference).
- Cloudflare AI docs platform (case study).
- Stripe's "Stripe Docs AI" (case study, 2024).

## 18. Audiences

- Technical writers (primary)
- Knowledge engineers
- AI engineers
- CTO
- Head of Customer Success
- Head of Documentation
- Acquirer technical diligence reviewers
