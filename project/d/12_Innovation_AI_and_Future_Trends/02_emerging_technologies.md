# Emerging Technologies

| | |
|---|---|
| **Audience** | Product, engineering, sales engineers, partners, investors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_ai_strategy.md](01_ai_strategy.md) · [03_innovation_pipeline.md](03_innovation_pipeline.md) · [../06_Feature_Modules_and_Requirements/02_module_requirements_by_navigation_group.md](../06_Feature_Modules_and_Requirements/02_module_requirements_by_navigation_group.md) · [../05_Product_Architecture_and_Design/01_system_architecture.md](../05_Product_Architecture_and_Design/01_system_architecture.md) |

## Summary

The Emerging Technologies surface (navigation group 16, screens 202 to 218) positions SALIS AUTO as a frontier ERP. It exposes seven live frontier modules (IoT, AR repair guide, VR showroom, blockchain records, digital twin, drone inspection, edge computing) plus pilots in quantum optimisation, smart contracts, sustainable energy, and device management. Each has a working UI, a measurable use case, and integration with core flows. This document describes each module, its value, the hardware estate, and the rules for graduating pilots.

## Module inventory

| Module | Route | What it does | Core-flow integration |
|---|---|---|---|
| AR Repair Guide | `/ar-repair-guide`, technician guides | Camera recognises engine-bay components; step-by-step overlays; hand-placement guidance; voice confirmation advances steps; library covers oil and filter, brake pads, air filter, battery, spark plugs, timing belt on selected vehicles | Job card, knowledge base |
| AR Overlay | `/ar-overlay` | Live torque specs, wire colours, part locations, clearances, safety warnings (hot surfaces, high voltage on hybrids and EVs) | Job card |
| VR Showroom | `/vr-showroom` | Browse and configure vehicles in 3D; test paint on the customer's own vehicle; remote sales | Customer portal |
| Blockchain Service History | `/blockchain-service-history` | Each service event hashed (SHA-256) and stored as an immutable block: date, mileage, services, parts with numbers, technician, cost, inspection-photo hash | Vehicle history, customer portal |
| Smart Contracts | `/smart-contracts` | Auto-pay on verified service completion; warranty claims when conditions met; fleet monthly billing; supplier payment on delivery | Billing, warranty, fleet, suppliers |
| Digital Twin Viewer | `/digital-twin-viewer` | 3D vehicle replica with real-time component health, predicted failure zones, timeline scrubbing | Predictive maintenance, IoT |
| Drone Inspection | `/drone-inspection` | Autonomous flight path (front, sides, rear, roof, undercarriage) feeding AI damage detection | Damage assessment, QC |
| IoT Dashboard | `/iot-dashboard` | MQTT sensors: temperature, humidity, CO2, oil mist, noise, pressure, EV-charge power; gauges, history, red-yellow-green bands, SMS and email alerts | Equipment maintenance, safety |
| Edge Computing | `/edge-computing` | Local inference under 100 ms without cloud round trip for QC cameras, plate recognition, OBD analysis, voice commands | QC, kiosk, diagnostics |
| Quantum Computing Optimisation | `/quantum-computing-optimization` | Problems encoded as QUBO; route optimisation, staff scheduling with 100+ constraints, demand forecasting, multi-variable pricing; reported 35% route efficiency and 42% utilisation gains | Routing, scheduling |
| Sustainable Energy Monitoring | `/sustainable-energy-monitoring` | Solar generation, EV-charge consumption, LED tracking, HVAC efficiency, carbon footprint per vehicle | ESG reporting |
| Mobile Device Management | `/mobile-device-management` | Central control of tablets, OBD scanners, barcode readers, kiosk terminals, signage displays | Hardware estate |
| Wearables | Group 16 | Technician wearables for hands-free status and safety | Technician portal |
| NextGen Technologies | `/nextgen-technologies` | Tracks experimental pilots: quantum trials, brain-computer interface, holographic display, autonomous inspection drones | Innovation backlog |

## Value narratives by module

- **Blockchain.** Tamper-proof maintenance ledger: no odometer fraud, higher resale value, insurer single source of truth, ownership-transfer proof. Flow: service completed → SHA-256 hash → transaction submitted → block confirmed → hash stored in the platform database → customer verifies via explorer.
- **AR.** Faster, safer repairs for less experienced technicians; fewer errors on torque and wiring; training aid for the certification programme.
- **IoT and edge.** Real-time workshop safety (noise and air quality thresholds), equipment predictive maintenance, sub-100 ms QC and plate recognition even with poor connectivity.
- **Digital twin and predictive maintenance.** Fleet customers see failure zones before breakdowns; the closure report recorded a 20% reduction in fleet downtime from predictive maintenance.
- **Smart contracts.** Cash-flow automation for fleets and suppliers; reduced disputes on warranty claims.
- **Sustainability.** Carbon footprint per vehicle supports ESG disclosures and Vision 2030 alignment.

## Hardware and device estate

| Device | Module | Notes |
|---|---|---|
| Tablets and kiosk terminals | Kiosk check-in, technician mobile | Managed through device management |
| OBD scanners | Diagnostics and OBD | Bluetooth or USB; fault codes into job cards |
| Barcode and QR readers | Inventory | Camera-based scanning also supported |
| CCTV cameras | Security cameras | Motion alerts linked to incidents |
| Plate-recognition cameras | LPR | Customer identification at arrival |
| Digital signage displays | Signage | Promotions, live queue, safety messages |
| MQTT sensors | IoT dashboard | Seven sensor types |
| Drones | Drone inspection | Autonomous flight path |
| Wearables | Technician safety | Pilot |

## Plan gating and readiness

The Emerging Technologies group requires the mid subscription tier; Enterprise and Franchise features (telematics, blockchain history, OEM software) require the top tier. Readiness varies: several modules are production surfaces, others are pilots tracked on the NextGen page. Every module must carry a metric and a kill criterion under the roadmap rubric; the planning-era roadmap had explicitly kept AR overlay and blockchain provenance on the innovation backlog before they shipped in v12.0.0.

## Graduation criteria for pilots

1. At least three design-partner garages confirm the pain and use the pilot for 90 days.
2. A measured operational gain (time, cost, error rate, safety) against a baseline.
3. Hardware dependency documented with supported device list and cost.
4. Compliance check passed (PDPL for cameras and biometrics; SDAIA for AI decisions).
5. Support runbook and training module written.
6. Kill criterion recorded with a review date.

## Risks and constraints

- Hardware cost and maintenance burden on small garages.
- Camera and biometric data raise PDPL obligations; retention and consent must be explicit.
- Vendor lock-in for AR and IoT platforms.
- Quantum optimisation results should be presented as optimisation gains, not as quantum-hardware guarantees, until validated with customers `[to confirm]`.
- Emerging modules must not distract from the core workflow; the roadmap principle "one persona at a time" applies.

## Open items

- Which frontier modules are in live customer use versus demo `[to confirm]`.
- Supported hardware list per module `[to confirm]`.
