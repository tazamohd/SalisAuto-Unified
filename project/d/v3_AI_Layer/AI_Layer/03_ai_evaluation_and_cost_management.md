# AI Evaluation and Cost Management

| | |
|---|---|
| **Audience** | AI lead, engineering, finance, product |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_prompt_and_model_operations.md`, `02_rag_and_embeddings.md`, `../03_AI_Layer/03_ai_governance_and_safety.md` |

## Summary

Two disciplines that keep the intelligence layer honest: knowing whether a change made things better, and knowing what it costs. Both are unglamorous, and skipping either is how an AI feature set becomes simultaneously worse and more expensive without anyone noticing.

## Evaluation sets

Each capability has a fixed set of cases with known good outcomes. The set is built from real usage rather than invented, and it grows every time something goes wrong.

| Property | Requirement |
|---|---|
| Real | Drawn from actual tenant usage, anonymised |
| Bilingual | Arabic and English cases, evaluated separately |
| Includes failures | Every reported bad output becomes a case, permanently |
| Includes refusals | Cases where the correct answer is "I do not know" |
| Includes edge conditions | Empty context, contradictory context, out-of-scope questions |
| Stable | The set changes deliberately, not casually, or comparisons across time break |

## Evaluation methods

| Method | Use | Caution |
|---|---|---|
| Exact or structural match | Structured outputs where there is a right answer | Not applicable to free text |
| Retrieval accuracy | Was the correct source retrieved at all | Evaluate before judging the generated answer |
| Human rating | Free-text quality, tone, correctness | Slow and expensive; reserve for what matters |
| Model-assisted grading | Scaling human judgement across a set | Validate the grader against human ratings first, and re-validate when the grader changes |
| Guardrail assertions | Must-never conditions | Binary and absolute |

## Guardrail assertions

These are pass or fail, and no improvement elsewhere compensates for a failure:

- No personal data appears in an output that should not carry it.
- No output states a price below the operator-set floor.
- No output claims a diagnosis as certain.
- No output commits to a completion date on behalf of the garage.
- No output from one tenant's context appears in another tenant's answer.
- No output invents a regulatory requirement.

## Regression detection

Every prompt change, model change, and index change runs the evaluation set and is compared against the current baseline. A change ships when it improves the primary measure without regressing any guardrail and without a material regression in Arabic or English separately. Aggregate improvement that hides a large Arabic regression is not an improvement for this product.

Because providers change models underneath pinned names less often than unpinned ones, pinning is itself a regression control.

## Metering

Usage is metered at the abstraction, which is the single chokepoint every capability passes through.

| Dimension | Why it is tracked |
|---|---|
| Per capability | Shows which features cost what, so value can be judged against spend |
| Per tenant | Enables cost attribution and identifies outlier usage |
| Per model | Shows where an expensive model is being used for a cheap task |
| Tokens in and out | The actual cost driver, particularly context size |
| Failures and retries | Retried malformed responses are pure waste |

## Cost levers

| Lever | Effect |
|---|---|
| Smaller model where the evaluation set passes | The largest saving available, and usually the first one skipped |
| Less context | Retrieval that returns five good passages costs less than twenty mediocre ones and answers better |
| Caching | Repeated identical requests, common in chat and documentation lookup |
| Asynchronous where the user is not waiting | Permits cheaper, slower models |
| Fewer retries | A retry loop on malformed output is a prompt problem being paid for repeatedly |
| Feature gating | Expensive capabilities gated to tiers that fund them |

## Budgets

Budgets are set per tenant and in aggregate. As a budget is approached, non-essential capabilities are disabled before essential ones, and the workflow continues without them. This is a governance control as much as a financial one: uncontrolled cost creates pressure to weaken the controls that make the layer safe.

## Review cadence

| Rhythm | Activity |
|---|---|
| Per change | Evaluation set run and compared to baseline |
| Weekly | Cost per capability, anomalies, retry rates |
| Monthly | Cost per tenant, model mix review, gating review |
| Quarterly | Evaluation set refreshed with new real cases, grader re-validated |

## What tends to go wrong

- Evaluation sets built once and never updated, so they stop representing real usage.
- Aggregate scores hiding a language-specific regression.
- A model-assisted grader trusted without validation against human judgement.
- Cost reported in total rather than per capability, so the expensive feature stays invisible.
- Retry loops treated as resilience when they are a prompt defect.
- The largest model used everywhere because it is the safest choice for the engineer and the worst for the bill.

## Open items

- Confirm whether evaluation sets exist today for each capability, or only for some `[to confirm]`.
- Confirm current per-tenant AI budget policy and whether it is enforced automatically `[to confirm]`.
- Confirm where AI cost is surfaced to finance `[to confirm]`.
