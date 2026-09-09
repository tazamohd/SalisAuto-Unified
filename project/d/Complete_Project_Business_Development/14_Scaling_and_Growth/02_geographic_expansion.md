# Geographic Expansion

| | |
|---|---|
| **Audience** | Founder, board, country leads, finance, legal and compliance, marketing |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_multi_branch_and_enterprise_scaling.md](01_multi_branch_and_enterprise_scaling.md), [03_platform_scaling_and_capacity.md](03_platform_scaling_and_capacity.md), [../05_Legal_and_Regulatory_Setup/](../05_Legal_and_Regulatory_Setup/), <../../Lettered_Project_Structure/N Scaling and Growth/> |

## Summary

SALIS AUTO expands in a fixed order: Riyadh first, then the Kingdom's other cities, then the UAE and Bahrain, then Kuwait, Qatar and Oman, with Egypt and Jordan on the longer horizon. This document sets out the sequence and its timing, the UAE and Bahrain entry packages in enough detail to plan against, the scoping briefs for the three remaining Gulf markets, and the gates that must be passed before any country is entered. Each market is treated as a discrete entry package, never as a feature flag.

## The expansion sequence

| Stage | Market | Timing | Revenue plan |
|---|---|---|---|
| 1 | Riyadh | Year 1 | $1.1M |
| 2 | Saudi cities (Jeddah, Dammam and onward) | Year 2 | $2.25M |
| 3 | GCC, led by the UAE at month 27 and Bahrain at month 30 | Year 3 | $4.5M |
| 4 | Oman, Kuwait, Qatar | Year 4 candidates, go or no-go after Series A | Scaled from the UAE and Bahrain plans |
| 5 | Egypt, Jordan | Later horizon | `[to confirm]` |

International preparation starts before the UAE launch: a country lead (contractor first) is recruited at month 25, country-specific marketing budget opens at month 27, and the target is eight paying tenants across the UAE and Bahrain by month 30.

## UAE entry package

The UAE shares enough business culture and regulatory shape with Saudi Arabia to adapt rather than rebuild, but differs on e-invoicing model, mainland versus free-zone setup and payment rails.

| Area | Plan |
|---|---|
| Entity | Branch or wholly-owned LLC, mainland or free zone per adviser; UAE-licensed bank account; lightweight Dubai presence |
| E-invoicing | Federal Tax Authority (FTA) framework; signer adapted from the ZATCA code base with UBL conformance to the UAE specification; sandbox and production environments; rollout per FTA cadence |
| Tax | 5% VAT with TRN registration and monthly or quarterly returns; 9% corporate tax above threshold |
| Data and labour | UAE-hosted customer data with documented controls and cross-border agreements for backups; UAE Labour Law contracts, Wage Protection System enrolment, Emiratisation |
| Localisation | UAE Arabic register; AED; Saturday-Sunday weekend; Gregorian primary with Hijri where customary; Makani and Emirate addressing; Emirate plate formats; luxury-skewed VIN decode |
| Payments | Regional acquirers through existing partners; Visa and Mastercard dominant; Apple Pay; UAE PASS where relevant; local wallets considered |
| Go-to-market | Dubai, Sharjah and Abu Dhabi first; one to two channel partners; relocated AE or local hire; independent garages of 5 to 20 bays and multi-branch chains; AED-tiered pricing; Automechanika Dubai; Khaleej Times and Gulf News; UAE accounting community |
| Operations and hiring | UAE-based Arabic-speaking customer success; UAE hours with Saudi overlap; WhatsApp Business UAE number; sales lead, one CSM, optionally one SDR; other functions stay in Saudi Arabia |
| Legal | UAE-jurisdiction contracts, consumer-protection rules where the portal serves end consumers, updated data-processing addenda |

| Phase | Window | Outcome |
|---|---|---|
| Pre-launch | Months 22 to 27 | Entity, banking, UAE lead hired, FTA sandbox |
| Soft launch | Months 27 to 29 | 5 paying tenants and 1 chain pilot |
| Public launch | Month 29 | Press and go-to-market live |
| Scale | Month 30 onward | Channel programme; 20 tenants by end of Year 3 |

UAE targets: 8 paying tenants and one multi-branch chain by month 30; 20 tenants and AED 1.0M ARR by end of Year 3; 90% logo retention; zero FTA compliance issues; sales cycle under 21 days for the entry tier and under 60 days above it; partner-sourced pipeline of 25% by end of Year 3. Specific risks are a crowded competitive field (GaragePlug is already strong), high commercial costs, free-zone trade-offs and more demanding consumer expectations of the customer portal.

## Bahrain entry package

Bahrain is a smaller market chosen as a deliberate stepping stone: an efficient regulator, a dense aftermarket per capita, and a credible test of product portability before Kuwait, Qatar and Oman.

| Area | Plan |
|---|---|
| Entity | Branch or WLL per adviser; Bahraini bank; co-working office; relocated CSM or local hire |
| Compliance | 10% VAT with NBR registration; e-invoicing tracked and built for NBR alignment when published; Bahrain Labour Law, Bahrainisation quotas (LMRA), wage protection; Bahrain Personal Data Protection Law (2018) |
| Localisation | Bahraini Arabic register close to Saudi; BHD, where price-display precision matters; Bahraini plate format |
| Payments | Benefit Payment Gateway as standard; Apple Pay; Visa and Mastercard |
| Go-to-market | Manama, Muharraq and Riffa; one channel partner; direct outreach through GCC connections; independents of 3 to 15 bays and some fleets; BHD-tiered pricing; Chamber of Commerce relationships |
| Operations | Customer success shared with the UAE, a named Bahrain CSM by month 33 if volume warrants; one CSM and sales-lite hybrid hire |

| Phase | Window | Outcome |
|---|---|---|
| Pre-launch | Months 28 to 30 | Entity, banking, CSM hired |
| Soft launch | Months 30 to 32 | 3 paying tenants |
| Public launch | Month 32 | Local press, channel partner active |
| Scale | Month 33 onward | 8 tenants by end of Year 3 |

Bahrain targets: 5 paying tenants by month 33; 8 tenants and BHD 30K ARR by end of Year 3; 90% logo retention; zero compliance issues; the same sales-cycle limits as the UAE. The main risk is a small addressable market that caps growth.

## Kuwait, Qatar and Oman scoping

These are scoping briefs, not entry plans. Each market is evaluated on addressable market, compliance complexity, payment infrastructure, competitive density, Arabic register, entity complexity, existing cross-border customer footprint and strategic value.

| Country | Market shape | Compliance | Payments | Verdict |
|---|---|---|---|---|
| Kuwait | About 4.5M people, roughly 2M vehicles, about 5,000 independents, high SUV share | No VAT, no e-invoicing mandate, data-protection law in development, Kuwaitisation | KNET dominant, Apple Pay | Candidate after Bahrain stabilises; cross-border chains have Kuwait branches |
| Qatar | About 3M people, roughly 1.4M vehicles, about 3,500 independents, luxury skew | No VAT, no e-invoicing mandate, data-protection law in place, Qatarisation | NAPS rails, Apple Pay | Narrow but high ARPU; candidate after Bahrain |
| Oman | About 5M people, roughly 1.8M vehicles, about 5,500 independents, terrain-driven wear | 5% VAT, no e-invoicing mandate yet, data-protection law in place, Omanisation | Card schemes, Apple Pay, growing wallets | Strong candidate after Bahrain on cost to acquire; logistics link with Saudi Arabia |

Current priority order: UAE, Bahrain, Oman, Kuwait, Qatar.

## Gates and shared infrastructure

No country is entered until five gates are met: the Saudi market-share trajectory is healthy, cross-border chains are asking for that country, a local partner is identified, the compliance package can be built in under 6 months, and the revenue forecast supports a 24-month payback. Watchlist signals include neighbouring regulators following the Saudi compliance approach, a major chain announcing cross-border expansion, a local competitor consolidating or failing, regulatory events, and Saudi fleets bridging into a neighbour.

Once the UAE and Bahrain are live, the Arabic register, the GCC compliance shell, payment integrations and support tooling are reusable, and each subsequent country is incrementally cheaper to enter.

## Open items

- Egypt and Jordan appear in the fact sheet's sequence but have no entry package in the planning library `[to confirm]`.
- Mainland versus free-zone choice for the UAE entity, pending adviser input.
- Bahrain e-invoicing timeline, pending NBR publication.
