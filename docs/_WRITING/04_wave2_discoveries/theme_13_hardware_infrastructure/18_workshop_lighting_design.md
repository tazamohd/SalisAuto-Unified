# Workshop Lighting Design: LED Specifications and Color Temperature for Inspection

## Executive Summary

Workshop lighting is a quiet quality driver. The right lux level at the working plane lifts technician productivity ~6-9%, reduces inspection misses (the most expensive defect we incur), reduces eye strain over a 10-hour shift, and produces better customer-facing photos in the digital RTO. Wrong lighting — too dim, wrong color temperature, glaring — costs SalisAuto in re-work, missed customer concerns and energy. This document specifies the SalisAuto workshop lighting standard: ambient versus task lighting, lux targets per zone, LED color temperature (3000K, 4000K, 5000K, 6500K), CRI requirements for paint inspection, glare control, KSA electrical compliance, controls (occupancy, daylight harvesting), and integration with SLIS-GMS for inspection-bay scheduling.

## Table of Contents

1. The Business Case for Lighting
2. Lux Targets by Workshop Zone
3. Color Temperature and CRI
4. Luminaire Specification and Mounting
5. Controls, Energy and KSA Compliance
6. Inspection Bay: A Special Case
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. The Business Case for Lighting

A SalisAuto workshop runs at ~75-85% capacity on a typical week. Each bay represents ~SAR 8,000 of daily revenue. A 6% productivity improvement from better lighting is ~SAR 480/bay/day, or ~SAR 1.05M annually for a 12-bay hub. The capex on full LED + controls is ~SAR 220k; payback is well inside the first year, and ongoing energy savings versus older fluorescent or metal-halide installations are 50-70%.

The defect-prevention case is even stronger. A missed pre-delivery body defect (a scratch the technician didn't see under poor lighting) becomes a customer complaint, an apology gift card, and an NPS penalty. Cumulatively across the network, this dwarfs the energy bill.

Finally, lighting affects the **brand**. Customers walking through a well-lit, daylight-balanced workshop trust the work. A dim, fluorescent-greenish bay feels Soviet. SalisAuto's brand promise is "modern, precise, transparent" — lighting is half of how that lands physically.

## 2. Lux Targets by Workshop Zone

The SalisAuto standard targets lux at the working plane (typically 1m above floor for under-vehicle, 0.85m for desks, 1.2m at engine bay).

| Zone | Lux target | Reference standard |
|---|---|---|
| Customer reception / waiting | 300-500 lux | EN 12464-1 |
| Service advisor desk | 500-750 lux | EN 12464-1 |
| Workshop general (bay floor) | 500-750 lux | EN 12464-1 |
| Workshop task (engine bay) | 1000-1500 lux | EN 12464-1 + OEM |
| Inspection bay | 1500-2000 lux | OEM body shops |
| Paint booth (in-booth) | 1200-1500 lux | EN 12464-1 |
| Parts counter / store | 500 lux | EN 12464-1 |
| Outdoor / car park (KSA night) | 50-100 lux | MoMRA |

The bay-floor figure (500-750) is ambient. Task lighting is added: under-vehicle LED strip on lift, mobile inspection lamp, integrated head-light on workbench. Together the technician's working plane sees 1000+ lux on demand.

### Measurement

Lux is measured with a calibrated meter at six points per bay, height adjusted to task. SalisAuto's Facility module captures the readings quarterly; the workshop manager is responsible for remediation if any point falls below 90% of target (lamps depreciate ~20% over their L70 life).

```
Bay Plan with Lux Sample Points

   +----------------------------------+
   |  o (1)              o (2)        |
   |       [ Vehicle on lift ]        |
   |  o (3)   <- task ->   o (4)      |
   |                                  |
   |  o (5)              o (6)        |
   +----------------------------------+
        Working plane ~1.0 m AFF
```

## 3. Color Temperature and CRI

### Color temperature (CCT)

- **3000K (warm white):** customer-facing areas (reception, waiting, café). Calm, retail-like.
- **4000K (neutral white):** office, parts counter, training rooms. Productive, neutral.
- **5000K (cool white):** workshop bays, general technician work. Crisp, alert.
- **6500K (daylight):** inspection bay, paint bay. Daylight reference for color matching.

The transition is sequenced: customers move from 3000K reception → 4000K corridor → glimpse of 5000K workshop. The eye adjusts gradually.

### CRI and TM-30

Color Rendering Index (CRI) measures how accurately a light source renders colors. For inspection — paint match, fluid color (oil clarity, coolant, brake fluid), tire-side cracking — CRI matters enormously.

- **Workshop bays:** CRI ≥ 80, R9 (red) ≥ 50.
- **Inspection bay and paint:** CRI ≥ 90, R9 ≥ 70. TM-30 Rf ≥ 90, Rg 95-105.

Low-CRI sources (older sodium lamps, cheap LEDs) make a deep red brake-pad warning indicator look brown, a chocolate-brown leather seat look black, and a metallic paint look flat. This is unacceptable in a workshop that promises diagnostic transparency.

## 4. Luminaire Specification and Mounting

### Luminaire types

- **High-bay LED:** 150-240W, IP65, mounted 6-8m. Industrial luminaire for main workshop volume.
- **Linear LED bay strips:** mid-bay, 4-6m mounting, replaces traditional twin-tube fluorescent.
- **Recessed troffer:** office and reception, 4000K.
- **Track lighting:** customer-facing display.
- **Wall pack:** exterior security at entrances.
- **Inspection-bay light bar:** continuous 6500K wall-mounted around vehicle perimeter, plus an overhead boom that can swing over the bonnet.
- **Mobile work lamp:** rechargeable 3000-5000 lumen LED, magnetic / hooked, IP65, CRI 90+.
- **Under-bonnet lamp:** clip-on flexible LED for engine bay.

### Spacing

```
   Mounting height: 7m
   High-bay spacing: 4m x 4m grid
   Linear bay spacing: 3m x 6m
```

Calculation in DIALux (or Relux) is mandatory at design; rule-of-thumb spacing is for cost estimating only.

### Glare control

- UGR ≤ 22 for workshop bays.
- UGR ≤ 19 for office.
- Inspection-bay luminaires have prismatic or micro-prismatic diffusers to remove hot-spot reflections off polished paint.

### IP rating

- Workshop body: IP54 minimum, IP65 preferred (dust ingress is the KSA failure mode).
- Wash bay: IP65 mandatory.
- Paint booth: explosion-proof (EX) rating where solvents present.

### Mounting and safety

- All overhead luminaires have a secondary safety wire (Civil Defence and SBC compliant).
- Cables run in galvanised steel conduit or cable tray with appropriate spacing from compressed-air and HV cables.

## 5. Controls, Energy and KSA Compliance

### Controls

- **Daylight harvesting** at perimeter (skylights or window-adjacent rows) — dim when ambient daylight is sufficient.
- **Occupancy sensors** in low-traffic areas (washrooms, store, paint mixing room).
- **Schedule** for general workshop — automatic ramp-up 30 min before shift start, ramp-down 30 min after close.
- **Scene control** for customer areas (day, evening, after-hours security).
- DALI-2 protocol preferred; KNX acceptable.

### Energy and KSA

- SASO LED specification compliance mandatory.
- SEEC (Saudi Energy Efficiency Center) ratings: all luminaires Tier-A or Tier-B.
- Power factor ≥ 0.95.
- THD < 15% (avoids harmonic pollution on workshop sub-distribution).

### Backup

Lighting transfers to UPS for ~10% of bays (sufficient to safely shut down work and egress) — see `01_ups_power_protection.md`.

```
[Utility 380/220V] -> [Workshop MDB] -> [Lighting DB] -> [DALI gateway] -> [Drivers]
                            \-> [UPS] -> [Egress and 10% bays]
```

## 6. Inspection Bay: A Special Case

The inspection bay is where the highest-value workshop work happens: customer-facing condition reports, body-shop paint match, post-collision frame check, used-car pre-purchase inspection (PPI).

### Specification

- 2000 lux at body level, ±10% uniformity across the bay floor.
- 6500K CCT.
- CRI ≥ 95, R9 ≥ 80.
- Linear LED strips on perimeter walls 0.8m, 1.4m, 2.0m height — covering low panels and roof.
- Overhead boom on rail, manually swung over the vehicle hood/roof for top inspection.
- No reflective floor — matte concrete or rubber mat to suppress hot spots.
- One-touch lighting control: "Inspection" (full white), "Photo" (cooler, glare-controlled), "Off".

### Photo workflow

Photos go into the digital RTO. The customer sees them in the SalisAuto portal. The lighting standardisation means photos from Riyadh and Jeddah look the same — a customer comparing two estimates can trust both.

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Paint match for accident repair.** A customer's blue metallic Camry returns from collision repair. Under the 6500K, CRI-96 inspection lighting, the technician spots a hue shift on the rear quarter panel — invisible under 4000K shop lighting. The panel is re-shot before delivery; the customer never sees the issue and never complains.

**Use case 2 — Energy retrofit.** A 2014 workshop with 400W metal-halide high-bays is retrofitted to 180W LED. Lux at working plane improves from ~350 to ~750. Energy consumption drops from 60 kWh/day to 22 kWh/day. With KSA electricity at SAR 0.18/kWh commercial tariff, savings are ~SAR 2,500/month. Payback < 14 months.

**Use case 3 — Used-car PPI service.** SalisAuto launches a paid Pre-Purchase Inspection product. The inspection bay's lighting standard supports a 60-photograph report with consistent color rendering. Customers buying used cars value the report; the service achieves 4.9/5 NPS and adds ~SAR 600k/year/hub revenue.

### Related topics

- `01_ups_power_protection.md` — UPS sizing for lighting.
- `16_workshop_signage_wayfinding.md` — Signage interacts with lighting.
- `19_hvac_workshop_climate_control.md` — Lighting heat load impacts HVAC sizing.
- `theme_14_process_excellence/16_andon_visual_management.md` — Light tower as andon.

### Sources

- EN 12464-1:2021 — Light and lighting — Indoor work places.
- IES TM-30-20 — Method for evaluating light source color rendition.
- SASO LED lighting specifications, 2024.
- SEEC LED ratings.
- DIALux design guidelines for industrial workspaces.
- SBC (Saudi Building Code) electrical chapters.

### Audiences

- Facility & maintenance directors
- Workshop architects and MEP consultants
- Operations team (lux audits)
- Procurement (luminaire spec)
- Body-shop / paint specialists
