# SalisAuto / SLIS-GMS — Complete Topic Catalogue

_Every named theme, sub-topic, and discrete piece of subject matter covered by the consolidated documentation. Use this as a content plan, training-curriculum index, presentation outline, or onboarding briefing._

---

## I. Product Identity & Vision

- What SalisAuto / SLIS-GMS is (cloud-native automotive ERP)
- Target market: Saudi Arabia automotive service industry; GCC expansion
- Vision pillars (professional, modern, trustworthy, accessible)
- Brand identity (logo, philosophy, color discipline)
- "Three-system" original framing (GMS + SP + Clients)
- NextGen positioning vs legacy desktop systems

## II. Market & Business Context

- Saudi automotive market sizing (SAR 18.5 B, 85,000 garages, 12% digitized, 8.2% CAGR)
- KSA aftermarket projection (USD 9.8 B by 2025)
- 5-segment audience: service providers · fleet operators · parts suppliers · end users · investors
- 100+ pain-point catalogue (manual workflows, parts sourcing, compliance burden, customer trust)
- Competitive landscape: AutoLeap · Tekmetric · Mitchell1 · GaragePlug — with positioning tactics
- Differentiators (Saudi compliance, Arabic/RTL, AI-native, mobile-first)
- 4-criterion market-selection matrix
- Localization workstreams

## III. Financials, Pricing & GTM

- Pricing tiers: Basic · Premium · Enterprise
- Revenue streams: subscription · transaction · advertising · setup
- Cost structure: setup · operational · sales & marketing
- ROI for mid-size garage: SAR 17,200/mo net, 2,288% 3-year ROI
- 3-year revenue projection: $1.1 M → $2.25 M → $4.5 M
- Break-even profile: 18 months, 25%/qtr growth
- Customer engagement & loyalty (Bronze · Silver · Gold tiers)
- B2B Partnership Strategy (suppliers, fleet operators, network referrals)
- KSA + GCC 3-phase rollout
- Financial risks and mitigations
- Marketing materials and brochures
- Investor pitch deck

## IV. Platform Architecture

- Production tech stack: TypeScript + PostgreSQL + Vite (monolith)
- Originally-proposed architecture: Node + MongoDB + AWS microservices (whitepaper era)
- Project structure (client/, server/, shared/)
- Database schema (Drizzle, multi-tenant by `garageId` / `tenantId`)
- Full ER diagrams (Mermaid + tables)
- 6+ portal architecture: Main Dashboard · Customer Portal · VIP Client · Technician (desktop + mobile) · Customer Mobile · Vendor/Supplier · Purchase Agent · Parts Network · Kiosk
- 156-module map
- WebSocket real-time updates with polling fallback
- Performance / SLA targets (99.5% uptime, 10K tx/min, RTO 2 hr, RPO 15 min)

## V. The 18 Workflow-Based Navigation Groups

1. Dashboard & Overview
2. Customer Intake & Appointments
3. Vehicle Management
4. Inspect & Check-In
5. Diagnostics & Assessment
6. Service Planning & Scheduling
7. Parts & Inventory
8. Service Execution & Operations
9. Quality & Delivery
10. Billing & Payments
11. Analytics & BI
12. Customer Experience & Growth
13. Team & HR Management
14. Compliance & Safety
15. Enterprise & Franchise
16. Emerging Technologies
17. AI & Automation Hub
18. System & Settings

## VI. Modules — 141+ Catalogued

Headline module families: dashboards (KPI, executive, multi-location) · customer management (CRM, feedback, loyalty, referrals, LTV) · appointments & scheduling (calendar, AI-scheduling, smart-assignment, routing) · vehicle (VIN decoder, inspections, health monitoring, storage, fleet) · diagnostics (OBD, DTC, predictive) · service execution (job cards, service bay, computer-vision QC) · estimates & invoicing · payments (Stripe, PayPal, cash, ZATCA) · inventory (parts, suppliers, warehouse, barcode/QR) · marketing (automation, hub, email, SMS campaigns, WhatsApp) · reports & analytics · HR & staff (directory, scheduling, leave, productivity) · accounting (AP/AR, GL, COA, banking) · marketing & communication · compliance (ZATCA, VAT, Zakat, ISO, safety) · AI & automation hub · emerging tech (AR, VR, blockchain, smart contracts, quantum, edge) · system & settings.

## VII. AI & Automation — Production Features

- **AI Automation Hub** — central toggle and metrics surface
- **Customer Chatbot** (GPT-4o) — 87% accuracy, Arabic + English
- **Staff AI Chatbot Assistant** — technical specs, repair procedures, parts lookup
- **AI Service Advisor** — priority-ranked recommendations with customer-comm script
- **Voice Commands & Interface** — hands-free shop-floor operation
- **Smart Damage Assessment** — computer-vision damage detection + cost estimate
- **ML Fraud Detection** — 96% accuracy, 5 pattern categories, 3 alert levels
- **Neural Network Prediction** — revenue, churn, demand, capacity, failure
- **Smart Job Assignment** — 94% accuracy (skills × workload × performance)
- **Predictive Maintenance** — 89% accuracy (mileage, OBD, history)
- **Smart Parts Recommendations** — 96% accuracy over 10M+ parts
- **Smart Inventory Forecasting** — demand prediction with seasonality
- **Sentiment Analysis** — 92% accuracy on customer feedback
- **Computer Vision QC** — 91% accuracy on inspection photos
- **Quantum Computing Optimization** — 35% route efficiency, 42% tech utilization
- **AI Data Privacy & Governance** — anonymization, GDPR + Saudi data law, opt-out

## VIII. UI / UX

- 345 per-screen documentation files
- 520 screenshots: 210 GUI light · 205 UIUX dark · 105 legacy old design
- 16 thematic section docs (one per nav group block)
- Design System v14.0.0 (dark-first, monochrome with brand accents)
- Color palette discipline (logo-only: blue gradient #0A5ED7→#0BB3FF, deep navy #0B1F3B, action orange #F97316 for warnings ONLY)
- Typography: Inter Latin · IBM Plex Arabic + Noto Sans Arabic for RTL
- Spacing scale (Tailwind 4 px base)
- Component library: shadcn/ui + Radix (33 base components catalogued)
- Layout archetypes: Standard · Form · Dashboard · Analytics · Mobile · Tabs · per-Portal wrappers
- Quick Actions / Command Palette (Ctrl+K) — 19 actions
- WCAG 2.1 AA accessibility target
- White-label theming via CSS variables

## IX. Saudi Localization & Regulatory Compliance

- Bilingual i18n (English ↔ Arabic) with full RTL
- Hijri + Gregorian dual-calendar display
- VAT 15% auto-calculation across invoicing
- ZATCA e-invoicing — Phase 1 QR codes + Phase 2 API integration
- Base64-encoded TLV QR codes
- TRN (15-digit) real-time validation
- Zakat 2.5% on business assets/liabilities
- SMS via Twilio with `+966` enforcement
- WhatsApp Business templates (primary KSA channel)
- Saudi labour-law leave entitlements (annual, sick, Hajj, maternity, paternity, bereavement, marriage)
- Iqama renewal tracking with 60-day prior alerts
- GOSI contributions
- End-of-service gratuity auto-calculation
- Saudi GAAP-aligned Chart of Accounts (1000–5000)
- Bilingual templates (every customer-facing message has Arabic + English variants)

## X. Integrations

- OpenAI (GPT-4o) — chatbot, advisor, voice
- Twilio — SMS, voice
- Gmail / Calendar — appointment sync
- Stripe + PayPal — online payments
- ZATCA — e-invoicing submission
- NHTSA — VIN decode
- OBD / Telematics — vehicle data
- WebSocket — real-time updates
- B2B Parts Network — competitive quoting
- Accounting Export (QuickBooks, Xero, SAP)
- IoT (MQTT) — sensors, equipment
- Digital Signage
- WhatsApp Business API
- Firebase Cloud Messaging — push
- Future planned: GraphQL, Tableau, Power BI, MuleSoft, Kafka, Kong, Apigee
- Industry-API benchmarks: Openbay · RepairPal · YourMechanic · PartsTech · AutoFluent · Tekmetric · AutoMD · Carfax · Smartcar

## XI. Mobile Applications (Phase 8 + 11)

- **Technician Mobile App** — job cards, photo/video capture, barcode/QR scanner, time tracking, offline mode
- **Customer Mobile App** — appointments, live tracking, vehicle mgmt, payments, reviews
- **Manager Dashboard Mobile** — KPIs, approval workflows, team mgmt, financial reports, alerts
- React Native (Expo) + Firebase Cloud Messaging
- Biometric auth (Face ID, Touch ID, Fingerprint); 2FA for managers
- Offline sync queue
- Phase 11 PWA companions (`/customer-app`, `/technician-app`)
- 24-week roadmap (Foundation → Tech App → Customer App → Manager App → Testing & Launch)
- Success metrics (80% tech adoption, 40% appointments via app, 4.5+ stars)

## XII. Security & Hardening

- Authentication: JWT with refresh, biometric, 2FA mandatory for admin
- Password hashing: bcrypt
- RBAC: 24 roles + branch-level scoping + permission overrides
- Audit logs (full action trail)
- SSL pinning (mobile)
- Encrypted local storage (mobile)
- API tokens in secure keychain
- AWS CloudWatch + GuardDuty monitoring stack
- 5-phase incident response
- Quarterly internal + annual third-party audits
- Employee security training program
- GDPR / CCPA compliance matrix
- 72-hour breach notification
- Backup / DR profile (daily incremental + weekly full + continuous failover)
- Confidentiality / Integrity / Availability framework

## XIII. The 24 Professional Roles

**System level:** System Administrator
**Garage level:** Business Owner · General Manager · Garage Manager · Finance Manager · Accountant · HR Manager · Marketing Manager · Warehouse Manager · Parts Manager · Purchase Agent
**Branch level:** Service Manager · Service Advisor · Lead Technician · Technician · Call Center Agent · Customer Service Representative · Receptionist · QC Inspector · Analyst
**Plus portal roles:** Vendor / Supplier · Customer Portal users · VIP Client Portal users · B2B Parts Network members · Compliance Officers

## XIV. End-to-End User Workflows / Scenarios

- **Admin scenarios** — platform setup, user & role management, subscription plan management, security audit (SC-A01 … A04+)
- **Customer scenarios** — registration, online booking, status check, digital estimate approval, online payment, history review, loyalty redemption, feedback submission (CS-001 … 008)
- **Technician scenarios** — accept job, clock in/out per job, parts request, AR-guided repair, voice commands, QC submission
- **Service Advisor scenarios** — customer intake, estimate creation, customer communication
- **Accountant scenarios** — invoice processing, payment recording, AP/AR, month-end close, Saudi VAT / ZATCA filing
- **Purchase Agent scenarios** — task inbox triage, quotation request, PO creation, delivery confirmation, vendor payment
- **HR Manager scenarios** — onboarding, leave approval, payroll run, Iqama tracking, performance review
- **Receptionist / Call Center scenarios** — phone booking, walk-in intake
- **Compliance Officer scenarios** — ZATCA submission, audit response
- **Cross-role scenarios** — full customer journey touching 6+ roles end-to-end

## XV. Core Service Operations Workflows

- Customer Journey (Intake → Service → Quality → Delivery)
- Appointment Booking (walk-in · phone · online · mobile · WhatsApp)
- Vehicle Check-In (LPR + digital walkaround + damage assessment + signature)
- Job Card Lifecycle (Draft → Pending Approval → In Progress → QC Check → Ready → Completed)
- Parts Ordering (stock check → multi-supplier query → PO → receipt + QC → assign to job)
- Invoice & Payment (VAT calc → ZATCA QR → channel delivery → payment process)
- Smart Technician Assignment (AI scoring)
- Quality Control inspection
- Customer Portal self-service
- Blockchain Service History

## XVI. Accounting & Finance

- Double-entry accounting
- Saudi GAAP-aligned Chart of Accounts
- Journal entries
- Accounts Receivable (aging buckets: Current / 31-60 / 61-90 / 90+)
- Accounts Payable (3-way matching: PO + Goods Receipt + Vendor Invoice)
- Banking & reconciliation
- Budget management (Operating · Capital · Cash · Department)
- Financial reports (P&L · Balance Sheet · Cash Flow · Trial Balance)
- VAT reports for ZATCA submission
- Zakat calculation
- Month-end close procedure

## XVII. HR Management

- Staff Directory (70 seeded users in 24 roles)
- Onboarding flow (records, documents, training enrollment)
- Offboarding flow (settlement, assets, account deactivation)
- Leave management with workflow approval
- Payroll generation tied to time clock
- Iqama tracking (60-day prior alerts)
- GOSI integration
- End-of-service gratuity calculation
- Training tracking via LMS

## XVIII. Reporting & Business Intelligence

- 11 report categories: Financial · Operations · Customer · Compliance
- Custom Report Builder (data source + filters + columns + groupBy + aggregations + chart type)
- Pre-built templates (Daily Revenue · Weekly Performance · Monthly Statement · Quarterly Review)
- Scheduled reports (cron-based, multi-recipient email)
- Export formats: PDF · Excel · CSV
- Interactive dashboards
- KPI framework (5 categories with target values: Adoption · Operational · Satisfaction · Financial · Platform Health)
- Predictive analytics (revenue / churn / demand / capacity)

## XIX. White-Label / Multi-Tenant

- Per-tenant branding (logo / colors / typography / favicon)
- Custom domains via CNAME
- Feature toggles per tenant
- Custom pages (homepage · about · T&C · privacy · contact)
- Branded email templates
- Branded invoice PDFs
- "Powered by" toggle

## XX. Training & Onboarding

- 30-minute Quick Start (login → customer → vehicle → appointment → job card → tour)
- 10 core video scripts (3–30 min each) with full INTRO/MAIN/CLOSE timing
- 5-series video library (Getting Started · Core Operations · Advanced · Role-Based · Administration)
- In-app LMS at `/training-lms`
- Mandatory courses per role
- Refresher programs (quarterly / annual)
- Advanced training topics + certification matrix
- Sample exercises and assessments

## XXI. Customer Experience Features

- WhatsApp Business templates (reminders / completion / invoice)
- SMS campaigns (Twilio)
- Customer Portal (`/portal/dashboard`) — vehicles, appointments, invoices, tracking, chat
- VIP Client Portal (`/client`) — enhanced self-service, e-signature
- Public Tracking Link (`/track/:token`) — no login
- Self-Service Kiosk (tablet-friendly, large buttons)
- Loyalty Program (Bronze → Silver → Gold → Platinum)
- Referral Program with shareable codes
- Reviews & Ratings with photo upload
- Sentiment-driven follow-up
- AI Chatbot (24/7)
- Review & Chat with Advisor

## XXII. Emerging Technologies

- AR Repair Guides (`/technician-portal/guides`)
- AR Overlay
- VR Showroom
- Blockchain Service History
- Smart Contracts
- Quantum Computing Optimization
- Edge Computing
- Mobile Device Management
- IoT (MQTT) integration
- Digital Signage

## XXIII. Operations Runbooks

- Deployment guide (with custom domain setup)
- Monitoring & logging (CloudWatch, GuardDuty)
- Backup & disaster recovery
- Release notes (chronological history)
- Performance optimization
- Data seeding

## XXIV. Testing & Quality Assurance

- Testing strategy
- Comprehensive test reports
- System check reports
- Bug fixes report
- Customer testimonials (Fleet Manager · Parts Supplier · Independent Garage · Multi-Location)
- Quantitative metrics: CSAT 4.6/5 · NPS +62
- Feature rating matrix (incl. low-rated reporting & mobile at 3.8/5)
- Customer success action plan

## XXV. Project History & Governance

- 5-group handoff history (Group A KIHS-SALISAUTO · A SALISAUTO · B SLIS-GMS · B XZGENT · C SLIS-GMS)
- Folder cleanup reviews (Apr 7-8, 2026)
- Documentation index history
- Project closure report (MRR $120K target / $100K achieved · uptime 99.7% / 99.5% · CSAT 88%)
- 5 achievements
- 3 lessons learned
- Risk management strategy (5 categories with L/I ratings, escalation tiers)
- Change management plan
- Future enhancement recommendations
- AI human-rights impact assessment
- Governance documents (privacy policy · terms of service · SLAs)

## XXVI. Sales & Demo Materials

- 15-minute live demo script (full)
- 7-minute extended elevator pitch
- 3-minute elevator pitch
- Investor pitch deck (PDF)
- Marketing brochures (Word)
- Pitch deck templates
- Pre-built proposal / charter / SOW templates

## XXVII. Pricing & SLA Tiers

- **Basic** — 99.5% uptime SLA
- **Standard** — 99.9% uptime SLA
- **Premium** — 99.95% uptime SLA
- Feature comparison across plans
- Subscription billing
- Setup fees structure

## XXVIII. API Surface

- REST / Swagger reference (consolidated)
- Mobile API (`/api/mobile/*` namespace)
- Authentication endpoints
- Customer / vehicle / job-card / inventory / invoice / report / schedule endpoints
- API examples and usage
- Webhook patterns
- Plugin / extension architecture (planned)

## XXIX. Data Model

- 290+ database tables
- Multi-tenant strategy (per-row `garageId`)
- Core entities: users · roles · garages · branches · customers · vehicles · appointments · job_cards · service_items · parts · suppliers · purchase_orders · invoices · payments · journal_entries · notifications · ai_chat_conversations · push_notification_tokens · tenant_branding · custom_reports · report_schedules · audit_logs
- Indexes and performance
- Drizzle ORM patterns

## XXX. Productivity & Power-User Features

- Quick Actions / Command Palette (Ctrl+K) — 19 named actions across Core / Smart / Portal categories
- Keyboard shortcuts (global + per-screen)
- Voice commands (technician hands-free)
- Multi-tab support
- Bulk operations
- Saved searches
- Custom dashboards

---

## How to use this catalogue

- **Content planning** — pick any heading; the material to write a chapter, video, or article on it is already in the masters.
- **Training curriculum** — sections X (Saudi), XI (mobile), XIII (roles), XX (training) form a ready-made onboarding spine.
- **Sales** — sections II (market), III (financials), XXVI (demo), XXVII (pricing) make a complete sales kit.
- **Engineering briefing** — sections IV (architecture), VI (modules), VIII (UI), X (integrations), XII (security), XXVIII (API), XXIX (data model) cover the technical surface.
- **Investor deck** — sections I, II, III, VII (AI accuracy stats), XXIV (CSAT/NPS), XXV (closure metrics) are the data points to lead with.
- **Compliance audit** — sections IX (Saudi compliance), XII (security), XXV (governance) are your evidence bundle.
- **Product / PM** — sections V (nav), VI (modules), XIV-XV (workflows), XXII (emerging tech) form the product roadmap surface.
