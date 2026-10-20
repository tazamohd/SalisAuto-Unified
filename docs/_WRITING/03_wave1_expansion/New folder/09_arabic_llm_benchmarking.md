# Arabic LLM Benchmarking

## Executive Summary

SalisAuto's home market is Saudi Arabia, its customers speak Arabic with strong Gulf dialect features, and its technicians switch between English (for OEM terminology) and Arabic (for customer communication) within a single sentence. The default assumption — that GPT-4o handles Arabic well enough — is mostly true but expensive and not always best on dialect. This document is the production benchmark of Arabic LLMs for SalisAuto's chatbot, voice, and assistant surfaces: Falcon (TII), ALLaM (SDAIA / Saudi national model), AceGPT (KAUST), JAIS (Inception/G42), and GPT-4o as the incumbent baseline. The benchmark covers MSA accuracy, Gulf-dialect handling, code-switching (Arabic-English mixing), domain-specific terminology, latency, cost, and data-residency. The takeaway is a tiered strategy: GPT-4o for the highest-stakes Staff Assistant and complex agentic flows; ALLaM for cost-sensitive high-volume Arabic chatbot intents; AceGPT for short-form dialect tasks; with explicit fallback rules between them.

## Table of Contents

1. Why Arabic LLM Selection Matters at SalisAuto
2. Candidate Models Overview
3. The SalisAuto Arabic Eval Suite
4. Benchmark Results
5. Cost and Latency Comparison
6. Hybrid Routing Strategy
7. Data Residency and Sovereignty Considerations
8. Roles and Workflow
9. Practical Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Arabic LLM Selection Matters at SalisAuto

A naive Arabic deployment treats Arabic as a single language and uses whatever model the platform defaults to. That works for short generic queries and fails on three predictable surfaces.

**Dialect.** A customer in Riyadh writes "تخويش في الكفر الأمامي" (a Gulf-dialect way of describing a rubbing noise from a front tyre). Standard MSA training cannot reliably parse تخويش. Models trained or fine-tuned on Gulf data handle it; the rest fall back to generic terms and lose the intent.

**Code-switching.** A technician asks the Staff Assistant: "ايش العزم الصحيح لـ caliper bolt على Highlander 2022؟" — a single sentence mixing Arabic, English technical terms, and an OEM model name. Models that aggressively normalise Arabic input often mishandle the embedded English.

**Domain terminology.** Workshop Arabic has loanwords (كاليبر, ديسك, بيرنق) that vary in spelling. A model that has not seen these in training will route them to plausible but wrong intents. The Arabic eval suite catches this slice deliberately.

The cost dimension also matters. GPT-4o handles all three of the above slices well but at the API rate. For the high-volume customer chatbot, a 5-7× cost reduction per query is achievable with a regional model if quality holds — and the question of *whether* it holds is exactly what this benchmark answers.

## 2. Candidate Models Overview

### 2.1 Falcon (TII, UAE)

Falcon-180B and Falcon-40B (open weights) from the Technology Innovation Institute. Strong general Arabic, MSA-leaning, with some Gulf data in training. Useful as a self-hosted baseline. Falcon Mamba and Falcon 3 family released after the initial benchmark improved Arabic handling further. Deployment requires GPU infrastructure (A100×2 for 40B inference at reasonable latency).

### 2.2 ALLaM (SDAIA, Saudi Arabia)

The Saudi national model. Trained with explicit Saudi-domain data, strong on regulatory Arabic, government Arabic, and increasingly on commercial domains. Available via API through SDAIA partners with KSA data residency guarantees. The political tailwind is meaningful — selecting a national model for a Saudi business has procurement and sovereignty implications beyond pure accuracy.

### 2.3 AceGPT (KAUST)

A series of Arabic-tuned LLaMA derivatives from KAUST. AceGPT-13B and AceGPT-70B are open-weight and strong on short-form dialect tasks. Less consolidated than ALLaM but useful for self-hosted deployments where API cost is the binding constraint.

### 2.4 JAIS (Inception / G42, UAE)

JAIS-30B and JAIS-13B from Inception and G42. Trained from scratch on a large Arabic corpus rather than fine-tuned from a base model — which shows in Arabic-first task quality. Available via API and as open weights. Strong general-purpose Arabic with reasonable English capability.

### 2.5 GPT-4o (OpenAI, baseline)

The incumbent. Excellent general performance, including Arabic. Cost is the issue at high volume, not quality. Used as the baseline that other models are compared against; any model that materially regresses against GPT-4o on a SalisAuto-relevant slice is not used for that slice.

### 2.6 Claude 3.5 Sonnet (Anthropic, secondary baseline)

Included for completeness as the second-best foreign baseline. Strong Arabic with particularly clean English-Arabic code-switching. Used in some SalisAuto agentic flows already; benchmarked here for completeness.

## 3. The SalisAuto Arabic Eval Suite

The suite is the proprietary measurement instrument. It has 1,800 items grouped into eight slices.

```
Slice                                     Items     What it measures
-----                                     -----     ----------------
MSA workshop Q&A                          240       formal-Arabic technical answers
Gulf dialect customer chat                280       conversational intent recognition
Code-switching (Arabic + English)         220       mixed-language handling
Domain terminology (loanwords)            180       spelling-variant tolerance
Voice-to-text post-correction             200       transcription cleanup
Citation-bearing RAG answers (Arabic)     220       grounding in Arabic source chunks
Refusal and safety (Arabic)               220       refusing pricing, medical, legal
Customer-tone politeness (Arabic)         240       cultural politeness markers (تكرّم, الله يعطيك العافية)
```

Each item has a curated gold response, a set of acceptable alternatives, and a hallucination negative set. Scoring is a hybrid of automated metrics (BLEU-4 for short tasks, ROUGE-L for long, exact-match for intent labels) and an LLM-judge using a stronger model (currently GPT-4o or Claude 3.5 Opus) prompted with a domain-specific rubric. The LLM-judge agreement against a human-master-tech sample is 0.87 — high enough to use as the primary metric with sampled human spot-checks.

### 3.1 Eval Set Governance

The eval set is owned by AI/ML in partnership with a master service advisor (for customer slices) and a master tech (for workshop slices). Items are refreshed quarterly. Production failure modes are added monthly through the human-review queue (Document 07 covers the queue mechanics).

## 4. Benchmark Results

The headline table — relative performance against the SalisAuto eval suite, normalised so GPT-4o = 1.00 per slice.

| Slice | GPT-4o | Claude 3.5 Sonnet | ALLaM | JAIS-30B | AceGPT-70B | Falcon-180B |
|---|---|---|---|---|---|---|
| MSA workshop Q&A | 1.00 | 0.97 | 0.92 | 0.89 | 0.84 | 0.81 |
| Gulf dialect customer chat | 1.00 | 0.94 | 0.96 | 0.88 | 0.91 | 0.79 |
| Code-switching | 1.00 | 0.99 | 0.83 | 0.81 | 0.78 | 0.71 |
| Domain terminology | 1.00 | 0.95 | 0.94 | 0.87 | 0.86 | 0.79 |
| Voice-to-text post-correction | 1.00 | 0.96 | 0.93 | 0.88 | 0.85 | 0.78 |
| Citation-bearing RAG (Arabic) | 1.00 | 0.98 | 0.88 | 0.82 | 0.79 | 0.73 |
| Refusal and safety | 1.00 | 0.99 | 0.95 | 0.86 | 0.83 | 0.80 |
| Customer-tone politeness | 1.00 | 0.96 | 0.98 | 0.91 | 0.89 | 0.82 |
| **Average** | **1.00** | **0.97** | **0.92** | **0.87** | **0.84** | **0.78** |

### 4.1 Findings, Slice by Slice

ALLaM ties or beats GPT-4o on Gulf dialect and on customer-tone politeness. This is the result of training data: ALLaM has seen the language patterns Saudi customers actually use. JAIS is competitive on dialect and politeness but less consistent on terminology. AceGPT does well on dialect for its size but is noticeably weaker on code-switching, which is a common SalisAuto pattern. Falcon-180B is the weakest of the open-weight Arabic-leaning models on this domain-specific suite, though it remains a strong general-purpose Arabic model.

Code-switching is where the foreign frontier models (GPT-4o, Claude 3.5) extend their lead — they handle English technical terms embedded in Arabic far more naturally because their training includes more multilingual code-mixed data.

RAG with Arabic citations is also a slice where the frontier models lead more strongly. The regional models can read the chunks but are less disciplined about citation markers, in part because their instruction tuning was less RAG-focused.

## 5. Cost and Latency Comparison

### 5.1 Cost per 1K Tokens

| Model | Input $/1K | Output $/1K | Notes |
|---|---|---|---|
| GPT-4o | 0.0025 | 0.010 | API |
| Claude 3.5 Sonnet | 0.003 | 0.015 | API |
| ALLaM (API) | 0.0005 | 0.0015 | regional API |
| JAIS-30B (API) | 0.0006 | 0.0018 | regional API |
| AceGPT-70B (self-host) | 0.0003* | 0.0003* | amortised GPU cost |
| Falcon-180B (self-host) | 0.0006* | 0.0006* | amortised GPU cost |

(*) self-host costs include amortised hardware and operations at SalisAuto's projected utilisation.

### 5.2 Latency p95 (Time-to-First-Token + Average Output)

| Model | TTFT p95 | Full-answer p95 |
|---|---|---|
| GPT-4o | 620 ms | 2,500 ms |
| Claude 3.5 Sonnet | 580 ms | 2,400 ms |
| ALLaM (API) | 720 ms | 2,800 ms |
| JAIS-30B (API) | 690 ms | 2,700 ms |
| AceGPT-70B (self-host) | 540 ms | 2,300 ms |
| Falcon-180B (self-host) | 880 ms | 3,400 ms |

### 5.3 Headline Cost Implication

If 60% of the customer chatbot volume can move from GPT-4o to ALLaM without dropping the intent-resolution benchmark, the annualised savings at projected volume is approximately $58K. The routing strategy below describes how that move is structured without exposing the customer to quality regressions.

## 6. Hybrid Routing Strategy

The benchmark conclusion is *not* "pick one model." It is "route by surface and slice." Three principles drive routing.

**Principle 1 — Match model to task.** Use the cheapest model that meets the quality bar for the specific slice.

**Principle 2 — Fail safely upward.** If the primary model is uncertain, escalate to a stronger model rather than ship a bad answer.

**Principle 3 — Observe quality continuously.** The routing decisions are not static. Monthly review of per-route quality determines whether routes need to change.

### 6.1 Route Map

```
Surface                          Primary           Fallback         Why
-------                          -------           --------         ---
Staff Assistant (RAG)            GPT-4o            Claude 3.5       quality non-negotiable
Customer Chatbot — common intents ALLaM            GPT-4o           cost; dialect quality is high
Customer Chatbot — edge intents   GPT-4o            -                fallback already
Voice transcription post-correct  ALLaM            GPT-4o           cost; dialect quality is high
Service Advisor Agent             Claude 3.5       GPT-4o           agentic tool-use quality
Inventory Ordering Agent          GPT-4o            -                tool-use quality
Diagnostic Triage Agent           Claude 3.5       GPT-4o           reasoning depth
Internal data-prep tasks          AceGPT (self)    ALLaM            cost; bulk batch
```

### 6.2 Routing Logic

The router runs in the API gateway. It uses a small classifier to score the incoming query for (a) likely complexity, (b) safety-critical category match, and (c) detected language mix. The score selects a route. If the primary model returns a low-confidence answer (per Document 07's confidence scoring), the router escalates to the fallback.

### 6.3 Observability of the Router

Every routed request is logged with the route taken, the primary model's confidence, whether escalation happened, and the final outcome. A monthly dashboard reviews per-route quality and per-route cost. Routes are adjusted if quality drifts.

## 7. Data Residency and Sovereignty Considerations

For Saudi enterprise customers, where the inference happens matters as much as how well it performs.

**GPT-4o** runs in OpenAI's hosted infrastructure. Microsoft Azure OpenAI offers Riyadh region access for some Saudi customers, but availability varies by SKU.

**Claude 3.5** runs in Anthropic's hosted infrastructure, primarily US-based. Bedrock's regional availability is broader but does not yet include KSA at the time of writing.

**ALLaM** is the explicit data-residency option for KSA. It is the strongest sovereignty story among the candidates. For tenants whose procurement or compliance requirements demand in-kingdom inference, ALLaM is the answer regardless of marginal quality differences on other slices.

**JAIS** is offered through G42 with UAE residency. Good for GCC tenants, less compelling for KSA-strict tenants.

**AceGPT, Falcon (self-hosted)** can be run on SalisAuto's own infrastructure in any region, including KSA. The cost-vs-control tradeoff is real: self-hosting eliminates third-party data exposure but requires the GPU footprint and the SRE discipline.

### 7.1 Tenant-Choice Policy

SalisAuto's pricing tiers (Document 04) include a "sovereignty-preferred" option for Enterprise tenants that pins inference to KSA-resident models (ALLaM primary, self-hosted secondary). The policy is opt-in at contract time and surfaces in the AI Settings UI.

## 8. Roles and Workflow

| Activity | R | A | C | I |
|---|---|---|---|---|
| Eval suite ownership | AI/ML Specialist + Master techs | Head of AI | Domain | Eng |
| Quarterly benchmark refresh | AI/ML Specialist | Head of AI | All | Exec |
| Model selection decisions | Head of AI | CTO | FinOps, Legal | All |
| Router rules ownership | MLE | Head of AI | Product | Eng |
| Sovereignty tenant policy | Head of AI + Legal | CTO | Sales | Exec |
| Vendor relationship (OpenAI, Anthropic, SDAIA, G42, KAUST) | Head of AI | CTO | Procurement | Exec |
| Self-host operations | SRE | Head of Eng | MLE | All |
| Cost monitoring | FinOps + MLE | Head of AI | Exec | All |

## 9. Practical Use Cases

### Use Case 1 — Cost-Sensitive Customer Chatbot Migration

The customer chatbot, previously running on GPT-4o for all volume, is routed through the new classifier. Routine intents (booking, status, FAQs) — about 64% of volume — route to ALLaM. The remaining 36% route to GPT-4o. Quality on the routed slices is measured for two weeks; intent-resolution holds within 0.6pp of the GPT-4o-only baseline, comfortably within the SLO. Annual saving: ~$54K. Customers notice nothing.

### Use Case 2 — Sovereignty Enterprise Tenant

A government-adjacent Saudi enterprise tenant requires in-kingdom inference for all customer-facing AI. The router is configured for this tenant to use ALLaM primary, self-hosted AceGPT fallback. GPT-4o is excluded from this tenant's routing. The eval suite is re-run on the tenant-specific route to confirm quality. Quality on the customer-facing slices is within 1.5pp of the global benchmark. The tenant gets the AI features they need; the sovereignty story is intact.

### Use Case 3 — Staff Assistant Stays on Frontier

The Staff Assistant — which technicians lean on for torque specs and procedures — stays on GPT-4o with Claude 3.5 as fallback. The cost is justified because quality on technical Arabic-English code-switching matters more than the ~$0.018/query saving. The route remains under review; if ALLaM closes the code-switching gap in a future release, the route can be reconsidered.

## 10. Related Topics

- Document 01 (Embeddings Architecture) — Arabic embeddings cover the retrieval side; this covers generation.
- Document 02 (RAG for Staff Assistant) — the surface that stays on GPT-4o.
- Document 04 (AI Pricing Strategy) — the cost levers this benchmark unlocks.
- Document 05 (Evaluation Harness) — the harness this benchmark plugs into.
- Document 07 (Hallucination Detection) — confidence-based escalation is the safety net for cheaper-model routing.

## 11. Sources

- Falcon model cards — TII.
- ALLaM technical overview — SDAIA public materials.
- AceGPT paper — Huang et al, KAUST, 2023.
- JAIS technical report — Inception/G42, 2023.
- "Arabic Language Understanding with BERT-style and LLM Evaluations" — public benchmarks (ALUE, ORCA).
- Internal: `arabic_eval_suite_v3.json`, `model_router_rules.yaml`, `tenant_sovereignty_policy.md`.

## 12. Audiences

- AI/ML Specialists — primary owners.
- Master Service Advisors and Master Techs — eval suite design partners.
- Head of AI / CTO — model selection and vendor relationships.
- Legal — sovereignty and procurement.
- FinOps — cost modelling.
- Sales and CS — sovereignty tenant positioning.
- SRE — self-host operations.
- Product — router UX and tenant settings.
