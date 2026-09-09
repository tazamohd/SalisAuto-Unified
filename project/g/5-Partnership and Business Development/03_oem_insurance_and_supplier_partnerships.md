# OEM, Insurance and Supplier Partnerships

| | |
|---|---|
| **Audience** | Business development, product management, integrations engineering, legal |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_partner_program_tiers.md](01_partner_program_tiers.md) · [02_channel_playbooks.md](02_channel_playbooks.md) · `/c/docs/_WRITING/_PROJECT_PLANS/59_oem_relations_data_licensing.md` · `/c/docs/_WRITING/_PROJECT_PLANS/60_insurance_ecosystem_deep_dive.md` |

## Summary

Three partner categories touch the product itself rather than only distribution: vehicle manufacturers and their data providers, motor insurers, and parts suppliers. This document sets out the strategy, workflow connections, phasing, compliance rules and KPIs for each, from the OEM relations and data licensing strategy (plan 59), the insurance ecosystem deep dive (plan 60), the partnership ecosystem plan (plan 17) and the Theme 7 deep dives.

## OEM relations and data licensing

### Principles

1. OEM relationships are leveraged for data and credibility, not pursued for distribution.
2. Avoid OEM-funded software arrangements that would compromise positioning.
3. Pay for what is needed; do not lock in for more.
4. Build vendor-agnostic abstractions internally.
5. Prepare for OEM consolidation in the GCC.
6. Do not compete with OEM dealer service centres; complement independent and multi-brand garages; respect OEM data ownership; seek no exclusivity.

### Priority OEMs in Saudi Arabia

Toyota / Lexus (about 30% share via Abdul Latif Jameel), Hyundai / Kia / Genesis (Mohamed Yousuf Naghi Motors), Nissan / Infiniti (Petromin Nissan), Ford, GM brands, Mercedes-Benz / BMW / Audi, MG (Auto World) and Geely, Honda, Mazda, and Lucid (manufactured in-Kingdom through the PIF joint venture). Distributor relationships are often more strategic than OEM headquarters.

### Data wanted

| Data | Use |
|---|---|
| Full VIN decode | Faster, more accurate intake (today via NHTSA and stored decode) |
| OEM service intervals | Reminder system |
| Technical service bulletins | Diagnostic accuracy |
| Recall lookup | Compliance and customer alerts at intake |
| Repair procedures where licensable | Technician guidance |
| Parts catalog cross-reference | Quoting accuracy; OE to aftermarket maps |
| Warranty status | Customer transparency |
| Connected-vehicle telematics APIs | Telematics strategy (plan 58) |

### Engagement tiers

| Tier | Approach | Trade-off |
|---|---|---|
| A: data aggregators | License from Mitchell 1 or ALLDATA-class providers | Fast, less negotiation; costs stack, coverage gaps |
| B: direct OEM licensing | Negotiate per OEM, often via the Saudi distributor | Better data, lower long-term cost; slow procurement |
| C: commercial OEM partnership | Co-marketing, fleet programmes | Pursue selectively; never exclude competing OEMs |

### Contracts and architecture

Standard data-licensing terms reviewed by legal: usage caps, audit rights, data restrictions, PDPL clauses, annual renewals, exit clauses with no perpetual lock-in. Internally an "OEM Data Service" abstracts the source with adapters per provider, a unified schema and multi-source fallback (VIN decode tries OEM first, then aggregator). Recall and TSB checks run automatically on VIN with alerts to the customer portal and a flag for the advisor at intake.

## Insurance ecosystem

### Positioning

SALIS AUTO is not an insurer; it is the workflow connector between insurers and their panel garages. A typical Saudi body shop earns 60 to 80% of revenue from insurance-paid work, so insurance integration is the central commercial mechanism for the body-shop vertical. Regulator: the Insurance Authority (payments and related rules under SAMA). Major insurers: Tawuniya, Walaa, Salama, MEDGULF, AXA Cooperative and others; Tameeni-type aggregators are distribution layers, not workflow systems.

### Workflow connections

1. **Claim intake at the garage.** Capture insurance reference at check-in, identify panel arrangement, pre-populate insurer-required photo and dossier fields.
2. **Estimate to insurer.** Structured estimate per insurer template with photo evidence; direct-billing flag.
3. **Approval.** Adjuster reviews via portal or API: approve, counter or decline; garage proceeds or revises.
4. **Repair completion.** Final photos, invoice generated, direct-billing settlement or customer billing with reimbursement path.
5. **Settlement and reconciliation.** Payments matched to claims, receivables visible, disputes flagged.

### Phasing

| Phase | Timing | Scope |
|---|---|---|
| 1 | Year 2 | Standard insurer-claim object model, manual adjuster upload portal, photo and document handling, one insurer pilot |
| 2 | Year 2 second half | API integration with one or two priority insurers, direct billing live, claim status sync |
| 3 | Year 3 | Three to five insurers integrated, customer-facing claim status in the portal, analytics for panel managers |

Standardisation targets: claim dossier format, photo metadata (angle, mileage, plate), estimate line-item taxonomy, approval status taxonomy, settlement reconciliation rules. Commercially the module is an add-on for Pro and above tiers, with possible insurer-side portal fees or rebates.

### Compliance and Saudi specifics

PDPL on personal data, Insurance Authority regulations, sector data-sharing agreements, explicit customer consent before insurer data is shared. Cash-claim culture coexists with direct billing; photo evidence is highly valued; adjusters expect a mobile-first, Arabic-register experience.

### Insurance KPIs

| KPI | Target |
|---|---|
| Insurer integrations live | 3 by end of Year 3 |
| Insurance-claim job cards processed | 25,000+ by end of Year 3 |
| Median time to insurer approval | under 24 hours |
| Median time to settlement | under 30 days |
| Claim dispute rate | under 5% |
| Customer NPS lift on claim flow | +10 points or more |
| Insurer partner NPS | above 4 of 5 |

## Parts supplier ecosystem

| Phase | Timing | Scope |
|---|---|---|
| 1 Pilot | Year 2 | Five Saudi distributors as catalog partners; catalog ingestion and pricing API; in-app ordering; distributor receives POs via portal or API |
| 2 Marketplace | Year 2+ | Multi-distributor catalogs, bid and best-price routing, commission rebate, supplier ratings and SLA tracking |
| 3 Financing | Year 3 | Working-capital financing for parts orders via SAMA-licensed lenders with revenue share |

Marketplace economics: workshops pay nothing; suppliers pay tiered take-rates (5% Verified, 4% Certified, 3% Preferred), listing fees and optional promoted placement. Reputation scoring, dispute resolution and cross-border flows are defined in the Theme 7 parts-network economics paper. Catalog cross-reference maintenance follows the master data catalog strategy (plan 40).

## Equipment and payment partners (supporting)

- Diagnostic and tooling vendors (Bosch, Hella Gutmann, Launch, Autel, Snap-on) integrate through the technology partner programme and can co-sell equipment-plus-software bundles.
- Payment providers: two primary gateways (Hyperpay, Moyasar) in parallel with tenant-level routing and failover; Mada mandatory, Apple Pay and STC Pay required; volume discounts negotiated at 200 tenants.
- Messaging: WhatsApp Business via Twilio and Unifonic for redundancy; SMS Unifonic primary; push via Firebase.

## Open items

- Confirm the first insurer pilot partner and the target date.
- Confirm which OEM data aggregator is licensed today for VIN, TSB and recall data.
- Confirm the five pilot parts distributors.
