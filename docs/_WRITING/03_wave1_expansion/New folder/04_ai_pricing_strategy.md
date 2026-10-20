# AI Pricing Strategy

## Executive Summary

AI features are no longer free to ship. Every chatbot conversation, every parts recommendation, every damage assessment carries a measurable per-call cost that compounds across thousands of customers and millions of monthly interactions. SalisAuto's tier structure — Basic, Premium, Enterprise — must absorb those costs while preserving gross margin, signal product value, and avoid the trap of either subsidising heavy users into unprofitability or under-pricing the AI value the platform delivers. This document is the operating spec: the per-conversation cost model anchored on real token economics, the per-tenant burn-rate calculation that drives early-warning alerts, the tier-gating decisions that route the seven AI features (Chatbot 87% accuracy, Fraud Detection 96%, Job Assignment 94%, Vision QC 91%, Predictive Maintenance 89%, Parts Recommendation 96%, Sentiment 92%) into the right packages, the AI-as-add-on vs included decision matrix, and the fair-use, throttling, and overage policies that protect the business when usage exceeds the model.

## Table of Contents

1. Why AI Pricing Is a Strategic Decision
2. The Tier Structure: Basic, Premium, Enterprise
3. Per-Conversation Cost Model
4. Per-Tenant Burn Rate
5. Tier-Gating Each AI Feature
6. AI-as-Add-On vs Included
7. Fair Use, Throttling, and Overage
8. Pricing Communication and Sales Enablement
9. Pricing Telemetry and Governance
10. Roles and Workflow
11. Practical Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Why AI Pricing Is a Strategic Decision

A naive AI pricing approach treats LLM cost as just another COGS line and marks it up. This breaks down quickly because:

- **Usage is bimodal.** Most tenants generate modest AI load. A small fraction generate 10-50× the median. A flat per-seat price subsidises whales at the expense of margin.
- **Costs are not linear in revenue.** A Basic tenant paying $99/month can issue the same chatbot volume as an Enterprise tenant paying $4,500/month if the customer-facing surface is included in both tiers.
- **Quality requires the right model.** Routing all chatbot traffic to the cheapest model degrades the 87% benchmark and erodes the value proposition.
- **AI value perception is malleable.** Customers will pay for AI features when they understand the productivity gain. Hiding AI inside a base price loses that signal.
- **Provider prices change.** OpenAI list prices have moved ~10× in three years on some model classes. Pricing committed to customers must absorb provider volatility without monthly amendments.

The pricing strategy must therefore do five things at once: cover variable cost with margin, signal AI value to customers, ration heavy users, leave room for tier expansion, and survive provider price moves. The framework below addresses each.

## 2. The Tier Structure: Basic, Premium, Enterprise

SalisAuto sells three primary tiers plus optional add-ons. List prices below are illustrative reference points; deal-specific pricing handled by Sales.

| Tier | Monthly list | Primary buyer | AI scope (summary) |
|---|---|---|---|
| Basic | $99 / location | Single-bay independents | Limited chatbot, Sentiment, no advanced AI |
| Premium | $399 / location | Established multi-bay shops | Most AI features, capped usage |
| Enterprise | $1,490+ / location | Multi-location and groups | All AI features, generous limits, custom add-ons |

Each tier includes a baseline number of AI interactions; usage above is subject to fair-use or overage (Section 7).

### 2.1 Tier Positioning

- **Basic** is a customer-acquisition tier. The included AI scope is narrow but proves immediate value (the chatbot answers booking and price questions, sentiment classifies feedback). Gross margin at the median Basic tenant is positive but thin.
- **Premium** is the volume tier — most revenue and most customers. AI scope is broad and the pricing has room to absorb median usage profitably while still attracting heavy-usage tenants to Enterprise.
- **Enterprise** is the strategic tier. AI features are unrestricted in practice; pricing includes a service component (CSM, integration assistance) and a margin pad for usage variability.

## 3. Per-Conversation Cost Model

Per-feature, per-call cost is computed from token usage plus auxiliary services (rerank, embeddings, voice). Reference figures below assume current provider list prices and SalisAuto's optimised prompt configurations (Documents 01, 02).

### 3.1 Chatbot Conversation Cost

A "conversation" averages 6.4 turns. Per-conversation cost:

| Component | Tokens / call | Cost / 1M tok | Per turn ($) | Per conversation ($) |
|---|---|---|---|---|
| System prompt + context (input) | 2,500 | $5.00 (GPT-4o in) | $0.0125 | $0.0800 |
| User message (input) | 60 | $5.00 | $0.0003 | $0.0019 |
| Model output | 200 | $15.00 (GPT-4o out) | $0.0030 | $0.0192 |
| Embedding query | 60 | $0.13 | $0.0000 | $0.0001 |
| Vector + RAG retrieval | n/a | infra | $0.0002 | $0.0013 |
| Rerank | n/a | $0.002/call | $0.0020 | $0.0128 |
| **Per turn** | | | **~$0.018** | |
| **Per conversation (6.4 turns)** | | | | **~$0.115** |

Add ~$0.015 for moderation, observability, and overhead. **Net effective per-conversation cost: ~$0.13.**

### 3.2 Per-Feature Cost Reference

| Feature | Unit | Cost per unit (USD) | Notes |
|---|---|---|---|
| Chatbot conversation | 6.4-turn avg | $0.13 | GPT-4o, with RAG |
| Staff Assistant query | 1 query, 4-chunk RAG | $0.045 | GPT-4o, includes rerank |
| AI Service Advisor recommendation | 1 vehicle | $0.092 | GPT-4o, P1-P4 structured |
| Damage Assessment | 1 vehicle (4 photos) | $0.21 | GPT-4o Vision |
| Voice intent classification | 1 command | $0.0008 | GPT-4o-mini |
| Sentiment analysis | 1 feedback | $0.0006 | GPT-4o-mini |
| Parts Recommendation | 1 query | $0.012 | Cohere embed + Rerank + small LLM |
| Fraud Detection | 1 transaction | $0.0003 | XGBoost + light LLM check |
| Vision QC | 1 bay-completion | $0.18 | GPT-4o Vision |
| Predictive Maintenance | 1 vehicle / month | $0.04 | Mostly classical ML; LLM for narrative |

### 3.3 Cost Volatility

These numbers are versioned monthly in `pricing_costs.yaml`. Any provider price change > 10% on a cost-driving model triggers a pricing committee review.

## 4. Per-Tenant Burn Rate

The headline cost-per-call number is only useful when aggregated to a tenant burn rate. Burn rate is the running monthly AI cost for a specific tenant.

### 4.1 Computation

Burn rate is rolled up nightly:

```
burn_rate(t) = Σ over all AI feature usage in current month for tenant t:
                 cost_per_unit(feature) × usage_count(feature, t)
```

The system stores per-call cost and per-tenant aggregations in a finance-domain analytics table. The tenant dashboard exposes the burn rate to the tenant in Premium and Enterprise tiers.

### 4.2 Burn Rate Thresholds

Each tier has a soft-cap and a hard-cap derived from the gross margin target.

| Tier | Soft cap (USD/mo) | Hard cap | Margin target on AI |
|---|---|---|---|
| Basic | $12 | $25 | ≥ 60% |
| Premium | $80 | $180 | ≥ 55% |
| Enterprise | $400 | (none) | ≥ 45% on AI, blended ≥ 60% |

At soft cap: tenant is notified via the dashboard. At hard cap: throttling or overage kicks in (Section 7).

### 4.3 Burn Rate Alerting

Three telemetry signals drive alerting:

- **Daily run-rate × 30** projecting to month-end burn.
- **Week-over-week growth rate** flagging tenants whose burn is accelerating.
- **Concentration ratio** — what % of platform AI cost is from a single tenant. > 5% triggers a CSM check-in.

These signals route to the CSM and FinOps Slack channels with the tenant context.

## 5. Tier-Gating Each AI Feature

Tier-gating is the central pricing-design decision. The matrix:

| Feature | Basic | Premium | Enterprise | Rationale |
|---|---|---|---|---|
| Chatbot (customer-facing) | 500 conv/mo | 5,000 conv/mo | unlimited fair-use | Volume-tier value driver |
| Staff Assistant | 200 queries/mo per seat | unlimited fair-use | unlimited | Productivity multiplier; key Premium hook |
| AI Service Advisor | — | included | included | Professional buyer feature; not for entry tier |
| Damage Assessment | — | 100 vehicles/mo | unlimited fair-use | Insurance-grade; gated to mid+ |
| Voice Commands | — | — | included | Enterprise-only signal; high cost, niche use |
| Sentiment Analyzer | included | included | included | Cheap, universally useful |
| Parts Recommendation | catalogue search only | full AI-rec | full AI-rec + cross-tenant | Parts is a margin lever |
| Fraud Detection | — | included | included | Risk feature; protects payment processing |
| Vision QC | — | 50 vehicles/mo | unlimited fair-use | Quality feature; cost-sensitive |
| Predictive Maintenance | — | 100 VINs | unlimited fair-use | Differentiating capability |

### 5.1 Gating Principles

1. **Cheap features go universal.** Sentiment and Voice Intent cost fractions of a cent; including them in all tiers maximises perceived value at negligible cost.
2. **Expensive features get capped.** Damage Assessment, Vision QC, and AI Service Advisor cost $0.09-$0.21 per use; caps prevent abuse.
3. **Strategic features signal tier upgrade.** Damage Assessment is the typical Basic → Premium upgrade trigger; Voice Commands is the typical Premium → Enterprise trigger.
4. **Margin-sensitive features go on the strategic tier.** Parts Recommendation across tenants is an Enterprise-only feature because the value compounds with scale and the data-residency considerations differ.

### 5.2 Tier-Gate ASCII Map

```
                BASIC          PREMIUM         ENTERPRISE
                ----------------------------------------------
  Chatbot       500/mo     ->  5,000/mo    ->  unlimited
  StaffAsst     200/seat   ->  unlimited   ->  unlimited
  Sentiment     yes        ->  yes         ->  yes
  PartsRec      catalogue  ->  AI-rec      ->  AI-rec + cross
  ServiceAdv    -          ->  yes         ->  yes
  Damage        -          ->  100/mo      ->  unlimited
  Fraud         -          ->  yes         ->  yes
  VisionQC      -          ->  50/mo       ->  unlimited
  PredMaint     -          ->  100 VINs    ->  unlimited
  Voice         -          ->  -           ->  yes
```

## 6. AI-as-Add-On vs Included

For each feature, the decision is whether to include it in the tier base price or sell it as an add-on. Three considerations drive the choice:

1. **Universality** — does every tenant in this tier benefit? If yes, include.
2. **Cost variance** — does usage vary 10× across tenants? If yes, structure as included-with-cap + overage.
3. **Sales motion** — does an add-on create a useful expansion conversation? If yes, add-on.

The resulting structure:

| Feature on tier | Pricing structure |
|---|---|
| Sentiment (all tiers) | Included, no cap |
| Chatbot (Basic) | Included with 500 cap, overage on additional |
| Chatbot (Premium) | Included with 5,000 cap, overage on additional |
| Staff Assistant (Premium) | Included, fair-use |
| Damage Assessment (Premium) | Included with cap, overage @ $0.50/use |
| Voice Commands (Enterprise) | Included, fair-use |
| Cross-tenant analytics (Enterprise) | Optional add-on @ $400/mo |
| Bring-Your-Own-Model | Add-on @ $1,200/mo per model |
| Falcon Arabic local-inference | Add-on @ $800/mo + per-VIN unit pricing |

### 6.1 Add-On Catalogue

A small catalogue of explicit add-ons exists for power use cases:

- **Cross-tenant analytics** — aggregated insights across affiliated tenants.
- **Falcon Arabic locale pack** — adds the self-hosted Falcon model path for Arabic-strong inference.
- **BYO model** — tenant brings a fine-tuned model the platform serves and bills usage.
- **Custom prompt library** — co-design of system prompts for specialty use cases.
- **Extended retention** — long-term storage of AI interaction logs for tenant analytics.

Add-ons price at margin targets ≥ 55% and are sold by Sales / CSM.

## 7. Fair Use, Throttling, and Overage

A pricing model without enforcement is a wish. Three enforcement mechanisms:

### 7.1 Fair Use Policy

"Fair use" in Premium and Enterprise tiers is defined and published. The fair-use threshold is set at the 95th percentile of historical usage in the tier. As of May 2026:

| Tier | Fair-use threshold (chatbot conv/mo) |
|---|---|
| Premium | 5,000 included, fair-use to 12,000 |
| Enterprise | 50,000 included, fair-use to 200,000 |

Above fair-use, the tenant is contacted by the CSM to discuss upgrade or overage.

### 7.2 Throttling

Hard throttles protect the platform from runaway usage:

- Per-tenant rate limit: 60 chatbot calls / minute.
- Per-tenant daily limit: 25,000 calls.
- Cost-amplification protection: a single conversation exceeding 50 turns is auto-escalated to a human advisor.

Throttles fire with a clear user-facing message and CSM notification.

### 7.3 Overage Pricing

Above fair-use, overage applies at published per-unit rates:

| Feature | Overage price (USD) |
|---|---|
| Chatbot conversation | $0.40 |
| Staff Assistant query | $0.15 |
| Damage Assessment | $0.50 |
| Vision QC | $0.45 |
| Service Advisor recommendation | $0.30 |
| Predictive Maintenance VIN-month | $0.20 |

Overage carries gross margin of ~65% on average, protecting the platform when usage spikes.

### 7.4 Throttling Decision Tree

```
Usage event arrives
    |
    v
Is tenant under soft cap?
    |- Yes -> Process normally
    |- No  -> Is tenant under hard cap?
              |- Yes -> Process; warn tenant in dashboard
              |- No  -> Is feature billed as overage?
                        |- Yes -> Process; charge overage; notify CSM
                        |- No  -> Throttle; return tier-limit message
```

## 8. Pricing Communication and Sales Enablement

Pricing only works if the sales motion can explain it. Three artefacts support communication.

### 8.1 Pricing Page

The public pricing page lists per-tier feature scope at a glance, with footnotes on caps and fair-use. The page links to a "what counts as a conversation?" explainer to prevent confusion.

### 8.2 Sales Playbook

Sales has a playbook for the three most common pricing conversations:

- **"Why isn't AI Service Advisor in Basic?"** — frames the feature as a professional-grade advisor and an upgrade trigger.
- **"What happens if I hit the cap?"** — explains soft / hard caps, fair-use, overage transparently.
- **"How do you handle provider price changes?"** — covers the contractually committed price-pass-through threshold.

### 8.3 Tenant Dashboard

Tenants see their current burn rate, projected month-end burn, position relative to caps, and a feature-by-feature breakdown. Transparency is the strongest defence against pricing surprise.

## 9. Pricing Telemetry and Governance

The pricing strategy is a living artefact. Governance reviews ensure it tracks reality.

### 9.1 Monthly Telemetry

The pricing committee reviews monthly:

- Median, 75th, 95th percentile usage per tier per feature.
- Gross margin per tier (actual vs target).
- Tenants over soft cap and hard cap.
- Provider cost per unit (drift vs the model).
- Top-10 tenants by AI burn.
- Overage revenue captured.

### 9.2 Quarterly Review

Quarterly the committee evaluates:

- Tier-cap recalibration (whether 95th-percentile thresholds have shifted).
- Add-on attach rates.
- Provider-cost trend projection for the next two quarters.
- Cost-amplification incident review (anything from Document 03 — Red Team).

### 9.3 Annual Review

The annual review revisits tier prices, gating decisions, and tier structure. Material price changes are communicated 60 days in advance per standard SaaS practice.

### 9.4 Price Floor Protection

For deals with deep discounting, a price floor calculation ensures gross margin remains positive. The floor is computed per-deal from expected AI usage; deals below floor require VP Sales approval.

## 10. Roles and Workflow

| Activity | R | A | C | I |
|---|---|---|---|---|
| Pricing model maintenance | FinOps | CFO | Head of AI, Sales | Exec |
| Per-feature cost computation | FinOps + AI/ML | CFO | Eng | Exec |
| Tier-gate decisions | Product | CPO | Sales, Head of AI, CFO | Exec |
| Add-on definition | Product + Sales | CPO | CSM, Legal | Exec |
| Burn rate alerting | FinOps + Eng | CFO | CSM | Sales |
| Throttling enforcement | Eng (platform) | Head of Eng | FinOps | CSM |
| Sales enablement | Sales Enablement | VP Sales | Product | All sales |
| Quarterly review | Pricing committee | CFO | All heads | Board |
| Provider price tracking | FinOps | CFO | AI/ML | Exec |

## 11. Practical Use Cases

### Use Case 1 — Basic Tenant Hits Chatbot Cap

A Basic tenant runs a marketing campaign and exceeds 500 chatbot conversations on the 14th of the month. The dashboard shows the cap was hit; the user is offered three options: upgrade to Premium for $399/mo (pro-rated), buy overage at $0.40/conv, or wait for next month. CSM follow-up converts ~40% of these moments into Premium upgrades. The chatbot 87% accuracy benchmark is unaffected — quality is constant across tiers; quantity is what's gated.

### Use Case 2 — Enterprise Tenant Burn Rate Spike

An Enterprise tenant's burn rate suddenly grows 3× week-over-week. The concentration-ratio alert fires (5.8% of platform AI cost from this tenant). FinOps investigates and finds the tenant integrated AI Service Advisor into a new customer-facing intake form, generating 12,000 recommendations per week. The CSM proactively contacts the tenant, validates the use case is intentional and value-generating, and structures an expansion conversation around a custom add-on. The tenant signs a $2,800/mo expansion within 3 weeks.

### Use Case 3 — Provider Price Hike Mid-Quarter

OpenAI raises the input-token price on GPT-4o by 18% in July. The pricing committee meets within a week. Per-conversation cost model updates; cost-pass-through threshold (set at 12%) is triggered. Options considered: pass through to customers, absorb, route a portion of traffic to GPT-4o-mini for low-stakes paths. The team chooses route-and-absorb: 22% of chatbot traffic moves to GPT-4o-mini with no measurable benchmark drop (87% intent-resolution holds), absorbing the price increase. No customer price change.

### Use Case 4 — Damage Assessment Add-On Sale

A Premium tenant uses 100 Damage Assessments in month 1 and hits the cap. Sales offers a Damage Assessment overage pack — 200 extra at $90/mo — instead of a full Enterprise upgrade. Tenant accepts. Margin on the overage pack is 55%. Within 4 months the tenant grows further and converts to Enterprise.

### Use Case 5 — Falcon Arabic Locale Pack Sale to a Saudi Group

A multi-location Saudi group with 60% Arabic customer base inquires about better Arabic chatbot performance. Sales positions the Falcon Arabic locale-pack add-on ($800/mo + $0.05/VIN-month). Trial shows Arabic intent-resolution lifts from 84% to 90%; the group signs. The add-on margin protects the additional infra cost (self-hosted Falcon node) plus AI/ML maintenance time.

## 12. Related Topics

- Document 01 (Embeddings Architecture) — embedding cost is a pricing input.
- Document 02 (RAG for Staff Assistant) — RAG cost feeds the Staff Assistant per-query price.
- Document 03 (AI Red Team) — cost-amplification attacks affect pricing telemetry.
- Document 05 (Evaluation Harness) — quality benchmarks support per-tier value claims.
- Theme 03 (Commercial / Sales) — broader pricing context.

## 13. Sources

- OpenAI, Cohere, Anthropic, BAAI public price sheets.
- Internal: `pricing_costs.yaml`, monthly FinOps reports.
- Public SaaS pricing studies (OpenView, Bessemer) — fair-use language conventions.
- `07_ai_and_automation.md` — accuracy benchmarks referenced for tier value claims.

## 14. Audiences

- FinOps and CFO — primary operating manual for cost modelling.
- Product Managers — tier-gating decisions.
- Sales and CSM — pricing communication and expansion motions.
- Heads of AI / CTO — for provider cost projections.
- Legal — for fair-use policy and contract language.
- Executive leadership — for tier strategy and margin oversight.
