# AI Governance and Safety

| | |
|---|---|
| **Audience** | AI lead, chief technology officer, compliance, board, enterprise evaluators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_ai_layer_architecture.md`, `02_ai_features_catalogue.md`, `../../09_Security_Compliance_and_Governance/03_ai_governance_framework.md` |

## Summary

The rules the intelligence layer operates under, and the mechanisms that make them real rather than aspirational. The framework aligns to the national AI ethics principles and is designed to answer an enterprise or regulator question with evidence rather than intention.

## Principles

| Principle | What it means here |
|---|---|
| Human oversight | Every model output that affects money, diagnosis, or a customer commitment is a proposal a person confirms |
| Transparency | Model-generated content is labelled, and the evidence behind a suggestion is shown |
| Fairness | Suggestions are not permitted to discriminate on characteristics irrelevant to vehicle service |
| Privacy | Personal data is minimised in every request; tenant data is never shared across tenants |
| Accountability | Every interaction is logged with enough context to reconstruct a decision |
| Reliability | Capabilities degrade rather than block; a provider failure never stops a garage invoicing |
| Contestability | A customer or tenant can question an outcome and reach a person |

## Human oversight in practice

The oversight claim is only as good as its enforcement, so it is designed into the features rather than stated in policy:

- Pricing proposals cannot cross the operator-set floor.
- Diagnostic rankings present evidence and do not close a diagnosis.
- Drafted customer messages require a person to send.
- The customer chatbot hands off on low confidence rather than guessing.
- Assignment suggestions are always overridable.
- Vision quality-control flags inform a supervisor rather than failing a job automatically.

## Data handling

| Rule | Practice |
|---|---|
| Minimisation | Each capability receives only the context it needs, with redaction applied by the abstraction |
| Tenant isolation | A tenant's data serves that tenant's requests only |
| No repurposing | Tenant content is not used to train general models |
| Retention | Interaction logs have a defined retention period rather than being kept indefinitely |
| Residency | Data handling follows the commitments made to tenants under the data protection law |
| Secrets | Provider credentials are environment variables, referenced by name only |

## Transparency to users

Users see that a suggestion came from the system, what it was based on, and that they may ignore it. For the retrieval-backed assistant, sources are shown so an answer can be checked. Customers interacting with the chatbot are told they are talking to an automated assistant and how to reach a person.

## Evaluation before change

A model or prompt change ships only after evaluation against held-out cases. The evaluation asks three things: is the output better, is it worse in any case that matters, and does it stay within the guardrails. Model changes are treated as product changes with the same rollout discipline: canary, widen, monitor, full.

## Guardrails that override any improvement

| Guardrail | Why it is absolute |
|---|---|
| Tenant isolation | Never tradeable at any level of benefit |
| Invoice and financial accuracy | A model must never alter a financial figure |
| Clearance success rate | Compliance is not a metric to trade against engagement |
| Error rate and latency | A slow suggestion is worse than no suggestion |
| Personal data in payloads | Redaction failures are incidents, not defects |

## Audit and evidence

Interactions are logged with the capability invoked, the tenant, the role of the user, the model family used, and the outcome, at a level of detail sufficient to reconstruct a decision without over-retaining personal data. This is what makes an enterprise questionnaire answerable and a regulator conversation possible.

## Cost governance

Usage is metered per tenant and per feature at the abstraction. Budgets are set, and when a budget is approached, non-essential capabilities are disabled before essential ones. Cost is a governance concern rather than only a finance one, because an uncontrolled cost creates pressure to weaken the controls.

## Incident handling

An AI incident is any case where a capability produced an output that was harmful, discriminatory, exposed data it should not have, or materially misled a user. These follow the standard incident path with a blameless postmortem, and where personal data was involved, the notification path required by the data protection law.

## Roles

| Role | Accountability |
|---|---|
| AI lead | Owns the framework and its enforcement |
| Engineering | Implements guardrails and evaluation |
| Compliance | Maps the framework to regulatory obligations |
| Product | Decides where a human decision point belongs |
| Board | Reviews AI risk as part of the risk report |

## Open items

- Confirm the current version of the internal AI governance framework and its last review date `[to confirm]`.
- Confirm the defined retention period for AI interaction logs `[to confirm]`.
- Confirm whether a formal AI impact assessment has been completed for the customer-facing chatbot `[to confirm]`.
