# Theme 13.W2.9 — EV Charging Infrastructure

## Executive Summary

This document is the canonical reference for planning, procuring, installing, and operating Electric Vehicle (EV) charging infrastructure across SalisAuto / SLIS-GMS branches in the Kingdom of Saudi Arabia. It covers three distinct deployment contexts — customer-facing chargers (waiting-lounge convenience), workshop EV-service chargers (charging vehicles undergoing diagnostic / repair work), and (in selected branches) public-revenue charging — and addresses the regulatory regime (WERA EV-charging license, EVIA infrastructure framework), connector standards (CCS2 dominant for KSA new vehicles, GB/T for Chinese imports, NACS emerging), Level-2 AC and DC fast-charging (DCFC) hardware SKUs with KSA SAR pricing, grid-impact and load management, payment integration, and the SalisAuto strategic posture as KSA EV penetration ramps from ~2% of new sales in 2024 toward 30% by 2030.

## Table of Contents

1. Why EV Charging at a Service Garage Now
2. KSA EV Market Context & Connector Standards
3. The Three Deployment Contexts
4. Level-2 AC Hardware & SKUs
5. DC Fast Charging (DCFC) Hardware & SKUs
6. Grid Impact, Load Management & Solar Synergy
7. Payment, Roaming & WERA Regulatory Framework
8. Vendor Matrix & EPC Selection
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why EV Charging at a Service Garage Now

### 1.1 The EV trajectory

KSA EV new-vehicle share rose from 0.3% in 2022 to ~2% in 2024 and is targeted at 30% by 2030. The catalysts:

- PIF investment of USD 5.6B in Lucid (Saudi assembly plant in KAEC, operational 2024)
- Ceer (PIF + Foxconn JV) launching first models late 2025-2026
- Hertz, Careem and corporate fleets piloting EV adoption
- Aramco's own internal fleet commitments
- Tesla store expected to open in Riyadh in 2026

By 2027, EVs will represent 8-12% of vehicles on Saudi roads — the inflection point at which service infrastructure must be ready. SalisAuto's strategic position:

- Branches without EV charging cannot service EVs (no on-site charging during diagnostic, no road-test recharge, no customer convenience)
- Branches with EV charging differentiate, attract EV-driving customers across the broader service mix (the EV customer also services any household ICE vehicle)
- Selected high-traffic SalisAuto branches can monetize public DCFC, generating SAR 380,000-820,000 annual revenue per high-utilization DCFC site

### 1.2 The four business drivers

- **Service capability** — Be ready to service EVs entering warranty (Lucid, Ceer, Tesla, BYD, NIO, Hongqi)
- **Customer attraction** — Provide L2 charging in customer parking; offset two hours of free electricity to retain the customer for the wait
- **Differentiated tender response** — Government and PIF-affiliated fleet RFPs increasingly demand EV-service-ready vendors
- **Revenue from DCFC** — At SAR 1.50-1.80/kWh public pricing and 45-55% utilization in Tier-1 sites, attractive infrastructure-style returns

---

## 2. KSA EV Market Context & Connector Standards

### 2.1 The vehicle/connector matrix

| Vehicle | AC connector | DC connector | Max DC | Notes |
|---------|-------------|--------------|--------|-------|
| Lucid Air (KSA) | Type 2 | CCS2 | 300 kW | Made-in-KSA |
| Ceer | Type 2 | CCS2 | 250 kW (TBC) | KSA launch 2026 |
| Tesla Model 3/Y (grey import) | Type 2 | CCS2 (EU spec) | 250 kW | US-spec NACS not used in KSA |
| BMW iX / i7 | Type 2 | CCS2 | 195 kW | Dealer present in KSA |
| Mercedes EQ | Type 2 | CCS2 | 200 kW | Dealer present in KSA |
| Audi e-tron | Type 2 | CCS2 | 150 kW | Dealer present in KSA |
| Porsche Taycan | Type 2 | CCS2 | 270 kW | Dealer present in KSA |
| Hongqi (Hong Qi) E-HS9 | Type 2 | CCS2 | 100 kW | Dealer present in KSA |
| BYD (Han, Atto3, Seal) | Type 2 | GB/T | 60-150 kW | Major imports; GB/T crucial |
| NIO (planned) | Type 2 | GB/T | 130 kW | TBC for KSA |
| Volvo EX90 | Type 2 | CCS2 | 250 kW | Dealer present in KSA |

### 2.2 The connector strategy

KSA new vehicles are dominantly **CCS2** (Type 2 AC + CCS2 DC), aligned with European/Middle East standards. **GB/T** is required for Chinese imports — BYD, the largest EV brand in KSA by volume (2024-25). NACS (Tesla-North-American) is not used in KSA. SalisAuto policy: all new DCFC dual-port CCS2 + GB/T (or CCS2-only at L2). Branches expecting heavy BYD/Chinese traffic add GB/T capability.

### 2.3 AC speed tiers

| Speed | Power | Time 10-80% (60 kWh battery) | Use case |
|-------|-------|------------------------------|----------|
| Type 2 single-phase 7.4 kW | 7.4 kW | 7.5 hours | Slow / overnight |
| Type 2 three-phase 11 kW | 11 kW | 5 hours | Workplace, service-bay charging |
| Type 2 three-phase 22 kW | 22 kW | 2.5 hours | Customer waiting, fast L2 |

KSA 3-phase 400V is widely available in commercial buildings, making 11/22 kW the practical norm.

### 2.4 DC speed tiers

| Speed | Power | Time 10-80% | Use case |
|-------|-------|--------------|----------|
| DC Slow | 50 kW | 50-65 min | Budget DCFC, neighborhood retail |
| DC Standard | 120-150 kW | 25-35 min | Mainstream DCFC |
| DC Fast | 180-250 kW | 18-25 min | Highway, premium retail |
| Ultra-Fast | 350-400 kW | 12-18 min | Corridor, future-proof |

For SalisAuto, customer-facing chargers are typically 22 kW AC (right-sized to service wait time) plus a single 120-180 kW DCFC for road-test recharge or quick top-ups.

---

## 3. The Three Deployment Contexts

### 3.1 Context A — Customer-facing convenience charging

- 2-6 L2 chargers at 22 kW each
- Located in customer parking
- Free electricity offered as a service amenity during the customer's wait
- Per-charge limit (e.g., 25 kWh / 1.5 hour cap) prevents abuse
- Payment optional (free) or pay-on-overstay
- Software integration with SLIS-GMS so the customer's RO and charge session correlate

### 3.2 Context B — Workshop EV-service charging

- 2-4 dedicated chargers inside or adjacent to the service bays
- Mix: 1-2 L2 (11/22 kW) and 1 DCFC (60-120 kW)
- Used for: pre-test-drive charging (technician needs 30% SOC to road-test), HV battery diagnostic charging cycles, post-repair verification charging
- Hardened against bay-environment hazards: water/dust, mechanical impact, EMC from workshop tools
- Accessible only to technicians (RFID badge)

### 3.3 Context C — Public-revenue DCFC

- 1-4 DCFC units at 120-350 kW
- Located in branches with high-traffic frontage (Riyadh KAFD, Jeddah Corniche, Olaya, Eastern Province highways)
- Public-pay; integrated with payment apps and roaming networks (Tarabut, EVIQ)
- WERA EV-charging service-provider license required
- SalisAuto economics: capex SAR 320,000-680,000 per DCFC; opex SAR 35,000-65,000/yr; revenue SAR 380,000-820,000/yr at 45-55% utilization
- Typically deployed at top 12-18 SalisAuto branches by foot traffic

### 3.4 The branch deployment matrix

| Branch class | Context A (L2 customer) | Context B (workshop) | Context C (public DCFC) |
|--------------|--------------------------|-----------------------|--------------------------|
| Express service | 2 × 22 kW | 1 × 11 kW | No |
| Standard | 4 × 22 kW | 1 × 22 kW + 1 × 60 kW DC | No |
| Large flagship | 6 × 22 kW | 2 × 22 kW + 1 × 120 kW DC | Optional 2 × 180 kW DC |
| Highway / corridor branch | 4 × 22 kW | 1 × 22 kW + 1 × 60 kW DC | 4 × 180-250 kW DCFC |

---

## 4. Level-2 AC Hardware & SKUs

### 4.1 The L2 SKU matrix

| SKU | Power | Connector | Mount | Network/OCPP | KSA SAR ex-VAT |
|-----|-------|-----------|-------|---------------|----------------|
| ABB Terra AC W22 | 22 kW 3-ph | Type 2 socket | Wall/post | OCPP 1.6 + 2.0, 4G | 5,800-7,200 |
| ABB Terra AC W11 | 11 kW 3-ph | Type 2 socket | Wall/post | OCPP 1.6 + 2.0, 4G | 5,200-6,400 |
| Schneider EVlink Pro AC | 22 kW 3-ph | Type 2 socket or cable | Wall/post | OCPP 1.6, BACnet | 6,200-7,800 |
| Wallbox Pulsar Plus | 22 kW 3-ph | Type 2 cable | Wall | OCPP 1.6, WiFi/4G | 4,800-5,800 |
| Wallbox Commander 2 | 22 kW 3-ph | Type 2 socket | Pedestal | OCPP 1.6, MID meter | 9,800-11,500 |
| Alpitronic HYC22 | 22 kW 3-ph | Type 2 | Pedestal | OCPP 2.0 | 7,800-9,200 |
| EVBox Liviqo C | 22 kW 3-ph | Type 2 socket | Wall | OCPP 1.6, 4G | 6,400-7,500 |
| Lucid Connected Home (KSA only) | 19.2 kW 1-ph | Type 2 cable | Wall | App-only | 8,500-10,000 |

### 4.2 The siting & install

- 3-phase 400V supply, 32A circuit per 22 kW charger
- Type-A RCD + Type-B RCD-DC (or DC-leakage detection internal to charger)
- Surge protection (Class II SPD on the AC side)
- Earth resistance ≤ 4Ω per SBC 802
- Cable management — pedestal cable holsters to prevent ground-laying damage
- IP54+ enclosure minimum; IP65 for outdoor

### 4.3 The installed cost

Per L2 charger including cable run (≤30 m), pedestal, signage, commissioning: SAR 9,500-14,000 turn-key. Per 4-charger bank in a customer-parking install: SAR 38,000-54,000 plus the upstream DB-board upgrade if 4×22 kW = 88 kW additional load isn't currently spare.

---

## 5. DC Fast Charging (DCFC) Hardware & SKUs

### 5.1 The DCFC SKU matrix

| SKU | Power | Connectors | KSA SAR ex-VAT |
|-----|-------|------------|----------------|
| ABB Terra 54 CJ | 50 kW | CCS2 + CHAdeMO + Type 2 | 145,000-175,000 |
| ABB Terra 124 | 120 kW dual | 2× CCS2 | 285,000-340,000 |
| ABB Terra 184 | 180 kW dual | 2× CCS2 | 365,000-425,000 |
| ABB Terra 360 | 360 kW (split) | 2-4× CCS2 | 685,000-780,000 |
| Tritium PKM150 | 150 kW | CCS2 + CHAdeMO | 260,000-310,000 |
| Tritium RTM75 | 75 kW | CCS2 | 165,000-195,000 |
| Alpitronic HYC150 | 150 kW dual | 2× CCS2 | 245,000-290,000 |
| Alpitronic HYC400 | 400 kW (split) | 2× CCS2 + optional GB/T | 580,000-680,000 |
| Kempower S-Series Satellite | 200-400 kW modular | CCS2 (+optional GB/T) | 380,000-560,000 |
| BTC Power 180 kW | 180 kW dual | CCS2 + CHAdeMO + GB/T | 290,000-340,000 |
| Star Charge Astro Pluto | 180 kW | CCS2 + GB/T | 245,000-285,000 |

### 5.2 The DCFC site capex

A 4-bay DCFC site at 180 kW each requires:

| Line item | SAR |
|-----------|-----|
| 4× 180 kW DCFC units | 1,200,000-1,400,000 |
| MV utility connection (1 MVA transformer + switchgear) | 280,000-380,000 |
| Civils (concrete pads, cable trenching, bollards) | 95,000-145,000 |
| Canopy & lighting | 85,000-140,000 |
| Signage & branding | 25,000-45,000 |
| WERA license & SEC approvals | 35,000-55,000 |
| Payment kiosk / app integration | 35,000-60,000 |
| Commissioning & testing | 25,000-45,000 |
| **Total turn-key** | **1,780,000-2,270,000** |

### 5.3 The DCFC economics

Reference: 4-bay 180 kW site, year-2 utilization 18%, year-5 utilization 45%.

| Year | Utilization | kWh dispensed | Revenue (SAR 1.65/kWh avg) | OpEx | Net |
|------|-------------|---------------|------------------------------|------|-----|
| 1 | 8% | 252,000 | 415,800 | 142,000 | 273,800 |
| 2 | 18% | 567,000 | 935,550 | 168,000 | 767,550 |
| 3 | 28% | 882,000 | 1,455,300 | 192,000 | 1,263,300 |
| 4 | 38% | 1,197,000 | 1,975,050 | 218,000 | 1,757,050 |
| 5 | 45% | 1,417,500 | 2,338,875 | 245,000 | 2,093,875 |

Simple payback ~3.6 years at the SAR 1.95M reference capex.

---

## 6. Grid Impact, Load Management & Solar Synergy

### 6.1 Load impact

A 4-bay 180 kW DCFC site presents 720 kW peak demand to the grid — more than the entire rest of a typical SalisAuto branch combined. SEC service upgrade is non-trivial: MV connection, 1 MVA transformer, new metering, potentially feeder reinforcement. Typical SEC engineering study and connection works: 8-14 months and SAR 150,000-380,000 in connection charges.

### 6.2 Dynamic load management (DLM)

A site-wide DLM controller monitors total site load and throttles individual chargers to stay within the site's contracted demand. Example: site contract 800 kW; office/workshop is consuming 280 kW; DLM allocates 520 kW across active DCFC sessions, throttling individual units from their 180 kW max down to whatever fits. Modern chargers (ABB, Kempower, Alpitronic) all support OCPP 2.0 smart-charging profile for DLM. Saves SEC demand-charge spikes and avoids transformer overload.

### 6.3 Solar + EV synergy

A SalisAuto branch with both solar PV (Theme 13.W2.8) and L2 charging benefits from a virtuous load match: customer-vehicle L2 charging during 11:00-14:00 service appointments overlaps with peak solar generation. The branch self-consumes solar via L2 charging at the avoided SAR 0.32/kWh rate (rather than exporting at SAR 0.07). This raises effective solar ROI ~12-18%.

For DCFC, the load is too large for solar alone but a hybrid solar + battery + DCFC concept (in piloting elsewhere globally) is being explored for SalisAuto highway sites where grid connection cost is prohibitive.

### 6.4 ASCII single-line diagram

```
                +-- SEC MV feed --+
                |                  |
                v                  v
        +-- 1 MVA Tx --+    +-- existing LV --+
                |              |
                v              v
        +-- DCFC bus --+   +-- branch bus --+
        | 4 × 180 kW   |   | offices, bays  |
        | dynamic LM   |<--| solar PV in    |
        +--------------+   | (180 kWp DC->AC) |
                           +-----------------+
```

---

## 7. Payment, Roaming & WERA Regulatory Framework

### 7.1 The WERA EV-charging license

Operating publicly-accessible EV charging for revenue requires a WERA EVSP (EV Service Provider) license. Established under the EV Infrastructure Regulation 2024. Requirements:

- Saudi-registered legal entity
- Compliance with EV charging technical standards (TSC EV-001)
- Payment processing per SAMA regulations
- Tariff filing and public disclosure
- Equipment certified to SASO and SEC Approved Lists
- Annual reporting on uptime, energy dispensed, payment-failure rates

The license is required for Context C (public-revenue). Contexts A (free customer convenience) and B (internal workshop use) do not require WERA license but do require SEC interconnection approval.

### 7.2 Payment modalities

| Modality | Adoption | Notes |
|----------|----------|-------|
| Plug & Charge (ISO 15118) | Emerging | Tesla-style auto-billing; CCS2 vehicles increasingly support |
| RFID card | Universal | Site-issued cards or roaming-network cards |
| Mobile app | Dominant | EVIQ (Saudi), Charzio, Plugshare-like apps |
| QR-code at unit | Universal | Apple Pay / mada / STC Pay / Tamara linked |
| Credit card terminal at kiosk | Less common but increasing | EMV-certified |

### 7.3 Roaming

Cross-network roaming via Hubject / E-Clearing.net allows a customer with an account at one network to charge at any roaming-enabled site. The SalisAuto strategic choice: join Hubject and the local EVIQ network at launch, enabling capture of all EV-driver demand regardless of payment app.

### 7.4 Tariff structure

| Customer | Tariff |
|----------|--------|
| Branded SalisAuto customer (RO open) | Free up to 25 kWh or 1.5 hr, then SAR 1.20/kWh |
| Roaming member (DCFC) | SAR 1.45-1.65/kWh |
| Walk-up cash/mada (DCFC) | SAR 1.65-1.80/kWh |
| Idle fee (after 5 min post-session at DCFC) | SAR 0.50/minute |

---

## 8. Vendor Matrix & EPC Selection

### 8.1 Hardware vendors

| Vendor | Country | KSA presence | Strength | Weakness |
|--------|---------|--------------|----------|----------|
| ABB E-mobility | CH/SE | Direct + partners | Best-in-class reliability, full range | Premium price |
| Tritium | AU/US | Via distributors | Modular Veefil/RTM | Smaller installed base |
| Alpitronic | IT | Via distributors | Compact HYC range, fast deployment | Lead times occasionally long |
| Kempower | FI | Via distributors | Modular satellite design, scalable | New entrant in KSA |
| Star Charge | CN | Direct | GB/T native, competitive pricing | Geo-political consideration |
| BTC Power | US | Via distributors | Multi-standard, NACS option | Premium |
| Wallbox | ES | Via Wallbox MEA | Strong L2 line | Limited DCFC |
| Schneider Electric | FR | Direct (strong) | L2 + low-power DC; ecosystem integration | DCFC less competitive |
| Siemens (Sicharge) | DE | Direct | Premium DCFC | Premium |

### 8.2 EPC selection

KSA EPCs experienced in EV charging:

| EPC | Track record | Notes |
|-----|--------------|-------|
| Alfanar Group | EV + solar full-stack | Strong MV-side engineering |
| Schneider Electric KSA Services | L2-heavy commercial | Excellent integration |
| EVIQ KSA (PIF-affiliated) | Public DCFC network | The dominant KSA operator; potential JV partner |
| ABB Saudi (with local partner) | DCFC | Full OEM warranty |
| Almabani / Saudi Bin Ladin Solar | DCFC + civils | Strong civils on greenfield highway sites |

### 8.3 The recommended SalisAuto procurement structure

- L2 Context A and B: Wallbox Commander 2 (cost-effective) or ABB Terra AC W22 (premium reliability)
- Workshop DCFC: ABB Terra 54 CJ (multi-standard) or Star Charge Astro Pluto (GB/T capability)
- Public DCFC (Context C): ABB Terra 184 dual or Alpitronic HYC150 — proven OCPP 2.0 + reliability + KSA-installed-base
- EPC: Alfanar for full-stack; Schneider for L2-only branches

---

## 9. Use Cases

### Use Case 1 — Customer Lucid Air arrives for 12-month service

A customer drives a Lucid Air for a scheduled 4-hour service. Reception checks them in; the advisor offers to plug into a customer-bay L2 charger. The 22 kW Wallbox tops up the Lucid from 42% to 88% over 2 hours, free under the customer-convenience tariff (no charge under 25 kWh; this session is 32 kWh, so SAR 8.40 added to the RO). The customer leaves with a full charge and a goodwill story. Without the charger, the customer would have detoured to a public DCFC after pickup — a 25-minute friction the customer remembers.

### Use Case 2 — Workshop BYD HV battery diagnostic

A BYD Han arrives with a customer-reported intermittent reduced-power warning. The technician plugs into the workshop's 60 kW DC charger (CCS2 + GB/T equipped). The diagnostic protocol requires multiple charge cycles 30%-80%-30% while monitoring HV battery cell voltages. The workshop charger plus the SLIS-GMS scan-tool integration completes the 3-cycle diagnostic over 2.5 hours, isolating a failing balance-circuit module. Without the workshop DC charger, the test would require visiting a public DCFC three times — 2 hours of unbillable transit and customer-care liability for the test driver.

### Use Case 3 — Public DCFC site monetization, Riyadh KAFD

The SalisAuto KAFD flagship branch installs 4× ABB Terra 184 (180 kW dual) on the street-facing frontage under the EVIQ roaming agreement. Capex SAR 1,950,000. Year-1 utilization 9% (early-stage market); revenue SAR 462,000. Year-3 utilization 32%; revenue SAR 1,660,000. Year-5 utilization 48%; revenue SAR 2,500,000. Site achieves payback in year 3.7 and runs as an independent revenue line. Spillover effect: 14% of DCFC users open a SalisAuto service account within 6 months of first charge, materially raising service-revenue capture in the branch's catchment.

---

## 10. Related Topics

- Theme 13.W2.8 — Solar PV (load-match synergy and shared infrastructure)
- Theme 13.W2.1 — UPS (DCFC site needs no UPS; control systems do)
- Theme 13.W2.7 — Access Control Systems (technician-only workshop charger access)
- Theme 18 — EV-Service Capability (technical training, diagnostic equipment)
- Theme 19 — Payment Systems (mada/Apple Pay/STC Pay integration)
- Theme 21 — Vision 2030 Alignment

---

## 11. Sources

- WERA EV Infrastructure Regulation (2024)
- SEC EV-Charging Interconnection Guide (2025)
- SASO Technical Specification TSC EV-001
- ISO 15118 (Plug & Charge)
- OCPP 1.6 and 2.0.1 Specifications (Open Charge Alliance)
- KAPSARC — EV Adoption in Saudi Arabia (2024)
- PIF / Lucid public disclosures (2023-2025)
- BloombergNEF EV Outlook 2025

---

## 12. Audiences

- Facilities Director — site planning, MV connection coordination
- IT Infrastructure Lead — OCPP integration, payment-stack architecture
- Service Director — workshop EV-service capability roadmap
- Finance Director — capex/PPA structuring for public DCFC
- Branch Manager — customer-facing charger operations
- Bid / Tender Manager — EV-readiness as a tender differentiator
- Procurement Lead — EPC selection, vendor terms
