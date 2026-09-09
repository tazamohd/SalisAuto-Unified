# Support Process and Escalation

| | |
|---|---|
| **Audience** | Support agents, CSMs, engineering on-call, Tech Lead, Founder |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_help_center_design.md](01_help_center_design.md), [03_faq_and_troubleshooting_digest.md](03_faq_and_troubleshooting_digest.md), [../21_Crisis_Management_and_Business_Continuity/03_crisis_communications_playbook.md](../21_Crisis_Management_and_Business_Continuity/03_crisis_communications_playbook.md), [../10_Customer_Support_and_Experience](../10_Customer_Support_and_Experience) |

## Summary

This document sets the operating mechanics of SALIS AUTO support: channels and queues, tiers, severity definitions, SLA timers by subscription tier, routing rules, escalation gates, tagging, macros, and the audit rhythm. It is the level of detail that lets a new agent be productive in week one and lets a customer know exactly what to expect when they raise a ticket.

## Channels

| Channel | Primary use | First-response target |
|---|---|---|
| In-app chat | Quick how-to, account changes | Premium < 2 h; Standard < 4 h; Basic < 8 h |
| Email (support@salisauto.app) | Long-form, attachments | Premium < 4 h; Standard < 8 h |
| WhatsApp Business | Saudi-prevalent; fastest for owners | < 1 h in business hours |
| Phone (Premium, scheduled) | Sev-1, Sev-2, chains | < 30 min acknowledgement for Sev-1 |
| Status page | Outage broadcasts | Continuous; updated within 15 min of a detected Sev-1 |

Tier naming note: the support operations plan uses Starter / Growth / Pro+; this handbook maps them to Basic / Standard / Premium per the product fact sheet.

## Contractual SLA response times

Two SLA schedules exist in the source material; the production SLA is authoritative for contracts unless a signed order form says otherwise.

| Priority | Basic | Standard | Premium |
|---|---|---|---|
| P1 critical (production SLA) | 24 h | 8 h | 2 h |
| P2 (production SLA) | 48 h | 24 h | 8 h |
| P3 and P4 (production SLA) | 5 business days | 3 business days | 1 business day |
| Severity 1 (sales/legal template) | 2 h business hours | 1 h, 24/7 | 30 min, 24/7 |
| Severity 2 (template) | 8 h | 4 h | 2 h |
| Severity 3 (template) | 24 h | 8 h | 4 h |

Uptime commitments: 99.5% / 99.9% / 99.95% with monthly downtime allowances of 3.6 h / 43 min / 22 min and service credits of 5% / 10% / 15% of the monthly fee. Announced maintenance is excluded.

## Severity definitions

| Severity | Definition | Examples |
|---|---|---|
| Sev-1 | Tenant cannot operate | Login broken, billing wrong, ZATCA failing, suspected data leak, platform down, auth failure, database unavailable |
| Sev-2 | Major workflow broken, workaround exists | Payment gateway down with manual recording possible |
| Sev-3 | Minor or edge case | Report filter misbehaves for one date range |
| Sev-4 | Cosmetic or feature request | Label alignment, "please add" |

## Tiers

| Tier | Who | Handles | Target |
|---|---|---|---|
| Tier 1 | Support agent | Account questions, password resets, basic config, billing-light, navigation | Resolves 80% of tickets |
| Tier 2 | CSM | Workflow questions, multi-branch config, ZATCA certificate setup, training, accountant integration | Escalation rate from Tier 1 < 25% |
| Tier 3 | Engineering | Bugs, data issues, performance, ZATCA failure debugging | Severity-gated |
| Tier 4 | Tech Lead | Sev-1 and Sev-2 incidents per the crisis playbook | Sev-1 acknowledged < 15 min, resolved < 4 h |

## Routing rules

1. New ticket → triage queue (Tier 1).
2. Tag `billing` → Finance queue.
3. Tag `cert` or `compliance` → CSM queue (Tier 2).
4. Tag `bug` → engineering queue (Tier 3) after a severity gate.
5. Sev-1 or Sev-2 → auto-page on-call and open a war-room channel.
6. Premium tenant with Sev-1 → Founder notified within 15 minutes.
7. Loyalty Gold-tier customer → dedicated hotline path regardless of plan.

## SLA timer rules

- Timer starts at ticket creation.
- Pauses on "awaiting customer"; auto-resumes after 48 hours of customer silence.
- Breach alarm at 75% of SLA elapsed.
- Hard breach triggers automatic escalation, an apology macro, and the service credit.
- Weekly SLA report shared at all-hands.

## Tagging taxonomy

Every ticket carries one tag from each vocabulary:

| Vocabulary | Values |
|---|---|
| Product area | auth, job_card, parts, invoicing_zatca, customer_portal, payments, reporting, mobile_pwa, api, billing, branding |
| Issue type | how_to, bug, outage, feature_request, training, billing_question, cert, migration, pricing |
| Persona | owner, manager, advisor, technician, accountant, parts_agent, customer_service, end_customer |
| Saudi context | ramadan, hajj, national_day, season, none |

Tag-quality audit target: 95% accurate.

## Macro library (starter set)

Maintained bilingually, Arabic primary. M01 welcome and onboarding link; M02 password reset; M03 ZATCA certificate renewal; M04 add user or change role; M05 multi-branch configuration; M06 Mada payment failed; M07 invoice cancelled or credit note; M08 customer portal not loading; M09 technician PWA install; M10 migration kickoff; M11 pricing or upgrade; M12 Sev-1 acknowledgement; M13 outage broadcast; M14 apology and credit on SLA miss; M15 feature-request acknowledgement; M16 customer-of-the-quarter invite; M17 and M18 NPS follow-ups; M19 renewal reminder at T-30; M20 cancellation confirmation with data export.

## Escalation procedure (Sev-1)

1. Agent confirms symptoms against the troubleshooting digest and rules out configuration (missing integration key, wrong role).
2. Agent applies Sev-1 tag; system pages on-call and opens the war room.
3. Incident commander (default Tech Lead) acknowledges within 15 minutes and posts the first internal update.
4. Status page updated within 15 minutes; in-app banner within 30; email and WhatsApp within 60 minutes (Arabic and English).
5. Updates every 30 minutes until resolved; resolution notice within 30 minutes of restoration.
6. Postmortem published within 5 business days; KB article created if customer-actionable.

## Voice and tone

Arabic primary in the Saudi business register. Empathetic, never defensive. "We" for systemic issues. A specific next step at the end of every reply, with a time-bound commitment ("by end of day Sunday"). No "as per our records".

## Seasonal playbooks

| Season | Adjustment |
|---|---|
| Ramadan | Reduced mid-day shift; auto-response states hours; escalations remain 24/7 |
| Hajj | Volume expected from Makkah, Madinah, Jeddah; pre-briefed macros for fleets in transit |
| National Day | Brand acknowledgement; reduced hours communicated in advance |
| Year-end ZATCA and VAT crunch | Pre-positioned macros; Tier 2 surged; webinars linked from KB |

## Audit rhythm and KPIs

Daily queue health; weekly tag distribution and CSAT trend; monthly per-agent quality review of five random tickets; quarterly KB freshness and escalation-pattern review; annual taxonomy refresh.

| KPI | Target |
|---|---|
| First-response SLA hit | Premium ≥ 95%, Standard ≥ 92%, Basic ≥ 88% |
| First-contact resolution | ≥ 60% |
| CSAT per ticket | > 4.5 / 5 |
| Sev-1 acknowledgement | < 15 min |
| Sev-1 resolution | < 4 h |
| Agent certification | 100% within 30 days |

## Open items

- Confirm which SLA schedule (production or template) is attached to current customer contracts `[to confirm]`.
- Select the support platform (Intercom or HubSpot Service Hub) `[to confirm]`.
- Publish the status page subdomain.
