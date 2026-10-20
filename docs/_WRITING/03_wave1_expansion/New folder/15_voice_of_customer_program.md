# Voice of Customer Program — SalisAuto / SLIS-GMS

## Executive Summary
A Voice of Customer (VoC) program turns scattered customer feedback into product, operational, and commercial decisions. SalisAuto's VoC integrates structured signals (NPS, CSAT, churn interviews), unstructured signals (support tickets, chat, sales call transcripts), and observational signals (telemetry, app usage). The program is governed by a cross-functional VoC council, publishes a monthly "What customers are telling us" report consumed by leadership, and is the source-of-truth feed into roadmap prioritization. This document defines the survey architecture, the closed-loop response process, the analytics stack, and how feedback is translated into shipping product and operational changes.

## Table of Contents
1. VoC Philosophy and Signal Hierarchy
2. Survey Architecture
3. Unstructured Signal Capture
4. Closed-Loop Response Process
5. VoC Council Governance
6. Analytics, Themes, and Roadmap Translation
7. Saudi/Gulf Specificity

## 1. VoC Philosophy and Signal Hierarchy
Three principles anchor the program:
- **Behavior > sentiment > survey.** What customers do (cancel, expand, refer) outweighs what they say in interviews, which outweighs what they tick on a survey.
- **Closed-loop is mandatory.** Every meaningful piece of feedback receives a response. Survey-without-response trains customers that we don't listen, suppressing future signal.
- **The signal is the operating system.** VoC is not a marketing artifact; it directly drives roadmap, ops priorities, and renewal strategy.

Signal hierarchy (most-to-least weighted):
1. Churn interviews (90% of operational truth lives here)
2. Win/loss interviews
3. Support escalations
4. Lost expansion conversations
5. NPS detractor verbatim
6. NPS promoter verbatim (for advocacy)
7. CSAT comments
8. Aggregate NPS/CSAT scores
9. Survey numeric scores in isolation

We deliberately rank churn interviews highest because they're the most expensive signal to ignore. If a customer churned and we don't know why, every other VoC investment is undermined.

## 2. Survey Architecture

| Survey | Trigger | Audience | Frequency | Length |
|--------|---------|----------|-----------|--------|
| Relationship NPS | Quarterly anniversary | All accounts, primary contact | Quarterly | 1 score + 1 open-text |
| Transactional CSAT | Workshop visit close, ticket close | All transactions | Per event | 1 score + 1 open-text |
| Onboarding survey | T+30, T+90 of new contract | Buyer + primary user | Per event | 5 questions |
| Churn exit interview | Within 14 days of churn notice | Decision maker | Per event | 30-min call |
| Win/loss interview | 30-60 days post-decision | Decision maker | Per event | 30-min call |
| Annual deep-dive | Q3 each year | Strategic + Mid-Market | Annual | 45-min call |

Survey discipline rules:
- One survey per customer per 30-day window (across all surveys) — we do not over-survey.
- Open-text always offered, never required.
- Bilingual (Arabic primary for Saudi customers, English option always available).
- Mobile-first (SMS/WhatsApp delivery in addition to email — Saudi customer email response rate is ~12% vs SMS at 34%).

## 3. Unstructured Signal Capture
Structured surveys capture 20% of available signal. The other 80% lives in:
- **Support tickets and chat** — categorized at intake, sentiment-scored at close, thematically tagged weekly.
- **Sales call recordings** — transcribed and parsed for objection types, competitor mentions, feature requests.
- **CSM call notes** — structured field for "customer pain mentioned" required on every call log.
- **WhatsApp messages from field operations** — opt-in archive; field engineers paste customer quotes into a shared channel for capture.
- **Social and review monitoring** — Google reviews, Twitter/X mentions, regional automotive forums.

A weekly theme-tagging job, partially automated (LLM-assisted with human review), categorizes signals against a controlled taxonomy of ~80 themes (e.g., "parts-availability-Khurais", "Arabic-UI-quality", "invoice-clarity"). Themes are reviewed monthly for accuracy and pruned/added quarterly.

## 4. Closed-Loop Response Process
Every detractor (NPS 0-6) receives outreach within 48 hours: a CSM call, not an email, no exceptions. The call follows a script:
1. Thank them for the feedback.
2. Acknowledge specifically what they said.
3. Ask one clarifying question.
4. State what action we will take and when.
5. Commit to follow-up date.
6. Follow up on that date.

CSAT detractors at the transaction level receive workshop-manager outreach within 24 hours. The workshop manager (not corporate) is the one who calls — relationship repair lives where the experience happened.

NPS promoters (9-10) receive a different outreach: thank-you + reference/case-study invitation + referral ask. Roughly 8% convert to a documented advocacy action.

Closed-loop is audited: monthly sample of 30 detractor responses to verify the call happened and a follow-up was logged.

## 5. VoC Council Governance
The VoC Council meets every 4 weeks. Members: Head of CS (chair), Head of Product, Head of Workshop Ops, Head of Engineering, RevOps lead, one rotating CSM, one rotating workshop manager. Agenda:
- Review the month's themes (top 10 by volume + top 5 by severity)
- Review closed-loop quality sample
- Decide on this month's "one big thing" — one theme that crosses a threshold and requires a roadmap or operational commitment
- Track previous "one big things" through to shipping

The council does not have unilateral spending authority but does have a published commitment that 1 in 4 quarterly product roadmap items will come from VoC themes. This forces real translation, not just listening theater.

## 6. Analytics, Themes, and Roadmap Translation

```
SIGNAL -> CAPTURE -> TAGGING -> AGGREGATION -> THEME -> COMMITMENT -> SHIPPED
```

The translation chain from raw signal to shipped change is the most common point of failure. We instrument it explicitly:

| Stage | Metric | Target |
|-------|--------|--------|
| Capture | % feedback captured into system | >85% |
| Tagging | % feedback theme-tagged within 7 days | >90% |
| Theme | # validated themes per quarter | 30-40 |
| Commitment | # themes converted to roadmap items | 8-12 per quarter |
| Shipped | # commitments shipped within target | >70% |

A monthly "What customers are telling us" report (4 pages) is published to all employees. It includes top themes, anonymized verbatim quotes, what we are doing about each, and a "shipped this month" section. The report has become an internal cultural artifact — employees from Finance and HR cite it as their connection to customer reality.

## 7. Saudi/Gulf Specificity
- **WhatsApp dominance.** Survey delivery defaults to WhatsApp for SMS-opted-in customers; response rates are ~2.8x email.
- **Voice over text.** Many fleet managers prefer a 5-minute voice call over a written survey. We accommodate by offering a "we'll call you for 5 minutes" option on NPS that converts at ~22%.
- **Hierarchy and honesty.** Senior Saudi executives may avoid direct criticism on surveys but reveal more in private interviews. We over-invest in interview-based VoC for Strategic accounts.
- **Wasta and politeness.** Surveys must not feel transactional. Personalized openings ("Mr. Ahmad, your continued partnership matters") double response rates.
- **Bilingual nuance.** Arabic and English are not direct translations — survey items are co-developed, not translated, with a Saudi UX writer.
- **Female respondents.** Increasingly important segment; female fleet managers and procurement leads value the option of female CSM outreach where appropriate.

## Three Use Cases
1. **Inspection app Arabic UI.** Q2 2025 NPS verbatim and support tickets converged on "the inspection app's Arabic is awkward." Theme escalated to VoC Council. Two-month sprint with Saudi UX writer rebuilt 240 strings. NPS for inspection app workflow rose 18 points; CSAT on workshop close rose 9 points.
2. **Invoice clarity initiative.** Multiple churn interviews cited "we never understood your invoices." VoC Council made invoice clarity the "one big thing" for Q3. Finance redesigned the invoice template (1 page summary + detailed line items by vehicle), added Arabic + English, embedded QR code to digital portal. DSO improved 7 days; churn intent in subsequent NPS dropped from 12% to 4%.
3. **Khurais workshop parts-availability theme.** Six straight weeks of theme tagging showed Khurais parts-availability as the dominant complaint. Operational change: dedicated parts buffer at Khurais + daily replenishment from central hub. NPS for Khurais customers rose 31 points in 90 days.

## Related Topics
- `11_customer_health_score_design.md` — VoC feeds the relationship signal
- `12_quarterly_business_review_template.md` — QBR amplifies VoC signal
- `theme_17/02_kpi_okr_design.md` — VoC themes feed company OKRs
- `theme_16/04_female_customer_journey.md` — VoC adaptation for female buyers

## Sources
- VoC operating manual v1.4
- Monthly customer reports, FY25 archive
- Internal NPS analysis FY24-FY25
- Churn interview corpus (n=43)

## Audiences
Primary: VoC council members, CSM team, Product.
Secondary: Workshop managers, Engineering, Marketing (case studies), Executive team.
