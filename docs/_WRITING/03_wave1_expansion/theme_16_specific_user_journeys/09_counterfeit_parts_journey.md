# Counterfeit Parts Journey: Detection, Response, and Recovery

## Executive Summary

Counterfeit auto parts are an industry-wide scourge in the GCC, costing legitimate distributors billions, endangering drivers, and exposing workshops to liability they did not knowingly assume. A SalisAuto / SLIS-GMS customer who unknowingly installs a counterfeit alternator, brake caliper, or airbag becomes both victim and potential defendant. This document walks the counterfeit-parts journey from the moment a part enters the supply chain through the moment a workshop detects (or fails to detect) it, the customer-safety actions that follow, the supplier accountability path, and the systemic prevention layer our platform builds. The goal is to turn workshops from passive recipients into active detection nodes whose collective signal makes counterfeit harder to move.

## Table of Contents

1. The Counterfeit Landscape
2. Detection Points and Signals
3. The Moment of Discovery
4. Customer Safety Response
5. Supplier Accountability and Recovery
6. Reporting to Authorities
7. Systemic Prevention and Learning
8. Product Capabilities Across the Journey

---

## 1. The Counterfeit Landscape

The counterfeit-parts trade thrives where supply chains are opaque, price pressure is high, and demand outstrips legitimate supply. In KSA, the most counterfeited categories are brake components, oil and filters, suspension parts, electrical components (alternators, starters), and — most dangerously — safety items (airbags, seat belts, ABS modules). Counterfeits range from cosmetically identical reproductions of OEM packaging to outright frauds with brand stickers slapped on inferior castings.

The economic logic is brutal. A counterfeit brake pad set may cost the supplier SAR 35 versus SAR 110 for a genuine OE equivalent. The pad set is sold to a wholesaler for SAR 80, on to a workshop for SAR 130, and installed in a customer's vehicle billed at SAR 280 — same retail as the OE part. Every intermediate party makes money, the customer pays full price, and the only loser is the unlucky driver whose brakes fade prematurely under heat. The Saudi customs authorities seized over 30 million counterfeit auto parts in the prior year alone, a fraction of what crosses the border.

The workshop's exposure is not theoretical. KSA consumer protection law and the implementing regulations of the Ministry of Commerce hold the installer accountable for the part's authenticity if the installer represented it as OE or premium. A workshop that knowingly or negligently installs counterfeit parts faces fines, license action, civil liability for damages, and — if injury results — criminal referral.

## 2. Detection Points and Signals

Counterfeits leak signals at multiple points. **Procurement signals**: a supplier offering unusually low prices, unusual payment terms (cash only, no formal invoice), inability or unwillingness to provide certificates of origin or supplier chain documentation, packaging variations (font weight, color, plastic quality), and missing or suspect serial numbers. **Receiving signals**: weight differences from genuine parts, packaging inconsistencies between units in the same shipment, scratches or wear inconsistent with new manufacture. **Installation signals**: dimensional mismatch (slightly off bolt patterns), material differences (wrong cast appearance, non-OEM color or finish), electrical performance differences (alternator output below spec). **Field signals**: premature failure, customer complaints clustered around specific repair categories, warranty claims showing patterns linked to specific suppliers.

The platform captures each signal type as a structured field. The parts-receiving workflow includes a "certificate of origin attached" toggle. The technician installation workflow includes a "fitment anomaly observed" flag with a structured comment field. The warranty-claim workflow includes a "counterfeit suspected" classification that, when set, triggers a different investigation pathway.

```
Signal Layers
─────────────
Procurement ──► Price, paperwork, supplier history
Receiving   ──► Packaging, weight, marks
Installation ──► Fitment, material, performance
Field       ──► Failure patterns, warranty claims
```

## 3. The Moment of Discovery

Most counterfeit detections happen in one of three moments. **Pre-installation** when the technician notices a fitment or material anomaly and rejects the part before installing. **Premature failure** when a customer returns 90 days after installation with a failed brake pad that should last 25,000 km. **Tear-down inspection** when a different workshop disassembles a vehicle and discovers a previously-installed counterfeit during unrelated work.

Pre-installation discovery is the cheapest. The technician flags the part, the parts manager quarantines the suspect SKU, and the workshop investigates the supplier before further use. The customer never receives the counterfeit, the workshop sources a genuine replacement, and the customer waits an extra day but is otherwise unaffected. The investigation may yield evidence to return the entire batch to the supplier for full credit, depending on how the supplier responds.

Premature failure is more serious. The customer arrives with a real safety symptom; the workshop must immediately address the customer's safety, then trace back to the original part. The platform's parts-traceability feature surfaces: which SKU was used, which batch (if tracked), which supplier shipped it, and what other vehicles received parts from the same batch. The last data point is the critical one — if 40 other vehicles got the same batch, the workshop has a recall-like obligation to those customers.

## 4. Customer Safety Response

When counterfeit detection links to a safety system, customer safety overrides everything else. The platform's safety-recall workflow generates a contact list (every customer who received parts from the suspect batch in the prior 90 days), a customer-comm template explaining the situation in plain language, an offer to inspect or replace at no charge, and a tracking dashboard for response.

The communication tone matters. Customers respond to honesty and rapid action. The template avoids minimizing language ("there may be a small possibility") and uses clear safety framing ("we have identified a parts quality issue that may affect your vehicle's safety. Please contact us to schedule a complimentary inspection at the earliest opportunity."). The workshop's reputation is better served by overcommunication than by hedging.

```
Safety Response Timeline
────────────────────────
T+0    : Detection confirmed
T+1hr  : Affected list generated
T+2hr  : Customer comms drafted, owner approval
T+3hr  : Comms sent (WhatsApp + SMS + email)
T+24hr : First customers respond
T+7d   : 85% target contact rate
T+30d  : Closeout, residual customers flagged
```

The platform tracks contact rate, inspection rate, replacement rate, and customer satisfaction across the response. The owner has a dashboard view through the campaign and can intervene when specific customers do not respond within a defined window — these may need a phone call rather than a message.

## 5. Supplier Accountability and Recovery

Once safety is handled, the workshop pursues the supplier. The recovery path is part documentation, part negotiation, part — sometimes — legal escalation. The platform packages the evidence: the original supplier invoice, the batch records, the failure documentation (photographs, customer statements, mechanic notes), the replacement cost, and the customer-comms cost (labor, parts, goodwill credits). This package is sent to the supplier with a structured claim.

Reputable suppliers usually respond quickly. They issue full credit for the suspect batch, often credit the labor cost of replacement, sometimes pay a goodwill amount toward customer comp. They may also disclose where they sourced the batch, which feeds upstream investigation. Less reputable suppliers stall, deny, or disappear. The workshop's recourse here is partial: deduct from the next payable, refuse future business, and report to the Ministry of Commerce's counterfeit-trade tracking system.

The platform's supplier-quality dashboard tracks each supplier on: counterfeit-incident rate, certificate-of-origin compliance, response time to quality claims, recovery rate (how much of claimed damages were actually recovered). Suppliers with poor metrics are flagged in the parts-ordering workflow, and large workshops use the dashboard as input to annual supplier renegotiation.

## 6. Reporting to Authorities

Some counterfeit detections require regulatory reporting. The Ministry of Commerce operates a counterfeit-trade hotline and a structured complaint form; the Saudi Standards, Metrology and Quality Organization (SASO) and the customs authority also accept reports tied to imported counterfeit goods. The platform supports authority reporting through a workflow that produces the report in the authority's required format with all supporting evidence attached.

Reporting decisions are not always easy. A workshop may worry that reporting damages a supplier relationship or invites regulatory scrutiny of its own practices. The legitimate answer is: if the counterfeit endangers safety, reporting is not optional; for non-safety items, reporting is a strategic choice the owner makes with counsel. The platform's reporting workflow is designed to make the operational cost of reporting low so that operational friction is not a reason to skip it.

## 7. Systemic Prevention and Learning

Each detected counterfeit is data. Across the SalisAuto / SLIS-GMS customer base, the aggregate signal is powerful: which suppliers produce the most reports, which parts categories are most affected, which batch numbers should be flagged proactively. The platform's industry intelligence layer — opt-in, anonymized — pools signals across customers and produces an alert feed: a workshop receiving parts from a supplier where another workshop just detected counterfeit gets a heads-up to inspect carefully before installation.

This network-effect prevention is one of the strongest arguments for shared industry infrastructure in the auto-aftermarket. Each customer benefits more from participating than from withholding. The legal and privacy design of the intelligence layer is careful: only anonymized batch and SKU information flows; customer-identifying or workshop-identifying details stay private; participation is opt-in with granular controls; and the data-use agreement is in plain language.

## 8. Product Capabilities Across the Journey

| Phase | Capability |
|---|---|
| Procurement | Supplier history, document tracking |
| Receiving | Anomaly flag, batch capture |
| Installation | Fitment flag with structured comment |
| Discovery | Parts traceability, batch query |
| Safety Response | Recall workflow, comms campaign |
| Supplier Recovery | Claim packaging, evidence export |
| Authority Reporting | Form generation with evidence |
| Network Intel | Anonymized alert feed |

### Use Cases

**Use Case 1 — Pre-installation detection of counterfeit brake pads.** Technician notices weight difference, flags before install, parts manager quarantines batch, supplier issues full credit. Total cost to workshop: 2 hours labor. Customer never affected.

**Use Case 2 — Premature alternator failure traced to counterfeit.** Customer's car stalls 6 weeks after replacement. Investigation reveals counterfeit alternator. 38 other customers received the same batch. Recall workflow contacts all 38; 33 respond, 31 replaced under warranty, 2 had already failed. Supplier issues partial credit but disputes liability for labor. Reported to MoC.

**Use Case 3 — Tear-down discovery of prior-workshop counterfeit.** Workshop A finds a counterfeit airbag installed by an unknown prior workshop during unrelated work. Workshop A informs the customer who consents to documentation. Workshop A reports to authorities and replaces the airbag with a genuine unit at insurer cost. Customer becomes a public advocate.

## Related Topics

- 01 Day in Life of Purchase Agent
- 07 Insurance Subrogation Journey
- Engineering: parts traceability
- KSA consumer protection regulations

## Sources

- Saudi Customs counterfeit-seizure data (public)
- Ministry of Commerce counterfeit-trade guidance
- Interviews with parts wholesalers (n=4)
- Industry reports on counterfeit auto parts in GCC

## Audiences

- Parts Managers and Procurement
- Technicians and Service Advisors
- Workshop Owners
- Product (Parts, Quality, Comms)
