# Sales Collateral Library

> **The asset arsenal that sales teams take into meetings.** Per-vertical one-pagers, the SalisAuto ROI calculator (Excel master + web-embedded version), competitor comparison sheets against AutoLeap / Tekmetric / Mitchell1 / GaragePlug, and the three pitch-deck variants (10-minute, 15-minute, 20-minute) tuned for the meeting length and the audience type. Every artefact in this library is engineered to be findable, current, brand-aligned, and immediately usable without sales engineers needing to "fix it up" before sending.

---

## Executive Summary

Sales collateral is the most-used and most-abused asset family in B2B SaaS. Sales engineers operate under time pressure and customer demand for context-specific material — a fleet-vertical one-pager for a Tuesday meeting, a comparison sheet against a competitor that came up in a Friday call, a 10-minute pitch for a coffee-shop introduction. When the brand library is incomplete, off-brand, or stale, reps build their own — and the resulting wild west of homegrown decks erodes brand equity faster than any other surface. SalisAuto's sales collateral library covers eight vertical one-pagers matching the verticals defined in Theme 2 (Fleet, Insurance Repair, EV Service, Tire & Quick-Lube, Specialty & Performance, Dealer Service, Mobile / Roadside, Heavy Vehicle), a quantitative ROI calculator that produces a customer-specific Net Present Value over three years using the per-customer financial model from the GTM master file (3,000 SAR/month cost vs 20,200 SAR/month benefit, scaled by workshop size, vehicle throughput, and ZATCA-compliance baseline), four head-to-head comparison sheets against the canonical competitors (with verifiable claims and the comparison methodology footnoted), and three pitch-deck variants for different meeting lengths. Every asset is versioned, time-stamped, owned by Product Marketing, and re-validated quarterly against the master GTM and product files. This document specifies the asset list, the production specification for each, the access pattern for sales engineers, and the governance for net-new collateral requests.

---

## Table of Contents

1. The Sales Collateral Operating Model
2. Vertical One-Pagers — 8 Verticals
3. The ROI Calculator — Excel Master and Web Embed
4. Competitor Comparison Sheets
5. Pitch-Deck Variants — 10 / 15 / 20 Minutes
6. Supporting Assets — Case Studies, Demo Scripts, Objection Library
7. Asset Access and Distribution
8. Custom-Asset Request Workflow
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. The Sales Collateral Operating Model

Sales collateral is owned by Product Marketing, produced with Brand Design and Sales Engineering, reviewed by Sales Leadership and (for any external claim) Legal/Compliance, distributed via the asset CDN with role-permissioned access, and refreshed on a quarterly cadence.

The library has three tiers:

- **Tier A — Core collateral.** Used in 80% of sales conversations. Always current. Refreshed quarterly. Tier A includes the main pitch deck variants, the corporate one-pager, the ROI calculator, and the four core comparison sheets.
- **Tier B — Vertical and segment-specific.** Vertical one-pagers, vertical-flavoured pitch decks, segment-specific case studies. Refreshed semi-annually with vertical-team input.
- **Tier C — Custom and bespoke.** Built for specific opportunities. Not pre-published. Produced on demand through the request workflow.

Each tier has a different SLA for updates: Tier A within 14 days of any GTM or pricing change; Tier B within 30 days; Tier C produced within 5 business days of a qualified request.

## 2. Vertical One-Pagers — 8 Verticals

Each vertical one-pager is a single-page PDF (with parallel responsive HTML version) following the same structural template:

```
[Brand header with vertical name]
[Problem statement — 2 sentences specific to vertical]
[The SalisAuto answer — 3 bullets specific to vertical]
[Outcomes — 3 KPIs with numeric ranges]
[Workshop logos — 3-5 in-vertical customers, or "join early adopters" if pre-customer]
[Footer with CTA, version, owner]
```

### 2.1 Fleet Management One-Pager

**Problem statement:** Corporate fleet operators in KSA — Aramco contractors, SABIC logistics, ride-hailing operators, government fleets — face an annual maintenance cost burden of 4,200–7,800 SAR per vehicle with poor visibility into per-vehicle service patterns and SLA-tied response performance.

**SalisAuto answer:**
- Fleet-level dashboard aggregating per-vehicle service history, MTBF, and cost-per-mile across 50–10,000-vehicle fleets.
- Predictive-maintenance scheduling that flags vehicles 30 days before predicted failure based on the platform's neural-network-based prediction model.
- SLA-tracked response times for fleet-customer service requests with auto-escalation when targets slip.

**Outcomes:** 15–22% reduction in unplanned downtime; 18% reduction in total maintenance cost per vehicle; 30% improvement in SLA compliance reporting accuracy.

### 2.2 Insurance Repair One-Pager

**Problem statement:** Body shops working with KSA insurers (Tawuniya, Bupa, MEDGULF, AXA) reconcile claim paperwork, parts-from-insurer logistics, and per-insurer photo documentation requirements manually, with claim cycle times averaging 12–19 days.

**SalisAuto answer:**
- Native integration to insurer claim portals where APIs exist; standardised claim-document generation where they don't.
- Parts-from-insurer workflow distinguishing customer-supplied vs insurer-supplied parts in inventory and invoice flows.
- Paint-and-body QC photo capture with per-insurer required-shot checklists.

**Outcomes:** 35% reduction in claim cycle time; 60% reduction in claim rework rate; 12% improvement in net margin per repair.

### 2.3 EV Service One-Pager

**Problem statement:** KSA's EV adoption is accelerating (Lucid in Riyadh, Tesla, BYD, Geely) and authorised service centres face technician certification tracking, high-voltage safety procedure compliance, and OEM warranty-claim integration that legacy garage software does not support.

**SalisAuto answer:**
- Per-technician EV certification tracking with expiry alerts and OEM-program enrolment status.
- High-voltage safety checklists embedded in EV job-card templates.
- OEM warranty-claim integration where APIs are available; standardised claim documents otherwise.

**Outcomes:** Compliance with OEM service-network requirements; 25% reduction in technician training documentation effort; 15% increase in warranty claim approval rate.

### 2.4 Tire & Quick-Lube One-Pager

**Problem statement:** High-throughput / low-ticket workshops in KSA process 60–200 vehicles per day per location, with average dwell time targeting under 45 minutes. Legacy job-card-style software adds 5–8 minutes per vehicle in administrative overhead.

**SalisAuto answer:**
- Drive-through-optimised quick-service workflow with pre-arrival check-in via QR code from SMS reminder.
- Tire SKU inventory turn analytics with auto-reorder triggers.
- Single-tap invoice and ZATCA submission for sub-300-SAR tickets.

**Outcomes:** 40% reduction in admin time per vehicle; 12% increase in daily vehicle throughput; ZATCA Phase 2 compliance with zero per-ticket effort.

### 2.5 Specialty & Performance One-Pager

**Problem statement:** Luxury and exotic (Ferrari, Lamborghini, Porsche) and performance/tuning workshops serve high-value, low-volume customers who expect concierge-quality communication and detailed photo documentation throughout service.

**SalisAuto answer:**
- White-label customer portal and mobile app branded to the workshop.
- Photo-rich job-card timeline with auto-share to customer at each milestone.
- High-detail parts and labour invoice line items for warranty and resale documentation.

**Outcomes:** Higher customer-satisfaction NPS; reduced customer "where's my car" inbound; better resale documentation for the customer.

### 2.6 Dealer Service Department One-Pager

**Problem statement:** OEM dealer service departments balance customer-pay work, warranty-pay work, and recall work, with separate accounting flows and OEM-required reporting. Generic garage software forces manual reconciliation between customer-pay and warranty-pay workflows.

**SalisAuto answer:**
- Customer-pay vs warranty-pay accounting separation with per-flow invoice and journal-entry behaviour.
- OEM recall campaign import and customer notification workflow.
- OEM reporting templates pre-built per major OEM operating in KSA.

**Outcomes:** 50% reduction in OEM reporting effort; 100% recall-customer notification within 24 hours of campaign launch; cleaner warranty-claim approval rates.

### 2.7 Mobile / Roadside Service One-Pager

**Problem statement:** Mobile-service operators in KSA (24-hour breakdown, on-site fleet maintenance) face dispatch-optimisation, mobile-bay equipment tracking, and on-site invoicing constraints that fixed-location software does not handle.

**SalisAuto answer:**
- Dispatch board with technician-location awareness and customer-distance-aware routing.
- Mobile-bay equipment and tool inventory with per-technician kit tracking.
- On-site invoicing with mobile payment capture and immediate ZATCA submission.

**Outcomes:** 25% increase in jobs-per-day-per-technician; 60% reduction in invoicing delay after job completion; full ZATCA compliance even for field operations.

### 2.8 Heavy Vehicle / Commercial One-Pager

**Problem statement:** Truck, bus, and heavy-equipment service in KSA — long service intervals, large-format parts, larger ticket sizes, frequent government and parastatal contracts — needs different scheduling, inventory, and contract management than passenger vehicles.

**SalisAuto answer:**
- Heavy-vehicle-aware service-interval templates with mileage and engine-hour triggers.
- Large-format parts handling with crate, pallet, and heavy-equipment SKU support.
- Government and parastatal contract billing with multi-line tax-invoice support.

**Outcomes:** Cleaner contract-billing reconciliation; 20% reduction in parts-stockout for heavy-vehicle SKUs; predictable scheduling for multi-week service jobs.

## 3. The ROI Calculator — Excel Master and Web Embed

The ROI calculator is the most demanded sales asset. It exists in two synchronised forms.

### 3.1 Excel Master

A single XLSX file (`SalisAuto_ROI_Calculator_v{version}.xlsx`) with five sheets:

1. **Inputs** — Customer enters workshop size (bays, technicians), monthly job volume, current software cost, current parts margin, current no-show rate, current ZATCA compliance status, current monthly labour hours.
2. **Assumptions** — Documented assumptions (20% labour efficiency gain from SalisAuto workflow, 60% no-show reduction from automated reminders, 20% parts upsell increase from the recommendation engine, etc., taken from `_ORGANIZED/business/financials_and_gtm.md`).
3. **Per-customer financial model** — Replicates the master table: subscription cost, training, IT, labour efficiency gain, no-show reduction, parts upsell, software consolidation, VAT compliance, inventory optimisation.
4. **3-year NPV** — Year 1, Year 2, Year 3 cumulative cash flow, NPV at customer-input discount rate, payback period.
5. **Output summary** — Customer-facing one-page output with name, date, ROI summary numbers, and a CTA to schedule a deeper review.

Formulas are documented in cell comments. The methodology is defensible: every assumption traces to a master source.

### 3.2 Web-Embedded Version

A responsive web calculator at `salis.auto/roi` mirroring the Excel master. The web version accepts the same inputs, runs the same calculations, displays the same output, and emails the result PDF to the user on completion (with consent capture for follow-up). The web version drops 20% of users into the sales pipeline as marketing-qualified leads.

### 3.3 Calculator Maintenance

Both versions update when:

- The master financial model in `_ORGANIZED/business/financials_and_gtm.md` changes.
- Pricing changes.
- The methodology evolves (e.g., new VAT rate, new assumption supported by aggregate customer data).

Each update increments the version. Old versions remain accessible. Customer-side input is not lost — a quarterly review re-runs all stored inputs against the new model and updates customer-facing summaries where the change is material.

## 4. Competitor Comparison Sheets

Four canonical comparison sheets, each a 2–3 page PDF.

### 4.1 SalisAuto vs AutoLeap

AutoLeap is the closest competitor in capability and pricing. The comparison emphasises:

- KSA-native ZATCA Phase 2 e-invoicing vs AutoLeap's bolt-on integration.
- Bilingual Arabic / English UI as native vs AutoLeap's Arabic-as-translation.
- WhatsApp Business Platform native integration vs AutoLeap's third-party connector.
- Saudi data residency vs AutoLeap's US/Canada data residency.
- Pricing line-by-line on a like-for-like comparison.

### 4.2 SalisAuto vs Tekmetric

Tekmetric is a US-centric incumbent with limited KSA presence. The comparison emphasises:

- KSA market fit, regulation alignment, payment-method support.
- Modern UI/UX with bilingual native design vs Tekmetric's English-only UI.
- Local support and onboarding presence in KSA.
- Pricing in SAR with no FX conversion friction.

### 4.3 SalisAuto vs Mitchell1

Mitchell1 is the OEM-data-rich US incumbent. The comparison emphasises:

- KSA OEM data partnerships and OBD-II compatibility for vehicles common in KSA.
- Modern architecture and integration ecosystem.
- Customer portal and customer-app experiences that match KSA consumer expectations.

### 4.4 SalisAuto vs GaragePlug

GaragePlug is the South Asian / regional player with growing KSA presence. The comparison emphasises:

- Depth of KSA-specific feature coverage (ZATCA, SAMA, CST registration, Nitaqat tracking).
- AI capabilities at depth (chatbot, service advisor, predictive maintenance, fraud detection).
- Enterprise-grade architecture and security posture (NCA-ECC, PDPL).

### 4.5 Comparison Methodology

Every claim in every comparison sheet has a footnote citing the source (competitor's public website, public pricing page, customer review, published documentation). Claims that cannot be sourced are not made. The brand never disparages competitors; it states comparable facts.

Updates run quarterly because competitor offerings change. A claim that was true last quarter may need revision.

## 5. Pitch-Deck Variants — 10 / 15 / 20 Minutes

Three pitch-deck variants are maintained, all sharing identical slide design and brand application but tuned to different meeting lengths.

### 5.1 10-Minute Variant

For coffee-shop introductions, brief partner meetings, and first calls. 8 slides:

1. Cover — SalisAuto branding + meeting context.
2. The KSA workshop reality — one stat, one story.
3. The system gap — what current tools miss.
4. SalisAuto in one sentence — positioning.
5. The four pillars — Operations, Compliance, Customer Experience, Intelligence.
6. Proof — 3 customer outcomes.
7. The ROI in one number.
8. Next step — what we'd do together.

### 5.2 15-Minute Variant

For first qualified sales meetings. 14 slides. Includes:

- All of the 10-minute deck.
- A live-demo placeholder slide for 3–4 minutes of dashboard / job-card walkthrough.
- A vertical-specific slide (slot for the relevant vertical one-pager content).
- A pricing slide.

### 5.3 20-Minute Variant

For second meetings and executive briefings. 22 slides. Includes:

- All of the 15-minute deck.
- A detailed integration map (visual asset library Family A illustration).
- A security and compliance slide (PDPL, NCA-ECC, ZATCA, ISO 27001 posture).
- A reference-architecture slide for IT decision-makers.
- A pilot proposal slide with timeline and success criteria.

### 5.4 Deck Design Specification

All decks share:

- 16:9 aspect ratio.
- Deep-navy backgrounds with brand gradient accents on title slides.
- Inter Display L for slide titles, Inter Body L for body, Inter Body S for footnotes.
- Marketing-icon set throughout.
- Slide number in lower-right footer; version stamp lower-left.
- Speaker notes for every slide with talking points and anticipated questions.

Decks are produced in PowerPoint master format (PPTX) with parallel Keynote and Google Slides exports. Source files live in the DAM at `templates/sales-decks/`.

## 6. Supporting Assets — Case Studies, Demo Scripts, Objection Library

The library also includes:

**Case studies.** Three to five per vertical. 4-page format: customer context, problem, SalisAuto implementation, measurable outcomes, customer quote. Published with explicit customer permission.

**Demo scripts.** Three scripted demo flows for common buyer personas (workshop owner, fleet manager, GM). 8–12 minutes each, with screenshot-by-screenshot guidance for sales engineers.

**Objection library.** Documented responses to the 30 most common buyer objections, with the voice modelled on scenario 10 of the voice guide. Updated as objections evolve.

**Reference list.** One-pager listing reference customers willing to take prospect calls, sorted by vertical and region.

**Press-coverage roll-up.** A single sheet of recent published press mentions, dated and linked.

## 7. Asset Access and Distribution

Sales collateral lives at:

```
https://cdn.salis.auto/brand/templates/sales/{slug}/{version}/{filename}
```

Sales engineers access via:

- Web portal with SSO at `salesassets.salis.auto`.
- Direct Slack-bot integration: `/asset fleet-onepager` returns the latest version link.
- Integration with the CRM (HubSpot or Salesforce) so the latest collateral surfaces inline on the opportunity record.

Partners access a filtered subset of the library — partners see only co-brandable templates and partner-deck variants.

External vendors (PR agencies, event partners) access via time-limited token-signed URLs.

## 8. Custom-Asset Request Workflow

Custom assets follow a five-step request workflow:

1. **Request submission.** Sales rep submits a brief via the asset-request form (purpose, audience, deadline, what existing collateral is insufficient).
2. **Triage.** Product Marketing reviews within 1 business day, either approves for custom build, redirects to existing collateral, or escalates to Brand Council if scope is large.
3. **Build.** Custom assets produced within 5 business days for standard requests. SLA-tracked.
4. **Review.** Custom assets reviewed by Sales Leadership and (if external claims) Legal/Compliance.
5. **Delivery.** Asset delivered to requester with version stamp; if reusable, added to Tier C library.

## 9. Use Cases

**Use case 1: Sales engineer with a fleet meeting tomorrow.** They download the Fleet one-pager, the SalisAuto vs AutoLeap comparison sheet, and the 15-minute pitch deck. They add three customer-specific slides at the back. They walk into the meeting fully prepared in under 30 minutes of preparation.

**Use case 2: A prospect asks "what's my ROI?"** Sales engineer points them to `salis.auto/roi`, the prospect fills inputs, the PDF arrives in their inbox 30 seconds later with a customer-specific 3-year NPV.

**Use case 3: A competitor raises "we're cheaper than SalisAuto" in a sales call.** The rep responds with the comparison-sheet methodology — like-for-like pricing including the ZATCA, WhatsApp, and Arabic-UI components that competitors charge as add-ons.

**Use case 4: A second meeting with a CIO and CFO of an enterprise fleet account.** Sales engineer uses the 20-minute deck with the integration-map and security-and-compliance slides. The deck holds for 25 minutes including Q&A.

**Use case 5: A net-new vertical opens — agricultural-equipment service.** Sales submits a Tier C custom-collateral request. Product Marketing builds a vertical one-pager based on the heavy-vehicle template within 5 business days. After three opportunities use it, it gets promoted to Tier B and becomes a permanent vertical one-pager.

## 10. Related Topics

- `00_theme_overview.md` — Brand governance.
- `01_brand_voice_and_tone_guide.md` — Sales-objection scenario.
- `02_visual_asset_library.md` — Visuals applied to decks and one-pagers.
- `_ORGANIZED/business/financials_and_gtm.md` — Source of ROI numbers.
- Theme 2 (Vertical Plays) — Source of vertical positioning.
- Theme 7 (Partner Channel) — Partner-collateral derivatives.

## 11. Sources

- `_ORGANIZED/business/financials_and_gtm.md`
- `_ORGANIZED/product_features/` (modules catalogue for feature claims).
- Competitor public documentation: AutoLeap, Tekmetric, Mitchell1, GaragePlug websites and product pages.
- Industry references: Winning by Design sales-collateral framework; HubSpot sales-enablement best practices.

## 12. Audiences

- Sales engineers and account executives (heaviest consumers).
- Product marketing manager (primary owner).
- Sales leadership.
- Partner-marketing team.
- Brand and product marketing collaborators.
- Customer Success (case-study contributors).
- Legal/Compliance (claims reviewers).
