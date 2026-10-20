# Supplier Onboarding for Parts Network — End-to-End Journey

## Executive Summary

SalisAuto's parts network depends on 280+ active suppliers — OEMs, aftermarket parts manufacturers, KSA distributors, regional brokers, and specialist niche suppliers (EV, performance, body). Onboarding a new supplier without discipline creates quality risk, cash leak, and compliance exposure. This document maps the end-to-end supplier onboarding journey: sourcing trigger, qualification, due diligence, contract, system setup, pilot order, performance evaluation, and full activation. The journey involves Procurement, Finance, Compliance, IT, Quality, and Parts Ops — coordinated by a Supplier Onboarding Lead. Standardizing the journey reduced onboarding cycle time from 84 days average to 31 days.

## Table of Contents

1. Trigger and Qualification
2. Due Diligence and Compliance
3. Contracting and Commercial Terms
4. System Setup and Catalog Integration
5. Pilot Order and Quality Acceptance
6. Full Activation and Performance Review
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Trigger and Qualification

Triggers for new supplier sourcing:

- Existing supplier under-performing (quality, delivery, price)
- Strategic SKU gap (e.g., EV-specific parts)
- Volume above single-supplier risk threshold
- Geographic expansion needing local sourcing
- Sustainability or compliance pressure for alternative

Qualification gate (1 week):

```
Strategic fit -----> capability questionnaire (40 Q)
        |
        v
References (2 customers, 1 finance) checked
        |
        v
Site visit OR audit doc review (Tier 2/3)
        |
        v
Initial scoring (90 / 100 minimum to proceed)
```

## 2. Due Diligence and Compliance

| Item | Doc | Owner | Days |
|------|-----|-------|------|
| Commercial Registration (CR) | Copy | Procurement | 1 |
| VAT/ZATCA certificate | Copy | Finance | 1 |
| Sanctions screen (UN, EU, OFAC) | Search | Compliance | 1 |
| Insurance (product liability) | Cert | Risk | 3 |
| Quality cert (ISO 9001 etc.) | Cert | Quality | 1 |
| Anti-bribery declaration | Signed | Compliance | 5 |
| Modern slavery declaration | Signed | Compliance | 5 |
| Site / factory visit | Report | Quality | 7-14 |
| Financial health (D&B or local) | Report | Finance | 5 |
| Reference check (3 minimum) | Notes | Procurement | 7 |

Risk tier assigned: Tier-1 (strategic / high-volume) full physical audit; Tier-2 mid-volume desktop audit + sample; Tier-3 small / spot-buy lite-touch.

## 3. Contracting and Commercial Terms

Standard supplier master agreement (SMA) covers:

- Scope, term, renewal
- Price list with quarterly review mechanism
- Volume discounts and rebates
- Payment terms (default NET-45, premium NET-30)
- Delivery terms (Incoterms 2020)
- Quality and acceptance standards
- Warranty and returns
- Service level (lead time, fill rate)
- Audit rights
- Indemnification and liability cap
- Data protection (PDPL Annex if personal data)
- Termination and notice
- Governing law (KSA) and dispute resolution

Special schedules for: EV parts (recall protocols), refrigerants (MEWA chain of custody), counterfeit-prevention SKUs (electronic auth).

## 4. System Setup and Catalog Integration

Once SMA signed:

```
Step 1: Vendor master in ERP (CR, IBAN, payment terms)
Step 2: PDPL classification + GDPR if EU-touched
Step 3: SKU catalog import (price, MOQ, lead time)
Step 4: Cross-reference to OEM and alternative numbers
Step 5: Image and barcode loaded
Step 6: EDI / API connection (Tier-1 only)
Step 7: Test PO in sandbox
Step 8: Test invoice via Fatoorah / ZATCA flow
```

Catalog QA team validates 50 SKU sample for accuracy (image, fitment, OEM cross-ref) before activation.

## 5. Pilot Order and Quality Acceptance

```
Pilot PO ----> Receiving inspection
        |
        v
Quality sampling (AQL 2.5 for fitment / labelling)
        |
        v
Mismatch tracker ----> resolution within 14d
        |
        v
Pilot performance scorecard (delivery, quality, doc)
        |
        v
Full activation OR remediation cycle
```

Scorecard rubric (0-100) covers: delivery on-time, quality acceptance rate, documentation accuracy, communication responsiveness. Threshold 85 for activation; below 70 means restart.

## 6. Full Activation and Performance Review

Activated suppliers are reviewed quarterly:

| Metric | Target |
|--------|--------|
| On-time delivery | ≥ 95% |
| First-pass quality | ≥ 99% |
| Doc accuracy | ≥ 98% |
| Order acknowledge < 24h | ≥ 95% |
| Invoice match | ≥ 98% |
| Dispute aging < 30d | ≥ 90% |

Strategic Supplier Reviews (annual) include senior leaders from both sides. Top-tier suppliers may receive joint roadmap planning (forecast sharing, JIT integration, EV co-development).

## Use Cases

**UC-1 — EV Parts Supplier Onboarded for Riyadh Hub.** Strategic EV-only aftermarket distributor onboarded in 28 days (vs prior 80+) using new playbook. First-90-day quality 99.7%, OTIF 97%.

**UC-2 — Counterfeit Prevention Drop.** During pilot, supplier flagged 6 SKUs failing electronic authentication. Counterfeit-prevention clause triggered; supplier remediated source; activation delayed 14 days but no fakes entered network.

**UC-3 — Sanctions Screen Catch.** Routine onboarding flagged supplier UBO appeared on a EU sanctions list. Compliance escalated; sourcing pivoted to alternative; brand and legal exposure avoided.

## Related Topics

- `theme_16_specific_user_journeys/parts_replenishment_journey.md`
- `theme_07_partner_channel/supplier_strategy.md`
- `theme_10_risk_management/supplier_risk.md`
- `theme_11_audit_compliance_playbooks/sanctions_screening.md`

## Sources

- Saudi Government Procurement Law (for benchmarking)
- ISO 28000 Supply Chain Security
- Incoterms 2020
- SLIS-GMS Procurement Standard SLIS-GMS-PROC-022

## Audiences

Head of Procurement, Supplier Onboarding Lead, Finance Vendor Master, Compliance Officer, Quality Lead, IT (ERP integration), Risk, Parts Ops.
