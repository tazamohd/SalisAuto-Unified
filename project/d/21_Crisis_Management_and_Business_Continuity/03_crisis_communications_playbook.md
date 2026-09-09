# Crisis Communications Playbook

| | |
|---|---|
| **Audience** | Founder, communications lead, customer lead, legal lead, incident commanders, CS and support |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_business_continuity_plan.md](01_business_continuity_plan.md), [02_disaster_recovery_strategy.md](02_disaster_recovery_strategy.md), [../17_Help_Center_and_Support/02_support_process_and_escalation.md](../17_Help_Center_and_Support/02_support_process_and_escalation.md), [../19_Partnerships_and_Stakeholders/03_government_and_public_affairs.md](../19_Partnerships_and_Stakeholders/03_government_and_public_affairs.md) |

## Summary

This playbook governs what SALIS AUTO says, to whom, in what order, and how fast when something goes wrong. It covers the crisis taxonomy, the first sixty minutes, standing statement templates, channels, roles, the customer notification ladder, regulator notification, media handling, and post-crisis review. Arabic comes first; the Founder is the voice for serious matters; silence is a choice, never a default.

## Principles

1. Tell the truth fast, accurately, and in Arabic first.
2. Own the timeline before someone else writes it.
3. Customer first, regulator second, market third.
4. The Founder speaks for the company in serious matters.
5. "No comment" is a comment; choose silence deliberately.

## Crisis taxonomy

| Tier | Trigger examples | Lead |
|---|---|---|
| 1 Existential | Confirmed data breach requiring regulator notification; ZATCA failure across hundreds of customers; regulator enforcement; fatal safety incident at a customer; major lawsuit; CEO unavailable | Founder |
| 2 Material | Sev-1 outage over 4 hours; payment partner failure; significant security finding; public complaint from a large customer; key executive departure | Founder plus function lead |
| 3 Visible | Sev-2 outage; sustained negative reviews; minor regulator inquiry; social-media storm | Function lead |
| 4 Managed | Negative review; routine complaint | CS and support |

## The first sixty minutes

1. **Confirm** the facts. No statements before facts.
2. **Convene** the war room: Founder, Tech Lead, GTM lead, Legal, Ops.
3. **Classify** the tier.
4. **Contain** the technical or operational issue (runbooks).
5. **Communicate internally**: one channel is the source of truth; the scribe starts the timeline.
6. **Prepare the customer holding statement** in Arabic and English for Tier 1 and 2.

## Standing statement templates

| Situation | Holding statement (English; Arabic is primary) |
|---|---|
| Data incident (Tier 1) | "We are investigating a security event that may have affected some customer data. Customer protection is our priority. We are working with our security team and relevant authorities. We will share details once verified. Affected customers will be contacted directly." |
| Outage (Tier 2) | "SALIS AUTO is currently experiencing degraded performance. Our team is on it. Live status is on our status page. We will update every 30 minutes until resolved." |
| ZATCA clearance issue (Tier 2) | "We are seeing intermittent issues with ZATCA invoice clearance. Invoices are queued and will be cleared automatically when the issue resolves. No invoice is lost." |
| Executive departure (Tier 2) | "<Name> is leaving SALIS AUTO effective <date>. We thank them for their contributions. <Successor> will assume responsibilities. The business continues without interruption." |
| Always usable | "We are reviewing the matter and will share information when appropriate." |

Templates are pre-approved by Legal; only facts are inserted during an incident.

## Channels

| Channel | Use |
|---|---|
| Status page | Every Tier 1 to 3 technical incident; bilingual |
| In-app banner | Outages and degraded modes |
| Email to customers | Tier 1 and 2 |
| WhatsApp Business broadcast (opt-in) | Tier 1 and 2; fastest reach for owners |
| LinkedIn (Founder and brand) | Tier 1 and 2 narrative |
| X / Twitter (brand) | Short updates |
| Press release and briefings | Tier 1 only, via a Saudi PR partner on retainer |

## Roles

| Role | Responsibility |
|---|---|
| Incident Commander | Technical and operational response (default Tech Lead) |
| Communications Lead | External messaging and channel timing |
| Customer Lead | Customer-facing communications and inbound questions |
| Legal Lead | Regulator and lawyer communications |
| Founder | Public face of Tier 1 incidents; final approval on Tier 1 and 2 statements |
| Scribe | Maintains the timeline and decision log |

## Customer notification ladder

| Step | Deadline |
|---|---|
| Internal war-room post | 15 minutes |
| In-app banner | 30 minutes |
| Email plus WhatsApp | 60 minutes |
| Status page updates | Every 30 minutes while active |
| Resolution notice | Within 30 minutes of restoration |
| Postmortem published | Within 5 business days |

Support macros M12 (Sev-1 acknowledgement) and M13 (outage broadcast) carry these messages; M14 handles the apology and service credit on SLA miss.

## Regulator notification

| Regulator | Trigger | Deadline |
|---|---|---|
| SDAIA | Confirmed PDPL breach | 72 hours |
| ZATCA | Service event affecting customer compliance | Per developer-program guidelines |
| NCA | Cyber incident under applicable rules | Per NCA reporting requirements |
| Sectoral | As advised by Legal | Case by case |

Legal owns the wording and the filing; the Founder is informed before submission.

## Media management (Tier 1)

- Single spokesperson: the Founder.
- Pre-approved Q&A document maintained with the PR partner.
- No on-the-record statements by anyone else; staff are briefed to redirect inquiries.
- Social-media monitoring active for the duration; no engagement with speculation.

## Internal communication

- All-hands message at declaration, every 4 hours during, and at resolution.
- Staff receive the customer statement before customers do so they can answer consistently.
- Nobody outside the war room speaks externally.

## After the crisis

1. Postmortem within 5 business days, blameless, published to customers when customer-facing.
2. Timeline and decision log archived.
3. Statement templates updated if any proved wrong or slow.
4. Improvement items tracked with the BCP drill queue.
5. Customer follow-up: CSMs contact affected Premium and chain accounts personally; NPS detractor macro for others.

## Seasonal sensitivity

Ramadan, Hajj, and National Day change tone and timing; a crisis during these periods uses the seasonal macro language and respects reduced hours for non-urgent follow-up while keeping escalations 24/7.

## Open items

- Confirm the status page subdomain and the PR partner on retainer `[to confirm]`.
- Translate and legally approve all templates in Arabic.
- Confirm WhatsApp broadcast opt-in coverage across tenants.
