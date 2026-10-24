# AI & Automation — 13 Production Features

SalisAuto's AI surface combines OpenAI GPT-4o (chat, vision, embeddings, voice) with custom ML models (predictive maintenance, fraud, demand forecasting) across 13 production features. Headline accuracy numbers include 96% parts recommendation, 96% fraud detection, 94% smart job assignment, 92% sentiment, 91% computer-vision QC, 89% predictive maintenance, and 87% customer chatbot. The AI & Automation Hub at `/ai-automation` surfaces toggles, accuracy metrics, and training-data quality indicators.

## Key facts

- **AI Hub:** `/ai-automation` — entry point, per-module toggles, accuracy + usage metrics, training-data quality.
- **Primary model:** OpenAI GPT-4o (also referenced as GPT-5 in some docs) via Replit AI Integrations; sentiment uses GPT-4o-mini; voice transcription uses Whisper.
- **Custom ML models:** Predictive Maintenance, Fraud Detection, Demand Forecasting.
- **Customer AI Chatbot** (`/ai-chatbot`) — **87% accuracy**, Arabic + English, <2 s response; pipeline `User msg → POST /api/ai/chat → GPT-4o → ai_chat_conversations`.
- **Staff AI Chatbot Assistant** (`/ai-chatbot-assistant`) — technical specs ("BMW 3-Series timing belt time", "Toyota Camry head-bolt torque"), parts lookup, repair procedures, report generation.
- **AI Service Advisor** (`/ai-service-advisor`) — priority-ranked recommendations (P1 safety-critical → P4 cosmetic) with rationale, cost estimate, time estimate, and customer-communication script.
- **Voice Commands** (`/voice-commands`, `/voice-command-interface`) — hands-free shop floor: "New job card", "Find customer [name]", "Check stock [part]", "Clock in", "Next appointment", "Bay [n] status", "Log 5 liters of Castrol 5W-30 to job 347".
- **Smart Damage Assessment** (`/smart-damage-assessment`) — multi-angle photo → panel ID + damage type (scratch/dent/crack/corrosion) + severity + area → cost estimate (labor hrs, parts, range) → PDF report.
- **ML Fraud Detection** (`/ml-fraud-detection`) — **96% accuracy**, 5 pattern categories, 3 alert levels (Low logged · Medium manager notified · High flagged + approval required).
- **Neural Network Prediction** (`/neural-network-prediction`) — 30/90-day revenue, parts demand by category, customer churn, capacity-planning staffing, component-failure probability.
- **Smart Job Assignment** — **94% accuracy** (skills × workload × performance), <1 s, all jobs.
- **Predictive Maintenance** — **89% accuracy** (mileage, OBD, history), real-time, connected vehicles.
- **Smart Parts Recommendations** — **96% accuracy** over **10M+ parts**, <500 ms.
- **Smart Inventory Forecasting** — demand prediction with seasonality (winter tires, summer AC).
- **Sentiment Analysis** — **92–93% accuracy** on customer feedback, <1 s, all feedback.
- **Computer Vision QC** (`/computer-vision-qc`) — **91% accuracy** on inspection photos, <3 s.
- **Quantum Computing Optimization** (`/quantum-computing-optimization`) — 35% route-efficiency gain, sub-ms compute, 42% better technician utilization.
- **AI Data Privacy & Governance** — customer data anonymized for training, no PII in models, GDPR + Saudi data-law compliant, opt-out available, human oversight maintained.

## The 13 production AI features

| Feature | Path | Accuracy | Notes |
|---|---|---|---|
| AI Automation Hub | `/ai-automation` | — | Central toggle + metrics surface |
| Customer AI Chatbot | `/ai-chatbot` | 87% | GPT-4o, Arabic + English |
| Staff AI Chatbot Assistant | `/ai-chatbot-assistant` | — | Authenticated, full garage data |
| AI Service Advisor | `/ai-service-advisor` | — | Priority-ranked w/ comm script |
| Voice Commands & Interface | `/voice-commands`, `/voice-command-interface` | — | Hands-free shop floor |
| Smart Damage Assessment | `/smart-damage-assessment` | — | Multi-angle CV pipeline |
| ML Fraud Detection | `/ml-fraud-detection` | 96% | 5 patterns, 3 alert levels |
| Neural Network Prediction | `/neural-network-prediction` | — | Revenue, churn, demand, capacity, failure |
| Smart Job Assignment | `/smart-assignment` | 94% | Skills × workload × performance |
| Predictive Maintenance | `/predictive-maintenance` | 89% | Mileage, OBD, history |
| Smart Parts Recommendations | `/smart-parts-recommender` | 96% | 10M+ parts |
| Smart Inventory Forecasting | `/smart-inventory-forecasting` | — | Seasonality-aware |
| Sentiment Analysis | `/customer-feedback` | 92% | Topic + 1–5 star prediction |
| Computer Vision QC | `/computer-vision-qc` | 91% | Tire tread, brake pad, fluid, corrosion |
| Quantum Computing Optimization | `/quantum-computing-optimization` | — | 35% route, 42% utilization |

## Customer vs staff chatbot

The customer chatbot (`/ai-chatbot`) is open to anyone, focuses on service-and-booking knowledge, exposes only public data, and uses a customer-friendly tone. System prompt is loaded with garage name, current pricing, available slots, and the logged-in customer's vehicle history. The staff version (`/ai-chatbot-assistant`) requires authentication, accesses full garage data, uses a technical tone, and handles job time estimation, technical specs, parts lookup, repair procedures, and report generation.

## AI Service Advisor

Takes vehicle details, customer complaint, last service, and OBD fault codes; emits a priority-ranked list with rationale, cost estimate, time estimate, and a customer-communication script. Worked example: a 2018 BMW 5-Series at 70K km with 18 months since last service yields P1 brake fluid (moisture absorption), P2 cabin/engine air filters, P3 N20 spark plugs, P4 transmission service.

## Smart Damage Assessment

Computer-vision pipeline for vehicle damage detection. Multi-angle photo upload → damage detection (panel ID, type — scratch/dent/crack/corrosion, severity, area) → cost estimate (labor hours, parts, range) → PDF report linked to the customer record. Use cases include insurance claims, pre-purchase inspection, fleet damage tracking, and post-service QC verification.

## ML Fraud Detection

Analyses transactions for five pattern categories — excessive labor hours vs job complexity (labor fraud), parts charged but not logged to inventory (parts theft), excessive discount patterns (revenue leakage), repeat customers with unusual claims (insurance fraud), and after-hours transactions (unauthorized activity). Three alert levels gate response: Low (logged), Medium (manager notified), High (transaction flagged, manager approval required). Documented accuracy: 96%.

## Smart Job Assignment

Trigger: new job card or technician becomes available. Pipeline: Analyze Job → Match Technician → Assign Optimal → Notify. Job inputs: service type, complexity, required skills, estimated duration, parts availability. Technician inputs: skills/certifications, current workload, historical performance on similar jobs, availability, location (multi-bay). Optimization goals: minimize wait, balance workload, match skill to complexity, maximize throughput. Routing examples: routine → junior; complex engine → senior specialist; electrical → certified electrician; rush → most-available qualified tech.

## Predictive Maintenance and Diagnostics

Service Prediction draws from current mileage, last service dates, OBD telemetry (when connected), manufacturer schedules, and historical failure patterns. Outputs include routine maintenance alerts (oil change in X km, brake inspection at Y date), component-failure predictions (battery within 3 months, brake pads at 20%, timing belt approaching), and customer/service notifications. Diagnostic Prediction (triggered by OBD scan or symptom entry) cross-references current DTCs with vehicle history, common failure patterns, and similar-vehicle data to surface likely root cause + diagnostic path + recommended repairs.

## Smart Parts Recommendations and Inventory Forecasting

Parts Suggestion combines vehicle analysis (year/make/model, engine, trim, VIN decode), service analysis (required parts, frequently-co-replaced parts, upgrade options), and inventory check (in-stock, compatible alternatives, OEM vs aftermarket) to produce ranked recommendations with one-click add-to-job. Inventory Demand Forecasting runs daily/weekly over historical demand + seasonality + appointment pipeline to surface reorder suggestions and optimal stock levels. Examples: predict winter tire demand, stock for summer AC repairs, anticipate fleet service needs.

## Sentiment Analysis

Pipeline: receive text → preprocess → sentiment scoring (positive/negative/neutral) → topic extraction (service quality, wait time, staff behavior, pricing) → categorization → satisfaction score → flag for follow-up if negative → update customer profile. Predicts a 1–5 star rating. Negative feedback auto-alerts the manager; positive triggers a thank-you email. Periodic trend analysis aggregates recurring themes, emerging issues, and cross-location comparisons into an insights report driving training-need identification.

## Computer Vision QC

Photo received → object detection (component ID, damage, wear) → baseline compare → findings + annotated image → report. Capabilities include tire-tread depth estimation, brake-pad wear detection, fluid-level check, damage assessment, and corrosion detection.

## Quantum Computing Optimization

Two flows: route optimization (fleet service routing) uses QUBO encoding → quantum processor → decode → apply, with reported 35% route-efficiency improvement at sub-millisecond compute; schedule optimization (workshop scheduling) uses quantum annealing with reported 42% better technician utilization.

## AI privacy & governance

Customer data is anonymized for training; no PII enters the models; GDPR + Saudi data law compliance is enforced; opt-out is available; human oversight is maintained across all flows. Risks surfaced via stakeholder feedback (and addressed): technicians accepting AI recommendations without review (training + UI labels), users attempting non-automotive queries (scope filtering), and peak-hour AI response latency (model optimization and caching).

## Additional content - 2026-06-15

The watcher routed 213 source file(s) into this topic on 2026-06-15 - composition: 192 .md, 12 .html, 8 .txt, 1 .csv. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/screen_documentation_section_16_ai_automation.md` - **Screen Documentation — Section 16: AI & Automation**. **Screens:** 193–201   **Section:** AI & Automation Hub   **Navigation Group:** AI & Automation Hub
- `_ORGANIZED/html_reports/salisauto_api_endpoints.html` - **salisauto api endpoints**. SalisAuto API Endpoints SalisAuto Documentation Hub HTML Build • 2025-10-17 SalisAuto API Endpoints Endpoint Method Function Auth Required /auth/login POST User authentication; issue JWT Yes /user/{userID} GET/POST/PUT/DELETE User profiles & roles Yes /jobs/create POST Create job
- `_ORGANIZED/html_reports/salisauto_implementation_plan.html` - **salisauto implementation plan**. SalisAuto Implementation Plan SalisAuto Documentation Hub HTML Build • 2025-10-17 SalisAuto Implementation Plan Phase Description Duration_weeks Start_date End_date Project Planning Define requirements and allocate resources 2 2025-10-17 2025-10-31 Data Migration Securely transfe
- `_ORGANIZED/overview/screen_documentation_section_16_ai_automation_v2.md` - **Screen Documentation — Section 16: AI & Automation**. **Screens:** 193–201   **Section:** AI & Automation Hub   **Navigation Group:** AI & Automation Hub
- `_ORGANIZED/overview/client_feedback_form_template.md` - **Client Feedback Form Template**. **Version:** 14.0.0 | **Last Updated:** April 2026

Additional 208 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 1 source file(s) into this topic on 2026-06-15 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/ai_automation_13_production_features.md` - **AI & Automation — 13 Production Features**. SalisAuto's AI surface combines OpenAI GPT-4o (chat, vision, embeddings, voice) with custom ML models (predictive maintenance, fraud, demand forecasting) across 13 production features. Headline accuracy numbers include 96% parts recommendation, 96% fraud detection, 94% smart job assignment, 92% sent...

## Additional content - 2026-06-18

The watcher routed 5 source file(s) into this topic on 2026-06-18 - composition: 3 .md, 2 .html. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/html_reports/salisauto_strategic_review_new_directions.html` - **Salisauto Strategic Review New Directions**. SalisAuto — Strategic Review & New Directions Strategic Review · Evaluate · New Directions SalisAuto / SLIS-GMS A deep review of the 100+ document master plan suite for the Arabic-first, ZATCA-native garage operating system for Saudi Arabia — what's strong, what's unseen, and the new roads worth tak...
- `_ORGANIZED/overview/ai_automation_13_production_features_v2.md` - **AI & Automation — 13 Production Features**. SalisAuto's AI surface combines OpenAI GPT-4o (chat, vision, embeddings, voice) with custom ML models (predictive maintenance, fraud, demand forecasting) across 13 production features. Headline accuracy numbers include 96% parts recommendation, 96% fraud detection, 94% smart job assignment, 92% sent...
- `_ORGANIZED/overview/integrations_v4.md` - **Integrations**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/integrations_v2.md`.
- `_ORGANIZED/overview/ai_automation_13_production_features_v3.md` - **Ai Automation 13 Production Features**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_04_aiml_ops_governance`. Source: `_ORGANIZED/overview/ai_automation_13_production_features.md`.
- `_ORGANIZED/html_reports/salisauto_full_plan_suite_review.html` - **Salisauto Full Plan Suite Review**. SalisAuto — Full Plan-Suite Review Deep Review · Evaluate · New Directions SalisAuto / SLIS-GMS Full review of all 100 numbered plans + competitor intelligence, risk register and backlog — the Arabic-first, ZATCA-native operating system for Saudi Arabia's ~25,000 independent garages. What's strong, ...

## Additional content - 2026-06-18

The watcher routed 1 source file(s) into this topic on 2026-06-18 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/ai_automation_13_production_features_v4.md` - **AI & Automation — 13 Production Features**. SalisAuto's AI surface combines OpenAI GPT-4o (chat, vision, embeddings, voice) with custom ML models (predictive maintenance, fraud, demand forecasting) across 13 production features. Headline accuracy numbers include 96% parts recommendation, 96% fraud detection, 94% smart job assignment, 92% sent...

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/salisauto_unified_project_directory.md` - **SalisAuto - Unified Project Directory**. **SLIS-GMS (Salis Garage Management System)** Merged: April 3, 2026 --- The complete SLIS-GMS application source code. Full-stack TypeScript project with: - **client/** — React frontend (Vite + Tailwind + shadcn/ui) - **server/** — Node.js/Express backend with PostgreSQL (Drizzle ORM) - **shared/** ...

## Additional content - 2026-06-23

The watcher routed 5 source file(s) into this topic on 2026-06-23 - composition: 3 .md, 1 .json, 1 .html. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/running_hyper_extract_with_no_api_key_fully_local.md` - **Running Hyper-Extract with no API key (fully local)**. Hyper-Extract always calls an OpenAI-compatible endpoint, so any local model server works with a throwaway key. You already have **Ollama** and **LM Studio** installed - either one removes the need for a paid OpenAI/Anthropic key.
- `_ORGANIZED/overview/salisauto_automotive_solution_overview.md` - **SalisAuto Automotive Solution Overview**. [Title Slide] Transforming Automotive Service Operations: Addressing Pain Points with SalisAuto 1. Introduction Voiceover: Every automotive service provider, whether it’s a bustling maintenance center or a specialized parts store, faces operational challenges that can slow down business and frustrat...
- `_ORGANIZED/overview/phase_3_step_4_ai_layer_integration_predictions_feedback_loops.md` - **## 🤖 Model Use Cases**. **Phase 3 – Step 4: AI Layer Integration (Predictions + Feedback Loops)** - **Service Time ETA**: predict end-time from job type, tech, parts ETA - **Parts Demand Forecast**: SKU-level 30/60/90-day forecasts - **Anomaly Detection**: spot abnormal job durations/returns - **Churn & LTV Scores**: targe...
- `_ORGANIZED/technical/salisauto_general_document_ar_947c76bb5095da30e16668eec15406b2_v001_20251012.json` - **salisauto_general_document_ar_947c76bb5095da30e16668eec15406b2_v001_20251012**. {"translation-revision-date":"2024-02-13 12:47:46+0000","generator":"GlotPress\/4.0.0-beta.2","domain":"messages","locale_data":{"messages":{"":{"domain":"messages","plural-forms":"nplurals=6; plural=(n == 0) ? 2 : ((n % 100 >= 3 && n % 100 <= 10) ?
- `_ORGANIZED/html_reports/salis_auto_login.html` - **Salis Auto Login**. Salis Auto Login Salis Auto Email Password Show Password Login Forgot password?

## Sources

- `_ORGANIZED/product_features/ai_automation_and_workflows.md`

## Audiences

- Product/AI engineering
- Investor pitch
- Customer success and demo team
- Compliance and risk reviewers
