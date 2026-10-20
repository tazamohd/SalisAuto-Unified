# Workshop Layout Planning — Bay Sizing & Flow Optimization

## Executive Summary

Workshop layout determines throughput, safety, and unit economics far more than tool selection. SalisAuto branches average 3.8 hours per service ticket, but top-quartile branches hit 2.4 hours — the gap is layout, not labor. This document codifies the SLIS-GMS workshop layout planning standard: bay sizing rules (3.5m x 7.5m minimum for general service, 4.0m x 8.5m for body, 5.0m x 12.0m for heavy truck), drive-through versus drive-in topology, parts kitting zones, customer waiting zones, and the lean spaghetti-diagram method for flow optimization. Used during greenfield design and brownfield retrofit, the standard supports 32% higher throughput per square meter on benchmark builds.

## Table of Contents

1. Bay Sizing Standards by Service Type
2. Topology — Drive-Through vs Drive-In
3. Flow Optimization — Spaghetti Diagram Method
4. Zoning — Parts, Customer, HSE, Quality
5. Lighting, Ventilation, Electrical Loads
6. Implementation Roadmap
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Bay Sizing Standards by Service Type

Bay dimensions must accommodate vehicle envelope + lift footprint + technician work envelope + tool cart + safety clearances.

| Bay Type | W (m) | L (m) | Clear Height (m) | Lift Type | Floor Load (kN/m²) |
|----------|-------|-------|------------------|-----------|--------------------|
| Quick lube | 3.0 | 6.5 | 4.0 | Drive-on pit | 25 |
| General service | 3.5 | 7.5 | 4.5 | 2-post 4t | 30 |
| Heavy service | 4.0 | 8.5 | 5.0 | 4-post 5t | 35 |
| Body & paint | 4.0 | 9.0 | 5.0 | Frame rack | 30 |
| Alignment | 4.5 | 9.5 | 4.5 | Scissor + targets | 30 |
| Heavy truck | 5.0 | 12.0 | 6.0 | In-ground 25t | 50 |
| EV service | 4.0 | 8.5 | 5.0 | Insulated 2-post | 35 |

Minimum aisle width between bay rows: 6.0m (allows two-way vehicle movement + emergency egress).

## 2. Topology — Drive-Through vs Drive-In

Drive-through bays (open both ends) are the SLIS-GMS preference for general service and quick-lube — vehicles enter from the customer side and exit to the wash/QC side, eliminating reverse maneuvers. Drive-in bays remain standard for body, alignment, and heavy work where vehicle must stop precisely on a fixed lift or frame rack.

```
        [ Customer Reception / Waiting ]
                      |
        +-------------+-------------+
        |             |             |
     Lane A        Lane B        Lane C
   (Drive-thru) (Drive-thru) (Drive-in - body)
        |             |             |
        v             v             v
     [Bay 1]       [Bay 4]      [Body Bay 1]
     [Bay 2]       [Bay 5]      [Body Bay 2]
     [Bay 3]       [Bay 6]
        |             |
        v             v
   [QC + Wash]   [QC + Wash]
        |             |
        +------+------+
               v
        [ Vehicle Delivery ]
```

Drive-through halves the chance of customer-vehicle damage on egress (a frequent insurance claim source) and supports continuous flow rather than batch processing.

## 3. Flow Optimization — Spaghetti Diagram Method

Before any layout is signed off, the engineering team runs a spaghetti diagram exercise on the proposed plan with the workshop foreman. Each major workflow (oil change, brake job, AC service, tire rotation) is traced through the proposed layout. Excessive crossings, doublebacks, or walking distance > 30m per ticket trigger redesign.

Benchmark targets:
- Technician walking distance per ticket: < 25m
- Parts retrieval round-trip: < 90 seconds
- Tool cart relocations per ticket: < 2
- Cross-bay tool sharing: < 15% of tickets

The exercise is repeated annually on operating branches with a "flow audit" — branches in the top quartile receive a bonus pool allocation; bottom quartile triggers a layout review.

## 4. Zoning — Parts, Customer, HSE, Quality

Functional zones must be physically and visually separated:

- **Parts kitting zone:** Adjacent to bay row, with kit carts pre-staged per appointment. Stock here covers fast-movers; slower SKUs in main warehouse with 90-second retrieval target.
- **Customer waiting zone:** Visually exposed to bays through glazed wall but acoustically isolated. WiFi, refreshments, charging, and service-tracking screens.
- **HSE / wash-up zone:** Eye-wash, emergency shower, spill kit, first-aid station within 15m of every bay.
- **QC zone:** Final inspection bay separated from service bays — clean floor, good lighting, road-test exit lane.
- **Customer drop-off / pickup:** Separate from delivery lane. Covered, signed clearly in Arabic and English.

## 5. Lighting, Ventilation, Electrical Loads

- Lighting: 750 lux at floor level across bays, 1,200 lux in QC and paint, color rendering index (CRI) > 80, LED preferred. Task lights at each lift.
- Ventilation: 6 air changes per hour minimum, 10+ in paint and EV bays. Local exhaust on exhaust pipes for engine-running diagnostics.
- Electrical: 32A 3-phase per bay, 63A in heavy bay, dedicated EV charger circuit (40A 3-phase) per EV bay.

## 6. Implementation Roadmap

| Phase | Activity | Owner | Duration |
|-------|----------|-------|----------|
| 0 | Demand & service mix study | Strategy | 2 wk |
| 1 | Concept layout (3 options) | Engineering | 3 wk |
| 2 | Spaghetti review w/ foreman | Operations | 1 wk |
| 3 | Detailed design (CAD) | Engineering + architect | 6 wk |
| 4 | Permits (BMG, civil defense) | Compliance | 6-10 wk |
| 5 | Construction | Contractor | 16-22 wk |
| 6 | Equipment install & commissioning | Vendors | 4 wk |
| 7 | Soft launch + flow audit | Operations | 4 wk |

## Use Cases

**UC-1 — Riyadh North Greenfield.** New 14-bay hub designed with drive-through topology. First-90-day throughput hit 38 vehicles/day vs benchmark 24 — 58% above plan due to flow design and parts kitting zone proximity.

**UC-2 — Jeddah Brownfield Retrofit.** Existing 8-bay legacy site had cross-traffic causing 3-4 minor incidents per quarter. Layout retrofit shifted parts to perimeter, added drive-through Lane A. Cross-traffic incidents dropped to 0 in first half-year.

**UC-3 — EV Bay Carve-Out.** Riyadh Olaya converted 2 ICE bays to EV-spec with insulated lifts, dedicated 40A circuits, battery isolation zone. EV service tickets ramped to 60/month within 5 months, premium 35% margin.

## Related Topics

- `theme_13_hardware_infrastructure/15_workshop_lifts_pneumatics.md`
- `theme_13_hardware_infrastructure/22_compressed_air_distribution.md`
- `theme_13_hardware_infrastructure/24_battery_room_safety.md`
- `theme_14_process_excellence/12_value_stream_mapping.md`

## Sources

- Saudi Building Code (SBC) 201 Architectural
- BMG Riyadh Workshop Licensing Requirements 2024
- SAE J1340 Service Bay Dimensional Guidance
- SalisAuto Engineering Standard SLIS-GMS-ENG-023
- Internal Lean Operations Playbook v3.1

## Audiences

Branch Network Planning Lead, Engineering & Facilities, Workshop Foreman, Lean / OpEx Team, Architect, General Contractor, Branch Manager.
