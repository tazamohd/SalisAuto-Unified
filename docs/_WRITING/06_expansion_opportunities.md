# Topic Expansion Opportunities — What More We Could Cover

_A discovery scan over the consolidated SalisAuto / SLIS-GMS documentation set. The 30 full topics in `_TOPIC_FULL/` cover the canonical surface; this document maps the **gaps, adjacent themes, and deeper dives** that the existing material can still support but which haven't been written up as standalone topics yet._

For each opportunity we list:
- **Why it matters** — the audience demand or strategic value
- **Sub-topics** — specific deliverables that could be written
- **Source material** — what's already in `_ORGANIZED/` that supports it
- **Suggested audience**
- **Priority** — High / Medium / Low for typical SaaS B2B selling into KSA

---

## Theme 1 — Saudi Regulatory Deep Dives (beyond ZATCA + VAT + Zakat)

The current `09_saudi_localization_and_compliance.md` covers ZATCA, VAT, Zakat and labour-law leave. Saudi compliance has many more specific regimes that buyers (especially enterprise / government) will ask about explicitly.

**Sub-topics worth writing as standalone full treatments:**
- **PDPL (Personal Data Protection Law)** — KSA's GDPR analogue. What data must be localized; consent flows; data subject rights (access, rectification, deletion, portability); 72-hour breach notification; the National Data Management Office (NDMO) requirements; how SalisAuto's auth + audit + RBAC layer maps to PDPL requirements.
- **Nitaqat (Saudization) compliance** — the bands (Platinum/Green/Yellow/Red), how SalisAuto's HR module tracks Saudi-national headcount, GOSI integration, Iqama vs national-ID distinctions, automatic Nitaqat-band calculation, hiring quota alerts.
- **NCA-ECC (National Cybersecurity Authority Essential Cybersecurity Controls)** — the 5-domain control framework (Cybersecurity Governance, Defence, Resilience, Third-Party, Industrial Control Systems). Mapping SalisAuto's current security posture to each control. Compliance evidence pack.
- **SDAIA (Saudi Data and AI Authority)** — AI ethics framework, AI system registration requirements (for high-risk AI), how SalisAuto's AI Service Advisor, Fraud Detection, and Neural Network Prediction would be classified.
- **Saudi Central Bank (SAMA) requirements** — for any garage that handles consumer financing, embedded BNPL, or insurance products through the platform.
- **Customs (Saudi Customs / FASAH)** — for the B2B Parts Network when parts cross borders.
- **MoCI (Ministry of Commerce) requirements** — CR registration, consumer protection regulations.
- **MoMRAH (Municipalities)** — operating-license linkage, environmental permit tracking.

**Source material in place:** `security_compliance/saudi_compliance_zatca_vat.md` (extended), `security_compliance/compliance_flows_and_guide.md`, `business/impact_and_governance.md` (mentions PDPL + ISO 27001 + IEEE 7000), `25_project_history_and_governance.md` (full topic file references SDAIA, PDPL, ISO 23894).

**Audience:** Enterprise prospects, government & semi-government accounts, compliance officers, legal teams.

**Priority:** **High** — these are the questions that decide enterprise deals in KSA.

---

## Theme 2 — Industry Vertical Plays

The platform is positioned as a horizontal garage ERP. The real GTM advantage often comes from vertical-specific playbooks. Each vertical has different workflows, regulators, and KPIs.

**Sub-topics:**
- **Fleet Management Vertical** — corporate fleet operators (Aramco, SABIC, government fleets, ride-hailing). Per-vehicle service contracts, SLA-tied response times, fleet-level dashboards, predictive maintenance at scale, route optimization integration.
- **Insurance Repair Vertical** — body shops that work with insurers (Tawuniya, Bupa, MEDGULF, AXA). Claim integration, parts-from-insurer workflows, paint-and-body specifics, vehicle damage assessment with insurer-required documentation.
- **EV (Electric Vehicle) Service Vertical** — battery diagnostics, high-voltage safety, charging infrastructure integration, OEM service contracts (Tesla, Lucid in KSA, BYD), specialized technician certifications.
- **Tire & Quick-Lube Vertical** — high-throughput / low-ticket workflow optimization, drive-through bay design, tire inventory turn analytics.
- **Specialty / Performance Vertical** — luxury & exotic (Ferrari, Lamborghini, Porsche), tuning & aftermarket performance shops.
- **Dealer Service Department Vertical** — OEM warranty integration, recall management, customer pay vs warranty pay accounting, OEM reporting.
- **Mobile Service / Roadside Vertical** — dispatch optimization, mobile-bay equipment, on-site invoicing.
- **Heavy Vehicle / Commercial Vertical** — trucks, buses, equipment; longer service intervals, larger parts, government contract specifics.

**Source material:** scattered references in `02_market_and_business_context.md` (5 segments), `06_modules_catalogue.md` (fleet management module exists at `/fleet-management`), `21_customer_experience_features.md` (mentions multi-location).

**Audience:** Sales reps targeting specific verticals, vertical-marketing copy, partner enablement.

**Priority:** **High** — vertical plays are the highest-yield sales conversations.

---

## Theme 3 — DevOps, Engineering Practices & Reliability

`23_operations_runbooks.md` covers deployment + monitoring + backup. The engineering practice surface around it is much larger.

**Sub-topics:**
- **CI/CD Pipeline** — branch strategy, automated test gates, build artefacts, deploy strategy (blue/green, canary, rolling), rollback procedures, secret management in CI.
- **Observability Architecture** — beyond CloudWatch: metrics taxonomy (RED, USE, golden signals), distributed tracing setup, structured logging conventions, log retention tiers, dashboards-as-code.
- **Database Performance & Operations** — query optimization patterns for the 290+ table schema, index maintenance, vacuum schedule, replication setup, read replicas for reporting, connection pooling, PgBouncer configuration.
- **Caching Strategy** — Redis layer architecture, cache invalidation patterns, CDN for static assets (Cloudfront), API-level caching, page-level caching.
- **Search Architecture** — full-text search engine choice (Postgres FTS, Meilisearch, Elasticsearch), faceted filter design, fuzzy matching for customer/vehicle/parts lookup.
- **Real-Time / Event-Driven Architecture** — the WebSocket layer in depth, event taxonomy, fan-out patterns, reconnection logic, presence/heartbeat.
- **API Versioning Strategy** — URI vs header versioning, deprecation policy, sunset timelines, client compatibility matrix.
- **Infrastructure as Code** — Terraform/Pulumi modules, environment parity, secrets rotation, drift detection.
- **Chaos Engineering** — game days, failure injection, blast-radius limiting.
- **SRE & On-Call** — rotation structure, runbook standards, post-mortem template, blameless culture, MTTR/MTTD targets.

**Source material:** `technical/architecture_and_tech_stack.md`, `technical/refactoring_and_technical_debt.md`, `operations/deployment_guide.md`, `operations/monitoring_and_logging.md`, `12_security_and_hardening.md` (full topic file mentions GuardDuty + CloudWatch + 5-phase incident response).

**Audience:** Engineering hires, technical due diligence, SRE/DevOps teams.

**Priority:** **Medium-High** — critical for the engineering-team brief and for technical credibility in DD.

---

## Theme 4 — AI/ML Operations & Governance

`07_ai_and_automation.md` covers what each AI feature does. AI Ops (the engineering and governance around running AI in production) is its own discipline.

**Sub-topics:**
- **Model Retraining Strategy** — data refresh cadence, fine-tuning vs full retraining, training/validation/test splits, A/B testing model versions in production, model registry.
- **Prompt Engineering for Production** — the system prompts behind the customer chatbot and service advisor, prompt versioning, prompt testing, prompt injection defenses, prompt cost optimization (token reduction).
- **LLM Cost Management** — per-feature token budgets, request batching, response caching, model tier selection (GPT-4o vs GPT-4o-mini vs custom), monthly OpenAI burn forecasting.
- **AI Bias Detection & Fairness** — testing methodology for the recommendation models, demographic parity in service advisor recommendations, audit logs for AI decisions.
- **AI Ethics Committee** — composition, review cadence, decision authority, escalation, public reporting.
- **Data Labeling & Annotation** — pipeline for technician-annotated images (damage assessment, QC photos), labelling tools, inter-annotator agreement.
- **AI Failure Modes & Fallbacks** — chatbot fallback to human, prediction confidence thresholds, manual override mechanics, "AI down" graceful degradation.
- **Vision 2030 + SDAIA Alignment** — how SalisAuto's AI portfolio supports KSA national AI strategy goals.
- **AI Roadmap** — next 12 months of AI features, build/buy decisions, partner ecosystem (Anthropic, Mistral, regional AI providers).

**Source material:** `product_features/ai_automation_and_workflows.md` (AI Data Privacy section), `07_ai_and_automation.md` (full topic — already mentions GDPR/Saudi data law/opt-out, accuracy benchmarks, model architecture), `25_project_history_and_governance.md` (AI Human-Rights Impact Assessment).

**Audience:** AI/ML engineers, AI ethics reviewers, regulators, executive AI strategy.

**Priority:** **High** — AI is the primary differentiator and increasingly the area regulators are interrogating.

---

## Theme 5 — Customer Lifecycle Marketing

`21_customer_experience_features.md` covers the in-product CX features. The acquisition → retention → advocacy lifecycle outside the product is its own playbook.

**Sub-topics:**
- **Acquisition Funnel** — top-of-funnel channels for KSA garages (Google Ads keyword strategy in Arabic + English, LinkedIn for fleet decision-makers, partnership with car dealers, presence at Riyadh Motor Show), MQL → SQL conversion benchmarks, demo-to-close cycle time.
- **Customer Onboarding Playbook** (vs role-based training) — Day 0, Week 1, Day 30, Day 60, Day 90 milestones for a NEW garage customer; success criteria; CSM touchpoints.
- **Retention & Renewal Playbook** — health scoring (usage, NPS, support tickets, payment history); risk segmentation; renewal QBR template; expansion-revenue moments.
- **Win-back / Churn Recovery** — exit interview process, win-back offer ladder, cooling-off period, reactivation campaign mechanics.
- **Customer Advocacy / NPS Promoter Program** — converting Gold/Platinum loyalty customers into testimonials, case studies, referral champions; referral bonus economics.
- **Reference Program** — paid vs unpaid references, reference call etiquette, reference quotas per customer per quarter.
- **Customer Advisory Board** — composition, cadence, agenda, deliverables, member rotation.

**Source material:** `21_customer_experience_features.md` (full topic — loyalty, referrals, sentiment, AI chatbot), `business/financials_and_gtm.md` (GTM section, partnership strategy), `business/market_audience_and_competition.md` (5 audience segments).

**Audience:** Marketing, Customer Success, Sales, Executive.

**Priority:** **Medium-High** — directly drives revenue retention and expansion.

---

## Theme 6 — Brand, Marketing & Communication Assets

The current `08_ui_ux_design_system.md` covers product UI. A separate marketing brand bible would be valuable.

**Sub-topics:**
- **Brand Voice & Tone Guide** — formal/conversational spectrum per audience (technicians informal, finance formal), Arabic vs English voice differences, do/don't examples.
- **Visual Asset Library** — logo variants (mono/colour/horizontal/stacked/icon-only), photo library guidelines (real Saudi garages, not stock), iconography (matching shadcn/Lucide), illustration style guide.
- **Email Template Library** — every transactional + promotional template (appointment confirmation, reminder, completion, invoice, payment received, follow-up, satisfaction survey, win-back, renewal notice). Both Arabic and English.
- **WhatsApp Template Library** — Meta-approved templates (since WhatsApp Business requires pre-approval), Arabic and English.
- **SMS Template Library** — with character-count optimization for SAR-cost efficiency on Twilio.
- **In-App Notification Copy** — micro-copy patterns for empty states, error states, success states, loading states; tone consistency.
- **Sales Collateral** — one-pagers per vertical, ROI calculator (Excel + web), comparison sheets vs competitors.
- **Press & PR Kit** — boilerplate, executive bios, founder photos, recent achievements, embargo guidelines.
- **Event Marketing Playbook** — Riyadh Motor Show, LEAP, Black Hat MEA, Money 20/20, presence design, lead-capture flow.
- **Social Media Playbook** — channel strategy (LinkedIn, X/Twitter, Instagram, YouTube), Arabic vs English content split, posting cadence, employee advocacy.
- **Content Marketing / Blog** — content pillars (KSA market analysis, garage operations tips, AI insights, customer stories), editorial calendar, SEO target keywords.

**Source material:** `08_ui_ux_design_system.md` (brand pillars, palette, typography), `03_financials_pricing_and_gtm.md` (marketing-communication section), brand-guidelines skill available.

**Audience:** Marketing team, PR agency, designers, content writers.

**Priority:** **High** if scaling marketing; **Medium** otherwise.

---

## Theme 7 — Partner & Channel Ecosystem

Currently the B2B Parts Network and supplier portal exist as features. The ecosystem strategy around them is its own surface.

**Sub-topics:**
- **B2B Parts Network Economics** — listing fees, transaction fees, supplier tiers (verified, certified, preferred), reputation scoring, dispute resolution, cross-border parts handling.
- **Technology Partner Program** — partner tiers (Foundation, Build, Drive), benefits per tier, certification requirements, co-marketing, technical resources.
- **Reseller / VAR Program** — sub-distribution rights, margin structure, lead-handoff rules, territorial exclusivity policy, channel conflict resolution.
- **Implementation Partner Network** — onboarding consultants who do paid implementations for new garages, certification & re-certification, performance scoring.
- **Affiliate / Referral Program** — for influencers (auto YouTubers/TikTokers in KSA), bloggers, accountants who refer their garage clients.
- **OEM Partnerships** — being a recommended ERP for Saudi-market OEMs (Toyota, Hyundai, Nissan, the local brands).
- **Insurance Partnerships** — embedded integration with Tawuniya, Bupa, MEDGULF for body-shop claim handling.
- **Financial Services Partnerships** — Tabby/Tamara for consumer financing on big-ticket repairs, embedded BNPL.

**Source material:** `business/financials_and_gtm.md` (B2B Partnership Strategy), `06_modules_catalogue.md` (Parts Network module), `10_integrations.md` (insurance + payment integrations).

**Audience:** Partnership/BD team, channel managers.

**Priority:** **Medium-High** — channel is a key scale lever beyond direct sales.

---

## Theme 8 — Multi-Country / International Expansion

KSA-first is correct, but the GCC → MENA expansion playbook is mentioned in passing. A full international playbook would be useful.

**Sub-topics:**
- **GCC Expansion Sequencing** — UAE, Kuwait, Qatar, Oman, Bahrain. Per-country regulatory differences, tax differences (UAE VAT 5%, Saudi 15%), local language coverage requirements, partnership-vs-direct entry decisions.
- **MENA Expansion** — Egypt, Jordan, Morocco, then sub-Saharan Africa. Currency challenges, payment-rail differences, market sizing.
- **Localization Engineering** — adding a new locale: i18n string extraction, translation workflow (vendor selection, in-context preview, glossary management), legal-doc translation, customer-facing template translation, date/number formatting per locale.
- **Multi-Currency Architecture** — currency storage strategy, FX-rate sourcing, multi-currency reporting, hedging considerations, currency-conversion at point-of-sale.
- **Country-Specific Compliance Roadmap** — per-country compliance matrix (e-invoicing where required, data-residency, labour-law variations).
- **In-Country Hosting Strategy** — when data-residency forces local cloud regions; AWS Bahrain region, GCP Saudi region.
- **Channel Strategy by Country** — direct vs partner vs JV per market; first-customer playbook per country.

**Source material:** `02_market_and_business_context.md` (Vision 2030, KSA + GCC mentions), `03_financials_pricing_and_gtm.md` (KSA + GCC 3-phase rollout), `09_saudi_localization_and_compliance.md` (sets the localization model).

**Audience:** Executive team, board, country managers, investors.

**Priority:** **Medium** — relevant once KSA traction is strong; ~12 month horizon.

---

## Theme 9 — HR Talent Strategy & People Operations

`17_hr_management.md` covers the HR product module. There's a separate "how we run our own people" topic — both for SalisAuto as a company and as guidance for customer garages.

**Sub-topics:**
- **Hiring Playbook** — sourcing channels for Saudi vs expat tech talent, interview rubrics per role (engineer, designer, sales, CSM), structured interviewing, debrief process.
- **Saudization Hiring Strategy** — meeting Nitaqat targets without sacrificing quality, partnerships with KSA universities (KFUPM, KAUST, KSU), graduate program design.
- **Performance Management Cycle** — review cadence (quarterly check-ins + annual), calibration sessions, performance improvement plans.
- **Career Ladder** — engineering levels (E1-E7), product levels, sales-track ladder, criteria per level, promotion process.
- **Compensation Philosophy** — pay bands, equity allocation, bonus structure, market benchmarking (Mercer/Radford KSA).
- **Mental Health & Wellbeing** — Employee Assistance Program, mental health days, manager training, KSA cultural sensitivity.
- **Diversity, Equity, Inclusion** — in the KSA context (gender mix, nationality mix in expat staff, age mix), measurable goals, programs.
- **Remote/Hybrid Policy** — given KSA's prevalence of in-office work, what hybrid looks like, when fully-remote is offered.
- **Onboarding for New Hires** — Day 1, Week 1, 30-60-90 plan templates.
- **Leadership Development** — manager training, succession planning, executive coaching.

**Source material:** `17_hr_management.md` (covers HR product module), `13_the_24_roles.md` (role catalogue), `25_project_history_and_governance.md` (team structure mentions).

**Audience:** Internal — Founders, People team, board (compensation committee).

**Priority:** **Medium** — useful as the company scales beyond ~30 people.

---

## Theme 10 — Risk Management Deep Dives (per category)

`25_project_history_and_governance.md` mentions a 5-category risk matrix. Each risk category deserves its own standalone treatment.

**Sub-topics (one full topic per risk category):**
- **Cybersecurity Risk** — threat model, attack surface inventory, top 10 risks (per OWASP + Saudi NCA), MITRE ATT&CK mapping, security KPIs, board reporting.
- **Financial Risk** — currency risk, customer concentration risk, AR aging, fraud risk, treasury management.
- **Operational Risk** — single-points-of-failure, key-person dependency, vendor concentration, third-party integration risk.
- **Reputational Risk** — social media monitoring, crisis communications plan, customer complaint escalation, regulatory disclosure obligations.
- **Compliance Risk** — regulatory change monitoring, lobbying/government-affairs strategy, audit calendar.
- **Strategic Risk** — competitor moves (AutoLeap KSA entry?), market shifts (KSA Vision 2030 mid-term changes), technology disruption (LLM commoditization).
- **AI / Model Risk** — model drift, model interpretability, regulatory AI risk (SDAIA), AI-specific cyber risk (prompt injection, training-data poisoning).
- **Third-Party / Vendor Risk** — supplier dependency mapping (OpenAI outage, Twilio outage, Stripe disruption), business continuity planning.

**Source material:** `business/impact_and_governance.md` (mentions risk categories), `25_project_history_and_governance.md` (5-category risk matrix detailed), `12_security_and_hardening.md` (cyber-specific).

**Audience:** Board / Audit Committee, CFO, CISO, internal audit.

**Priority:** **Medium-High** — required for any institutional investor or enterprise customer.

---

## Theme 11 — Audit & Compliance Playbooks (per standard)

Beyond the general compliance topic, each major standard SalisAuto is or could be certified against deserves an "audit prep" playbook.

**Sub-topics:**
- **Annual ZATCA Audit Prep** — evidence pack, sample-invoice generation, control narratives, common findings/remediations.
- **ISO 27001 Audit Prep** — Statement of Applicability, control evidence by Annex A control, internal-audit cycle, management-review meeting agenda.
- **ISO 9001 Audit Prep** — QMS document control, customer-feedback evidence, corrective-action tracking.
- **PCI DSS Audit Prep** — SAQ selection, cardholder data flow diagrams, scoping decisions, ASV scan evidence.
- **SOC 2 Audit Prep** — Trust Services Criteria mapping, evidence collection workflow, AICPA reporting standards.
- **GDPR/PDPL Audit Prep** — data-subject request fulfillment evidence, consent management evidence, DPIAs (Data Protection Impact Assessments).
- **Customer Security Questionnaire Library** — common B2B vendor security questionnaire answers (CSA CAIQ, SIG Lite, HECVAT), bank/insurer-specific questionnaires.

**Source material:** `12_security_and_hardening.md` (mentions ISO 27001, GDPR, CCPA, SOC 2), `25_project_history_and_governance.md` (standards alignment listed).

**Audience:** Compliance / Security teams, customer-success teams responding to RFPs.

**Priority:** **High** for enterprise sales; **Low** otherwise.

---

## Theme 12 — Disaster Recovery, BCP & Tabletop Exercises

`23_operations_runbooks.md` covers backup/recovery. The broader business continuity surface is its own topic.

**Sub-topics:**
- **Business Continuity Plan (BCP)** — full BCP document: critical processes list, RTO/RPO per process, key personnel matrix, communication tree, alternative work locations, regulatory notifications.
- **Disaster Recovery Runbooks** — per-scenario step-by-step: AWS region outage, database corruption, primary key-person unavailability, ransomware, accidental mass-delete.
- **Tabletop Exercise Scenarios** — quarterly exercise designs, facilitator scripts, scoring rubrics, post-exercise improvement tracking.
- **Crisis Communications Plan** — pre-approved holding statements (customer breach, service outage, regulatory enforcement, executive misconduct), escalation matrix, social media handling.
- **Insurance Coverage** — cyber insurance, errors & omissions, directors & officers, business interruption insurance — coverage analysis and recommended limits.

**Source material:** `operations/backup_and_recovery.md`, `12_security_and_hardening.md` (5-phase incident response), `25_project_history_and_governance.md` (governance section).

**Audience:** Executive team, board, COO, CISO, customer-success leads.

**Priority:** **Medium-High** — required by enterprise customers in their vendor risk reviews.

---

## Theme 13 — Hardware, Infrastructure & Workstation Specs

The platform runs on hardware. A specification + procurement playbook for the customer-side hardware is genuinely useful.

**Sub-topics:**
- **Recommended Workstation Specs** — for service-advisor PCs (Windows 11 specs, monitor size, peripherals), technician tablets (iPad vs ruggedized Android), kiosk hardware, barcode scanners, receipt printers, ZATCA-compliant POS hardware.
- **Network & Connectivity** — minimum bandwidth, WiFi coverage planning for service-bay environments, 4G/5G fallback.
- **Mobile Device Management (MDM)** — integration with company-managed devices, enrolment, BYOD policy.
- **Hardware Vendor Recommendations** — for KSA market — specific SKUs from Jarir, Extra, eXtra, B-tech, with pricing.
- **POS Hardware Integration** — receipt printers (Epson TM-T88, Star TSP143), cash drawers, barcode scanners (Honeywell, Zebra), card readers integrated with payment gateways.
- **IoT Sensor Catalogue** — temperature/humidity sensors for parts storage, equipment vibration sensors, energy monitoring, MQTT integration patterns.
- **Equipment Calibration & Maintenance** — connecting calibration schedules of diagnostic equipment (OBD scanners, alignment machines, lifts) to SalisAuto preventive maintenance module.

**Source material:** `10_integrations.md` (mentions OBD/Telematics, IoT MQTT, Digital Signage), `22_emerging_technologies.md` (Digital Signage, IoT).

**Audience:** IT teams, procurement, garage owners during onboarding.

**Priority:** **Medium** — high-value for the customer-success onboarding flow.

---

## Theme 14 — Process Excellence & Continuous Improvement

The platform supports operations; a separate playbook on running excellent garage operations using the platform would differentiate.

**Sub-topics:**
- **Six Sigma in Automotive Service** — DMAIC applied to job-card cycle time reduction, defect (rework) elimination, parts-shortage prevention.
- **Lean Workshop Design** — bay layout optimization, 5S in the service bay, kanban for parts replenishment.
- **Kaizen Events** — facilitator guide, suggested topics (first-time-fix rate, customer wait time, technician utilization, parts turn).
- **Service-Menu Engineering** — high-margin/high-volume vs low-margin services, recommended pricing based on competitor benchmarking, bundle design.
- **Upsell & Cross-Sell Scripts** — proven scripts for service advisors (in Arabic and English), trigger-based recommendations.
- **First-Time-Fix Rate Optimization** — diagnostic best practices, technician knowledge sharing, vendor consultation patterns.
- **Customer Recovery Playbook** — complaint triage, recovery offers, manager escalation, retention save attempts.
- **Service Warranty Management** — workmanship warranty terms, claim handling, warranty-cost tracking.
- **Energy & Waste Management** — environmental KPIs, waste oil disposal compliance, energy-efficiency benchmarking.

**Source material:** `15_core_service_operations_workflows.md`, `21_customer_experience_features.md`, `18_reporting_and_bi.md` (KPI framework).

**Audience:** Garage owners/operators, customer success consultants.

**Priority:** **Medium-High** — drives renewal + expansion via operational outcomes.

---

## Theme 15 — Documentation & Knowledge Management Practices

A meta-topic: how the documentation itself is maintained. Now that we have a clean tree, what's the discipline for keeping it that way?

**Sub-topics:**
- **Documentation-as-Code** — using git for versioning, PR review for content changes, link-checking CI, broken-link automation.
- **Docs Style Guide** — voice, tone, structure, terminology (the platform's official glossary), how to write a runbook, how to write an API reference, how to write a how-to vs concept doc (Diátaxis framework).
- **API Documentation Philosophy** — OpenAPI/Swagger as source of truth, generated reference + handwritten guides, code samples in 4 languages.
- **Internal Wiki vs Public Docs** — what stays internal, what's customer-facing, what's developer-facing.
- **Documentation Metrics** — page views, search queries, "was this helpful" scores, time-to-first-byte for support tickets resolved by docs.
- **Translation & Localization of Docs** — Arabic technical translation challenges, glossary management, in-context translation tools.
- **AI-Assisted Docs** — using Claude/GPT for docs maintenance, draft generation, freshness checks, gap detection.
- **Documentation Maturity Model** — Level 0 (none) → Level 5 (docs drive product); current state assessment, target state.

**Source material:** the consolidation history itself in `_REPORTS/`, the doc-coauthoring skill available, `00_INDEX.md` evolution.

**Audience:** Internal — engineering, technical writing, support teams.

**Priority:** **Medium** — critical for long-term scalability of the documentation set.

---

## Theme 16 — Specific User Journeys (cinematic detail)

`14_user_workflows_and_scenarios.md` covers named scenarios. A few specific journeys deserve cinema-quality, day-in-the-life treatment.

**Sub-topics:**
- **First-30-Days Customer Journey** — a brand-new garage signs up; what happens hour-by-hour, day-by-day; what success looks like at day 30.
- **A Day in the Life of a Service Advisor** — 8 AM to 6 PM walk-through of every system interaction.
- **A Day in the Life of a Technician** — including the mobile-app interactions, voice commands, parts requests.
- **The Power-User Journey** — how an experienced garage manager navigates SalisAuto in 2× efficiency vs new users.
- **The Reluctant-User Journey** — handling a technician who resists adopting the mobile app; change management techniques.
- **The Crisis Journey** — what happens when a customer's car catches fire in the bay; how SalisAuto's safety + compliance + customer comms work end-to-end.
- **The Long-Term Customer Journey** — year 1, year 3, year 5 — how the relationship evolves.
- **The Expansion Journey** — single-garage customer adding a second branch; what changes in the system, in workflows, in their CSM relationship.

**Source material:** `14_user_workflows_and_scenarios.md`, `21_customer_experience_features.md`, `26_sales_and_demo_materials.md`.

**Audience:** Sales (storytelling), marketing (case studies), product (validation), training (empathy building).

**Priority:** **Medium** — high marketing value, lower for product/engineering.

---

## Theme 17 — Founder & Executive Surface

For investor decks, board materials, founder interviews, the executive narrative dimension.

**Sub-topics:**
- **Origin Story** — why SalisAuto exists, the founder's "why now in Saudi", the founding-team formation, key early customers.
- **Strategic Bets & Decisions** — the major decisions (microservices → monolith, Replit hosting, GPT-4o adoption, vertical KSA-first), why each was made, what alternatives were considered.
- **Founder Operating Principles** — how decisions are made, meeting rhythm, communication channels, board-management discipline.
- **5-Year Vision** — where SalisAuto wants to be by 2030, $ARR target, customer count, geographic coverage, market position.
- **Defensibility / Moats** — data network effects, ZATCA-specific compliance moat, switching costs, integration ecosystem.
- **Capital Strategy** — funding raised to date, runway, next milestone-to-raise mapping, dilution discipline.
- **Exit Optionality** — strategic acquirers (Saudi conglomerates, regional SaaS aggregators, global garage-management consolidators), IPO viability (Tadawul, Nomu), continuation as a long-term independent.

**Source material:** `01_product_identity_and_vision.md`, `02_market_and_business_context.md`, `03_financials_pricing_and_gtm.md`, `25_project_history_and_governance.md`.

**Audience:** Investors, board, executive team, founder-led PR.

**Priority:** **High** for fundraising cycles; **Medium** otherwise.

---

## Quick reference — Which expansions to prioritise

If you can write only **5 more full topics**, the recommendation is:

1. **PDPL & NCA-ECC Compliance Deep Dive** — unlocks enterprise + government deals.
2. **Fleet Management Vertical Playbook** — highest-value GTM angle.
3. **AI/ML Operations & Governance** — investor + regulator + customer questions all converge here.
4. **Email/SMS/WhatsApp Template Library** — immediate operational utility for every customer onboarding.
5. **Customer Lifecycle Marketing Playbook** — drives renewal + expansion revenue.

If you can write **10 more**, add:

6. **DevOps, CI/CD & Observability**
7. **Risk Management — Cybersecurity Risk** (and one more risk category if Tier-1 customers ask)
8. **GCC Expansion Playbook**
9. **Customer Onboarding Day-by-Day Playbook** (first 30 days)
10. **Hardware & POS Specifications Guide**

If you can write **15 more**, add:

11. **Insurance Repair Vertical Playbook**
12. **EV Service Vertical Playbook**
13. **Six Sigma in Automotive Service**
14. **Brand Voice & Tone Guide + Visual Asset Library**
15. **Disaster Recovery Runbooks & Tabletop Exercises**

---

## Catalogue summary

| Theme | Sub-topics | Source ready? | Priority |
|---|---:|:---:|:---|
| 1. Saudi Regulatory Deep Dives | 8 | ✅ partial | **High** |
| 2. Industry Vertical Plays | 8 | ✅ scattered | **High** |
| 3. DevOps & Engineering Practices | 10 | ✅ scattered | **Medium-High** |
| 4. AI/ML Ops & Governance | 9 | ✅ partial | **High** |
| 5. Customer Lifecycle Marketing | 7 | ✅ partial | **Medium-High** |
| 6. Brand, Marketing & Comms Assets | 11 | ⚠️ requires creation | **High** if scaling |
| 7. Partner & Channel Ecosystem | 8 | ✅ partial | **Medium-High** |
| 8. Multi-Country Expansion | 7 | ✅ basic | **Medium** |
| 9. HR Talent Strategy | 10 | ⚠️ minimal | **Medium** |
| 10. Risk Management Deep Dives | 8 | ✅ partial | **Medium-High** |
| 11. Audit & Compliance Playbooks | 7 | ✅ partial | **High** for enterprise |
| 12. DR/BCP/Tabletop | 5 | ✅ partial | **Medium-High** |
| 13. Hardware & Infrastructure | 7 | ⚠️ minimal | **Medium** |
| 14. Process Excellence | 9 | ✅ scattered | **Medium-High** |
| 15. Documentation & KM | 8 | ✅ available | **Medium** |
| 16. Specific User Journeys | 8 | ✅ inferred | **Medium** |
| 17. Founder & Executive Surface | 7 | ✅ partial | **High** for raises |
| **TOTAL potential sub-topics** | **127** | | |

127 additional standalone deliverables could be written from what's already in `_ORGANIZED/`, plus a handful that would require modest original work.

The 30 topics in `_TOPIC_FULL/` cover the canonical foundation. These 127 would build the long tail — increasingly specific, increasingly audience-targeted, increasingly differentiated.
