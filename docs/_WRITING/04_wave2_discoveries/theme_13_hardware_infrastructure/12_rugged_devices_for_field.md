# Rugged Devices for Field: Tablets, Phones, and Scanners

## Executive Summary

KSA field conditions are unforgiving: ambient temperatures up to 50C, fine dust that gets everywhere, occasional sand-laden wind, vibration in mobile workshops, and direct sun glare that washes out consumer screens. Consumer laptops and phones fail rapidly under these conditions, often within 12-18 months. Rugged devices — engineered to IP65/IP68, MIL-STD-810H, with sunlight-readable displays — deliver multi-year reliability at 2-3x the upfront cost. This document is the selection, deployment, lifecycle, and TCO playbook for ruggedized tablets, smartphones, and barcode scanners for SalisAuto's mobile workshops, parts couriers, and SLIS-GMS field installs.

## Table of Contents

1. The KSA Environmental Envelope
2. Ruggedization Standards Explained
3. Device Categories and Recommendations
4. Software, Connectivity, and MDM
5. Accessories: Mounts, Sleeves, Power
6. Lifecycle, Repair, and Warranty
7. TCO Modeling vs. Consumer Devices
8. Use Cases, Sources, Audiences

## 1. The KSA Environmental Envelope

What we actually deploy against:

| Stressor | Typical Range | Extreme |
|---|---|---|
| Temperature (ambient) | -2C to 47C | -5C to 52C |
| Temperature (cabin/vehicle interior) | -5C to 70C | up to 80C |
| Humidity | 5-90% RH | sub-5% in deep desert |
| Dust ingress | Continuous | Sandstorms 4-6x/year |
| Vibration | Vehicle/road | Off-road, gravel |
| Sun radiation | High UV | Direct exposure 6-8 hr |
| Shock | Drops to concrete/sand | 1-2m typical |

Consumer devices typically fail first via: battery degradation (heat), screen delamination (heat), camera autofocus failure (dust), port corrosion (dust + sweat), and screen washout (sun).

## 2. Ruggedization Standards Explained

Three families of standards:

**IP (Ingress Protection)** — IEC 60529. Two digits: solid + liquid.

| Code | Meaning |
|---|---|
| IP54 | Dust-protected + splash |
| IP65 | Dust-tight + water jets |
| IP67 | Dust-tight + 1m immersion 30 min |
| IP68 | Dust-tight + deeper / longer immersion |

**MIL-STD-810** — US military environmental test. Method numbers identify tests: 516 (shock), 514 (vibration), 501 (high temp), 502 (low temp), 510 (sand/dust), 506 (rain).

**ATEX / IECEx** — explosive atmospheres. Relevant for fuel-handling areas. Not required for most workshop use.

For our field deployments we baseline:

- Tablets/phones: **IP65 + MIL-STD-810H (drop 1.5m, operating to 55C ambient)**.
- Scanners: **IP65 + MIL-STD-810H (drop 1.8m, vibration tested)**.

## 3. Device Categories and Recommendations

### Rugged Tablets

| Device | OS | Screen | IP | MIL | Notes |
|---|---|---|---|---|---|
| Panasonic Toughbook G2 | Win 11 | 10.1" sunlight | IP65 | 810H | Best Windows option |
| Panasonic Toughbook A3 | Android | 10.1" | IP65 | 810H | Lighter |
| Zebra ET6x | Android | 10" | IP65 | 810H | Strong scanner integration |
| Samsung Galaxy Tab Active5 | Android | 8" | IP68 | 810H | Cost-effective |
| Getac F110 G6 | Win 11 | 11.6" | IP66 | 810H | Premium |

Recommendation: **Toughbook G2** for mobile-workshop dispatch and diagnostics where Windows-only OEM software is required; **Samsung Tab Active5** for general field roles.

### Rugged Smartphones

| Device | OS | IP | MIL | Notes |
|---|---|---|---|---|
| Samsung Galaxy XCover7 | Android 14 | IP68 | 810H | Mainstream choice |
| Sonim XP10 | Android 13 | IP68 | 810H | Most robust |
| CAT S75 | Android 13 | IP69K | 810H | Sat-capable variant |
| Honeywell CT47 | Android 13 | IP67 | 810H | Scanner-integrated |
| Zebra TC78 | Android 13 | IP68 | 810H | Enterprise scanner |

Recommendation: **Galaxy XCover7** for general staff; **Sonim XP10** for harshest deployments; **Zebra TC78** for warehouse / parts roles.

### Barcode / RFID Scanners

| Device | Type | Range | Notes |
|---|---|---|---|
| Zebra DS3600 | 1D/2D handheld | 10m | Workshop parts |
| Zebra MC9300 | Mobile computer | 21m | Warehouse |
| Honeywell EDA52 | Mobile computer | 14m | Mid-tier |
| Zebra RFD8500 | RFID sled | 6m | Asset tracking |
| Newland MT93 | PDA scanner | 12m | Cost-effective |

Recommendation: **Zebra MC9300** in central parts warehouse; **Zebra DS3600** for workshop floor; **Zebra RFD8500** for high-value asset tracking (loaner cars, tools).

## 4. Software, Connectivity, and MDM

Rugged devices live or die by their management story. Stack:

```
+------- Field Device Software Stack -------+
|                                           |
|  Unified Endpoint Management              |
|     - Microsoft Intune (Windows + Android)|
|     - Samsung Knox Manage (Android extras)|
|     - Zebra OneCare + StageNow            |
|                                           |
|  Apps                                     |
|     - SLIS-GMS field app (work orders)    |
|     - Microsoft Teams (PTT, voice, video) |
|     - Diagnostic tool (OEM)               |
|     - Inventory / scanner                 |
|     - Telematics dashboard                |
|                                           |
|  Connectivity                             |
|     - 5G eSIM (STC / Mobily / Zain)       |
|     - Satellite fallback (Starlink / SAT) |
|     - Vehicle Wi-Fi router in vans        |
|                                           |
+-------------------------------------------+
```

Kiosk / lockdown mode enabled for single-purpose deployments (e.g., a warehouse scanner that only runs the scanning app). Standard mode for tablets that need full productivity apps.

5G coverage is good in major cities; fallback to LTE in rural areas; Starlink mounted on selected mobile vans for remote-area work.

## 5. Accessories: Mounts, Sleeves, Power

Often overlooked, accessories are 30%+ of the field experience:

- **Vehicle mounts** (RAM Mounts, Gamber-Johnson): bolted to dashboard or seat-rail; vibration-isolated.
- **Hand straps and shoulder slings**: reduce drops, free hands.
- **Sun hoods**: clip-on glare reduction.
- **Hot-swap battery packs**: avoid downtime.
- **Vehicle DC power**: regulated DC-DC chargers, not lighter-socket adapters.
- **External keyboards / docks**: for office-style work back at base.

Standardize accessories per device family to simplify spares and training.

## 6. Lifecycle, Repair, and Warranty

```
+------- Rugged Device Lifecycle -------+
|                                       |
|  Procurement -> Provision -> Deploy   |
|       |                          |    |
|       v                          v    |
|  Repair pool <----- Faults <----      |
|       |                               |
|       v                               |
|  Retirement -> Secure wipe -> Donate  |
|                              or Recycle|
|                                       |
+---------------------------------------+
```

Manufacturer warranty programs (Panasonic ProtectionPlus, Zebra OneCare, Samsung Knox Suite) are worth the premium — accidental damage coverage saves the field team from buying replacements out of pocket.

Repair-or-replace decision: if cost of repair > 50% of replacement, retire. Out-of-warranty repairs go to local authorized service (typically a regional partner) with 5-10 day turnaround; loaner from the spare pool covers downtime.

Useful life targets:

| Device Type | Target Life | Refresh trigger |
|---|---|---|
| Rugged tablet | 4 years | Battery, OS support EOL |
| Rugged phone | 3 years | Battery, OS support EOL |
| Scanner | 5-7 years | Mechanical failure, scan rate |
| RFID sled | 5 years | Mechanical failure |

## 7. TCO Modeling vs. Consumer Devices

A 4-year comparison for a representative tablet role (USD):

| Item | Rugged (Toughbook G2) | Consumer (iPad Pro 11) |
|---|---|---|
| Hardware | $3,500 | $1,100 |
| Sleeve/sun hood | $150 | $80 |
| Vehicle mount | $250 | $250 |
| Warranty / care | $400 | $300 |
| Replacement rate (4y) | 1.05x | 2.2x (heat/dust) |
| Downtime cost (hours) | 4 | 28 |
| 4-year TCO per device | ~$5,000 | ~$5,300 |
| Productivity loss factor | low | high |

Rugged is *not* always more expensive across TCO once failures and downtime are honest in the model. The decisive factor is downtime cost — for billable workshop time it is high.

## Three Use Cases

**Use Case A: Mobile Workshop Van.** A Toughbook G2 mounted in a van survives a summer of 70C cabin parking; the van operates daily; replacement frequency drops from biannual (consumer) to once in four years.

**Use Case B: Parts Warehouse.** Zebra MC9300 scanners replace mixed consumer-phone-with-Bluetooth-scanner setup. Scan throughput up 35%, lost scans drop to near-zero, training time for new pickers cut by half.

**Use Case C: Remote SLIS-GMS Install at Quarry.** Sonim XP10 phone + Zebra MC9300 + Starlink-equipped van support a three-week install at a remote quarry with no cellular signal. Work proceeds; daily syncs complete.

## Related Topics

- `theme_13_hardware_infrastructure/11_wearables_for_technicians.md`
- `theme_13_hardware_infrastructure/13_loaner_device_pool_management.md`
- `theme_14_process_excellence/11_mobile_workshop_model.md`

## Sources

- Panasonic Toughbook, Zebra, Samsung XCover product documentation
- IEC 60529 (IP ratings)
- MIL-STD-810H test methods
- Gartner Hype Cycle for Mobile Devices
- VDC Research rugged-device TCO benchmarks
- Internal SalisAuto field failure log 2024-25

## Audiences

- IT field operations (primary owners)
- Workshop and SLIS-GMS field leadership
- Procurement and finance
- Safety / HSE
- Field training team
