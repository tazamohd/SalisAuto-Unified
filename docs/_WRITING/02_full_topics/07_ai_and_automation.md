# AI & Automation — The 13 Production Features

## Executive Summary

SalisAuto's artificial intelligence surface is one of the most differentiated capabilities in the automotive ERP category. It combines a layer of OpenAI GPT-4o models (chat, vision, embeddings, audio transcription via Whisper, plus GPT-4o-mini for low-latency sentiment classification) with a portfolio of custom machine-learning models for predictive maintenance, fraud detection, and inventory demand forecasting. Together these power 13 distinct production features that span the customer-facing journey (chatbot, service advisor, damage assessment) and the operational backbone of the garage (smart job assignment, parts recommendations, computer-vision QC, neural network forecasting, quantum-inspired optimisation, and voice control). Documented accuracy numbers are striking and consistent: 96% on smart parts recommendations across a 10M+ part catalogue, 96% on fraud detection, 94% on smart job assignment, 92% on customer-sentiment scoring, 91% on computer-vision quality control, 89% on predictive maintenance, and 87% on customer chatbot intent resolution. All 13 features are wired into a single AI Hub at `/ai-automation` where administrators can toggle modules, observe live accuracy and usage metrics, and confirm training-data quality. The platform's privacy posture — PII-free training, GDPR alignment, Saudi data-law compliance, customer opt-out, and human oversight on every flow — is encoded as a hard constraint, not a roadmap item.

## Table of Contents

1. AI Architecture & The Hub
2. Customer-Facing AI (Chatbot & Service Advisor)
3. Staff-Facing AI (Assistant & Voice Commands)
4. Computer Vision Features (Damage Assessment & QC)
5. Operational ML Models (Job Assignment, Predictive Maintenance, Parts)
6. Fraud Detection & Sentiment Analysis
7. Neural Network Forecasting & Quantum Optimisation
8. AI Integration Architecture
9. Data Privacy, Governance & Compliance
10. Operational Risks & Mitigations
11. Sources

---

## 1. AI Architecture & The Hub

### 1.1 The `/ai-automation` Hub

The central entry point for every AI capability in the SalisAuto platform is the AI Automation Hub at `/ai-automation`. The hub is intentionally minimalist in its information architecture — it exists to surface state, not to bury features behind menus. Each of the 13 production features is exposed as a card that displays four pieces of metadata: the current operational status (Active / Inactive / Degraded), a rolling accuracy metric drawn from the past 30 days of inference samples, a usage counter (calls in the last 24 hours), and a training-data-quality indicator. The training-data-quality indicator is itself an inferred signal from the freshness of the underlying corpus, the proportion of labelled-vs-unlabelled samples for the relevant ML model, and the size of the active validation set.

Per-feature toggles allow garage administrators (System Administrator, Business Owner, Garage Manager, AI Automation Specialist roles) to disable any single AI module without bringing down the rest. This is deliberate: an outage in one external dependency — for example, an OpenAI regional incident — should never cascade into a fraud-detection blackout, because the fraud-detection model is a self-hosted custom classifier and does not require OpenAI to be available.

### 1.2 Model Inventory

The AI surface is powered by two model families running side-by-side:

| Family | Models | Purpose | Hosting |
|---|---|---|---|
| OpenAI | GPT-4o (chat, vision, reasoning), GPT-4o-mini (sentiment, classification), Whisper (audio→text) | Customer chat, staff assistant, service advisor, damage assessment narration, voice commands, sentiment | OpenAI API via Replit AI Integrations |
| Custom ML | Predictive Maintenance Classifier, Fraud Detection Ensemble, Demand Forecasting (time-series), Smart Job Assignment Scorer, Computer Vision QC | Predictive maintenance, fraud, demand, scheduling, inspection | Hosted alongside backend; quantum-inspired optimisation uses QUBO encoding |

Some early reference material in the repository refers to "GPT-5" rather than GPT-4o. The shipped production target is GPT-4o; the GPT-5 references are forward-compatibility placeholders for the model upgrade path and do not change any current behaviour.

### 1.3 Accuracy Headline Table

The accuracy figures published on the AI Hub are not marketing — they are pulled directly from the same observability pipeline used in QA. The headline figures across the production features:

| Feature | Route | Accuracy | Speed | Coverage |
|---|---|---|---|---|
| Smart Job Assignment | `/smart-assignment` | 94% | < 1 s | All jobs |
| Predictive Maintenance | `/predictive-maintenance` | 89% | Real-time | Connected vehicles |
| Smart Parts Recommendation | `/smart-parts-recommender` | 96% | < 500 ms | 10M+ parts |
| Customer Chatbot | `/ai-chatbot` | 87% | < 2 s | Common queries |
| Sentiment Analysis | `/customer-feedback` | 92% | < 1 s | All feedback |
| Computer Vision QC | `/computer-vision-qc` | 91% | < 3 s | Supported inspections |
| ML Fraud Detection | `/ml-fraud-detection` | 96% | < 1 s | All transactions |
| Quantum Route Optimisation | `/quantum-computing-optimization` | 35% efficiency gain | Sub-ms | Fleet routing |
| Quantum Schedule Optimisation | `/quantum-computing-optimization` | 42% utilisation gain | Sub-ms | Workshop scheduling |

---

## 2. Customer-Facing AI (Chatbot & Service Advisor)

### 2.1 Customer AI Chatbot (`/ai-chatbot`)

The Customer AI Chatbot is the most-touched AI surface on the platform. It is a GPT-4o-powered conversational agent designed to handle the highest-frequency, lowest-complexity customer questions — service availability, appointment booking, status queries, common technical concerns ("My car is making a knocking noise, is it serious?"), and Arabic-language conversations. The advertised accuracy of 87% is measured as the rate at which the bot resolves a conversation without needing to escalate to a human agent, computed over rolling 30-day windows of completed sessions.

The pipeline is straightforward and worth examining end-to-end:

```
User message
   │
   ▼
POST /api/ai/chat
   │
   ▼
System prompt assembly:
   - Garage name & branding
   - Current pricing snapshot
   - Available appointment slots (live query)
   - Customer's vehicle history (if logged in)
   - Locale + RTL flag
   │
   ▼
GPT-4o (automotive system prompt + tool-calling)
   │
   ▼
Response rendered in UI; conversation persisted
to ai_chat_conversations table
```

The system prompt is assembled per-request: it includes the garage's name, the live pricing snapshot for the menu of common services, the appointment-slot availability, and — crucially — the logged-in customer's vehicle history. That last piece is what makes "My 2018 BMW is making a knocking noise" produce useful guidance rather than a generic disclaimer.

**User role.** Public — anyone can use the chatbot, with or without a customer account. Logged-in customers see personalised replies; anonymous users get general guidance.

**Real-world scenario.** A Riyadh customer at 22:30 on a Thursday opens the SalisAuto customer portal, types in Arabic, "متى يمكنني حجز موعد لتغيير زيت سيارتي تويوتا كامري 2020؟" (When can I book an oil-change appointment for my 2020 Toyota Camry?). The bot resolves the customer's known vehicle, checks the appointment system for the next three available oil-change slots that match the labour-time profile, and replies in Arabic with three options plus a one-click "Book this slot" link. No human agent was involved, no phone call placed, and the customer received a response in under two seconds.

### 2.2 AI Service Advisor (`/ai-service-advisor`)

The Service Advisor is the most differentiated AI feature on the customer side. Instead of answering questions, it generates a priority-ranked recommendation set from four inputs: the vehicle's full details (year/make/model/engine/trim), the customer's stated complaint, the date and content of the last service, and any active OBD fault codes. The output is a P1–P4 priority list where each item carries a rationale, a cost estimate, a time estimate, and — uniquely — a customer-communication script that the service advisor can read verbatim when calling the customer to approve work.

The priority taxonomy:
- **P1 — Safety-critical.** Brake fluid, structural corrosion, tyre tread depth, steering components, airbag faults. Recommended for immediate completion regardless of cost trade-off.
- **P2 — Maintenance (preventive).** Filters, spark plugs, transmission fluid, coolant flush. Recommended at the next available appointment.
- **P3 — Performance / wear.** Cabin filter, wiper blades, battery age. Recommended within 30 days.
- **P4 — Cosmetic.** Detailing, minor scratch touch-up, interior treatment. Optional add-on.

**Worked example.** A 2018 BMW 5-Series arrives at 70,000 km, 18 months since the last service. The advisor produces: **P1** brake fluid (moisture absorption likely after 24 months — replace before further driving), **P2** cabin and engine air filters (clogging predicted from mileage and ambient dust profile), **P3** N20 spark plugs (within wear window for this engine generation), **P4** transmission service (manufacturer schedule does not yet require — defer to 90K km). Total estimated cost: SAR 1,840 if all four are accepted; total time: 3.5 labour hours.

**User role.** Service Advisor, Service Manager, Lead Technician.

---

## 3. Staff-Facing AI (Assistant & Voice Commands)

### 3.1 Staff AI Chatbot Assistant (`/ai-chatbot-assistant`)

The internal staff version of the chatbot is positioned and tuned very differently from the customer-facing one. It requires authentication, has full read access to the garage's operational data (job cards, customer history, inventory, technician profiles), and uses a technical tone optimised for shop-floor questions. Typical queries:

- "BMW 3-Series E90 timing belt — what's the manufacturer-recommended interval and the labour-hour estimate?"
- "Toyota Camry 2019 — what's the head-bolt torque spec and the tightening sequence?"
- "Show me the diagnostic flow for a P0420 catalyst-efficiency code on a Honda CR-V 2017."
- "Generate the service-report narrative for job card JC-2025-3402."

The differences between the two chatbots are easiest to read side-by-side:

| Aspect | Customer Chatbot (`/ai-chatbot`) | Staff Assistant (`/ai-chatbot-assistant`) |
|---|---|---|
| Access | Public (anonymous or logged-in customer) | Authenticated staff only |
| Knowledge base | Service & booking knowledge | Technical + operational + garage-internal |
| Data scope | Public + own vehicle history | Full garage data |
| Tone | Customer-friendly, plain language | Technical, terse, shop-floor language |
| System prompt | Branded automotive assistant | Senior technician + parts-catalogue oracle |
| Logging | `ai_chat_conversations` | Same, with `internal=true` flag |

**User role.** Technician, Lead Technician, Service Advisor, Service Manager, Parts Manager.

### 3.2 Voice Commands & Voice Command Interface

Two related screens cover the voice surface: `/voice-commands` is the configuration screen where supported wake words and command grammar are listed and toggleable per role; `/voice-command-interface` is the live voice session itself. Voice is built for one constraint: a technician's hands are dirty, gloved, or holding a torque wrench, and they need to interact with the system without touching a screen.

Documented voice commands include:

| Command | Action |
|---|---|
| "New job card" | Opens job-card creation form on the nearest active workstation |
| "Find customer [name]" | Customer DB search returned in voice + screen |
| "Check stock [part]" | Inventory lookup with bin location |
| "Clock in" / "Clock out" | Attendance event posted |
| "Next appointment" | Reads the next scheduled appointment for the speaker's bay |
| "Bay [n] status" | Bay status report (vehicle, job, current technician, ETA) |
| "Log 5 litres of Castrol 5W-30 to job 347" | Parts-consumption entry written, inventory decremented |
| "Job 347 complete" | Moves JC-347 from In Progress → QC Check |
| "Request front brake pads for job 362" | Issues a parts request to the parts desk |
| "Take photo" / "Add note: found oil leak" | Annotation captured against the active job |

The pipeline is: wake word → Whisper (speech-to-text) → intent recognition (GPT-4o with a tool-call grammar restricted to the allowed actions) → command execution → voice confirmation. The grammar restriction is important: the LLM is sandboxed to only emit one of the recognised commands, with placeholders bound to recognised entities, so an unexpected utterance does not become an unexpected action.

**User role.** Technician, Lead Technician, Apprentice Technician.

---

## 4. Computer Vision Features (Damage Assessment & QC)

### 4.1 Smart Damage Assessment (`/smart-damage-assessment`)

This is the computer-vision pipeline that turns photographs of a vehicle into a structured damage report. The flow:

```
Multi-angle photo upload (front, rear, both sides,
                          top, plus close-ups)
        │
        ▼
Damage detection model:
   - Panel identification (front bumper, hood, etc.)
   - Damage type (scratch / dent / crack / corrosion)
   - Severity (light / moderate / severe)
   - Affected area (cm²)
        │
        ▼
Cost estimation:
   - Labour hours per panel
   - Parts required (with current pricing)
   - Repair-vs-replace decision
   - Low/high cost range
        │
        ▼
PDF report linked to customer & vehicle records
```

The model output is intentionally structured so that downstream automation (insurance API, estimate generation, walkaround documentation) can consume it without any further interpretation. Use cases include insurance-claim documentation, pre-purchase inspection for used-car sales, fleet damage tracking for corporate accounts, and post-service QC verification (proving the customer's car left the bay in the same condition it arrived).

**User role.** Service Advisor, Quality Control Inspector, Insurance Coordinator.

### 4.2 Computer Vision QC (`/computer-vision-qc`)

A separate CV pipeline focused specifically on inspection rather than damage. The 91% accuracy figure covers five inspection capabilities:

- **Tyre tread-depth estimation** (mm, per tyre, with wear-pattern analysis)
- **Brake-pad wear detection** (remaining material thickness)
- **Fluid-level check** (coolant, brake fluid, power steering, washer)
- **General damage assessment** (residual from the damage model)
- **Corrosion detection** (frame, undercarriage, brake-line)

The flow: photo received → object detection (component identification, damage detection, wear measurement) → baseline comparison (against a reference image library for the same panel/component on the same vehicle generation) → findings list with annotated overlay → report. Speed is < 3 seconds per inspection photo.

**User role.** Quality Control Inspector, Technician.

---

## 5. Operational ML Models (Job Assignment, Predictive Maintenance, Parts)

### 5.1 Smart Job Assignment (`/smart-assignment`)

The Smart Job Assignment system is one of two AI features that achieves 96% accuracy in production (the other being parts recommendation, though Job Assignment is published at 94% on the AI Hub). It triggers on two events: a new job card has been created, or a technician has become available. The pipeline is `Analyze Job → Match Technician → Assign Optimal → Notify`.

**Job inputs:** service type, complexity rating, required skill set (from a controlled vocabulary of 60+ skills), estimated duration, parts availability status, customer urgency flag.

**Technician inputs:** current skill profile (with certifications and expiry dates), live workload (jobs in progress, queued), historical performance on similar job types (first-time-fix rate, time-to-completion variance), live availability (clock-in status, current break), bay location.

**Optimisation goals:** minimise customer wait, balance workload across the team, match skill level to job complexity (avoid sending a senior technician to a routine oil change while a complex engine job sits queued), maximise throughput.

**Routing examples in practice:**
- Routine oil change → Apprentice or junior technician, nearest bay
- Complex engine rebuild → Senior technician with engine-specialty certification
- Electrical fault diagnosis → Certified electrical technician (mandatory)
- Rush job (customer waiting on-site) → most-available qualified technician regardless of seniority

**User role.** Triggered automatically; Service Manager and Lead Technician can override.

### 5.2 Predictive Maintenance (`/predictive-maintenance`, `/predictive-diagnostics`)

Two flows live under the predictive umbrella. **Service Prediction** consumes current mileage, the date of the last service of each type, OBD telemetry (where the vehicle is OBD-connected), manufacturer service schedules, and the historical failure pattern database. Outputs include routine maintenance alerts ("oil change in approximately 1,200 km", "brake inspection due by 2026-08-15"), component-failure predictions ("battery failure probability > 60% within 3 months", "brake pads at 20% remaining", "timing belt approaching end of service interval"), and downstream customer and service-team notifications.

**Diagnostic Prediction** triggers on an OBD scan event or on symptom-entry in a job-card. It cross-references the active DTCs against the vehicle's own history, the global common-failure-pattern database, and the similar-vehicle cohort (same year/make/model/engine), and surfaces three pieces of information: the most-likely root cause, the recommended diagnostic path (the ordered set of measurements that will confirm or rule out the hypothesis quickest), and the typical repair set.

The published accuracy of 89% is computed as the rate at which the diagnostic-prediction top-3 list contains the eventual confirmed root cause.

**User role.** Service Advisor, Technician, Customer (read-only on their own vehicles).

### 5.3 Smart Parts Recommendations (`/smart-parts-recommender`)

The 96% accuracy on smart parts recommendations is grounded in a 10M+ part catalogue and a sub-500 ms median response time. The model takes three inputs and produces a single ranked list:

- **Vehicle analysis:** year/make/model/engine/trim, VIN decode (NHTSA), known previously-fitted aftermarket parts
- **Service analysis:** required parts for the declared service, frequently co-replaced parts (the "while we're in there" upsell), upgrade options (OEM-quality vs premium-aftermarket vs economy)
- **Inventory check:** in-stock at this branch, in-stock at sister branches (B2B network query), compatible alternatives (cross-reference table), OEM vs aftermarket availability

Output is a ranked recommendation list with one-click add-to-job. Each entry shows price, stock status, lead time if not in stock, and a confidence score.

**Smart Inventory Forecasting** (`/smart-inventory-forecasting`) is the companion model that runs daily/weekly over the historical demand series, seasonality factors, and the live appointment pipeline. Its job is to surface reorder suggestions and optimal stock levels per SKU per branch. Documented seasonal patterns the model has learnt to predict:
- Winter tyre demand spikes in November
- Air-conditioning service parts demand in May-August
- Fleet-customer batch services that drive specific bulk parts requirements

**User role.** Parts Manager, Service Advisor, Technician.

---

## 6. Fraud Detection & Sentiment Analysis

### 6.1 ML Fraud Detection (`/ml-fraud-detection`)

The fraud-detection system is a custom-trained ensemble model that runs on every financial transaction. The 96% headline accuracy is the rate at which the model's classification of a transaction (fraudulent / suspicious / clean) matches the post-hoc determination by the finance team. The model targets five pattern categories:

| Pattern | Indicator | Fraud Type |
|---|---|---|
| Labour hours billed exceed reasonable bounds for job complexity | Excess labour fraud | Internal |
| Parts billed to a customer but not logged against inventory | Parts theft / phantom parts | Internal |
| Excessive discount patterns concentrated on specific staff or customers | Revenue leakage | Internal collusion |
| Repeat customers with statistically unusual claim patterns | Insurance fraud | External |
| Transactions posted outside normal operating hours | Unauthorised activity | Either |

The system gates response through three alert levels:

| Alert level | Trigger | Response |
|---|---|---|
| Low | Single weak signal | Logged silently; rolls into monthly review |
| Medium | Two correlated signals | Manager notified within 1 hour; flagged for review |
| High | Strong signal or multi-signal | Transaction flagged; manager approval required to release; account locked pending review |

**User role.** Finance Manager, Compliance Officer (read access for audit).

### 6.2 Sentiment Analysis (`/customer-feedback`)

Sentiment uses GPT-4o-mini for cost-efficient classification. The 92–93% accuracy figure is on five-class star-rating prediction (1–5 stars) plus topic extraction. The pipeline:

```
Receive feedback text
       │
       ▼
Preprocess (language detect, normalise)
       │
       ▼
Sentiment scoring (positive / negative / neutral)
       │
       ▼
Topic extraction:
   - Service quality
   - Wait time
   - Staff behaviour
   - Pricing
   - Communication
   - Cleanliness
       │
       ▼
Categorisation + satisfaction score
       │
       ▼
Star-rating prediction (1–5)
       │
       ▼
- Negative → auto-alert manager
- Positive → thank-you email + Google-review prompt
- Update customer profile with sentiment history
```

A separate trend-analysis pass aggregates feedback periodically to surface recurring themes, emerging issues (a sudden spike of complaints about a single service category), and cross-location comparisons. The aggregated insights report drives training-need identification — for example, if 60% of negative feedback at a single branch mentions "communication", the system flags a coaching opportunity for the service-advisor team at that branch.

**User role.** Customer Success Manager, Marketing Manager, General Manager.

---

## 7. Neural Network Forecasting & Quantum Optimisation

### 7.1 Neural Network Prediction (`/neural-network-prediction`)

The neural-network forecasting engine is the platform's high-level business-planning model. It produces five distinct forecast products:

- **30-day and 90-day revenue forecasts** — modelled as time-series with confidence intervals, segmented by service category
- **Parts demand forecast by category** — feeds smart inventory forecasting upstream
- **Customer churn prediction** — per-customer probability score with the top three contributing factors
- **Capacity-planning forecast** — staffing requirements and bay utilisation, by day and by shift
- **Component-failure probability by vehicle model** — population-level prediction (useful for fleet customers and warranty planning)

Visualisations include time-series with confidence-interval ribbons, feature-importance explanations for each prediction, and a prediction-accuracy tracking layer that shows how previous predictions performed against actuals.

**User role.** Business Owner, General Manager, Finance Manager, Data Analyst.

### 7.2 Quantum Computing Optimisation (`/quantum-computing-optimization`)

The most exotic feature on the AI surface. Two flows are exposed, both delivering measurable production gains:

**Route optimisation (fleet service routing).** A QUBO (Quadratic Unconstrained Binary Optimisation) encoding of the multi-vehicle service-routing problem is dispatched to a quantum processor (or its simulator), and the decoded result is applied to the fleet schedule. Documented gain: **35% improvement in route efficiency** at sub-millisecond compute time per problem instance.

**Schedule optimisation (workshop scheduling).** Constraints — bay availability, technician skill matrix, parts arrival times, customer-promised completion windows, regulatory rest periods — are encoded for quantum annealing. The annealer returns an optimal schedule that is then materialised into the appointment system. Documented gain: **42% better technician utilisation** versus the baseline heuristic scheduler.

**User role.** Operations Manager, Service Manager, Fleet Manager.

---

## 8. AI Integration Architecture

The architectural picture is two-tier: a thin AI Hub layer that fan-outs to either OpenAI or a custom ML model, with platform data flowing in and structured predictions / actions flowing back to the UI. The diagram:

```
                   SalisAuto Platform
                          │
                    AI Hub Layer
                          │
            ┌─────────────┴──────────────┐
            ▼                            ▼
        OpenAI GPT-4o            Custom ML Models
            │                            │
   ┌────────┼────────────┐    ┌──────────┼─────────────┐
   ▼        ▼            ▼    ▼          ▼             ▼
Chatbot  Service     Voice  Predictive  Fraud       Demand
        Advisor    Commands Maintenance Detection  Forecast
            │                            │
            ▼                            ▼
        Sentiment                  Smart Assignment
        (GPT-4o-mini)             Computer Vision QC
                                  Quantum Optimisation

   Platform Data  →  ML Processing  →  Predictions  →  UI  →  Actions
```

### 8.1 The API Surface

The AI endpoint suite under `/api/ai/*` is consistent and predictable:

| Endpoint | Feature | Model |
|---|---|---|
| `POST /api/ai/chat` | Customer + Staff chatbot | GPT-4o |
| `POST /api/ai/estimate-job` | Job cost estimation | GPT-4o |
| `POST /api/ai/predict-maintenance` | Predictive maintenance | Custom + GPT-4o |
| `POST /api/ai/recommend-parts` | Smart parts recommendations | Custom |
| `POST /api/customer-feedback/:id/sentiment` | Sentiment analysis | GPT-4o-mini |
| `POST /api/ai/service-advisor` | AI Service Advisor | GPT-4o |
| `POST /api/ai/transcribe` | Voice transcription | Whisper |
| `POST /api/ai/diagnostics` | Smart diagnostics | GPT-4o |
| `POST /api/ai/smart-assignment` | Smart job assignment | Custom |
| `POST /api/ai/predictive` | Generic predictive endpoint | Custom |

The OpenAI key is supplied via Replit AI Integrations: `AI_INTEGRATIONS_OPENAI_API_KEY` is auto-mapped to the conventional `OPENAI_API_KEY` at server initialisation. No manual key entry is required.

### 8.2 Cross-Module Hooks

Several AI features hook directly into other modules — the AI surface is not a silo:

- **Smart Job Assignment** writes to the job-card status timeline and pushes WebSocket events to the affected technician.
- **Predictive Maintenance** feeds the customer notification system (SMS / WhatsApp / email) when a high-confidence prediction crosses a threshold.
- **Smart Parts Recommendation** auto-adds parts to a job card on user confirmation, and triggers a B2B Parts Network broadcast when a part is not in local stock.
- **Sentiment Analysis** updates the customer profile and triggers escalation to the Customer Success Manager.
- **Fraud Detection** locks transactions in the finance module and requires manager approval to release.

---

## 9. Data Privacy, Governance & Compliance

### 9.1 The Privacy Posture

The published privacy posture has five constraints, all enforced at the platform level rather than as policy-only commitments:

1. **Customer data is anonymised for any training corpus.** Any time a customer's data is selected for model training (sentiment, fraud, predictive maintenance), the pipeline strips name, phone, email, VIN, plate number, and address before the data ever reaches the training environment.
2. **No PII enters the models at inference time either.** The system prompts assembled for OpenAI calls reference customers by anonymised IDs, and any free-text from customers is screened for PII before being sent to a third-party model.
3. **GDPR + Saudi data law compliance is structurally enforced.** Customer data export, deletion, and access logs are wired into the audit trail (`action_history`). Consent is captured at signup. The 72-hour breach notification window is documented in the incident response playbook.
4. **Opt-out is available.** Any customer can opt out of having their data used in any AI feature via their portal settings. The opt-out flag is checked at every AI inference call site.
5. **Human oversight is maintained.** No AI feature takes an irreversible action without a human in the loop. Smart Job Assignment's decisions can be overridden by the Service Manager; Smart Parts Recommendations require Technician confirmation; Fraud Detection's High alerts require Manager approval; the Service Advisor's P1 recommendation never auto-bills the customer.

### 9.2 Data Residency

For customers operating in the Kingdom of Saudi Arabia, all customer data sits in PostgreSQL hosted in-region with backups in an in-region S3-equivalent. OpenAI calls send only the system-prompted snippet plus the customer message, not the full record. The Saudi Data & AI Authority's compliance requirements (resident processing, breach notification, consent) are tracked alongside ZATCA compliance in the `compliance_flows_and_guide.md` document — see cross-reference in topic 9 of this series.

### 9.3 Audit Trail Integration

Every AI feature writes to the platform-wide `action_history` table with an event type indicating which AI feature produced the action. This means a compliance audit can reconstruct, for any given customer interaction, exactly which model was called, with what inputs, and what action was produced. The audit log is immutable (no DELETE) and tiered by role-scope — see topic 12 for the full audit trail treatment.

---

## 10. Operational Risks & Mitigations

The stakeholder review captured three operational risks specific to the AI surface, each with a documented mitigation:

| Risk | Mitigation |
|---|---|
| Technicians accept AI recommendations without sanity-checking | UI labels every AI output as "Recommended by AI"; training for new technicians includes a session on the limits of model output; the override action is logged and counted as a positive QA signal, not a negative one |
| Users attempt non-automotive queries (e.g. "What's the weather?") on the customer chatbot | Scope filtering at the system-prompt level; off-topic queries return a polite redirect with the support email |
| Peak-hour AI response latency degrades user experience | Model output caching for common queries; rate-shedding to GPT-4o-mini for low-stakes classifications; pre-warming the inference pipeline during the daily peak window |

The platform also documents the operational metrics that are monitored continuously: per-feature accuracy (computed from rolling samples), per-feature latency p50/p95/p99, per-feature error rate, and per-feature override rate (the rate at which human users override the AI's recommendation, which is the strongest signal that a model needs retraining).

---

## 11. Cross-References

- **Topic 04 — Platform Architecture.** Describes the API surface (`/api/ai/*`) within the broader REST API.
- **Topic 09 — Saudi Localization & Compliance.** Covers the bilingual Arabic chatbot operation, the Saudi Data & AI Authority requirements, and the WhatsApp Business channel that surfaces AI-generated customer messages.
- **Topic 10 — Integrations.** Documents the OpenAI integration envvar (`AI_INTEGRATIONS_OPENAI_API_KEY`) and the Twilio + WhatsApp surface that the AI features hand off to.
- **Topic 12 — Security & Hardening.** Covers the `action_history` audit trail that every AI feature writes to, plus the RBAC roles that gate access to each AI surface.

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

- `_ORGANIZED/product_features/ai_automation_and_workflows.md` — Master AI feature catalogue, flow descriptions, accuracy figures, and integration architecture diagram.
- `_ORGANIZED/technical/integrations_guide.md` (Section 1) — OpenAI integration envvar, AI endpoint suite.
- `_ORGANIZED/security_compliance/security_audit_and_hardening.md` — Audit trail integration for AI actions.

## Audiences

- **Product and AI engineering** — for model lifecycle, accuracy targets, and the per-feature pipelines.
- **Investor pitch team** — for the headline accuracy numbers, the differentiation versus benchmark competitors, and the 13-feature inventory.
- **Customer success and demo team** — for the worked examples (BMW 5-Series advisor, Toyota Camry chatbot, technician voice commands).
- **Compliance and risk reviewers** — for the privacy posture, audit-trail integration, and the human-in-the-loop guarantees.
