# Dealer Service Department Vertical — The OEM Dealership Service Playbook

## Executive Summary

The Dealer Service Department vertical is SalisAuto's **most strategically important vertical** in 2026 — the gateway to OEM partnerships that elevate the entire platform's positioning across every other vertical conversation. The KSA dealer service market comprises approximately **2,800 dealer service departments** generating SAR 1.9 billion in annual workshop revenue (separate from new and used vehicle sales which add another SAR 38 billion). The KSA OEM ecosystem is dominated by Toyota (Abdul Latif Jameel as the long-standing distributor, ~28% market share), Hyundai (Mohamed Yousuf Naghi Motors, ~14%), Nissan (Petromin, ~9%), MG (Al-Haddad as the rising-share entrant, ~6%), Honda, Mitsubishi, Mazda, Ford, GM/Chevrolet, the German trio (Mercedes-Benz, BMW, Audi), and the rapidly-growing Chinese brands. Each dealer service department operates inside a tight OEM operational envelope: the **DMS** (Dealer Management System) is OEM-mandated or OEM-recommended (Toyota's Toyota Connected service ecosystem, Hyundai's BlueLink integration, Nissan's NissanConnect, the legacy CDK and Reynolds platforms), and the service workflow must produce data the OEM consumes for warranty audit, recall execution, customer satisfaction reporting, and operational benchmarking. SalisAuto's positioning is **not to replace the OEM DMS** — that fight is unwinnable in the short term — but to **complement it** with deeper workshop operational depth, ZATCA compliance, multi-brand support (for the increasingly common multi-brand dealer groups), and a unified customer experience across the dealer's service, parts, and (where relevant) body shop divisions. The vertical buyer is the **Service Department Head** (reporting to a Dealer Principal who in turn reports to the OEM importer). Sales cycles are long (6-9 months) but ARR is high (SAR 90,000-240,000 per dealer service department). This document is the canonical Dealer Service vertical playbook.

## Table of Contents

1. [Vertical Landscape — The KSA Dealer Service Market](#1-vertical-landscape--the-ksa-dealer-service-market)
2. [The Service Department Head Buyer Profile](#2-the-service-department-head-buyer-profile)
3. [Warranty Integration with OEM Systems](#3-warranty-integration-with-oem-systems)
4. [Recall Management Workflow](#4-recall-management-workflow)
5. [Customer-Pay vs Warranty-Pay Accounting](#5-customer-pay-vs-warranty-pay-accounting)
6. [OEM Reporting Requirements](#6-oem-reporting-requirements)
7. [DMS Integration Architecture](#7-dms-integration-architecture)
8. [Multi-Brand Dealer Group Considerations](#8-multi-brand-dealer-group-considerations)
9. [Configuration Profile](#9-configuration-profile)
10. [Sales Motion — The 6-9 Month Cycle](#10-sales-motion--the-6-9-month-cycle)
11. [Competitive Positioning](#11-competitive-positioning)
12. [Practical Use Cases](#12-practical-use-cases)
13. [Related Topics & Cross-References](#13-related-topics--cross-references)
14. [Sources & Further Reading](#14-sources--further-reading)
15. [Audiences](#15-audiences)

## 1. Vertical Landscape — The KSA Dealer Service Market

The KSA OEM landscape can be summarised in three named groupings.

**Mass-market Japanese and Korean.** Toyota (Abdul Latif Jameel, by far the largest distributor in KSA across multiple businesses), Hyundai (Mohamed Yousuf Naghi Motors, growing share), Nissan (Petromin Group), Honda (Honda Saudi Arabia), Mitsubishi (Al-Habtoor), Kia (Al-Jabr), Mazda (Haji Husein Alireza), Suzuki (United Motors). The mass-market segment is the bulk of the service market by volume — many vehicles, frequent service, modest per-job revenue.

**Chinese OEM expansion.** MG (Al-Haddad's success story over the last five years), Geely (multiple distributor partnerships), BYD (Al-Mansour Automotive — also covered in EV vertical), Chery (United Motors), Great Wall, JAC, ORA (the EV brand). The Chinese segment is the **fastest-growing** in KSA, driven by competitive pricing, increasing quality perception, and dealer network expansion. Many service departments in this segment are 2-4 years old and actively investing in workshop technology.

**Premium German and American.** Mercedes-Benz (Juffali Automotive), BMW (Mohamed Yousuf Naghi Motors — same group as Hyundai), Audi (Samaco Automotive), Ford (Saudi Lincoln), GM/Chevrolet/GMC (Aljomaih Automotive). Lower volume than mass-market, but higher per-job revenue and tighter OEM brand-standards enforcement.

A typical dealer service department in KSA operates with 6-22 service bays, 12-45 technicians, 1,200-6,500 active vehicles in regular service, and generates SAR 18-65 million in annual workshop revenue (separate from parts retail and warranty parts).

The vertical SAM is SAR 42-65 million ARR — meaningful in absolute terms and disproportionately important in strategic terms because the OEM partnerships unlocked through dealer service deals translate into co-marketing, vehicle-data partnerships, and the brand-credibility that closes deals in every other vertical.

## 2. The Service Department Head Buyer Profile

The Service Department Head is a complex buyer who reports to a Dealer Principal but answers operationally to the OEM. Their KPIs are dictated partly by the dealership P&L and partly by the OEM's service performance scorecard.

Their evaluation criteria for workshop software:

**Will it satisfy the OEM scorecard?** The OEM scorecard typically measures: customer satisfaction (CSI — Customer Satisfaction Index), service capacity utilisation, warranty claim approval rate, recall completion rate, parts availability, technician productivity, and first-time-fix rate. Each metric is reported monthly to the OEM, and dealer ranking on these metrics affects (a) dealer franchise renewal terms, (b) per-vehicle bonus payments, (c) participation in OEM marketing campaigns, and (d) regional dealer-of-the-year recognition. The platform must produce the scorecard data accurately.

**Will it integrate with the OEM DMS?** The OEM-mandated or OEM-recommended DMS is the system of record for OEM-facing reporting. SalisAuto must integrate without creating data-reconciliation headaches.

**Will it improve dealership operations?** The Service Department Head is also evaluated by the dealership P&L. Workshop margin, bay utilisation, technician productivity, and parts attach rate are the dealership-internal metrics. The platform must move these metrics measurably.

**Will it handle the warranty / customer-pay split correctly?** Warranty work is paid by the OEM at OEM-negotiated rates; customer-pay work is at retail rates. The accounting must separate cleanly with correct ZATCA invoicing on the customer-pay side and accurate warranty submission on the OEM side.

**Will the dealer principal approve?** The Dealer Principal ultimately approves software spend. The Service Department Head needs the platform to support a compelling business case for the principal.

## 3. Warranty Integration with OEM Systems

Warranty integration is the technical core of the Dealer Service vertical. SalisAuto's approach is to **wrap rather than replace** the OEM warranty system — the dealer continues to file warranty claims through the OEM's mandated system, but SalisAuto provides the workflow that prepares the claim accurately and completely.

The standard warranty workflow:

**Warranty eligibility check.** When a job card is created, the platform checks the vehicle's warranty status against the OEM's warranty terms (in-warranty, expired-warranty, extended-warranty, certified-pre-owned warranty). The check uses vehicle build date, mileage at intake, and any prior warranty claims. The result drives downstream workflow — eligible jobs proceed to warranty claim preparation; ineligible jobs default to customer-pay.

**Symptom-cause-correction (SCC) documentation.** OEM warranty claims require structured SCC documentation: customer-reported symptom, diagnosed cause, performed correction. SalisAuto's job card includes structured SCC fields with OEM-specific repair codes (Toyota TIS codes, Hyundai G-code library, Nissan NSP codes, etc.) that map to the OEM's claim form.

**Pre-authorisation.** For high-cost warranty work, OEMs require pre-authorisation. The platform's pre-auth workflow submits the diagnostic evidence to the OEM, captures the authorisation number, and gates work until authorisation is received.

**Photo evidence.** Warranty claims require photographic evidence of the failed part. The platform's photo capture workflow ensures photos meet OEM specifications (part visible, part number visible where applicable, condition clearly visible).

**Parts traceability.** Warranty parts are sourced from the OEM parts system. The platform records the OEM parts order number, the part receipt confirmation, and the part installation evidence.

**Claim submission.** The completed job card data is exported to the OEM warranty claim form. For OEMs with API access (Toyota T-Care, Hyundai G-Care, Nissan NCMS, BMW DCS), submission is direct. For OEMs without API access, the platform generates the claim PDF/data file and the dealer staff uploads to the OEM portal.

**Claim status tracking.** Submitted claims have status (submitted, under review, approved, partial-approval, rejected). The platform tracks status and surfaces rejected claims for review.

**Reimbursement reconciliation.** When OEM reimbursements arrive, the platform reconciles to the corresponding warranty claims, identifies unreimbursed claims, and triggers follow-up.

## 4. Recall Management Workflow

Recalls are an OEM-driven workflow that the dealer service department executes. The dealer service department's recall completion rate is a critical OEM scorecard metric — and a public-safety obligation.

SalisAuto's Recall Management Workflow:

**Recall import.** OEM recall bulletins are imported (typically as structured data from the OEM's bulletin system). The bulletin specifies: recall ID, affected VIN range or specific VINs, recall reason, repair procedure, parts required, labour time, expected campaign duration.

**Affected vehicle identification.** The platform cross-references affected VINs with the dealer's customer database. Matched vehicles are flagged as having an open recall.

**Proactive customer outreach.** The platform initiates outreach campaigns through SMS, email, WhatsApp, and customer-portal notification. Outreach is tracked per VIN with attempts logged.

**Recall scheduling.** Customers who respond are scheduled into appointments with the recall pre-populated as the visit reason. The platform reserves the time and parts required by the recall procedure.

**Recall execution.** When the vehicle arrives, the job card is pre-populated with the recall details. The technician follows the OEM procedure, captures the required evidence, and closes the recall job.

**OEM recall completion reporting.** The completed recall is reported back to the OEM (via DMS or via OEM-specific reporting tool). The dealer's recall completion rate increments.

**Recall campaign reporting.** The Service Department Head sees a recall-campaign dashboard with affected vehicles, completion rate, outreach effectiveness, and at-risk metrics.

```
┌──────────────────────────────────────────────────────────────────────────┐
│   RECALL CAMPAIGN DASHBOARD — RC-2026-FA-018 Fuel Pump Replacement      │
├──────────────────────────────────────────────────────────────────────────┤
│   Affected VINs:        1,847                                            │
│   Customer-Identified:  1,612  (87.3%)                                   │
│   Outreach Attempted:   1,612  (100.0% of identified)                    │
│   Appointment Booked:     984  (61.0% of contacted)                      │
│   Recall Completed:       847  (45.8% of affected, target 90%)           │
│   At-Risk (3+ outreach):  168                                            │
│                                                                          │
│   Campaign Days Remaining: 142 (target completion: Apr 14)               │
│   OEM Compliance: ON TRACK (projected 91.2%)                             │
└──────────────────────────────────────────────────────────────────────────┘
```

## 5. Customer-Pay vs Warranty-Pay Accounting

The fundamental accounting fact in dealer service is the separation between customer-pay work (paid by the customer at retail rates with VAT and ZATCA invoice) and warranty-pay work (paid by the OEM at OEM-negotiated labour rates with no end-customer invoice). A job card may contain both — for example, a vehicle in for a warranty fuel pump replacement may also receive a customer-paid brake service while in the bay.

SalisAuto's accounting workflow handles this with line-level pay-type assignment:

**Line-level pay-type flag.** Every line item on a job card is flagged as warranty-pay or customer-pay (or partial — some lines split between the two, e.g., when a warranty repair causes incidental damage that the customer accepts responsibility for).

**Differentiated pricing.** Warranty-pay lines use OEM labour rates and OEM parts pricing; customer-pay lines use dealer retail rates. The same job card uses both pricing structures correctly.

**Differentiated invoicing.** At job close, two outputs are generated: (a) a customer invoice covering only the customer-pay lines, with ZATCA Phase 2 e-invoice format, and (b) a warranty claim package covering only the warranty-pay lines, formatted to the OEM's specification.

**Differentiated accounting.** The accounting module records customer-pay revenue at retail rates with VAT, and warranty revenue at OEM rates as a separate account. Cost of goods sold, parts margins, and labour cost allocations follow.

**Reconciliation.** When OEM warranty reimbursements arrive, they are matched against the warranty-pay accounts. Unmatched claims are flagged for review.

This dual-track accounting is **complex** and is the single feature most likely to disqualify a workshop platform from a dealer service evaluation. Platforms that handle only customer-pay accounting simply don't fit the dealer service market.

## 6. OEM Reporting Requirements

Beyond warranty claims and recall completion, OEMs require regular reporting on dealership service operations. The reporting requirements vary by OEM but typically include:

**Customer Satisfaction Index (CSI) survey administration.** The OEM dispatches customer surveys after service visits (some OEMs run their own survey; some delegate to the dealer with OEM-specified methodology). The platform exports closed-job customer contact details to the survey tool and ingests survey results back.

**First-Time-Fix rate.** Percentage of vehicles that don't return for the same complaint within 30 days. The platform calculates and reports this.

**Service capacity utilisation.** Bay-hours used as a percentage of available. Reported weekly or monthly.

**Parts attach rate.** Average parts revenue per labour hour. An indicator of upsell effectiveness and parts margin.

**Technician productivity.** Billable hours per technician per day, against the OEM-benchmark.

**Warranty claim approval rate.** Percentage of warranty claims approved on first submission (high = good documentation, low = quality issues).

**Recall completion rate.** Percentage of affected vehicles in the dealer's customer base completed within the recall campaign period.

SalisAuto produces all of these reports as standard exports, formatted to each OEM's required structure. The Service Department Head can submit OEM reports without manual data manipulation.

## 7. DMS Integration Architecture

The dealer's existing DMS is the system of record for OEM-facing reporting and for cross-departmental dealership data (service + sales + parts + finance & insurance). SalisAuto integrates with the DMS rather than displacing it.

The integration pattern:

**Customer & vehicle master.** The DMS is authoritative for customer master and vehicle master records. SalisAuto syncs customer and vehicle records from the DMS, with bidirectional updates for fields SalisAuto owns (workshop-specific data like maintenance history).

**Warranty claim export.** Warranty claims prepared in SalisAuto are exported to the DMS, which then forwards to the OEM. The export uses the DMS's claim import format.

**Customer-pay invoice import.** Customer-pay invoices generated in SalisAuto are imported into the DMS for cross-dealership reporting (so that the Finance & Insurance department sees the customer's service spend).

**Parts inventory synchronisation.** Parts inventory is shared between SalisAuto's parts module and the DMS's parts module. Sync ensures both systems see real-time inventory state.

**Service appointment synchronisation.** Appointments booked in SalisAuto appear in the DMS calendar and vice versa.

SalisAuto's named DMS integrations:

- **Toyota T-Connect / T-Care** (the Toyota dealer system)
- **Hyundai BlueLink Dealer / G-Care** (Hyundai dealer warranty and service)
- **Nissan NissanConnect / NCMS** (Nissan dealer system)
- **CDK Global Dealer Management** (the most common multi-brand DMS in KSA)
- **Reynolds & Reynolds** (smaller KSA presence but used by some dealers)
- **Autoline / Keyloop** (used by some European-brand dealers)
- **MG Dealer System** (proprietary, integrated through Al-Haddad)
- **Generic CSV / Email export** for DMS systems without API

## 8. Multi-Brand Dealer Group Considerations

A growing share of KSA dealer service operations are run by **multi-brand dealer groups** — a single corporate entity operating dealerships for multiple OEMs. Examples: Abdul Latif Jameel (Toyota, Lexus, Daihatsu, MG via various sub-brands), Mohamed Yousuf Naghi Motors (Hyundai, BMW), Petromin Group (Nissan, Renault, KIA in various businesses), Samaco Automotive (Porsche, Audi, Lamborghini, Volkswagen).

For these groups, SalisAuto provides:

**Multi-brand multi-tenant configuration.** The group operates as a multi-tenant deployment with one tenant per brand (or per dealer department, depending on the group's reporting structure). The group's executive layer sees aggregated dashboards across brands; each brand's service department operates within its tenant.

**Cross-brand customer view (with consent).** A customer who owns a Toyota at one of the group's dealerships and a Lexus at another can be unified in a master customer record (with explicit consent) for marketing and customer-experience purposes.

**Brand-specific compliance.** Each brand's specific OEM warranty workflow, recall workflow, scorecard reporting, and DMS integration runs in the appropriate brand's tenant.

**Group-level financial consolidation.** The 10-module bilingual accounting suite supports group-level financial consolidation across brands.

## 9. Configuration Profile

The Dealer Service vertical configuration activates approximately 55-65 modules.

**Mandatory modules (40):** All ICE-standard modules plus the Dealer-specific: Warranty Workflow, Recall Management, Customer-Pay/Warranty-Pay Accounting Separation, OEM Reporting Module, DMS Integration Module, OEM Diagnostic Integration, OEM Parts System Integration, Pre-Authorization Workflow, CSI Survey Integration, First-Time-Fix Tracking, Bay-Hour Utilization Tracking, Parts Attach Rate Tracking, Multi-Brand Configuration (for groups).

**Recommended modules (15):** Customer Loyalty Program (premium for service-loyal customers), Marketing Hub (for service-marketing campaigns), Multi-Location, Document Management, Customer Feedback (NPS), Performance Reviews, ISO 9001 QMS, Vehicle History, Predictive Maintenance AI, AI Service Advisor, Voice Commands, Mobile Technician App, Live Service Tracking, Digital Signatures, AR Service Bay.

**Custom fields:**

- `vin` (string, validated)
- `oem_brand` (enum)
- `warranty_status` (enum: in / expired / extended / cpo)
- `warranty_terms_id` (foreign key to warranty terms master)
- `oem_repair_code` (string)
- `oem_part_number` (string)
- `pay_type` (enum: customer / warranty / split — per line)
- `recall_campaign_ids` (list)
- `csi_survey_status` (enum)
- `oem_pre_auth_number` (string)

**Workflow customisations:** Warranty eligibility check at job open; SCC documentation gates; pre-authorisation workflow for high-cost warranty; recall integration with job opening; dual-output close (customer invoice + warranty claim).

**Dashboards exposed by default (12):** OEM Scorecard (CSI / FTF / capacity / attach), Warranty Claim Status, Recall Campaign Progress, Customer-Pay vs Warranty-Pay Revenue, Technician Productivity, Parts Availability, Bay Utilization, Outstanding Authorisations, Customer Satisfaction, Service-to-Sales Pipeline, Warranty Approval Rate, Reconciliation Status.

**Integrations activated:** OEM-specific DMS, OEM diagnostic tools, OEM parts systems, OEM warranty systems, OEM recall feeds, OEM CSI survey, ZATCA, MADA.

## 10. Sales Motion — The 6-9 Month Cycle

The Dealer Service sales cycle runs **6-9 months** for single-dealership opportunities and **9-15 months** for multi-brand dealer groups. The motion:

**Month 1: Discovery with Service Department Head.** Map current DMS, OEM relationships, scorecard performance, pain points. Identify the one OEM scorecard metric where SalisAuto can move the needle most.

**Month 2: Demo with Service Department Head + IT.** Vertical demo, including DMS integration architecture. IT team validates integration feasibility.

**Month 3-4: Dealer Principal engagement.** Service Department Head sponsors a meeting with the Dealer Principal. SalisAuto presents the business case: scorecard improvement, customer-pay/warranty-pay accounting accuracy, multi-brand group economics (for groups).

**Month 4-5: OEM importer engagement (when relevant).** For OEMs with software-stack approval requirements, SalisAuto engages the importer to demonstrate compliance.

**Month 5-7: Pilot definition and execution.** 90-day pilot at one dealership location with measurable scorecard targets.

**Month 7-9: Negotiation and signature.** Procurement, legal, contract terms, implementation timeline.

**Month 9+: Implementation.** Phased rollout, typically location-by-location for multi-location groups.

The OEM importer engagement is the highest-leverage step. An OEM importer who endorses SalisAuto for their dealer network unlocks **multiple dealerships** in a single relationship.

## 11. Competitive Positioning

The Dealer Service competitive set is dominated by OEM-mandated DMS systems and incumbent multi-brand DMS platforms.

**vs OEM DMS (T-Care, G-Care, etc.).** "Use T-Care for what T-Care is built for — warranty submission to Toyota. Use SalisAuto for what T-Care doesn't do well — customer-pay workshop operations, multi-brand if you have multiple brands, modern customer portal, ZATCA Phase 2."

**vs CDK Global / Reynolds & Reynolds.** "CDK is a 1990s architecture in a SaaS wrapper. SalisAuto is cloud-native, Arabic-native, AI-native, and built for KSA from day one. Your implementation is faster, your ZATCA story is cleaner, your customer experience is differentiated."

**vs Autoline / Keyloop.** "Autoline is competent but generic for the global European market. SalisAuto is built for KSA — your ZATCA, MADA, Najm, GOSI, Nitaqat integrations are out of the box, not customisations."

**vs Keeping current DMS and adopting nothing else.** "Your current DMS handles OEM reporting. It doesn't handle the customer-experience differentiation, the multi-brand consolidation, the modern KPI dashboard your Service Department Head needs to defend the budget. SalisAuto fills the gap."

## 12. Practical Use Cases

### Use Case 1: Toyota Dealership in Jeddah — Abdul Latif Jameel

A Toyota dealership in Jeddah (under Abdul Latif Jameel) with 16 service bays, ~5,200 vehicles in active service. Pain: CSI score stuck at 72 (target 80+), customer-pay revenue not growing despite vehicle parc growth. SalisAuto deployment configures the Dealer Service vertical, integrates with T-Care, activates the Customer Loyalty Program for service-only members, and runs marketing campaigns for service-due customers. **Results in 9 months:** CSI to 81, customer-pay revenue up 22%, first-time-fix rate up 8 points. **ARR:** SAR 165,000 plus SAR 58,000 implementation.

### Use Case 2: MG Multi-Location Dealer Network — Al-Haddad

Al-Haddad operates the MG distribution and dealer network in KSA across 18 service locations. Pain: rapid growth has outpaced the existing DMS; OEM scorecard reporting is manual and slow. SalisAuto deployment is a network-wide rollout with MG-specific configuration: MG diagnostic integration, MG warranty workflow, network-wide consolidated reporting. **ARR:** SAR 920,000 plus SAR 285,000 implementation.

### Use Case 3: Hyundai Dealership in Riyadh — Mohamed Yousuf Naghi Motors

A Hyundai dealership in Riyadh with 12 service bays, ~3,800 vehicles in active service. SalisAuto deployment integrates with the Hyundai G-Care system. Focus on recall completion rate (the dealership's weakest OEM metric). **Results:** recall completion rate from 67% to 91% within 6 months; OEM rewards include increased per-vehicle warranty rate. **ARR:** SAR 142,000 plus SAR 48,000 implementation.

### Use Case 4: Multi-Brand Group — Samaco Automotive

Samaco operates Porsche, Audi, Lamborghini, Volkswagen, and Bentley brands in KSA. SalisAuto deployment is a multi-brand multi-tenant configuration combining the Dealer Service vertical with elements of the Specialty vertical for the luxury brands. **ARR:** SAR 685,000 plus SAR 245,000 implementation.

### Use Case 5: Nissan Dealership Pursuing OEM Recognition

A Nissan dealership in Dammam targeting Nissan Saudi Arabia's regional Dealer of the Year recognition (which requires specific scorecard metrics). SalisAuto deployment is targeted at the scorecard metrics, with weekly KPI tracking and improvement coaching from the CSM. **Results:** dealership achieves Dealer of the Year recognition. **ARR:** SAR 124,000 plus strategic value.

## 13. Related Topics & Cross-References

- `theme_02_vertical_plays/00_theme_overview.md`
- `theme_02_vertical_plays/02_insurance_repair_vertical.md` — overlap on dealer-affiliated body shops
- `theme_02_vertical_plays/03_ev_service_vertical.md` — overlap on EV dealer service
- `theme_02_vertical_plays/05_specialty_performance_vertical.md` — overlap on luxury dealer service
- `_TOPIC_FULL/06_modules_catalogue.md`
- `_TOPIC_FULL/10_integrations.md`
- `_TOPIC_FULL/16_accounting_and_finance.md` — dual-track accounting

## 14. Sources & Further Reading

- Abdul Latif Jameel — Toyota and Lexus KSA
- Mohamed Yousuf Naghi Motors — Hyundai and BMW KSA
- Petromin Group — Nissan, Renault KSA
- Al-Haddad — MG KSA
- Toyota T-Connect dealer system documentation
- Hyundai BlueLink documentation
- CDK Global Dealer Management
- ZATCA Phase 2 dealer-service-specific guidance

## 15. Audiences

- **Dealer Service vertical sales specialists** (typically senior reps with OEM relationship experience)
- **Service Department Heads** — primary buyer
- **Dealer Principals** — approval authority
- **OEM importers and dealer development teams** — strategic channel
- **OEM Service Operations leaders** — endorsement authority
- **Implementation consultants** — apply the dealer vertical configuration
- **CSMs** — manage OEM scorecard motion
- **Marketing** — produces dealer vertical assets (often co-branded with OEM)
- **Partner team** — manages OEM importer partnerships
