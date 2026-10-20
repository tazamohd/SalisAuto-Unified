# Emerging Technologies

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/emerging_technologies_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SALIS AUTO's Emerging Technologies surface (Screens 202–218, Section 16 in the nav) positions the platform as a frontier ERP, exposing seven live "frontier" modules (IoT, AR Repair Guide, VR Showroom, Blockchain Records, Digital Twin, Drone Inspection, Edge Computing) plus pilot modules in quantum computing, smart contracts, sustainable energy, and mobile device management. These features go beyond pure roadmap candy — they all carry working UI surfaces, measurable use cases, and integration with the core ERP flows (job cards, inventory, QC, customer history). - AR Repair Guides URL: `/technician-portal/guides` (also `/ar-repair-guide`). Step-by-step engine-bay overlays with computer-vision component recognition. - AR Overlay (`/ar-overlay`) shows live torque specs, wire colors, part locations, clearances, and safety warnings. - AR guide library covers: oil and filter change, brake pad replacement, air filter, battery, spark plug, timing belt (selected vehicles).

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/emerging_technologies_v2.md` as material that belongs in theme `theme_03_devops_engineering` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- VR Showroom (`/vr-showroom`): browse and configure vehicle models in 3D, test paint colors on customer's actual vehicle, remote sales capability. - Blockchain Service History (`/blockchain-service-history`): each service event hashed (SHA-256) and submitted as an immutable block. - Blockchain record fields: service date, mileage, services performed, parts replaced (with part numbers), technician, cost, inspection-photo hash. - Blockchain value: tamper-proof records, no odometer fraud possible, higher resale value, insurance documentation, ownership-transfer proof.

## Connection to the parent theme

- Smart Contracts (`/smart-contracts`): service agreements, warranty claims, fleet monthly billing, supplier auto-payment on delivery. - Quantum Computing Optimization (`/quantum-computing-optimization`): 35% route-efficiency improvement, 42% technician utilization gain, sub-millisecond compute. - Quantum problems targeted: route optimization, staff scheduling with 100+ constraints, parts demand forecasting, multi-variable pricing. - Edge Computing (`/edge-computing`): local AI processing with <100 ms response, no cloud round-trip.

## Differences from existing wave-1 expansions

- Edge use cases: real-time QC inspection, LPR for customer identification, OBD fault analysis, voice command processing. - Mobile Device Management (`/mobile-device-management`): central control of tablets, OBD scanners, barcode readers, kiosk terminals, digital signage displays. - IoT Dashboard (`/iot-dashboard`) via MQTT: temperature, humidity, CO2, oil mist, noise (OSHA), pressure, EV-charge power. - IoT features: live gauge visualizations, historical charts, red/yellow/green threshold bands, automated SMS/email alerts.

## Open questions raised

- Digital Signage (`/digital-signage`): waiting-area and workshop screens for promotions, real-time job queue, safety messages, entertainment. - Digital Twin Viewer (`/digital-twin-viewer`): 3D vehicle replica showing real-time component health, predicted failure zones, scrubbing timeline. - Drone Inspection (`/drone-inspection`): autonomous flight path (front/sides/rear/roof/undercarriage) feeding AI damage detection. - Sustainable Energy Monitoring (`/sustainable-energy-monitoring`): solar generation, EV-charge consumption, LED tracking, HVAC efficiency, carbon footprint per vehicle.

## Recommended next steps

- NextGen Technologies surface (`/nextgen-technologies`) tracks experimental pilots: quantum trials, brain-computer interface, holographic display, autonomous inspection drones. The AR Repair Guide flow starts with the technician pointing a device camera at the engine bay; computer vision recognizes components, the system overlays repair steps in real time ("Step 3: Locate the oil drain plug — highlighted in AR"), hand recognition guides hand placement ("Place wrench here → turn counterclockwise"), and a voice confirmation ("Step 3 complete") advances to the next step. AR Overlay extends this with persistent visual cues during active repairs: torque specs anchored to fasteners, wire-color identification for harnesses, arrow-anchored part locations, assembly clearance guides, and safety warnings (hot surfaces, high-voltage zones on hybrids/EVs). The blockchain pipeline is: Service Completed → Data hashed (SHA-256) → Transaction submitted → Block confirmed (immutable) → Blockchain hash stored in SALIS AUTO DB → Customer verifies via blockchain explorer.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_03_devops_engineering` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/emerging_technologies_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
