# AI Roadmap — Next 12 Months

## Executive Summary

This document specifies the SalisAuto AI roadmap for the twelve months from Q3 2026 through Q2 2027, organised by quarter and by workstream. Six workstreams are coordinated: (1) capability shipments — new AI features for customers and staff; (2) infrastructure — moving from MLOps Level 2 to Level 3; (3) cost optimisation — driving cost-per-conversation from $0.046 toward $0.025; (4) governance — chartering the AI Ethics Committee and publishing the first Annual Transparency Report; (5) vendor and partner ecosystem — adding Anthropic, Falcon/ALLaM, and Mistral to reduce single-vendor exposure; and (6) capability gaps — closing identified weaknesses in Arabic dialect handling, vision QC corner cases, and predictive-maintenance EV coverage. Across these workstreams the roadmap commits to: 4 net-new production features, 7 infrastructure milestones, 38% cost-per-conversation reduction, full Ethics Committee operation, Falcon-Arabic production deployment for Arabic chatbot traffic, and the first Annual AI Transparency Report. Build-versus-buy decisions favour buy for commodity capabilities (vector databases, observability) and build for differentiating capabilities (the AI Hub, the prompt management layer, the fairness dashboards). R&D investment over the period is approximately 1.4 million SAR ($375K USD), of which 60% is people, 25% is infrastructure, 10% is partner agreements and licensing, and 5% is external research consultation. The investment thesis: AI capability and governance are the primary competitive differentiator; the 12 months ahead are when SalisAuto either consolidates the position or loses ground to vertical-specific competitors who are also investing.

## Table of Contents

1. Roadmap Framing — Goals for the Next Twelve Months
2. The Six Workstreams
3. Quarter by Quarter
4. New Capability Shipments
5. Infrastructure and MLOps Maturation
6. Cost and Unit Economics
7. Governance and Disclosure
8. Vendor and Partner Ecosystem
9. Capability Gap Closure
10. Build vs Buy Decisions
11. Investment Thesis and Budget
12. Risks to the Roadmap
13. Success Metrics
14. Practical Use Cases
15. Related Topics
16. Sources
17. Audiences

---

## 1. Roadmap Framing — Goals for the Next Twelve Months

Three headline goals frame the next twelve months:

**Goal 1 — Move from MLOps Level 2 to Level 3.** The current state (Document 00) is honest Level 2: features in production, some automation, partial governance. Level 3 adds: full automated retraining triggered by drift on top-3 models, formal fairness dashboards, chartered ethics committee, published transparency report, automated regulatory reporting, formal feature store. This is the operational anchor for everything else.

**Goal 2 — Cut AI cost per business unit by 38%.** Cost-per-resolved-conversation moves from $0.046 to $0.025; cost-per-service-advisor-session from $0.090 to $0.060; cost-per-damage-report from $0.075 to $0.045. The mechanics (Document 03) are caching, tier routing, prompt compression, vendor diversification. Without this reduction, AI cost crosses an unsustainable share of revenue at the 200-garage scale targeted for end-2026.

**Goal 3 — Establish the AI-governance moat as a sales asset.** The Ethics Committee charter, the Annual Transparency Report, the Falcon-Arabic deployment, the public SDAIA engagement, the workforce-development narrative — taken together these are differentiators in enterprise sales and government tendering. The roadmap delivers all of them.

Underneath these three headlines sit twenty-three concrete deliverables across six workstreams.

## 2. The Six Workstreams

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│   AI ROADMAP — Q3 2026 to Q2 2027                                │
│                                                                  │
├───────────────────────────────────┬──────────────────────────────┤
│ 1. CAPABILITY SHIPMENTS           │ 4 new features              │
├───────────────────────────────────┼──────────────────────────────┤
│ 2. INFRASTRUCTURE / MLOps         │ 7 milestones                │
├───────────────────────────────────┼──────────────────────────────┤
│ 3. COST OPTIMISATION              │ 38% cost reduction target   │
├───────────────────────────────────┼──────────────────────────────┤
│ 4. GOVERNANCE & DISCLOSURE        │ Committee + Report          │
├───────────────────────────────────┼──────────────────────────────┤
│ 5. VENDOR & PARTNER ECOSYSTEM     │ Anthropic + Falcon + Mistral │
├───────────────────────────────────┼──────────────────────────────┤
│ 6. CAPABILITY GAP CLOSURE         │ Arabic, EV vision, edge cases│
└───────────────────────────────────┴──────────────────────────────┘
```

Each workstream has a named workstream lead, a quarterly review cadence, and a published OKR set. The Head of AI owns cross-workstream coordination.

## 3. Quarter by Quarter

### Q3 2026 (July–September)

**Capability shipments:**
- Customer chatbot multi-language expansion: add Urdu and Bengali for the expat customer segment in KSA.
- Vision QC: add 4 new vehicle component classes (turbocharger condition, A/C compressor wear, alternator belt, intercooler integrity).

**Infrastructure:**
- Prompt-git repository operational with the testing harness running on every PR.
- Token-budget dashboard per feature live.
- Model registry formalised on MLflow with full lineage.
- Bias-testing methodology documented and operational on three highest-risk models.

**Cost:**
- Caching layer (L1 + L2) deployed for chatbot.
- Initial tier routing (GPT-4o-mini for sentiment, voice intent) confirmed in production.

**Governance:**
- Ethics Committee charter (Document 05) ratified by Board.
- External Chair recruited.
- Committee first meeting held.

**Vendor / partners:**
- Anthropic Claude API integrated as evaluation-only target for chatbot benchmarking.
- Initial Falcon-Arabic benchmark vs GPT-4o on chatbot eval suite (3,000 cases).

**Capability gaps:**
- Arabic dialect library expansion (Najdi, Hejazi, Eastern Province dialect): 200 new few-shot examples.

### Q4 2026 (October–December)

**Capability shipments:**
- Predictive maintenance for EVs: dedicated model class for battery health, motor health, regenerative-brake wear.
- Service advisor Arabic-first mode: parallel Arabic prompt with native Saudi advisory tone.

**Infrastructure:**
- Drift detection live on three custom models (fraud, vision QC, predictive maintenance).
- Fairness dashboard live with quarterly auto-refresh.
- Auto-retraining triggered by drift on fraud-detection model.

**Cost:**
- Tier routing extended to chatbot (intent-classified routing to mini vs 4o).
- Prompt-compression project completes: average chatbot tokens-per-conversation 2,500 → 2,100.

**Governance:**
- First quarterly Ethics Committee review of full fairness portfolio.
- First Annual AI Transparency Report drafted and reviewed.
- First Annual AI Transparency Report PUBLISHED.

**Vendor / partners:**
- Anthropic Claude live A/B at 5% of chatbot traffic.
- Falcon-Arabic pilot deployment for Arabic chat at 5% traffic.

**Capability gaps:**
- Vision QC expansion for under-represented vehicle categories (heavy SUV, light commercial).

### Q1 2027 (January–March)

**Capability shipments:**
- AI fleet manager dashboard: predictive maintenance + cost forecast + recommended fleet action items, packaged for fleet customers.
- Voice command in Arabic dialect: Whisper + dialect-tuned intent classifier.

**Infrastructure:**
- Auto-retraining live on all five custom models.
- Formal feature store deployed (Feast or equivalent).
- Cost-per-conversation forecast model integrated into FinOps dashboard.

**Cost:**
- Falcon-Arabic scaled to 30% Arabic traffic; cost-per-Arabic-conversation drops 35%.
- Combined cost-per-resolved-conversation target hits $0.030 (interim milestone toward $0.025).

**Governance:**
- Customer-facing model cards published for every high-risk feature.
- Customer disclosure portal launched.

**Vendor / partners:**
- Anthropic Claude scaled to 20% chatbot traffic.
- Mistral evaluation for damage-assessment narrator.

**Capability gaps:**
- Service advisor Arabic improvements: dialect-specific guidance for common Saudi service requests.

### Q2 2027 (April–June)

**Capability shipments:**
- AI procurement assistant: helps garage managers source parts across the B2B marketplace using natural-language requirements.
- Real-time chat quality coaching for service advisors: live suggestion of better customer-communication phrasing.

**Infrastructure:**
- SDAIA disclosure portal live.
- AI failure-mode runbook tested via DR/BCP tabletop (Theme 12).
- Cost-per-conversation reaches the $0.025 target.

**Cost:**
- Full vendor portfolio in production: 55% OpenAI / 25% Anthropic / 20% Falcon-Arabic.
- Annual AI spend at projected 200-garage scale: $190K vs unmitigated $312K (39% saved).

**Governance:**
- Second Annual Transparency Report drafted.
- First external audit of the AI governance practice (independent review by an AI ethics consultancy).

**Vendor / partners:**
- Mistral evaluation complete; decision to integrate or defer documented.
- ALLaM evaluation as alternative Saudi Arabic model.

**Capability gaps:**
- Final closure on the original Q3-identified gaps; new gap list for FY27-28 generated.

## 4. New Capability Shipments

Detail on the four headline new features:

**Capability 1 — AI fleet manager dashboard (Q1 2027).**

For fleet customers (Tier 2 customer segment, ~15% of customer base, ~40% of revenue), a fleet-specific AI dashboard surfaces:
- Aggregated predictive-maintenance projections across the fleet, ranked by urgency.
- Cost forecast for the next 30/60/90 days based on the prediction set.
- Recommended fleet actions (proactive replacements, optimal scheduling windows).
- Anomaly detection at the fleet level (one vehicle behaving differently from cohort).

Build / buy: build, leveraging existing predictive-maintenance and forecasting models. Adds: dedicated fleet UI, aggregation layer, fleet-specific reports.

Effort: ~3 engineer-months. Launch: Q1 2027.

**Capability 2 — Predictive maintenance for EVs (Q4 2026).**

EVs are a growing share of KSA's vehicle fleet (Vision 2030 EV adoption targets, plus the entry of Lucid in KSA, plus the Chinese EV imports). Existing predictive maintenance is calibrated on ICE telemetry. EV-specific predictions needed:
- Battery state of health (SoH) projection.
- Motor controller health.
- Regenerative brake wear (different wear pattern from friction brakes).
- Coolant system for battery-thermal-management failure.
- Charge-port wear.

Build / buy: build on existing model architecture with EV-specific training data. Requires partnerships with EV-savvy garages for training data collection.

Effort: ~4 engineer-months plus data partnership setup. Launch: Q4 2026.

**Capability 3 — Voice command in Arabic dialect (Q1 2027).**

The existing voice command interface uses Whisper for STT plus a GPT-4o-mini intent classifier. Whisper handles Arabic reasonably but not perfectly on KSA-specific dialect. The improvement:
- Fine-tune the intent classifier on dialect-specific transcripts.
- Add dialect-specific command vocabulary.
- Improve disambiguation of similar-sounding intents in dialect.

Build / buy: build on existing infrastructure plus dialect-data collection.

Effort: ~2 engineer-months plus annotation. Launch: Q1 2027.

**Capability 4 — AI procurement assistant (Q2 2027).**

The B2B Parts Marketplace has 10M+ parts. Manual search is slow for unusual requirements. The procurement assistant lets a garage manager describe what they need in natural language ("brake kit for a 2019 Hilux that's been sourced regionally, with ceramic option preferred") and surfaces best matches with supplier comparison.

Build / buy: build, using existing parts-recommendation model architecture extended with conversational interface.

Effort: ~5 engineer-months. Launch: Q2 2027.

## 5. Infrastructure and MLOps Maturation

The seven infrastructure milestones:

1. **Prompt-git repository operational** (Q3 2026) — described in Document 02.
2. **Model registry on MLflow** (Q3 2026) — replaces the current homegrown Postgres-based registry with MLflow Model Registry for richer lineage.
3. **Drift detection live on three models** (Q4 2026) — fraud, vision QC, predictive maintenance.
4. **Auto-retraining live on top-3 models** (Q1 2027) — drift-triggered retrains for fraud, vision QC, predictive maintenance.
5. **Formal feature store deployed** (Q1 2027) — Feast or equivalent, centralising feature computation across training and inference.
6. **Fairness dashboard live with quarterly auto-refresh** (Q4 2026) — described in Document 04.
7. **SDAIA disclosure portal live** (Q2 2027) — described in Document 08.

These milestones complete the Level 2 → Level 3 maturity transition.

## 6. Cost and Unit Economics

The cost trajectory by quarter:

| Quarter | Cost per Resolved Conversation | Cost per Advisor Session | Annual Run-rate ($, 200 garages) |
|---|---|---|---|
| Q2 2026 (baseline) | $0.046 | $0.090 | $312K |
| Q3 2026 | $0.040 | $0.085 | $284K |
| Q4 2026 | $0.035 | $0.078 | $245K |
| Q1 2027 | $0.030 | $0.068 | $210K |
| Q2 2027 (target) | $0.025 | $0.060 | $190K |

Drivers:
- Caching (Q3-Q4): $1.6K/month saved.
- Tier routing (Q4-Q1): $3.2K/month saved at scale.
- Prompt compression (continuous): $1.0K/month saved.
- Falcon-Arabic adoption (Q4-Q2): $2.5K/month saved as Arabic share grows.
- Vendor competition (Q1-Q2): negotiated rate improvements.

Combined savings: ~$8.3K/month at 200-garage scale, or ~$100K/year.

## 7. Governance and Disclosure

Three governance milestones:

**Ethics Committee chartered and operating (Q3 2026).** Charter ratified; external Chair recruited; first meeting held; quarterly cadence established. Documented in Document 05.

**Annual Transparency Report published (Q4 2026).** First report covering FY26 published at `salisauto.com/ai-transparency`. Includes per-feature metrics, fairness audits, incident summaries, workforce composition, roadmap commitments.

**Customer model cards published (Q1 2027).** Each high-risk feature has a public model card describing purpose, training data, accuracy, fairness, limitations, contact. Customer-facing disclosure portal at `salisauto.com/ai-disclosures`.

## 8. Vendor and Partner Ecosystem

The vendor-portfolio evolution:

| Quarter | OpenAI Share | Anthropic Share | Falcon/Arabic Share | Other |
|---|---|---|---|---|
| Q2 2026 (now) | 100% | 0% | 0% | 0% |
| Q3 2026 | 95% | 5% (eval) | 0% | 0% |
| Q4 2026 | 80% | 5% (live) | 15% (pilot) | 0% |
| Q1 2027 | 65% | 20% (live) | 15% | 0% |
| Q2 2027 (target) | 55% | 25% | 20% | 0% (Mistral deferred or 5% if approved) |

Vendor diversification also covers commercial leverage. With three viable providers, vendor pricing conversations move from one-sided to negotiated. Realistic negotiation targets: 10-15% rate reduction on OpenAI, similar on Anthropic, as competition matures.

**Partner ecosystem beyond vendors:**

- **Anthropic** — primary secondary LLM provider; conversation depth and long-context advantages.
- **Falcon (TII)** — primary Saudi/regional Arabic LLM; data-residency and Vision 2030-alignment driver.
- **ALLaM (SDAIA)** — alternative Saudi Arabic LLM; evaluation only initially.
- **Mistral** — evaluated for damage-assessment narration; decision Q2 2027.
- **Roboflow** — vision annotation tool; commercial relationship.
- **Label Studio (HumanSignal)** — annotation tool; open-source plus support.
- **AWS** — infrastructure including me-central-1 region.
- **Two Saudi technical schools** — workforce pipeline.
- **King Saud University ML programme** — research and intern pipeline.

## 9. Capability Gap Closure

Identified gaps and their closure plans:

**Arabic dialect handling.** Najdi, Hejazi, Eastern Province dialect coverage. Gap: chatbot intent-resolution accuracy 84% on dialect vs 87% baseline. Closure: 200 new few-shot examples per quarter, dedicated dialect testing, Falcon-Arabic deployment. Target accuracy 87% by Q2 2027.

**EV-specific predictive maintenance.** Gap: insufficient EV training data; existing model accuracy on EVs ~73% vs 89% overall. Closure: data partnerships with EV-specialist garages, dedicated EV class in model architecture, EV-specific telemetry features. Target 88% by Q1 2027.

**Vision QC under-represented categories.** Gap: heavy SUVs and light commercial vehicles under-represented in training data. Closure: focused annotation sprints, augmentation. Target 91% across all categories by Q4 2026.

**Service advisor for fleet contexts.** Gap: model is calibrated for retail customers; fleet contexts have different priorities. Closure: dedicated fleet prompt variant, fleet-specific examples. Target Q1 2027.

**Damage assessment edge cases.** Gap: night-time photos, partial-vehicle photos, unusual angles. Closure: continuous adversarial-set expansion, photo-guidance improvements in the customer-facing UI. Target Q4 2026.

## 10. Build vs Buy Decisions

The general principle: build what differentiates; buy what is commodity.

| Capability | Decision | Rationale |
|---|---|---|
| AI Hub UI | Build | Differentiating customer-visible surface |
| Prompt management | Build | Differentiating for ops velocity |
| Fairness dashboard | Build | Tied to specific models and data |
| Model registry | Buy (MLflow) | Mature open source; no differentiation in building |
| Feature store | Buy (Feast) | Same |
| Annotation tool (vision) | Buy (Roboflow) | Best-in-class UX |
| Annotation tool (structured) | Buy (Label Studio) | Same |
| Annotation tool (fraud) | Build | Domain-specific integration needs |
| Vector store | Buy (Pinecone or similar) | Commodity |
| Observability (general) | Buy (Datadog) | Commodity |
| Observability (AI-specific) | Build on top of Datadog | Custom metrics |
| LLM-prompt orchestration | Build | Differentiating; performance-sensitive |
| Voice STT | Buy (Whisper) | Best-in-class |
| Vision foundation | Buy (GPT-4o Vision) | Best-in-class |
| Custom CNN for vision QC | Build | Differentiating; KSA-specific data |
| Custom fraud ensemble | Build | Differentiating; integrates internal signals |

## 11. Investment Thesis and Budget

**Investment thesis.** AI capability and governance are the primary competitive differentiator for SalisAuto. The vertical-specific competition (other automotive ERPs in KSA and GCC) is investing in AI; the broader competition (horizontal SaaS expanding into automotive) has AI scale but lacks vertical depth. SalisAuto's window of advantage is the next 18-24 months, in which the team can lock in customer relationships and regulatory positioning before the competitive landscape consolidates. Under-investing in AI in this window would commoditise SalisAuto as a "good Saudi ERP" rather than "the Saudi AI-native automotive platform."

**12-month R&D budget for AI: 1.4 million SAR ($375K USD).**

| Category | Share | $ |
|---|---|---|
| People (engineering, AI specialists, annotation leads) | 60% | $225K |
| Infrastructure (GPU compute, KSA cloud, vendor APIs) | 25% | $94K |
| Partner agreements and licensing (annotation tools, model providers) | 10% | $37.5K |
| External research consultation, ethics review, audits | 5% | $18.5K |

This is incremental to ongoing AI operating cost. Total AI spend (operating + R&D) lands around $565K, or ~10% of annual revenue at the 200-garage scale. This is sustainable and supports the 65% gross margin target.

**Return on investment.** The R&D investment is expected to:
- Save ~$100K/year in operating cost via the cost-optimisation workstream.
- Unlock ~$1.5M in enterprise revenue via the governance-as-sales-asset positioning (estimated 3-5 enterprise deals attributable).
- Reduce vendor-concentration risk worth ~$300K in scenario-weighted terms.

Payback period < 18 months on a strict cost-savings basis; faster considering revenue effects.

## 12. Risks to the Roadmap

**Talent risk.** Two key roles (MLOps engineer, dedicated annotation lead) are on the hiring plan; failure to fill on time delays Q4 and Q1 milestones. Mitigation: active recruiting from Q3; backup of contractor capacity.

**Vendor risk.** Falcon-Arabic or Anthropic Claude could underperform expectations or change commercial terms. Mitigation: maintain GPT-4o as fallback; benchmark continuously; defer Falcon production if benchmarks don't meet targets.

**Regulatory risk.** SDAIA could issue new requirements that demand additional disclosure or restructure data flows. Mitigation: proactive engagement; built-in capacity for additional reporting.

**Customer-adoption risk.** Cost-optimisation depends on caching, which depends on customer usage patterns. If patterns shift (more long-tail questions), caching gains are smaller. Mitigation: model the sensitivity; have backup levers.

**Macroeconomic risk.** Saudi macro is strong but global rates, oil prices, or geopolitical events could shift capital availability. Mitigation: governance and cost work generates value even in compressed-budget scenarios.

## 13. Success Metrics

Twelve-month success at horizon end (June 2027):

- **Capability:** 4 new features shipped; vision QC accuracy ≥ 91% across all categories; predictive maintenance accuracy ≥ 89% including EVs; chatbot Arabic intent-resolution ≥ 87%.
- **Cost:** Cost per resolved conversation $0.025; AI cost ≤ 15% of revenue at 200-garage scale.
- **Governance:** Ethics Committee operating monthly with > 90% attendance; first Annual Transparency Report published; second draft underway; zero unresolved fairness audit findings.
- **Vendor diversification:** OpenAI share ≤ 60%; Anthropic ≥ 20%; Falcon-Arabic ≥ 15%.
- **MLOps maturity:** Level 3 achieved across model registry, automated retraining, drift detection, fairness dashboards, formal feature store.
- **Workforce:** Saudi national headcount ≥ 70% on AI-relevant roles; three technical-school converts.

Failure on any single metric does not invalidate the roadmap; failure on three or more triggers a Board-level review.

## 14. Practical Use Cases

### Use Case 1 — Ethics Committee first meeting
Q3 2026: the external Chair convenes the inaugural Ethics Committee meeting. The agenda covers Charter ratification, review of existing fairness audits, approval of the first Annual Transparency Report outline, and assignment of priorities for the first quarter. Minutes are circulated; the Committee establishes its rhythm.

### Use Case 2 — Falcon-Arabic pilot decision point
Q4 2026: benchmark results on Falcon-Arabic-7B show Arabic chatbot intent-resolution at 84% vs GPT-4o at 87%. Latency is similar; cost is 38% lower. The Head of AI brings the decision to the Ethics Committee: deploy at 15% pilot or defer? Committee approves the pilot with a six-month review window and clear quality gates.

### Use Case 3 — Annual Transparency Report drives enterprise deal
Q1 2027: a large fleet customer in active sales evaluation reviews the Annual Transparency Report published in Q4 2026. The customer's compliance team is impressed by the demographic-parity audit results and the SDAIA alignment narrative. The deal closes at a value 22% higher than initial pricing benchmark because the customer accepts a premium for AI-governance assurance.

### Use Case 4 — Customer requests bias audit on their specific data
Q1 2027: a customer's HR team queries whether the Smart Job Assignment is biased against women in technician roles. Using the audit log infrastructure and the fairness dashboard, the team runs the customer's specific data through the fairness framework within five business days. The audit returns a clean result; the customer is satisfied. The case becomes a model card example.

### Use Case 5 — Vendor outage tests vendor-diversification readiness
Q2 2027: OpenAI experiences a 4-hour API outage. The chatbot fails over to Anthropic Claude (already serving 25% of traffic) which absorbs the full chatbot load with manageable latency degradation. The service advisor falls back to the manual template (Anthropic does not yet serve service-advisor traffic in production). Total customer-visible impact: brief latency spike on chatbot, manual service-advisor mode for 4 hours. The diversification investment is validated; post-incident review accelerates Anthropic adoption for service advisor.

## 15. Related Topics

- All ten preceding documents in this theme — the roadmap operationalises every one.
- Theme 1 (Saudi Regulatory) — regulatory roadmap interplay.
- Theme 7 (Partner & Channel Ecosystem) — broader partner strategy.
- Theme 8 (Multi-Country GCC Expansion) — geographic context for capability expansion.
- Theme 17 (Founder & Executive) — investment thesis for board / investor communications.

## 16. Sources

- `07_ai_and_automation.md` — current capability inventory.
- All preceding documents in `theme_04_aiml_ops_governance/`.
- `TOPIC_EXPANSION_OPPORTUNITIES.md` — strategic framing.
- OpenAI, Anthropic, Mistral, TII Falcon, SDAIA ALLaM public documentation.
- Internal: SalisAuto FY27 budget planning materials.

## 17. Audiences

- Head of AI / CTO — primary roadmap owner.
- CEO and executive team — strategic context.
- Board of Directors — investment thesis.
- Engineering leadership — execution context.
- Product team — capability ship coordination.
- Sales and Customer Success — capability ship and governance asset awareness.
- Investors and external advisors — for diligence and board prep.
- Future hires evaluating the AI org.
