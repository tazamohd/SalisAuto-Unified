# Support Model and Tiers

| | |
|---|---|
| **Audience** | Support agents, customer success managers, engineering on-call, sales |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_customer_experience_features.md](02_customer_experience_features.md) · [03_voice_of_customer_program.md](03_voice_of_customer_program.md) · [../03_Business_and_Financials/03_pricing_and_sla_tiers.md](../03_Business_and_Financials/03_pricing_and_sla_tiers.md) · [../07_Quality_Assurance_and_Testing/03_bug_triage_and_release_criteria.md](../07_Quality_Assurance_and_Testing/03_bug_triage_and_release_criteria.md) |

## Summary

This document defines how SALIS AUTO supports and succeeds its customers: the split between Customer Success and Support, the customer journey and activation definition, the tiered service model, support channels and queues, tier-1 to tier-4 escalation, severity definitions, the onboarding playbook, customer health scoring, renewal and expansion motions, the macros library, and the KPIs each function owns.

## Customer Success versus Support

Customer Success owns the question "we paid you, did it work?" and measures activation, retention, and expansion. Support owns "something is broken, fix it" and measures responsiveness, resolution, and quality. They share data, not metrics.

## Customer journey and activation

```
Signup → Day 0 welcome (email + WhatsApp) → Day 1 onboarding call → Days 2 to 7 daily WhatsApp pulse
→ Week 2 check-in → Day 30 activation review and NPS → Day 60 usage review → Day 90 QBR (upper tiers)
→ Renewal alerts at T-90, T-60, T-30, T-7
```

A customer is activated only when all four are true: at least 5 job cards created, at least 1 invoice issued through ZATCA, at least 1 user other than the owner active, and at least 1 end-customer portal view. Anyone not activated by day 21 gets a CSM concierge intervention.

## Tiered service model

The planning documents use tier names Starter, Growth, Pro, Chain, and Enterprise; the commercial card uses Basic, Standard, Premium, and Enterprise. The mapping below is the operating assumption `[to confirm]`.

| Commercial tier | CSM access | Onboarding | Reviews | First response | Resolution target |
|---|---|---|---|---|---|
| Basic | Shared CSM pool, email | Standard 30-minute call or self-serve wizard | None | Under 8 business hours | 5 business days |
| Standard | Shared pool, WhatsApp | 60-minute call, week-1 check-in | Quarterly health check | Under 4 business hours | 3 business days |
| Premium | Named CSM | Full plan with 30, 60, 90-day reviews | Monthly check-in and QBR | Under 2 business hours | 1 business day |
| Chain (multi-branch) | Named CSM and manager | Multi-branch rollout playbook | Monthly, QBR, on-site in Year 1 | Under 1 hour | Per agreement |
| Enterprise | Named CSM and dedicated solutions engineer | Bespoke | Monthly, QBR, executive sponsor | Under 30 minutes for Sev-1 | Per agreement |

Contractual severity-based response times are in the pricing and SLA document; they take precedence over this table when they differ.

## Channels and queues

| Channel | Primary use | First-response target |
|---|---|---|
| In-app chat | How-to, account changes | Under 2 h (Premium+), 4 h (Standard), 8 h (Basic) |
| Email (support@salisauto.app) | Long-form with attachments | Under 4 h (Premium+), 8 h (Standard) |
| WhatsApp Business | Saudi-prevalent; fastest for owners | Under 1 h in business hours |
| Phone (Premium+, scheduled) | Sev-1, Sev-2, chains | Under 30 minutes acknowledgement for Sev-1 |
| Status page | Outage broadcasts | Continuous |
| Help centre | Self-serve | Always on |

## Escalation tiers and severity

| Tier | Who | Handles | Target share |
|---|---|---|---|
| 1 | Support agent | Account questions, password resets, basic configuration, billing-light, navigation | 80% |
| 2 | Customer Success Manager | Workflow questions, multi-branch configuration, ZATCA certificate setup, training, accountant integration | |
| 3 | Engineering | Bugs, data issues, performance, ZATCA failure debugging | |
| 4 | Tech Lead | Sev-1 and Sev-2 incidents | |

Severity: Sev-1 tenant cannot operate (login, billing, ZATCA, data leak); Sev-2 major workflow broken with workaround; Sev-3 minor or edge case; Sev-4 cosmetic or feature request.

Every ticket carries tags from four vocabularies: product area (auth, job_card, parts, invoicing_zatca, customer_portal, payments, reporting, mobile_pwa, api, billing, branding); issue type (how_to, bug, outage, feature_request, training, billing_question, cert, migration, pricing); persona; and Saudi context (ramadan, hajj, national_day, season, none).

## Onboarding playbook (universal)

1. **Pre-call (within 24 h of paid signup).** Welcome email (Arabic primary), WhatsApp from the CSM, calendar link.
2. **Onboarding call.** Confirm three primary use cases; configure branding, users, roles; create first three customers and vehicles; create first job card end to end; issue first sandbox invoice; set first appointment; agree the communication channel for 14 days.
3. **First 14 days.** Daily WhatsApp check-ins; push the owner to invite a manager or accountant and to issue a real invoice in week 2; capture friction for Product.
4. **Day 30 review.** Activation review, renewal-likelihood score, expansion flag, open-text feedback.

Persona-specific paths are in section 11.

## Customer health score

| Component | Points |
|---|---|
| Activation status | 0 to 30 |
| Recent usage trend | 0 to 25 |
| Ticket density and sentiment | 0 to 20 |
| NPS and qualitative pulse | 0 to 15 |
| Billing health | 0 to 10 |

Bands: Green (70 or more) expand; Yellow (40 to 69) nurture, reviewed weekly by the CSM; Red (under 40) rescue plan with a 14-day timeline. Monthly portfolio review with the Head of Customer Success.

## Renewal and expansion

Renewal: T-90 outreach with usage report; T-60 proposed contract; T-30 confirm payment method and close open tickets; T-7 confirm and invoice; Day 0 thank-you. Expansion signals: hitting tier limits (users, branches, invoices), engaging new modules, multi-branch demand, API usage. Plays: tier upgrade, add branches, add seats or roles, add modules (parts marketplace, insurance integration).

## Macros library (starters)

Welcome and onboarding link; password reset; ZATCA certificate renewal; add user or change role; multi-branch configuration; Mada payment failed; invoice cancelled or credit note; customer portal not loading; technician PWA install; migration kickoff; pricing or upgrade; Sev-1 acknowledgement; outage broadcast (in-app, email, WhatsApp); apology and SLA credit; feature request acknowledgement; customer-of-the-quarter invite; NPS follow-ups (detractor, passive); renewal reminder T-30; cancellation confirmation with data export.

## Saudi-context playbooks

Ramadan hours, Hajj season, Saudi National Day, and the year-end ZATCA and VAT crunch each have a special-case playbook covering staffing, response expectations, and proactive messaging.

## KPIs

| KPI | Target |
|---|---|
| Time to activation | Under 14 days |
| Activation rate by day 30 | Above 80% |
| Logo retention | Above 90% |
| Net revenue retention | Above 100% from Year 2 |
| CSAT per ticket | Above 4.5 / 5 (current 4.6) |
| NPS (quarterly) | Above 40 by Year 2 (current +62) |
| First-contact resolution | Above 60% |
| Tier-1 SLA hit rate | Above 95% |
| Sev-1 acknowledgement | Under 15 minutes |
| Knowledge-base deflection | Above 30% by Year 2 |

## Open items

- Confirm the mapping between planning tier names and commercial tier names.
- Confirm the support tooling of record (ticketing, macros, status page) `[to confirm]`.
