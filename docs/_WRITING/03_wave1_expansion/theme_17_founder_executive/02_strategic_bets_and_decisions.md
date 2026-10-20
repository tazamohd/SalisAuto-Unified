# Strategic Bets & Decisions — The Major Choices

**Document type:** Decision record / founder retrospective / investor data-room asset
**Audience:** Founder, CTO, board, lead investors, prospective Series-B partners, senior engineering hires evaluating the company, prospective acquirer technical-DD teams
**Confidentiality tier:** I (Investor) baseline; B (Board) for the failure anecdotes
**Status:** Production reference — canonical decision log for SalisAuto strategic bets through Q1 2026
**Related topics:** `01_origin_story.md`, `04_five_year_vision.md`, Theme 3 `devops_engineering`, Theme 4 `aiml_ops_governance`

---

## Executive Summary

A founder's strategic-bet record is the single most informative document an investor reads in technical due diligence. It reveals not what the founder believes today (anyone can write that) but how the founder has revised their beliefs over time, what evidence triggered each revision, and how the consequences of each bet have shaped the operating reality of the company. This document codifies the seven most consequential strategic bets SalisAuto has made between mid-2023 and Q1 2026: the architecture bet (microservices-to-monolith), the hosting bet (Replit-to-production-stack), the model bet (GPT-4o adoption and the governance wrapper), the market bet (KSA-vertical-first), the GTM bet (direct field sales over partner-led), the parts-network bet (build vs partner), and the AI build-vs-buy bet. Each is presented as situation, alternatives considered, decision and rationale, outcome to date, and "what I would do differently". The cumulative effect of these bets is the $1.2M-1.44M ARR run-rate, 200-customer, 70-staff, ZATCA-certified, AI-governed company that SalisAuto is in Q1 2026. Reading them in sequence is the closest the reader will come to spending a day with the founder.

---

## Table of Contents

1. The Discipline — How SalisAuto Records and Reviews Bets
2. Bet 1 — Architecture: Microservices to Monolith
3. Bet 2 — Hosting: Replit-Phase to Production-Stack Phase
4. Bet 3 — Model: GPT-4o Adoption and the Governance Wrapper
5. Bet 4 — Market: Vertical KSA-First vs Horizontal Global
6. Bet 5 — GTM: Direct Field Sales Over Partner-Led
7. Bet 6 — Parts Network: Build In-House vs Marketplace Partner
8. Bet 7 — AI: Build a Proprietary Model vs Consume Frontier
9. The Bets Still in Front — What 2026-2027 Will Decide
10. Cross-Cutting Lessons
11. Related Topics
12. Sources
13. Audiences

---

## 1. The Discipline — How SalisAuto Records and Reviews Bets

A strategic-bet record only earns its credibility if it has been written down at the time, not reconstructed afterward. SalisAuto adopted in late 2023 a discipline of writing a one-page Strategic Decision Record (SDR) for every consequential bet. The SDR template has eight fields: title, date, context, alternatives considered, decision, rationale, owner, and review date. Each SDR is reviewed at its scheduled review date (typically 6 or 12 months later), at which point it gets a one-page outcome appendix.

This document is the synthesis of the seven most consequential SDRs to date. There are 30+ other SDRs in the founder's notebook covering smaller bets (the choice of Drizzle over Prisma, the bilingual UI library, the pricing-tier structure, the loyalty-program design, and so on). The seven below are the ones an investor or acquirer would ask about.

A note on what counts as a "strategic bet". A bet is strategic if (a) it was difficult to reverse after the fact, (b) it shaped subsequent decisions for at least one year, and (c) reasonable alternative answers existed at the time. A decision that was easily reversible, or that was the only reasonable option, is a tactical choice rather than a strategic bet. The discipline of restricting the SDR vocabulary to genuine bets keeps the record useful.

## 2. Bet 1 — Architecture: Microservices to Monolith

**Situation (mid-2023).** The founding engineering team was three people. The product surface specced for the v1 launch covered six modules (job card, customer, inventory, invoicing, reporting, roles). The founder and CTO had to decide on an architectural approach that would allow rapid iteration through 2023-2024 and scale through 2025-2026.

**Alternatives considered.** Three architectural patterns were on the table.

- (a) **Microservices.** Separate services for invoicing, parts, customers, accounting, AI, with a service mesh, separate databases per service, and an API gateway. This was the "current best practice" pattern in the regional tech community and was what a CTO trained in the last decade would default to.
- (b) **Modular monolith.** A single TypeScript codebase with clean module boundaries, a single PostgreSQL database with schema-per-module, and an in-process event bus. The pattern advocated by Shopify, GitHub, and others for early-stage scale.
- (c) **Serverless functions on a managed platform.** Cloud Functions or Lambda-style, glued together by a managed orchestration layer. The "zero ops" pattern for very early stage.

**Decision (Q3 2023).** Modular monolith. React frontend + Express/Node TypeScript backend + PostgreSQL with Drizzle ORM + Redis for cache and queues. A single repository, a single deployment pipeline, and clean internal module boundaries enforced by code review.

**Rationale.** Three reasons. First, the team was three engineers, and the operational overhead of microservices (separate CI/CD per service, distributed tracing, schema versioning across services, multi-database consistency) would have consumed all engineering capacity that should have been going into product. Second, the product surface — although it would eventually grow to 100+ modules — was tightly integrated at the data level (a job card touches customers, vehicles, parts, technicians, invoices, payments, and accounting entries) and the cross-service consistency cost of microservices would have been very high. Third, PostgreSQL is sufficient at multi-million-row scale for the type of workload SalisAuto runs; the database-as-bottleneck argument for microservices did not yet apply.

**Outcome (as of Q1 2026).** The modular monolith is running at 200 customers with 99.7% uptime against a 99.5% target. The codebase has grown to 100+ modules with clean boundaries; cross-module dependencies are explicit and reviewed. The team has scaled to roughly 25 engineers (within a 70-person total headcount) and has been able to absorb features (AI Service Advisor, B2B Parts Network, accounting suite) without needing to re-architect. The decision has been validated.

**What I would do differently.** Two things. (1) Earlier introduction of module boundaries as a hard discipline rather than a convention; some early modules leaked state into shared services that took refactoring effort to clean up. (2) An earlier investment in a job-queue and async processing layer; we built workers ad-hoc and have since had to consolidate them into a single durable queue (Redis + BullMQ). Both are minor relative to the cost of having gone microservices.

**The brief microservices misstep.** A two-sprint attempt in Q2 2023, before the monolith decision, to decompose invoicing into a separate service. The attempt cost roughly three weeks of engineering and produced a working but operationally cumbersome split that we collapsed back into the monolith. The lesson — that you should try the simpler thing first — is one of the most valuable in the SDR archive.

## 3. Bet 2 — Hosting: Replit-Phase to Production-Stack Phase

**Situation (mid-2023 through Q1 2024).** The team needed an environment where the engineering team could iterate at speed and demo to early customers, without sinking weeks into AWS account setup, VPC design, CI/CD pipeline, and observability. At the same time, the team knew that the eventual production environment would need to be KSA-resident for enterprise procurement reasons (PDPL, NCA-ECC preferences, government sector requirements).

**Alternatives considered.**

- (a) **Replit (or similar managed dev platform).** Zero-ops, in-browser editor, instant deployment, integrated database. The fastest path to working software with the smallest team.
- (b) **Vercel + Supabase or similar managed PaaS stack.** Production-grade managed platforms with good developer experience. More configuration than Replit but more production-ready.
- (c) **AWS or Azure direct, KSA region from day one.** Maximum control, maximum compliance optionality, maximum operational cost in time.

**Decision (Q3 2023 through Q1 2024).** Replit for the early development phase, with a planned migration to a production stack on AWS (KSA region) or Oracle Cloud KSA region by the time the team had a critical mass of paying customers. The migration was executed through 2024 in stages.

**Rationale.** The "right" production stack at the wrong time is the wrong answer. The team could not justify the AWS setup cost when the product surface and customer base were unknown. Replit allowed the team to ship v1, get the first ten customers, validate the product-market fit, and then migrate to a production stack with the benefit of knowing what to optimise for. The risk — that we would not migrate in time and would face a production incident in a non-production environment — was managed by an explicit migration deadline tied to the 50-customer threshold.

**Outcome.** The migration was executed through 2024 and into Q1 2025 in three phases: (i) migrate the database to a managed PostgreSQL on AWS RDS in KSA region; (ii) migrate the application servers to ECS or comparable container orchestration; (iii) introduce a CDN and a load balancer. By the time the team crossed 100 customers in November 2024, the production stack was in place. The 99.7% uptime through 2025 reflects the production stack, not the Replit phase.

**What I would do differently.** (1) Started the migration two months earlier than we did; the last 20 customers we onboarded onto the Replit-phase stack created a higher-stakes migration than necessary. (2) Built the observability stack (logs, metrics, distributed tracing) earlier; we did this during the migration but should have done it in parallel.

**The procurement-conversation dimension.** Several enterprise prospects in late 2024 asked us where data was hosted. The migration to AWS KSA region was the answer. A vendor without an answer to this question loses Saudi enterprise deals. The hosting bet is therefore a strategic bet, not a tactical engineering choice.

## 4. Bet 3 — Model: GPT-4o Adoption and the Governance Wrapper

**Situation (Q1 2024 through Q1 2025).** The team had built a v1 product without AI. Through Q1 and Q2 2024, the team began experimenting with LLM integration for service advisor recommendations, chatbot, document understanding (insurance claim forms, parts catalogs), and fraud detection. The decision was which model(s) to standardise on, and what governance to build around them.

**Alternatives considered.**

- (a) **GPT-4 / GPT-4o via OpenAI API.** Highest capability, highest unit cost, US-hosted (with the cross-border data implication for PDPL).
- (b) **Anthropic Claude 3.x.** Comparable capability, similar cost profile, with stronger safety stance which appealed to the governance audience.
- (c) **Open-source models (Llama 3, Mistral) self-hosted.** Lower per-token cost at scale, full data residency, much higher operational cost in compute, MLOps, and quality assurance.
- (d) **Multi-model with abstraction layer.** Standardise on an abstraction layer that allowed the underlying model to be swapped.

**Decision (Q2 2024).** GPT-4o as primary, with an abstraction layer (`AIService` class) that allowed multi-provider use. Anthropic Claude is the documented secondary. Open-source fallback (a Mistral or Llama-based self-hosted endpoint) is queued as a contingency for the case where PDPL or a customer-specific contract requires complete data residency.

**Rationale.** GPT-4o offered the best capability-cost trade-off for Arabic-language production workloads in mid-2024. The abstraction layer protected against vendor lock-in. The Anthropic secondary was a hedge against availability and pricing changes. The open-source contingency was a hedge against regulatory tightening. The multi-provider strategy meant that the procurement-conversation answer ("which model do you use") could be answered with sophistication rather than as a marketing slogan.

**The governance wrapper.** Alongside the model choice, the team built the AI Governance v2.0.0 package — risk classification (low/medium/high), human-in-the-loop requirement for high-risk decisions, audit logging of every AI inference, fallback behaviour, prompt-engineering documentation, and the four-dimension AI Human Rights Impact Assessment that produced the mandatory-human-approval workflow for insurance claim recommendations. The governance wrapper is what differentiates SalisAuto from a "we use ChatGPT" competitor.

**Outcome.** AI features now drive measurable customer outcomes: AI Service Advisor recommendation acceptance rate is 73% (above the 60% target), AI Chatbot resolves 41% of customer inquiries without human escalation, AI Insurance Claims Assistant reduces claim processing time by 65%. The governance wrapper has been cited in three enterprise procurement conversations as a deciding factor.

**What I would do differently.** (1) Built the multi-provider abstraction from day one; we retrofitted it after starting with direct OpenAI calls, which cost us roughly two weeks of engineering. (2) Started the four-dimension AI Human Rights Impact Assessment earlier; we did this in Q1 2025 but should have started in Q3 2024 to be ahead of SDAIA's framework crystallisation.

## 5. Bet 4 — Market: Vertical KSA-First vs Horizontal Global

**Situation (mid-2023).** The fundraising market in 2023 rewarded TAM-maximalist narratives. A pitch that said "we serve garage workshops in Saudi Arabia, with a 22,000-workshop addressable market" was less appealing on paper than a pitch that said "we serve the global automotive aftermarket, a 1.5-trillion-dollar market". The founder had a choice between writing the bigger story and committing to the more focused one.

**Alternatives considered.**

- (a) **Horizontal global SaaS.** Build a generic garage-management product with light localisation for each market, raise on the TAM, expand through online sign-ups and partner channels.
- (b) **Pan-MENA vertical.** Build for KSA, UAE, and Egypt in parallel, with shared core and country-specific compliance modules.
- (c) **Vertical KSA-first.** Commit to depth in Saudi Arabia first — ZATCA-certified, PDPL-compliant, Nitaqat-friendly, Arabic-first — and expand to other GCC markets in Year 2-3.

**Decision (Q3 2023, re-validated Q1 2024).** Vertical KSA-first, with explicit commitment to GCC in Year 2 and broader MENA in Year 3-4.

**Rationale.** Three reasons. First, the regulatory cost of each country (e-invoicing regime, VAT regime, labor law, banking integrations) was higher than the surface analysis suggested; doing two countries in parallel meant doing both poorly. Second, depth in KSA produced a defensible product — ZATCA Phase 2 certification, AI Governance aligned with SDAIA, Nitaqat-savvy HR module, RTL Arabic UI of production quality — that competitors could not replicate by translating an existing product. Third, KSA's TAM (the 18,000-22,000 workshop addressable market times realistic conversion at SAR 800-5,000 per month) was large enough to support a serious business; the TAM-maximalist horizontal pitch would have collapsed under the lack of depth.

**Outcome.** The KSA-first commitment produced a product that competes very strongly inside the Kingdom. The closure-report 90% retention rate, the 4.6 CSAT, and the +62 NPS are direct consequences of the depth choice. Year-2 expansion into UAE has begun in pilot mode; Egypt remains queued. Investors who initially pushed for a TAM-bigger pitch have since acknowledged the soundness of the depth-first approach.

**What I would do differently.** Not the bet itself. The bet was correct. What I would do differently is the investor education: spending more time in early conversations explaining why depth-first was the right answer would have saved cycles in the Series A.

## 6. Bet 5 — GTM: Direct Field Sales Over Partner-Led

**Situation (early 2024).** With the first ten customers landed by the founder team directly, the GTM motion needed to scale. Two doctrines were available.

**Alternatives considered.**

- (a) **Direct field sales.** Hire a team of named-account executives who would knock on workshop doors, take demos in person, and close in 30-60 days. Higher CAC, higher quality, scales with people.
- (b) **Partner-led.** Recruit regional integrators, accounting-firm partners, and parts-supplier partners to refer or resell. Lower direct CAC, longer activation timeline, less control over the customer experience.
- (c) **Product-led / self-serve.** Build a self-onboarding flow, drive sign-ups through SEO and paid acquisition, let the product close. Suitable for SMB but unsuited to enterprise.

**Decision (Q1 2024, refined Q3 2024).** Direct field sales as the primary motion, partner-assist as a secondary motion for amplification, self-serve as a tertiary motion for the Basic tier SMB segment.

**Rationale.** Saudi enterprise and mid-market sales are relationship-driven. The customer wants to see the salesperson in person, evaluate the product in their bay, and have a phone number that reaches a human. Partner-led at this stage would have meant the partner (not SalisAuto) owns the customer relationship, which limits the depth of product feedback and the upsell motion. Self-serve was viable for the Basic tier but was not the bulk of the revenue. The bet was that direct field sales would produce higher per-customer revenue and higher retention even at higher CAC, and that the partner channel could be layered on once the product was hardened.

**Outcome.** The direct sales motion produced the 200-customer base with 90% retention and an ACV (annual contract value) that has grown from approximately SAR 14,400 at launch (Basic tier monthly equivalent) to approximately SAR 24,000-72,000 (the Premium and Enterprise weighted average) by Q1 2026. The partner program, layered on in mid-2024, contributes approximately 20% of new logos. The self-serve flow contributes 10% of new logos, mostly Basic tier.

**What I would do differently.** Hired the head of sales earlier. The founder personally led sales through the first 50 customers, which was correct, but the formal sales function should have been established at customer 30 rather than customer 60. The delay cost us a quarter of pipeline coverage in 2024.

## 7. Bet 6 — Parts Network: Build In-House vs Marketplace Partner

**Situation (mid-2024).** The B2B Parts Network — a feature that allows workshops to source parts from a network of suppliers within the platform, with real-time inventory, pricing, and delivery — was on the roadmap. The team had to decide whether to build it in-house, partner with an existing parts marketplace, or defer.

**Alternatives considered.**

- (a) **Build in-house.** Develop the supplier portal, the catalog management, the order routing, the dispute resolution, and the payment splits as native modules of the platform. High engineering investment, high strategic control.
- (b) **Partner with existing parts marketplace.** Integrate with one of the regional parts platforms via API, surface their inventory and pricing inside SalisAuto, take a commission on the transactions. Faster to market, lower control.
- (c) **Defer.** Focus on the core workshop-management product through 2024-2025 and revisit the parts network in 2026.

**Decision (Q3 2024).** Build in-house, with an initial limited supplier panel of 12-15 vetted suppliers in Riyadh and Jeddah, and progressive expansion.

**Rationale.** The parts-supply pain — wrong-part errors, price opacity, delivery unreliability — is one of the top three operational problems workshops report. A parts network owned by SalisAuto becomes a data network effect over time (every transaction strengthens the catalog, the pricing intelligence, and the supplier rating). A partnered network would have given the third-party the network effect, which is the long-term defensibility. The engineering cost — estimated at four engineer-quarters — was acceptable given the strategic value.

**Outcome.** The B2B Parts Network is live with 25+ suppliers and processes approximately 15% of total parts purchasing volume of the customer base (target was 30% by Year 2; we are tracking toward 25%). The data flywheel is starting to show: pricing intelligence is now actively used inside the platform to flag overpriced parts, and supplier reliability scores are surfacing in the routing logic.

**What I would do differently.** (1) Started supplier recruitment earlier; the first six suppliers took three months each to onboard, which was slower than expected. (2) Built the dispute-resolution flow earlier; we underestimated the operational load of dispute handling in the first three months of operation.

## 8. Bet 7 — AI: Build a Proprietary Model vs Consume Frontier

**Situation (Q3 2024 through Q1 2026).** As AI features became a larger share of the product surface and as SalisAuto's Arabic-automotive corpus accumulated (customer service logs, technician notes, parts descriptions, insurance forms), the question arose of whether to fine-tune a proprietary model that would be cheaper at scale, more accurate on the domain, and more defensible.

**Alternatives considered.**

- (a) **Build a proprietary fine-tuned model on Arabic automotive corpus.** Estimated cost: $400K-$600K in data prep and compute; estimated time: 6-9 months; estimated benefit: ~40% cost reduction per inference and ~10-15% accuracy improvement on domain-specific tasks; estimated risk: high (the fine-tune might underperform the frontier model on next-month-release upgrades).
- (b) **Consume frontier with abstraction layer.** Continue using GPT-4o (and successors) via the abstraction layer; benefit from every frontier upgrade automatically.
- (c) **Hybrid: small fine-tunes for specific tasks.** Fine-tune small open-source models for narrow tasks (e.g., parts-description matching) while consuming frontier for general intelligence tasks.

**Decision (Q4 2024).** Consume frontier with abstraction layer (option b) as the present strategy, with explicit re-evaluation triggered at one of three milestones: (i) the inference cost exceeds 8% of gross revenue; (ii) a specific use case is bottlenecked by the frontier model's domain-specific accuracy; (iii) a regulatory change in PDPL or SDAIA framework requires complete data residency.

**Rationale.** The frontier of foundation models is moving fast enough that a fine-tune executed in 2024 would be obsoleted by a 2025 frontier release. The capital intensity of fine-tuning at the company's then-stage was not justified. The hybrid approach (small fine-tunes for narrow tasks) is on the engineering roadmap as a tactical investment but does not change the overall strategy.

**Outcome.** The decision is being validated quarterly. As of Q1 2026, AI inference cost is approximately 3% of gross revenue, well below the 8% trigger. The frontier-model accuracy on domain-specific tasks is high enough that no specific use case is bottlenecked. PDPL and SDAIA have not yet required complete data residency for our risk class, although we are monitoring.

**What I would do differently.** Documented the re-evaluation triggers more prominently in the AI Governance v2.0.0 package. The triggers exist in the SDR but are not visible enough to the broader team, which has led to recurring debates that the trigger framework should have settled.

## 9. The Bets Still in Front — What 2026-2027 Will Decide

A founder canon is incomplete if it lists only the bets already made. Four bets are queued for 2026-2027 and will be the subject of future SDRs.

**Bet A — Embedded finance.** Whether to embed a credit product (workshop-to-customer financing, or workshop-to-supplier credit) inside the platform. The Tabby/Tamara integrations are the precursor; the question is whether SalisAuto becomes a credit intermediary itself with the SAMA implications.

**Bet B — OEM data partnerships.** Whether to negotiate data-sharing agreements with one or more OEMs (Toyota Saudi, Nissan, Hyundai) for VIN-decoded service histories, recall data, and parts compatibility. The strategic value is high; the negotiation cost is high.

**Bet C — Geographic expansion sequencing.** Whether to do UAE next (closer to KSA in regulatory profile) or Egypt (larger TAM, harder market) after the Year-2 expansion. This bet is the subject of the five-year vision document.

**Bet D — Native mobile apps.** Whether to invest in native iOS/Android apps now (rather than the PWA approach that was Phase 11) for the technician and customer experiences. The PWA approach has held up at 200 customers but may not at 2,000.

Each of these will receive an SDR in 2026-2027.

## 10. Cross-Cutting Lessons

Across the seven bets, four meta-lessons recur.

**Lesson 1 — Reversibility is the most important variable.** Decisions that can be reversed at acceptable cost (the AI provider, the GTM channel mix, the partner program structure) should be made fast and reviewed often. Decisions that cannot be reversed (the architecture, the market focus, the founding team) deserve the slow consideration. The discipline of asking "is this reversible?" at the start of every SDR shapes how much research goes into the decision.

**Lesson 2 — The first 90 days of an outcome are the most informative.** Most SDRs we have written have a scheduled 6-month review. In practice, the signal of whether the bet is working shows up in the first 90 days more often than not. We have since shortened the review cadence to 90 days for high-priority SDRs.

**Lesson 3 — Build vs buy is asymmetric in cost recognition.** Build decisions are usually more expensive than they look because the carrying cost (maintenance, on-call, dependency upgrades) is hidden. Buy decisions are usually cheaper than they look. The default for non-core capabilities should be buy.

**Lesson 4 — Saudi-specific local choices are systematically undervalued by global advisors.** Multiple bets (KSA-first, in-Kingdom hosting, Arabic-first UI) were initially viewed by global investors as unnecessary localisations. In the actual market, they are deal-determining. Founder judgement on the local market outranks global pattern-matching.

## 11. Related Topics

- `01_origin_story.md` — the context for these bets
- `04_five_year_vision.md` — where the bets are leading
- `03_founder_operating_principles.md` — the SDR discipline itself
- Theme 3 `devops_engineering` — the engineering practices that implement the architecture bet
- Theme 4 `aiml_ops_governance` — the AI Governance package referenced
- `_TOPIC_FULL/04_platform_architecture.md` — the technical architecture
- `_TOPIC_FULL/07_ai_and_automation.md` — the AI feature surface

## 12. Sources

- Internal Strategic Decision Records (Q4 2023 through Q1 2026)
- Founder and CTO interview notes
- Project closure report
- Engineering postmortems (microservices spike, hosting migration)
- AI Governance v2.0.0 package

## 13. Audiences

| Audience | Primary use |
|----------|-------------|
| Investor (Series B+) | Read all seven bets to assess founder judgement |
| Board | Review at strategic offsite, focus on outcome appendices |
| CTO and senior engineering | Architectural and AI bets as reference |
| Acquirer technical DD | The architecture and AI bets in detail |
| Strategic advisor | Read all, suggest revisions |
| Senior recruit (VP of Engineering, VP of Product) | Read all to understand the culture of decision-making |
