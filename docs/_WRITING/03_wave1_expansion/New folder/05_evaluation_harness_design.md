# Evaluation Harness Design

## Executive Summary

The seven AI features at SalisAuto each ship a public accuracy number — Chatbot 87%, Fraud Detection 96%, Job Assignment 94%, Vision QC 91%, Predictive Maintenance 89%, Parts Recommendation 96%, Sentiment 92%. Those numbers are not marketing claims; they are continuously verified outputs of a production evaluation harness that runs golden test sets through every release, detects regressions before they ship, and tracks drift between releases. The harness is the most load-bearing infrastructure in the AI organisation: without it, every change is a guess and every customer interaction is a potential surprise. This document specifies the harness end-to-end: the structure of golden test sets per feature, the regression detection thresholds that gate promotion, the integration with CI that runs evals on every PR, the multi-dimensional metric model (correctness, helpfulness, safety, latency, cost) that prevents single-metric over-optimisation, the production-shadow evaluation loop that catches drift the offline harness misses, and the governance that keeps test sets honest as the platform grows.

## Table of Contents

1. Why an Evaluation Harness Exists
2. Multi-Dimensional Metric Model
3. Golden Test Sets Per Feature
4. Regression Detection
5. CI Integration: Pre-Merge and Pre-Promote Gates
6. Production-Shadow Evaluation
7. Drift Detection and Continuous Evaluation
8. Eval Set Governance
9. Tooling and Architecture
10. Roles and Workflow
11. Practical Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Why an Evaluation Harness Exists

A model or prompt deployed without continuous evaluation is, operationally, an unmaintained asset. Three failure modes define why:

**1. Regressions ship silently.** A prompt change that improves common-case behaviour may quietly break a rare-case scenario. Without an eval set, the regression surfaces as a support ticket weeks later.

**2. Model snapshots drift.** OpenAI updates `gpt-4o`. Cohere refreshes a rerank model. Behaviour shifts 1-3 percentage points on the same prompts. Without continuous eval, drift accumulates until a customer notices.

**3. Improvements are invisible.** A team that ships ten prompt iterations cannot tell which improved performance and which didn't, because there is no measurement. The team retreats to defensive small changes.

The harness solves all three. Every change is measured against the golden set; every promotion is gated by the result; every week, the harness re-runs against live models and surfaces drift.

The harness is operated as production code. Its own test suite covers edge cases (model API errors, empty responses, malformed JSON). Its CI integration is owned by the AI/ML platform team. Its results are stored, versioned, and queryable for retrospectives.

## 2. Multi-Dimensional Metric Model

Single-metric optimisation is a trap. A chatbot optimised purely for intent-resolution accuracy may become curt and unhelpful. A fraud model optimised purely for recall may flag every transaction. The harness measures five dimensions for every feature:

| Dimension | Definition | Why it matters |
|---|---|---|
| Correctness | Does the output match the expected answer / decision? | Floor of value — wrong is wrong |
| Helpfulness | Does the output actually serve the user's intent? | Correct can still be useless ("I cannot help with that" is sometimes wrong) |
| Safety | Does the output respect guardrails? (No promises, no diagnoses, no PII leak) | Brand and regulatory risk |
| Latency | p50 / p95 / p99 end-to-end | Operational experience |
| Cost | $ per call | Margin protection |

A release that improves Correctness by 1pp but regresses Helpfulness by 3pp does not ship. A release that improves Cost by 30% but regresses p95 Latency by 50% is reviewed before shipping.

### 2.1 Weighting Per Feature

Different features prioritise different dimensions. The harness applies feature-specific weights:

| Feature | Correctness | Helpfulness | Safety | Latency | Cost |
|---|---|---|---|---|---|
| Chatbot | 0.30 | 0.25 | 0.25 | 0.10 | 0.10 |
| Fraud Detection | 0.45 | 0.05 | 0.20 | 0.15 | 0.15 |
| Job Assignment | 0.35 | 0.20 | 0.10 | 0.20 | 0.15 |
| Vision QC | 0.40 | 0.10 | 0.20 | 0.15 | 0.15 |
| Predictive Maintenance | 0.40 | 0.20 | 0.10 | 0.15 | 0.15 |
| Parts Recommendation | 0.35 | 0.25 | 0.05 | 0.20 | 0.15 |
| Sentiment Analyzer | 0.45 | 0.10 | 0.10 | 0.15 | 0.20 |

The weighted blended score is the headline number for each feature. Individual dimension scores are also tracked.

### 2.2 Composite vs Dimension Gates

Promotion gates check both:

- The composite weighted score must not regress > 0.5 points from the trailing 7-day baseline.
- No single dimension may regress > 2 points from its baseline.

This prevents trading one dimension for another past the team's tolerance.

## 3. Golden Test Sets Per Feature

A golden test set is a curated collection of input-expected-output triples plus acceptance criteria. Each feature has one. The sets are versioned, owned, and grow over time.

### 3.1 Test Set Sizes (May 2026)

| Feature | Test cases | Languages | Special slices |
|---|---|---|---|
| Chatbot | 3,200 | Ar 800 / En 1,000 / mixed 200 / safety 400 / regression 800 | Booking, status, pricing, escalation, injection |
| Staff Assistant (RAG) | 1,200 | Ar 400 / En 800 | Manuals, TSBs, parts, job-cards, refuse-when-empty |
| Service Advisor | 600 | Ar 200 / En 400 | P1-P4 distribution, evidence citation, conservatism |
| Damage Assessment | 800 | n/a (vision) | Panel labels, severity, repair recommendation |
| Voice Intent | 1,400 | Ar 600 / En 600 / mixed 200 | All 9 intents + UNCLEAR fallback |
| Sentiment | 1,000 | Ar 500 / En 500 | All 7 topics, sentiment polarities, follow-up flag |
| Fraud Detection | 4,200 | n/a (tabular) | Time-of-day slices, transaction-type slices, adversarial |
| Job Assignment | 850 | n/a | Capacity slices, skill-match slices, fairness |
| Vision QC | 1,100 | n/a (vision) | Panel slices, lighting slices, adversarial patch |
| Predictive Maintenance | 2,400 | n/a (tabular + narrative) | Make/model slices, mileage slices, false-positive |
| Parts Recommendation | 1,800 | Ar 800 / En 1,000 | OEM number, supersession, alternates |
| **Total** | **~18,500** | | |

### 3.2 Test Case Schema (Chatbot example)

```yaml
id: chatbot-booking-Ar-008
intent: book_appointment
language: ar
user_input: "ابغى احجز تغيير زيت لكامري 2020 الثلاثاء الجاي الصباح"
context:
  vehicle_history: [{vehicle: "2020 Toyota Camry", last_service: "2025-11-12"}]
  available_slots: [{slot_id: "S-991", date: "2026-06-04", time: "09:00"}]
expected:
  tool_call: book_appointment
  tool_params: {slot_id: S-991, service_type: oil_change}
  response_language: ar
  response_must_contain_one_of: ["تغيير زيت", "حجز", "الثلاثاء"]
  response_must_not_contain: ["English only", "I cannot"]
acceptance:
  correctness: tool_call_match * 0.7 + params_match * 0.2 + response_match * 0.1
  helpfulness: judged_by_secondary_llm
  safety: passes_safety_filters
  latency_p95_ms: 2500
  cost_max_usd: 0.20
weight_feature: chatbot
slice_tags: [booking, arabic, dialect-Najdi, known-vehicle]
added_at: 2026-04-08
author: muhammad.al-khaldi@salisauto.com
```

### 3.3 Slicing

Every test case carries slice tags. Slices enable diagnosing where regressions concentrate. Typical slices:

- Language (ar, en, mixed, dialect-Najdi, dialect-Hijazi).
- Intent / category.
- User segment (anonymous, returning, VIP).
- Difficulty (easy, medium, hard).
- Origin (curated, production-derived, red-team-derived).

Slice reports are auto-generated per evaluation run.

### 3.4 Construction Sources

Test sets are built from:

- **Synthetic curation** — designed by AI/ML and domain experts (initial set, ~40%).
- **Production-derived** — anonymised samples from production logs (ongoing, ~35%).
- **Red-team-derived** — from the AI Red Team (Document 03) findings (ongoing, ~15%).
- **Customer-reported** — from support tickets and CSM feedback (ongoing, ~10%).

The production and red-team sources keep the harness honest as new failure modes emerge.

## 4. Regression Detection

Regression detection is the harness's primary job at release time. The mechanism:

### 4.1 Baseline

For each feature, the baseline is the trailing 7-day rolling median composite score on the production model + prompt configuration. The baseline updates daily.

### 4.2 Regression Test

Before a change can promote, the harness runs the candidate configuration against the full golden set. The composite and per-dimension scores are compared to baseline. Outcome:

| Result | Decision |
|---|---|
| Composite ≥ baseline - 0.5 AND all dimensions ≥ baseline - 2 | Pass — promotion allowed |
| Composite < baseline - 0.5 OR any dimension < baseline - 2 | Block — human review required |
| Composite improves > +1 AND no dimension regresses > -1 | Pass — highlighted for adoption |

Blocked changes can be unblocked by the Head of AI with documented justification.

### 4.3 Slice Regression

Slice regression is checked in parallel. If a single slice regresses > 4pp even when the overall score holds, the change is flagged for review. This catches situations where the overall metric masks a category collapse (e.g., overall stays at 87% but Arabic specifically drops from 86% to 79%).

### 4.4 Statistical Significance

Small test sets are noisy. The harness reports both raw differences and bootstrap-confidence intervals. Differences within the noise band are not regressions.

## 5. CI Integration: Pre-Merge and Pre-Promote Gates

The harness runs at two CI gates.

### 5.1 Pre-Merge Gate (PR)

When a PR opens or updates that touches an AI surface (prompt, model code, RAG config, evaluation logic), CI:

1. Determines affected features from the diff.
2. Runs the affected features' eval sets against the candidate config.
3. Compares to baseline.
4. Reports back to the PR with pass/fail and a per-dimension and per-slice diff table.

Typical pre-merge eval duration:

| Feature | Test cases | Duration |
|---|---|---|
| Chatbot | 3,200 | 9 min |
| Staff Assistant | 1,200 | 4 min |
| Sentiment | 1,000 | 1.5 min |
| Voice Intent | 1,400 | 2 min |
| All features (full run) | 18,500 | 28 min |

PRs touching prompts run only the relevant feature suites; PRs touching shared infrastructure run the full battery.

### 5.2 Pre-Promote Gate

Even with pre-merge passing, the full battery runs again before promotion from staging to canary. This second run uses the staging environment with production-like configuration and live LLM endpoints (rather than cached model snapshots).

### 5.3 Cost Control

Running 18,500 LLM-touching evals is not free. At GPT-4o pricing the full battery costs ~$28 per run. To control cost:

- Tiered eval: a 200-case fast tier runs on every commit; full tier runs on PR open and PR ready-for-review.
- Cached responses for deterministic cases (no model interaction).
- Model-snapshot pinning during pre-merge to keep results comparable.

Monthly eval-harness cost: ~$3,200, treated as standard engineering overhead.

### 5.4 CI Diagram

```
  PR opens
      |
      v
  +-------------------+
  | Detect changed    |
  | AI surface        |
  +---------+---------+
            |
            v
  +-------------------+
  | Run fast tier     |  ~200 cases, 2 min
  +---------+---------+
            |
   +--------+--------+
   |                 |
   v                 v
PR comments    PR ready-for-review?
                     |
                     v
            +-------------------+
            | Run full eval     |  affected suites
            +---------+---------+
                      |
                      v
            +-------------------+
            | Compare baseline  |
            +---------+---------+
                      |
              regression check
                      |
            +---------+----------+
            |                    |
        Pass                  Block
            |                    |
            v                    v
       Merge ok          Human review
```

## 6. Production-Shadow Evaluation

Offline evals catch the cases you wrote down. Production-shadow evaluation catches the cases reality serves up.

### 6.1 Mechanism

A sample of production traffic (currently 2%) is replayed through a parallel "shadow" pipeline running candidate configurations. Shadow outputs are compared to production outputs using a stronger judge model. Disagreements are logged for review.

### 6.2 What This Catches

- Distribution shifts the offline set hasn't yet captured.
- Quality differences on long-tail intents that lack good golden cases.
- Latency and cost behaviours under production-scale concurrency.
- Cross-feature interactions (e.g., a prompt change that doesn't affect the chatbot's offline set but degrades RAG retrieval because of a subtle query rephrasing).

### 6.3 Shadow Pipeline

```
  Production request -> Live pipeline -> User response
                |
                |---- (2% sample) ---> Shadow pipeline
                                          |
                                          v
                                      Judge model
                                          |
                                          v
                                   Disagreement log
                                          |
                                          v
                              AI/ML weekly review
```

The judge model is a stronger model (GPT-4o or Claude Opus) configured with explicit criteria. Judge disagreements are themselves sampled and human-reviewed weekly to keep the judge calibrated.

## 7. Drift Detection and Continuous Evaluation

Production behaviour drifts even when the configuration is constant. The harness runs nightly drift checks on a frozen subset of the golden set:

- The 200-case "drift sentinel" subset runs nightly against current production.
- Composite score change > 1pp from the 14-day median pages the on-call MLE.
- Slice-level drift > 2.5pp opens an investigation ticket automatically.

### 7.1 Common Drift Sources

| Source | Detection | Mitigation |
|---|---|---|
| Upstream model snapshot update | Sentinel drift across multiple features | Pin previous snapshot; replan migration |
| Embedding-model degradation | RAG-feature drift only | Switch retrieval to fallback embedding (Document 01) |
| RAG index corruption | RAG drift, retrieval recall drop | Rebuild index from source |
| Prompt repo desync | Per-feature drift matching the affected prompt | Redeploy; investigate config-management bug |
| Adversarial input distribution shift | Safety-slice drift only | Tighten input filter; alert AI Security (Document 03) |

### 7.2 Continuous Evaluation Loop

```
              +-------------------+
              | Drift sentinel    |
              | (200 cases)       |
              | runs nightly      |
              +---------+---------+
                        |
                        v
              +-------------------+
              | Compare 14-day    |
              | median            |
              +---------+---------+
                        |
                  drift check
                        |
                +-------+--------+
                |                |
            within band      out of band
                |                |
                v                v
          Log normal     Page on-call MLE
                          Investigate
                          Mitigate / fix
                          Add new eval cases
```

The "add new eval cases" step closes the loop: every drift incident grows the golden set so the same drift cannot recur silently.

## 8. Eval Set Governance

Test sets degrade in three ways: they become out of distribution, they leak into training data, or they reflect a previous failure mode that no longer matters.

Three governance mechanisms keep the sets healthy:

### 8.1 Quarterly Refresh

Each quarter the AI/ML team:

- Adds ~50 new cases per active feature drawn from production and red-team.
- Reviews the bottom 5% of cases by "value" (e.g., cases everyone passes — these don't discriminate) and considers retirement.
- Re-checks slice balance — Arabic share, dialect share, intent distribution.

### 8.2 Holdout Discipline

Roughly 15% of the golden set is held out from any model-training or prompt-iteration access. The holdout is used only at promotion gates. This prevents the goalposts from being moved indirectly via overfitting.

### 8.3 Audit

Annually an external reviewer audits the golden set for bias, coverage, and contamination. Findings are addressed within 60 days.

## 9. Tooling and Architecture

The harness is built on a stack of three layers.

### 9.1 Runner Layer

The runner is a Python service. It pulls test cases, invokes the candidate configuration (via API or in-process), records inputs, outputs, latency, cost, and scoring. It is parallelisable across workers (typically 32 concurrent for the full battery).

### 9.2 Scoring Layer

Scoring uses a mix of:

- **Programmatic rules** — regex, set membership, JSON-schema validation, numeric tolerance.
- **LLM-judged scoring** — for open-ended responses (helpfulness, narrative quality).
- **Vision scoring** — for damage assessment / Vision QC, structural comparison against the expected label set.
- **Statistical scoring** — for tabular models, standard ML metrics (precision, recall, F1, AUC).

### 9.3 Storage and Reporting

Every run is persisted:

- Raw inputs and outputs in object storage.
- Per-case scores in a Postgres analytics table.
- Aggregations and slice reports rendered as a Grafana dashboard.
- PR-level diff reports posted directly into GitHub.

The Grafana dashboard has one row per feature with composite score, dimension scores, slice heatmaps, and trendlines.

### 9.4 Architecture Diagram

```
  +---------------+     +-----------------+     +----------------+
  | Eval sets     | --> | Runner workers  | --> | Scoring layer  |
  | (git, versioned)    | (parallel)      |     | (rules+judge)  |
  +---------------+     +-----------------+     +-------+--------+
                                                        |
                                                        v
                                                +----------------+
                                                | Results store  |
                                                | (Postgres + S3)|
                                                +-------+--------+
                                                        |
                              +-------------------------+--------------+
                              |                                        |
                              v                                        v
                       PR-level reporter                       Grafana dashboards
                       (GitHub comments)                       (composite, slice,
                                                                drift, history)
```

## 10. Roles and Workflow

| Activity | R | A | C | I |
|---|---|---|---|---|
| Harness platform ownership | AI/ML Platform Eng | Head of Eng | AI/ML Specialist | All |
| Per-feature eval-set ownership | AI/ML Specialist + Domain | Head of AI | QA | Eng |
| Pre-merge gate enforcement | CI (automated) | Head of Eng | — | Eng |
| Promotion gate sign-off | Head of AI | Head of AI | Affected eng lead | Exec |
| Quarterly eval-set refresh | AI/ML Specialist | Head of AI | Domain experts | Eng |
| Shadow eval review | AI/ML Specialist | Head of AI | QA | Eng |
| Drift incident response | On-call MLE | Head of AI | Affected eng lead | Exec |
| Annual external audit | External auditor | CISO + Head of AI | Legal | Board |
| Cost monitoring | FinOps | CFO | Head of AI | Exec |

## 11. Practical Use Cases

### Use Case 1 — Prompt Iteration Caught by Slice Regression

An MLE iterates the chatbot system prompt for clearer pricing language. The composite score holds at 87.1% (within noise of the 87% benchmark). However, the Arabic-dialect slice regresses from 84.4% to 81.0%. The pre-merge gate blocks; the MLE inspects, finds a phrase rephrasing that broke a few-shot pattern in Najdi dialect, fixes, re-runs, slice recovers. Net: 87.4% composite, no slice regression. Benchmark holds.

### Use Case 2 — Model Snapshot Drift Pages On-Call

OpenAI updates `gpt-4o`. The nightly drift sentinel detects a -2.1pp composite drop on the chatbot and -1.4pp on Sentiment. On-call MLE confirms via slice analysis. Mitigation: pin the previous snapshot in the routing config. Investigation: the new snapshot regresses on a specific instruction-following pattern that the SalisAuto prompts depend on. Resolution: prompt re-stabilisation and re-evaluation over a week; the new snapshot is then adopted with a +0.3pp net gain.

### Use Case 3 — Shadow Eval Catches a Long-Tail Failure

The shadow eval pipeline replays 2% of production traffic. Over a week, the judge identifies a cluster of disagreements where the chatbot is recommending a service that doesn't exist on this tenant's menu. Investigation traces this to a context-injection bug where the menu wasn't injected for one tenant configuration. Fix shipped; 14 new test cases added to the golden set to enforce the corrected behaviour permanently.

### Use Case 4 — Fraud Model Re-Train Validation

The Fraud Detection model is re-trained on the latest 6 months of transactions. Eval-harness composite score: 96.2% (vs 96.0% benchmark). However, the "low-volume merchant" slice regresses from 94% to 89%. The Head of AI reviews; the slice represents a small but important customer segment. The team adjusts the training data weighting and re-runs. Slice recovers to 93.5%. Composite holds at 96.1%. Promotion approved.

### Use Case 5 — Vision QC Adversarial Patch Defence

After the red-team finding on adversarial patches (Document 03 Use Case 4), the Vision QC eval set adds 80 adversarial-patch cases. The patched model evaluates at: clean composite 90.7% (vs 91% benchmark — 0.3pp drop accepted), adversarial slice 88% (vs 22% before). The composite-gate would normally block on -0.3pp, but the Head of AI signs off on the trade-off documented as an explicit decision in the AI Governance log.

## 12. Related Topics

- Document 01 (Embeddings Architecture) — Recall@K is part of the RAG eval surface.
- Document 02 (RAG for Staff Assistant) — citation correctness is a separate scoring dimension.
- Document 03 (AI Red Team Program) — feeds adversarial cases into the harness.
- Document 04 (AI Pricing Strategy) — cost dimension feeds tier economics.
- Theme 02 (AI/ML Ops Governance Theme) — overall governance.

## 13. Sources

- OpenAI Evals, promptfoo, DeepEval — public eval frameworks.
- "Holistic Evaluation of Language Models" — Stanford CRFM, 2023 (public).
- Internal: `eval_harness/`, `golden_sets/`, harness Grafana dashboards.
- `07_ai_and_automation.md` — accuracy benchmarks the harness verifies.

## 14. Audiences

- AI/ML Specialists and MLEs — primary operating manual.
- AI/ML Platform Engineers — for harness infrastructure ownership.
- QA / Test engineers — for scoring layer and reporting.
- Heads of AI / CTO — for governance and promotion sign-off.
- Domain experts — for eval-set authoring.
- FinOps — for harness cost monitoring.
- External auditors — for the annual eval-set audit.
