# 17 — Partnership & Ecosystem Plan

## 1. Partnership principles

1. Partner only where partnering shortens time-to-value or extends moat.
2. Every partnership has a measurable outcome (revenue, distribution, compliance, customer success).
3. No partner gets exclusivity in the home market in Y1.
4. Co-marketing is part of every meaningful partnership.
5. Integrate; do not absorb. We are not a parts retailer or insurer.

## 2. Partnership types

| Type | Example | Value | Effort |
|---|---|---|---|
| Compliance | ZATCA-approved integrators, e-invoicing tooling | Trust + speed | Low |
| Payment | Hyperpay, Moyasar, Mada, Apple Pay, STC Pay | Required infrastructure | Medium |
| Telecom / messaging | Unifonic, Twilio | Coverage | Low |
| Parts supplier | Saudi parts distributors | Distribution + supply | High |
| Insurance | Local insurers, Tameeni, others | Adjacent revenue | High |
| Accounting / finance | Local CPA firms, Zoho-using accountants | Trust, leads | Medium |
| Channel reseller | IT integrators serving SMEs | Distribution | High |
| Industry association | Saudi auto-services associations | Credibility | Low |
| Government / SME programs | Monsha'at, HRDF | Distribution + cost | High |
| Education | TVTC, vocational colleges | Workforce | Medium |
| Technology | Cloud, security vendors | Infrastructure | Low |

## 3. Compliance integrations

### 3.1 ZATCA-adjacent
- Maintain awareness of ZATCA-approved integrator list; align where it accelerates clearance
- Pre-certification testing partnership for Phase-3 readiness

### 3.2 e-Invoicing tooling
- Use established UBL libraries where they exist; contribute back where we improve them
- Internal tooling owns the differentiation (workflow + UX); external tooling owns the standards layer

## 4. Payment partners

### 4.1 Goals
- Mada coverage (mandatory in KSA)
- Apple Pay (must-have for consumer trust)
- STC Pay (popular SME wallet)
- Failover between providers so one outage doesn't kill the business

### 4.2 Strategy
- Two primary providers (Hyperpay, Moyasar) integrated in parallel
- Tenant-level routing based on cost + reliability + features
- Negotiate volume-tier discounts at 200 tenants
- Rebate sharing for SLIS-GMS-generated volume

## 5. Telecom and messaging partners

- WhatsApp Business via Twilio (global) and Unifonic (local) for redundancy
- SMS via Unifonic primary, Twilio secondary
- Push via Firebase Cloud Messaging

## 6. Parts supplier ecosystem (Y2+)

### 6.1 Phase 1 (pilot)
- Recruit 5 Saudi parts distributors as catalog partners
- Catalog ingestion + pricing API
- Garage-side workflow: order parts in-app, receive in garage
- Distributor-side: receive PO via portal or API

### 6.2 Phase 2 (marketplace)
- Multi-distributor catalogs visible to garages
- Bid / best-price routing
- Commission rebate to SLIS-GMS
- Supplier ratings / SLA tracking

### 6.3 Phase 3 (financing)
- Working capital financing for parts orders via SAMA-licensed lenders
- Revenue share with lending partner

## 7. Insurance partnerships (Y2+)

- Repair authorization workflow between garage and insurer
- Photo / estimate submission to insurer through SLIS-GMS
- Claims lookup
- Direct-billing arrangements with selected insurers
- Lead generation for personal insurance products via the customer portal (opt-in)

## 8. Accounting partner program

- "Trusted Accountant" program: certified accountants who can offer SLIS-GMS setup
- Joint marketing
- Referral fees
- Co-hosted ZATCA webinars
- Direct ledger-export integration for accountants who use Zoho Books, Odoo, Excel templates

## 9. Channel reseller program

- IT integrators serving SMEs in secondary cities
- 15–20% reseller margin (Y2)
- Sales enablement: training, deck, demo tenant
- Quarterly performance review

## 10. Industry associations and SME programs

- Saudi General Authority for SMEs (Monsha'at) approved-vendor application (Y1 H2)
- Saudi Chambers of Commerce (Riyadh, Jeddah, Eastern Province) — speak / sponsor
- HRDF training programs that subsidize SaaS adoption
- Vision 2030 SME programs

## 11. Education partnerships

- Vocational colleges (TVTC) — incorporate SLIS-GMS into curricula; supply learning licenses
- Hands-on certification for technician and service-advisor roles
- Pipeline of trained workforce for our customer base

## 12. Technology partnerships

- Cloud provider (whoever lands the in-Kingdom deployment) — startup credits + co-marketing
- Observability vendors — free / discounted tier
- Identity vendor (if SSO partnership matters)

## 13. Governance

- Partnership owner appointed per relationship
- Annual review of every active partnership: revenue, leads, support cost, strategic alignment
- Kill criteria: net-negative on annual review unless strategic
- Standard partnership agreement template
- All partnership data flows pass PDPL review

## 14. Y1 partnership targets

| Partnership | Target | Status |
|---|---|---|
| Hyperpay or Moyasar integration | Live by M3 | Planned |
| Unifonic + Twilio messaging | Live by M3 | Planned |
| 1 ZATCA / accounting advisor (paid) | Live by M2 | Planned |
| 1 SME-program approved-vendor application | Submitted by M9 | Planned |
| 1 vocational-college pilot | Signed by M12 | Aspirational |
| 3 trusted accountants | Signed by M9 | Aspirational |

## 15. Partnership KPIs

| KPI | Y1 target |
|---|---|
| Partner-sourced leads | >= 20% of pipeline by M12 |
| Partner-influenced revenue | >= 15% of new ARR by M12 |
| Reseller-driven revenue | n/a Y1 |
| Partnerships closed | >= 5 |
| Partnerships retired | <= 1 |
