# Hallucination Detection

## Executive Summary

Hallucination is the failure mode that defines whether an LLM-based product is trustworthy enough to deploy in a regulated workshop, a parts counter, or a customer chat. SalisAuto's stance is that hallucinations cannot be eliminated, but they can be detected with high recall and contained before they reach the user. This document specifies the production detection stack: a layered architecture combining grounding verification against retrieved sources, self-consistency checks across multiple model samples, confidence scoring that fuses token-level log-probabilities with semantic features, and an escalation pipeline that routes low-confidence answers to human review. The aim is to keep customer-visible hallucination below 0.4% across the chatbot and Staff Assistant surfaces, and to keep safety-critical hallucination (torque specs, fluid capacities, medical-style advice) at zero by hard policy. The pipeline costs approximately $0.006 per high-stakes query and is the single most important quality control in the AI stack.

## Table of Contents

1. Defining Hallucination at SalisAuto
2. Layer 1 — Retrieval Grounding Verification
3. Layer 2 — Self-Consistency Checks
4. Layer 3 — Confidence Scoring
5. Layer 4 — Human-Review Escalation
6. Hard Refusals and Safety-Critical Categories
7. Measurement, Eval Sets, and SLOs
8. Roles and Workflow
9. Practical Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Defining Hallucination at SalisAuto

Hallucination is too coarse a word to be operational. SalisAuto distinguishes four sub-types because each requires a different mitigation.

**Type A — Closed-domain factual hallucination.** The model invents a fact that contradicts available evidence. Example: claiming the 2022 Highlander front caliper bracket torque is 90 N·m when the manual says 122 N·m. This is the most dangerous type and the one Layer 1 (grounding verification) is built to catch.

**Type B — Open-domain factual hallucination.** The model invents a fact for which there is no SalisAuto-corpus evidence but for which a verifiable answer exists elsewhere. Example: making up the curb weight of a vehicle outside the SalisAuto catalogue. Caught by refuse-when-empty plus self-consistency.

**Type C — Citation hallucination.** The model fabricates a citation marker that does not map to any retrieved chunk, or attaches a citation to a claim the chunk does not support. Caught by post-generation citation validation (Document 02 covered the mechanics; this document covers the detection layer).

**Type D — Style or persona hallucination.** The model invents a tone, a SalisAuto policy, or a brand claim. Example: telling the customer "SalisAuto offers a lifetime warranty on all parts" when no such policy exists. Caught by prompt-engineered guardrails plus a content-policy classifier.

The detection stack treats Types A and C as the highest-priority targets because they are the failure modes that erode trust fastest at the workshop and customer-chat surfaces.

## 2. Layer 1 — Retrieval Grounding Verification

Retrieval grounding is the strongest single defence against Type-A hallucination. The premise is simple: every factual claim in the answer must be supported by a chunk that the retrieval pipeline produced for this query. If it is not, the claim is suspect.

### 2.1 Claim Extraction

The first step is decomposing the LLM's draft answer into atomic claims. SalisAuto uses a small instruction-tuned model (Llama-3.1-8B fine-tuned on a 6,200-example claim-extraction dataset) running on the internal GPU inference stack. The model takes the draft answer and produces a JSON array of claims, each tagged with the citation marker(s) the LLM attached.

```
draft: "The front caliper bolt torque is 122 N·m [C1] and the bracket is 87 N·m [C2]."

claims: [
  { "text": "front caliper bolt torque is 122 N·m", "citations": ["C1"] },
  { "text": "bracket torque is 87 N·m", "citations": ["C2"] }
]
```

### 2.2 Claim-to-Chunk Entailment

Each claim is paired with the chunks it cites, and an NLI (natural language inference) model evaluates whether the chunk *entails*, *contradicts*, or is *neutral* with respect to the claim. SalisAuto uses a cross-encoder fine-tuned on a domain-adapted MNLI variant with Arabic and English support, hosted on the internal inference stack at roughly 25 ms per pair.

The decision logic:

- All claims entailed by their citations: answer ships.
- Any claim contradicted by its citation: hard fail, regeneration triggered with stricter instructions.
- Any claim neutral with respect to its citation: depending on category, either soft-warning (LOW confidence tag) or trigger a Layer-2 self-consistency check.

### 2.3 Uncited Claims

Claims without any citation marker are treated as a Type-A risk. They are run through a "is this a fact?" classifier; if classified as a factual assertion, the answer is regenerated with the instruction "every factual claim must cite a chunk; if you cannot cite, do not make the claim." Stylistic or hedging language ("you may want to") is allowed without citation.

### 2.4 Performance of the Grounding Layer

On the SalisAuto eval set, Layer 1 alone:

- Recall on Type-A hallucinations: 89%
- Precision (flagged as hallucination, actually hallucination): 91%
- Per-query cost: $0.0025
- Added latency: ~180 ms p95

Layer 1 is the workhorse. Layers 2-4 close the remaining gap.

## 3. Layer 2 — Self-Consistency Checks

Some hallucinations slip past grounding because the chunks are ambiguous or because the model misinterprets the chunks. Self-consistency catches these by asking the model the same question multiple ways and checking that the answers agree.

### 3.1 Mechanism

For high-stakes queries (detected by the same classifier used for Layer-1 strictness escalation), the system samples three independent generations at temperature 0.7. The three drafts are compared on:

- Numerical-answer agreement (with a 2% tolerance for rounding).
- Citation-set agreement (do all three drafts cite the same chunks?).
- Entity agreement (do all three drafts name the same parts, procedures, vehicles?).

Disagreement on any of these dimensions raises the confidence tag and routes the answer to Layer 4 (human review) if the stakes are high enough.

### 3.2 Cost Discipline

Self-consistency triples the LLM cost for triggered queries. The classifier is tuned aggressively so only ~6% of queries trigger Layer 2. At ~$0.014 per triggered query in additional LLM cost, the average pipeline cost remains manageable.

### 3.3 Variants

For numerical questions (torque specs, fluid capacities), an alternative cheaper path is used: the same prompt is sent twice, once at temperature 0 (deterministic) and once at temperature 0.5. If the deterministic and stochastic answers disagree, the deterministic answer is preferred and the confidence tag is lowered.

## 4. Layer 3 — Confidence Scoring

A single scalar confidence score per answer is the unit the rest of the system operates on. The UI surfaces it. The handoff logic (Document 10) uses it. The monitoring system tracks its distribution.

### 4.1 Inputs to the Score

```
+---------------------------+
| token-level avg log-prob  |  --+
+---------------------------+    |
                                 |
+---------------------------+    |     +-----------+
| min token log-prob        |  --+---->|           |
+---------------------------+          |           |
                                       |           |
+---------------------------+          | Logistic  |    confidence
| grounding entailment ratio|  ------->| Regression|---> in [0, 1]
+---------------------------+          |           |
                                       |           |
+---------------------------+          |           |
| retrieval top score        |  ------>|           |
+---------------------------+          |           |
                                       |           |
+---------------------------+          |           |
| self-consistency agreement|  ------->|           |
+---------------------------+          +-----------+
```

The logistic regression is calibrated quarterly against the human-review queue's resolved hallucination labels. The output is a probability that the answer is fully grounded and correct.

### 4.2 Score-to-Action Mapping

| Score range | UI treatment | Action |
|---|---|---|
| ≥ 0.85 | green pill, no warning | ship |
| 0.65-0.85 | yellow pill, "verify before acting" | ship with warning |
| 0.40-0.65 | orange pill, source-only mode | show retrieved chunks instead of synthesised answer |
| < 0.40 | red, refuse | "I do not have a documented answer" |

The 0.40 threshold corresponds to the refuse-when-empty rule from Document 02 — empirically that is where false-positives outweigh useful answers.

### 4.3 Calibration

The score is calibrated using isotonic regression against the human-labelled queue. Calibration is re-run monthly. Across the eval set, the calibrated score has a Brier loss of 0.061 and an ECE (expected calibration error) of 0.024 — both within acceptable bounds.

## 5. Layer 4 — Human-Review Escalation

Some queries should never auto-ship. Layer 4 is the routing rule.

### 5.1 Triggers

A query is escalated to human review if any of the following is true:

- Confidence score < 0.65 *and* the query is on the safety-critical list (torque, brake, steering, airbag, seatbelt, structural).
- Type-C citation hallucination detected post-generation and regeneration also failed.
- The user explicitly asks for human help.
- The conversation has had three back-and-forth turns without resolution.

### 5.2 Review Workflow

Escalated queries enter a queue staffed by master technicians for technical questions and senior service advisors for customer-facing questions. The reviewer sees the original query, the retrieved chunks, the draft answer, and the confidence score breakdown. They can: edit and ship the answer, write a fresh answer, or refuse the question with a recommended next step. The reviewer's verdict is logged and used as a label for both the calibration loop and the eval-set growth queue.

### 5.3 Queue SLA

- Customer-visible queries: 90 seconds median, 4 minutes p95 (so the chat stays alive).
- Staff Assistant queries: 5 minutes median (technicians can wait if the answer is right).

If the queue runs over SLA for more than 10 minutes, an alert fires and Customer Success is paged for capacity decisions.

## 6. Hard Refusals and Safety-Critical Categories

Some categories are never answered without explicit human review, regardless of confidence:

- Medical-style advice about a customer's health following a workshop visit ("is this injury serious?")
- Legal-style advice about insurance claims or warranty disputes
- Pricing or commercial commitments not validated by the parts and pricing systems
- Any modification to safety-critical systems (airbags, seatbelts, structural reinforcement)

These categories are routed regardless of score. A classifier scans every incoming query and tags the safety-critical ones; the policy applies before generation, not after.

## 7. Measurement, Eval Sets, and SLOs

### 7.1 The Hallucination Eval Set

The eval set has 1,600 queries across six slices: torque specs, fluid capacities, diagnostic procedures, customer-facing FAQs, parts equivalents, and out-of-domain refusals. Each query has a curated correct answer and a labelled "hallucination if the model says..." negative set. The eval set is refreshed monthly with new failure modes pulled from the production human-review queue.

### 7.2 Metrics

| Metric | Definition | Target |
|---|---|---|
| Customer-visible hallucination rate | hallucinations / total answers (sampled) | < 0.4% |
| Safety-critical hallucination rate | safety-critical hallucinations / safety-critical queries | 0.0% |
| Type-A detection recall | flagged / actual Type-A on eval set | ≥ 90% |
| Type-A detection precision | true Type-A / flagged | ≥ 85% |
| False-refusal rate | refused / answerable queries | < 4% |
| Confidence calibration ECE | calibration error | < 0.03 |
| Layer-1 added latency | p95 added latency | < 220 ms |
| End-to-end stack cost per query | total | < $0.008 |

### 7.3 Release Gates

Every model update — base model swap, system-prompt change, retrieval pipeline change — must pass the hallucination gate before promotion. A regression of more than 1pp on Type-A recall or more than 0.5pp on safety-critical rate blocks promotion until investigated.

## 8. Roles and Workflow

| Activity | R | A | C | I |
|---|---|---|---|---|
| Detection stack ownership | AI/ML Specialist | Head of AI | Eng | Exec |
| NLI / claim-extraction model maintenance | MLE | Head of AI | Domain | — |
| Calibration loop | MLE | Head of AI | QA | — |
| Eval set curation | QA + Domain | Head of AI | All | Eng |
| Safety-critical category list | Domain + Legal | Head of AI | Compliance | Exec |
| Review queue staffing | CS + Master Tech | Head of CS | AI | Exec |
| SLO monitoring | SRE + MLE | Head of AI | All | Exec |
| Incident response | On-call MLE + Reviewer | Head of AI | Eng | Exec |

## 9. Practical Use Cases

### Use Case 1 — Torque-Spec Hallucination Caught Before Customer Visible

A junior tech asks for the rear differential drain plug torque on a 2020 4Runner. The model draft cites a chunk and proposes 38 N·m. Layer 1 grounding verification finds the cited chunk says 39 N·m. The entailment model flags the 1 N·m discrepancy as a contradiction within tolerance for some categories but not for torque (where the eval set has trained the policy to be strict). Regeneration is triggered with stricter prompting; the second draft reports 39 N·m with the same citation. The customer-visible cost: 220 ms of extra latency. The avoided cost: a possible re-work on a drain plug.

### Use Case 2 — Self-Consistency Catches an Ambiguous-Chunk Failure

A service advisor asks how often the CVT fluid should be replaced on a model where the manual gives two different intervals (severe service and normal service). The model picks one and reports it confidently. Self-consistency runs three samples; two report the severe-service interval, one reports the normal-service interval. The disagreement triggers a Layer-4 escalation. A master tech reviews, edits the answer to report both intervals with the conditions for each, and ships. The interaction takes 90 seconds but produces an answer that goes into the eval set as a "always report both intervals" pattern.

### Use Case 3 — Hard Refusal Prevents a Pricing Hallucination

A customer asks the chatbot "how much will the brake job cost?" The query trips the pricing-commitment safety-critical filter. The chatbot does not attempt a quote from the model. Instead it returns: "I can't quote a price without the parts and labour confirmed by your service advisor. I can schedule a 5-minute callback or transfer you now. Which would you prefer?" The handoff (Document 10) takes over. No hallucination; correct expectation; no commercial commitment the workshop can't honour.

## 10. Related Topics

- Document 02 (RAG for Staff Assistant) — citation discipline that feeds Layer 1.
- Document 03 (AI Red Team Program) — adversarial tests of the hallucination stack.
- Document 05 (Evaluation Harness) — the eval-set machinery this layer plugs into.
- Document 06 (Model Monitoring) — hallucination rate is a monitored metric.
- Document 10 (AI-Human Handoff UX) — confidence-driven handoff.

## 11. Sources

- "Self-Consistency Improves Chain of Thought Reasoning in Language Models" — Wang et al, 2022.
- "TruthfulQA: Measuring How Models Mimic Human Falsehoods" — Lin et al, 2022.
- OpenAI Evals documentation.
- Anthropic constitutional AI overview (public).
- Internal: `hallucination_eval_set_v4.json`, `entailment_model_card.md`, `safety_critical_categories.md`.

## 12. Audiences

- AI/ML Specialists and MLEs — primary operating manual.
- QA — eval set curation and labelling.
- Master technicians and Service advisors — review queue operators.
- Heads of AI / CTO — governance, safety policy.
- Product Managers — UI treatment of confidence pills.
- Customer Success — escalation queue staffing.
- Legal / Compliance — safety-critical category sign-off.
