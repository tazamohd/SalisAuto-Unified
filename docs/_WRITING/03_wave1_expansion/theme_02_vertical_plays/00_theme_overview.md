# Theme 2 — Industry Vertical Plays: Theme Overview

## Executive Summary

SalisAuto is architecturally a horizontal automotive ERP — a 141-module, 174-page, 290-table platform engineered to manage the entire lifecycle of an automotive service business. But the **commercial reality of selling into Saudi Arabia's SAR 18.5 billion service market is vertical**. The garage that runs a six-bay tyre-and-quick-lube chain in Riyadh evaluates software through a completely different lens than the one that operates a 200-vehicle Aramco-contracted fleet workshop, or the Tawuniya-approved body shop in Jeddah negotiating monthly claim settlements, or the Lucid-authorised EV service centre in NEOM running high-voltage isolation procedures. Horizontal positioning loses these conversations in the first thirty seconds; **vertical playbooks win them**. This theme overview frames why vertical plays are the highest-yield sales conversations in KSA, how SalisAuto's existing module catalogue configures cleanly to each vertical without re-engineering, and what the addressable market looks like vertical-by-vertical. The eight verticals covered in subsequent sub-topics (Fleet, Insurance Repair, EV, Tire & Quick-Lube, Specialty/Performance, Dealer Service, Mobile/Roadside, Heavy Vehicle/Commercial) collectively encompass an estimated SAR 14.2 billion of the SAR 18.5 billion total addressable market. Each vertical brief that follows operates as **both a sales playbook and a configuration guide**: it tells the rep how to qualify, position and close, and tells the implementation consultant which 25-40 modules to enable, which workflows to customise, and which integrations to wire up. This overview is the strategic frame; the per-vertical briefs are the executable tactics.

## Table of Contents

1. [Why Vertical Beats Horizontal in KSA](#1-why-vertical-beats-horizontal-in-ksa)
2. [The SalisAuto Vertical-Configuration Model](#2-the-salisauto-vertical-configuration-model)
3. [KSA Vertical Landscape — TAM/SAM Per Vertical](#3-ksa-vertical-landscape--tamsam-per-vertical)
4. [Module-to-Vertical Mapping Matrix](#4-module-to-vertical-mapping-matrix)
5. [Vertical Buyer Personas and Decision Criteria](#5-vertical-buyer-personas-and-decision-criteria)
6. [Pricing and Packaging Per Vertical](#6-pricing-and-packaging-per-vertical)
7. [Go-to-Market Sequencing](#7-go-to-market-sequencing)
8. [Common Pitfalls When Selling Vertically](#8-common-pitfalls-when-selling-vertically)
9. [Practical Use Cases — Where Vertical Plays Win Deals](#9-practical-use-cases--where-vertical-plays-win-deals)
10. [Related Topics & Cross-References](#10-related-topics--cross-references)
11. [Sources & Further Reading](#11-sources--further-reading)
12. [Audiences](#12-audiences)

## 1. Why Vertical Beats Horizontal in KSA

The horizontal pitch — "SalisAuto manages everything an automotive service business needs, from job cards to ZATCA e-invoicing to AI predictive maintenance" — is technically accurate and commercially weak. It says everything and therefore says nothing specific to the buyer. The buyer's job-to-be-done is solving the problem that keeps them up at night, and that problem is **vertical-shaped**. A horizontal demo flips through 40 modules in 30 minutes; a vertical demo spends 30 minutes inside the four modules that the buyer's specific business depends on, configured with their data, named with their customers, and benchmarked against their peers. The vertical demo closes; the horizontal demo gets a polite "send me the deck."

There are five structural reasons why vertical positioning outperforms horizontal positioning specifically in the KSA market:

**First, the KSA market is fragmented but not undifferentiated.** Of the ~85,000 garages in the Kingdom, perhaps 35,000-40,000 are general independent repair shops where the horizontal pitch is fit-for-purpose. The remaining ~45,000 cluster into specialised verticals — tyre shops, quick-lube outlets, body shops, fleet workshops, EV service centres, dealer service departments, heavy-vehicle workshops, mobile/roadside operators — each with distinct workflows, KPIs and regulatory exposure. Selling horizontally to a specialised buyer feels generic; selling vertically feels like you understand their business.

**Second, the buying committee changes by vertical.** A general independent garage is sold to the owner-operator in one conversation. A fleet workshop is sold to a procurement officer, a fleet manager, an IT lead, and a finance lead — all in different conversations, each evaluating different sections of the platform. A body shop is sold with the insurer's claims department implicitly present (because the body shop's revenue depends on insurer-side integration). A dealer service department is sold to a department head who reports into a general manager who reports into a regional principal who reports into the OEM importer. **Vertical playbooks teach the rep who to talk to, in what order, with what materials.** Horizontal playbooks leave the rep guessing.

**Third, the competitive landscape shifts by vertical.** AutoLeap and Tekmetric compete most aggressively in the general independent garage segment; they have almost no presence in fleet, body shop, or dealer service. International DMS vendors (CDK, Reynolds, Dealertrack) own dealer service but are absent from independent and fleet. Specialised fleet-management systems (Geotab, Samsara, Motive) own fleet telematics but lack workshop management depth. Each vertical has a different competitive set, and the SalisAuto positioning shifts accordingly. The horizontal pitch tries to position against everyone at once and ends up convincing no one.

**Fourth, regulatory and integration requirements are vertical-specific.** A fleet workshop needs to integrate with the fleet's TMS (Geotab, Wialon, Samsara), the fuel-card system, and produce SLA-compliance reports. A body shop needs to integrate with insurer claim portals (Tawuniya MAS, Bupa, MEDGULF). An EV service centre needs OEM-specific diagnostic tools (Tesla Service Mode, Lucid UDS) and high-voltage safety SOPs. A heavy-vehicle workshop needs MVPI-equivalent inspection cycle tracking and government-tender SLA monitoring. None of these is a horizontal capability — they are vertical configurations on top of a horizontal core.

**Fifth, KPI dashboards are vertical-specific.** A general garage cares about technician productivity, parts margin, and CSAT. A tyre shop cares about Total Tire Mile, inventory turn, and bay throughput. A fleet workshop cares about fleet uptime, MTBF, SLA adherence, and cost-per-vehicle-per-month. A body shop cares about cycle time per claim, parts-from-insurer accuracy, and severity mix. The same SalisAuto Analytics & BI module powers all of these, but only when configured with the right metrics. **Vertical configuration is the product.**

The conclusion is direct: in KSA the next 18 months of GTM should be organised around 8 vertical playbooks (and their supporting marketing assets, sales decks, ROI calculators and reference customers), with the horizontal pitch reserved as the fallback when the buyer doesn't fit any of the named verticals.

## 2. The SalisAuto Vertical-Configuration Model

The crucial architectural fact that makes vertical playbooks tractable is that SalisAuto **does not need to be re-engineered for each vertical**. The platform's 141 modules, 290+ database tables, and configurable workflow engine support per-vertical configuration through five mechanisms:

**Module enablement** — the white-label/multi-tenant architecture (`19_white_label_multi_tenant.md`) allows the platform administrator to enable or disable any subset of the 141 modules per tenant. A tyre shop tenant might enable 30 modules (POS, inventory, basic scheduling, ZATCA, customer portal, loyalty); a fleet workshop tenant enables 65 modules (the tyre shop set plus fleet management, predictive maintenance, SLA tracking, B2B parts, telematics integration, custom dashboards). The buyer never sees modules they don't need; the consultant never has to hide modules manually.

**Workflow customisation** — the job card workflow engine supports configurable status stages, mandatory fields, approval gates and notification triggers per tenant. A body shop tenant configures the job card with insurer-claim-number, damage-assessment-photos, parts-from-insurer-flag, and a paint-and-body sub-status sequence (estimate → insurer approval → strip → repair → paint → assembly → polish → QC → delivery). A quick-lube tenant configures the job card with just three stages (intake → service → checkout) because every visit follows the same pattern.

**Custom field schema** — every entity (customer, vehicle, job card, invoice, work order) supports custom fields per tenant. A fleet workshop adds `fleet_id`, `cost_centre`, `driver_id`, `SLA_tier`, `mileage_at_service`. A specialty performance shop adds `dyno_run_id`, `tune_revision`, `octane_rating`, `compression_ratio`. The custom-field schema flows automatically into reports, exports and the AI features.

**Dashboard library** — the Analytics & BI module ships with a dashboard library that can be filtered per vertical. A vertical's onboarding playbook specifies which 8-12 dashboards to expose by default; the buyer sees a workspace that looks like it was built for their business.

**Integration profiles** — the integration layer (`10_integrations.md`) supports per-vertical integration profiles. The fleet profile activates Geotab/Wialon/Samsara connectors; the body shop profile activates Tawuniya/Bupa/MEDGULF claim integrations; the EV profile activates Tesla/Lucid/BYD OEM service-data connectors; the dealer profile activates the OEM-specific DMS integration (Toyota T-Connect, Hyundai BlueLink, Nissan NissanConnect).

This configuration model means **a vertical playbook is not a separate product** — it is a documented bundle of (modules enabled + workflows configured + custom fields defined + dashboards exposed + integrations activated). A vertical configuration takes the implementation consultant 2-3 days to apply to a new tenant, not 2-3 months to engineer.

## 3. KSA Vertical Landscape — TAM/SAM Per Vertical

The Saudi automotive service market, sized at **SAR 18.5 billion** in 2025 with **8.2% CAGR** to 2030, breaks down by vertical roughly as follows. These figures combine the consolidated market data from `_ORGANIZED/business/market_audience_and_competition.md` with industry-standard vertical-share estimates for emerging-market automotive aftermarkets.

| Vertical | Operators (est.) | Annual Revenue (SAR) | % of Total | SalisAuto SAM (annual ARR) |
|---|---|---|---|---|
| General Independent Repair | 38,000 | 6.8 B | 36.8% | SAR 95-145M |
| Tyre & Quick-Lube | 18,000 | 2.4 B | 13.0% | SAR 45-72M |
| Body Shop / Insurance Repair | 11,000 | 2.1 B | 11.4% | SAR 38-58M |
| Fleet Workshops (in-house + outsourced) | 4,500 | 2.0 B | 10.8% | SAR 55-85M |
| Dealer Service Departments | 2,800 | 1.9 B | 10.3% | SAR 42-65M |
| Heavy Vehicle / Commercial | 3,200 | 1.5 B | 8.1% | SAR 35-55M |
| Specialty / Performance / Luxury | 1,200 | 0.7 B | 3.8% | SAR 18-30M |
| Mobile Service / Roadside | 2,800 | 0.5 B | 2.7% | SAR 15-25M |
| EV Service Centres | 350 | 0.3 B | 1.6% | SAR 12-20M |
| Other (motorcycle, marine, etc.) | 3,150 | 0.3 B | 1.5% | SAR 8-15M |
| **Total** | **85,000** | **18.5 B** | **100%** | **SAR 363-570M ARR** |

A few observations frame the prioritisation:

**Fleet, Dealer and Body Shop are the highest ARR-per-account verticals.** A single Aramco-contracted fleet workshop with 1,200 vehicles can generate SAR 180,000-360,000 in annual subscription revenue plus transaction fees; a tier-one Toyota dealer service department with 14 service bays generates SAR 220,000-380,000; a Tawuniya-approved body shop network with 8 locations generates SAR 120,000-240,000. These three verticals collectively represent **~32% of operator count but ~55% of SalisAuto's realistic SAM** because the per-account ARR is dramatically higher than independent shops.

**Tyre and Quick-Lube is the highest-volume, fastest-cycle vertical.** These operators are sold quickly (often single-call close), implemented in 1-2 weeks, and pay reliably. They are the volume engine for the sales team's quota attainment. The per-account ARR is modest (SAR 24,000-48,000) but the deal velocity is 5-10x faster than fleet.

**EV is the smallest current vertical but the fastest-growing.** The 350 EV service centres in 2025 are projected to reach ~2,800 by 2030 as Lucid scales NEOM production, BYD's KSA market entry matures, and the Vision 2030 EV-fleet targets (30% of Riyadh fleet by 2030) drive aftermarket demand. EV is a **strategic land grab** vertical: small today, dominant later.

**Mobile/Roadside is a structurally interesting wedge.** Most mobile operators today are tiny (1-3 vans), but the model is scaling rapidly with insurance-assistance partnerships (Tawuniya Roadside, IATA's regional assistance network). A platform that wins this vertical owns the customer's first roadside interaction, which feeds the platform's repair-shop network for follow-up work.

**Specialty/Performance is small but high-margin and high-prestige.** A handful of Ferrari/Lamborghini/Porsche authorised dealers and a few dozen independent performance shops. Low volume, but each account becomes a **reference customer** whose existence raises the platform's perceived quality across all other verticals.

## 4. Module-to-Vertical Mapping Matrix

The following matrix shows which of SalisAuto's 141 modules are mandatory (M), recommended (R), or optional (O) for each vertical. This matrix is the foundation of the per-vertical configuration profiles.

| Module Family | Fleet | Body Shop | EV | Tire/Lube | Specialty | Dealer | Mobile | Heavy |
|---|---|---|---|---|---|---|---|---|
| Customer & Vehicle CRM | M | M | M | M | M | M | M | M |
| Job Cards & Scheduling | M | M | M | M | M | M | M | M |
| Inventory & Parts | R | M | R | M | M | M | R | M |
| B2B Parts Network | M | M | R | M | R | R | O | M |
| ZATCA + VAT + Zakat | M | M | M | M | M | M | M | M |
| Fleet Management | M | O | O | O | O | O | O | M |
| Fleet Tracking / Telematics | M | O | O | O | O | O | M | M |
| Predictive Maintenance AI | M | O | R | O | O | R | O | M |
| Insurance Claim Integration | O | M | O | O | O | R | R | O |
| Multi-Location | R | M | R | M | R | M | O | R |
| Customer Portal | R | R | M | R | M | M | R | R |
| Loyalty Program | O | O | R | M | M | M | O | O |
| HR + GOSI + Nitaqat | M | M | M | M | M | M | M | M |
| OBD/AI Diagnostics | R | R | M | O | M | R | R | R |
| AR Repair / Service Bay AR | O | R | M | O | M | R | O | R |
| OEM Warranty Integration | O | R | M | O | M | M | O | R |
| Recall Management | O | R | M | O | M | M | O | R |
| Mobile Service App | O | O | O | O | O | O | M | O |
| Dispatch Optimization | M | O | O | O | O | O | M | M |
| SLA Tracking | M | M | R | R | R | R | M | M |
| Custom Reporting | M | M | R | R | R | M | R | M |

The matrix is read as follows: a Fleet vertical configuration enables every module marked M (mandatory) and most modules marked R (recommended), totalling approximately 65-75 active modules. A Tire & Quick-Lube configuration enables a leaner 30-38 modules. The mandatory modules ensure ZATCA/VAT/Zakat compliance and the universal HR/Nitaqat compliance across every tenant regardless of vertical.

## 5. Vertical Buyer Personas and Decision Criteria

Each vertical has a characteristic buyer persona, decision criterion, and sales cycle. The horizontal pitch fails because it treats all buyers as the same; the vertical pitch wins because it speaks to the actual buyer.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                    VERTICAL BUYER PERSONA CHEAT-SHEET                        │
├─────────────────┬──────────────────┬─────────────────┬─────────────────────┤
│  Vertical       │  Primary Buyer   │  Top Criterion  │  Sales Cycle        │
├─────────────────┼──────────────────┼─────────────────┼─────────────────────┤
│  Fleet          │  Fleet Manager   │  Uptime / SLA   │  4-6 months         │
│  Body Shop      │  Owner / GM      │  Insurer comp.  │  2-3 months         │
│  EV             │  Service Manager │  Safety / OEM   │  3-4 months         │
│  Tyre/Lube      │  Owner/Operator  │  Bay throughput │  2-4 weeks          │
│  Specialty      │  Owner / GM      │  Brand fit      │  2-3 months         │
│  Dealer         │  Dept. Head      │  OEM integ.     │  6-9 months         │
│  Mobile         │  Owner / Founder │  Dispatch       │  4-8 weeks          │
│  Heavy          │  Workshop Mgr.   │  Compliance     │  3-5 months         │
└─────────────────┴──────────────────┴─────────────────┴─────────────────────┘
```

The fleet manager wants to know: "Will this raise my fleet uptime from 91% to 95%? Will it shorten my mean-time-to-repair? Will it produce SLA reports that I can show my CFO?"

The body shop owner wants to know: "Will this cut my insurer claim cycle time from 14 days to 9 days? Will it eliminate the parts mismatch problem? Will Tawuniya pay me faster?"

The EV service manager wants to know: "Does this support our high-voltage isolation SOP? Can we track technician HV certifications and lock out unauthorised work? Does it integrate with Tesla Service Mode or Lucid UDS?"

The tyre shop owner wants to know: "Will this get me through 60 cars a day with three bays? Will it track Total Tire Mile so I can sell warranty correctly? Will it forecast my summer tyre demand for the May-August peak?"

The specialty performance shop owner wants to know: "Does this handle dyno runs and tune revisions? Can I store climate-controlled vehicles and bill storage fees? Does the customer portal feel premium enough for a Ferrari client?"

The dealer service department head wants to know: "Does this integrate with Toyota T-Care / Hyundai BlueLink / Nissan NissanConnect? Can we segregate customer-pay vs warranty-pay accounting? Will it handle the OEM's recall campaign workflow?"

The mobile service founder wants to know: "Does the dispatch algorithm optimise for technician travel time and SLA windows? Can we accept payment in the customer's driveway? Does it handle Tawuniya Roadside assistance referrals?"

The heavy vehicle workshop manager wants to know: "Does it track the mandatory MVPI inspection cycle for trucks and buses? Can it produce government-tender SLA reports? Does it handle the large-parts logistics for transmissions and axles?"

These are not interchangeable buyers. Each requires a different demo flow, a different reference customer, a different ROI calculator, and a different proposal template. The vertical playbooks that follow specify all of these for each vertical.

## 6. Pricing and Packaging Per Vertical

The canonical SalisAuto pricing structure (Starter / Professional / Enterprise / Franchise as documented in `27_pricing_and_sla_tiers.md`) is the foundation, but per-vertical packaging adds three dimensions: (a) the module bundle for each tier, (b) per-vertical add-ons, and (c) per-vertical implementation fees.

| Vertical | Base Tier | Typical ARR | Per-Vertical Add-On | Implementation Fee |
|---|---|---|---|---|
| Fleet | Enterprise | SAR 60-180k | Telematics integration, Fleet AI | SAR 35-65k |
| Body Shop | Professional | SAR 36-72k | Insurer connectors, Paint queue | SAR 18-30k |
| EV | Professional | SAR 30-60k | OEM diagnostic, HV safety module | SAR 22-35k |
| Tyre/Lube | Starter / Pro | SAR 18-48k | Tyre catalogue, TTM tracking | SAR 8-15k |
| Specialty | Professional | SAR 36-72k | Dyno integration, storage billing | SAR 15-25k |
| Dealer | Enterprise | SAR 90-240k | DMS connector, Recall workflow | SAR 45-85k |
| Mobile | Professional | SAR 24-60k | Dispatch AI, Mobile payment | SAR 12-22k |
| Heavy | Enterprise | SAR 48-120k | Inspection cycle, B2B SLA | SAR 25-45k |

Per-vertical add-ons are explicitly packaged as separate SKUs (rather than bundled into the base tier) for two reasons. First, it allows the sales rep to present a clean base-tier price and earn the add-on as a separate, justifiable line item ("you want the Tawuniya integration? That's the Insurance Connector add-on at SAR 12,000/year"). Second, it allows different verticals to share the same base tier without bloating the tier price for verticals that don't need certain add-ons.

The implementation fee covers the vertical-specific configuration work — applying the vertical configuration profile, importing the customer's vertical-specific reference data (tyre catalogue, body shop labour rates, fleet vehicle list), running vertical-specific training, and integrating the vertical-specific connectors. Without a per-vertical implementation fee, the Customer Success team eats the configuration time and margins collapse.

## 7. Go-to-Market Sequencing

Not all eight verticals should be attacked simultaneously. The recommended sequencing for 2026 is:

**Wave 1 (Q1-Q2 2026): Fleet + Tyre & Quick-Lube.** Fleet because the ARR per account is highest and the existing Fleet Management module is mature; Tyre & Quick-Lube because the deal velocity is fastest and the volume builds revenue momentum. These two verticals provide the cash-flow profile that funds the next waves.

**Wave 2 (Q2-Q3 2026): Body Shop + Dealer Service.** Body shop because the insurer-integration ecosystem (Tawuniya, Bupa, MEDGULF) is contained and addressable; Dealer Service because the OEM relationships built here become **strategic partnerships** that elevate the entire platform's brand. Dealer wins are slow but high-value.

**Wave 3 (Q3-Q4 2026): EV + Specialty/Performance + Mobile/Roadside.** EV because the market is small today but the strategic position matters for 2027-2030; Specialty because a handful of reference logos creates outsized brand halo; Mobile because the model is structurally interesting and the customer-acquisition flywheel (insurance-assistance referrals) compounds.

**Wave 4 (Q4 2026 - Q1 2027): Heavy Vehicle / Commercial.** Heavy is positioned last not because it's unimportant but because the buying cycles are longest (often involving government tender processes that take 6-9 months), and the platform should approach this segment with a track record of successful enterprise deployments in other verticals.

Each wave kicks off with: (a) the vertical playbook (this document family), (b) two reference customers signed, (c) a vertical-specific marketing campaign, (d) a vertical-specific landing page on the website, (e) a vertical-specific demo environment, and (f) two trained vertical sales specialists.

## 8. Common Pitfalls When Selling Vertically

Five common pitfalls undermine vertical playbooks if the GTM team is not disciplined:

**Pitfall 1: Demo creep.** The rep starts in the vertical demo but drifts into showing the broader platform. The buyer leaves overwhelmed. **Discipline: stay in the vertical for 80% of the demo; reserve the broader platform tour for the second meeting.**

**Pitfall 2: Generic case studies.** The rep shows a case study from a different vertical. The buyer notices and discounts the proof. **Discipline: build at least two case studies per vertical before the vertical is "open for sales."**

**Pitfall 3: Reference confusion.** The customer asks for a reference and the rep offers one from the wrong vertical. **Discipline: maintain a per-vertical reference customer list with explicit consent and refresh quarterly.**

**Pitfall 4: Configuration shortcuts.** The implementation consultant skips the vertical configuration profile and ships a generic config. The customer's first 30 days look like a horizontal platform, and they churn. **Discipline: the vertical configuration profile is a mandatory gate before go-live.**

**Pitfall 5: Marketing-Sales mismatch.** Marketing runs a horizontal campaign while Sales runs vertical motions. The leads that arrive don't fit the vertical pitch. **Discipline: marketing campaigns must be vertical-specific in any quarter where the corresponding vertical wave is active.**

## 9. Practical Use Cases — Where Vertical Plays Win Deals

### Use Case 1: Aramco Subsidiary Fleet Tender

A subsidiary of Saudi Aramco issues a tender for a workshop management system to support their 850-vehicle fleet across three workshops in the Eastern Province. The tender specifies SLA tracking, predictive maintenance, telematics integration with Geotab, and ZATCA-compliant invoicing. A horizontal-positioned competitor responds with a 60-page proposal listing every feature. SalisAuto responds with a 22-page Fleet Vertical proposal that begins "We built SalisAuto Fleet for operators exactly like you," includes named Aramco-style KPI dashboards in the appendix, references two other fleet customers, and quotes the Fleet Vertical pricing structure with the Telematics Integration add-on pre-included. SalisAuto wins.

### Use Case 2: Tawuniya-Approved Body Shop Network

A four-location body shop chain in Riyadh, all four sites Tawuniya-approved, is evaluating SalisAuto vs AutoLeap. AutoLeap's pitch is "we manage every aspect of your workshop." The SalisAuto rep arrives with the Insurance Repair Vertical playbook, opens with "let me show you how we cut Tawuniya claim cycle time from 14 days to 9 days," demos the Tawuniya MAS integration, and shows the parts-from-insurer workflow that eliminates the customer's most painful operational issue. AutoLeap's response, when asked about Tawuniya integration, is "we'll consider building that in a future release." SalisAuto wins.

### Use Case 3: Toyota Saudi Arabia Dealer Service Department

The head of service at a Toyota dealership in Jeddah is evaluating SalisAuto as a complement to their existing T-Connect DMS. The Dealer Service Vertical playbook leads with the customer-pay vs warranty-pay accounting separation, the OEM recall campaign workflow, and the explicit T-Care integration roadmap. The competitor pitches a generic workshop tool. The dealer signs because SalisAuto **understood the dealer's specific operational concerns** rather than presenting a generic feature list.

### Use Case 4: Lucid Service Centre at NEOM

A Lucid-authorised service centre near NEOM is evaluating workshop platforms. The buyer's hard requirement is a high-voltage safety SOP enforcement mechanism — they cannot allow uncertified technicians to work on the battery pack. The EV Service Vertical playbook demonstrates the technician certification module, the HV-work lockout, the HV PPE inspection log, and the battery diagnostics integration with Lucid UDS. The competitor offers basic technician scheduling. SalisAuto wins because it **takes EV safety seriously** rather than treating EVs as just another vehicle type.

### Use Case 5: Riyadh Quick-Lube Chain

A 12-location quick-lube chain in Riyadh is evaluating workshop software. The owner cares about three things: drive-through cycle time, parts margin, and ZATCA compliance. The Tyre & Quick-Lube Vertical playbook demonstrates the simplified 3-stage job card (intake → service → checkout), the parts margin dashboard, and ZATCA Phase 2 e-invoicing. The demo takes 25 minutes. The deal closes the next week with a Starter tier subscription × 12 locations plus the multi-location add-on.

## 10. Related Topics & Cross-References

- `theme_02_vertical_plays/01_fleet_management_vertical.md` — full Fleet vertical playbook
- `theme_02_vertical_plays/02_insurance_repair_vertical.md` — full Body Shop / Insurance vertical playbook
- `theme_02_vertical_plays/03_ev_service_vertical.md` — full EV vertical playbook
- `theme_02_vertical_plays/04_tire_quick_lube_vertical.md` — full Tyre & Quick-Lube vertical playbook
- `theme_02_vertical_plays/05_specialty_performance_vertical.md` — full Specialty / Performance vertical playbook
- `theme_02_vertical_plays/06_dealer_service_department_vertical.md` — full Dealer Service vertical playbook
- `theme_02_vertical_plays/07_mobile_service_roadside_vertical.md` — full Mobile / Roadside vertical playbook
- `theme_02_vertical_plays/08_heavy_vehicle_commercial_vertical.md` — full Heavy Vehicle / Commercial vertical playbook
- `theme_02_vertical_plays/99_discovered_additional_opportunities.md` — adjacent vertical opportunities
- `_TOPIC_FULL/02_market_and_business_context.md` — five-segment audience model, KSA market sizing
- `_TOPIC_FULL/06_modules_catalogue.md` — full module catalogue used in the per-vertical mapping
- `_TOPIC_FULL/19_white_label_multi_tenant.md` — multi-tenant architecture enabling per-vertical configuration
- `_TOPIC_FULL/26_sales_and_demo_materials.md` — sales motion that the vertical playbooks plug into
- `_TOPIC_FULL/27_pricing_and_sla_tiers.md` — base pricing structure that the per-vertical packaging extends

## 11. Sources & Further Reading

- `_ORGANIZED/business/market_audience_and_competition.md` — five-segment audience, 100+ pain points by audience type
- `_ORGANIZED/business/financials_and_gtm.md` — GTM motion, B2B partnership strategy
- `_ORGANIZED/business/impact_and_governance.md` — Vision 2030 alignment
- `_ORGANIZED/product_features/feature_catalog.md` — module catalogue source
- `_ORGANIZED/operations/multi_tenant_white_label.md` — multi-tenant configuration mechanics
- Saudi Vision 2030 — National Transformation Programme, Automotive Sector Strategy
- ZATCA Fatoora Phase 2 specification — XML invoice and TLV QR code standard
- MoCI (Ministry of Commerce) — automotive workshop licensing categories
- MoMRAH (Municipalities) — environmental and operating-licence categories for workshops

## 12. Audiences

- **Sales leadership** — owns the vertical-wave sequencing and quarterly quota allocation by vertical
- **Vertical sales specialists** — execute the per-vertical playbooks day-to-day
- **Vertical marketing managers** — produce per-vertical assets (decks, landing pages, case studies, webinars)
- **Implementation consulting team** — apply per-vertical configuration profiles to new tenants
- **Customer Success Managers** — manage per-vertical KPI dashboards and retention motions
- **Partner / Channel team** — match channel partners to verticals they specialise in
- **Product Management** — prioritises per-vertical feature investment based on TAM/SAM and customer feedback
- **Executive team / Board** — uses vertical TAM/SAM matrix for capital allocation and hiring decisions
- **Investors** — vertical addressability is the key driver of valuation multiples for vertical-SaaS plays
