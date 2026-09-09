# Contact Channels and Escalation

| | |
|---|---|
| **Audience** | Support agents, Customer Success managers, on-call engineers, garage administrators who raise tickets |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_help_center_overview.md](01_help_center_overview.md) · [../Admin & Maintenance/02_maintenance_checklist.md](../Admin%20%26%20Maintenance/02_maintenance_checklist.md) · [../../salisauto_POC_Commercial_Bundle7/04_commercial_offer_and_pricing_sheet.md](../../salisauto_POC_Commercial_Bundle7/04_commercial_offer_and_pricing_sheet.md) |

## Summary

This document defines how a SALIS AUTO customer reaches support, how fast we respond by tier and severity, how tickets are tagged and routed through support tiers, and when an issue escalates to engineering or the founder. It turns the SLA commitments in the pricing sheet into operating rules a new agent can follow in week one.

## 1. Channels

| Channel | Primary use | First-response target |
|---|---|---|
| In-app chat | Quick how-to, account changes | < 2 h (Pro and above) / < 4 h (Growth) / < 8 h (Starter) |
| Email: support@salisauto.app | Long-form issues with attachments | < 4 h (Pro and above) / < 8 h (Growth) |
| WhatsApp Business | Fastest channel for Saudi owners | < 1 h in business hours |
| Phone (scheduled, Pro and above) | Sev-1 and Sev-2 incidents, escalation chains | < 30 min acknowledgement for Sev-1 |
| Status page | Outage broadcasts | Continuous |

Support is delivered in Arabic first (Saudi business register) with English available. Website: https://salisauto.app.

## 2. Contract SLA response times by subscription tier

The production SLA (effective 2026-04-01) sets response times by priority and tier.

| Priority | Basic | Standard | Premium |
|---|---|---|---|
| P1 critical (platform down, auth failure, database unavailable) | 24 h | 8 h | 2 h |
| P2 | 48 h | 24 h | 8 h |
| P3 and P4 | 5 business days | 3 business days | 1 business day |

Uptime commitments: 99.5% (Basic), 99.9% (Standard), 99.95% (Premium), with service credits of 5%, 10%, and 15% of the monthly fee on breach. The sales template version of the SLA quotes tighter numbers (Severity 1: Basic 2 h business hours, Standard 1 h 24/7, Premium 30 min 24/7); use the contract the customer signed as the source of truth for any individual account. Enterprise accounts carry bespoke terms.

## 3. Severity definitions

| Severity | Definition | Examples |
|---|---|---|
| Sev-1 | Tenant cannot operate | Login broken, billing wrong, ZATCA failing, suspected data leak |
| Sev-2 | Major workflow broken, workaround exists | Cannot receive purchase orders, invoice PDF failing |
| Sev-3 | Minor or edge case | One report column wrong |
| Sev-4 | Cosmetic or feature request | Label wording, new export format |

## 4. Support tiers

| Tier | Who | Handles | Target |
|---|---|---|---|
| Tier-1 | Support agent | Account questions, password resets, basic configuration, billing-light, navigation | Resolves 80% of tickets |
| Tier-2 | Customer Success Manager | Workflow questions, multi-branch configuration, ZATCA certificate setup, training, accountant integration | |
| Tier-3 | Engineering | Bugs, data issues, performance, ZATCA failure debugging | |
| Tier-4 | Tech Lead | Sev-1 and Sev-2 incidents | |

## 5. Tagging every ticket

Each ticket carries one tag from each vocabulary before it leaves triage.

- **Product area:** auth · job_card · parts · invoicing_zatca · customer_portal · payments · reporting · mobile_pwa · api · billing · branding
- **Issue type:** how_to · bug · outage · feature_request · training · billing_question · cert · migration · pricing
- **Persona:** owner · manager · advisor · technician · accountant · parts_agent · customer_service · end_customer
- **Saudi context:** ramadan · hajj · national_day · season · none

## 6. Routing rules

1. New ticket → triage queue (Tier-1).
2. Tagged **billing** → Finance queue.
3. Tagged **cert** or **compliance** → CSM queue (Tier-2).
4. Tagged **bug** → engineering queue (Tier-3) with a severity gate.
5. Sev-1 or Sev-2 → auto-page on-call and open a war-room channel.
6. Pro tier or above with Sev-1 → founder notified within 15 minutes.

## 7. SLA timer rules

- Timer starts at ticket creation.
- Timer pauses while awaiting the customer; it auto-resumes after 48 hours of customer silence.
- Breach alarm fires at 75% of the SLA window.
- A hard breach triggers automatic escalation, an apology, and the tier's service credit.
- A weekly SLA report is presented at the all-hands.

## 8. Escalation procedure (agent view)

1. Confirm the tenant, plan tier, and the user's role. Many "bugs" are role or plan gates.
2. Reproduce on the tenant's data with their consent, or on the demo garage.
3. Check System Health for the affected subsystem (API server, database, WebSocket, file storage, Email, SMS, AI Services, ZATCA E-Invoice API).
4. Classify severity using section 3 and tag the ticket (section 5).
5. Apply the routing rule. For Sev-1 send the acknowledgement macro immediately, then page.
6. Post updates at agreed intervals; every response ends with a specific next step and a time-bound commitment ("by end of day Sunday").
7. On resolution, ask "is this a KB article?" and close with the CSAT survey.

## 9. Starter macros

The macro library holds bilingual templates (Arabic primary). The first twenty include: welcome and onboarding link, password reset, ZATCA certificate renewal, add user or change role, multi-branch configuration request, Mada payment failed, invoice cancelled or credit note, customer portal not loading, technician PWA install instructions, migration kickoff, pricing or upgrade question, Sev-1 acknowledgement, outage broadcast, apology plus credit on SLA miss, feature-request acknowledgement, customer-of-the-quarter invite, NPS follow-ups, renewal reminder, and cancellation confirmation with data export.

## 10. Special periods

| Period | Adjustment |
|---|---|
| Ramadan | Reduced business hours; adjust SLA windows and staffing to match |
| Hajj season | Expect seasonal demand and travel-related tickets |
| Saudi National Day | Holiday cover |
| Year-end | ZATCA and VAT crunch; extra Tier-2 capacity for compliance tickets |

## 11. Voice and tone

Empathetic, never defensive. "We" for systemic issues. Plain language, no "as per our records". Always a next step and a date.

## Open items

- Plan naming differs across sources (Starter / Growth / Pro in the support manual; Basic / Standard / Premium in the pricing sheet; STARTER / PRO / ENTERPRISE in the product). Confirm the canonical mapping before publishing SLA tables to customers.
- Support platform selection (Intercom or HubSpot Service Hub) `[to confirm]`.
- Status page URL `[to confirm]`.
