# Saudi Customs & FASAH Integration: Full Treatment

**Regulatory authority:** Zakat, Tax and Customs Authority (ZATCA) for customs functions (the Customs Authority was merged into ZATCA in 2021); Saudi Customs operationally; FASAH platform as the digital trade window
**Primary instruments:** GCC Common Customs Law (binding across all GCC states); Saudi Customs Implementing Regulations; Unified Customs Tariff; FASAH platform terms of use; SABER product-conformity platform (SASO administered); WTO Trade Facilitation Agreement obligations
**Document audience:** Parts Network product owners, B2B procurement managers, supply-chain leads, compliance officers, sales engineers in cross-border conversations
**Related canonical topic:** `_TOPIC_FULL/10_integrations.md` (Parts Network); `_TOPIC_FULL/06_modules_catalogue.md` (B2B Parts Network)

---

## Executive Summary

The B2B Parts Network within SalisAuto is the marketplace that connects garages to parts suppliers — and increasingly, to suppliers outside the Kingdom. Cross-border movement of automotive parts is subject to the GCC Common Customs Law (uniformly applied across the GCC), the Unified Customs Tariff, SASO's product-conformity regime (the SABER platform), VAT-on-import rules under ZATCA, and the operational mechanics of the FASAH platform — the Kingdom's single-window for trade. A typical inbound parts shipment touches customs declaration, HS-code classification, duty assessment, VAT-on-import, conformity verification via SABER, manifest reconciliation, and release at the port of entry (Jeddah Islamic Port, Dammam, King Khalid International Airport cargo, Riyadh Dry Port for inland clearance, the Salwa border crossing for GCC overland). Each step is now electronic and surfaced through FASAH. This document explains the regulatory mechanics, the HS-code classification practice for automotive parts, customs duty rates, the SABER conformity layer, and SalisAuto's integration architecture with FASAH and SABER. It is the operational reference for any B2B Parts Network conversation involving cross-border supply.

---

## Table of Contents

1. The Saudi Trade Stack: Customs, FASAH, SABER, ZATCA
2. The Cross-Border Lifecycle of a Parts Shipment
3. HS Code Classification for Automotive Parts
4. Customs Duty Rates and the Unified Customs Tariff
5. VAT on Import and the ZATCA Interaction
6. SABER Conformity and Product Standards
7. FASAH Integration Architecture
8. Authorized Economic Operator (AEO) and Trade Facilitation
9. Practical Use Cases
10. Related Topics & Cross-References
11. Sources & Further Reading
12. Audiences

---

## 1. The Saudi Trade Stack: Customs, FASAH, SABER, ZATCA

Saudi Customs ceased to exist as a standalone authority in 2021 when it was merged into the newly-renamed ZATCA. Operationally, Saudi Customs as a brand and as the agency interfacing with importers continues; its rules are integrated into the broader ZATCA regulatory pipeline. The principal instruments are:

- **GCC Common Customs Law** — a single customs code binding on Saudi Arabia, UAE, Bahrain, Kuwait, Oman, Qatar. Establishes shared procedures, harmonized tariff, common origin rules.
- **Unified Customs Tariff** — the harmonized tariff schedule, based on the World Customs Organization's Harmonized System (HS), extended to country-specific subheadings.
- **Saudi Customs Implementing Regulations** — the operational detail.
- **WTO Trade Facilitation Agreement** — Saudi Arabia is a WTO member; many process modernizations track the TFA.
- **SABER Platform** — SASO's product-conformity verification platform; required for almost all regulated goods entering Saudi Arabia.
- **FASAH** — the single-window platform operated by the Saudi Public Investment Fund and Saudi Customs; the primary digital interface between importers, customs agents, port operators, shipping lines, and regulators.

The trade stack:

```
[ Foreign supplier ]
        |
        v
[ Carrier / freight forwarder ]
        |
        v
[ Customs broker / direct importer ]
        |
        v          (declaration, payment)
   [ FASAH ]
        |
        +-----> [ ZATCA / Customs assessment ]
        |
        +-----> [ SABER (conformity) ]
        |
        +-----> [ Port operator (release) ]
        |
        v
[ Importer warehouse / garage ]
```

SalisAuto's role is the importer-side interface: helping the garage or wholesaler that is importing parts to manage the declaration data, the duty calculation, the SABER conformity status, the VAT-on-import accounting, and the parts-arrival reconciliation.

## 2. The Cross-Border Lifecycle of a Parts Shipment

A typical inbound parts shipment passes through eight stages:

**Stage 1 — Pre-shipment.** The garage or wholesaler places a B2B order with a foreign supplier through the SalisAuto B2B Parts Network. SalisAuto enriches the order with HS codes and a duty/VAT estimate so the buyer sees landed-cost transparency upfront.

**Stage 2 — Supplier shipment.** The supplier ships, providing a commercial invoice, packing list, bill of lading (sea) or air-waybill (air), certificate of origin, and SABER Certificate of Conformity for the SKU.

**Stage 3 — Pre-arrival declaration.** The customs broker (acting for the garage) lodges the customs declaration in FASAH ahead of arrival, attaching shipping documents.

**Stage 4 — Risk assessment.** Customs runs a risk-engine evaluation: low-risk shipments are released without physical inspection; higher-risk shipments are flagged for documentation review or physical examination.

**Stage 5 — Duty and VAT calculation.** Customs assesses duty per the Tariff and VAT at 15% on (CIF value + duty + other charges). Payment is collected via FASAH.

**Stage 6 — SABER verification.** For regulated goods (most automotive parts are regulated for safety and standards), the SABER record is verified — confirmed SABER COC must exist for the SKU.

**Stage 7 — Release.** Once duty, VAT, and conformity are cleared, customs releases the shipment to the port operator for collection.

**Stage 8 — Garage receipt.** Parts arrive at the garage; receipt is recorded in SalisAuto inventory; landed cost is allocated to inventory value.

The full cycle for sea freight is typically 5–14 days from arrival; for air freight, 24–72 hours.

## 3. HS Code Classification for Automotive Parts

The Harmonized System is a 6-digit international code for trade goods; Saudi Arabia extends the codes to 8-digit subheadings for national use. For automotive parts, the principal chapter is **Chapter 87** (Vehicles other than railway or tramway rolling stock, and parts and accessories thereof).

Common heading-level codes:

| Heading | Description |
|---------|-------------|
| 8703 | Motor cars and other motor vehicles principally designed for transport of persons |
| 8704 | Motor vehicles for the transport of goods |
| 8706 | Chassis fitted with engines |
| 8707 | Bodies (including cabs) |
| 8708 | Parts and accessories of motor vehicles of 8701–8705 — the most heavily-used heading |
| 8511 | Electrical ignition or starting equipment (sparkplugs, distributors, starter motors) |
| 8512 | Electrical lighting/signaling equipment (headlamps) |
| 4011 | New pneumatic tyres of rubber |
| 4013 | Inner tubes |
| 4016 | Other articles of vulcanised rubber (gaskets, hoses) |
| 4009 | Rubber tubing (brake hoses, fuel hoses) |
| 7007 | Safety glass (windshields, side glass) |
| 8407–8408 | Internal combustion engines |
| 8409 | Parts of engines |

Subheadings of 8708 cover the long tail of body and chassis parts — brake pads (8708.30), gearboxes (8708.40), drive axles (8708.50), road wheels (8708.70), bumpers (8708.10), and so on.

The classification of a part is a non-trivial task. SalisAuto's B2B Parts Network catalogues SKUs with their HS codes. The catalogue is populated:

- For OEM parts, from manufacturer documentation and the supplier's own HS classification.
- For aftermarket parts, from supplier-provided codes verified against a customs-broker reference list.
- Where ambiguous, classifications are validated with a binding tariff ruling from Saudi Customs.

A miscclassified shipment can be re-assessed by customs with retrospective duty, penalties, and shipment delay. SalisAuto's catalogue therefore treats HS codes as a quality-controlled field with versioning.

## 4. Customs Duty Rates and the Unified Customs Tariff

Saudi Arabia's customs duty rates for automotive parts are generally moderate. The GCC Common External Tariff sets baseline rates, with national supplements:

- **Most automotive parts:** 5% ad valorem (the GCC default rate for industrial goods).
- **Tyres (4011):** 5–12% depending on subheading.
- **Vehicles (8703, 8704):** 5% generally, with carve-outs.
- **Certain protected categories:** higher rates may apply if the part competes with a domestically-produced equivalent under a national-industry protection regime.

Origin matters. Goods originating in GCC member states benefit from duty-free movement under the GCC Customs Union. Goods originating from countries with which Saudi Arabia has a free-trade arrangement (e.g., the Greater Arab Free Trade Area members) may benefit from preferential rates if origin can be substantiated with a certificate of origin in the prescribed form.

SalisAuto's landed-cost calculator:

```
Landed Cost = Invoice value (CIF)
            + Insurance and freight (if EXW or FOB invoice)
            + Customs duty (HS-code rate × CIF)
            + VAT-on-import (15% × (CIF + Duty))
            + Customs broker fees
            + Port handling
            + Local transport
```

The calculator surfaces the duty rate, the duty amount, the VAT amount, and the all-in landed cost to the buyer before the order is confirmed.

## 5. VAT on Import and the ZATCA Interaction

VAT on import at 15% applies to almost all imported automotive parts. The mechanics:

- Duty is computed on CIF value; VAT is computed on (CIF + Duty + other charges).
- VAT-on-import is generally **recoverable** by a VAT-registered importer as input VAT against output VAT.
- ZATCA's e-invoicing system can recognize a Customs Declaration as a VAT-relevant document; the declaration reference enters the buyer's accounting as a tax document.
- Where the importer is not VAT-registered (typical SMB below the registration threshold), VAT-on-import becomes a cost.

SalisAuto's accounting module:

- Records the import VAT against the import-declaration reference.
- Posts the VAT as recoverable input VAT to the VAT-on-import account.
- Reconciles against the periodic VAT return where input VAT is offset against output VAT.
- Produces an import VAT detail report for the quarterly VAT return preparation.

## 6. SABER Conformity and Product Standards

SABER is SASO's electronic product-conformity platform. For regulated goods entering Saudi Arabia, SABER requires:

- The product to be registered against an applicable Saudi technical regulation.
- A Certificate of Conformity (CoC) issued by a SASO-accredited conformity assessment body before shipment.
- A Shipment Certificate of Conformity (S-CoC) issued for each shipment.

Many automotive parts fall under SASO Technical Regulations: brake pads, tyres, batteries, lubricants, automotive lighting equipment, child restraints, and various others. Failure to present a valid SABER CoC at customs causes the shipment to be denied entry or sent for sampling.

SalisAuto's B2B Parts Network:

- Records the SABER CoC reference for each SKU at the catalogue level.
- Refuses to accept orders for SKUs without a current CoC where Saudi import is the destination.
- Tracks CoC expiry and surfaces renewal requirements to the supplier.
- Generates the S-CoC reference at order time for inclusion in the customs documents.

## 7. FASAH Integration Architecture

FASAH (the Arabic word for "clearance") is the Kingdom's single-window. Almost every customs-touching operation flows through FASAH. The platform exposes APIs (the FASAH API gateway) for:

- Submitting customs declarations (Bayan, the Arabic for "declaration").
- Querying declaration status.
- Receiving release notifications.
- Submitting amendments.
- Looking up tariff codes and duty rates.
- Coordinating with port operators (manifest, gate-in, gate-out).
- Querying SABER status.

SalisAuto's FASAH integration is a Tier 2 integration (i.e., available to enterprise tenants engaged in significant cross-border activity; SMB tenants typically use a customs broker rather than direct FASAH integration). The integration architecture:

```
[ SalisAuto B2B Parts Network ]
        |
        |  (API)
        v
[ SalisAuto FASAH Bridge ]
        |
        |  (FASAH API)
        v
[ FASAH ]
        |
        +--> ZATCA assessment
        +--> SABER verification
        +--> Port operator
```

The bridge handles:

- Declaration data transformation from the B2B Parts Network order to the FASAH Bayan format.
- Document attachment (commercial invoice PDF, packing list, BoL, CoC).
- Status polling and webhook reception.
- Duty/VAT calculation reconciliation.
- Release notification ingestion.

Authentication uses the FASAH credential model (a registered importer's National Address linkage). Audit logs capture every API exchange; retention 7 years (consistent with ZATCA's invoice retention).

For SMB tenants, the same workflow runs in a manual-assist mode — the broker logs into FASAH externally and SalisAuto receives status updates via email-parsing or broker-portal integration.

## 8. Authorized Economic Operator (AEO) and Trade Facilitation

Saudi Customs operates an AEO program, accrediting reliable importers and traders for expedited clearance. AEO status grants:

- Lower physical inspection rates.
- Priority processing.
- Simplified declarations.
- Possible deferred duty payment.

For a SalisAuto enterprise customer that imports parts at scale, AEO accreditation can materially reduce inventory lead time and working-capital tie-up. SalisAuto's compliance and operations module supports AEO maintenance:

- Tracks declaration accuracy (a low error rate is an AEO criterion).
- Records audit trail integrity.
- Surfaces self-assessment fields aligned with the AEO criteria.
- Generates the periodic AEO report.

AEO is a multi-year journey — initial accreditation typically takes 6–12 months. SalisAuto's positioning is that the platform's audit-quality and document-integrity make the AEO journey easier for customers that pursue it.

## 9. Practical Use Cases

**Use Case 1 — A garage's first inbound shipment from China.**

A specialist garage importing JDM (Japanese Domestic Market) parts from a consolidator in Guangzhou places an order via the B2B Parts Network. The order: 14 SKUs, total invoice value USD 38,400, sea freight via Shanghai-Jeddah. SalisAuto's landed-cost calculator returns: duty SAR 7,200 (5% on SAR 144,000 CIF), VAT SAR 22,680 (15% on (CIF + duty)), broker SAR 1,200, port SAR 600 — landed cost SAR 175,680. The garage confirms; an order with required SABER CoC references is placed; the supplier ships; documents are uploaded; the broker lodges via FASAH; release within 4 days; parts arrive at the garage; inventory is received and landed cost allocated.

**Use Case 2 — A SABER-non-compliant SKU.**

The garage attempts to add a new brake-pad SKU from a non-SASO-registered supplier. The B2B Parts Network refuses to list the SKU for Saudi destinations until a SABER CoC is obtained. The garage works with the supplier to obtain certification through a SASO-accredited body; 4 weeks later, the CoC is in place; the SKU is listed.

**Use Case 3 — A misclassified SKU.**

A wholesaler's catalogue has an automotive sensor classified under 9032 (process-control instruments) when it should be 8708 (vehicle parts) — the duty rate is the same, but customs requires reclassification. SalisAuto's catalogue versioning records the reclassification; future orders use the corrected code. Customs accepts the reclassification without retrospective penalty because volume was small.

**Use Case 4 — GCC origin claim.**

A part is manufactured in the UAE and qualifies as GCC origin under the Common Customs Law rules. The supplier provides a certificate of origin; SalisAuto includes the certificate in the order documents; customs assesses duty at 0% (GCC duty-free); landed cost falls by 5%. The wholesaler's purchasing strategy shifts toward GCC suppliers for duty-sensitive SKUs.

**Use Case 5 — Quarterly VAT return reconciliation.**

The wholesaler's quarterly VAT return needs to net input VAT (paid on imports) against output VAT (charged on sales). SalisAuto's accounting module produces the VAT report including a detailed schedule of import-VAT-on-import by customs-declaration reference. The total reconciles with the ZATCA portal's import-VAT register; the return is filed.

## 10. Related Topics & Cross-References

**Within this theme:**
- `00_theme_overview.md` — placement among regulators.
- `07_moci_consumer_protection.md` — CR linkage at the importer level.
- `01_pdpl_personal_data_protection.md` — supplier and customer personal data in trade workflows.

**Canonical topic files:**
- `_TOPIC_FULL/06_modules_catalogue.md` — B2B Parts Network module.
- `_TOPIC_FULL/10_integrations.md` — integration patterns.
- `_TOPIC_FULL/16_accounting_and_finance.md` — landed-cost accounting and VAT.
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md` — ZATCA overlap.

**Sources in `_ORGANIZED/`:**
- `security_compliance/saudi_compliance_zatca_vat.md`.
- `business/financials_and_gtm.md` — landed-cost effect on margins.

## 11. Sources & Further Reading

- **GCC Common Customs Law** — text and implementing regulations.
- **Saudi Customs Implementing Regulations** — ZATCA / customs side.
- **Unified Customs Tariff** — current edition.
- **WTO Harmonized System** — WCO authoritative reference for HS codes.
- **WTO Trade Facilitation Agreement.**
- **SABER Platform documentation** — saber.sa.
- **FASAH Platform documentation** — fasah.sa.
- **VAT Implementing Regulations** (ZATCA) — VAT-on-import provisions.
- **AEO Programme** documentation — Saudi Customs.
- SalisAuto internal: `10_integrations.md`, `16_accounting_and_finance.md`.

## 12. Audiences

- **B2B Parts Network product owners** maintaining the cross-border surface.
- **Supply-chain managers** at garage chains and parts wholesalers.
- **Customs brokers** integrating with the B2B Parts Network.
- **Finance teams** managing landed-cost and VAT recovery.
- **Compliance officers** for AEO and SABER record-keeping.
- **Sales engineers** in cross-border-supply conversations.
- **Suppliers** preparing to list parts on the Network with Saudi destinations.
- **Executive sponsors** evaluating regional supply-chain strategy.
