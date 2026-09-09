# AI Layer Architecture

| | |
|---|---|
| **Audience** | Engineers, architects, technical evaluators, AI lead |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_ai_features_catalogue.md`, `03_ai_governance_and_safety.md`, `../AI_Layer/01_prompt_and_model_operations.md` |

## Summary

The intelligence layer is a set of capabilities behind a single internal abstraction, not a direct dependency on one provider scattered through feature code. That choice is the architecture: it makes providers swappable, failures containable, cost measurable, and governance enforceable at one place rather than everywhere.

## The abstraction

Feature code never calls a model provider directly. It calls an internal capability, for example "suggest parts for this job" or "summarise this customer history", and the abstraction decides which provider and model serves it.

| Consequence | Why it matters |
|---|---|
| Providers are swappable | A commercial or availability change does not require touching feature code |
| Failure is containable | The abstraction can fall back or degrade; the workflow does not stop |
| Cost is measurable | Usage is metered per tenant and per feature at one chokepoint |
| Governance is enforceable | Logging, redaction, and policy live in one place |
| Evaluation is possible | Changing a model behind a stable interface makes before-and-after comparison meaningful |

## Where model calls sit

Model calls are never in the critical path of a transaction that must complete. A job card saves, an invoice clears, and a payment records without waiting for a model. Model-assisted output is additive: a suggestion, a draft, a ranking, a flag.

| Pattern | Used for |
|---|---|
| Synchronous, user waiting | Assistant and chat, where the user has explicitly asked and expects a wait |
| Synchronous, best-effort with timeout | Suggestions offered inside a form; if the model is slow, the form proceeds without the suggestion |
| Asynchronous | Predictions, forecasting, and analysis produced ahead of the moment they are needed |
| Batch | Periodic scoring across a tenant's records, such as maintenance prediction |

The rule: if the model does not answer, the user can still do their job.

## Data flow

1. A feature requests a capability with the minimum context that capability needs.
2. The abstraction assembles the request, applying redaction rules so that unnecessary personal data does not leave the system.
3. The provider is selected, the call is made, and usage is metered against the tenant and feature.
4. The response is validated against the shape the feature expects, because a model returning free text where structure was requested must not reach the interface.
5. The interaction is logged with enough context to reconstruct the decision later, without storing more personal data than the log needs.
6. The feature presents the output as a proposal, labelled as model-generated.

## Retrieval

Where an answer should come from the platform's own material rather than from general knowledge, the capability is backed by retrieval: relevant documents and tenant procedures are found first and supplied as context. This is how the staff assistant answers from the manual and the tenant's own procedures rather than inventing plausible workshop advice. The retrieval design is covered in the companion folder.

## Tenant boundaries

Tenant isolation applies to the intelligence layer exactly as it applies everywhere else. A tenant's data used to serve a request is not shared with another tenant, is not used to answer another tenant's question, and is not repurposed. Where models are evaluated or improved, that work operates within the data handling commitments made to tenants.

## Failure and fallback

| Failure | Behaviour |
|---|---|
| Provider unavailable | Fall back to an alternative provider if configured, otherwise degrade gracefully |
| Timeout | The feature proceeds without the suggestion; the user is not blocked |
| Malformed or unexpected response | Rejected by validation; the feature behaves as if no suggestion was available |
| Budget exhausted | Non-essential capabilities disabled before essential ones; the workflow still functions |
| Low confidence | Suggestion withheld rather than shown weakly, or handed to a human, as in the customer chatbot handoff |

Degrading quietly is deliberate. A garage should never be unable to invoice because a model provider is having a bad day.

## Configuration

Provider credentials are supplied as environment variables and referenced by name only, never by value, in code or documentation. Model selection, budgets, and feature enablement are configurable rather than compiled in, so a change does not require a release.

## Open items

- Current provider mix and model versions are operational detail held outside this document `[to confirm]`.
- Confirm which capabilities have a configured fallback provider today `[to confirm]`.
- Confirm where usage metering is surfaced for finance and for tenant-level cost attribution `[to confirm]`.
