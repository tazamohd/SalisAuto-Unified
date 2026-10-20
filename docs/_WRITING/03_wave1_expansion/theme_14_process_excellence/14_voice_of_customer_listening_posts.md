# Voice of Customer — Multi-Channel Listening Posts & Integrated Dashboard

## Executive Summary

A single survey is not Voice of Customer. Real VoC is a continuous, multi-channel listening system that turns scattered customer signals — surveys, support tickets, app reviews, social posts, sales-call transcripts, technician notes — into prioritised actions and product changes. This document defines SalisAuto's listening-post network: which channels we ingest, how we extract signal from each, how the signals fuse into one customer-experience graph, and the operating cadence that turns insight into change. It complements the foundational VoC document (`03_voc_voice_of_customer_listening.md`) by deepening the channel-by-channel mechanics and dashboard architecture.

## Table of Contents

1. Why Multi-Channel VoC
2. Channel Inventory
3. Signal Extraction by Channel
4. Identity Resolution and the Customer-Experience Graph
5. Integrated Dashboard Architecture
6. Operating Cadence and Closed Loop
7. Governance, Privacy, Ethics
8. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why Multi-Channel VoC

Single-channel VoC programmes systematically miss the customers who don't answer surveys (~70% of our base), don't post on social (~85%), and never escalate to support unless something is broken (the silent majority). They also bias toward the loudest, most articulate voices, which skew product roadmap toward edge-case asks and away from the median experience.

Multi-channel listening corrects this with three mechanics:

1. **Triangulation** — the same insight surfacing in three independent channels is far more reliable than one survey result.
2. **Population coverage** — different channels capture different segments; together they approximate the whole.
3. **Temporal continuity** — surveys are episodic, but tickets, reviews and social are continuous.

The integration challenge is real: 11 channels, 5 languages (Arabic dialects matter), differing identifiers per channel, varying signal quality. The dashboard is where that complexity is hidden from the executives consuming the insight.

## 2. Channel Inventory

| # | Channel | Volume / month | Latency | Primary signal |
|---|---|---|---|---|
| 1 | Post-service survey | ~6,200 | 1-3 days | NPS + drivers |
| 2 | Quarterly relationship survey | ~1,800 | quarterly | NPS-R + open-text |
| 3 | App store reviews (iOS/Android) | ~280 | hourly | Star + verbatim |
| 4 | Intercom / Zendesk tickets | ~3,400 | live | Issue & emotion |
| 5 | Call-centre transcripts (Voiqal) | ~9,100 | 15m | Topic + sentiment |
| 6 | Sales-call transcripts (Gong) | ~1,400 | 1h | Objection + signal |
| 7 | Social listening (Brandwatch/Sprinklr) | ~1,200 | live | Mentions + sentiment |
| 8 | Google / Apple Maps reviews | ~190 | daily | Star + verbatim |
| 9 | Technician-side notes (SLIS-GMS) | ~7,800 | live | Operational friction |
| 10 | Detractor follow-up calls | ~400 | weekly | Deep qualitative |
| 11 | In-product feedback widget (Pendo) | ~520 | live | Feature-level |

Total: ~32,000 signals per month.

## 3. Signal Extraction by Channel

### Surveys (channels 1, 2)

Standard pipeline: capture → store in raw lake → topic-tag via LLM classifier → driver attribution (which subprocess drove the score) → sentiment polarity → driver-level NPS. Open-text is summarised with weekly digests per topic.

### App-store reviews (channel 3)

Scraped via ReviewKit; classified into: feature-request, bug-report, praise, churn-signal. Each review is matched to a release version to attribute regressions.

### Tickets (channel 4)

Topic-modelled via fine-tuned classifier. Three derived metrics: First-Response Time, Resolution Time, Reopen Rate, plus a *frustration score* from text-sentiment trajectory across messages.

### Call-centre transcripts (channel 5)

ASR (Arabic dialect-tuned) → topic classifier (47 categories) → sentiment → call-outcome (resolved, escalated, churn-risk). Critical events flagged in real time.

### Sales-call transcripts (channel 6)

Gong's native pipeline + custom classifier for "objection" categories tied to product roadmap. Win-loss themes monthly.

### Social listening (channel 7)

Brand and competitor mention scraping across X/Twitter, TikTok, Instagram, YouTube, Reddit. KSA-Arabic dialect models from local vendor. Image/video content captioned by multimodal LLM.

### Maps reviews (channel 8)

Branch-level reviews are gold for operational management. Tagged by branch. Negative review triggers a workflow to branch GM.

### Technician notes (channel 9)

Tech-side observations like "customer asked again about price transparency" are an underused signal. LLM extracts themes and routes to product.

### Detractor calls (channel 10)

Highest-quality qualitative — structured guide, 30-minute calls with NPS detractors. Coded against a master theme tree.

### Pendo widget (channel 11)

In-product feedback tied to specific screens. Volume is low but precision is high (we know exactly where the friction occurred).

## 4. Identity Resolution and the Customer-Experience Graph

The hardest engineering problem in multi-channel VoC is identity resolution: matching the Twitter handle who tweeted about a poor experience to the customer record, the ticket, the survey response and the branch visit.

```
[Survey resp.] -+
[App review]   -+--> Identity Resolver --> Customer Profile
[Ticket]       -+
[Maps review]  -+
[Tweet]        -+
```

Resolution signals: email, phone, name (fuzzy), device fingerprint, app-store anonymised ID + opt-in, app-deeplink user-id pass-through, manual stitch by analyst.

Stitched records feed the **Customer-Experience Graph** — a Neo4j graph with nodes for customer, vehicle, visit, branch, technician, product-feature, ticket, survey, mention. Edges carry sentiment and time.

This unlocks queries like: "Show all customers who left a negative app review within 30 days of a service visit at branch X and who also opened a ticket." The answer is one Cypher query; the action is a personalised win-back call from the branch GM.

## 5. Integrated Dashboard Architecture

```
              Raw lake (S3)
                   |
        +----------+----------+
        |                     |
   Stream proc (Kinesis)   Batch (dbt + Snowflake)
        |                     |
        +----------+----------+
                   |
              Insights mart
                   |
       +-----------+-----------+
       |           |           |
   Exec dash  Branch dash   Product dash
```

### Dashboard layers

- **Executive dashboard (one screen, monthly cadence):** NPS trend, top 5 detractor themes, top 5 promoter themes, action backlog status, financial impact of closed loops.
- **Operational dashboard (branch GMs, daily):** branch NPS, ticket trends, Maps reviews to respond to, recovery actions in progress.
- **Product dashboard (PMs, weekly):** feature-level feedback, top requests, regression alerts.
- **Frontline dashboard (technicians, weekly):** personal-level NPS, customer kudos, coaching suggestions.

### Quality controls

- Each card shows sample size; small-N cards are dimmed.
- Sentiment models are evaluated against a labelled validation set quarterly.
- Drift alerts when topic distribution shifts >2 standard deviations.

## 6. Operating Cadence and Closed Loop

```
Daily      | Branch GMs review previous-day NPS + tickets + Maps
Weekly     | VoC Working Group (Ops, Product, CS, Marketing, Data)
Bi-weekly  | Detractor follow-up calls (CS team)
Monthly    | Executive review; action-backlog grooming
Quarterly  | Deep-dive analysis; segmentation refresh
Annual     | VoC programme audit; channel & methodology refresh
```

### Closed-loop discipline

For every individual detractor response, a personal follow-up within 48 hours, tracked in SLIS-GMS as a Customer-Recovery Workflow. For every systemic theme, an owner is assigned at the weekly VoC Working Group; status is reported at the monthly Executive review.

The "closed loop" KPI we track is **time-to-action**: from signal to a customer-visible change. Median target <30 days for tactical items, <90 days for strategic.

## 7. Governance, Privacy, Ethics

### Consent and privacy

- All survey channels carry PDPL-compliant consent text.
- Social listening is on public data only; private DMs require explicit opt-in.
- Call recording is announced and consent captured.
- Sentiment AI uses pseudo-anonymised IDs in model training.
- Retention: raw signals 24 months, aggregated insights 7 years.

### Ethics

- No surveillance of individual employees through customer feedback (technician-level NPS feeds coaching, not punishment).
- Bias audit on sentiment models per language quarterly.
- Customer right to opt out of all listening with single click.

### Roles

| Role | Responsibility |
|---|---|
| Head of CX | Programme owner |
| VoC Manager | Operational lead |
| Insights Analyst | Methodology & quality |
| Data Engineer | Pipelines & dashboards |
| Branch GM | Closed loop at branch |
| PM | Closed loop at product |
| Compliance | Privacy & consent |

## ASCII flow

```
[Signal]-> Ingest -> Classify -> Identity stitch -> Insight -> Action -> Outcome -> Verify
                                                                                ^
                                                                                |
                                                                              Survey
```

## Use Cases

**Use Case A — "Slow EV charge" theme.** Multi-channel triangulation surfaces 31 mentions of slow charging at the Jeddah Hub across tickets, surveys and Maps reviews over 2 weeks. Investigation reveals a power-quality issue on the supply phase to the EV bay. Fixed in 9 days; NPS in segment recovers in next survey cycle. Estimated revenue saved: SAR 220,000/year.

**Use Case B — Pricing-transparency theme.** Technician-side notes (channel 9) flagged a recurring "customer surprised by price" sentiment six weeks before it surfaced in surveys. Product responded with an in-app pre-arrival quote feature that contributed to a 4-point NPS uplift the next quarter.

**Use Case C — Detractor recovery.** A fleet operator left a low rNPS score citing slow communication. Within 24 hours the Head of CS called, owned the issue, set up a weekly cadence, and the account became a Net Promoter at the next survey cycle.

## Related Topics

- `03_voc_voice_of_customer_listening.md` (foundation)
- `04_qfd_quality_function_deployment.md`
- `08_kpi_gamification.md`
- `_TOPIC_DATA/Customer 360 architecture`
- `_TOPIC_AI/Arabic NLP and dialect models`

## Sources

- Bruce Temkin / Qualtrics XM Institute — Experience Management Maturity
- Forrester — VoC Programme Maturity Model
- MIT CISR — Customer Engagement Capability
- Saudi PDPL (Personal Data Protection Law)
- Gartner — Voice of the Customer market guide

## Audiences

CEO, COO, Head of CX, VoC Manager, Insights Analyst, Branch GMs, Product Managers, Engineering, Data Engineering, Customer Support, Marketing, Compliance / Privacy Officer, Independent Auditor.
