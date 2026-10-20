# LLM Cost Management

## Executive Summary

SalisAuto's annual LLM bill scales linearly — and dangerously — with garage adoption. At 50 garages today the OpenAI spend runs approximately $78K/year; at the 200-garage target for end-2026 the projection lands at $312K/year if nothing changes; at the 1,000-garage horizon for 2028 the unmanaged projection is $1.56M/year. Against a target gross margin of 65%, an unmanaged LLM bill at the 1,000-garage scale would consume nearly the entire AI-feature line item and force a price increase that would damage growth. The discipline of LLM cost management exists to break that linear curve. SalisAuto's framework combines six levers: (1) per-feature token budgets enforced via Litellm-style middleware, (2) request batching for sentiment and damage-assessment workloads, (3) response caching for the high-repeat questions in the chatbot (currently ~22% cache hit rate, target 40%), (4) model-tier selection that routes simple queries to GPT-4o-mini and complex queries to GPT-4o (and selectively to local Falcon models in the roadmap), (5) prompt compression covered in Document 02, and (6) a monthly burn forecasting model that gives Finance 14-day forward visibility on spend. The cost-per-conversation KPI sits at $0.04 for the chatbot today and is targeted at $0.025 by Q4 2026, a 38% reduction. This document is the operating manual: every lever, every metric, every threshold, every fallback.

## Table of Contents

1. The Stakes: AI Cost as a Strategic Variable
2. Current Cost Baseline — Per-Feature Breakdown
3. Cost-per-Conversation as the Unit Economic
4. Lever 1: Per-Feature Token Budgets
5. Lever 2: Request Batching
6. Lever 3: Response Caching
7. Lever 4: Model-Tier Selection
8. Lever 5: Prompt Compression (Summary, Full in Doc 02)
9. Lever 6: Monthly Burn Forecasting Model
10. Cost Anomaly Detection and Alerting
11. Vendor Diversification as Cost Insurance
12. Cost Governance — Who Owns the Budget
13. Practical Use Cases
14. Related Topics
15. Sources
16. Audiences

---

## 1. The Stakes: AI Cost as a Strategic Variable

In the early phase of any AI product, vendor cost is a rounding error. A few hundred dollars a month, a few thousand at most. By the time the product hits product-market fit and starts to scale, vendor cost has the potential to become the single largest variable cost in the business — larger than salaries on a per-customer basis, larger than infrastructure, larger than support. Unmanaged, it grows linearly with usage and superlinearly with feature richness. This is the most common cause of the "we are growing but losing money on every customer" trap in modern SaaS.

SalisAuto's position is to take this seriously from the inflection point onward. The internal commitment is that AI cost should be **< 15% of revenue at steady state**. Today it is approximately 17% at 50 garages; the trajectory if unmanaged would take it to 55% at 200 garages (the calculation in Document 00). The arithmetic of why this matters:

- At 65% gross margin target, the cost of goods sold envelope is 35% of revenue.
- Hosting + infrastructure consumes ~8%.
- Support + customer success consumes ~5%.
- Payment processing consumes ~3%.
- That leaves ~19% available for AI cost before gross margin erodes.
- The 15% target leaves a 4-point buffer.

Every percentage point of AI cost above 15% comes directly out of either gross margin (reducing profit) or product investment (slowing roadmap) or pricing (hurting growth). All three options are bad. The right answer is to manage the AI cost itself.

There are four ways to manage LLM cost: send fewer requests (caching), send shorter requests (compression, batching), use cheaper models for cheaper requests (tier selection), and forecast accurately so capacity is bought efficiently (burn forecasting). All four levers are documented below.

## 2. Current Cost Baseline — Per-Feature Breakdown

Reference baseline as of May 2026, 50 garage customers:

| Feature | Model | Avg Tokens / Call | Calls / Month / Garage | Cost / Call | Monthly Cost / Garage | Monthly Total |
|---|---|---|---|---|---|---|
| Customer Chatbot | GPT-4o | 2,500 | 800 | $0.040 | $32.00 | $1,600 |
| AI Service Advisor | GPT-4o | 6,000 | 250 | $0.090 | $22.50 | $1,125 |
| Staff Assistant | GPT-4o | 3,000 | 240 (8 × 30) | $0.045 | $10.80 | $540 |
| Damage Assessment | GPT-4o Vision | 5,000 | 250 | $0.075 | $18.75 | $938 |
| Sentiment Analysis | GPT-4o-mini | 800 | 500 | $0.0008 | $0.40 | $20 |
| Voice (Whisper STT) | Whisper | 3 seconds | 200 | $0.0003 | $0.06 | $3 |
| **Subtotal OpenAI** | | | | | **$84.51** | **$4,225** |
| Custom ML inference | Self-hosted | n/a | varies | n/a | $48 | $2,400 |
| **Total AI cost / garage / month** | | | | | **$132.51** | **$6,625** |

Annualised: $79K/year at 50-garage scale.

At average ARR of $1,500/garage/month (~5,625 SAR), AI cost runs $132.51 / $1,500 = **8.8% of revenue**. (Note: the headline number in Document 00 was 17% because it included hosting+infrastructure as part of "AI cost." Here we isolate just the LLM line items.)

Projected to 200 garages with no optimisation: $312K/year direct OpenAI spend (4× scale, since calls-per-garage are roughly constant).

The two largest cost lines are the Customer Chatbot and the Service Advisor, both running on GPT-4o. Together they are 65% of OpenAI spend. Cost-optimisation work concentrates here.

## 3. Cost-per-Conversation as the Unit Economic

A critical decision: **measure cost per business outcome, not per API call.** The chatbot's unit is "conversation," typically 4-6 turns. The service advisor's unit is "session," typically a single complex generation. The staff assistant's unit is "query." Reporting cost per API call obscures whether business value is going up or down.

The headline KPI: **cost per resolved customer conversation.**

Definition: total OpenAI spend on chatbot in a period, divided by the number of conversations that ended without human escalation, in that period.

```
                       OpenAI chatbot spend
  CPRC  =  ─────────────────────────────────────
            (Conversations × resolution rate)
```

Today: $0.040 × 800 conversations × 0.87 resolution = $0.046 per resolved conversation per garage.

Target (Q4 2026): $0.025 per resolved conversation. This requires either:
- Cutting per-call cost by 38% (lots of room here), or
- Improving resolution rate by 38% (less room, current 87% is close to the ceiling), or
- A combination.

The plan is roughly 30% from per-call cost reduction, 8% from resolution-rate improvement.

Parallel KPIs:
- Cost per service-advisor session: $0.090 → target $0.060 (33% reduction).
- Cost per damage-assessment report: $0.075 → target $0.045 (40% reduction; via batching).
- Cost per staff query: $0.045 → target $0.025 (44% reduction; via tier routing).

All four KPIs are reported on the FinOps dashboard weekly.

## 4. Lever 1: Per-Feature Token Budgets

Every feature gets a token budget per call, enforced before the LLM is hit. The budget is not a hard cap but a soft target with overflow handling.

**Per-call budgets (current):**

| Feature | Input Token Budget | Output Token Budget | Overflow Policy |
|---|---|---|---|
| Chatbot (avg conversation) | 2,000 | 600 | Trim oldest context turns |
| Service Advisor | 4,500 | 1,800 | Truncate vehicle-history feature; warn engineer |
| Staff Assistant | 2,400 | 800 | Trim earlier context turns |
| Damage Assessment | 3,500 | 1,500 | Skip lowest-priority photo |
| Sentiment | 600 | 200 | Truncate feedback text to 500 tokens |
| Voice Intent | 200 | 100 | Reject transcript and ask user to repeat |

Budgets are enforced in middleware (in front of the LLM call). The middleware:
1. Computes the prompt-token count.
2. If under budget, passes through.
3. If over budget, applies the configured overflow policy.
4. Logs the budget hit/miss to observability.

Overflow events are visible on the cost dashboard. A feature that hits overflow on > 5% of calls triggers a review (either the budget is wrong or the prompt is bloated).

**Per-month budgets per feature:**

In addition to per-call budgets, the FinOps system tracks a per-feature monthly token budget at the SalisAuto-account level. If a feature's monthly consumption exceeds 80% of budget by mid-month, an alert fires. Exceeding 100% triggers an executive review: either the budget was wrong, or usage spiked anomalously.

## 5. Lever 2: Request Batching

Some workloads do not require synchronous, single-record processing. Three SalisAuto workloads have been migrated to batched processing:

**Sentiment Analysis.** Customer feedback arrives throughout the day but does not need real-time scoring. Batch jobs run hourly: collect all feedback received in the past hour, batch them into requests of 50 feedback items each, score in bulk. Result: 60% reduction in per-item cost (token-overhead per batch is amortised, OpenAI batch API gives a further discount).

**Damage Assessment.** A typical damage assessment uploads 4-8 photos. Rather than calling GPT-4o Vision once per photo, the orchestrator batches all photos for one vehicle into a single multi-image prompt. The model reasons across photos (better cross-angle consistency in findings) and a single prompt + tool-call structure replaces 4-8 separate calls. Result: 40% reduction in cost per assessment and a 25% improvement in cross-angle finding consistency.

**Neural-Network Forecast Refresh.** The forecasting feature generates revenue/demand predictions per garage. Rather than per-garage interactive calls, a daily batch job pre-generates forecasts for all garages overnight using the OpenAI batch API (~50% cheaper than real-time). The UI then serves cached forecasts.

Batching is not always appropriate. The chatbot, service advisor, staff assistant, and voice features are inherently interactive; user is waiting; batching adds unacceptable latency. The decision tree:

```
Does the user expect a response within seconds?
   YES → real-time (no batching)
   NO  → continue
Is the workload aggregable into chunks of 10+ items?
   YES → batch with OpenAI batch API
   NO  → real-time
```

Batched workloads currently represent ~18% of OpenAI spend and save ~$8K/year at 50-garage scale. At 200 garages the saving grows proportionally.

## 6. Lever 3: Response Caching

Response caching is the highest-leverage lever for the chatbot specifically. Many customer questions are near-identical: "what time do you open," "do you do oil changes," "how much for brake pads on a Camry." Re-generating an LLM response for each is wasteful.

**Cache architecture.** Two-level cache:

**L1 — Exact-match cache (Redis).** Hash the system-prompt-version + user-message + critical-context (garage, language). If hit, serve the cached response. Hit rate today: ~12%.

**L2 — Semantic-similarity cache (vector store).** Embed the user message. If a previously-asked message has cosine similarity > 0.92 to the new message AND the same system prompt + garage context, serve the cached response. Hit rate today: ~10%.

Combined hit rate: ~22%. Each cached call saves ~$0.040. At 800 conversations × 5 turns/conversation × 50 garages × 22% = ~44,000 cache hits per month → ~$1,760/month → ~$21K/year.

**Cache invalidation policy:**
- TTL: 24 hours by default (questions about pricing or appointment slots become stale).
- Time-sensitive queries (slots, status): TTL 5 minutes.
- Permanent invalidation when:
  - System prompt version changes.
  - Service menu changes.
  - Garage configuration changes.

**Cache quality monitoring.** Every served cache hit is compared against a fresh LLM generation on 1% of calls; if the cache-vs-fresh divergence exceeds 8% across a week, the cache strategy is reviewed.

**Cache exclusions.** The following never cache:
- Any response containing personal data.
- Any response that emits a tool call (always re-generate; the world has moved).
- Service-advisor responses (too context-dependent).
- Damage assessments (always unique).

Target hit rate: 40% by Q4 2026 via better embedding selection, prompt clustering, and aggressive caching of FAQ-style intents.

## 7. Lever 4: Model-Tier Selection

GPT-4o-mini is ~1/10 the cost of GPT-4o for input tokens and ~1/15 for output. The accuracy delta on simple tasks is small (1-3 percentage points). On complex tasks it is large (10+ points). The trick is to route each call to the cheapest model that performs adequately on it.

**Current tier mapping:**

| Feature | Model | Rationale |
|---|---|---|
| Chatbot | GPT-4o | Multi-turn reasoning, tool calling, customer-facing brand quality |
| Service Advisor | GPT-4o | Complex inference across vehicle history + OBD codes |
| Staff Assistant | GPT-4o | Technical depth; staff brand expectations |
| Damage Assessment | GPT-4o Vision | Vision required; only multimodal model that performs |
| Sentiment | GPT-4o-mini | Single-classification task; mini performs at 92% vs 4o at 93% |
| Voice Intent | GPT-4o-mini | Constrained-output classification; mini performs at 96% vs 4o at 97% |

**Planned tier expansions:**

**Chatbot tiered routing.** For each incoming user message, classify intent. Simple FAQ-style intents (hours, services, pricing-in-menu) route to GPT-4o-mini; complex intents (technical concern, complaint, booking-with-constraints) route to GPT-4o. Estimated 35-45% of chatbot calls qualify for mini; potential saving ~$30K/year at 200-garage scale.

**Service Advisor secondary opinion.** First pass uses GPT-4o-mini to generate a draft; second pass uses GPT-4o only to refine the P1/P2 items. If the mini draft is high-confidence on P3/P4 items, those skip the second pass. Estimated 25% saving at unchanged quality.

**Falcon-Arabic as cost-equivalent option for Arabic chatbot.** Saudi-developed Falcon models are competitive with GPT-4o on Arabic-language tasks at potentially lower cost and with data-residency benefits. The roadmap (Document 09) evaluates this for production by Q2 2027.

**Anthropic Claude as alternative.** Claude Sonnet 4.x has been benchmarked on the chatbot eval suite; performs within 1pp of GPT-4o on the resolution metric at similar cost. Decision criteria for adding Claude as a secondary provider:
- Risk mitigation (single-vendor exposure).
- Price competition.
- Capability advantages on specific tasks (Claude's longer context windows benefit the service advisor).

A reasonable end-state: chatbot on GPT-4o-mini for simple intents + GPT-4o for complex; service advisor on Claude Sonnet for reasoning depth; Arabic chatbot bilingually on Falcon-Arabic + GPT-4o; sentiment on GPT-4o-mini.

## 8. Lever 5: Prompt Compression (Summary)

Fully covered in Document 02. Headlines:

- Chatbot system prompt: 1,800 → 1,100 tokens (39% reduction).
- Dynamic context injection: average 600 tokens of context vs naive 1,500 (60% reduction on context).
- Few-shot pruning: 3-5 examples per call vs 12 (60% reduction).
- Output-length constraint: average response 280 tokens vs 480 baseline (42% reduction).

Combined effect: chatbot tokens-per-conversation 3,200 → 2,500 across the v1→v4 prompt evolution.

## 9. Lever 6: Monthly Burn Forecasting Model

Finance needs predictable cost. "Last month was $4,225, next month will be… we'll see" is unacceptable for an audited business. The burn forecasting model gives Finance 14-day forward visibility on OpenAI spend.

**Model inputs:**

- Run-rate (current week's spend × 4.3).
- Adoption growth (new garages onboarded × per-garage average).
- Feature adoption shifts (which features are seeing more usage).
- Seasonality (chatbot usage drops in Hajj week; sentiment processing spikes after long weekends).
- Prompt version changes (a new chatbot prompt may shift cost up or down).
- Caching layer changes.

**Model output:**

A 14-day forecast with confidence intervals, broken down by feature. Sample output for a given Tuesday:

```
                 Day forecast    Cumulative MTD    Month-end forecast
Chatbot             $58/day        $720             $1,740 (±$120)
Service Advisor     $42/day        $498             $1,210 (±$90)
Staff Assistant     $20/day        $238             $580 (±$40)
Damage Assessment   $34/day        $390             $945 (±$70)
Sentiment           $0.80/day      $9.10            $22 (±$3)
Voice               $0.12/day      $1.40            $3.40 (±$0.50)
─────────────────────────────────────────────────────────────────
TOTAL OPENAI       $155/day      $1,856            $4,500 (±$300)
```

**Model implementation:**

- Daily refresh.
- Held-out backtest: forecast accuracy on the last 60 days within ±8% of actuals (target ±5%).
- Reported to FinOps Slack channel daily; reported to CFO weekly; reported to board monthly.

**Forecast drift triggers:**
- Actual > forecast by > 15% for 3 consecutive days → investigate (could be viral growth, could be cost regression).
- Actual < forecast by > 15% for 3 consecutive days → investigate (could be lost traffic, could be quality issue).
- Confidence interval widens > 30% from baseline → model needs retraining.

## 10. Cost Anomaly Detection and Alerting

Real-time cost monitoring catches spikes before they become billing surprises.

**Tier 1 — Per-call anomaly.** A single call > $1.00 (vs typical $0.04) triggers an immediate alert. Causes: runaway loop, prompt-injection that elicited a very long response, model snapshot bug.

**Tier 2 — Per-feature hourly anomaly.** Feature's hourly cost > 3× baseline triggers an alert. Causes: a single customer running automation against the chatbot, traffic spike, caching layer failure.

**Tier 3 — Per-garage daily anomaly.** Garage's daily cost > 3× baseline triggers an alert. Causes: customer integration is hammering the API, fraud abuse, configuration error at the garage.

**Tier 4 — Account daily anomaly.** Total account daily cost > 50% above forecast triggers a CFO + CTO alert and pre-emptive rate-limiting kicks in (throttle non-critical features until investigated).

Alerts route to the FinOps Slack channel and PagerDuty for Tier 4.

A historical example of why this matters: a customer's portal integration entered a retry loop in March 2026 and submitted ~150K chatbot calls in 6 hours before the Tier 3 alert caught it. Without the alert, that single incident would have added ~$6K to the monthly bill. With the alert, the customer was contacted, the integration fixed, and ~$5.6K was avoided.

## 11. Vendor Diversification as Cost Insurance

Single-vendor exposure is a cost risk. OpenAI could raise prices 30% in a quarter (it has happened to peer vendors). Diversification mitigates.

**Current state.** Single primary vendor (OpenAI) for all LLM workloads. Single secondary capability (custom models for fraud, vision QC, etc.) but those are not substitutes for LLM tasks.

**Diversification roadmap.**

| Quarter | Action |
|---|---|
| Q3 2026 | Anthropic Claude integrated as eval-target for chatbot. Cost benchmarks established. |
| Q4 2026 | 5% of chatbot traffic routed to Claude as live A/B. Quality and cost compared. |
| Q1 2027 | Falcon-Arabic deployed in pilot for Arabic-only chatbot traffic. |
| Q2 2027 | Mistral evaluated for damage-assessment-narrator role (large context, structured output). |

Target end-state: 60% OpenAI / 25% Anthropic / 15% Falcon by Q2 2027. Single-vendor exposure at 60% rather than 100%.

The cost upside is leverage in pricing negotiations. OpenAI's enterprise team is more accommodating when the customer has alternatives.

## 12. Cost Governance — Who Owns the Budget

Cost is a CFO concern, an engineering concern, a product concern, and a CEO concern all at once. The RACI:

| Activity | R | A | C | I |
|---|---|---|---|---|
| Monthly burn forecast | FinOps + ML Eng | CTO | CFO | Executive |
| Quarterly cost-budget setting | FinOps + Head of AI | CFO | CTO, Product | Board |
| Per-feature budget setting | Head of AI | CTO | Product, FinOps | Engineering |
| Cost-anomaly response | SRE on-call | Head of Eng | FinOps | Affected customer |
| Optimisation projects | AI/ML Specialist | Head of AI | FinOps | Engineering |
| Vendor contract negotiation | CTO + CFO | CEO | Legal | Executive |
| Customer cost transparency | Customer Success | Head of Customer | FinOps | Customers |

The "customer cost transparency" row is worth highlighting. As AI features become significant cost lines, enterprise customers want to understand what drives their portion of the bill. SalisAuto's stance is to disclose per-customer AI-cost lines on enterprise tiers (white-label, multi-tenant deployments), with explicit credits when caching reduces shared cost.

## 13. Practical Use Cases

### Use Case 1 — Caching layer rollout
The AI Specialist designs the L1+L2 cache architecture; the engineering team ships it over four weeks. Cache hit rate begins at 12% (L1 only) and reaches 22% (L1+L2) within two months. Chatbot OpenAI spend drops from $0.040 per call to $0.031 average (across hits and misses). At 50-garage scale, ~$1,400/month saved.

### Use Case 2 — Tier routing on chatbot
The orchestration layer is updated to detect simple intents (hours, services, basic pricing) and route them to GPT-4o-mini; complex intents still go to GPT-4o. Routing accuracy is 94% (i.e., 94% of intents routed correctly). 38% of calls qualify for mini. Per-call cost drops from $0.040 to $0.029 average. Combined with caching, target $0.025 reached six months ahead of plan.

### Use Case 3 — Burn forecast catches usage spike
A regional reseller adds 12 new garage customers in a single week. The burn forecast on Friday projects month-end overspend of $1,800 (above budget by 8%). The CFO is alerted on Monday; the FinOps team confirms it is organic adoption (not a regression); the budget is adjusted; no surprise on the board call.

### Use Case 4 — Single-vendor incident triggers diversification
OpenAI experiences a regional API outage during peak hours. Chatbot and service advisor are down for 90 minutes. The post-incident review concludes that even with the cost-optimisation work, single-vendor exposure is unacceptable for the customer-facing chatbot. The Anthropic Claude pilot is accelerated; production rollout moves up one quarter.

### Use Case 5 — A customer asks for an AI-cost line item on their invoice
A fleet customer with 250 vehicles runs the chatbot intensely. They ask for an invoice line item showing AI cost so they can charge it back to a vehicle owner. SalisAuto's per-garage cost reporting (already maintained internally for FinOps) is exposed via an enterprise add-on; the customer gets monthly per-garage AI-usage and cost statements. The customer renews on a multi-year contract.

## 14. Related Topics

- Document 01 (Model Retraining Strategy) — custom models avoid OpenAI cost for fraud/vision/predictive.
- Document 02 (Prompt Engineering Production) — compression and few-shot pruning details.
- Document 07 (AI Failure Modes & Fallbacks) — vendor-diversification as resilience play.
- Document 09 (AI Roadmap) — Falcon, Claude, Mistral integration timelines.
- Theme 3 (DevOps & Engineering) — monitoring infrastructure that powers cost dashboards.

## 15. Sources

- `07_ai_and_automation.md` — feature inventory and per-feature call patterns.
- OpenAI pricing page (May 2026 reference).
- OpenAI Batch API documentation.
- Anthropic Claude pricing benchmarks.
- Internal FinOps dashboard at `finops.salisauto.internal/ai-spend`.

## 16. Audiences

- CFO and FinOps team — primary economic audience.
- CTO and Head of Engineering — for architectural decisions.
- AI/ML Specialists — for optimisation project ownership.
- Heads of Product and Customer Success — for capacity planning and customer disclosures.
- Board members and investors — for understanding the unit economics of AI features.
- Enterprise customers — when discussing AI-cost transparency add-ons.
