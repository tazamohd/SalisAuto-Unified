# Strategic Risk Deep Dive

**Document type:** Risk category deep dive — Strategic
**Audience:** Board, Audit Committee, CEO/Founder, investors, strategy advisors
**Status:** v1.0 — May 2026
**Owner:** Founder / CEO
**Review cadence:** Quarterly strategy review, annual board off-site

---

## Executive Summary

Strategic risk for SalisAuto is the risk that the chosen business strategy fails to achieve its objectives because of competitor action, market shifts, technology disruption, business-model inadequacy, or capital constraints. Unlike operational or compliance risks, strategic risks are characterised by long time horizons, deep uncertainty, and consequential second-order effects — and they admit far less mathematical quantification than other risk categories. SalisAuto's risk appetite for strategic risk is "High (calculated)" reflecting the reality that early-stage companies must take strategic bets to win their market. This document treats five strategic risk theatres: (1) competitor moves (AutoLeap KSA entry, Tekmetric expansion, local Saudi incumbents responding), (2) market shifts (Vision 2030 policy changes, automotive aftermarket digitisation pace, consumer preference shifts), (3) technology disruption (LLM commoditisation, emergence of agentic AI, vertical AI platforms, open-source displacement), (4) business-model risk (pricing model breakage, customer-acquisition-cost inflation, value-perception shifts), and (5) capital risk (fundraising windows, dilution trajectory, alternative capital paths). Scenarios are developed in bull/base/bear formulations and stress-tested against the risk-appetite statement. The highest-residual strategic risk is STR-003 (LLM commoditisation reducing AI moat) at L=4, I=4, R=16 — actively mitigated through depth-of-domain integration and Saudi-vertical defensibility. The strategic-risk review feeds annual strategy reformulation.

---

## Table of Contents

1. Strategic Risk Framework
2. Strategic Risk Register
3. Competitor Risk
4. Market Shift Risk
5. Technology Disruption Risk
6. Business-Model Risk
7. Capital Risk
8. Scenario Analysis
9. Strategic Risk Indicators
10. Use Cases
11. Related Topics
12. Sources & References
13. Audiences

---

## 1. Strategic Risk Framework

Strategic risk requires a different framework than operational risk. Three principles guide SalisAuto's approach:

**Principle 1 — Embrace deep uncertainty.** Strategic risks involve unknown unknowns. Precise probability estimates are usually false precision. SalisAuto uses scenario thinking (bull/base/bear with named drivers) rather than probability-weighted point estimates for most strategic risks.

**Principle 2 — Watch indicators, not events.** Strategic risks rarely arrive as discrete events. They emerge as gradual shifts in indicators (competitor headcount, partnership announcements, regulatory tone, technology benchmarks). SalisAuto maintains a strategic-risk indicator dashboard reviewed monthly.

**Principle 3 — Optionality is a hedge.** Maintaining strategic options (architectural flexibility, vendor warm-backups, geographic optionality, capital optionality) reduces strategic risk exposure even when specific scenarios cannot be predicted.

### 1.1 Strategic risk vs. strategic uncertainty

A useful distinction: *strategic risk* is variability around an expected outcome (e.g., 2026 ARR target ±25%). *Strategic uncertainty* is fundamental ignorance about which game is being played (e.g., will Saudi government enter the GMS market with a state-owned offering). The Audit Committee treats these separately — risks via the register, uncertainties via the annual strategy off-site.

---

## 2. Strategic Risk Register

| Risk ID | Title | L | I | R | Horizon |
|---|---|---|---|---|---|
| STR-001 | AutoLeap or Tekmetric enters KSA at scale | 3 | 4 | 12 | 12–24 mo |
| STR-002 | Local Saudi incumbent develops competitive product | 3 | 3 | 9 | 18–36 mo |
| STR-003 | LLM commoditisation erodes AI moat | 4 | 4 | 16 | 12–18 mo |
| STR-004 | Agentic AI replaces SaaS workflow tools | 2 | 5 | 10 | 24–36 mo |
| STR-005 | Vision 2030 policy shift away from automotive focus | 1 | 4 | 4 | 24+ mo |
| STR-006 | Customer-acquisition cost inflation | 3 | 3 | 9 | 6–12 mo |
| STR-007 | Series A fundraising window closes | 2 | 5 | 10 | 6–12 mo |
| STR-008 | Pricing model breakage (e.g., per-token pass-through) | 2 | 3 | 6 | 12+ mo |

---

## 3. Competitor Risk

### 3.1 Competitor landscape (May 2026)

| Competitor | Type | Saudi presence | Likely move | Likelihood (12 mo) |
|---|---|---|---|---|
| AutoLeap (US) | Global SaaS GMS | None today | KSA market entry | 35% |
| Tekmetric (US) | Global SaaS GMS | None today | KSA market entry | 25% |
| Mitchell 1 / Snap-on | Enterprise GMS | Limited | Mid-market push | 15% |
| Saudi incumbent (legacy ERP) | Local | Strong | Modernisation play | 40% |
| Saudi incumbent (new entrant) | Local | None | Founder-led startup | 30% |
| OEM-direct platforms | Indirect | Variable | Dealer-only platform | 25% |
| Big-tech vertical (Google, AWS) | Indirect | Present | Vertical platform | 10% |

### 3.2 STR-001 deep dive — AutoLeap KSA entry

**Threat:** AutoLeap is a well-funded US GMS SaaS (~USD 65M+ raised) actively expanding internationally. KSA entry is plausible within 12–24 months, possibly via partnership with a local distributor or direct via Riyadh office.

**Probable AutoLeap advantages:** mature feature breadth, English-language polish, US enterprise customer references, global capital base.

**Probable AutoLeap disadvantages:** limited Arabic localisation, no ZATCA/PDPL/NCA depth at launch, no Saudi cultural fluency, slow procurement cycles as foreign vendor.

**SalisAuto defensibility positions:**
- Saudi-native compliance from day one (ZATCA, PDPL, NCA built in)
- Arabic-first product (not translated)
- Local customer-success and implementation
- Founder Saudi presence and relationships
- Vision-2030-aligned messaging
- Mada / HyperPay native integration
- Saudi government and dealer-association engagement

**Mitigation actions:**
- Annual competitive intelligence audit
- Customer-success motion designed to be uncopiable by remote-only competitor
- 24-month contract terms with auto-renewal lock in current customers
- Brand investment in "Saudi-built" positioning
- Speed of Saudi-regulation feature delivery (monitor + ship within 30 days)

### 3.3 Competitor watch dashboard

| Indicator | Source | Cadence | Trigger |
|---|---|---|---|
| AutoLeap KSA hiring (LinkedIn) | LinkedIn | Monthly | First Riyadh role posted |
| AutoLeap KSA partnerships | Press releases | Weekly | Saudi partnership announced |
| Tekmetric internationalisation | Earnings + press | Quarterly | KSA mentioned |
| Saudi incumbent product features | Public roadmaps | Quarterly | AI/SaaS launch |
| Local startup funding | Argaam, MAGNiTT | Monthly | GMS-adjacent funding |
| OEM dealer-platform announcements | OEM press | Weekly | Local market relevant |

---

## 4. Market Shift Risk

### 4.1 Vision 2030 dependency

SalisAuto's market thesis depends on Saudi automotive aftermarket digitisation, which is directly downstream of Vision 2030 SME modernisation initiatives. A shift in policy emphasis would affect customer demand timing.

| Vision 2030 driver | SalisAuto dependence | Risk if shifts |
|---|---|---|
| SME productivity programmes | High | Demand timing slows |
| Cashless payments | High | Mada/Stripe revenue model intact |
| ZATCA digitisation | Very high | Direct product driver |
| Saudization (Nitaqat) | Medium | Customers hire more Saudis → demand stable |
| Tourism / mobility | Medium | Vehicle volume up → workshop demand up |
| Public investment in transport | Low | Indirect |

### 4.2 Aftermarket digitisation pace

The base case is gradual digitisation over 5–10 years driven by ZATCA, generational change in workshop ownership, OEM dealer requirements, and consumer expectations. Bull case: accelerated by 2–3 years due to Saudi government mandate. Bear case: slower than expected as small workshops resist change.

Indicators tracked:
- ZATCA Phase-2 wave onboarding pace
- Cashless payment penetration in aftermarket
- Digital marketing spend by aftermarket businesses
- Smartphone-based service booking trends

### 4.3 Consumer-preference shifts

Risk: shift toward EVs reduces aftermarket service volume per vehicle (EVs have ~40% less service touch). Mitigations:
- SalisAuto product positioned to add value across ICE and EV
- Battery-health and EV-specific features in 2027 roadmap
- Dealer relationships span ICE and EV channels

---

## 5. Technology Disruption Risk

### 5.1 STR-003 deep dive — LLM commoditisation

**Threat:** GPT-class capabilities are becoming commodities. Open-source models (Llama 4, DeepSeek, Mistral) close the gap with frontier models in 12–18 months. API prices halve every 9–12 months. The capability that distinguishes SalisAuto's AI today may be a baseline expectation by 2028.

**Implication:** AI-only differentiation does not constitute a durable moat. SalisAuto's moat must come from non-AI sources: data (proprietary Saudi automotive datasets), workflows (specific to Saudi GMS practice), regulatory depth, customer relationships, brand.

**Mitigations:**
- Multi-model architecture protects against single-vendor pricing
- Investment in proprietary data (Saudi-specific training data, parts compatibility, customer-behaviour models)
- Workflow depth — features that require deep domain understanding regardless of underlying model
- Regulatory moat — ZATCA, PDPL, NCA, SDAIA compliance is not easily replicable by foreign entrants
- Brand investment — "Saudi-built AI" as a category position

### 5.2 STR-004 — Agentic AI disrupting SaaS workflow tools

**Threat:** General-purpose agentic AI (Claude with Computer Use, GPT with computer-using agents) could perform GMS workflows directly in a browser without specialised SaaS. Why pay for SalisAuto if a workshop owner can instruct a general AI to manage the workshop?

**Realistic timing:** 24–36 months for production-grade GMS-equivalent agentic capability.

**SalisAuto response strategy:**
- Embrace, don't fight — SalisAuto adds an agentic layer rather than competing with general agents
- Vertical depth defends — Saudi-specific compliance, OEM-data integrations, parts catalogues create switching cost regardless of agent capability
- Data-network defends — value comes from aggregated insights across customer base
- Trust defends — workshop owner trusts a Saudi-domiciled, PDPL-compliant vendor more than a foreign general agent

### 5.3 Technology disruption indicators

| Indicator | Source | Trigger |
|---|---|---|
| Open-source LLM benchmark gap to GPT-class | LMSys leaderboards | Gap closes < 5% |
| OpenAI API price per million tokens | OpenAI pricing | 50% drop in 12 months |
| Agentic AI production deployments | Industry tracking | First major SaaS displaced by agent |
| Saudi-language LLM availability | Saudi research, ALLaM | KSA-domiciled model availability |

---

## 6. Business-Model Risk

### 6.1 Current business model

| Component | Current state | Risk |
|---|---|---|
| Revenue model | SaaS per-branch monthly + per-seat | Per-token pass-through model under pricing pressure |
| Customer-acquisition channel | Founder-led + referrals | CAC inflation as referrals saturate |
| Customer-success motion | High-touch implementation | Doesn't scale beyond SAR 30M ARR without rework |
| Pricing tiers | Three tiers based on branch count | Mid-tier squeezing |
| Contract structure | 12-month standard, 24-month with discount | Long-term lock-in valuable but may slow renewals |
| Unit economics | LTV/CAC = 4.2 | Inflation in CAC compresses ratio |
| Gross margin | 68% | Compression from OpenAI cost growth |

### 6.2 STR-006 — CAC inflation risk

As referral channels saturate and paid channels become primary, CAC is likely to inflate from current SAR 8.5K per customer (blended) to SAR 12–18K (paid-dominated). Mitigations:
- Investment in content marketing (organic) before paid spend ramps
- Channel partnerships (OEM dealer associations, automotive training institutes) for low-cost referrals
- Product-led growth via free tier or limited-scope offering (planned 2027)
- Brand investment to reduce friction in sales cycle

### 6.3 STR-008 — Pricing-model breakage

The current per-branch SaaS pricing creates risk if customer usage of AI features outstrips pricing assumptions. Mitigations:
- Token-budget caps at the per-branch tier level
- Cost-attribution dashboards for customer success to identify outliers
- Optional usage-based premium tier for high-AI-usage customers
- Annual pricing review with cost-of-serve analysis per tier

---

## 7. Capital Risk

### 7.1 Current capital position

| Item | Value |
|---|---|
| Cash on hand | SAR 4.1M |
| Runway (current burn) | ~14 months |
| Last raise | Pre-seed, 2024 |
| Series A target | SAR 12–18M, close Q1 2027 |
| Valuation expectations | SAR 60–80M post-money |

### 7.2 STR-007 — Fundraising window risk

**Threat:** Saudi VC funding climate cools by Series A trigger date, forcing either down-round, bridge, or distressed exit.

**Probability assessment:** Saudi VC capital deployment slowed 22% in 2024 from 2022 peak but remains higher than 2019 baseline. Vision 2030 capital programmes (SVC, Jada) continue. Probability of "closed window" in 6–12 months: ~10%. Probability of "challenging window" (longer process, lower valuations): ~30%.

**Mitigations:**
- Begin Series A conversations 9 months before need
- Maintain optionality: Saudi VCs + GCC VCs + international Tier-1 (Sequoia ME, A16Z growth, BVP Bahrain office)
- Bridge optionality: existing investors pre-committed for follow-on
- Revenue-based financing as bridge alternative (Capchase, Pipe)
- Strategic-investor optionality (automotive OEMs, parts distributors)
- Always-ready data room

### 7.3 Dilution trajectory management

Current cap table: founder 75%, pre-seed investors 18%, employee pool 7%. Series A target: minimal further dilution (12–15%) supports founder maintaining majority through Series B if all goes well.

### 7.4 Alternative capital paths

| Path | Pros | Cons |
|---|---|---|
| Traditional VC Series A | Validated, network effects | Dilution, board governance overhead |
| Saudi sovereign / quasi-sovereign | Strategic alignment, depth | Slower process, governance constraints |
| Strategic / corporate | Distribution, customers | Customer-conflict risk |
| Revenue-based / venture debt | Non-dilutive | Cash-flow constraints |
| Bootstrap to profitability | Full control | Slower growth, optionality loss |

---

## 8. Scenario Analysis

### 8.1 Bull / base / bear scenarios (24-month horizon)

| Driver | Bull | Base | Bear |
|---|---|---|---|
| ARR growth | 80% YoY | 40% YoY | 15% YoY |
| Net retention | 130% | 110% | 95% |
| New-customer CAC | SAR 6K | SAR 10K | SAR 18K |
| Top-3 concentration | 25% | 35% | 50% |
| AutoLeap KSA entry | Yes Q4 2027 | Yes Q2 2027 | Q4 2026 |
| LLM model cost | -40% | -20% | flat |
| Series A close | Q4 2026 @ SAR 100M post | Q1 2027 @ SAR 70M post | Q3 2027 @ SAR 45M post |
| 24-month outcome | Series B teed up | Steady progress | Down-round risk |

### 8.2 Scenario response plans

**Bull plan:** Accelerate hiring, geographic expansion to UAE Q3 2027, brand investment.

**Base plan:** Steady execution per current plan, Series A on schedule, balanced growth.

**Bear plan:** Cost reduction (delay non-critical hires), customer-success intensification, runway extension to 22+ months, bridge fundraise from existing investors, evaluate strategic alternatives at 12 months.

---

## 9. Strategic Risk Indicators

A monthly-reviewed indicator dashboard:

| Indicator | Source | Trigger | Reviewer |
|---|---|---|---|
| Net new ARR (rolling 90-day) | CRM | -25% MoM | Founder |
| Net retention (rolling) | Customer data | < 100% | Founder |
| Sales-cycle length | CRM | +30% | Sales lead |
| Win rate | CRM | -20% | Sales lead |
| Customer-success NPS | Surveys | < 30 | CS lead |
| AutoLeap KSA mentions | LinkedIn / press | Any | Marketing |
| Saudi VC funding climate | MAGNiTT | -30% QoQ | Founder |
| OpenAI cost per request | Internal | +25% | CTO |
| Open-source LLM benchmark gap | LMSys | Gap < 5% | CTO |
| Cash runway (months) | Finance | < 12 | Founder + Board |

---

## 10. Use Cases

### Use Case 1 — Quarterly strategy review
Founder reviews indicator dashboard with Audit Committee → identifies 2 indicators in warning zone (CAC up 15%, AutoLeap added Saudi LinkedIn presence) → mitigation actions assigned → board notified.

### Use Case 2 — AutoLeap announces KSA office (real event)
Trigger fires → competitive-intelligence sprint launched → impact assessment by sales + product → defensive actions: accelerate 24-month contracts, double-down brand investment, Vision-2030 customer-references push.

### Use Case 3 — Series A fundraise initiation
9 months before runway target → founder initiates investor outreach → data room ready → first meetings → competitive process → close on terms aligned to plan.

### Use Case 4 — Bear scenario activation
ARR growth slips to 22% in Q3 → bear plan triggered → hiring freeze except critical → cost reduction SAR 280K/year → runway extended from 13 to 18 months → bridge conversations begun with existing investors.

### Use Case 5 — Open-source LLM capability close-up
Llama 4 closes benchmark gap to 3% → CTO evaluation sprint → cost-quality comparison → decision: maintain GPT-class for safety-critical, route lower-risk queries to open-source → margin improvement SAR 180K/year.

---

## 11. Related Topics

- `_TOPIC_FULL/25_project_history_and_governance.md` — governance origin
- `theme_06_brand_marketing_assets/*` — brand and positioning
- `theme_08_multi_country/*` — geographic expansion
- `theme_10_risk_management/02_financial_risk.md` — capital risk overlap
- `theme_10_risk_management/07_ai_model_risk.md` — tech-disruption overlap
- `theme_17_founder_executive/*` — leadership transitions

---

## 12. Sources & References

- COSO ERM 2017 (strategic risk approach)
- Roger Martin — *Playing to Win*
- Richard Rumelt — *Good Strategy Bad Strategy*
- Saudi MAGNiTT venture-capital reports
- MENA Bytes — Saudi tech ecosystem analysis
- AutoLeap, Tekmetric public press

---

## 13. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board | All; especially 8 (scenarios) | Approve strategy |
| CEO / Founder | All | Operate strategy |
| Investors | 2 (register), 8 (scenarios), 9 (indicators) | Pattern-match diligence |
| Strategy advisors | All | External challenge |
| Sales lead | 3 (competitors) | Competitive enablement |
| CTO | 5 (technology) | Tech roadmap input |
| External Board members | 8 (scenarios) | Independent challenge |

---

*End of Strategic Risk Deep Dive.*
