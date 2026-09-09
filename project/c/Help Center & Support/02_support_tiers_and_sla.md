# Support Tiers and SLA

| | |
|---|---|
| **Audience** | Support agents, customer-success managers, sales staff explaining support terms, engineering on-call |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_help_center_information_architecture.md](01_help_center_information_architecture.md) · [03_top_30_faq.md](03_top_30_faq.md) · [../03_Business & Financial Documentation/02_pricing_and_packaging.md](../03_Business%20%26%20Financial%20Documentation/02_pricing_and_packaging.md) |

## Summary
This document sets out the support model: channels, tiers of escalation, severity definitions, the response commitments attached to each subscription tier, how the SLA timer is enforced, and the operating rhythm of the support desk. It combines the pricing and SLA brief with the support operations manual (plan 81). Contract terms follow the SLA variant named in the signed agreement.

## Channels and first-response targets

| Channel | Primary use | First response (operations manual) |
|---|---|---|
| In-app chat | Quick how-to, account changes | Under 2 h (Pro and above), under 4 h (Growth), under 8 h (Starter) |
| Email (support@salisauto.app) | Long-form with attachments | Under 4 h (Pro and above), under 8 h (Growth) |
| WhatsApp Business | Fastest for Saudi owners | Under 1 h in business hours |
| Phone (scheduled, Pro and above) | Sev-1, Sev-2, chains | Under 30 min acknowledgement for Sev-1 |
| Status page | Outage broadcasts | Continuous |

The operations manual uses the planning tier names (Starter, Growth, Pro); the commercial price card uses Basic, Standard, Premium. Map Starter to Basic, Growth to Standard and Pro to Premium `[to confirm]`.

## Severity definitions

| Severity | Definition | Examples |
|---|---|---|
| Sev-1 / P1 | Tenant cannot operate; complete outage or critical functionality unavailable for all users | Platform down, authentication failure, database unavailable, ZATCA failing, billing wrong, data leak |
| Sev-2 / P2 | Major workflow broken; workaround exists | Cannot convert estimates; payments recording but receipts failing |
| Sev-3 / P3 | Minor or edge case | Report column mislabelled; a language string untranslated |
| Sev-4 / P4 | Cosmetic or feature request | Layout nit; request for a new report |

## Response commitments by commercial tier

Production SLA (cloud platform, effective 1 April 2026):

| Severity | Basic | Standard | Premium |
|---|---|---|---|
| P1 | 24 h | 8 h | 2 h |
| P2 | 48 h | 24 h | 8 h |
| P3 to P4 | 5 business days | 3 business days | 1 business day |

Sales and legal template variant:

| Severity | Basic | Standard | Premium |
|---|---|---|---|
| Severity 1 | 2 h business hours | 1 h, 24/7 | 30 min, 24/7 |
| Severity 2 | 8 h | 4 h | 2 h |
| Severity 3 | 24 h | 8 h | 4 h |

Uptime: 99.5% (Basic), 99.9% (Standard), 99.95% (Premium), equal to about 3.6 hours, 43 minutes and 22 minutes of monthly downtime. Service credits on breach: 5%, 10% and 15% of the monthly fee. Enterprise accounts add a dedicated customer-success manager, quarterly account reviews and negotiated terms on top of Premium.

## Escalation tiers

| Tier | Who | Scope | Target |
|---|---|---|---|
| Tier 1 | Support agent | Account questions, password resets, basic configuration, billing-light, navigation | Resolves 80% of tickets |
| Tier 2 | Customer-success manager | Workflow questions, multi-branch configuration, ZATCA certificate set-up, training, accountant integration | |
| Tier 3 | Engineering | Bugs, data issues, performance, ZATCA failure debugging | |
| Tier 4 | Tech lead | Sev-1 and Sev-2 incidents per the crisis playbook | |

## Queue and routing rules

- New tickets enter the Tier-1 triage queue.
- Tagged billing → Finance queue; tagged cert or compliance → CSM queue; tagged bug → engineering queue with a severity gate.
- Sev-1 and Sev-2 auto-page the on-call engineer and open a war-room channel.
- A Pro-or-above tenant with a Sev-1 notifies the founder within 15 minutes.
- Every ticket carries tags for product area, issue type, persona and Saudi context.

## SLA enforcement

1. The timer starts at ticket creation.
2. It pauses while awaiting the customer and auto-resumes after 48 hours of customer silence.
3. A breach alarm fires at 75% of the SLA.
4. A hard breach triggers automatic escalation, an apology, and a service credit.
5. A weekly SLA report is presented at all-hands.

## Macros

Twenty starter macros are maintained bilingually with Arabic primary, including welcome and onboarding, password reset, ZATCA certificate renewal, add user or change role, multi-branch configuration, Mada payment failed, invoice cancelled or credit note, customer portal not loading, technician PWA install, migration kickoff, pricing and upgrade, Sev-1 acknowledgement, outage broadcast, apology with credit, feature-request acknowledgement, NPS follow-ups, renewal reminder at 30 days, and cancellation confirmation with data export.

## Voice and tone

Arabic primary in the Saudi business register; empathetic, never defensive; "we" for systemic issues; a specific next step at the end of every reply; time-bound commitments ("by end of day Sunday"); plain language rather than "as per our records".

## Agent training rhythm

Week 1 shadowing, knowledge-base tour and macro memorisation; week 2 own tickets with senior review; week 3 solo with sample audits; month 1 internal support certification; quarterly macro refresh and product-update training; annual external customer-service training day.

## Audit and feedback cadence

| Cadence | Check |
|---|---|
| Daily | Queue health: oldest open ticket, tickets at risk of breach |
| Weekly | Tag distribution, CSAT trend, top issues |
| Monthly | Per-agent quality review of five random tickets; top-20 article review |
| Quarterly | Knowledge-base freshness audit, escalation-pattern review |

Every resolved ticket asks whether it should become a knowledge-base article.

## Support KPIs

| KPI | Target |
|---|---|
| First-response SLA attainment | At or above 95% |
| Hard breaches | 0 |
| Tier-1 resolution rate | 80% |
| Self-serve deflection | Above 30% by Year 2 |
| CSAT | Tracked weekly, trending up |

## Open items
- Publish the mapping between operations-manual tier names and the commercial price card.
- Confirm which SLA variant is the default in new contracts.
- Confirm the on-call rotation that receives Sev-1 pages.
