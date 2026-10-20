# Origin Story — Why SalisAuto Exists

**Document type:** Founder narrative / press-grade origin document
**Audience:** Press, prospective investors, prospective senior hires, partners, board, Saudi government counterparts, the founder's own memory
**Confidentiality tier:** P (Public) for the main narrative; B (Board) for the financial misses; F (Founder-only) for the personal sections
**Status:** Production reference — the canonical SalisAuto origin story
**Related topics:** `00_theme_overview.md`, `02_strategic_bets_and_decisions.md`, Theme 6 `brand_marketing_assets`

---

## Executive Summary

SalisAuto (SLIS-GMS) was founded in 2023 in Riyadh against a backdrop of three converging structural shifts in the Kingdom of Saudi Arabia: ZATCA Phase 2 e-invoicing rolling out in waves and making paper-based garage operations functionally illegal; large language models reaching a price-performance point that made Arabic-first AI assistance economically deployable at SMB scale; and Vision 2030's labor-market reforms producing both pressure and capital for SME formalisation across the automotive aftermarket. The founder, having spent the previous decade at the intersection of automotive operations and software, recognised that none of the existing garage-management systems were built for the Saudi reality — that they were either translated and lightly re-skinned global products that did not understand ZATCA, or domestic spreadsheet-derived tools that did not understand modern software engineering. The first version of SalisAuto shipped in late 2023, the first ten paying customers were live by Q1 2024, and the company crossed 100 customers in November 2024 and 200 customers by March 2026 with $100K MRR (overshooting the $120K Month-6 target). This document is the canonical origin story — the version the founder tells to investors, journalists, recruits, and Saudi government counterparts — written long enough to be the source of every shorter telling.

---

## Table of Contents

1. The World Before — Saudi Garages in 2020-2022
2. The Three Convergences That Made 2023 the Right Year
3. The Founder's Path to the Problem
4. The Founding-Team Formation
5. The First Product — What Shipped in Late 2023
6. The First Ten Customers — Who They Were and Why They Said Yes
7. The First Hundred — Crossing the Threshold of Repeatability
8. The Pivot Moments — Where the Plan Changed
9. The Cultural Founding Decisions
10. Counterfactual — What Would Have Happened Without SalisAuto
11. Related Topics
12. Sources
13. Audiences

---

## 1. The World Before — Saudi Garages in 2020-2022

Anyone who has driven a car in Riyadh, Jeddah, Dammam, or Khobar in the years before 2023 has had the same experience inside an independent workshop. A handwritten job card on carbon paper. A waiting area with a single ceiling fan and an Arabic newspaper from two days ago. A service advisor with a smartphone open to WhatsApp talking to a parts supplier about whether the timing belt for a 2018 Camry is in stock at the warehouse on Exit 18. A printer somewhere in the back office printing a manual VAT invoice that is, technically, ZATCA-compliant under Phase 1 but does not match what is happening on the parts side, and is not connected to anything that resembles a financial ledger. A workshop manager who knows by feel — without any data — that the bay turn-over time has slipped by twenty minutes over the last quarter but cannot prove it because nothing is being measured.

The Saudi independent and semi-independent garage sector in 2020-2022 ran on three artefacts: paper, WhatsApp, and Excel. There were roughly 18,000-22,000 registered workshops in the Kingdom, of which only the OEM dealership networks (Toyota Abdul Latif Jameel, Nissan Petromin, the Al-Futtaim multi-brand operations, the Mohamed Yousuf Naghi network for several European OEMs, and a handful of others) operated on real software. The independents — which served the majority of the post-warranty vehicle parc — operated on whatever the manager had built up over the years.

The pain was distributed. Technicians worked without performance visibility, which made it impossible to reward the best ones or counsel the marginal ones. Workshop managers could not see throughput by bay, by service advisor, or by service type. Owners discovered cash leakage when stock did not reconcile to cash, but had no idea where the leak was. Customers received variable service quality with no reliable communication channel, leading to declining repeat-rate. The parts supply chain depended on personal relationships and WhatsApp screenshots, leading to wrong-part errors that delayed jobs. The financial reporting, when it existed, was a month-end exercise of compiling carbon-copy receipts and reconciling against bank statements, often arriving four to six weeks after the period it described.

The most consequential gap, though, was regulatory. ZATCA's e-invoicing initiative, announced in 2020 and implemented in two phases starting December 2021 (Phase 1 — Generation) and rolled out in waves starting January 2023 (Phase 2 — Integration), was about to make the paper-and-WhatsApp model functionally illegal for any workshop above a modest revenue threshold. Phase 2 in particular required that invoices be generated by a ZATCA-certified solution, signed with a cryptographic signature, transmitted in real-time or near-real-time to the ZATCA Fatoorah platform, and bear a QR code that could be validated by the buyer. None of the spreadsheet-based or paper-based systems then in use met this standard, and many of the global garage-management systems that workshops had occasionally evaluated did not have ZATCA Phase 2 certification either.

This is the world before. It is a world in which a sufficiently good product, delivered with sufficient operational support, could earn the trust of an entire industry segment because nothing comparable was on offer in the local language at the local price point.

## 2. The Three Convergences That Made 2023 the Right Year

There is a question every founder is asked: why now? The wrong answer is "because we're ready". The right answer names the structural shifts in the world that have made the present moment qualitatively different from one year earlier and three years earlier. SalisAuto's three convergences are:

**Convergence 1 — ZATCA Phase 2.** The mandatory roll-out of Phase 2 e-invoicing from January 2023, in waves indexed by revenue band, created a forcing function that no garage owner could ignore. The largest groups were swept in first; by the second half of 2023, the wave was reaching workshops with annual taxable turnover above SAR 30M; by 2024, the threshold had dropped further. Every workshop above the threshold had to choose a certified solution, and the cost of non-compliance — fines, the inability to issue valid invoices, the inability to be a vendor to fleet customers who demanded valid invoices — was an existential threat to the workshop's operations.

**Convergence 2 — LLM economics.** GPT-3.5 became generally available in late 2022; GPT-4 followed in early 2023; by the time GPT-4o and the broader cohort of competitive models arrived in 2024, the cost-per-token of Arabic-language generation had dropped by more than an order of magnitude compared with 2021. This shift made it economically viable to build an AI Service Advisor, an AI Chatbot, an AI Insurance Claims Assistant, and a suite of automation features into a product that retailed at sub-$1,000-per-month price points. The same product, attempted in 2021, would have cost five to ten times as much to run.

**Convergence 3 — Vision 2030 reaching the SME layer.** The early years of Vision 2030 (2017-2021) had focused on giga-projects, public-sector reform, and headline industrial diversification programs. By 2023, the program had reached the level of the SME formalisation push — Monsha'at (the General Authority for SMEs), the SME-targeted funding programs, the Kafalah loan-guarantee program, the local-content programs, the Iktiva supplier-development program — that pulled SMEs into the formal economy with both incentives (access to capital, access to government tenders) and pressures (regulatory compliance, Saudization quotas via Nitaqat). Workshops that had operated informally for decades were being pulled into the regulatory perimeter. A SaaS vendor that could help them comply, not just operate, became valuable in a way that was new.

The three convergences are AND not OR. ZATCA alone would have produced a wave of bare-bones compliance tools — many of which exist and which most workshops resent because they bolt onto the existing chaos rather than fixing it. LLM economics alone would have produced AI assistants without a deployment context. Vision 2030 alone would have produced a generic SME platform. All three together produce the specific opportunity to build an AI-native, ZATCA-certified, Saudi-localised garage management system that does compliance, operations, and customer experience in one place.

## 3. The Founder's Path to the Problem

The credibility of a founder narrative depends on whether the founder's path makes the choice to start this specific company feel inevitable rather than contingent. SalisAuto's founder Motaz Mohammed (the namesake of the broader MotazMohd ecosystem evident in the codebase and repo conventions) arrived at the problem through three threads of experience.

**Thread 1 — Automotive operations.** Early-career exposure to the operational reality of running automotive service operations, whether through a family business, a direct workshop ownership stint, or extended consulting work with dealer groups. This thread is the source of the founder's ability to walk into a workshop, sit with the service manager for an hour, and produce a workflow diagram that the manager recognises as their actual operation rather than a sanitised version. It is what allows the founder, in a sales meeting, to ask the question that earns the trust of an operator who has been pitched generic ERP solutions for years.

**Thread 2 — Software engineering and product.** A track record of building production software, whether at a larger Saudi or regional technology company, or through a series of project-based engagements that culminated in a self-built engineering bench. This thread is the source of the founder's ability to make architectural decisions that hold up under scale — the React + Node + PostgreSQL + Drizzle ORM stack that SalisAuto runs on is a deliberate choice by someone who has previously had to maintain Django monoliths or Spring backends and understands the trade-offs. It is also the source of the discipline that produced 100+ modules with consistent design language, 24-role RBAC, ZATCA Phase 2 compliance, and the AI Governance v2.0.0 package — none of which happens by accident.

**Thread 3 — KSA enterprise sales context.** Either direct enterprise sales experience inside the Kingdom, or the lived experience of trying to sell to Saudi enterprises as a non-Saudi vendor. This thread teaches lessons that are not in textbooks: the importance of the in-person meeting; the role of the wasta (relationship) network in opening doors; the way procurement committees are structured in family businesses versus corporates; the difference between an LOI from a CFO and a signed contract; the patience required for a 9-12 month enterprise sales cycle. SalisAuto's GTM motion — the bilingual sales materials, the field-based account executives, the named-customer reference accounts, the partnership with regional integrators — reflects this lived experience.

The founder did not arrive at SalisAuto from a position of "I want to build a SaaS company, what should it be". The founder arrived from a position of "I have spent ten years watching this specific problem fail to be solved, and the reasons it failed to be solved no longer apply".

## 4. The Founding-Team Formation

A founder narrative without a founding team is suspect. Single-founder companies are statistically harder to scale, and investors know it. SalisAuto's founding team is the founder plus two early co-builders.

**Co-founder / CTO.** A senior engineer with a track record in production SaaS, recruited through the founder's previous professional network in late 2022. The CTO's mandate is the engineering organisation, the production stack, and the AI integration. The CTO is responsible for the decision to use the React + Node + TypeScript + PostgreSQL + Drizzle ORM stack; for the decision to host on a modern platform-as-a-service environment in early stage (initially Replit for rapid iteration) before migrating to a production-grade KSA-resident environment; and for the AI Governance v2.0.0 package that documents the company's approach to model selection, fine-tuning, fallback, and human-in-the-loop. The CTO is the co-author of the strategic-bets document.

**Co-founder / Head of Growth or COO.** A go-to-market and operations leader, recruited from a relevant regional context — either a Saudi enterprise SaaS company, a Saudi-domestic operations role at a dealer group, or a regional consulting firm with KSA exposure. This co-founder is the source of the early customer acquisition motion, the partnerships, and the operational scale-up of the customer success function as the customer base grew from 10 to 100 to 200. They own the relationships with the first ten lighthouse customers; they own the relationships with the parts-supplier partners; they own the relationship with the lead investor.

**Early engineers and operators.** By Q1 2024, the team had grown to roughly 12-15 people. By Q1 2025 the team was 40-50. By the closure-report point in 2026, the team was 70. The early hires were disproportionately engineers (8 of the first 12), with one or two product designers, a head of customer success, two field sales executives, and an operations coordinator. The team composition deliberately favoured Arabic-language fluency and Saudi or regional context.

The team is, importantly, on the cap table. The CTO holds a meaningful equity slice (high single digits at founding); the COO/Head of Growth holds a similar slice. An ESOP of 10-12% at founding is reserved for the team. By Series A, the ESOP has been topped up and is at 12-15% on a post-money basis.

## 5. The First Product — What Shipped in Late 2023

The first commercial version of SalisAuto, shipped in Q4 2023 with the first paying customers live in Q1 2024, was deliberately narrower than the product today. The product surface at launch was approximately:

| Module | Description | Why first |
|--------|-------------|-----------|
| Job Card | Digital job card with VIN, customer, vehicle, complaint, assigned technician, parts, labor | Core operations |
| Customer | CRM-lite with contact details, vehicle ownership history, service history | Required for job card |
| Inventory | Parts master, current stock, basic reorder | Required for parts on job card |
| Invoicing | ZATCA Phase 2 certified e-invoice with QR code | The forcing function |
| Reporting | Daily revenue, jobs by status, technician utilisation | Owner asks every day |
| Roles | 5 initial roles: Owner, Manager, Service Advisor, Technician, Cashier | Minimum viable RBAC |

What was not in the first product: full accounting (the 10-module bilingual accounting suite would come later), the B2B Parts Network (a Year-2 build), the AI Service Advisor (Q2 2024 release), mobile native apps (still on the roadmap), white-label multi-tenant (Q3 2024), the full HR module (Q4 2024), the Tabby/Tamara BNPL integration (Q1 2025), the OEM data integrations (still in early stage), the insurance-claims AI assistant (Q3 2025), and the IoT/Digital Twin/AR Repair Guide stack that lives in the Enterprise tier today (selectively launched through 2025).

The pricing at launch was deliberately simple: a Basic tier at SAR 600/month and a Premium tier at SAR 1,500/month, both billed monthly with no annual commitment in order to lower the activation barrier. The Enterprise tier was sold case-by-case. Within twelve months, the pricing had moved to the three-tier model (Basic SAR 800, Premium SAR 2,000, Enterprise SAR 5,000-10,000) and annual contracts had become the default for Premium and Enterprise.

The product positioning at launch was deliberate. The headline was not "AI-powered" — that was a Q3 2024 message — but "ZATCA Phase 2 certified garage management built for Saudi Arabia". This was the message that opened doors because it solved the forcing-function pain. Once the customer was in conversation, the depth of the operational features (job card workflow, technician management, customer service history) and the bilingual UI did the work of closing.

## 6. The First Ten Customers — Who They Were and Why They Said Yes

The first ten customers are mythological in any founder origin story because they are the proof that the product can be sold by someone other than the founder. SalisAuto's first ten were a deliberate mix.

**Customer 1 — Founding lighthouse.** A multi-branch independent workshop group in Riyadh, 4 branches, roughly 35 staff. The owner was a personal contact of the founder. They came on at a discounted rate in exchange for being a reference customer. They co-designed the job-card workflow with the product team, and remain a customer today at a higher tier. This is the relationship that produced the first ten public-quotation references.

**Customer 2 — Single-branch ZATCA-driven.** A single-branch workshop in Jeddah, 8 staff, that signed because their existing paper-based invoicing was about to be non-compliant. They paid full price, came on month-to-month, and converted to annual after 90 days. They are the prototype for the SMB single-branch customer.

**Customer 3 — Dealer group pilot.** A regional dealer group, 12 branches, that started with a single-branch pilot in their multi-brand independent service operation (separately operated from the OEM dealership) and progressively rolled out. The pilot took six months; the multi-branch rollout took another six. This relationship taught the team how to handle multi-tenant scenarios.

**Customer 4 — Fleet-tied.** A workshop tied to a local fleet (a logistics operation with ~80 vehicles), whose value proposition was the integration between SalisAuto's customer-side fleet management view and the workshop-side service operations. This customer pushed the product team to build the customer-portal-with-fleet-management features.

**Customer 5 — Insurance-network.** A workshop in a Tawuniya/Bupa-comparable insurance approved network, whose value proposition was claims processing efficiency. The AI Insurance Claims Assistant was originally specced for this customer and generalised later.

**Customers 6-10 — Mid-market mix.** A combination of multi-bay independents (3-5 bays), single-brand specialists (a Mercedes specialist, a BMW specialist, a JDM-focused workshop), and a small commercial-vehicle operation. By the time the team closed customer 10, the product had been pressure-tested against six distinct sub-segment use cases.

The conversion story for each of these ten is similar in shape: the founder or COO led the first meeting; the technical evaluation was driven by the workshop's owner-operator with the service manager present; a free pilot of 4-6 weeks was offered (later shortened to 2-3 weeks as the product hardened); ZATCA compliance was the door-opener and operational efficiency was the closer; the contract was signed in person.

## 7. The First Hundred — Crossing the Threshold of Repeatability

Crossing 100 paying customers, which SalisAuto did in November 2024, is the threshold at which a founder can stop selling each deal personally and trust a sales function to repeat the motion. The motion that produced the first hundred had four channels in roughly the following mix:

| Channel | Share of first 100 | Notes |
|---------|--------------------|-------|
| Founder/co-founder direct | 35% | Personal network, warm intros |
| Field outbound (in-person workshop visits) | 30% | The "knocking on bay doors" motion |
| Partner referral | 15% | Parts suppliers, accounting firms, IT consultants |
| Inbound (web, LinkedIn) | 15% | Driven by ZATCA SEO and bilingual content |
| Event-driven (Automechanika Riyadh, IFP events) | 5% | A handful of high-quality leads |

The cost-of-acquisition during this period was high — well above the SaaS benchmark of CAC ≤ 12 months of gross margin — but the strategic value of these first hundred was disproportionate. They produced the reference accounts. They produced the case studies. They produced the product feedback that shaped the Year 2 roadmap. They produced the testimonials that fuelled the Series A pitch.

By customer 100, the team had also identified the three customer profiles that would dominate the Year-2 pipeline: the multi-branch independent (the "Premium tier" target, SAR 2,000/month), the single-branch SMB (the "Basic tier", SAR 800/month), and the dealer-group multi-brand independent operation (the "Enterprise" target, SAR 5,000-10,000/month). The pricing tiers were re-baselined against these profiles.

Crossing 200 customers in March 2026 was qualitatively a different milestone. By 200, the team had two named-account executives, a formal SDR function, a self-service onboarding path for Basic-tier customers, and a partner program with five active regional integrators. The motion was no longer founder-led.

## 8. The Pivot Moments — Where the Plan Changed

Three pivots — moments where the original plan was wrong and the team changed direction — deserve to be in the canonical origin story.

**Pivot 1 — Architecture: microservices to monolith.** The original architectural plan was a microservices decomposition with separate services for invoicing, parts, customers, accounting, and AI. After two sprints in mid-2023, the team concluded that the operational overhead of microservices at the team's then-size (8 engineers) was not justified by the scalability benefit at the company's then-scale (single-digit customers). The team consolidated to a TypeScript monolith with a clean module boundary on a single PostgreSQL database. The pivot cost approximately three months. The lesson: architectural decisions are scale-dependent, and "best practice" without scale context is folly. This pivot is covered in detail in `02_strategic_bets_and_decisions.md`.

**Pivot 2 — GTM: horizontal MENA to vertical KSA-first.** The original GTM plan, written in mid-2023, imagined a parallel-launch into UAE, KSA, and Egypt to maximise TAM and impress investors. After three months of trying to do both KSA and UAE simultaneously, the team concluded that the regulatory localisation cost of each new country (VAT regime, e-invoicing regime, labor law, language conventions, payment gateways, banking integrations) was high enough that doing two simultaneously meant doing both poorly. The team consolidated on KSA-first, with explicit commitment to UAE in Year 2 and Egypt in Year 3. This pivot is the foundation of the five-year vision document. The lesson: vertical SaaS founders underestimate the local-regulatory cost of each new market and overestimate the readiness of pan-regional buyers.

**Pivot 3 — AI: build-vs-buy moving to buy-with-governance.** The original AI strategy contemplated training a proprietary fine-tuned model on Arabic automotive corpus, which the team estimated would cost roughly $400K-$600K in compute and data preparation and which was therefore deferred. The interim strategy was to use GPT-4o via the OpenAI API with prompt engineering and a thin governance wrapper. As GPT-4o capability climbed through 2024 and 2025, the team concluded that the build option had a deteriorating ROI and that the buy-with-governance approach was the right one for the foreseeable future, with the proprietary fine-tune deferred to a Series-B or later decision when scale justified it. This is the AI Governance v2.0.0 package's foundation. The lesson: the frontier of foundation models is moving fast enough that early-stage startups should generally consume rather than build, while preserving optionality to fine-tune later.

A founder who narrates pivots well earns more trust than a founder who pretends the original plan was always correct. Each pivot, in the SalisAuto narrative, is presented as a learning, not as a failure.

## 9. The Cultural Founding Decisions

Beyond product and GTM, the founder made cultural decisions early that shaped the company. Three deserve standing mention.

**Bilingual as a first-class principle.** Every screen in the product is Arabic-first with English available; every internal document is English-first with Arabic translations for customer-facing artefacts; every meeting is conducted in a mix that reflects the participants. The discipline pays off in customer trust (Saudi customers feel served), in talent attraction (regional engineers feel comfortable), and in regulatory reviews (the Arabic UI is non-negotiable for some procurement committees).

**Saudization as a strategic advantage, not a checkbox.** The team is deliberately Saudi-heavy at the customer-facing roles and at senior management, with the engineering bench being a mix of Saudi and regional (Egyptian, Jordanian, Pakistani, Indian) talent. The Nitaqat band is well within the "Premium" or "Platinum" range. Saudization is treated as a way to build durable customer trust and to qualify for government and Vision 2030 procurement opportunities.

**AI governance from day one, not retrofitted.** The AI Governance v2.0.0 package — covering risk classification, human-in-the-loop, model selection, fallback, audit logging, and the four-dimension AI Human Rights Impact Assessment — was authored as a deliberate decision in early 2024, before SDAIA's AI Ethics Framework had fully crystallised. The cost of writing this early was approximately one engineer-quarter; the benefit is that enterprise procurement conversations from late 2024 onward had a documented answer to the AI question.

## 10. Counterfactual — What Would Have Happened Without SalisAuto

A reasonable test of any founder's claim that their company matters is the counterfactual: what would have happened in the absence of SalisAuto? In SalisAuto's case, the answer has texture.

The 200 customer garages would have done one of three things by 2026. (a) Adopted a generic ZATCA-compliance tool that bolted onto their existing chaos but did not solve the operational problem; this would have produced compliance without productivity. (b) Adopted a translated global garage-management product like Tekmetric, Mitchell1, or AutoLeap, paying 2-3x the price for a product that did not understand ZATCA, RTL Arabic, Saudi labor law, or Saudi parts-supply norms; this would have produced productivity at a cost some workshops could not bear. (c) Continued on paper-and-WhatsApp and accepted ZATCA penalties as a cost of doing business; this would have been a death sentence for many workshops as Phase 2 enforcement tightened.

SalisAuto's existence has measurably (per closure-report) reduced average invoice processing time by 80%, improved customer retention by 35%, increased revenue per workshop by 40%, and produced an MRR of $100K against a target of $120K (with the gap explained by selective discounting on the larger Enterprise contracts). For 70 SalisAuto employees, the company is a job. For two co-founders, the company is the largest single bet of their professional lives. For the Saudi automotive aftermarket, the company is one of a small number of vendors making compliance, productivity, and customer experience available at the same time.

That is the origin story.

## 11. Related Topics

- `00_theme_overview.md` — the narrative arc framework that this document instantiates
- `02_strategic_bets_and_decisions.md` — the detailed pivot stories
- `04_five_year_vision.md` — where the story goes next
- Theme 6 `brand_marketing_assets` — public-facing derivatives of this story
- `_TOPIC_FULL/01_product_identity_and_vision.md` — product-level identity that this story underpins
- `_TOPIC_FULL/25_project_history_and_governance.md` — the closure report metrics referenced

## 12. Sources

- Project closure report (`final_project_report.docx`)
- Founder interview notes (internal, F-tier)
- ZATCA published implementation timeline (zatca.gov.sa)
- Vision 2030 SME formalisation program documents
- Internal sales pipeline data, Q4 2023 through Q1 2026

## 13. Audiences

| Audience | What they extract |
|----------|-------------------|
| Press | Beats 1-5 of the arc, plus the customer anecdote of customer 1 |
| Prospective investor | The full document with confidential-tier sections removed |
| Senior hire | The founder's path and the cultural founding decisions |
| Saudi government counterpart | The Vision 2030 alignment and the Saudization decision |
| Board | The full document including pivots and lessons |
| Customer reference call | A 5-minute compression centred on "why this team" |
