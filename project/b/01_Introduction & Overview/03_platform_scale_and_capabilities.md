# Platform Scale and Capabilities

| | |
|---|---|
| **Audience** | Sales engineering, RFP responders, technical due-diligence reviewers, product managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_product_overview.md`, `../06_Product & Module Documentation/`, `../03_Technical Docs/01_architecture.md` |

## Summary

This document is the numbers page. It collects the scale figures, the module families by delivery phase, the AI feature set with its published accuracy figures, and the Saudi compliance surface, so that a feature checklist or due-diligence questionnaire can be answered from one place. Every figure is traceable to the topic briefs; where sources differ the most recent engineering audit is used.

## Headline scale

| Measure | Value | Note |
|---|---|---|
| Feature modules | 156+ | Latest engineering audit; earlier catalogues list 141 |
| Delivery phases | 14 | Also documented as 8-phase and 13-phase views |
| UI pages | 235 | 345 screen documentation files cover these |
| Unique routes in the sidebar | 121 | Across 18 navigation groups |
| Database tables | 320+ | Current schema file defines 407 |
| API endpoints | 1,000+ | Legacy monolith about 1,100; modular catalogue about 483 across about 110 route files |
| Professional roles | 24 | 25 if Apprentice Technician is counted separately |
| Permissions | 2,500+ | 38 permission categories, 141+ resources, 18 actions |
| Languages | 7 | English, Arabic RTL primary, French, Spanish, German, Chinese, Hindi |
| Translation keys | 2,000+ | Covering 100% of pages |
| Seeded demo data | 6,250+ records, 70 staff users, 200 customers, 2 demo garages | AutoFix Garage and QuickCare Motors |
| Screenshots in the design archive | 520 | 210 light, 205 dark, 105 legacy |

## Module families by delivery phase

The 13-phase catalogue view is the easiest to explain to a buyer. The 14th phase in the engineering view is the ongoing operational-excellence and hardening work.

| Phase | Family | Modules | Representative capabilities |
|---|---|---|---|
| 1 | Core Foundation | 12 | Users and roles, garages and branches, customers, vehicles, job cards, appointments, service templates, spare parts, inventory, invoicing, payments, basic reporting |
| 2 | Operations Excellence | 10 | Inspections, tasks, technician profiles, work order tracking, service history, customer communications, estimates, reminders, warranty, quality control |
| 3 | Financial Management | 19 + 10 | Recurring invoices, payment plans, refunds, expenses, commissions, tax, accounting integrations, plus the 10 core accounting modules released December 2025 |
| 4 | Customer Experience | 11 | Portal, loyalty (Bronze, Silver, Gold, Platinum), referrals, reviews, NPS, live tracking, video consultations, digital signatures |
| 5 | Team Management | 8 | HR records, payroll with GOSI and end-of-service, attendance, shifts, performance, LMS, staff portal |
| 6 | Analytics & Intelligence | 10 | KPI dashboard, BI, custom reports, profit and LTV analysis, heat maps, predictive analytics |
| 7 | Franchise & Enterprise | 12 | Franchise management, OEM software subscriptions, globalisation, multi-branch consolidation |
| 8 | Advanced Automation (AI) | 10 | Diagnostics, parts recommendations, price optimiser, scheduling, job assignment, chatbot, voice, vision QC, fraud, predictive maintenance |
| 9 | Compliance & Safety | 8 | Environmental, safety incidents, ISO 9001, calibration, ZATCA, VAT, audit trails, data privacy |
| 10 | Marketing & Growth | 9 | Marketing hub and automation, email, SMS, social, Google My Business, segmentation, A/B testing |
| 11 | Emerging Tech | 15 | AR guides, VR showroom, digital twin, drones, blockchain history, smart contracts, IoT, wearables, edge, 3D printing, signage, kiosk, LPR, cameras |
| 12 | Integration Ecosystem | 12 | Stripe, PayPal, Google Calendar, Gmail, Twilio, accounting sync, TecDoc and NHTSA, barcode, OCR, VIN API, weather, mapping |
| 13 | Operational Excellence | 15 | Payroll, expense tracking, towing, storage, telematics, knowledge base, LMS, call centre, push notifications, chat, advanced RBAC |

## AI capabilities and published accuracy

The AI surface combines OpenAI GPT-4o (chat, vision, embeddings, Whisper voice; GPT-4o-mini for sentiment) with custom ML models for predictive maintenance, fraud detection, and demand forecasting. The AI & Automation Hub provides per-module toggles and accuracy metrics.

| Feature | Published accuracy | Response |
|---|---|---|
| Smart Parts Recommendations (10M+ parts) | 96% | under 500 ms |
| ML Fraud Detection (5 patterns, 3 alert levels) | 96% | real time |
| Smart Job Assignment (skills, workload, performance, availability, bay) | 94% | under 1 s |
| Sentiment Analysis on feedback | 92 to 93% | under 1 s |
| Computer Vision QC (tread, pads, fluids, corrosion) | 91% | under 3 s |
| Predictive Maintenance (mileage, OBD, history) | 89% | real time |
| Customer AI Chatbot (Arabic and English) | 87% | under 2 s |

Other production AI features without a published accuracy figure: Staff AI Assistant (RAG over garage data), AI Service Advisor (P1 to P4 priority-ranked recommendations with customer scripts), Voice Commands, Smart Damage Assessment, Neural Network Prediction (30 and 90-day revenue, churn, demand, capacity), Smart Inventory Forecasting, and Quantum Computing Optimisation (documented 35% route-efficiency and 42% technician-utilisation gains).

All AI is advisory. Human approval is mandatory, outputs carry "Suggestions Only" labelling, and the AI Governance framework v2.0.0 aligns with SDAIA AI ethics principles, ISO/IEC 23894:2023, and the OECD AI Principles.

## Saudi compliance surface

| Requirement | How the platform meets it |
|---|---|
| ZATCA Phase 1 and Phase 2 (Fatoorah) | Base64 TLV QR on every invoice; Phase 2 XML clearance API; 15-digit TRN validation |
| VAT 15% | Auto-calculated on every invoice; VAT payable in the 2100 account series |
| Zakat 2.5% | Calculated on business assets and liabilities |
| GOSI and end-of-service | Reflected in monthly payslips; gratuity auto-calculated per Saudi labour law |
| Saudi labour law leave | Annual, sick, Hajj, maternity, paternity, bereavement, marriage |
| Iqama tracking | Automatic alerts 60 days before expiry |
| Nitaqat / Saudization | Workforce localisation tracking in HR |
| PDPL | Privacy-by-design, data minimisation, 72-hour breach notification |
| NCA-ECC | Security controls aligned to the national cybersecurity framework |
| SAMA | Payment-rail compliance for Mada and card acquiring |
| MoCI consumer protection | Transparent estimates, cancellation notice rules, receipts |
| Hijri calendar | Dual Hijri and Gregorian display on statements |
| Arabic-first | RTL layout with IBM Plex Arabic typography |

## Performance and availability commitments

| Metric | Target |
|---|---|
| Initial page load | under 3 s (PWA under 2 s on 3G) |
| API response | under 200 ms average; SLA 95th percentile under 500 ms |
| Database query | 99th percentile under 2 s |
| Uptime | 99.5% Basic, 99.9% Standard, 99.95% Premium |
| Throughput | 10,000 transactions per minute |
| Recovery objectives | RTO 2 hours, RPO 15 minutes (24 hours maximum in the security brief) |
| Bundle sizes | frontend about 244 KB gzipped, backend about 229 KB |
| Type safety | 0 TypeScript errors target across 100% TypeScript coverage |

## Open items

- RPO is stated as 15 minutes in the architecture brief and 24 hours maximum in the security brief; the contractual figure should be confirmed with operations.
- The GPT-5 references in some documents versus GPT-4o in the architecture brief should be settled by checking the current model configuration.
