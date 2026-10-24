# Hardware Disposal & E-Waste — KSA Compliance & Data Sanitization

## Executive Summary

SalisAuto retires roughly 1,200 IT and workshop hardware assets per year — laptops, servers, OBD scanners, diagnostic tablets, network gear, UPS batteries, and end-of-life EV traction packs. Improper disposal exposes the company to data-breach liability (PDPL Article 18), MEWA fines for unauthorized waste streams, brand damage, and missed circular-economy targets in SLIS-GMS ESG commitments. This document defines the KSA hardware disposal standard: NIST 800-88 data sanitization for IT assets, chain-of-custody manifests, MEWA-licensed e-waste haulers, asset-resale partner channel for refurb-grade gear, and a mandatory destruction certificate workflow integrated to the SLIS-GMS asset register.

## Table of Contents

1. Asset Categories & Regulatory Mapping
2. Data Sanitization Standard (NIST 800-88)
3. Physical Destruction & Verification
4. Logistics — Chain of Custody and Vendor Selection
5. Resale, Refurb, and Donation Channels
6. Reporting & ESG Metrics
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Asset Categories & Regulatory Mapping

| Category | Examples | Primary Regulation | Disposal Class |
|----------|----------|-------------------|----------------|
| Storage-bearing IT | Laptops, servers, NAS, tablets | PDPL + MEWA H-3 | Sanitize + recycle |
| Network gear | Switches, routers, firewalls | PDPL (configs) | Wipe configs + recycle |
| Diagnostic tools | OBD scanners, alignment heads | MEWA H-3 | Recycle |
| UPS / battery | Lead-acid, Li-ion small | MEWA H-1 / H-3 | Licensed hauler |
| EV traction packs | OEM-branded | MEWA H-1 + OEM take-back | OEM channel |
| Display & printers | Monitors, MFPs | MEWA H-3 | Recycle |
| Cables & metal | Copper, alu, steel | Scrap | Scrap merchant |

PDPL Article 18 obliges controllers to ensure secure destruction of personal data when the lawful basis for processing ends. Failure exposes SalisAuto to administrative fines up to SAR 5,000,000.

## 2. Data Sanitization Standard (NIST 800-88)

SLIS-GMS standardizes on NIST 800-88 Revision 1 with three approved levels:

- **Clear:** Software overwrite (single-pass random) — acceptable only for non-sensitive devices being redeployed internally.
- **Purge:** Cryptographic erase or 3-pass overwrite + verification — required for any device that processed customer or employee data.
- **Destroy:** Physical destruction (shredding, crushing, degaussing) — required for end-of-life devices leaving company custody.

```
Asset Tagged for Retirement
        |
        v
Data Class? -----> No PII/PHI ----> Clear -----> Redeploy or Resale
        |
        | (PII / PHI / Financial / Source)
        v
Decide: Reuse Internal? --> YES --> Purge ----> Quarantined Redeploy
        |
        | NO
        v
Physical Destroy --> Cert. of Destruction --> Recycle
```

Tools: Blancco Drive Eraser (NIST-certified), built-in OPAL self-encrypting drive crypto-erase, degaussing for spinning rust. Each event generates a serialized PDF certificate logged to the asset register against the asset tag.

## 3. Physical Destruction & Verification

For Destroy-class events, SLIS-GMS uses a contracted shredding partner that brings a mobile shredder on-site. Drives are shredded to 6mm particle size (NSA/CSS EPL-compliant). Process:

1. Asset officer reads tag, photographs drive
2. Drive placed in tamper-evident bag
3. Bag carried to mobile shredder by witness
4. Drive shredded; particles sampled to verify size
5. Certificate of Destruction issued with serial numbers
6. Asset register updated, witness signs

For devices with embedded eMMC or BGA storage (tablets, phones, IoT diagnostic tools), the entire device is physically destroyed using crusher or industrial shredder.

## 4. Logistics — Chain of Custody and Vendor Selection

Vendor requirements:
- MEWA hazardous waste transport license (active, copy on file)
- ISO 14001 + ISO 27001 certification
- Vehicle GPS tracking with SLIS-GMS visibility
- Insurance: data-breach + environmental liability ≥ SAR 5M
- Audit rights and right-to-inspect downstream facility

Approved partners (current):
- Saudi Investment Recycling Company (SIRC) — primary
- Averda KSA — secondary
- Saudi Re-Tech (SARTCO) — IT focus

Each pickup uses a 3-part manifest (consignor, transporter, consignee). SLIS-GMS Asset Manager retains a copy and reconciles the consignee return signature within 5 working days.

## 5. Resale, Refurb, and Donation Channels

Assets ≤ 3 years old in good condition may flow to:
- **Resale to staff** via auction portal (clear-grade sanitization)
- **Refurb partner** (Restored Devices, Refurbed KSA) for residual value capture
- **Donation** to Tamkeen / Ehsan-registered charities (laptops to schools, etc.) — generates tax and ESG credit

Residual-value recovery in FY2025 was SAR 412,000 across 380 laptops — 18% of original capex recovered.

## 6. Reporting & ESG Metrics

| KPI | Target | Definition |
|-----|--------|------------|
| Sanitization compliance | 100% | Cert. issued / assets retired |
| Manifest reconciliation | 100% within 5 days | Manifest closure rate |
| Resale / reuse rate | ≥ 25% | Reused units / total retired |
| Landfill diversion | ≥ 90% | Recycled mass / total mass |
| Data incidents (post-retire) | 0 | Breach reports linked to retired assets |
| ESG report disclosure | Annual | E-waste section of sustainability report |

Reports roll into the SLIS-GMS ESG dashboard and feed PDPL audit evidence.

## Use Cases

**UC-1 — Fleet Laptop Refresh 2026.** 420 laptops retired. 320 sold via staff auction (clear-sanitized); 80 donated to Ehsan-registered charity after purge; 20 physically destroyed (executive devices). Zero data incidents. SAR 380K residual recovered.

**UC-2 — Branch Renovation E-Waste Stream.** Riyadh Olaya renovation produced 2.4 tonnes mixed e-waste including UPS batteries. SIRC manifested and processed; 96% diversion from landfill. Used in ESG case study.

**UC-3 — EV Pack Take-Back.** Two end-of-life OEM traction packs returned to OEM under contractual take-back. Saved SAR 28K disposal cost and met MEWA H-1 obligation through OEM logistics chain. Used as template for EV warranty negotiation language.

## Related Topics

- `theme_13_hardware_infrastructure/21_workshop_drainage_water.md`
- `theme_13_hardware_infrastructure/24_battery_room_safety.md`
- `theme_11_audit_compliance_playbooks/16_pdpl_evidence_pack.md`
- `theme_01_saudi_regulatory/MEWA_waste_classifications.md`

## Sources

- NIST SP 800-88 Rev. 1 — Guidelines for Media Sanitization
- KSA Personal Data Protection Law (PDPL) and Implementing Regulations
- MEWA Hazardous Waste Manifest Procedures 2024
- ISO/IEC 21964 — Destruction of Data Carriers
- SalisAuto Asset Lifecycle Policy SLIS-GMS-IT-025

## Audiences

CISO, IT Asset Manager, Procurement Lead, Compliance Officer, HSE Officer, ESG Reporting Lead, Branch Manager, Internal Audit.
