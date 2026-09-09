# Prompt and Model Operations

| | |
|---|---|
| **Audience** | Engineers and the AI lead working on model-assisted features |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_rag_and_embeddings.md`, `03_ai_evaluation_and_cost_management.md`, `../03_AI_Layer/01_ai_layer_architecture.md` |

## Summary

Prompts are code. They are versioned, reviewed, tested, and rolled out like any other change, because a prompt edit can alter behaviour across every tenant instantly and silently. This document covers how prompts and models are managed.

## Prompts as artefacts

| Practice | Reason |
|---|---|
| Versioned in the repository | A prompt edited in a console leaves no history and cannot be reviewed |
| Reviewed like code | The failure modes are subtle and a second reader catches them |
| Templated with explicit inputs | Makes clear exactly what tenant data enters a request |
| Tested against a fixed case set | Otherwise "it seems better" is the only available verdict |
| Rolled out progressively | A prompt change reaches every tenant at once unless it is gated |

Never construct a prompt by concatenating raw user or customer input into instructions. Input goes into clearly delimited fields, and instructions never come from data.

## Structure of a capability prompt

1. **Role and scope.** What this capability is for, and explicitly what it is not for.
2. **Context.** Retrieved documents or record data, in delimited fields.
3. **Constraints.** What the output must and must not contain, including that it must not state a price, commit to a date, or claim a diagnosis as certain.
4. **Output shape.** The structure expected, so the response can be validated rather than parsed hopefully.
5. **Fallback instruction.** What to do when the context does not support an answer, which is to say so rather than to invent.

The fifth point matters more than the rest combined. A capability that will not say "I do not know" will confidently invent a torque specification.

## Output validation

Every structured response is validated against its expected shape before it reaches a feature. A response that fails validation is discarded and the feature behaves as though no suggestion was available. Retrying once on a validation failure is reasonable; retrying repeatedly is a cost leak and usually indicates a prompt problem rather than a transient one.

## Model selection

| Consideration | Guidance |
|---|---|
| Capability fit | Use the smallest model that passes the evaluation set for that capability. Most capabilities do not need the largest model |
| Latency | User-waiting capabilities need faster models; asynchronous ones can use slower, better ones |
| Cost | Metered per capability, so the cost of a model choice is visible per feature |
| Language | Arabic quality is a first-class selection criterion, not an afterthought |
| Stability | Pin versions. An unpinned model changing under a working feature is a silent regression |

## Provider strategy

Provider access runs through the internal abstraction, which makes providers swappable. The strategy is to avoid a hard dependency on any single one: prefer capabilities that can be served by more than one provider, keep an alternative configured where the capability matters, and avoid provider-specific features that cannot be replicated.

## Changing a prompt or a model

1. Change the prompt or the model in a branch.
2. Run the evaluation set for the affected capabilities and compare against the current baseline.
3. Review the diff, including the evaluation results, not only the text.
4. Roll out progressively: a small canary, then widening steps with monitoring.
5. Watch the guardrails, and roll back on any breach rather than weighing it against the primary metric.
6. Record the result, including neutral and negative outcomes.

## Arabic specifically

Arabic is the primary locale for most tenants, so it is evaluated first rather than checked last. Watch for three recurring problems: transliteration where translation was required, formal register where the workshop uses colloquial terms, and text direction handling when model output is placed into a right-to-left layout.

## Anti-patterns

- Editing a live prompt to fix a customer complaint, with no evaluation and no record.
- Concatenating customer text directly into instructions.
- Using an unpinned model version.
- Retrying indefinitely on malformed output instead of fixing the prompt.
- Reaching for the largest model by default.
- Treating a prompt change as too small to review.

## Open items

- Confirm where prompts are stored and whether any capability is currently configured outside the repository `[to confirm]`.
- Confirm which capabilities have a configured alternative provider `[to confirm]`.
