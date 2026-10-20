# Ai Automation 13 Production Features

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_04_aiml_ops_governance`. Source: `_ORGANIZED/overview/ai_automation_13_production_features.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto's AI surface combines OpenAI GPT-4o (chat, vision, embeddings, voice) with custom ML models (predictive maintenance, fraud, demand forecasting) across 13 production features. Headline accuracy numbers include 96% parts recommendation, 96% fraud detection, 94% smart job assignment, 92% sentiment, 91% computer-vision QC, 89% predictive maintenance, and 87% customer chatbot. The AI & Automation Hub at `/ai-automation` surfaces toggles, accuracy metrics, and training-data quality indicators. - **AI Hub:** `/ai-automation` — entry point, per-module toggles, accuracy + usage metrics, training-data quality. - **Primary model:** OpenAI GPT-4o (also referenced as GPT-5 in some docs) via Replit AI Integrations; sentiment uses GPT-4o-mini; voice transcription uses Whisper. - **Custom ML models:** Predictive Maintenance, Fraud Detection, Demand Forecasting.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/ai_automation_13_production_features.md` as material that belongs in theme `theme_04_aiml_ops_governance` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- **Customer AI Chatbot** (`/ai-chatbot`) — **87% accuracy**, Arabic + English, <2 s response; pipeline `User msg → POST /api/ai/chat → GPT-4o → ai_chat_conversations`. - **Staff AI Chatbot Assistant** (`/ai-chatbot-assistant`) — technical specs ("BMW 3-Series timing belt time", "Toyota Camry head-bolt torque"), parts lookup, repair procedures, report generation. - **AI Service Advisor** (`/ai-service-advisor`) — priority-ranked recommendations (P1 safety-critical → P4 cosmetic) with rationale, cost estimate, time estimate, and customer-communication script. - **Voice Commands** (`/voice-commands`, `/voice-command-interface`) — hands-free shop floor: "New job card", "Find customer [name]", "Check stock [part]", "Clock in", "Next appointment", "Bay [n] status", "Log 5 liters of Castrol 5W-30 to job 347".

## Connection to the parent theme

- **Smart Damage Assessment** (`/smart-damage-assessment`) — multi-angle photo → panel ID + damage type (scratch/dent/crack/corrosion) + severity + area → cost estimate (labor hrs, parts, range) → PDF report. - **ML Fraud Detection** (`/ml-fraud-detection`) — **96% accuracy**, 5 pattern categories, 3 alert levels (Low logged · Medium manager notified · High flagged + approval required). - **Neural Network Prediction** (`/neural-network-prediction`) — 30/90-day revenue, parts demand by category, customer churn, capacity-planning staffing, component-failure probability. - **Smart Job Assignment** — **94% accuracy** (skills × workload × performance), <1 s, all jobs.

## Differences from existing wave-1 expansions

- **Predictive Maintenance** — **89% accuracy** (mileage, OBD, history), real-time, connected vehicles. - **Smart Parts Recommendations** — **96% accuracy** over **10M+ parts**, <500 ms. - **Smart Inventory Forecasting** — demand prediction with seasonality (winter tires, summer AC). - **Sentiment Analysis** — **92–93% accuracy** on customer feedback, <1 s, all feedback.

## Open questions raised

- **Computer Vision QC** (`/computer-vision-qc`) — **91% accuracy** on inspection photos, <3 s. - **Quantum Computing Optimization** (`/quantum-computing-optimization`) — 35% route-efficiency gain, sub-ms compute, 42% better technician utilization. - **AI Data Privacy & Governance** — customer data anonymized for training, no PII in models, GDPR + Saudi data-law compliant, opt-out available, human oversight maintained. | Feature | Path | Accuracy | Notes | |---|---|---|---| | AI Automation Hub | `/ai-automation` | — | Central toggle + metrics surface | | Customer AI Chatbot | `/ai-chatbot` | 87% | GPT-4o, Arabic + English | | Staff AI Chatbot Assistant | `/ai-chatbot-assistant` | — | Authenticated, full garage data | | AI Service Advisor | `/ai-service-advisor` | — | Priority-ranked w/ comm script | | Voice Commands & Interface | `/voice-commands`, `/voice-command-interface` | — | Hands-free shop floor | | Smart Damage Assessment | `/smart-damage-assessment` | — | Multi-angle CV pipeline | | ML Fraud Detection | `/ml-fraud-detection` | 96% | 5 patterns, 3 alert levels | | Neural Network Prediction | `/neural-network-prediction` | — | Revenue, churn, demand, capacity, failure | | Smart Job Assignment | `/smart-assignment` | 94% | Skills × workload × performance | | Predictive Maintenance | `/predictive-maintenance` | 89% | Mileage, OBD, history | | Smart Parts Recommendations | `/smart-parts-recommender` | 96% | 10M+ parts | | Smart Inventory Forecasting | `/smart-inventory-forecasting` | — | Seasonality-aware | | Sentiment Analysis | `/customer-feedback` | 92% | Topic + 1–5 star prediction | | Computer Vision QC | `/computer-vision-qc` | 91% | Tire tread, brake pad, fluid, corrosion | | Quantum Computing Optimization | `/quantum-computing-optimization` | — | 35% route, 42% utilization | The customer chatbot (`/ai-chatbot`) is open to anyone, focuses on service-and-booking knowledge, exposes only public data, and uses a customer-friendly tone.

## Recommended next steps

System prompt is loaded with garage name, current pricing, available slots, and the logged-in customer's vehicle history. The staff version (`/ai-chatbot-assistant`) requires authentication, accesses full garage data, uses a technical tone, and handles job time estimation, technical specs, parts lookup, repair procedures, and report generation. Takes vehicle details, customer complaint, last service, and OBD fault codes; emits a priority-ranked list with rationale, cost estimate, time estimate, and a customer-communication script. Worked example: a 2018 BMW 5-Series at 70K km with 18 months since last service yields P1 brake fluid (moisture absorption), P2 cabin/engine air filters, P3 N20 spark plugs, P4 transmission service.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_04_aiml_ops_governance` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/ai_automation_13_production_features.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_04_aiml_ops_governance/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_04_aiml_ops_governance/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
