# AI, Customer Experience, and Emerging Modules

| | |
|---|---|
| **Audience** | Product managers, sales and marketing, innovation leads, customer success, AI governance owners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_module_catalogue_by_navigation_group.md`, `02_core_operations_modules.md`, `../05_Phase2/01_phase2_scope_and_objectives.md`, `../12_Future Trends & Innovation/` |

## Summary

Three module families set SALIS AUTO apart from a conventional garage system: the AI layer (13 production features with published accuracy), the customer-experience layer (multi-channel messaging, portals, loyalty, reviews, and sentiment), and the emerging-technology layer (AR, VR, blockchain, IoT, digital twin, drones, edge computing). This document describes each family, the governance that keeps AI advisory, and which modules are live versus experimental.

## The AI layer

Models: OpenAI GPT-4o for chat, vision, and embeddings (some documents reference GPT-5), GPT-4o-mini for sentiment, Whisper for voice; custom ML for predictive maintenance, fraud detection, and demand forecasting. The AI & Automation Hub provides per-module toggles, accuracy and usage metrics, and training-data quality indicators.

| Feature | Route | Accuracy | What it does |
|---|---|---|---|
| Customer AI Chatbot | `/ai-chatbot` | 87% | 24/7 booking, status, technical questions, full Arabic; system prompt loaded with garage name, pricing, slots, and the customer's vehicle history; conversations stored |
| Staff AI Assistant | `/ai-chatbot-assistant` | | Authenticated; full garage data; technical specs, parts lookup, repair procedures, report generation (RAG over garage data) |
| AI Service Advisor | `/ai-service-advisor` | | Priority-ranked recommendations P1 (safety) to P4 (cosmetic) with rationale, cost and time estimate, and a customer script |
| Voice Commands | `/voice-commands` | | Hands-free shop-floor commands |
| Smart Damage Assessment | `/smart-damage-assessment` | | Multi-angle photos to damage type, severity, cost estimate, PDF; insurance, pre-purchase, fleet, and post-service use |
| ML Fraud Detection | `/ml-fraud-detection` | 96% | Five patterns; Low logged, Medium manager notified, High flagged with approval required |
| Neural Network Prediction | `/neural-network-prediction` | | 30 and 90-day revenue, parts demand, churn, staffing, component failure |
| Smart Job Assignment | `/smart-assignment` | 94% | Skills, workload, performance, availability, bay; under 1 s |
| Predictive Maintenance | `/predictive-maintenance` | 89% | Mileage, OBD, history, manufacturer schedules; routine and failure alerts |
| Smart Parts Recommendations | `/smart-parts-recommender` | 96% | 10M+ parts, under 500 ms |
| Smart Inventory Forecasting | `/smart-inventory-forecasting` | | Seasonality-aware reorder suggestions |
| Sentiment Analysis | `/customer-feedback` | 92 to 93% | Score, topic, 1 to 5 star prediction; negative alerts manager, positive triggers thanks |
| Computer Vision QC | `/computer-vision-qc` | 91% | Tread, pads, fluids, damage, corrosion in under 3 s |
| Quantum Computing Optimisation | `/quantum-computing-optimization` | | QUBO encoding for routing and scheduling; documented 35% route and 42% utilisation gains |

**Governance.** All AI is advisory with mandatory human approval and "Suggestions Only" labelling. Customer data is anonymised for training, no PII enters models, opt-out is available, and the platform's AI risk is rated low-to-medium. Framework v2.0.0 (March 2025) aligns with SDAIA AI ethics, ISO/IEC 23894:2023, and the OECD principles; controls include 5% weekly recommendation sampling by senior technicians and quarterly human-rights monitoring. Plan-gated: AI predictions, demand forecasting, the AI repair guide, and OBD diagnostics need the pro plan. AI calls are rate-limited to 20 per minute. Phase 2 adds estimate suggestion, churn prediction, anomaly detection, Arabic speech-to-text, reply suggestions, and support copilots under Governance v2.

## The customer-experience layer

**Channels and entry points**

| Entry point | Route | Notes |
|---|---|---|
| WhatsApp Business | | Primary KSA channel with pre-approved templates for reminders, completion, invoice ready |
| Twilio SMS | `/sms-campaigns` | Fallback with +966 enforcement |
| Customer Portal | `/portal/dashboard` | Vehicles, appointments, active jobs, invoices, loyalty points; five-step booking wizard; reschedule or cancel with 2 hours' notice |
| VIP Client Portal | `/client` | E-signature, live tracking, full history, in-portal chat with the advisor, consolidated fleet billing |
| Customer Mobile PWA | `/customer-app` | Booking, payments, tracking, vehicles |
| Public Tracking | `/track/:token` | No login; token by SMS |
| Kiosk | `/kiosk` | Large-button walk-in check-in |
| Video Consultations and Video Estimates | | Remote diagnosis and quoting |

Routing at login sends single-role accounts to their portal and shows a picker for multi-role users.

**Loyalty, referrals, reviews**

- Enrolment is automatic on the first invoice. Tiers: Bronze, Silver, Gold, with Platinum on the product surface. Progression by usage milestones, referrals, and feedback.
- Points accrue on renewals, referrals, training attendance, and feature use; redemption as service discounts, exclusive content, merchandise; Gold and above unlock a dedicated support line, invite-only webinars, and beta access.
- Referral codes are shareable by WhatsApp, SMS, or link and yield bonus points.
- Reviews: 1 to 5 stars, text, photo, scoped per completed service; Google My Business and social monitoring aggregate public reviews.

**Marketing and growth modules (9).** Marketing Hub, Marketing Automation (workflow builder), Email Marketing through Gmail (promotional, educational, transactional, loyalty), SMS Campaigns, Social Media Integration (Instagram, X, Facebook, LinkedIn, Snapchat) and Monitoring, Google My Business, Customer Segmentation, A/B Testing, Marketing Analytics. Documented marketing KPIs: 98%+ reminder delivery, 35 to 45% repeat-booking lift, 300% franchise social reach, 20 to 30% marketing-attributed revenue.

**Service and support modules.** Chat and support chat dashboard, Call Center, Customer Feedback with NPS, Live Service Tracking, Sales Guide, Customer Success Manager assignment for high-value accounts with quarterly reviews.

## The emerging-technology layer

| Module | Route | What it does |
|---|---|---|
| AR Repair Guide and AR Overlay | `/technician-portal/guides`, `/ar-overlay` | Camera recognises components, overlays steps, hand guidance, voice confirmation; live torque specs, wire colours, clearances, safety warnings; library covers oil and filter, brake pads, air filter, battery, spark plugs, timing belt on selected vehicles |
| VR Showroom | `/vr-showroom` | 3D model browsing, paint on the customer's own vehicle, remote sales |
| Blockchain Service History | `/blockchain-service-history` | SHA-256 hash of each service event (date, mileage, work, parts, technician, cost, photo hash) submitted as an immutable block; prevents odometer fraud, supports resale and insurance |
| Smart Contracts | `/smart-contracts` | Auto-pay on verified service, warranty auto-processing, fleet monthly billing, supplier pay on delivery |
| IoT Dashboard | `/iot-dashboard` | MQTT sensors: temperature, humidity, CO2, oil mist, noise, pressure, EV charge; gauges, trends, threshold bands, SMS and email alerts |
| Digital Twin Viewer | `/digital-twin-viewer` | 3D vehicle replica with live component health and predicted failure zones |
| Drone Inspection | `/drone-inspection` | Autonomous flight path feeding AI damage detection |
| Edge Computing | `/edge-computing` | Local inference under 100 ms for QC cameras, LPR, OBD analysis, voice |
| Mobile Device Management | `/mobile-device-management` | Tablets, scanners, readers, kiosks, signage |
| Digital Signage | `/digital-signage` | Queue display, promotions, safety messages |
| Security Cameras and LPR | `/security-cameras`, `/license-plate` | CCTV with incident links to job cards; plate recognition for check-in |
| Wearables | | Smartwatch and AR glasses integration |
| Sustainable Energy Monitoring | `/sustainable-energy-monitoring` | Solar, EV charging, LED, HVAC, carbon per vehicle |
| NextGen Technologies | `/nextgen-technologies` | Tracker for experimental pilots |

All of the above carry working UI surfaces and integrate with job cards, inventory, QC, or customer history. A further experimental list (neural network diagnostics, NLP service writer, metaverse showroom, holographic instructions, autonomous robots, drone fleets, carbon credit trading, satellite connectivity, quantum encryption) is an innovation backlog, and the product roadmap explicitly de-scoped AR overlay, blockchain provenance, and drone delivery from the MVP; present these as pilots, not shipped features.

## How to position these families

- Lead with the seven AI features that carry accuracy figures; they are measurable and demo well.
- Show the customer journey through WhatsApp, the portal, and the public tracking link in Arabic.
- Treat emerging technology as evidence of direction and franchise-grade ambition; confirm which pilots a prospect can see live before promising them.
- Always state that AI is advisory with human approval; buyers in regulated fleets and insurers ask.

## Open items

- Confirm the current live versus pilot status of each emerging-technology module in the production build `[to confirm]`.
- Settle the GPT-4o versus GPT-5 model reference against the current configuration.
