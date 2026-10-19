# Segment-of-One Personalization — Per-Account Tailoring of Features, Content, and CSM Touch

## Executive Summary

Treating 2,400 customers as a single average destroys the experience for the customer at either end of the bell curve. Segment-of-one personalization addresses that destruction by tailoring features, content, and human touch to the specific account in front of us. This document specifies the SalisAuto personalization architecture in operating detail: the persona inference model, the feature-recommendation engine, the content recommendation system, the CSM-touch personalization (cadence, channel, language, topic), the behavioural-trigger machinery, the ML/data pipelines that power the recommendations, the experimentation discipline for personalization changes, the privacy and governance scaffolding, and the KPI tree the VP Customer Experience uses against a 38% lift in 90-day adoption breadth target.

## Table of Contents

1. The Strategic Role of Personalization
2. Persona Inference and Account Profiling
3. Feature Recommendation Engine
4. Content Personalization
5. CSM-Touch Personalization
6. Behavioural Triggers
7. ML Pipeline and Data Infrastructure
8. Privacy, Governance, and KPIs
9. Practical Use Cases
10. Related Topics, Sources, and Audiences

## 1. The Strategic Role of Personalization

Personalization is not a vanity feature. It is the only practical way to deliver a premium customer experience across a heterogeneous book.

### 1.1 The Three Strategic Mandates

**Mandate 1 — Match value to context.** A 1-branch independent garage owner and a 12-branch dealership chain have profoundly different needs. The same software, the same content, and the same CSM cadence cannot serve both well. Personalization is the mechanism that delivers context-appropriate value.

**Mandate 2 — Optimise CSM capacity.** With ~2,400 customers and ~45 CSMs, each CSM carries a book of ~53 accounts. The CSM cannot give equal time. Personalization tells the CSM where to invest discretionary capacity — for value, not equity.

**Mandate 3 — Compound retention through relevance.** Customers who feel understood renew. Customers who feel like one of many do not. Our internal CSAT data correlates strongly: customers in the top quartile of perceived personalization score CSAT 4.9 versus 4.4 for the bottom quartile.

### 1.2 The 38% Adoption-Breadth Target

In FY26, the personalization team targets a 38% lift in adoption breadth (number of distinct modules and navigation groups touched by a customer) at the 90-day mark. The lift is measured against a 2024 baseline cohort of customers who received non-personalized onboarding and lifecycle communications.

### 1.3 The Personalization Stack

```
Sources                Inference Layer            Decisioning Layer        Delivery
+-------------+        +----------------+         +-----------------+      +-----------+
| Product evt |        | Persona model  |         | Feature ranker  |      | Product   |
| Snowflake   | -----> | Maturity model | ------> | Content ranker  | ---> | Email     |
| HubSpot     |        | Health model   |         | CSM action      |      | CSM CTA   |
| Gainsight   |        | Intent model   |         |   recommender   |      | Push      |
| Academy LMS |        |                |         |                 |      | Dashboard |
+-------------+        +----------------+         +-----------------+      +-----------+
```

## 2. Persona Inference and Account Profiling

Personalization begins with knowing what kind of customer is in front of us.

### 2.1 The Account Profile

Each account carries a structured profile updated nightly. The profile includes:

- Firmographic data: branch count, region, business model (independent / franchise / dealership / fleet)
- Tenure and lifecycle stage
- Maturity score (0–100)
- Health score (0–100; see churn modeling doc)
- Engagement pattern (light / medium / heavy usage)
- Adoption breadth (modules and nav groups touched)
- Champion profile (role, Academy progress, tenure)
- Communication preferences (channel, language, cadence)
- Cultural and seasonal context (Ramadan participation, Hajj season impact)

### 2.2 The Persona Clusters

A k-means clustering over the profile dimensions produces 9 persona clusters that the personalization engine uses as primary segmentation. The clusters are stable across releases but re-validated each quarter.

| Persona Cluster | Profile Summary | Size (% of book) |
|---|---|---|
| P1 Independent Operator | 1-branch, < 10 staff, Owner is the user | 28% |
| P2 Growing Chain | 2–5 branches, hiring, expansion-minded | 19% |
| P3 Established Chain | 6–15 branches, mature processes | 14% |
| P4 Franchise Operator | Dealer-franchised, brand requirements | 11% |
| P5 Fleet Specialist | Fleet customers > 50% of revenue | 8% |
| P6 Multi-Region Group | 16+ branches across 2+ regions | 5% |
| P7 New Entrant | < 6 months tenure, all profiles | 9% |
| P8 At-Risk | Health < 60 | 4% |
| P9 Power User Showcase | Highest adoption breadth, advocacy candidate | 2% |

### 2.3 The Persona-Stability Discipline

A persona assignment must persist for 30 days before being changed. This prevents thrashing. When a persona changes, the CSM is notified and the personalization engine adjusts the recommended actions.

### 2.4 The Manual Override

The CSM can override an automated persona assignment when they have qualitative knowledge that supersedes the model. Overrides are logged and reviewed; if the override pattern repeats across many CSMs for a particular signal, the model is retrained.

## 3. Feature Recommendation Engine

Which feature should we show this customer next? The answer depends on who they are, what they've already done, and what other similar customers found useful at this stage.

### 3.1 The Recommendation Model

A collaborative-filtering model trained on a 2-year history of feature adoption produces a ranked list of features for each account. The model is supplemented with rules:

- Don't recommend a feature the account is already using
- Don't recommend a feature gated behind a tier they haven't purchased (unless the rec is "consider upgrading")
- Don't recommend a feature that conflicts with a recent support escalation
- Don't recommend more than 3 features per week

### 3.2 The Surfacing Channels

Recommendations appear in:

- The product home dashboard ("Suggested for you" carousel — 2–3 features)
- The weekly digest email (1–2 features highlighted)
- The CSM's next-call CTA list
- The contextual help bubble when relevant

### 3.3 The Recommendation Acceptance Rate

The model is measured by click-through and downstream adoption.

| Metric | Baseline | Current | Target |
|---|---|---|---|
| Recommendation click-through | 4% | 17% | 22% |
| 14-day feature trial | 8% | 27% | 35% |
| 30-day sustained use | 4% | 18% | 24% |

### 3.4 The Cold-Start Solution

For new accounts with no usage history, recommendations are seeded from persona-cluster averages. After 14 days of usage, the personal model takes over.

### 3.5 The Diversity Constraint

A pure relevance model can degrade into a narrow-band of always-the-same recommendations. We apply a diversity constraint that ensures across a 30-day window, each account sees recommendations from at least 4 different product surfaces.

## 4. Content Personalization

Content — emails, in-product messages, Academy nudges, blog distribution — is personalized to persona, language, and current intent.

### 4.1 The Content Catalogue

We maintain a content library of ~280 assets tagged by persona, lifecycle stage, language, topic, length, and channel. The lifecycle marketer adds 8–12 new assets per month.

### 4.2 The Decision Tree

```
For each user, each day:
  1. What is their persona cluster?
  2. What is their lifecycle stage?
  3. Did they consume anything in last 7 days?
  4. What topics has their CSM flagged?
  5. What experiments are running?
  6. Rank candidate content; select top 3
  7. Distribute across channels per preferences
```

### 4.3 The Channel Personalization

| Channel | Personalization Levers |
|---|---|
| Email | Language, send time, subject line variant, content tier |
| In-product | Banner copy, CTA wording, surface timing |
| WhatsApp | Send only if user opted in; concise; Arabic default |
| Phone (CSM) | Time-zone, language, customary salutation form |
| Push notification | Used sparingly; lifecycle-critical only |

### 4.4 The Frequency Cap

To prevent over-communication, hard caps are enforced:

- 2 lifecycle emails per week max
- 3 in-product banners per day max
- 1 WhatsApp per week max (excluding transactional)
- Push: max 2 per month

### 4.5 The Suppression Rules

Customers in an active churn-prevention case have all promotional content suppressed. Customers who have unsubscribed from a channel never receive that channel's marketing content again (transactional only).

## 5. CSM-Touch Personalization

The most expensive and most valuable touch we have is the CSM call. Personalizing that touch matters.

### 5.1 The Cadence Matrix

| Persona | Default Cadence | Channel | Language Default |
|---|---|---|---|
| P1 Independent | Monthly check-in | WhatsApp + bi-monthly call | Arabic |
| P2 Growing Chain | Bi-weekly QBR + ad-hoc | Call + email | Arabic |
| P3 Established Chain | Quarterly QBR + monthly office hours | Call + email | Arabic or English |
| P4 Franchise | Quarterly QBR | Email + 2 calls/year | Arabic |
| P5 Fleet | Monthly call + ad-hoc | Call + email | English |
| P6 Multi-Region | Monthly exec + weekly ops | Call + Slack channel | English |
| P7 New Entrant | Weekly during onboarding | Call + WhatsApp | Arabic |
| P8 At-Risk | Weekly check-in until stable | Call + Slack | Per preference |
| P9 Power User | Monthly + advocacy programme | Call + private channel | Per preference |

### 5.2 The Topic Recommendation

Before each CSM call, Gainsight surfaces:

- Recent product activity highlights
- Top 3 recommended discussion topics
- Open opportunities and risks
- Recent support tickets
- Recent Academy progress
- Suggested next-best-action

The recommendations are generated by a custom ML model on the Gainsight platform.

### 5.3 The Language Discipline

Arabic is the default for Saudi customers. We do not default to English. The CSM begins every call in Arabic unless the customer has explicitly indicated a preference for English.

For English-speaking customers, the CSM team includes native English speakers who handle those accounts.

### 5.4 The Cultural Personalization

We honour Ramadan timing (no commercial pressure during Ramadan; cadence adjusts), Hajj season (fleet customers experience volume changes), national holidays, and regional preferences. The cultural calendar is maintained by the Director of CS and surfaced in Gainsight to all CSMs.

### 5.5 The CSM Personalization Profile

Each CSM has a profile too — language, expertise areas, communication style. The CS Operations team uses these profiles to match CSMs to accounts. A CSM who is fluent in fleet operations is preferred for P5 accounts; a CSM with multi-region experience is preferred for P6 accounts.

## 6. Behavioural Triggers

A trigger is a customer action that should produce a personalized response within a defined window.

### 6.1 The Trigger Inventory

We maintain ~80 active behavioural triggers. Representative examples:

| Trigger | Window | Action |
|---|---|---|
| Champion logs in after 21+ days inactive | 24 hours | Personalized re-engagement email |
| Account opens billing page 3+ times in week | 48 hours | CSM proactive call |
| Branch Manager downloads multi-branch report 2+ times | 24 hours | Expansion conversation CTA |
| User searches for unavailable feature | 1 hour | In-product educational nudge |
| Support ticket marked "frustrated" sentiment | 4 hours | CSM intervention |
| User completes Academy module | 24 hours | Recommended next module |
| Account inactive 5 days | 24 hours | RET-01 activation loop |
| First job card created | 1 hour | Celebration in-product + email |
| First invoice issued | 1 hour | Celebration + next-step nudge |
| NPS score 9–10 submitted | Immediate | Referral CTA |
| NPS score 0–6 submitted | 24 hours | CSM call to understand |
| API quota hit | 24 hours | Tier-upgrade CTA |

### 6.2 The Trigger Architecture

Triggers are implemented as Snowflake-streaming-driven workflows. An event hits Snowflake; a Snowflake task evaluates trigger eligibility; an action is queued in Braze (for messaging) or Gainsight (for CSM action). Median latency from event to delivered action: 3.4 minutes.

### 6.3 The Suppression Logic

Triggers can interfere with each other or with planned communications. The suppression engine enforces:

- A user receives at most one behavioural-trigger communication per day
- Triggers do not fire during the customer's nighttime hours (per timezone)
- Triggers suppressed for customers in active churn cases
- Triggers respect frequency caps in section 4.4

### 6.4 The Trigger Effectiveness Report

Each trigger is measured weekly. Low-performing triggers (<2% acceptance) are revised or retired. The Director of Customer Experience reviews trigger performance monthly.

## 7. ML Pipeline and Data Infrastructure

The personalization engine runs on a unified data infrastructure. Without it, none of this works.

### 7.1 The Data Stack

- Sources: Product Postgres, HubSpot, Gainsight, Academy LMS, support helpdesk, finance
- Ingestion: Fivetran (managed connectors) + custom Python jobs
- Warehouse: Snowflake (Saudi region)
- Transformation: dbt (~340 models)
- ML: SageMaker for model training; SageMaker endpoints for inference
- Activation: Braze for messaging; Gainsight for CSM; custom in-product APIs
- Orchestration: Airflow

### 7.2 The Model Inventory

| Model | Purpose | Refresh Cadence |
|---|---|---|
| Persona cluster | Account profiling | Weekly |
| Feature recommender | Feature suggestions | Daily |
| Content recommender | Content selection | Daily |
| Next-best-action | CSM action suggestion | Daily |
| Health score | Churn risk | Daily |
| Adoption-breadth forecaster | Outcome prediction | Weekly |

### 7.3 The Model Governance

Each model has:

- A model card documenting inputs, outputs, training data, performance metrics, and limitations
- A monthly performance review with the Director of Data
- An assigned model owner
- Drift monitoring with automated alerts
- A retraining cadence

### 7.4 The Feature Store

Account features are computed once and consumed by many models. The Snowflake-backed feature store ensures consistency across the persona, recommender, NBA, and health-score models.

### 7.5 The Experimentation Layer

Personalization changes are A/B tested via a feature-flag layer (LaunchDarkly) integrated with the inference pipeline. Each experiment is sized for statistical power against a primary metric and 3 guardrails.

## 8. Privacy, Governance, and KPIs

Personalization at this depth requires explicit privacy and governance discipline.

### 8.1 The Privacy Architecture

We comply with the Saudi Personal Data Protection Law (PDPL). Customer data is held in-region (Riyadh Snowflake region). PII is encrypted at rest and in transit. Access is role-restricted; CSM access is audited.

### 8.2 The Customer Consent Layer

The customer can opt out of:

- Recommendations and personalization features (defaults on; opt-out path in settings)
- Marketing communications (opt-in for non-transactional)
- Specific data uses (e.g., aggregated benchmarking)

Opt-outs propagate within 24 hours across all systems.

### 8.3 The Transparency Standard

The customer can see why a recommendation was shown ("we recommended this because customers similar to you found it useful at this stage"). Transparency is enforced in product and in support responses.

### 8.4 The KPI Tree

| KPI | Owner | Cadence | Target |
|---|---|---|---|
| 90-day adoption breadth lift | VP CX | Quarterly | +38% vs baseline |
| Recommendation acceptance rate | PM Personalization | Weekly | 22%+ |
| Behavioural trigger acceptance | Lifecycle Marketer | Weekly | Per trigger target |
| CSM call topic-accuracy (post-call rating) | RVP CS | Monthly | 85%+ |
| Persona-stability rate | Data Science | Monthly | 90%+ |
| Model drift alerts (count, resolution time) | Director Data | Monthly | <10 alerts, <72h resolution |
| Privacy incidents | Security | Quarterly | 0 |
| Opt-out rate (personalization) | PM | Monthly | <2% |
| CSAT among top-quartile personalization recipients | VP CX | Quarterly | 4.8+ |

### 8.5 The Quarterly Review

Once a quarter, the VP CX, CDO, Director of Engineering, and CISO review the personalization system end-to-end: model performance, privacy compliance, customer outcomes, incidents, and roadmap. Findings inform the next quarter's investment.

## 9. Practical Use Cases

### Use Case 1 — Personalizing the Onboarding of a Growing Chain (P2)

A new customer signs: Al-Khobar Auto Services, a 3-branch chain expanding to 5 branches within 12 months. The persona model assigns P2 (Growing Chain). The personalization engine produces a custom onboarding plan: weekly CSM calls in Arabic for 8 weeks, focus on multi-branch standardisation, early introduction of the Multi-Branch Console module, Academy fast-tracking for the Operations Director (who is identified as the champion). At day 90, adoption breadth: 9 modules touched vs. baseline 5 for non-personalized P2 cohort.

### Use Case 2 — Behavioural Trigger Saving a Frustrated Customer

A long-tenured customer's champion submits an NPS score of 3 with an open comment: "Everything is harder than it should be." The trigger fires immediately: CSM Slack alert, Gainsight case opened, suppression of all promotional content for 30 days. The CSM calls within 4 hours, conducts a discovery call, identifies a workflow misalignment, schedules a 1-hour sandbox optimisation session with a SalisAuto SE. Within 30 days, the customer's next NPS submission is 8. Health score recovers from 52 to 78.

### Use Case 3 — Cultural Personalization During Ramadan

During Ramadan 2026, the personalization engine adjusts cadence for Saudi customers. Outbound CSM calls suppress between iftar and dawn; commercial pressure (expansion CTAs, renewal urgency) is reduced; the in-product "your day in review" emails shift timing to post-iftar. CSM-led check-ins begin with culturally appropriate greetings. Result: NPS during Ramadan is +3 points higher than the same period for non-personalized communications in 2024.

## 10. Related Topics, Sources, and Audiences

### 10.1 Related Topics

- `theme_05_customer_lifecycle/03_customer_success_automation.md`
- `theme_05_customer_lifecycle/04_predictive_churn_modeling.md`
- `theme_05_customer_lifecycle/08_in_product_growth_loops.md`
- `theme_04_product_strategy/06_feature_recommendation_systems.md`
- `theme_07_data_strategy/02_ml_governance.md`

### 10.2 Sources

- Reforge "Segment of One" framework
- Saudi PDPL compliance documentation
- Internal Personalization Charter v2.1
- Gainsight Customer Health Score methodology

### 10.3 Audiences

- VP Customer Experience
- Director Customer Success
- CDO and Data Science Leadership
- CMO and Lifecycle Marketing
- CISO (privacy)

### 10.4 SalisAuto Specifics Referenced

- CSAT 4.6 baseline / NPS +62 (personalization quartile correlation)
- 24-role permission model (CSM persona-role pairing)
- Loyalty tiers (P9 power user advocacy programme)
- Saudi PDPL compliance (in-region Snowflake, opt-out)
- Ramadan and Hajj seasonal calendar enforcement
- Arabic/English language defaults per persona cluster
