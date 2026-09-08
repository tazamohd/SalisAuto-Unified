# Support Operations

| | |
|---|---|
| **Audience** | Support agents, Customer Success managers, support lead, on-call engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_customer_journey_map.md](./01_customer_journey_map.md), [03_csat_nps_program.md](./03_csat_nps_program.md), `../Help Center & Support/`, `../08_Deployment & Maintenance/02_maintenance_schedule_and_runbooks.md` |

## Summary

This document sets the operating mechanics of SALIS AUTO support: channels and queues, tiers, severity definitions, SLA timers, tagging, the macro library, escalation gates, and the Saudi-specific seasonal playbooks. It condenses the customer success plan and the support operations deep manual so a new agent can become productive in the first week. Support contact: support@salisauto.app.

## Channels and first-response targets

| Channel | Primary use | First response target |
|---|---|---|
| In-app chat | Quick how-to, account changes | under 2 h (Pro and above), under 4 h (Growth), under 8 h (Starter) |
| Email | Long-form with attachments | under 4 h (Pro and above), under 8 h (Growth) |
| WhatsApp Business | Saudi-prevalent; fastest for owners | under 1 h in business hours |
| Phone (scheduled, Pro and above) | Sev-1, Sev-2, chains | under 30 min acknowledgement for Sev-1 |
| Status page | Outage broadcasts | Continuous |
| Public help centre | Self-serve | n/a |

## SLA by tier

| Tier | First response | Resolution target |
|---|---|---|
| Starter | under 8 business hours | 5 business days |
| Growth | under 4 business hours | 3 business days |
| Pro | under 2 business hours | 1 business day |
| Chain | under 1 hour | per agreement |
| Enterprise | under 30 minutes for Sev-1 | per agreement |

SLA enforcement rules: the timer starts at ticket creation; it pauses while awaiting the customer and auto-resumes after 48 hours of silence; a breach alarm fires at 75% of the SLA; a hard breach triggers automatic escalation, an apology, and a service credit; a weekly SLA report goes to all-hands.

## Support tiers

| Tier | Who | Handles | Target share |
|---|---|---|---|
| Tier 1 | Support agent | Account questions, password resets, basic configuration, billing-light, navigation | 80% of tickets |
| Tier 2 | Customer Success manager | Workflow questions, multi-branch configuration, ZATCA certificate setup, training, accountant integration | |
| Tier 3 | Engineering | Bugs, data issues, performance, ZATCA failure debugging | |
| Tier 4 | Tech Lead | Sev-1 and Sev-2 incidents | |

## Severity definitions

| Severity | Definition |
|---|---|
| Sev-1 | Tenant cannot operate: login broken, billing wrong, ZATCA failing, data leak |
| Sev-2 | Major workflow broken, workaround exists |
| Sev-3 | Minor issue, edge case, or feature ambiguity |
| Sev-4 | Cosmetic or feature request |

## Queue routing rules

1. New ticket enters the triage queue (Tier 1).
2. Tagged `billing` routes to the Finance queue.
3. Tagged `cert` or `compliance` routes to the CSM queue (Tier 2).
4. Tagged `bug` routes to the engineering queue (Tier 3) behind a severity gate.
5. Sev-1 or Sev-2 auto-pages on-call and opens a war-room channel.
6. Pro-and-above tenant with a Sev-1: the founder is notified within 15 minutes.

## Tagging taxonomy

Every ticket carries one tag from each vocabulary.

| Vocabulary | Values |
|---|---|
| Product area | auth, job_card, parts, invoicing_zatca, customer_portal, payments, reporting, mobile_pwa, api, billing, branding |
| Issue type | how_to, bug, outage, feature_request, training, billing_question, cert, migration, pricing |
| Persona | owner, manager, advisor, technician, accountant, parts_agent, customer_service, end_customer |
| Saudi context | ramadan, hajj, national_day, season, none |

## Macro library (top 20)

Each macro is maintained bilingually, Arabic primary.

| Id | Macro |
|---|---|
| M01 | Welcome and onboarding link |
| M02 | Password reset |
| M03 | ZATCA certificate renewal |
| M04 | Add user or change role |
| M05 | Multi-branch configuration request |
| M06 | Mada payment failed |
| M07 | Invoice cancelled or credit note |
| M08 | Customer portal not loading |
| M09 | Technician PWA install instructions |
| M10 | Migration assistance kickoff |
| M11 | Pricing question or upgrade |
| M12 | Sev-1 acknowledgement |
| M13 | Outage broadcast (in-app, email, WhatsApp) |
| M14 | Apology and credit on SLA miss |
| M15 | Feature request acknowledged and closed |
| M16 | Customer-of-the-quarter invitation |
| M17 | NPS follow-up, detractor |
| M18 | NPS follow-up, passive |
| M19 | Renewal reminder, T-30 |
| M20 | Cancellation confirmation and data export |

## Knowledge-base discipline

- Every resolved ticket is checked for an existing article; if none exists, the agent drafts one.
- Articles follow the how-to format: when you would do this, numbered steps, tip or see-also link to the manual.
- Articles say plainly when a feature needs an integration key, is plan-gated, or shows sample data.
- The public help centre is Arabic-first.

## Agent training rhythm

- Week 1: orientation track, front-office and back-office how-to articles, shadowing.
- Week 2: handle Tier 1 tickets with review.
- Monthly: product release briefing before each minor release.
- Quarterly: macro review, tag audit, CSAT loop review.

## Voice and tone

Warm, direct, and specific. Address owners by name, confirm what will happen next and when, and never blame the customer. Avoid internal jargon such as endpoint names; describe the screen and the menu path instead.

## Seasonal playbooks

| Season | Adjustment |
|---|---|
| Ramadan | Shifted hours to match evening peaks; shorter first-response targets published in advance; reduced-hours banner in-app |
| Hajj | Expect fleet and rental demand; pre-brief agents on capacity questions |
| Saudi National Day | Promotions traffic; confirm campaign tooling works before the week |
| Year-end | ZATCA and VAT crunch; extra Tier 2 coverage; certificate renewal reminders sent early |

## Escalation to engineering

1. Reproduce or capture exact steps, tenant id, and timestamp.
2. Attach the request id from the response header when available.
3. Redact customer names and phone numbers from attachments.
4. Set severity honestly; a Sev-1 pages people.
5. Keep the customer updated at least every 2 hours during a Sev-1.

## Support KPIs

| KPI | Target |
|---|---|
| First-response SLA attainment | 95% or higher |
| Tier 1 resolution share | 80% |
| CSAT on closed tickets | 4.5 of 5 or higher (last reported 4.6) |
| Ticket backlog older than 5 days | 0 for Pro and above |
| Knowledge-base deflection | Rising quarter on quarter `[to confirm]` |

## Open items

- Confirm the ticketing tool and whether SLA timers are automated.
- Confirm business-hours definition used for SLA (Saudi working week, Ramadan hours).
- Confirm the status page URL.
- Confirm current tier naming for customer-facing SLA statements.
