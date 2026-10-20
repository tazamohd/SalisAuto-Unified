# Compressed Air Distribution — SLIS-GMS Workshop Engineering Standard

## Executive Summary

Compressed air is the single highest energy cost in a SalisAuto workshop after HVAC — typically 18-22% of branch electricity bills. Poorly designed distribution systems leak 25-40% of generated air, force compressors into unnecessary load cycles, and starve impact wrenches under simultaneous demand. This standard defines the SLIS-GMS engineering approach: ring-main aluminum piping at 8.5 bar, point-of-use regulators stepping to 6.2 bar, three-stage filtration (particulate, coalescing, activated carbon), ISO 8573-1 Class 2 air quality, dew-point monitoring, and ultrasonic leak detection on a quarterly cadence. Implementing the standard reduces compressor kWh by 22-30% and extends tool life 1.8x.

## Table of Contents

1. Demand Calculation & Compressor Sizing
2. Ring-Main Piping Architecture
3. Regulators, Drops, and Point-of-Use Manifolds
4. Filtration & Air Quality Targets
5. Leak Detection & Energy Monitoring
6. Maintenance Schedule
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Demand Calculation & Compressor Sizing

Demand calculation aggregates each tool's flow (in actual cubic feet per minute, ACFM) multiplied by a duty cycle factor.

| Tool / Equipment | Flow (ACFM) | Typical Duty | Adj. Demand |
|------------------|-------------|--------------|-------------|
| Impact wrench 1" | 12 | 25% | 3.0 |
| Impact wrench 1/2" | 8 | 35% | 2.8 |
| Tire inflator | 4 | 20% | 0.8 |
| Air ratchet 3/8" | 6 | 30% | 1.8 |
| Paint spray gun | 16 | 40% | 6.4 |
| Sandblast cabinet | 30 | 60% | 18.0 |
| Brake bleeder | 2 | 15% | 0.3 |

A standard 8-bay workshop totals 95-110 ACFM adjusted demand. SLIS-GMS sizes the primary compressor at 1.4x peak adjusted demand (variable-speed rotary screw, 30-40 kW) with a smaller 15 kW backup. Receiver tank sized at 4 gallons per ACFM (≈ 400 gal / 1,500 L).

## 2. Ring-Main Piping Architecture

The SLIS-GMS reference design uses aluminum modular piping (Transair, Infinity, or equivalent) in a closed-ring topology so any bay receives air from two directions, halving pressure drop.

```
  Compressor ---> Dryer ---> Main Filter Set
        |
        v
  +---------------- RING MAIN (50mm aluminum) ----------------+
  |                                                           |
  Drop1   Drop2   Drop3   Drop4   Drop5   Drop6   Drop7   Drop8
  Bay1    Bay2    Bay3    Bay4    Bay5    Bay6    Bay7    Bay8
```

Drops fall from the top of the main pipe (gooseneck) so condensate stays in the main rather than reaching tools. Each drop terminates in a wall-mounted FRL (Filter-Regulator-Lubricator) at 1.5m above floor. Auto-drains discharge condensate every 4 hours to oil-water separator.

Pipe sizing rule: keep velocity below 9 m/s and total pressure drop under 0.3 bar from receiver to farthest drop. For 8-bay layouts this typically means 50mm main, 25mm drops.

## 3. Regulators, Drops, and Point-of-Use Manifolds

Each bay has a dedicated FRL stepping from 8.5 bar ring to 6.2 bar working pressure. Pressure gauges are visible at every drop. Quick-disconnect couplings standardized to ARO 210 series (high-flow, low-leak). Manifolds provide 4 outlets per bay: impact, ratchet, blow-gun, inflator. Paint bays use separate dedicated lines with extra coalescing filtration to protect finish quality.

| Pressure Stage | Target | Tolerance | Reason |
|---------------|--------|-----------|--------|
| Compressor out | 9.5 bar | ±0.5 | Overhead for line loss |
| Ring main | 8.5 bar | ±0.3 | Stable distribution |
| Bay drop FRL | 6.2 bar | ±0.2 | Tool spec |
| Paint line | 4.8 bar | ±0.1 | Atomization control |

## 4. Filtration & Air Quality Targets

Target: ISO 8573-1 Class 2.4.2 (particulate, water, oil).

Stage-1 (post-dryer): 5 micron coalescing — removes bulk water aerosol and pipe scale.
Stage-2 (mid-ring): 1 micron + 0.01 micron coalescing — protects pneumatic tools.
Stage-3 (paint bay only): activated carbon — removes residual oil vapor for finish quality.

Refrigerated dryers maintain pressure dew point at +3°C; desiccant dryer in series provides -40°C dew point for paint and brake-system lines. Dew-point transmitter logs to BMS; alarm on +10°C trip.

```
Compressor -> Aftercooler -> Refrig Dryer -> 5um Filter -> Receiver
                                                  |
                                                  v
                                         1um/0.01um Coalescer
                                                  |
                                                  v
                                            RING MAIN
                                                  |
                                          (Paint Branch)
                                                  v
                                         Desiccant + Carbon
```

## 5. Leak Detection & Energy Monitoring

Compressed air leaks waste a small fortune. A single 3mm leak at 7 bar wastes ~$1,200/year per branch. SLIS-GMS mandates ultrasonic leak surveys quarterly using FLIR Si124 or equivalent. Each leak is tagged (red zip-tie + QR code), logged in the CMMS, and fixed within 14 days. KPI: leak rate < 10% of total generated air.

Energy monitoring: each compressor has a kW meter feeding the BMS. Specific energy consumption (kWh per m³) is benchmarked monthly against the design value of 0.12 kWh/m³. Drift above 0.14 triggers a service work order.

## 6. Maintenance Schedule

| Task | Frequency | Hours | Owner |
|------|-----------|-------|-------|
| Drain receiver | Daily auto | — | Auto valve |
| Check oil level | Weekly | 0.1 | Technician |
| Replace coalescing element | 4,000 hr or annual | 1 | Maintenance |
| Replace carbon filter | 1,000 hr | 0.5 | Maintenance |
| Dryer service | Annual | 2 | Vendor |
| Compressor major | 8,000 hr | 8 | Vendor |
| Ultrasonic leak survey | Quarterly | 4 | HSE / vendor |
| Pressure decay test | Semi-annual | 2 | Maintenance |

## Use Cases

**UC-1 — Riyadh Mega Hub Compressor Rightsizing.** Original design called for 75 kW fixed-speed compressor. Demand audit showed 95 ACFM adjusted demand. SLIS-GMS swapped to 45 kW VSD + 15 kW trim. Annual savings SAR 78,000; payback 14 months.

**UC-2 — Jeddah Paint Bay Contamination.** Reject rate on body shop respray climbed to 7%. Audit found degraded coalescer + missing carbon stage. Installed proper three-stage filtration. Reject rate down to 1.2% within two months. Saved warranty rework SAR 220,000/yr.

**UC-3 — Dammam Leak Reduction Sprint.** Ultrasonic survey identified 47 leaks. Tag-and-fix sprint completed in 9 days. Compressor runtime dropped from 71% to 49%. Verified savings SAR 64,000 annual electricity.

## Related Topics

- `theme_13_hardware_infrastructure/15_workshop_lifts_pneumatics.md`
- `theme_13_hardware_infrastructure/23_workshop_layout_planning.md`
- `theme_14_process_excellence/18_energy_kpi_dashboard.md`

## Sources

- ISO 8573-1:2010 Compressed Air Quality Classes
- Compressed Air & Gas Institute (CAGI) Data Sheets
- Atlas Copco Compressor Engineering Handbook 2024
- Parker Transair Aluminum Piping Design Guide
- SalisAuto Engineering Standard SLIS-GMS-ENG-022

## Audiences

Facilities Engineer, Branch Manager, Workshop Foreman, Energy Manager, ESG Reporting Lead, Vendor Service Account Manager.
