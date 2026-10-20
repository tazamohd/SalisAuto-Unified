# Theme 13.W2.8 — Solar PV for KSA Garages

## Executive Summary

This document is the canonical reference for designing, financing, installing, and operating rooftop solar photovoltaic (PV) systems on SalisAuto / SLIS-GMS service garages, parts warehouses, and branch facilities across the Kingdom of Saudi Arabia. It covers irradiance economics, system sizing for a typical SalisAuto load profile, panel and inverter SKU recommendations with KSA SAR pricing, the Saudi Electricity Company (SEC) Small-Scale Solar PV Systems (SSPV) net-metering program, regulatory approvals from the Water & Electricity Regulatory Authority (WERA), structural and thermal considerations specific to KSA's irradiance and dust environment, the sustainability narrative for ESG-conscious customers and corporate fleet contracts, and the operational economics including payback (typically 4.8-6.8 years), 25-year LCOE, and the operations / maintenance practicality of cleaning panels in a dust-storm climate.

## Table of Contents

1. Why Solar at a KSA Garage Today
2. KSA Irradiance & Load-Profile Match
3. System Sizing & Component Selection
4. SEC Net-Metering & WERA Approvals
5. Vendor & EPC Matrix
6. Structural, Thermal & Dust Considerations
7. Financial Model — Payback, LCOE, ROI
8. Sustainability Story & ESG Reporting
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Solar at a KSA Garage Today

### 1.1 The shifting economics

Three forces have changed the economics of rooftop solar in KSA since 2022:

- **Tariff reform** — SEC commercial-tariff "Tier 2" rates moved from SAR 0.18/kWh to SAR 0.32/kWh in 2018 and have edged higher since. Industrial-tariff Tier 2 is SAR 0.18-0.22/kWh. A 9-bay SalisAuto branch consuming 360,000 kWh/year now pays SAR 88,000-115,000 to SEC. Solar offsets that at LCOE SAR 0.10-0.14/kWh.
- **Module price collapse** — Tier-1 monocrystalline modules landed in KSA at USD 0.34/Wp in 2024, down 40% from 2022. A 100 kWp rooftop system now costs SAR 220,000-310,000 turn-key (was SAR 380,000-450,000 in 2022).
- **Vision 2030 + Saudi Green Initiative** — Government and corporate fleet customers (Aramco, SABIC, ministries, large fleets) now require ESG disclosure from service vendors. SalisAuto branches with solar can table verified Scope 2 emission reduction in tender responses, materially affecting tender win-rate on large contracts.

### 1.2 What a typical SalisAuto branch consumes

A 9-bay branch with a 200 m² parts warehouse, an air-conditioned 350 m² waiting area, and a server room consumes 30,000-42,000 kWh/month, peaking June-August. Peak demand is daytime — compressors, paint-booth ventilation, alignment-machine motors, server room cooling, customer-area HVAC — coinciding perfectly with solar generation. This is the ideal load-match.

### 1.3 What the rooftop offers

A typical SalisAuto rooftop has 1,400-2,400 m² of horizontal area, structurally sound (originally designed for HVAC and water tanks), with limited shading. At ~165 Wp/m² module density (current 600W-class panels at 21% efficiency), that's 230-395 kWp deployable per site — sufficient to offset 55-85% of annual consumption.

---

## 2. KSA Irradiance & Load-Profile Match

### 2.1 The irradiance numbers

| Region | GHI (kWh/m²/day, annual) | Peak month | Trough month | Annual specific yield (kWh/kWp) |
|--------|--------------------------|-----------|--------------|----------------------------------|
| Riyadh | 6.1 | June 7.7 | December 4.2 | 1,820-1,950 |
| Jeddah / Makkah | 5.9 | June 7.4 | December 4.1 | 1,730-1,870 |
| Dammam / Eastern | 5.7 | June 7.2 | January 4.0 | 1,680-1,820 |
| Tabuk | 6.2 | June 7.8 | December 4.3 | 1,850-1,980 |
| Abha (mountains) | 5.5 | May 6.7 | December 4.3 | 1,610-1,750 |

For context: Germany averages ~3.0 kWh/m²/day with ~1,050 kWh/kWp/year. KSA delivers roughly 1.8x the annual yield per panel. The KSA irradiance is among the world's best for PV.

### 2.2 The temperature penalty

PV efficiency degrades ~0.34%/°C above 25°C cell temperature. KSA summer rooftop cell temperatures hit 65-78°C, costing 12-18% of nameplate. Modules rated 600 Wp deliver ~510-525 Wp in July midday. This penalty is real, fully accounted for in the yield numbers above, and partially mitigated by selecting modules with low temperature coefficient (-0.29%/°C class) and adequate air-gap mounting.

### 2.3 The load-match graph (conceptual)

```
  kW
   |                       ___
  450|                  __/   \__
   |               __/             \__
  300|        ___/                       \___      Building load (summer)
   |     __/                                  \___
  150|  _/         === Solar generation ===        \__
   |_/____________________________________________________\__
   00:00     06:00     12:00     18:00     24:00
```

Solar production peaks 11:00-14:00, exactly when the workshop is busiest and AC demand is highest. Daytime consumption ratio (load that occurs while sun is up) is 72-78% for SalisAuto branches, meaning the majority of solar generation is self-consumed at the avoided commercial rate of SAR 0.32/kWh, not exported at the (lower) SEC export rate.

---

## 3. System Sizing & Component Selection

### 3.1 The sizing decision

A SalisAuto branch sizes solar to whichever is smaller:

- The available shade-free rooftop area
- The system that achieves 75-85% annual self-consumption (oversize the array and excess export earns less than self-consumption avoids)
- The SSPV program limit (currently 2 MW per site, well above branch needs)

Typical branch sizing:

| Branch type | Rooftop area | Recommended PV size | Annual generation | Self-consumption |
|-------------|--------------|----------------------|--------------------|-----------------|
| Express service (4 bay) | 800 m² | 80 kWp | 152,000 kWh | 78% |
| Standard branch (9 bay) | 1,800 m² | 180 kWp | 342,000 kWh | 76% |
| Large branch (16 bay) | 2,800 m² | 280 kWp | 532,000 kWh | 74% |
| Parts distribution warehouse | 4,200 m² | 480 kWp | 912,000 kWh | 68% |

### 3.2 Module SKUs

| SKU | Cell tech | Power | Efficiency | Temp coeff | KSA SAR per W |
|-----|-----------|-------|-----------|-----------|----------------|
| JinkoSolar Tiger Neo N-type 78HL4-BDV | TOPCon bifacial | 620 Wp | 23.0% | -0.29%/°C | 1.20-1.35 |
| Trina Vertex S+ NEG21C.20 | TOPCon | 605 Wp | 22.8% | -0.30%/°C | 1.18-1.32 |
| Longi Hi-MO 7 LR5-72HTH | HPBC | 590 Wp | 22.8% | -0.29%/°C | 1.25-1.40 |
| JA Solar JAM72D40 | TOPCon bifacial | 605 Wp | 22.6% | -0.30%/°C | 1.15-1.30 |
| Canadian Solar TOPHiKu7 CS7L | TOPCon | 605 Wp | 22.6% | -0.30%/°C | 1.15-1.28 |

KSA policy preference (REPDO, SSPV): Tier-1 Bloomberg-listed modules; bifacial preferred where the rooftop has reflective coating (white TPO membrane).

### 3.3 Inverter SKUs

| SKU | Power | Type | MPPTs | Strings | KSA SAR ex-VAT |
|-----|-------|------|-------|---------|----------------|
| Huawei SUN2000-100KTL-M2 | 100 kW | String, 3-phase | 10 | 20 | 24,000-28,000 |
| Sungrow SG110CX | 110 kW | String, 3-phase | 9 | 18 | 22,000-26,000 |
| SMA Sunny Tripower CORE2 110-US | 110 kW | String, 3-phase | 12 | 24 | 32,000-37,000 |
| Huawei SUN2000-215KTL-H3 | 215 kW | String, 3-phase | 18 | 36 | 42,000-48,000 |
| Sungrow SG250HX | 250 kW | String, 3-phase | 24 | 48 | 46,000-54,000 |

For SalisAuto sizing 80-280 kWp, two Huawei 100KTL or one Sungrow 250HX is the typical configuration. Huawei and Sungrow dominate KSA SSPV by deployed volume; SMA is premium with longer warranty and stronger O&M ecosystem.

### 3.4 Balance of System (BoS)

| Item | Notes | SAR per kWp installed |
|------|-------|----------------------|
| Aluminum mounting (ballasted or fixed) | Hot-dip galvanized rails for KSA salt | 180-260 |
| DC cabling (4 mm² to 10 mm²) | UV-resistant TUV-marked | 60-95 |
| AC cabling and switchgear | LV side | 80-140 |
| Combiner boxes with DC isolators and surge protection | IP65 | 35-65 |
| Earthing and lightning protection | Per SBC 802 | 35-60 |
| Monitoring (Huawei FusionSolar / Sungrow iSolarCloud) | Built-in to inverter + datalogger | 20-40 |
| Installation labor and commissioning | 8-14 SAR/Wp installed | 250-380 |
| Permits, drawings, SEC application | EPC service | 35-80 |

Total turn-key installed cost lands in SAR 2.40-3.10 per Wp for 80-280 kWp systems.

---

## 4. SEC Net-Metering & WERA Approvals

### 4.1 The SSPV (Small-Scale Solar PV) program

WERA established the SSPV regulatory framework; SEC operates net-metering for systems ≤ 2 MW. Key terms (as of 2025):

- Customer-generator must be a SEC consumer at the site of generation
- Generation must not exceed the customer's peak demand (a sizing safeguard)
- Bi-directional meter installed by SEC (cost borne by the customer-generator, ~SAR 1,800-3,200)
- Imported energy billed at consumer tariff; exported energy credited at "Reference Generation Price" (currently ~SAR 0.07/kWh for the residential/SME tier, higher for industrial)
- Monthly net-out; surplus carries 12 months; no cash payout — credit-only
- 25-year interconnection agreement

### 4.2 The approval flow

```
  1. Engage Licensed Service Provider (EPC) registered with WERA
       |
  2. EPC submits Application + drawings + equipment list via SEC portal
       |
  3. SEC technical review (10-25 business days typical)
       |
  4. SEC issues Approval-to-Install
       |
  5. EPC installs system
       |
  6. EPC requests Inspection; SEC inspector visits (7-15 days)
       |
  7. SEC installs bi-directional meter, commissions interconnection
       |
  8. System energized; billing transitions to net metering
```

Realistic timeline: 75-130 days from EPC engagement to energization for an 80-280 kWp system. The EPC handles the paperwork; the SalisAuto Facilities Manager coordinates rooftop access and provides electrical drawings and a site survey.

### 4.3 The license and contractor requirements

The EPC must hold WERA Licensed Service Provider (LSP) status with a Certificate of Operation. SASO certificates are required on modules and inverters. The installer must hold a "PV Installer" certificate per Saudi Aramco / KSA standards. Equipment must appear on SEC's Approved Equipment List.

### 4.4 Avoiding the common rejection causes

- Sizing > customer peak demand (must size below peak)
- Structural calculation absent or non-stamped
- Lightning protection not designed to SBC 802
- Inverter not on SEC Approved List
- Single-line diagram missing AFCI / DC isolator location
- Application missing the customer's CR or land deed

A reputable EPC eliminates 95% of rejections by experience.

---

## 5. Vendor & EPC Matrix

### 5.1 Tier-1 KSA EPC contractors

| EPC | Track record | Typical project size | KSA SAR/Wp (turn-key) | Notes |
|-----|--------------|----------------------|------------------------|-------|
| ACWA Power (Solar Division) | Utility-scale | > 5 MW | 2.10-2.40 | Utility-grade; minimum project size limits SalisAuto fit |
| AlFanar Construction | Comm./Industrial | 100 kW - 50 MW | 2.50-2.90 | Strong industrial; SalisAuto-fit |
| Desert Technologies | Comm./Industrial | 50 kW - 10 MW | 2.55-2.95 | Active SSPV portfolio |
| First Solar Co. KSA | Comm./Industrial | 100 kW - 5 MW | 2.60-3.10 | Tier-1 modules included |
| Saudi Bin Ladin (SBG Solar) | Comm./Industrial | 250 kW - 100 MW | 2.45-2.85 | Heavy structural EPC |
| Polar Energy | Mid-market commercial | 80 kW - 2 MW | 2.70-3.15 | Strong O&M offering |
| Net Zero KSA | Mid-market commercial | 50 kW - 1 MW | 2.80-3.30 | New entrant, competitive on warranty |

### 5.2 The procurement contract pattern

SalisAuto procurement standard for solar EPCs:

- Fixed-price turn-key
- 25-year linear power-warranty on modules (Tier-1 manufacturer warranty assigned)
- 10-year inverter warranty (extendable to 20)
- 5-year EPC workmanship warranty including BoS
- 2-year O&M bundle included (cleaning + monitoring + 2 site visits/yr)
- Performance guarantee — minimum 92% of P50 specific yield in years 1-2 (PVsyst-modeled)
- Liquidated damages — SAR/MWh of shortfall against guaranteed P50

---

## 6. Structural, Thermal & Dust Considerations

### 6.1 Structural load

Modern modules (28 kg each) plus ballasted mounting add 18-25 kg/m² to the roof. SalisAuto branches built post-2010 typically have 100-150 kg/m² snow/wind reserve and accommodate ballasted systems without reinforcement. Pre-2010 or light-construction buildings need a structural engineer's stamp. The EPC scope includes a structural assessment.

### 6.2 Dust soiling

KSA dust deposition reduces output 8-22% between cleanings depending on region and season. The mitigation:

- **Robotic cleaners** — Ecoppia E4 or NOMADD (used on utility-scale) reduce soiling losses to 1-3% but are infeasible economically below 1 MW.
- **Manual cleaning** — typical SalisAuto regime: monthly soft-brush wash with low-pressure deionized water, two technicians, 4-hour visit, SAR 1,200-1,800 per cleaning for a 180 kWp array. Saves SAR 12,000-18,000/yr in lost generation.
- **Anti-soiling coatings** — DSM Anti-Reflective or NANO coatings reduce adhesion. Adds SAR 0.10-0.15/Wp; reduces cleaning frequency by 30-40%.

The SalisAuto reference O&M plan: anti-soiling coating + monthly manual cleaning April-October, every-other-month November-March, plus on-demand cleaning after major dust events.

### 6.3 Thermal management

Module-to-roof air-gap minimum 100 mm (more is better). Avoid black TPO roof membranes — they raise cell temperature by 6-10°C. White or reflective roofs gain 2-5% annual yield. SalisAuto branch roof refurbishments should opt for white TPO/PVC membrane when solar is planned.

### 6.4 Lightning and surge

KSA lightning density is low (Eastern and Western mountains higher) but a 1,800 m² rooftop array presents a large strike target. SBC 802 requires Class I lightning arresters and equipotential bonding. The combiner boxes contain Class II DC SPDs; the inverter AC side has Class II AC SPDs. Total SPD/lightning package: SAR 8,000-15,000 for a 180 kWp system.

---

## 7. Financial Model — Payback, LCOE, ROI

### 7.1 The reference case — 180 kWp Riyadh branch

| Line item | Value |
|-----------|-------|
| System size | 180 kWp |
| Turn-key cost (SAR 2.70/Wp) | 486,000 SAR |
| Year-1 generation (1,900 kWh/kWp) | 342,000 kWh |
| Annual degradation | 0.45%/year linear |
| Year-1 self-consumption (76%) | 259,920 kWh @ SAR 0.32 = 83,174 SAR |
| Year-1 export (24%) | 82,080 kWh @ SAR 0.07 = 5,746 SAR |
| Year-1 gross savings | 88,920 SAR |
| O&M annual cost | 14,000 SAR |
| Year-1 net savings | 74,920 SAR |
| Simple payback | 6.5 years |
| 25-year NPV (8% discount) | SAR 528,000 |
| 25-year LCOE | SAR 0.114/kWh |
| IRR 25 years | 14.8% |

### 7.2 Sensitivity

| Variable | Range | Effect on payback |
|----------|-------|-------------------|
| SEC tariff change | ±20% | ∓1.2 years |
| Module price | ±20% | ±0.9 years |
| Self-consumption ratio | 65% / 85% | +0.8 / -0.6 years |
| Dust losses (cleaning regime) | 5% / 15% | -0.4 / +0.7 years |
| O&M cost | ±50% | ±0.4 years |

### 7.3 The financing options

- **Cash purchase** — SalisAuto capex; full economics retained; simplest
- **Asset finance / loan** — typical 5-7 year SAR loan at 6.5-8.5%; cash-flow positive from month 1
- **Power Purchase Agreement (PPA)** — third-party owns the system, sells SalisAuto solar electricity at SAR 0.18-0.22/kWh fixed for 15-20 years; no capex; lower savings but zero risk
- **Lease-to-own** — vendor finances; transfer to SalisAuto at year 7

For SalisAuto, asset-financed direct ownership is the recommended structure: 6.5-year payback and 25-year asset on the balance sheet. PPA is reserved for branches the corporation does not own or where capex is constrained.

---

## 8. Sustainability Story & ESG Reporting

### 8.1 The CO₂ avoided

KSA grid emission factor ≈ 0.66 kgCO₂/kWh (heavily oil/gas). A 180 kWp branch system avoids ~225 tCO₂/year. Over 25 years: ~5,400 tCO₂, equivalent to retiring ~1,170 passenger cars for a year.

### 8.2 The tender-narrative

When responding to a fleet RFP (Aramco, SABIC, STC, government ministry), SalisAuto can document:

- "Branch X consumes Y kWh/year; ZZ% offset by on-site solar PV"
- "Each vehicle service at Branch X embeds A kgCO₂ Scope 2, vs. B kgCO₂ at non-solar branches — a CC% reduction"
- "SalisAuto Saudi Green Initiative aligned commitments: by 2030, NN% of branch network solar-powered"

Multiple SalisAuto pilot tenders (2024-2025) have been won with the solar narrative as a tie-breaker. Two recent corporate fleet RFPs explicitly required disclosure of Scope 2 emissions per service.

### 8.3 The ESG reporting frame

Solar generation data flows from inverter monitoring (Huawei FusionSolar, Sungrow iSolarCloud) via API into the SLIS-GMS ESG dashboard. Monthly auto-generated reports cover: kWh generated, kWh self-consumed, kWh exported, tCO₂ avoided, equivalent-trees-planted (marketing-friendly). Reports map to GRI 302 (energy), GRI 305 (emissions), and the Saudi Green Initiative metrics.

### 8.4 The customer-facing showcase

Customer waiting lounges in solar-equipped branches display a real-time dashboard (a 43" wall TV running an HTML5 view of the inverter data): "Today's solar generation: 1,247 kWh — equivalent to 821 kg CO₂ avoided this month." Customer surveys at three pilot branches show 18-26% higher Net Promoter Score among those who notice the display.

---

## 9. Use Cases

### Use Case 1 — Capex-funded 180 kWp Riyadh-Olaya pilot

The SalisAuto Riyadh-Olaya 9-bay branch contracts AlFanar Solar for a 180 kWp turn-key system at SAR 488,000. Permitting takes 95 days; installation 21 days; energization Q3 2024. Year-1 self-consumption: 78%; gross savings: SAR 91,200; net SAR 76,800. Payback projected 6.4 years against modeled 6.5. The ESG dashboard goes live in the waiting lounge Q4 2024; appears in three subsequent fleet-tender responses; two are won, one of them attributing solar narrative as a stated factor.

### Use Case 2 — PPA-funded warehouse in Jeddah

The SalisAuto Jeddah parts-distribution warehouse (4,200 m² rooftop) leases the roof to Polar Energy under a 20-year PPA: Polar installs 480 kWp at zero SalisAuto capex; SalisAuto buys generated kWh at SAR 0.19 vs. SEC industrial Tier-2 SAR 0.22. Annual savings SAR 32,000; cumulative 20-year savings SAR 640,000. SalisAuto retains the ESG narrative (the system is "branded" SalisAuto with Polar as silent owner per PPA terms) and the carbon-avoidance attribution by contract.

### Use Case 3 — Mid-life branch retrofit decision

The 12-year-old SalisAuto Dammam branch is due for a roof refurbishment (existing membrane failing). Two options: (a) like-for-like SAR 95,000, no solar; (b) upgrade to white TPO + ballasted-solar-ready structure + 220 kWp PV, total SAR 612,000. The Facilities Director runs the math: option (b) net cost vs (a) is SAR 517,000; system net savings SAR 87,000/year; payback ~5.9 years. Option (b) approved.

---

## 10. Related Topics

- Theme 13.W2.1 — UPS & Power Protection (interaction with solar + grid)
- Theme 13.W2.9 — EV Charging Infrastructure (solar-EV synergy)
- Theme 13.W2.3 — Server Room Design (rooftop solar load on server-room HVAC)
- Theme 16 — Sustainability & ESG Reporting
- Theme 17 — Corporate Fleet Sales (solar ESG as tender differentiator)

---

## 11. Sources

- Water & Electricity Regulatory Authority — Small Scale Solar PV (SSPV) Regulatory Framework, 2023 revision
- SEC Net-Metering Customer Guide (2025)
- Saudi Building Code SBC 802 (Electrical / Lightning)
- Saudi Green Initiative — National Targets and Reporting Framework
- REPDO — National Renewable Energy Program updates
- KAPSARC — Renewable Energy in Saudi Arabia: Status and Outlook
- Manufacturer datasheets (Jinko Tiger Neo, Trina Vertex, Longi Hi-MO 7, Huawei SUN2000, Sungrow SG-CX)
- BloombergNEF — Module Pricing Index (2024-2025)

---

## 12. Audiences

- Facilities Director — site selection, structural decisions, refurbishment timing
- Finance Director — capex/PPA structuring, payback validation, IRR
- ESG / Sustainability Lead — reporting, tender narrative
- IT Infrastructure Lead — monitoring integration with SLIS-GMS
- Procurement Lead — EPC selection, contract terms
- Branch Manager — operational coordination during install, customer-facing dashboard
- Tender / Bid Manager — incorporating solar narrative in proposals
