# Legal Agreements Overview

| | |
|---|---|
| **Audience** | Sales, customer success, legal, finance, partners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_corporate_governance_manual_summary.md](02_corporate_governance_manual_summary.md) · [../03_Business_and_Financials/03_pricing_and_sla_tiers.md](../03_Business_and_Financials/03_pricing_and_sla_tiers.md) · [../09_Security_Compliance_and_Governance/02_saudi_compliance_matrix.md](../09_Security_Compliance_and_Governance/02_saudi_compliance_matrix.md) |

## Summary

This document describes the structure and key clauses of the agreements SALIS AUTO uses with customers, vendors, people, investors, and partners, with emphasis on the Service Level Agreement, Terms of Service, Privacy Policy, and Subscription Agreement. It explains what each document does and which clauses matter operationally. It is not legal advice; counsel reviews every template annually and before material use.

## Contract library

| Family | Templates |
|---|---|
| Customer | Master Services Agreement, order form, pilot agreement, Data Processing Addendum (PDPL-compliant), SLA per tier, reference and case-study consent |
| Vendor | Procurement MSA, NDA (mutual or one-way), vendor-side DPA, statement of work |
| People | Offer letter (KSA labour-law compliant), employment contract (open-ended or fixed-term), IP assignment, confidentiality, equity grant, probation review, termination letter with rights notice |
| Investor | SAFE or convertible (pre-seed), subscription agreement (seed+), shareholders agreement, side letters, information rights, board observer letter |
| Partnership | Reseller agreement, trusted-accountant programme agreement, channel referral agreement, co-marketing agreement |

Templates are versioned and reviewed annually. Legal documents in the AI governance package took effect in April 2026; the production SLA took effect on 1 April 2026.

## Service Level Agreement

**Purpose.** Defines availability, performance, support responsiveness, and remedies for the SalisAuto Cloud Platform.

| Clause | Key content |
|---|---|
| Availability commitment | 99.5% (Basic), 99.9% (Standard), 99.95% (Premium) monthly uptime; production baseline 99.9% |
| Uptime calculation | (total minutes − downtime minutes) / total minutes × 100; announced maintenance excluded |
| Definition of downtime | Platform inaccessible or non-functional for the majority of users |
| Performance metrics | API 95th percentile under 500 ms; DB query 99th percentile under 2 s; sync latency at most 5 s; 30% capacity headroom |
| Incident classification | P1 complete outage through P4 cosmetic |
| Support response | Tier-graded schedules (see section 03 pricing document) |
| Service credits | 5% / 10% / 15% of monthly fee on breach by tier; credits are the sole remedy for availability shortfalls |
| Maintenance windows | Announced in advance; excluded from downtime |
| Exclusions | Customer-caused outages, third-party service failures, force majeure |

## Terms of Service

**Purpose.** Governs use of the platform by tenants and their users.

Key clauses:

1. **Account and access.** Tenant is responsible for its users, roles, and credentials; RBAC across 24 roles is configured by the tenant.
2. **Acceptable use.** No unlawful content, no abuse of AI features, no attempts to bypass tenant isolation.
3. **Tenant data ownership.** The customer owns its data; SALIS AUTO processes it to deliver the service.
4. **AI features.** AI outputs are advisory; human approval is required before irreversible actions; customers may opt out of AI processing where the tier allows.
5. **Compliance responsibilities.** The platform provides ZATCA-compliant tooling; the tenant remains the taxpayer of record and must keep its TRN, certificates, and filings current.
6. **Suspension and termination.** For non-payment or breach, with data-export rights on exit.
7. **Limitation of liability.** Capped by reference to fees paid, with carve-outs as negotiated.
8. **Governing law.** Kingdom of Saudi Arabia `[to confirm]` venue and dispute mechanism.

## Privacy Policy and Data Processing Addendum

**Purpose.** Explains what personal data is processed, on what lawful basis, where it lives, and what rights data subjects have, aligned to the Saudi PDPL.

| Topic | Position |
|---|---|
| Data processed | Customer name, mobile, email, vehicle identifiers, payment-method tokens; no national ID or passport unless explicitly required and consented |
| Lawful bases | Contract performance for service customers; legitimate interest for own-product marketing with opt-out; consent for partner marketing |
| Data residency | Personal data of Saudi data subjects stored in the Kingdom; database data stays on the in-Kingdom production network |
| Data-subject rights | Access and rectification (endpoint and self-serve), erasure with 30-day grace and legal-hold exception, portability as JSON export |
| Retention | Financial and ZATCA records 10 years; customer data per policy; audit logs per retention schedule |
| Breach notification | Regulator and affected parties within statutory timelines; 72-hour framework where GDPR applies |
| Sub-processors | Listed and reviewed annually; each signs a DPA |
| AI and personal data | Customer data is not used to train external general models |

## Subscription Agreement (order form and MSA)

**Purpose.** Commercial terms for the subscription.

| Clause | Key content |
|---|---|
| Tier and fees | Basic, Standard, Premium, or Enterprise; monthly or annual billing; add-ons listed |
| Term and renewal | Auto-renewal with notice period; renewal alerts at T-90, T-60, T-30, T-7 |
| Setup and implementation | One-off fees for configuration, migration, and training |
| Price protection | Existing customers grandfathered; legacy plans sunset only with more than 12 months' notice |
| Discounts | Above 10% require founder sign-off |
| Termination | For cause, for convenience where negotiated, data export on exit |
| Reference rights | Only with separate written consent |

## Operational checklist before signature

- [ ] Correct SLA schedule attached for the tier sold
- [ ] DPA signed where personal data is processed
- [ ] Discount approvals recorded per governance thresholds
- [ ] Signing authority respected (CEO above SAR 100K)
- [ ] Contract archived in the contract lifecycle system
- [ ] Renewal dates entered into the CRM

## Open items

- Governing law, venue, and dispute-resolution clause wording `[to confirm]` with counsel.
- Liability cap formula in the standard MSA `[to confirm]`.
- Whether a separate End-User Licence applies to mobile apps once native apps ship.
