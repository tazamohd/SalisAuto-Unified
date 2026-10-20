# Ai Automation The 13 Production Features

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_06_brand_marketing_assets`. Source: `_ORGANIZED/overview/ai_automation_the_13_production_features_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto's artificial intelligence surface is one of the most differentiated capabilities in the automotive ERP category. It combines a layer of OpenAI GPT-4o models (chat, vision, embeddings, audio transcription via Whisper, plus GPT-4o-mini for low-latency sentiment classification) with a portfolio of custom machine-learning models for predictive maintenance, fraud detection, and inventory demand forecasting. Together these power 13 distinct production features that span the customer-facing journey (chatbot, service advisor, damage assessment) and the operational backbone of the garage (smart job assignment, parts recommendations, computer-vision QC, neural network forecasting, quantum-inspired optimisation, and voice control). Documented accuracy numbers are striking and consistent: 96% on smart parts recommendations across a 10M+ part catalogue, 96% on fraud detection, 94% on smart job assignment, 92% on customer-sentiment scoring, 91% on computer-vision quality control, 89% on pr

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/ai_automation_the_13_production_features_v2.md` as material that belongs in theme `theme_06_brand_marketing_assets` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

AI Architecture & The Hub 2. Customer-Facing AI (Chatbot & Service Advisor) 3. Staff-Facing AI (Assistant & Voice Commands) 4. Computer Vision Features (Damage Assessment & QC) 5.

## Connection to the parent theme

Operational ML Models (Job Assignment, Predictive Maintenance, Parts) 6. Fraud Detection & Sentiment Analysis 7. Neural Network Forecasting & Quantum Optimisation 8. AI Integration Architecture 9.

## Differences from existing wave-1 expansions

Data Privacy, Governance & Compliance 10. Operational Risks & Mitigations 11. Sources --- The central entry point for every AI capability in the SalisAuto platform is the AI Automation Hub at `/ai-automation`. The hub is intentionally minimalist in its information architecture — it exists to surface state, not to bury features behind menus.

## Open questions raised

Each of the 13 production features is exposed as a card that displays four pieces of metadata: the current operational status (Active / Inactive / Degraded), a rolling accuracy metric drawn from the past 30 days of inference samples, a usage counter (calls in the last 24 hours), and a training-data-quality indicator. The training-data-quality indicator is itself an inferred signal from the freshness of the underlying corpus, the proportion of labelled-vs-unlabelled samples for the relevant ML model, and the size of the active validation set. Per-feature toggles allow garage administrators (System Administrator, Business Owner, Garage Manager, AI Automation Specialist roles) to disable any single AI module without bringing down the rest. This is deliberate: an outage in one external dependency — for example, an OpenAI regional incident — should never cascade into a fraud-detection blackout, because the fraud-detection model is a self-hosted custom classifier and does not require OpenAI to be available.

## Recommended next steps

The AI surface is powered by two model families running side-by-side: | Family | Models | Purpose | Hosting | |---|---|---|---| | OpenAI | GPT-4o (chat, vision, reasoning), GPT-4o-mini (sentiment, classification), Whisper (audio→text) | Customer chat, staff assistant, service advisor, damage assessment narration, voice commands, sentiment | OpenAI API via Replit AI Integrations | | Custom ML | Predictive Maintenance Classifier, Fraud Detection Ensemble, Demand Forecasting (time-series), Smart Job Assignment Scorer, Computer Vision QC | Predictive maintenance, fraud, demand, scheduling, inspection | Hosted alongside backend; quantum-inspired optimisation uses QUBO encoding | Some early reference material in the repository refers to "GPT-5" rather than GPT-4o. The shipped production target is GPT-4o; the GPT-5 references are forward-compatibility placeholders for the model upgrade path and do not change any current behaviour. The accuracy figures published on the AI Hub are not marketing — they are pulled directly from the same observability pipeline used in QA. The headline figures across the production features: | Feature | Route | Accuracy | Speed | Coverage | |---|---|---|---|---| | Smart Job Assignment | `/smart-assignment` | 94% | < 1 s | All jobs | | Predictive Maintenance | `/predictive-maintenance` | 89% | Real-time | Connected vehicles | | Smart Parts Recommendation | `/smart-parts-recommender` | 96% | < 500 ms | 10M+ parts | | Customer Chatbot | `/ai-chatbot` | 87% | < 2 s | Common queries | | Sentiment Analysis | `/customer-feedback` | 92% | < 1 s | All feedback | | Computer Vision QC | `/computer-vision-qc` | 91% | < 3 s | Supported inspections | | ML Fraud Detection | `/ml-fraud-detection` | 96% | < 1 s | All transactions | | Quantum Route Optimisation | `/quantum-computing-optimization` | 35% efficiency gain | Sub-ms | Fleet routing | | Quantum Schedule Optimisation | `/quantum-computing-optimization` | 42% utilisation gain | Sub-ms | Workshop scheduling | --- The Customer AI Chatbot is the most-touched AI surface on the platform.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_06_brand_marketing_assets` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/ai_automation_the_13_production_features_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
