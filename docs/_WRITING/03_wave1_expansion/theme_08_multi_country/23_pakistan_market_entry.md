# Pakistan Market Entry: Karachi/Lahore Garages and Local-Currency Risk

## Executive Summary

Pakistan offers the largest TAM in the SalisAuto/SLIS-GMS multi-country expansion plan but the highest currency and capital-controls risk. With ~30M registered vehicles and a deep, fragmented garage ecosystem in Karachi, Lahore, Faisalabad, and Islamabad/Rawalpindi, the addressable opportunity exceeds the rest of SalisAuto's expansion countries combined. However, PKR volatility, State Bank of Pakistan (SBP) outbound FX restrictions, and political turbulence require a deliberately conservative entry posture: PKR-priced contracts, in-country collection, hedged via natural offset, with strict capital repatriation discipline. This document specifies market sizing, regulatory and FX architecture, partner candidates, sequencing, and risk-adjusted financials.

## Table of Contents

1. Market Sizing and Segments
2. Regulatory and Tax Environment
3. Currency Risk and FX Strategy
4. Partner Landscape
5. Go-to-Market Sequencing
6. Risk Register and Mitigation
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Market Sizing and Segments

Pakistan's vehicle parc is large and growing: ~30M registered (passenger + commercial + two-wheel adjacent). The relevant aftermarket subset for SLIS-GMS targeting (cars, light commercial, fleet) is ~12M active vehicles.

| Segment | Count | Avg Annual Spend (USD eq) | TAM |
|---|---|---|---|
| Karachi independent garages | 18,000 | $620 | $11.2M |
| Lahore independent garages | 14,500 | $640 | $9.3M |
| Faisalabad + Multan garages | 9,000 | $480 | $4.3M |
| Islamabad/Rawalpindi garages | 6,200 | $720 | $4.5M |
| Fleet operators (50+ vehicles) | 340 | $9,800 | $3.3M |
| Dealership groups | 62 | $32,000 | $2.0M |
| Total addressable | - | - | $34.6M |

3-year realistic capture: 4-7% of TAM = $1.4M-$2.4M ARR. The fragmentation of the garage segment means lower ACV but high volume; tooling must be optimized for self-serve onboarding.

## 2. Regulatory and Tax Environment

Pakistan's tax framework:
- Corporate income tax: 29% standard
- Sales tax: 18% federal + provincial variations
- Withholding tax on services: 15% non-resident (treaty-reduced where applicable)
- DTAs: Pakistan-UAE treaty caps WHT at 12% for technical services
- Software/SaaS: classified as services; sales tax applies

Recommended entry structure: Direct sale by SalisAuto UAE entity to Pakistan customer, leveraging UAE-Pakistan tax treaty for 12% WHT cap. Customer remits WHT to FBR; SalisAuto claims credit in UAE filing. This avoids the cost of incorporating a Pakistan entity (PKR 5-8M setup + annual compliance) until revenue justifies it (~$3M ARR).

Alternative: Partner-of-record structure where partner contracts with customer and SalisAuto contracts with partner (transfer-pricing-compliant - see document 25).

## 3. Currency Risk and FX Strategy

PKR has depreciated from 110/USD (2018) to 280+/USD (2024-25) with periodic step-devaluations. SBP imposes outbound FX restrictions during balance-of-payments stress, including delays on importer-of-services remittances.

```
PKR/USD HISTORICAL (illustrative)
2018:  110   |####
2020:  165   |######
2022:  225   |#########
2024:  280   |###########
2025:  290   |###########.
```

Strategy components:

1. **PKR-denominated invoicing** for in-country contracts to reduce customer FX risk and increase win rate.
2. **Quarterly price adjustment** clause indexed to PKR/USD movement >5%.
3. **In-country PKR collection** via local partner with weekly USD conversion at then-current rate.
4. **Natural offset** by using in-country PKR cash to pay local partner commissions and (eventually) local employees.
5. **Repatriation discipline:** convert only surplus beyond 90-day local working capital needs.

The result: SalisAuto absorbs FX risk on the surplus repatriation portion (~40% of revenue after partner economics + local costs), reducing exposure compared to fully repatriated USD invoicing.

## 4. Partner Landscape

Three credible partners have been identified:

1. **Karachi Auto Systems (Karachi).** 32-person services firm. Strong garage chain relationships (3 large chains under contract). Karachi + Hyderabad coverage. Owner-managed with documented financials.
2. **Lahore Mobility (Lahore).** 21-person digital-first integrator. Lahore + Faisalabad + Islamabad reach. Younger, tech-savvy team; strong digital marketing capability.
3. **Pakistan Fleet Solutions (Karachi).** 17-person fleet-focused firm. Existing fleet operator base (90+ customers). Strong for fleet vertical only.

Recommended sequencing: Karachi Auto Systems and Lahore Mobility as Phase 1 partners (non-overlapping geography), Pakistan Fleet Solutions added Phase 2 for fleet vertical.

## 5. Go-to-Market Sequencing

```
Phase 1 (M1-M9): Two-city entry (Karachi + Lahore)
  - Sign Karachi Auto Systems + Lahore Mobility
  - Localized Urdu/English UI
  - Self-serve garage onboarding tooling
  - $0.6-0.9M ARR

Phase 2 (M10-M21): Vertical + city expansion
  - Add Pakistan Fleet Solutions (fleet)
  - Expand to Islamabad/Rawalpindi + Faisalabad
  - Karachi user event
  - $1.5-2.0M ARR cumulative

Phase 3 (M22-M36): Scale + local entity
  - Incorporate Pakistan SalisAuto entity if ARR > $3M
  - In-country country manager + 2 SEs
  - Multan + Peshawar coverage
  - $2.5-3.5M ARR cumulative
```

Self-serve onboarding is critical given garage ACV. The product team must invest in a frictionless onboarding flow that converts a curious garage owner to a paying customer in under 30 minutes without partner involvement.

## 6. Risk Register and Mitigation

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| PKR depreciation >20% | High | Medium | PKR pricing + quarterly indexation |
| SBP capital-controls delays repatriation | High | Medium | Local cost offset, conservative repatriation |
| Political/security disruption | Medium | Medium | Remote-first ops, multi-city partner footprint |
| FBR audit / WHT dispute | Medium | Medium | Strong documentation, advisor on retainer |
| Customer credit risk | Medium | Low | Prepaid + monthly billing, limited credit |
| Partner financial instability | Medium | Medium | Two partners, monthly remittance reconciliation |
| Talent flight (engineering) | Low | Low | Partner-led model reduces dependence |

Risk-adjusted 5-year NPV: $4.8M base, $1.5M downside, $9.5M upside. Entry investment: $360K (mostly partner enablement + self-serve product tooling, lower than other markets given no in-country entity Phase 1).

## Use Cases

**UC-1: Karachi garage chain anchor.** A 14-location Karachi quick-service garage chain signs a 24-month contract priced in PKR at PKR 12.5M/year (~$43K USD equiv). Quarterly indexation adjusts price if PKR/USD moves >5%. First 90 days: 11 of 14 locations live. Partner handles training in Urdu.

**UC-2: Lahore self-serve garage adoption.** Solo Lahore garage owner discovers SLIS-GMS via Lahore Mobility's SEM campaign, completes self-serve onboarding in 22 minutes, pays PKR 18,000/month via local card processor. By month 6, the self-serve channel produces 240 paying garages contributing ~$340K ARR.

**UC-3: SBP capital-controls episode.** Q3 2026 SBP imposes 60-day delay on outbound services remittances. SalisAuto's natural-offset model means 58% of PKR revenue funds local costs (partner commissions, MDF, future local team); only 42% would have been repatriated. Cash flow impact contained; no customer-facing actions needed.

## Related Topics

- Document 21: Lebanon Market Entry
- Document 22: Kazakhstan + Central Asia Entry
- Document 24: Country Compliance Calendar
- Document 25: Intercompany Agreements

## Sources

- State Bank of Pakistan FX statistics
- Federal Board of Revenue tax circulars
- Pakistan Bureau of Statistics vehicle registry data
- World Bank Pakistan Economic Update 2025
- Partner due diligence reports (internal)

## Audiences

CFO, VP International, Treasury (FX), Country Manager Pakistan (designate), Compliance Officer, Legal, Tax Advisor, Risk Committee.
