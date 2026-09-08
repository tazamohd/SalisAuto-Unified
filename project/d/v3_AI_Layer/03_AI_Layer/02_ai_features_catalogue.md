# AI Features Catalogue

| | |
|---|---|
| **Audience** | Product, engineering, sales engineers, evaluators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_ai_layer_architecture.md`, `03_ai_governance_and_safety.md` |

## Summary

Every model-assisted capability in the platform, what it does, who it serves, and where the human decision point sits. The last column is the important one: the platform proposes, people decide, and the catalogue makes that explicit feature by feature.

## Assistants

| Feature | What it does | User | Human decision point |
|---|---|---|---|
| AI assistant | Answers questions about the tenant's own data, drafts customer messages, summarises a job card or customer history | Advisors, managers, owners | The user edits and sends; nothing is sent automatically |
| AI chatbot | Handles customer questions in the portal and on the public site, in Arabic and English | Customers | Hands off to a human when confidence is low |
| AI service advisor | Suggests the next service and likely additional work, with wording to explain it | Advisors | The advisor decides what to quote |
| Retrieval-augmented staff assistant | Answers from the platform documentation and tenant procedures rather than general knowledge | All staff | The user acts; sources are shown |
| Voice commands | Hands-free lookup and status updates on the floor | Technicians | Confirmation before any state change |

## Prediction

| Feature | What it does | User | Human decision point |
|---|---|---|---|
| Predictive maintenance | Flags a vehicle likely to need attention from mileage, history, and telematics | Advisors, fleet managers | The advisor decides whether to contact the customer |
| Predictive diagnostics | Ranks probable causes from diagnostic codes and symptom history, with evidence | Technicians | The technician diagnoses; the ranking is input |
| Customer lifetime value | Scores customers for retention and marketing attention | Owners, marketing | Informs spend, does not set it |
| Churn and reactivation signals | Identifies customers drifting away | Marketing | Campaign decision remains human |

## Optimisation

| Feature | What it does | User | Human decision point |
|---|---|---|---|
| Smart scheduling | Fills the diary against bay capacity, technician skill, and expected duration | Advisors | The advisor confirms the booking |
| Smart assignment | Matches a job to the technician whose skill and load fit best | Supervisors | The supervisor can override, always |
| Routing optimiser | Sequences mobile and collection work to cut travel | Mobile technicians, dispatch | Dispatcher confirms |
| Smart inventory forecasting | Projects consumption and proposes reorder points | Parts staff | Reorder points are reviewed, not accepted blindly |
| Smart parts recommendation | Suggests the parts a job usually consumes | Advisors, technicians | Lines are added by a person |
| Dynamic pricing and price optimiser | Proposes price positions from demand, capacity, and margin, with an operator-set floor | Owners | Price is confirmed by a person; the floor is never crossed |

## Vision and sensing

| Feature | What it does | User | Human decision point |
|---|---|---|---|
| Computer-vision quality control | Compares intake and completion photographs against the checklist, flagging apparent misses and damage | Supervisors | The supervisor judges; the flag does not fail the job by itself |
| Digital vehicle walkaround | Guided timestamped photo capture at intake | Advisors, technicians | Evidence, not judgement |
| Licence plate recognition | Identifies a returning vehicle and pulls its history | Reception, kiosk | Confirmed against the customer record |
| Barcode and QR scanning | Parts picking, stock counts, portal access | Parts staff, customers | Deterministic, not model-based |

## Automation rules

The rules engine is deterministic rather than model-based, and it does the routine work that surrounds the model-assisted features: arrival confirmations, approval escalations, reorder triggers, service reminders, overdue invoice flags, and manager notification when a job exceeds its estimate. Rules are configured per tenant with an audit record of what fired and why.

Keeping automation deterministic where determinism is possible is deliberate. A reminder that sends on a rule is predictable and auditable; a reminder that sends on a model's judgement is neither.

## What the catalogue is not

There is no capability in this platform that commits money, sends a customer message, changes a price, or closes a job without a person. The commercial framing is that the intelligence layer removes typing and guesswork, not judgement, and the catalogue is where that claim is either true or not.

## Tier availability

Several of these capabilities are gated by subscription tier. Confirm the current gating before promising a feature in a demonstration.

## Open items

- Tier gating per feature `[to confirm]`.
- Confirm which capabilities are enabled by default versus opt-in per tenant `[to confirm]`.
