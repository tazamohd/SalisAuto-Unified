# Customer Success Automation — Playbooks, Triggers, and the CS-Bot

## Executive Summary

Customer Success at SalisAuto operates over 1,800 paying customers with a fully-loaded CSM headcount of 14. Without automation the math does not work — manual touch alone would dilute attention beyond what makes any single touch valuable. Automation closes the gap by handling the predictable, surfacing the anomalous, and reserving human CSM hours for the high-leverage moments where judgment, relationship, and persuasion matter. This document specifies SalisAuto's CS automation stack: the Gainsight-rooted playbook engine with 31 codified playbooks, the health-score trigger architecture, the automated outreach sequences (email, in-app, WhatsApp, Loom) tuned per lifecycle stage and per segment, the CS-bot that resolves ~62% of tier-1 questions before they touch a human, the escalation tree from automation to CSM to executive, and the operating principles that keep automation feeling human. The system is owned jointly by the VP CS and the CS Operations Lead.

## Table of Contents

1. The Automation Philosophy
2. The Playbook Library
3. Health-Score Trigger Architecture
4. Automated Outreach Sequences
5. The CS-Bot — Tier-1 Question Resolution
6. The Human Handoff
7. Personalisation Without Creepiness
8. Tooling and Architecture
9. KPIs and the Automation Dashboard
10. Practical Use Cases
11. Related Topics, Sources, and Audiences

## 1. The Automation Philosophy

SalisAuto's CS automation operates against three principles documented in the CS Operating Manual.

**Principle 1 — Automation handles the obvious; humans handle the meaningful.** A renewal reminder 90 days out is obvious. A renewal conversation with a customer whose health score is dropping is meaningful. The first should never need CSM hours; the second always should.

**Principle 2 — Automation is a force multiplier, not a replacement.** Every automated touch is one we could in principle do manually. We automate because doing it manually at 1,800-customer scale either consumes too much CSM time (low-leverage) or arrives too late (delayed health signal). Automation is judged by whether it improves outcomes, not by whether it shows up in a dashboard.

**Principle 3 — Every automated touch must be one a thoughtful CSM would endorse.** Before a sequence is launched, it is reviewed by a CSM and a customer (a willing Master Owner). If either flags the tone or timing as wrong, the sequence is revised. This review gate has killed 6 of the 41 sequences ever proposed since 2023.

### 1.1 The "Would a Human Send This?" Test

Every email, in-app message, and WhatsApp template carries a tag in the system: who authored it, who reviewed it, and when it was last refreshed. Anything older than 12 months without a refresh is flagged for review. Anything that has driven an unsubscribe or negative-feedback rate over 1.5% is auto-paused for review.

## 2. The Playbook Library

A playbook is a triggered sequence of automated and human actions tied to a specific customer scenario. SalisAuto maintains 31 codified playbooks as of 2026 Q2.

### 2.1 Playbook Categories

| Category | Count | Examples |
|---|---|---|
| Lifecycle stage transitions | 6 | Onboarding-to-Adoption, Adoption-to-Mature, Pre-Renewal-90, Pre-Renewal-30 |
| Health-score driven | 8 | Green-to-Yellow, Yellow-to-Red, Red-Recovery, Sustained-Green-Expansion |
| Adoption-driven | 7 | Feature-Underuse, Feature-Discovery, Module-Activation, Power-User-Recognition |
| Behavioural | 5 | Login-Dormant, First-Failure-Detected, Bulk-Action-Detected, Integration-Broken |
| Commercial | 3 | Expansion-Signal, Downgrade-Risk, Payment-Late |
| Relationship | 2 | Champion-Departed, New-Stakeholder-Detected |

### 2.2 Anatomy of a Playbook

Each playbook has a fixed structure documented in the Gainsight CTA (Call to Action) framework.

```
PLAYBOOK: Yellow-to-Red Health Decline
TRIGGER: Health score crosses below 50 for any customer with
         lifecycle_stage in [Adoption, Mature]
COOLDOWN: 14 days between triggers per customer

DAY 0  | Auto: Slack alert to assigned CSM + VP CS
DAY 0  | Auto: Gainsight CTA opens; SLA 24h to first response
DAY 0  | Auto: In-app banner to champion: "Your CSM is reaching out"
DAY 1  | Human: CSM diagnostic call (1:1, 45 min)
DAY 2  | Human: CSM authors Red Recovery Plan in Gainsight
DAY 3  | Auto: Email to champion with shared plan link
DAY 7  | Auto: Health re-check; if still <50, alert escalates to VP CS
DAY 14 | Human: CSM weekly check-in continues until score >65
DAY 30 | Auto: If still <50, founder paged
```

### 2.3 Playbook Governance

A monthly Playbook Review committee — VP CS, CS Operations Lead, two senior CSMs, and one Marketing rep — reviews the past 30 days of playbook fires by outcome. Playbooks that consistently fail to move the metric they target are revised or retired. Three playbooks were retired in 2025 for chronic underperformance.

## 3. Health-Score Trigger Architecture

The health score is the central nervous system of CS automation. Triggers fire on score changes, score thresholds, and score velocity.

### 3.1 The Score Components Recap

The health score (0–100) is computed nightly from seven weighted components (detailed in `02_customer_onboarding_playbook.md` §7 of the reference document). The seven components: login frequency (15%), module breadth (15%), job card volume (20%), invoice volume (15%), NPS pulse (10%), support burden (10%), milestone hit rate (15%).

### 3.2 Trigger Types

| Trigger Type | Definition | Example Playbook |
|---|---|---|
| Threshold crossing | Score moves above/below a band boundary | Green-to-Yellow, Yellow-to-Red |
| Sustained band | Score remains in band for N consecutive days | Sustained-Green-30 → Expansion-Signal |
| Velocity | Score change exceeds N points in M days | Sharp-Decline-Recovery |
| Component-specific | A single component crosses threshold | Login-Dormant fires on login-component <30 |
| Composite | Multiple components co-vary | Login-Dormant + Module-Drop = Disengagement-Alert |

### 3.3 The Anti-Whipsaw Rule

A customer whose score oscillates around a boundary should not be re-triggered constantly. Each playbook has a cooldown period during which the same trigger cannot re-fire. The default is 14 days, individually tuned for high-frequency playbooks (Login-Dormant) and low-frequency playbooks (Pre-Renewal-90).

### 3.4 The Composite Signal Catalogue

Beyond the seven raw components, the engine derives 16 composite signals updated daily. Examples:

- **Champion Engagement Index** — frequency and recency of the champion's logins, weighted higher than other users
- **Module Adoption Breadth** — count of distinct nav groups touched in the last 30 days
- **Workflow Completion Ratio** — % of started workflows reaching completion
- **Support-to-Adoption Ratio** — open tickets per active user
- **Integration Liveness** — count of in-scope integrations confirmed healthy

These composites feed both health-score components and standalone playbook triggers.

## 4. Automated Outreach Sequences

Outreach is sent across four channels — email, in-app, WhatsApp, and Loom — chosen per touch based on intent and audience.

### 4.1 Channel Selection Rules

| Channel | When |
|---|---|
| Email | Long-form context, retention-permanent records, multi-recipient |
| In-app | The user is in the product right now; urgency or feature discovery |
| WhatsApp | Relationship-warm, short-form, urgent attention needed |
| Loom | Personalised explanation; high-effort, high-leverage moments |
| Phone (CSM) | Anything where tone, judgment, or persuasion matters |

### 4.2 Lifecycle Sequences

A new customer experiences a defined sequence of automated touches during Onboarding alongside the human PM touches:

| Day | Touch | Channel | Purpose |
|---|---|---|---|
| 0 | Welcome + Academy login | Email | Activation |
| 2 | First-job-card encouragement | In-app | First value |
| 5 | "How's it going?" pulse | In-app + Email | Sentiment |
| 7 | Week-1 retro reminder | WhatsApp to champion | Calendar nudge |
| 14 | Tip-of-the-week curated | Email | Engagement |
| 21 | Academy progress reminder | Email | Training |
| 30 | Milestone celebration | Email + in-app banner | Recognition |
| 45 | CSM introduction | Loom | Relationship |
| 60 | Module-discovery tip | In-app | Breadth |
| 75 | Pre-graduation pulse | Email | Sentiment |
| 90 | Graduation packet | Email | Closure |

Sequences are paused if the CSM marks the customer as "human-only touch" during a sensitive moment.

### 4.3 The Tip-of-the-Week Engine

The TOTW engine is a weekly automated email with a single curated operational tip, selected for the recipient based on what features they have not yet adopted. Selection rules:

- Pick a tip the customer would benefit from (under-adopted feature)
- Skip tips the customer has already mastered (heavy usage)
- Rotate categories to avoid same-topic boredom
- Bilingual auto-selection based on `primary_language`

TOTW achieves a 38% open rate and 9% click-through, materially above SalisAuto's other lifecycle email programs.

### 4.4 The In-App Banner System

In-app banners are reserved for moments where the user is in-product and presented with a contextually relevant nudge. Hard rules:

- Maximum 1 banner per user per session
- Maximum 3 banners per user per week
- Dismissable persistently (a dismissed banner does not return)
- Targeted by user role, not just customer (a technician sees technician-relevant banners)

## 5. The CS-Bot — Tier-1 Question Resolution

The CS-Bot is a retrieval-augmented LLM agent that answers tier-1 customer questions in the help widget and the WhatsApp Business channel. It went live in Q3 2024 and has matured through three versions.

### 5.1 Coverage

The bot answers questions in the following categories without human handoff:

- "How do I…" workflow questions (e.g., "How do I generate a ZATCA-compliant invoice?")
- Configuration questions (e.g., "Where do I set up WhatsApp reminders?")
- Billing and subscription clarifications
- ZATCA, payroll, and Saudi-regulatory contextual questions
- Academy course recommendations

It does not handle: refund requests, contract amendments, escalations, complaints, security incidents, integration debugging beyond surface-level. These are routed to human handlers immediately.

### 5.2 Architecture

```
+----------------+     +------------------+     +-----------------+
| User question  | --> | Intent classifier| --> | Route decision  |
| (chat or WA)   |     | (small classifier|     | (bot vs human)  |
+----------------+     |  fine-tuned)     |     +-----------------+
                       +------------------+              |
                                                         v
                       +------------------+     +-----------------+
                       | RAG retrieval    | <-- | Bot answers     |
                       | over KB + docs   |     |  (LLM + KB)     |
                       +------------------+     +-----------------+
                                                         |
                                                         v
                                                +-----------------+
                                                | Confidence chk  |
                                                | <0.75 -> human  |
                                                +-----------------+
```

The RAG corpus includes: the full Knowledge Base (1,400 articles), the Academy transcripts, the API documentation, the past 18 months of resolved support tickets (anonymised), and the Master Owner accepted-answer corpus from the community.

### 5.3 Bot Performance

| Metric | Q4 2025 |
|---|---|
| Volume | 11,400 conversations/month |
| Auto-resolved (no human handoff) | 62% |
| User-rated helpfulness (5-star) | 4.1 avg |
| Confidence-routed-to-human rate | 18% |
| User-escalated-to-human rate | 20% |
| Hallucination flag rate (audited) | 0.8% |
| Avg response latency | 4.2 seconds |

### 5.4 The Hallucination Guardrails

The bot's failure mode is confident wrongness. Three guardrails:

1. **Confidence threshold.** If retrieval confidence is below 0.75, the bot does not answer — it routes to a human.
2. **Citation enforcement.** Every answer cites the KB articles or doc sections it drew from; users can click to verify.
3. **Random audit.** 2% of bot conversations are sampled weekly and audited by the CS Operations Lead. Hallucinations trigger a corpus or prompt update.

### 5.5 Languages

The bot operates in Modern Standard Arabic, Saudi colloquial Arabic, and English. Code-switching mid-conversation is handled gracefully — a customer can ask in Arabic and the bot will respond in Arabic, but if the customer switches to English the bot follows.

## 6. The Human Handoff

The automation-to-human handoff is where most automation programs fail. SalisAuto's handoff is engineered to feel like a continuation, not a restart.

### 6.1 The Handoff Packet

When a conversation escalates from CS-Bot to human CSM, the packet includes:

- Full conversation transcript
- Bot's confidence on the routing decision
- Customer's health score and current lifecycle stage
- Active playbooks
- Recent product activity (last 7 days)
- Open and recent support tickets
- Last 3 CSM notes

The CSM does not have to ask "what's going on?" — the packet says.

### 6.2 The 30-Minute Rule

When the bot routes to a human, the customer is told a real human will follow up within 30 minutes during business hours (Saudi time) or first thing next business day after hours. SLA compliance in Q4 2025: 94%.

## 7. Personalisation Without Creepiness

Automated outreach must feel personal without feeling surveilled.

### 7.1 The Visibility Rule

We will say things we could reasonably have learned from a normal interaction. We will not say things that reveal we are watching specific actions in real time. The line:

- OK: "We noticed you've started using the Inventory module — here's a tip on parts forecasting."
- Not OK: "We see you just clicked the Inventory tab 18 seconds ago — here's a tip."

### 7.2 The Tone Calibration

Outreach is tuned to the recipient's loyalty tier and tenure. Platinum-tier customers with 3+ years receive more formal, more deferential outreach. Newer Bronze-tier customers receive more instructional outreach. Tone is encoded in the template metadata, not improvised per send.

### 7.3 The Quiet-Hours Rule

Automated outreach respects Saudi business hours (Sun-Thu, 9am-6pm AST). Anything triggered outside hours queues for next-morning send unless the trigger is genuinely urgent (security alert, payment failure).

## 8. Tooling and Architecture

The stack is intentional and well-integrated.

### 8.1 The Stack

| Tool | Role |
|---|---|
| Gainsight | Customer health, playbooks, CTAs, NPS pulses |
| HubSpot | CRM, lifecycle stages, email sequences |
| Intercom | In-app messaging, help widget |
| Twilio + WhatsApp Business API | WhatsApp delivery |
| OpenAI + custom retrieval | CS-Bot inference and RAG |
| Pinecone | Vector store for the bot |
| Snowflake | Data warehouse, health-score computation |
| Slack | Internal alerts, escalation notifications |
| Loom | Personalised video at scale |

### 8.2 The Data Plumbing

Health-score components are computed nightly in Snowflake from the product database, Intercom, Gainsight, HubSpot, and the support system. The score and components write back to Gainsight; Gainsight fires playbooks; playbooks invoke HubSpot, Intercom, and Twilio APIs.

### 8.3 Failure Modes Engineered Around

- **Stale data.** Every signal carries a timestamp; signals older than 36 hours are flagged stale and not used for playbook triggers.
- **Duplicate triggers.** Idempotency keys on every CTA prevent the same playbook firing twice in 24 hours.
- **Cascade failures.** A failed downstream API (e.g., Twilio outage) queues retries; CSMs are notified if any backlog exceeds 1 hour.

## 9. KPIs and the Automation Dashboard

The CS Operations Lead reports a monthly dashboard to the VP CS.

### 9.1 Core KPIs

| KPI | Target 2026 | 2025 Actual |
|---|---|---|
| Bot tier-1 auto-resolution | >65% | 62% |
| Bot helpfulness rating | >4.2 | 4.1 |
| Playbook fire-to-CSM-action SLA | >90% within SLA | 88% |
| Sequence open rate (email) | >32% | 30% |
| Sequence unsubscribe rate | <0.5% | 0.4% |
| In-app banner click rate | >7% | 6.8% |
| Yellow-to-Green recovery within 30 days | >55% | 51% |
| Red-to-Yellow recovery within 30 days | >40% | 38% |
| Renewal rate | >89% (platform) | 89.4% |
| CSAT (4.6/5 platform target) | >4.6 | 4.6 |

### 9.2 The Automation Cost Ledger

Each playbook has a cost-per-fire (compute + LLM + human-minutes consumed at handoff) and a value-per-fire (estimated ARR retention or expansion attributed). The ledger is reviewed quarterly; playbooks with cost-to-value worse than 1:4 are flagged for revision.

### 9.3 Sample Component-by-Component Score

```
Customer: Northern Garage Co (mid-market, Year 2)
Date: 2026-05-30
Health: 81 (Green, trend +3)

Login frequency      [85/100]  ##########----  (TOTW pulled)
Module breadth       [67/100]  ##########----  (Feat-Discovery playbook fired Day 14)
Job card volume      [77/100]  ##########----
Invoice volume       [73/100]  ##########----
NPS pulse            [80/100]  ##########----  (pulse 12 days ago)
Support burden       [100/100] ##########----
Milestone hit rate   [92/100]  ##########----
```

## 10. Practical Use Cases

### 10.1 Use Case — A Quiet Disengagement Caught

A 4-bay garage in Tabuk, mid-tier customer, Year 2. Health score sat at 72 (Green) for six straight months. Login-component dropped from 80 to 41 over three weeks — owner had quietly delegated to a foreman who wasn't trained. The composite Champion Engagement Index dropped, firing the Champion-Drift playbook. CSM call within 24 hours, foreman enrolled in Academy core curriculum, owner re-engaged for monthly QBR. Score back to 78 within 6 weeks. Without the composite signal, the customer would likely have surfaced on the renewal radar 7 months later with a much steeper recovery cost.

### 10.2 Use Case — The Bot Handling ZATCA Wave-8 Surge

During the ZATCA Wave-8 cutover in early 2025, customer questions on ZATCA topics tripled in 10 days. The CS-Bot — armed with a freshly updated ZATCA corpus — handled 78% of the surge without human escalation. The Support team estimates this avoided ~340 ticket-equivalents. The bot's confidence threshold was temporarily lifted from 0.75 to 0.82 during the surge to be extra-conservative; routed-to-human volume rose accordingly and was absorbed by the surge-staffed Support team.

### 10.3 Use Case — A Bad Sequence Caught in Review

A draft "Expansion-Signal" sequence proposed in late 2024 would have reached out to customers within 48 hours of crossing usage thresholds with an upsell pitch. The pilot customer Master Owner flagged it as "too aggressive — feels like you're watching me." The sequence was revised to a 14-day cooldown plus a softer opener positioning as "noticed you might be ready for X — here's how others have used it." The revised sequence had a 22% engagement rate against the original's 11% in A/B test, with no negative feedback.

## 11. Related Topics, Sources, and Audiences

### 11.1 Related Topics

- `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/02_customer_onboarding_playbook.md` — health score formula source
- `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/03_retention_and_renewal_playbook.md` — sequences feed retention
- `04_predictive_churn_modeling.md` — churn model is the next layer above
- `01_customer_community_building.md` — community signals enrich health
- `05_customer_education_academy.md` — Academy enrolment is a playbook output

### 11.2 Sources

- Gainsight CTA framework documentation
- SalisAuto CS Operating Manual v4 (internal)
- CS-Bot quarterly performance review Q4 2025 (internal)
- Playbook Review committee minutes (internal, monthly)
- VP CS automation strategy paper, 2025 (internal)

### 11.3 Audiences

- VP Customer Success
- CS Operations Lead
- CSM team
- Support (CS-Bot corpus owner)
- Product (signals consumer)
- Marketing (sequence content collaborator)

---

*Document length: ~2,500 words. Part of `_TOPIC_WAVE2_DISCOVERIES/theme_05_customer_lifecycle/`.*
