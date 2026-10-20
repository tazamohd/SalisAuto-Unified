# Workshop Air Compressors & Pneumatic Tool Integration

## Executive Summary

Compressed air is the silent utility of an automotive workshop — it powers impact wrenches, ratchets, sanders, blow-guns, paint spray, tyre inflation, suspension lifts and brake-bleeder kits. Sized too small, it bottlenecks productive bays; sized too large, it burns electricity around the clock. For SalisAuto's mixed light-vehicle + light-commercial workshops, the answer is a tiered compressed-air strategy with telematic usage tracking integrated into SLIS-GMS to surface utilisation, leakage, energy cost-per-job and predictive maintenance. This document specifies sizing, plant layout, pneumatic-tool inventory standards, leakage-detection programme, IoT instrumentation and the SLIS-GMS data model that turns compressed-air into a measurable, optimisable cost-of-service.

## Table of Contents

1. Why Compressed Air Deserves a Strategy
2. Sizing Methodology
3. Compressor Topology and Plant Layout
4. Pneumatic Tool Inventory Standards
5. IoT Instrumentation and SLIS-GMS Integration
6. Leakage Detection and Energy Optimisation
7. Safety, Maintenance, Standards
8. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why Compressed Air Deserves a Strategy

Compressed air is the most expensive energy in the workshop. Roughly 8-10 kWh of electricity produces 1 kWh of pneumatic work — that's an energy-efficiency ratio of around 10-13%. In a 12-bay SalisAuto workshop running two shifts, compressed-air electricity is typically the third-largest opex line after rent and technician salaries: ~SAR 84,000 / year per workshop at current Saudi tariffs. Improvements of 20-30% are routinely achievable through leak management, demand-side control and right-sizing.

Equally important, an undersized or unreliable compressed-air supply directly slows bay throughput. A 1psi (0.07 bar) drop at the impact wrench can increase the time per wheel-lug from 4 seconds to 6 seconds — multiplied across 50 wheel changes per day, that's 5 minutes per bay, 60 minutes per workshop per day, 360 hours per year. Real money.

## 2. Sizing Methodology

### Demand calculation

Step 1 — Tool inventory with SCFM @ working pressure for each.

| Tool | SCFM | Duty cycle | Net SCFM |
|---|---|---|---|
| 1/2" impact wrench | 5 | 20% | 1.0 |
| 3/8" ratchet | 4 | 25% | 1.0 |
| Tyre inflator | 8 | 5% | 0.4 |
| Air blow gun | 3 | 20% | 0.6 |
| DA sander (body shop) | 18 | 50% | 9.0 |
| Paint spray gun | 10 | 30% | 3.0 |
| Brake bleeder | 4 | 10% | 0.4 |
| Cabinet blast | 25 | 15% | 3.75 |

Step 2 — Bay multiplier × concurrency factor.

For a 12-bay general service workshop: each bay equipped with 2 active tools, concurrency factor 0.6 → peak demand ≈ 12 × 2 × avg(1.5 SCFM) × 0.6 = 22 SCFM continuous, 80 SCFM peak.

Step 3 — Add 20% future growth + 10% leakage allowance.

Step 4 — Round up to next standard size. For our reference workshop: 30 HP, 120 SCFM @ 125 psi rotary screw + 60-gallon receiver tank.

### Pressure

Most pneumatic tools are rated at 90 psi (6.2 bar). Plant pressure is typically 100-125 psi to compensate for line losses. Operating above 100 psi unnecessarily increases energy use by ~1% per 2 psi — a significant lever.

## 3. Compressor Topology and Plant Layout

### Topology choices

```
            +-------------------------+
            |   Primary VSD rotary     |
            |   screw 30HP, 120 SCFM   |
            +-----------+-------------+
                        |
            +-----------v-------------+
            |   Refrigerated dryer    |
            |   + coalescing filter   |
            +-----------+-------------+
                        |
            +-----------v-------------+
            |   240-gal receiver tank |
            +-----------+-------------+
                        |
       +----------------+----------------+
       |                |                |
   Service Bays    Body Shop Loop    Tyre Bay Loop
```

### Why VSD (Variable Speed Drive)?

VSD compressors modulate output to demand. In a workshop where demand swings hourly (busy at lunch tyre rush, quiet at 4pm), VSD typically saves 25-35% vs fixed-speed.

### Plant siting

- Separate well-ventilated compressor room with sound attenuation (target <70 dB at workshop boundary).
- Ambient temperature <40°C — critical in KSA summer.
- Concrete pad with vibration isolation.
- Drainage for condensate (auto-drain valves with oil/water separator before discharge).
- Cool intake air ducted from shaded side of building.

### Distribution

- Looped header (not branched) — equalises pressure under variable load.
- Aluminium piping (Transair, AirNet) preferred over black iron: smoother bore, lower pressure drop, no internal corrosion, modular, leak-tight push-fit fittings.
- Drops to each bay angled downward and from top of header (to avoid water).
- Filter-regulator-lubricator (FRL) at each bay; some "oil-free" lines for paint and brake work.

## 4. Pneumatic Tool Inventory Standards

Standardisation is a lean win. Limit tool SKUs to a managed list:

| Category | Standard SKU | Rationale |
|---|---|---|
| 1/2" impact | Ingersoll Rand 2235TiMAX | Reliability, parts |
| 3/8" ratchet | Snap-On FAR720 | Tech preference |
| Tyre inflator | Michelin MN-12377 + digital gauge | Calibration |
| Blow gun | OSHA-compliant safety nozzle | Safety regulation |
| Spray gun | SATA jet 5000 | Paint quality |
| DA sander | Mirka DEROS (electric) | Energy switch! |

Some traditionally-pneumatic tools (DA sanders, polishers) are migrating to battery-electric: lower energy, less noise, no air-line whip. Body-shop electrification target: 60% of orbital sanders by EoY 2027.

Each tool is asset-tagged (Snipe-IT), assigned to a bay, and tracked for service intervals.

## 5. IoT Instrumentation and SLIS-GMS Integration

### Sensors

- **Compressor head:** Modbus interface (most rotary screws have it native) → reads kW, pressure, temperature, hours, load/unload cycles.
- **Mainline flow meter:** thermal mass-flow at compressor outlet → SCFM.
- **Pressure transducers:** at each branch.
- **Ultrasonic leak listener** (handheld + fixed sensors at key joints).
- **Per-bay flow meters** (optional, premium workshops) → ties consumption to job ticket.

### Data path

```
Modbus / 4-20mA -> Edge gateway (Moxa) -> MQTT broker -> AWS IoT Core
   -> Timestream -> Lambda enrichers -> SLIS-GMS event bus
   -> dashboards (Grafana) + metrics in SLIS-GMS Workshop module
```

### SLIS-GMS data model additions

```
table workshop_energy_event {
  ts timestamp,
  workshop_id uuid,
  source enum(compressor, mainline, bay, tool),
  metric_kw decimal,
  metric_scfm decimal,
  metric_psi decimal,
  job_id uuid nullable
}

table workshop_compressor {
  id, workshop_id, model, hp, scfm_rated,
  install_date, service_due_hours,
  last_service_ts, vibration_baseline
}
```

### KPIs surfaced in SLIS-GMS

- **kWh per job ticket** — allocates compressed-air energy across active jobs by SCFM-time integration.
- **Idle baseline kW** — energy drawn outside production hours (early warning for leaks).
- **Specific Energy Consumption (SEC) kWh/100 SCFM** — efficiency benchmark.
- **Leakage % of total flow** — measured during pre-open lockdown test.
- **Predicted-failure score** — vibration + temperature + service-hour trend.

## 6. Leakage Detection and Energy Optimisation

Untreated workshops leak 25-40% of generated air. A formal programme can sustain leakage <10%.

### Methodology

1. **Quarterly lockdown test:** workshop closed, all tools disconnected, compressor cycles measured. Air going somewhere is a leak.
2. **Ultrasonic survey:** technician walks the plant with a parabolic ultrasonic listener; tags each leak with QR code stamped tag; logged in SLIS-GMS.
3. **Repair ticket flow:** each tag becomes a maintenance ticket with estimated SCFM and SAR/year cost.
4. **KPI tracking:** leak-cost trend by workshop, with friendly competition between branches.

### Other levers

- **Pressure reduction:** drop plant pressure from 120 to 110 psi; verify no tool starvation.
- **Demand-side flow controllers** between dryer and distribution.
- **Cycle scheduling:** turn off compressor 30m before close-of-shift; lockdown overnight.
- **Heat recovery:** use compressor waste heat for tea-room hot water (40°C feed) — small but symbolic.

## 7. Safety, Maintenance, Standards

### Safety

- OSHA 29 CFR 1910.95 noise exposure (KSA mirrors via Saudi OSH); >85 dBA TWA requires hearing protection.
- ASME B19 pressure vessel code for receiver tanks.
- Annual receiver-tank inspection (visual + ultrasonic wall thickness).
- Safety relief valves tested annually.
- Blow-gun pressure limited to <30 psi at dead-end (OSHA 1910.242).
- LOTO procedure for compressor service.

### Maintenance schedule

| Interval | Task |
|---|---|
| Daily | Drain condensate (auto-drains + verify) |
| Weekly | Visual leak walk |
| Monthly | Filter pressure-drop check |
| 500 hrs | Oil sample analysis |
| 2,000 hrs | Oil change, air filter, separator element |
| 8,000 hrs | Bearings, motor megger test |
| Annual | Pressure-vessel inspection, PRV test |

## ASCII overview

```
[Compressor]-->[Dryer]-->[Filter]-->[Receiver]==Loop Header==>[FRL]-->[Tool]
      |                                  |
     IoT -> SLIS-GMS <----- IoT (flow, psi) <-----+
```

## Use Cases

**Use Case A — Riyadh Hub plant rationalisation.** Energy audit revealed 38% leakage, plant pressure 125 psi, average load 42%. Actions: replace 4 ageing screw compressors with one 75 HP VSD + smaller 15 HP backup; reduce pressure to 105 psi; ultrasonic survey closes 142 leaks. Result: 32% energy reduction, payback 2.4 years.

**Use Case B — Per-job energy attribution.** Body-shop manager uses the kWh-per-job dashboard to discover that a single recurring rust-removal procedure consumes 5× the average compressed-air energy. Process is redesigned to use an electric sander; air consumption drops, cycle time improves.

**Use Case C — Predictive maintenance saves Eid weekend.** Vibration analytics flag a worsening trend on the primary compressor's drive-end bearing. Service is scheduled for Thursday; bearing replaced; the compressor would have failed Saturday during peak Eid throughput. Avoided cost: SAR 38,000 in lost revenue plus emergency-service premium.

## Related Topics

- `01_ups_power_protection.md`
- `02_structured_cabling.md`
- `08_solar_pv_for_ksa_garages.md`
- `_TOPIC_OPERATIONS/Workshop Layout`
- `_TOPIC_SUSTAINABILITY/Energy management ISO 50001`

## Sources

- US DOE — Improving Compressed Air System Performance (Sourcebook)
- Compressed Air & Gas Institute (CAGI) data sheets
- ASME B19 — Safety standards for compressors
- ISO 1217 — Acceptance testing of compressors
- ISO 8573 — Compressed air quality classes
- Atlas Copco / Ingersoll Rand technical literature
- Saudi Energy Efficiency Centre (SEEC) industry baseline

## Audiences

Workshop Managers, Maintenance Engineers, Plant Engineers, Energy Manager, Sustainability Lead, Finance (capex), SLIS-GMS Product (telematics module), Technicians, Health & Safety Officer, External Energy Auditor.
