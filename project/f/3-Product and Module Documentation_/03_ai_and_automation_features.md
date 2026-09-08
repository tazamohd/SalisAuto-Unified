# AI and Automation Features

| | |
|---|---|
| **Audience** | Evaluators, product, sales engineers, technical buyers assessing the intelligence layer |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_module_catalogue.md`, `../../d/v3_AI_Layer/`, `../../d/09_Security_Compliance_and_Governance/03_ai_governance_framework.md` |

## Summary

The intelligence layer is not a chatbot bolted to a menu. It sits inside the workflow: scheduling, assignment, pricing, parts, diagnostics, and quality control each have a model-assisted path, with a human decision point where the stakes justify one. Model access runs through a provider abstraction so that providers can be changed without touching feature code, and use is governed by an internal AI framework aligned to the national AI ethics principles.

## Assistants

| Feature | What it does | Who uses it |
|---|---|---|
| AI assistant | Answers questions about the tenant's own data, drafts customer messages, summarises a job card or a customer history | Advisors, managers, owners |
| AI chatbot | Handles customer questions in the portal and on the public site, in Arabic and English, and hands off to a human when confidence is low | Customers |
| AI service advisor | Suggests the next service, likely additional work, and the wording to explain it to the customer | Advisors |
| Retrieval-augmented staff assistant | Answers from the platform's own documentation and the tenant's procedures rather than from general knowledge | All staff |
| Voice commands | Hands-free lookup and status updates on the workshop floor | Technicians |

## Prediction and optimisation

| Feature | What it does |
|---|---|
| Predictive maintenance | Flags a vehicle likely to need attention based on mileage, service history, and telematics, which turns into a proactive booking |
| Predictive diagnostics | Suggests probable causes from diagnostic codes and symptom history, ranked, with the evidence shown |
| Smart scheduling | Fills the calendar against bay capacity, technician skill, and expected job duration rather than against a fixed slot grid |
| Smart assignment | Matches a job to the technician whose skills and current load fit best |
| Routing optimiser | Sequences mobile and collection work to reduce travel |
| Smart inventory forecasting | Projects consumption per part and drives reorder points |
| Smart parts recommendation | Suggests the parts a given job usually consumes, reducing missed lines and second trips to the counter |
| Dynamic pricing and price optimiser | Proposes price positions by demand, capacity, and margin, with a floor the operator sets |
| Customer lifetime value analysis | Scores customers for retention and marketing spend |

## Vision and sensing

| Feature | What it does |
|---|---|
| Computer-vision quality control | Compares intake and completion photographs against the checklist to catch missed items and damage disputes |
| Digital vehicle walkaround | Guided photo capture at intake, timestamped and attached to the job card |
| Licence plate recognition | Identifies the vehicle on arrival and pulls its history |
| Barcode and QR scanning | Parts picking, stock counts, and customer portal access |
| IoT sensors and telematics | Bay occupancy, equipment status, and vehicle data feeds |

## Automation rules

Beyond the models, a rules engine automates the routine: send an arrival confirmation, escalate an estimate that has been waiting for approval, reorder a part that has crossed its threshold, remind a customer whose next service is due, flag an invoice that has passed its due date, notify a manager when a job exceeds its estimated hours. Rules are configured per tenant, with an audit record of what fired and why.

## Governance

| Principle | Practice |
|---|---|
| Human in the loop | Pricing, diagnosis, and customer-facing commitments are proposals, not decisions. A person confirms |
| Transparency | Model-generated content is labelled; the evidence behind a suggestion is shown |
| Provider independence | Access goes through an internal abstraction, so a provider can be swapped or a fallback used |
| Data handling | Tenant data used for a request is not shared across tenants; retention and residency follow the data protection commitments |
| Evaluation | Model outputs are evaluated against held-out cases before a change ships |
| Cost control | Usage is metered per tenant and per feature, with budgets and fallbacks |
| Auditability | AI interactions are logged with enough context to reconstruct a decision |

## What to say in a sales conversation

The honest framing is that the intelligence layer removes typing and guesswork, not judgement. It writes the message the advisor would have written, suggests the parts the technician would have fetched on the second trip, and notices the reorder point nobody was watching. The gain shows up in the reference model as labour efficiency, no-show reduction, parts upsell, and inventory optimisation, not as headcount removal.

## Open items

- Current model versions and provider mix are operational details held outside this document. `[to confirm]`
- Confirm which AI features are gated to Standard and Premium tiers before promising them at Basic.
