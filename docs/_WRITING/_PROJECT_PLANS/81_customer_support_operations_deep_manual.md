# 81 — Customer Support Operations Deep Manual

## 1. Why this exists

Plan 14 set strategy; this manual sets the operating mechanics. Macros, queue rules, SLA timers, tagging taxonomy, escalation gates, agent training rhythm. The level of detail that lets a new support agent become productive in week one.

## 2. Channels and queues

| Channel | Primary use | SLA target (first response) |
|---|---|---|
| In-app chat | Quick how-to, account changes | < 2 h (Pro+) / < 4 h (Growth) / < 8 h (Starter) |
| Email (support@) | Long-form, with attachments | < 4 h (Pro+) / < 8 h (Growth) |
| WhatsApp Business | Saudi-prevalent; fastest for owners | < 1 h business hours |
| Phone (Pro+ scheduled) | Sev-1 / Sev-2 / chains | < 30 min ack for Sev-1 |
| Status page | Outage broadcasts | continuous |

## 3. Tier-1 vs Tier-2 vs Tier-3

- **Tier-1.** Support agent. Account questions, password resets, basic config, billing-light, navigation. 80% target.
- **Tier-2.** CSM. Workflow questions, multi-branch config, ZATCA cert setup, training, accountant integration.
- **Tier-3.** Engineering. Bugs, data issues, performance, ZATCA failure debugging.
- **Tier-4.** Tech Lead. Sev-1 / Sev-2 incidents per plan 30.

## 4. Severity definitions

- **Sev-1.** Tenant can't operate (login broken, billing wrong, ZATCA failing, data leak).
- **Sev-2.** Major workflow broken, workaround exists.
- **Sev-3.** Minor or edge-case.
- **Sev-4.** Cosmetic / feature request.

## 5. Tagging taxonomy

Every ticket must carry tags from these vocabularies:
- **Product area:** auth / job_card / parts / invoicing_zatca / customer_portal / payments / reporting / mobile_pwa / api / billing / branding
- **Issue type:** how_to / bug / outage / feature_request / training / billing_question / cert / migration / pricing
- **Persona:** owner / manager / advisor / technician / accountant / parts_agent / customer_service / end_customer
- **Saudi-context:** ramadan / hajj / national_day / season / none

## 6. Macros library (top 20 starters)

- M01 — Welcome + onboarding link
- M02 — Password reset
- M03 — ZATCA cert renewal
- M04 — Add user / change role
- M05 — Multi-branch config request
- M06 — Mada payment failed
- M07 — Invoice cancelled / credit note
- M08 — Customer portal not loading
- M09 — Technician PWA install instructions
- M10 — Migration assistance kickoff
- M11 — Pricing question / upgrade
- M12 — Sev-1 acknowledgement
- M13 — Outage broadcast (in-app + email + WhatsApp)
- M14 — Apology + credit on SLA miss
- M15 — Feature-request acknowledgement (kindly closed)
- M16 — Customer-of-the-quarter invite
- M17 — NPS follow-up (detractor)
- M18 — NPS follow-up (passive)
- M19 — Renewal reminder (T-30)
- M20 — Cancellation confirmation + data export

Each macro maintained bilingually (Arabic primary).

## 7. Queue rules (routing)

- New ticket → triage queue (Tier-1)
- Tagged "billing" → Finance queue
- Tagged "cert" or "compliance" → CSM queue (Tier-2)
- Tagged "bug" → engineering queue (Tier-3) with severity gate
- Sev-1 / Sev-2 → auto-page on-call + war-room channel
- Pro+ tenant + Sev-1 → Founder notified within 15 min

## 8. SLA enforcement

- Timer starts at ticket creation
- Pauses on awaiting-customer (with auto-resume after 48 h customer silence)
- Breach alarm at 75% of SLA
- Hard breach = automatic escalation + apology + credit
- Weekly SLA report at all-hands

## 9. Knowledge-base discipline

- Every resolved ticket asks: "is this a KB article?"
- KB authors: senior support + CSM
- KB review: monthly for top-20 articles
- Self-serve deflection target: > 30% by Y2

## 10. Agent training rhythm

- Week 1: shadow, KB tour, macros memorization
- Week 2: own tickets with senior review
- Week 3: solo with sample audits
- Month 1: certification (internal SLIS-GMS Support Cert)
- Quarterly: macro refresh, product update training, voice-of-customer review
- Annual: external customer-service training day

## 11. Voice / tone in support

- Arabic primary (Saudi business register)
- Empathetic, never defensive
- "We" not "I" for systemic issues
- Specific next-step at end of every response
- Time-bound commitments ("by end of day Sunday")
- No "as per our records" — use plain language

## 12. Audit cadence

- Daily: queue health (oldest open, SLA at-risk)
- Weekly: tag distribution, CSAT trend, top issues
- Monthly: per-agent quality review (5 random tickets each)
- Quarterly: KB freshness audit, escalation-pattern review
- Annually: full taxonomy refresh

## 13. CSAT loop

- Auto-survey after ticket close (1-question scale)
- Detractors (1-2) auto-routed to CSM for follow-up call
- Passives nudged at next interaction
- Promoters offered advocacy invite (plan 61)

## 14. Tooling

- Support platform: Intercom or HubSpot Service Hub (decision per stage)
- WhatsApp Business API
- Status page (own subdomain)
- KB platform (Notion / Helpjuice / Zendesk Guide)
- Macro/template management
- Reporting / analytics integrated

## 15. Special-case playbooks

### 15.1 Ramadan hours
- Reduced agent shift mid-day
- Auto-response acknowledges schedule
- Escalations remain 24/7

### 15.2 Hajj season
- Anticipated volume in Mecca / Madinah / Jeddah customers
- Pre-briefed macros for fleet customers in transit

### 15.3 Saudi National Day
- Brand-message acknowledgement
- Reduced hours communicated upfront

### 15.4 Year-end (ZATCA + VAT crunch)
- Pre-positioned macros
- Tier-2 surged to cover compliance questions
- Pre-recorded webinars linked from KB

## 16. KPIs

| KPI | Target |
|---|---|
| First-response SLA hit (Pro+) | >= 95% |
| First-response SLA hit (Growth) | >= 92% |
| First-response SLA hit (Starter) | >= 88% |
| First-contact resolution | >= 60% |
| CSAT (per ticket) | > 4.5 / 5 |
| Tag-quality audit | >= 95% accurate |
| KB self-serve deflection | >= 30% by Y2 |
| Sev-1 acknowledgement | < 15 min |
| Sev-1 resolution | < 4 h |
| Escalation rate (Tier-1 → 2) | < 25% |
| Agent quality audit score | > 4.5 / 5 |
| Agent training certification | 100% within 30 days |
