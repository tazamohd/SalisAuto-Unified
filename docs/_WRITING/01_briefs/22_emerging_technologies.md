# Emerging Technologies

SALIS AUTO's Emerging Technologies surface (Screens 202–218, Section 16 in the nav) positions the platform as a frontier ERP, exposing seven live "frontier" modules (IoT, AR Repair Guide, VR Showroom, Blockchain Records, Digital Twin, Drone Inspection, Edge Computing) plus pilot modules in quantum computing, smart contracts, sustainable energy, and mobile device management. These features go beyond pure roadmap candy — they all carry working UI surfaces, measurable use cases, and integration with the core ERP flows (job cards, inventory, QC, customer history).

## Key facts

- AR Repair Guides URL: `/technician-portal/guides` (also `/ar-repair-guide`). Step-by-step engine-bay overlays with computer-vision component recognition.
- AR Overlay (`/ar-overlay`) shows live torque specs, wire colors, part locations, clearances, and safety warnings.
- AR guide library covers: oil and filter change, brake pad replacement, air filter, battery, spark plug, timing belt (selected vehicles).
- VR Showroom (`/vr-showroom`): browse and configure vehicle models in 3D, test paint colors on customer's actual vehicle, remote sales capability.
- Blockchain Service History (`/blockchain-service-history`): each service event hashed (SHA-256) and submitted as an immutable block.
- Blockchain record fields: service date, mileage, services performed, parts replaced (with part numbers), technician, cost, inspection-photo hash.
- Blockchain value: tamper-proof records, no odometer fraud possible, higher resale value, insurance documentation, ownership-transfer proof.
- Smart Contracts (`/smart-contracts`): service agreements, warranty claims, fleet monthly billing, supplier auto-payment on delivery.
- Quantum Computing Optimization (`/quantum-computing-optimization`): 35% route-efficiency improvement, 42% technician utilization gain, sub-millisecond compute.
- Quantum problems targeted: route optimization, staff scheduling with 100+ constraints, parts demand forecasting, multi-variable pricing.
- Edge Computing (`/edge-computing`): local AI processing with <100 ms response, no cloud round-trip.
- Edge use cases: real-time QC inspection, LPR for customer identification, OBD fault analysis, voice command processing.
- Mobile Device Management (`/mobile-device-management`): central control of tablets, OBD scanners, barcode readers, kiosk terminals, digital signage displays.
- IoT Dashboard (`/iot-dashboard`) via MQTT: temperature, humidity, CO2, oil mist, noise (OSHA), pressure, EV-charge power.
- IoT features: live gauge visualizations, historical charts, red/yellow/green threshold bands, automated SMS/email alerts.
- Digital Signage (`/digital-signage`): waiting-area and workshop screens for promotions, real-time job queue, safety messages, entertainment.
- Digital Twin Viewer (`/digital-twin-viewer`): 3D vehicle replica showing real-time component health, predicted failure zones, scrubbing timeline.
- Drone Inspection (`/drone-inspection`): autonomous flight path (front/sides/rear/roof/undercarriage) feeding AI damage detection.
- Sustainable Energy Monitoring (`/sustainable-energy-monitoring`): solar generation, EV-charge consumption, LED tracking, HVAC efficiency, carbon footprint per vehicle.
- NextGen Technologies surface (`/nextgen-technologies`) tracks experimental pilots: quantum trials, brain-computer interface, holographic display, autonomous inspection drones.

## AR — guided repair and overlay

The AR Repair Guide flow starts with the technician pointing a device camera at the engine bay; computer vision recognizes components, the system overlays repair steps in real time ("Step 3: Locate the oil drain plug — highlighted in AR"), hand recognition guides hand placement ("Place wrench here → turn counterclockwise"), and a voice confirmation ("Step 3 complete") advances to the next step. AR Overlay extends this with persistent visual cues during active repairs: torque specs anchored to fasteners, wire-color identification for harnesses, arrow-anchored part locations, assembly clearance guides, and safety warnings (hot surfaces, high-voltage zones on hybrids/EVs).

## Blockchain and smart contracts

The blockchain pipeline is: Service Completed → Data hashed (SHA-256) → Transaction submitted → Block confirmed (immutable) → Blockchain hash stored in SALIS AUTO DB → Customer verifies via blockchain explorer. This produces a verified, tamper-proof maintenance ledger that materially increases resale value, makes odometer fraud impossible, and gives insurers a single source of truth. Smart Contracts automate four agreement types: service agreements (auto-pay when service verified complete), warranty claims (auto-process when conditions met), fleet contracts (automated monthly billing), and supplier agreements (auto-pay on delivery confirmation).

## Quantum, edge, and IoT

The Quantum Computing Optimization module encodes problems as QUBO, dispatches to a quantum processor, decodes solutions, and applies them to routing or scheduling. Reported gains: 35% route-efficiency improvement and 42% better technician utilization, at sub-millisecond compute. Edge Computing pushes inference to local hardware so QC cameras, LPR for customer ID, OBD fault analysis, and voice command STT can complete in under 100 ms with no cloud dependency. IoT integrates over MQTT and surfaces seven sensor types in the IoT Dashboard with gauge visualizations, historical trends, threshold bands, and predictive equipment-maintenance alerts.

## Hardware and device estate

Section 16 also encompasses the physical device layer. Digital Signage (`/digital-signage`) drives customer-facing displays with promotions, the live job-progress queue, safety messages, and scheduled entertainment. Kiosk Check-In (`/kiosk-checkin`) pulls up an existing appointment by plate or QR and prints a job card reference while notifying staff. Security Cameras (`/security-cameras`) integrate CCTV with motion alerts and link incidents back to job cards. Mobile Device Management (`/mobile-device-management`) provides central provisioning, policy enforcement, and inventory tracking for tablets, OBD scanners, barcode readers, kiosks, and signage displays. Drone Inspection completes the picture by dispatching an autonomous drone around parked vehicles, capturing high-resolution photos from all angles, feeding AI damage detection, and annotating the resulting inspection report onto the vehicle record.

## Additional content - 2026-06-15

The watcher routed 23 source file(s) into this topic on 2026-06-15 - composition: 20 .md, 3 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/product_features/salis_auto_complete_feature_catalog.md` - **SALIS AUTO - Complete Feature Catalog**. ---
- `_ORGANIZED/overview/salis_auto_system_overview.md` - **SALIS AUTO - System Overview**. ---
- `_ORGANIZED/product_features/salis_auto_complete_feature_catalog_v2.md` - **SALIS AUTO - Complete Feature Catalog**. ---
- `_ORGANIZED/overview/salis_auto_system_overview_v2.md` - **SALIS AUTO - System Overview**. ---
- `_ORGANIZED/overview/salisauto_comprehensive_project_report.md` - **SalisAuto — Comprehensive Project Report**. **Prepared:** March 15, 2026 **Scope:** Full inventory, codebase analysis, and architecture review of all SalisAuto/Salisco-related assets

Additional 18 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 3 source file(s) into this topic on 2026-06-15 - composition: 3 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/emerging_technologies_v2.md` - **Emerging Technologies**. SALIS AUTO's Emerging Technologies surface (Screens 202–218, Section 16 in the nav) positions the platform as a frontier ERP, exposing seven live "frontier" modules (IoT, AR Repair Guide, VR Showroom, Blockchain Records, Digital Twin, Drone Inspection, Edge Computing) plus pilot modules in quantum c...
- `_ORGANIZED/overview/financials_pricing_go_to_market_v3.md` - **Financials, Pricing & Go-to-Market**. SalisAuto monetises through a **three-tier subscription model** (Basic, Premium, Enterprise) augmented by **three revenue streams** (subscriptions, transactions, advertising), evolving from a 70/20/10 Year-1 mix to a 60/30/10 Year-3 mix as the parts marketplace and supplier-commission revenue accele...
- `_ORGANIZED/overview/emerging_technologies_v3.md` - **Emerging Technologies**. SalisAuto's Emerging Technologies surface — Screens 202 through 218, mapped under Section 16 in the workflow-based navigation — positions the platform as a frontier ERP rather than a pure feature ERP. Seven live frontier modules ship today (IoT Dashboard, AR Repair Guide, VR Showroom, Blockchain Ser...

## Additional content - 2026-06-18

The watcher routed 6 source file(s) into this topic on 2026-06-18 - composition: 6 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/emerging_technologies_v4.md` - **Emerging Technologies**. SALIS AUTO's Emerging Technologies surface (Screens 202–218, Section 16 in the nav) positions the platform as a frontier ERP, exposing seven live "frontier" modules (IoT, AR Repair Guide, VR Showroom, Blockchain Records, Digital Twin, Drone Inspection, Edge Computing) plus pilot modules in quantum c...
- `_ORGANIZED/overview/financials_pricing_go_to_market_v5.md` - **Financials, Pricing & Go-to-Market**. SalisAuto monetises through a **three-tier subscription model** (Basic, Premium, Enterprise) augmented by **three revenue streams** (subscriptions, transactions, advertising), evolving from a 70/20/10 Year-1 mix to a 60/30/10 Year-3 mix as the parts marketplace and supplier-commission revenue accele...
- `_ORGANIZED/overview/emerging_technologies_v5.md` - **Emerging Technologies**. SalisAuto's Emerging Technologies surface — Screens 202 through 218, mapped under Section 16 in the workflow-based navigation — positions the platform as a frontier ERP rather than a pure feature ERP. Seven live frontier modules ship today (IoT Dashboard, AR Repair Guide, VR Showroom, Blockchain Ser...
- `_ORGANIZED/overview/emerging_technologies_v6.md` - **Emerging Technologies**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/emerging_technologies_v2.md`.
- `_ORGANIZED/overview/emerging_technologies_v7.md` - **Emerging Technologies**. _Wave-1 expansion drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/emerging_technologies_v3.md`.

Additional 1 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Additional content - 2026-06-18

The watcher routed 4 source file(s) into this topic on 2026-06-18 - composition: 4 .md. The substantive NEW material relative to the existing document, drawn from 4 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/emerging_technologies_v8.md` - **Emerging Technologies**. SALIS AUTO's Emerging Technologies surface (Screens 202–218, Section 16 in the nav) positions the platform as a frontier ERP, exposing seven live "frontier" modules (IoT, AR Repair Guide, VR Showroom, Blockchain Records, Digital Twin, Drone Inspection, Edge Computing) plus pilot modules in quantum c...
- `_ORGANIZED/overview/financials_pricing_go_to_market_v9.md` - **Financials, Pricing & Go-to-Market**. SalisAuto monetises through a **three-tier subscription model** (Basic, Premium, Enterprise) augmented by **three revenue streams** (subscriptions, transactions, advertising), evolving from a 70/20/10 Year-1 mix to a 60/30/10 Year-3 mix as the parts marketplace and supplier-commission revenue accele...
- `_ORGANIZED/overview/emerging_technologies_v9.md` - **Emerging Technologies**. SalisAuto's Emerging Technologies surface — Screens 202 through 218, mapped under Section 16 in the workflow-based navigation — positions the platform as a frontier ERP rather than a pure feature ERP. Seven live frontier modules ship today (IoT Dashboard, AR Repair Guide, VR Showroom, Blockchain Ser...
- `_ORGANIZED/overview/emerging_technologies_v10.md` - **Emerging Technologies**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_07_partner_channel`. Source: `_ORGANIZED/overview/emerging_technologies_v7.md`.

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/module_03_next_gen_cognitive_tech_scr_100_107_emerging_193_217.md` - **MODULE 03: NEXT-GEN COGNITIVE TECH (SCR 100-107 Emerging, 193-217)**. [Roles: Admin, Auditor] | [Layout: #LAYOUT_DESKTOP] - Screens: 100-Blockchain-Service-History, 101-Smart-Contracts, 211-Blockchain-Service-History-V2, 212-Smart-Contracts-V2. - Data: Immutable hash strings, vehicle ownership history tokens, validation blocks.

## Additional content - 2026-06-23

The watcher routed 1 source file(s) into this topic on 2026-06-23 - composition: 1 .txt. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/steps_to_construct_the_report.txt` - **## Steps to Construct the Report:**. **Extract and Organize Data**: I'll go through each document to extract relevant data and organize it into structured categories and subcategories. **Perform a Deep Analysis**: Analyze the extracted data to identify key insights, trends, opportunities, and potential areas for innovation within the a...

## Additional content - 2026-09-08

The watcher routed 1 source file(s) into this topic on 2026-09-08 - composition: 1 .md. The substantive NEW material relative to the existing document is summarised below.

### New detail from screen-level documentation (Screens 202-218)

- Screen 202 (`/emerging-technologies`) serves as a hub page with per-module status indicators (all seven frontier modules show "Live") and quick-access navigation to each technology surface.
- IoT sensor deployment locations specified: temperature sensors in workshop and paint bay, humidity in body shop (paint quality monitoring), CO2 in workshop (ventilation), oil mist at bay exhaust (pollution compliance), noise in workshop (OSHA compliance), pressure at air compressor lines, power at EV charging bays.
- Edge Computing architecture flow documented: IoT Device to Edge Node (local hardware) to SALIS AUTO API, with local AI processing eliminating the cloud round-trip.
- Digital Twin Viewer interaction modes: rotate and zoom the 3D vehicle model, click any component to see detailed health data, timeline scrub to replay historical states of the vehicle.
- Drone Inspection use cases enumerated: pre-service condition documentation, fleet inspection (multiple vehicles quickly), insurance damage assessment, pre-purchase inspection.
- VR Showroom adds life-size walk-around capability -- the customer can walk around the virtual vehicle at full scale.
- Sustainable Energy Monitoring tracks air compressor power-draw optimization alongside the previously documented solar, EV charging, LED, and HVAC systems. Sustainability metrics include carbon footprint per vehicle serviced, energy cost per square meter of workshop, renewable energy percentage, and CO2 offset tracking.
- Kiosk Check-In (`/kiosk-checkin`) flow: customer arrives at kiosk, enters license plate or scans QR code, system pulls up appointment, customer confirms service details, kiosk prints job card reference, staff notified of arrival.
- Security Cameras (`/security-cameras`) integrate CCTV with motion detection alerts, recording management, and incident-to-job-card linking (a security event can be associated with a specific job card for accountability).

### Sampled source highlights

- `_ORGANIZED/product_features/screen_documentation_section_17_emerging_technologies.md` - **Screen Documentation -- Section 17: Emerging Technologies**. Screens 202-218 with per-screen descriptions, feature tables, workflow diagrams, and use cases for all emerging technology modules.

## Sources

- `ui_screens/emerging_technologies.md` (Screens 202–218)
- `product_features/ai_automation_and_workflows.md` (quantum, voice, AI architecture)

## Audiences

- Product managers planning frontier-tech roadmaps
- Sales engineers differentiating against legacy competitors
- Investor-relations and PR
- R&D / innovation leads
