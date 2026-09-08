# AI Strategy

| | |
|---|---|
| **Audience** | Product, engineering, leadership, investors, enterprise buyers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_emerging_technologies.md](02_emerging_technologies.md) · [03_innovation_pipeline.md](03_innovation_pipeline.md) · [../09_Security_Compliance_and_Governance/03_ai_governance_framework.md](../09_Security_Compliance_and_Governance/03_ai_governance_framework.md) · [../10_Customer_Support_and_Experience/02_customer_experience_features.md](../10_Customer_Support_and_Experience/02_customer_experience_features.md) |

## Summary

SALIS AUTO combines OpenAI GPT-4o (with GPT-5 referenced in newer documents), GPT-4o-mini, Whisper, and custom machine-learning models across 13 production AI features, surfaced through the AI and Automation Hub. This document states the strategy behind that surface: where AI lands and why, the production feature inventory with accuracy benchmarks, build-versus-buy rules, data pipeline and evaluation practice, the roadmap, and the KPIs. Governance rules live in section 09.

## Strategic principles

1. AI ships only where it materially helps the user, never because it is fashionable.
2. Every AI feature has a measurable outcome and a kill criterion.
3. Customer data is not used to train external general models.
4. Arabic-first, including evaluation sets.
5. All AI is advisory; humans approve irreversible actions.

## The production AI surface

| Feature | Route | Accuracy | What it does |
|---|---|---|---|
| AI Automation Hub | `/ai-automation` | | Per-feature toggles, accuracy and usage metrics, training-data quality |
| Customer AI chatbot | `/ai-chatbot` | 87% | GPT-4o, Arabic and English, under 2 s; booking, status, technical Q&A |
| Staff AI assistant | `/ai-chatbot-assistant` | | Authenticated; specs, parts lookup, repair procedures, report generation |
| AI Service Advisor | `/ai-service-advisor` | | Priority-ranked recommendations (P1 safety to P4 cosmetic) with cost, time, and a customer script |
| Voice commands | `/voice-commands`, `/voice-command-interface` | | Hands-free shop floor: new job card, find customer, check stock, clock in, bay status, log consumables |
| Smart damage assessment | `/smart-damage-assessment` | | Multi-angle photos → panel, damage type, severity, area → cost estimate → PDF |
| ML fraud detection | `/ml-fraud-detection` | 96% | Five patterns (labour, parts theft, discount leakage, insurance, after-hours); three alert levels |
| Neural network prediction | `/neural-network-prediction` | | 30 and 90-day revenue, parts demand, churn, staffing capacity, component failure |
| Smart job assignment | `/smart-assignment` | 94% | Skills × workload × performance, under 1 s |
| Predictive maintenance | `/predictive-maintenance` | 89% | Mileage, OBD, and history for connected vehicles |
| Smart parts recommendations | `/smart-parts-recommender` | 96% | Over 10M parts, under 500 ms |
| Smart inventory forecasting | `/smart-inventory-forecasting` | | Seasonality-aware demand (winter tyres, summer air-conditioning) |
| Sentiment analysis | `/customer-feedback` | 92% | Topic extraction and star prediction on feedback |
| Computer-vision QC | `/computer-vision-qc` | 91% | Tyre tread, brake pads, fluids, corrosion in under 3 s |
| Quantum-inspired optimisation | `/quantum-computing-optimization` | | 35% route efficiency, 42% technician utilisation gain |

Underlying models: GPT-4o, GPT-4o-mini (sentiment), Whisper (voice), and custom predictive-maintenance, fraud-ensemble, demand-forecasting, job-assignment, and vision-QC models. The customer chatbot's system prompt carries garage name, pricing, available slots, and the customer's vehicle history; conversations persist for follow-up. A RAG-based staff assistant grounds answers in garage data.

## Where AI lands (value and risk)

| Use case | Value | Primary risk | Control |
|---|---|---|---|
| Estimate suggestion from VIN and symptoms | Faster quoting | Hallucinated quote | Advisor approval; bounded by price policy |
| Churn and customer-health prediction | CSM prioritisation | Bias against legitimate users | Fairness review |
| Usage anomaly detection | Fraud and abuse signal | False positives | Three alert levels; human review at high |
| Parts demand forecasting | Inventory savings | Sparse data early | Seasonality models; manual override |
| Arabic voice notes to text | Field productivity | Voice privacy | Vendor with residency terms |
| Photo classification | Faster documentation | Accuracy variance | Confidence thresholds |
| Reply suggestions and support copilots | Productivity | Tone and hallucination | Human review before send |
| Predictive maintenance | Customer value | Liability without OEM data | Advisory only; disclosure |

## Build versus buy

| Capability | Decision |
|---|---|
| Speech to text (Arabic) | Buy from a vendor with Arabic support |
| LLM reply suggestions and chat | Vendor models with strict prompts |
| Domain ML (estimation, churn, demand) | Build for privacy and competitive advantage |
| Vision classification | Vendor first; build only if differentiation demands it |

## Data pipeline and evaluation

- Source data from the warehouse mart layer; a simple feature store in PostgreSQL to start.
- Reproducible training with tracked experiments; versioned model registry with lineage and evaluation.
- Deployment through shadow, canary, then full rollout; drift, performance, and business-impact monitoring; token budgets per feature.
- Evaluation on hold-out sets never leaked into training; Arabic-specific benchmarks; fairness across regions and tenant types; A/B against control before rollout; continuous post-launch evaluation.
- Ongoing human sampling: senior technicians review a 5% weekly sample of recommendations.

## Roadmap (planning baseline)

| Quarter | Initiative | Phase |
|---|---|---|
| Q1 Year 2 | Internal support copilot | Beta |
| Q2 Year 2 | Customer churn signal | Beta |
| Q3 Year 2 | Estimate suggestion | Beta |
| Q4 Year 2 | Usage anomaly detection | GA |
| Q1 Year 3 | Parts demand forecasting | Beta |
| Q2 Year 3 | Vision classification | Beta |
| Q3 Year 3 | Automated reply suggestions | Beta |
| Q4 Year 3 | Predictive maintenance recommendations | Beta |

The shipped product already exposes several of these as production features; the roadmap therefore governs hardening, evaluation, and governance milestones rather than first release. The 12-month AI operations roadmap targets MLOps maturity level 3: automated retraining cadences, prompt version control, per-feature cost controls, bias dashboards, and a chartered ethics committee.

## Economics

AI cost is managed with token budgets per feature, caching, GPT-4o-mini for high-volume low-risk tasks, and edge inference for latency-critical QC and plate recognition. Features that do not show measurable lift are retired rather than left running.

## KPIs

| KPI | Target |
|---|---|
| AI features with measurable lift | 100% |
| Customer-reported AI errors per quarter | Under 5 |
| Bias incidents | 0 |
| AI-related support tickets | Under 2% of all tickets |
| Drift-triggered retrains | Only when warranted, always documented |
| Chatbot response time | Under 2 s |

## Open items

- Confirm whether GPT-5 is in production or planned `[to confirm]`.
- Publish the kill criterion and current lift figure for each of the 13 features `[to confirm]`.
