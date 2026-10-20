# 24 — Workshop Domain Library

## 1. Purpose

A living catalog of the industry knowledge SLIS-GMS must encode to behave like software written by garage people, not by software people who once visited a garage. Owned by Product, contributed to by Customer Success and design-partner owners.

## 2. Vehicle reference data

- Saudi-registered makes / models / variants (mass-market + luxury + commercial)
- VIN structure and decode tables
- Saudi plate formats (private, commercial, government, taxi, diplomatic)
- Body styles, engine families, drivetrain types
- Common variants by year for the top 100 nameplates in KSA
- OEM-recommended service intervals (mileage + time)
- Common Saudi market-specific quirks (heat-related part failure modes)

## 3. Service taxonomy

A four-level tree:

```
Service category
  -> Service group
    -> Service item
      -> Service sub-item / labour code
```

Examples:
- Maintenance -> Engine -> Oil & Filter -> Synthetic 5W-30 change
- Brake -> Front -> Pad replacement -> OE pads + sensor reset
- Electrical -> Charging -> Alternator -> Replace + belt
- AC -> Refrigerant -> Recharge -> R134a recharge + leak test

Each leaf has:
- Standard labour time (minutes)
- Recommended part references
- Difficulty level (1-5)
- Risk flags (battery disconnect required, fuel work, refrigerant handling)
- Saudi-context notes (e.g., "expect dust ingress check on intake")

## 4. Parts taxonomy

- Group: engine, transmission, brake, electrical, body, interior, consumables
- Sub-group: oil filter, brake pad, spark plug, etc.
- Cross-reference data: OE part #, OEM-equivalent #, common aftermarket brand #
- Fitment: which vehicles a part fits (year/make/model/variant)
- Saudi-market common-stock list (top 500 SKUs per garage size)
- Reorder pattern: lead time, supplier, MOQ, typical pricing band

## 5. Standard labour codes

A library of ~500 codes mapped to the service taxonomy. Each code:
- Internal code
- Saudi market name (Arabic)
- English name
- Estimated minutes
- Skill tier required (junior / mid / senior)
- Common upsells (e.g., "oil change -> oil filter, drain bolt washer")

## 6. Workflow reference library

Each workflow is documented step-by-step with screenshots:

- Customer drop-off
- Vehicle check-in (mileage, condition, fuel, photos)
- Diagnostic intake
- Quote creation
- Customer approval
- Parts ordering
- Job assignment to technician
- In-bay work
- Quality control
- Wash + valet
- Customer pickup
- Invoice & payment
- Post-service follow-up

Each workflow has Arabic and English copies.

## 7. Pricing references

- Typical labour-rate ranges by garage tier
- Saudi parts-margin norms
- Warranty conventions (parts warranty 3-12 months; labour warranty)
- Discount conventions (corporate, fleet, regulars)

## 8. Common scenarios library

- Insurance-claim repair
- Fleet maintenance contract billing
- Warranty repair (in-warranty vs out-of-warranty)
- Comeback / re-work
- Customer-supplied parts
- Multiple vehicles, same customer
- Cash vs deferred payment
- Damaged part dispute with supplier

## 9. Saudi context notes

- Heat-related failure patterns (batteries, AC, hoses, electronics)
- Sand / dust ingress on filters
- Long-distance highway driving wear patterns
- Ramadan working-hours adjustments
- Hajj / Umrah seasonality
- Eid-period demand surges
- School-holiday pickup trip-prep demand

## 10. Customer scenarios in Arabic

A library of typical customer messages we draft replies to, in Saudi business register:

- "Is my car ready?"
- "Why is it more than the quote?"
- "Can I pay later?"
- "I want to talk to the manager."
- "I'll come pick it up tomorrow inshallah."
- "Can you arrange a tow?"

Each scenario has 3 reply variants by tone (warm, neutral, firm).

## 11. Hardware integration knowledge

- POS terminals (Mada-certified models)
- Barcode scanners (1D + 2D)
- Receipt printers
- Plate-reading cameras (Y2)
- OBD-II scanners (vehicle health) (Y2)
- Lift management consoles (Y3)

For each: integration approach, known SDK quirks, supported / unsupported models.

## 12. Insurance ecosystem knowledge

- Saudi insurer panel norms
- Tameeni and CCHI references (where relevant)
- Standard claim photo checklist
- Standard claim repair authorisation form
- Direct-billing vs reimbursement flows

## 13. Fleet ecosystem knowledge

- Common fleet customer types (telecom, logistics, public sector, banking)
- Maintenance contract structures
- Acceptable invoice formats
- Etimad procurement nuances

## 14. ZATCA references

- Phase-1 vs Phase-2 vs Phase-3 distinctions
- Sectoral exemptions
- Common invoice rejection reasons and remedies
- Sample valid XML / QR for the top 5 invoice types

## 15. Industry events library

A calendar with relevance ratings:
- Saudi Auto-Aftermarket Show (Riyadh)
- Automechanika Riyadh / Jeddah
- Automechanika Dubai
- LEAP (Saudi tech)
- Monsha'at SME Week
- Local Chamber of Commerce events

## 16. Glossary

Bilingual term sheet — see plan 15 §6 for sample; full glossary lives in this library.

## 17. Maintenance and contribution

- Owners and CSMs can submit additions via a structured form
- Product reviews monthly
- Quarterly publication of "what's new"
- Annual refresh and archive

## 18. Public-facing slices

A subset of this library powers public Arabic content:
- "How to read your VIN"
- "What ZATCA Phase-2 means for your garage"
- "Top 10 maintenance items for Saudi summers"
- "Brake pad lifetime in Riyadh traffic"

Drives SEO, trust, and inbound.

## 19. KPIs

| KPI | Target |
|---|---|
| Service taxonomy coverage (% of typical garage's catalog) | >= 90% by GA |
| Parts taxonomy coverage (top SKUs) | >= 80% by GA |
| Workflow library completeness | 100% of customer-facing workflows |
| Public Arabic articles published from library | 50 by M18 |
| Contributions accepted per quarter | >= 20 |
