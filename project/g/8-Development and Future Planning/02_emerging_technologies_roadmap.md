# Emerging Technologies Roadmap

| | |
|---|---|
| **Audience** | Product, engineering, innovation leads, enterprise sales, partners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_product_roadmap.md](01_product_roadmap.md) · [03_decade_outlook.md](03_decade_outlook.md) · `/c/docs/_WRITING/01_briefs/22_emerging_technologies.md` · `../5-Partnership and Business Development/03_oem_insurance_and_supplier_partnerships.md` |

## Summary

SALIS AUTO exposes an Emerging Technologies surface (navigation section 16, screens 202 to 218) with seven live frontier modules and several pilots. This document catalogues those modules, states what each does and how it connects to core ERP flows, and places them on a maturity ladder so product and sales can say honestly what is production, what is pilot and what is exploratory. It draws on the emerging technologies brief and the product roadmap's rubric.

## Maturity ladder

| Level | Meaning | Sales language |
|---|---|---|
| Production | Working UI, integrated with job cards, inventory, QC or customer history; covered by tests and the release gate | "Available" |
| Live module | Working UI and use case; integration depth and test coverage to be confirmed against the screen registry | "Available, scope confirmed at implementation" |
| Pilot | Experimental surface; results are indicative | "Pilot programme" |
| Exploratory | Listed on the NextGen surface; no commitment | "Research" |

Every module below must pass the product rubric (persona evidence, compliance, build estimate, telemetry, Arabic completeness) before it moves up a level.

## Live modules

| Module | Route | What it does | Core flow it feeds |
|---|---|---|---|
| IoT Dashboard | `/iot-dashboard` | MQTT sensors for temperature, humidity, CO2, oil mist, noise, pressure, EV-charge power; live gauges, history, red/yellow/green thresholds, SMS and email alerts | Bays, safety, compliance |
| AR Repair Guides and AR Overlay | `/technician-portal/guides`, `/ar-repair-guide`, `/ar-overlay` | Camera-based component recognition, step overlays, hand guidance, voice confirmation; overlays for torque specs, wire colours, part locations, clearances, safety warnings; library covers oil and filter, brake pads, air filter, battery, spark plugs, timing belt on selected vehicles | Technician portal, job cards |
| VR Showroom | `/vr-showroom` | 3D model browsing and configuration, paint preview on the customer's vehicle, remote sales | Customer experience |
| Blockchain Service History | `/blockchain-service-history` | Each service event hashed with SHA-256 and confirmed as an immutable block; record holds date, mileage, services, parts with numbers, technician, cost, inspection-photo hash; customer verifies via explorer | Vehicle history, resale, insurance, ownership transfer |
| Digital Twin Viewer | `/digital-twin-viewer` | 3D vehicle replica with real-time component health, predicted failure zones, timeline scrubbing | Predictive maintenance |
| Drone Inspection | `/drone-inspection` | Autonomous flight path (front, sides, rear, roof, undercarriage) feeding AI damage detection | Inspection stage, insurance evidence |
| Edge Computing | `/edge-computing` | Local inference under 100 ms with no cloud round-trip: real-time QC inspection, licence-plate recognition for customer identification, OBD fault analysis, voice commands | QC, check-in, diagnostics |

## Pilot modules

| Module | Route | Claimed use case |
|---|---|---|
| Smart Contracts | `/smart-contracts` | Service agreements that auto-pay on verified completion, warranty claims auto-processed when conditions are met, fleet monthly billing, supplier auto-payment on delivery |
| Quantum Computing Optimisation | `/quantum-computing-optimization` | Problems encoded as QUBO for route optimisation, staff scheduling with 100+ constraints, parts demand forecasting, multi-variable pricing; brief reports 35% route-efficiency and 42% technician-utilisation gains |
| Sustainable Energy Monitoring | `/sustainable-energy-monitoring` | Solar generation, EV-charge consumption, LED tracking, HVAC efficiency, carbon footprint per vehicle |
| Mobile Device Management | `/mobile-device-management` | Central control of tablets, OBD scanners, barcode readers, kiosk terminals, digital signage |
| Digital Signage | `/digital-signage` | Waiting-area and workshop screens for promotions, live job queue, safety messages |

The quantum figures are brief-reported pilot results and should be quoted as such, not as production benchmarks `[to confirm methodology]`.

## Exploratory (NextGen surface)

`/nextgen-technologies` tracks quantum trials, brain-computer interface, holographic display and autonomous inspection drones. None is committed; the product roadmap's kill list explicitly deferred VR/AR overlay, blockchain part provenance and drone delivery from the MVP, so these remain innovation-backlog items until they pass the rubric.

## Core AI capabilities (already production)

For contrast, the following AI features are part of the core platform rather than the frontier surface: AI assistant and 24/7 chatbot on GPT-4o / GPT-5, predictive maintenance scoring, smart scheduling, dynamic pricing, computer-vision quality control and damage assessment, fraud detection, RAG staff assistant, sentiment analysis. They are governed by the AI Governance framework v2.0.0 with SDAIA AI ethics alignment, mandatory human approval on recommendations, a 5% weekly manual review sample, and a risk register that rates technician over-reliance as the critical item.

## Integration and partner dependencies

| Capability | Depends on |
|---|---|
| IoT and edge | Hardware and diagnostic-equipment partners (Bosch, Hella Gutmann, Launch, Autel, Snap-on); hardware strategy in Theme 13 |
| Telematics and connected vehicle | OEM data licensing and telematics partners (plans 58, 59) |
| Blockchain records for insurers | Insurance ecosystem partners (plan 60) |
| Smart contracts and embedded payments | SAMA-aligned licensing; financial-services layer from month 30 |
| AR guides | Repair-procedure licensing from OEMs or aggregators |

## Sequencing recommendation

1. Certify the modules that already sit inside a core flow (IoT alerts, edge QC and plate recognition, digital twin for predictive maintenance, blockchain history) through the release gate first.
2. Keep AR, VR, drone and signage as Premium and Enterprise differentiators sold with an implementation scope.
3. Hold smart contracts and any embedded-finance behaviour until the SAMA position is confirmed in the financial-services phase.
4. Report quantum and NextGen items as research in all external material.

## Open items

- Map each module to its screen-registry status (built, mobile, tested, RBAC) once the registry is generated.
- Confirm which IoT sensor kits and OBD devices are supported today.
- Confirm the licensing source for AR repair procedures.
