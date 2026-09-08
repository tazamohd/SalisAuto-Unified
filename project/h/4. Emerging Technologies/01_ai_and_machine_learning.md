# AI and Machine Learning

| | |
|---|---|
| **Audience** | Business owners, AI automation specialists, service managers, compliance officers, sales engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_iot_obd_telematics_and_computer_vision.md`, `03_blockchain_ar_and_future_tech.md`, `../7. Security and Data Privacy/02_pdpl_and_data_privacy_practices.md`, `../2. Core Functionalities/01_service_operations_job_cards_and_appointments.md` |

## Summary

SALIS AUTO is described as AI-native because its AI features are wired into daily workflows rather than sold as add-ons. This document lists the production AI features and their reported accuracy, explains which models power them, describes the AI hub where they are switched on and monitored, sets out the governance and privacy rules that apply, and gives practical advice on adopting AI in a garage.

## The models behind the features

| Layer | Technology | Used for |
|---|---|---|
| Large language model | OpenAI GPT-4o, with GPT-5 referenced in newer documents | Chat, service advisor recommendations, job estimation, technical Q&A |
| Small language model | GPT-4o-mini | Sentiment analysis on feedback |
| Speech | Whisper | Voice command transcription in Arabic and English |
| Vision | GPT-4o vision and custom computer vision | Damage assessment, QC inspection photos |
| Custom machine learning | In-house models | Predictive maintenance, fraud detection, demand forecasting |

The OpenAI key is supplied through an environment variable named `AI_INTEGRATIONS_OPENAI_API_KEY`, mapped internally to `OPENAI_API_KEY`. No key value ever appears in documentation or the UI.

## The production AI features

| Feature | Route | Reported accuracy | What it does |
|---|---|---|---|
| AI Automation Hub | `/ai-automation` | n/a | Toggles, accuracy and usage metrics, training-data quality |
| Customer AI Chatbot | `/ai-chatbot` | 87% | Booking, status, technical questions, Arabic and English, under 2 s |
| Staff AI Assistant | `/ai-chatbot-assistant` | n/a | Technical specs, parts lookup, repair procedures, report drafting |
| AI Service Advisor | `/ai-service-advisor` | n/a | Priority-ranked recommendations P1 to P4 with cost, time, and a customer script |
| Voice Commands | `/voice-commands` | n/a | Hands-free shop floor: new job card, find customer, check stock, clock in |
| Smart Damage Assessment | `/smart-damage-assessment` | n/a | Multi-angle photos to panel, damage type, severity, cost estimate, PDF |
| ML Fraud Detection | `/ml-fraud-detection` | 96% | Five pattern categories, three alert levels |
| Neural Network Prediction | `/neural-network-prediction` | n/a | 30 and 90-day revenue, parts demand, churn, capacity, component failure |
| Smart Job Assignment | `/smart-assignment` | 94% | Skills, workload, performance, availability scoring under 1 s |
| Predictive Maintenance | `/predictive-maintenance` | 89% | Mileage, OBD, and history for connected vehicles |
| Smart Parts Recommendations | `/smart-parts-recommender` | 96% | Over 10 million parts, under 500 ms |
| Smart Inventory Forecasting | `/smart-inventory-forecasting` | n/a | Seasonality-aware demand prediction |
| Sentiment Analysis | `/customer-feedback` | 92% | Topic extraction and star prediction on every feedback |
| Computer Vision QC | `/computer-vision-qc` | 91% | Tyre tread, brake pad, fluids, damage, corrosion under 3 s |

The brief titles this "13 production features" and then tabulates 15 rows including the hub and a quantum optimisation module. The handbook lists the 14 AI rows here and covers quantum optimisation in the future-tech document. Accuracy figures come from the product briefs and should be read as vendor-reported, not independently audited.

## How the features fit the workflow

| Stage | AI in play |
|---|---|
| Booking | Chatbot books and answers questions; slot optimisation picks times |
| Check-in | Damage assessment marks pre-existing damage from walk-around photos |
| Estimate | Job estimation drafts labour and parts; Service Advisor ranks recommendations |
| Assignment | Smart Job Assignment picks the technician |
| Parts | Parts recommendations pick items; forecasting sets reorder quantities |
| Execution | Voice commands log parts and time hands-free; staff assistant answers spec questions |
| Quality | Computer Vision QC checks photos |
| Billing | Fraud detection watches invoices, payments, and refunds |
| Follow-up | Sentiment analysis routes negative feedback to a manager and thanks positive reviewers |
| Planning | Neural prediction forecasts revenue, demand, churn, and staffing |

The AI Automation workspace bundles job estimation, maintenance prediction, parts recommendations, schedule optimisation, and chat history. Results are saved for review. The manual's advice applies everywhere: treat outputs as assistance, and confirm before committing to a customer.

## Two chatbots, two trust levels

The customer chatbot is open to anyone, focuses on service and booking knowledge, exposes only public data, and speaks in a customer-friendly tone. Its system prompt carries the garage name, current pricing, available slots, and the logged-in customer's vehicle history. The staff assistant requires authentication, sees full garage data, uses a technical tone, and handles job time estimation, specifications such as torque values, parts lookup, repair procedures, and report generation. Conversations are stored for follow-up.

## Fraud detection and alert levels

| Level | Action |
|---|---|
| Low | Logged only |
| Medium | Manager notified |
| High | Flagged and approval required before the transaction proceeds |

The five pattern categories cover invoice, payment, refund, discount, and inventory anomalies `[to confirm]`, and the model reports 96% accuracy.

## Governance and privacy

SALIS AUTO documents an AI Governance framework v2.0.0 aligned with the SDAIA AI ethics principles. The operating rules in the briefs are:

- Customer data is anonymised for training and no personal data enters models.
- Compliance with GDPR and Saudi data law, with an opt-out available to customers.
- Human oversight is maintained; AI recommends, staff decide.
- AI predictions require the PRO plan; AI repair-guide generation and OBD diagnostics require ENTERPRISE.
- Feature toggles per tenant allow AI Chatbot and Predictive Maintenance to be disabled entirely.

The wave-one deep dives add an AI bias detection and fairness note and an AI ethics committee charter. Chapter 7 covers PDPL obligations for the data these models see.

## Adopting AI in a garage

1. Start with the features that save time without customer exposure: parts recommendations, job estimation, and Smart Assignment.
2. Turn on Computer Vision QC alongside manual checklists and compare results for a month before trusting it alone.
3. Enable the customer chatbot only after pricing and slot data are accurate, because it will quote them.
4. Review fraud alerts weekly and tune thresholds so medium alerts are actionable rather than noise.
5. Use the hub's accuracy and training-data quality indicators to decide when a feature is ready for wider use.
6. Tell customers where AI is used and how to opt out, as the governance framework requires.

## Open items

- Whether the production model is GPT-4o or GPT-5 in the current deployment `[to confirm]`.
- Names of the five fraud pattern categories `[to confirm]`.
- Whether accuracy figures are measured on live tenant data or on evaluation sets `[to confirm]`.
