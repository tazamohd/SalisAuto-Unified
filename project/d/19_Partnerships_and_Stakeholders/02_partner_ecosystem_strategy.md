# Partner Ecosystem Strategy

| | |
|---|---|
| **Audience** | Founder, partnerships lead, channel lead, product, finance, legal |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_stakeholder_map.md](01_stakeholder_map.md), [03_government_and_public_affairs.md](03_government_and_public_affairs.md), [../16_Globalization_Localization_Strategy/03_multi_country_expansion_playbook.md](../16_Globalization_Localization_Strategy/03_multi_country_expansion_playbook.md), [../23_Intellectual_Property_and_Contracts/02_contract_templates_overview.md](../23_Intellectual_Property_and_Contracts/02_contract_templates_overview.md) |

## Summary

This document sets SALIS AUTO's partnership strategy: which partner types we pursue, in what order, with what commercial model, and how we measure them. Partnerships exist to shorten time-to-value for customers or to extend the compliance and data moat; we integrate rather than absorb, and we never become a parts retailer or an insurer ourselves.

## Principles

1. Partner only where partnering shortens time-to-value or extends the moat.
2. Every partnership has a measurable outcome: revenue, distribution, compliance, or customer success.
3. No partner receives home-market exclusivity in year one.
4. Co-marketing is part of every meaningful partnership.
5. Integrate; do not absorb.

## Partner types

| Type | Examples | Value to us | Effort | Priority |
|---|---|---|---|---|
| Compliance | ZATCA-approved integrators, e-invoicing tooling | Trust and clearance speed | Low | Year one |
| Payment | Hyperpay, Moyasar, Mada, Apple Pay, STC Pay | Required infrastructure | Medium | Year one |
| Telecom and messaging | Unifonic, Twilio, WhatsApp Business, Firebase push | Coverage and redundancy | Low | Year one |
| Accounting and finance | Local CPA firms, accountants using Zoho Books or Odoo | Trust, leads, implementation capacity | Medium | Year one |
| Industry associations | Saudi auto-services bodies, chambers | Credibility | Low | Year one |
| Government and SME programs | Monsha'at, HRDF | Distribution and cost offsets | High | Year one H2 |
| Education | TVTC, vocational colleges, universities | Trained workforce | Medium | Year one to two |
| Technology | Cloud provider for in-Kingdom deployment, observability and security vendors | Infrastructure credits | Low | Year one |
| Channel reseller | IT integrators serving SMEs in secondary cities and abroad | Distribution | High | Year two |
| Parts supplier | Saudi parts distributors, B2B parts networks | Distribution and supply; transaction revenue | High | Year two plus |
| Insurance | Local insurers, aggregators | Adjacent revenue, claims workflow | High | Year two plus |
| OEM and telematics | OEM service data, telematics providers | Predictive maintenance data | High | Year three |

## Payment partners

Goals: Mada coverage (mandatory in KSA), Apple Pay for consumer trust, STC Pay for SME wallets, and failover so one outage cannot stop collections. Strategy: two primary providers integrated in parallel with tenant-level routing on cost, reliability, and features; volume-tier discounts negotiated at 200 tenants; rebate sharing on platform-generated volume. Payments sit under SAMA oversight; any future financing layer waits for the year-three financial-services review.

## Messaging partners

WhatsApp Business is the primary Saudi customer channel, delivered through Twilio globally and Unifonic locally for redundancy. SMS runs Unifonic primary and Twilio secondary with `+966` E.164 enforcement. Push uses Firebase Cloud Messaging. About 28 WhatsApp templates are maintained across Meta's Utility, Marketing, and Authentication categories, each bilingual.

## Accounting partner program ("Trusted Accountant")

- Certified accountants (Trusted Accountant Pro from the Academy) may offer setup and migration services.
- Joint marketing, referral fees, co-hosted ZATCA webinars.
- Ledger export integration for accountants on Zoho Books, Odoo, or Excel templates.
- Target: 20 or more active Trusted Accountant Pros by month 18.

## Channel reseller program (year two)

| Element | Standard |
|---|---|
| Profile | IT integrators serving SMEs in secondary cities; later UAE and Bahrain partners |
| Margin | 15 to 20% |
| Enablement | Reseller Certified track, deck, demo tenant, partner portal |
| Governance | Quarterly performance review; reseller agreement from the contract library |
| Brand | Public list of authorized partners so impersonation is obvious |
| Target | 5 or more certified resellers by month 18 |

## Parts supplier ecosystem (year two plus)

| Phase | Scope |
|---|---|
| 1 Pilot | Recruit 5 Saudi distributors as catalog partners; catalog ingestion and pricing API; garages order in-app; distributors receive POs via portal or API |
| 2 Marketplace | Multi-distributor catalogs, best-price routing, commission rebate, supplier ratings and SLA tracking (the Parts Network portal) |
| 3 Financing | Working-capital financing for parts orders via SAMA-licensed lenders with revenue share; Sharia-compliant options evaluated |

This phase drives the transaction revenue stream planned to grow from 20% to 30% of revenue by year three.

## Insurance partnerships (year two plus)

Repair authorization workflow between garage and insurer, photo and estimate submission, claims lookup, direct billing with selected insurers, and opt-in lead generation through the customer portal. Insurance repair networks are a named target segment.

## Education and workforce partners

TVTC curricula incorporate the platform with learning licenses; internships at design-partner garages; job placement; university career fairs and capstone sponsorships. Targets: 5 TVTC graduates placed in year one, 20 in year two; 30% internship-to-hire conversion.

## Industry associations and coalition

Year one: informal alliances with accountants and chambers, and owner roundtables. Year two: sponsor a "Saudi aftermarket software" discussion track at events. Year three: charter a standards coalition with 5 to 7 founding members (SALIS AUTO, 2 to 3 friendly competitors, accountant associations, trade bodies, a regulator observer) publishing data-export, customer-portal minimum, and ZATCA invoice template standards. Detail in [03_government_and_public_affairs.md](03_government_and_public_affairs.md).

## Partner lifecycle

1. **Qualify** against the principles; write the measurable outcome.
2. **Contract** using the reseller, referral, co-marketing, or trusted-accountant templates; PDPL data-processing addendum where data flows.
3. **Enable** through the Academy and partner portal.
4. **Launch** with co-marketing.
5. **Review** quarterly on the outcome metric; renew, fix, or exit.

## KPIs

| KPI | Target |
|---|---|
| Payment providers live with failover | 2 |
| Messaging providers live with failover | 2 |
| Trusted Accountant Pros active | ≥ 20 by month 18 |
| Certified resellers | ≥ 5 by month 18 |
| Parts distributors in pilot | 5 |
| Partner-sourced pipeline share | [to confirm] |
| Partner satisfaction (annual survey) | > 4 / 5 |

## Open items

- Confirm current live status of each payment and messaging integration `[to confirm]`.
- Set a partner-sourced pipeline target for year two.
- Decide the first insurer for the direct-billing pilot.
