# Emerging Technologies

## Executive Summary

SalisAuto's Emerging Technologies surface — Screens 202 through 218, mapped under Section 16 in the workflow-based navigation — positions the platform as a frontier ERP rather than a pure feature ERP. Seven live frontier modules ship today (IoT Dashboard, AR Repair Guide, VR Showroom, Blockchain Service History, Digital Twin Viewer, Drone Inspection, Edge Computing) and four pilot modules (Quantum Computing Optimization, Smart Contracts, Sustainable Energy Monitoring, Mobile Device Management) extend the surface into experimental territory. These are not roadmap candy: every module ships with a working UI surface, named routes, measurable use cases, and concrete integration points into core ERP flows (job cards, inventory, QC, customer history). The AR Repair Guide at `/technician-portal/guides` overlays repair steps on the engine bay through computer-vision component recognition. Blockchain Service History at `/blockchain-service-history` hashes each completed service event (SHA-256) and submits it as an immutable block. Quantum Computing Optimization at `/quantum-computing-optimization` encodes routing and scheduling problems as QUBO and dispatches them to a quantum processor, reporting 35% route-efficiency improvement and 42% better technician utilization. IoT integrates seven sensor types over MQTT through `/iot-dashboard` with live gauges, threshold bands, and predictive equipment maintenance alerts.

## Table of Contents

1. The Emerging Tech Hub Layout
2. Augmented Reality: Repair Guides and Overlay
3. Virtual Reality: VR Showroom
4. Blockchain: Service History and Smart Contracts
5. Quantum Computing Optimization
6. Edge Computing
7. IoT Integration via MQTT
8. Digital Twin Viewer
9. Drone Inspection
10. Sustainable Energy Monitoring
11. Digital Signage, Kiosk, and Mobile Device Management
12. NextGen Technologies (Experimental Pilots)
13. Cross-References and Sources

## 1. The Emerging Tech Hub Layout

The Emerging Technologies hub at `/emerging-technologies` is the entry point into all the frontier modules. It surfaces a status indicator next to each technology so a manager can tell at a glance which capabilities are live in their tenant.

```
+------------------------------------------------------+
| EMERGING TECHNOLOGIES                                |
|------------------------------------------------------|
| Technology           Status      Use Case            |
|------------------------------------------------------|
| IoT Dashboard        Live        Workshop sensors    |
| AR Repair Guide      Live        Technician aid      |
| VR Showroom          Live        Customer experience |
| Blockchain Records   Live        Service history     |
| Digital Twin         Live        Vehicle monitoring  |
| Drone Inspection     Live        Exterior assessment |
| Edge Computing       Live        Local AI processing |
+------------------------------------------------------+
| -> /nextgen-technologies (pilots and experiments)    |
+------------------------------------------------------+
```

Section 16 also exposes parallel hardware-management surfaces — Digital Signage, Kiosk Check-In, Security Cameras, Mobile Device Management — and the sustainability surface for energy monitoring.

## 2. Augmented Reality: Repair Guides and Overlay

The AR layer is the most directly operational of the emerging technologies: technicians actively use it on the shop floor. Two screens cover it.

### 2.1 AR Repair Guide (`/technician-portal/guides`)

The AR Repair Guide screen — also routable as `/ar-repair-guide` — turns a phone camera into a guided repair assistant. The technician points the device at the engine bay, the computer-vision system recognizes the components in view, and the screen overlays the next step of the repair on the live camera feed.

The flow:

```
Technician points device camera at engine bay
         v
Computer vision recognizes components
         v
Repair steps overlaid in real-time:
   "Step 3: Locate the oil drain plug (highlighted in AR)"
   "Apply 25 Nm torque <->"
         v
Hand recognition guides hand placement
   "Place wrench here -> turn counterclockwise"
         v
Voice confirmation
   "Step 3 complete, moving to step 4"
```

The current AR guide library covers six common procedures:

- Oil and filter change (all makes/models)
- Brake pad replacement
- Air filter replacement
- Battery replacement
- Spark plug replacement
- Timing belt (selected vehicles)

The selection criterion for the launch library was frequency: these are the six procedures that account for the largest share of routine technician work. Specialty repairs (transmission, suspension rebuild, EV-specific work) are on the roadmap.

### 2.2 AR Overlay (`/ar-overlay`)

While the Repair Guide is step-by-step instruction, the AR Overlay is live visual annotation during active repairs. It is intended for technicians who already know what they're doing but want persistent visual cues anchored to the physical components in front of them:

- **Torque specifications** — overlaid on fasteners. A technician about to torque a bolt sees the spec value next to the bolt without consulting the manual.
- **Wire colors** — electrical harness identification. Critical for hybrids and EVs where mis-identifying a wire can be dangerous.
- **Part locations** — "Coolant temperature sensor is HERE" with an arrow pointing to the actual component on the engine.
- **Clearances** — measurement guides for assembly. When seating a head gasket or aligning a transmission, the overlay shows required clearances.
- **Safety warnings** — highlights hot surfaces, high-voltage zones (orange high-voltage cabling on hybrids/EVs).

### 2.3 Technical Approach

The AR stack uses computer vision component recognition trained on common engine bays plus a hand-recognition layer for the guided steps. The current production model runs on the technician's device (phone or tablet) using the Edge Computing layer (section 6) to keep latency under 100 ms — high enough latency would make the AR feel laggy and unusable in practice.

## 3. Virtual Reality: VR Showroom

The VR Showroom at `/vr-showroom` is the customer-engagement frontier. It lets a customer browse and configure vehicle models in 3D and visualize modifications on their actual vehicle.

### 3.1 The VR Experience

- **Browse vehicle models in 3D** — walk around any model in the catalog at life size.
- **Configure color, trim, options virtually** — see paint colors, wheel options, interior trim choices applied to a virtual representation.
- **View modification options on the customer's actual vehicle** — when a customer's vehicle is in the system, the VR experience can apply potential modifications (body kits, wheel upgrades, paint changes) to a model of their actual vehicle.
- **Walk around virtual vehicle at life size** — full scale, full immersion.
- **Test different paint colors on their real vehicle** — a use case that's almost impossible without VR.

### 3.2 Business Value

The VR Showroom is positioned as an upsell driver. A customer waiting for their oil change can try a paint change on their car in VR; the conversion rate from VR session to paint quote is high enough to justify the hardware. Three concrete business outcomes:

- Increased upsell of accessories and modifications
- Customer engagement while waiting (turning idle waiting-room time into sales time)
- Remote sales capability — a customer doesn't need to visit the shop to evaluate a configuration

## 4. Blockchain: Service History and Smart Contracts

The blockchain layer addresses two structurally different problems: tamper-proof historical records, and automatable agreements.

### 4.1 Blockchain Service History (`/blockchain-service-history`)

Each completed service event creates an immutable blockchain entry. The fields captured per event:

- Service date and mileage
- Services performed
- Parts replaced (with part numbers)
- Technician who performed work
- Cost of service
- Hash of inspection photos

The pipeline:

```
Service Completed
         v
Data hashed (SHA-256)
         v
Transaction submitted to blockchain
         v
Block confirmed (immutable)
         v
Blockchain hash stored in SalisAuto DB
         v
Customer can verify authenticity via blockchain explorer
```

The result is a tamper-proof maintenance ledger. The downstream business value is concrete:

- **Higher resale value** — buyers trust a verified history. A used vehicle with a blockchain service record commands a measurable premium.
- **No odometer fraud possible** — mileage is recorded on-chain at each service, so odometer rollback becomes detectable.
- **Insurance documentation** — insurers get a single source of truth for accident and repair history.
- **Ownership-transfer proof** — at vehicle resale, the new owner inherits the verified history.

### 4.2 Smart Contracts (`/smart-contracts`)

Smart contracts automate four agreement types where conditions can be cleanly verified on-chain:

- **Service agreements** — auto-payment when service verified complete. The customer pre-funds a service contract, and the contract releases funds when the on-chain service record is created.
- **Warranty claims** — automatic claim processing when conditions met. If a part fails within the warranty window and the on-chain record confirms the original install, the warranty claim self-processes.
- **Fleet contracts** — automated monthly billing. Fleet customers pre-authorize a contract that bills monthly based on on-chain usage records.
- **Supplier agreements** — auto-payment on delivery confirmation. When a supplier delivery is logged on-chain, payment releases automatically.

The smart contract layer integrates with the platform's payment rails (Stripe, PayPal) to actually move the money once contract conditions trigger.

## 5. Quantum Computing Optimization

The Quantum Computing Optimization module at `/quantum-computing-optimization` is a pilot module that encodes hard combinatorial optimization problems as QUBO (Quadratic Unconstrained Binary Optimization) and dispatches them to a quantum processor for solution.

### 5.1 Problem Classes Targeted

Four problem classes have been validated:

- **Route optimization** — complex multi-stop routing for service vehicles or fleet pickups.
- **Staff scheduling** — optimal staff allocation across 100+ constraints (skills, certifications, availability, fatigue, location).
- **Parts demand forecasting** — complex supply chain optimization considering seasonality, multi-supplier lead times, and storage costs.
- **Pricing optimization** — multi-variable pricing models where service tiers, customer history, and competitive factors all enter.

### 5.2 The QUBO Pipeline

The pipeline encodes each problem as a QUBO, dispatches to a quantum annealer, decodes the solution back into the problem domain, and applies the result:

```
Define problem (e.g. fleet service routing for 50 vehicles)
         v
Encode as QUBO (binary variables + cost function)
         v
Dispatch to quantum processor
         v
Quantum annealing converges on minimum
         v
Decode binary solution back to route assignment
         v
Apply to dispatch system
```

### 5.3 Measured Gains

The reported gains for production-validated workloads:

- **Route optimization** — 35% route-efficiency improvement
- **Schedule optimization** — 42% better technician utilization
- **Compute speed** — sub-millisecond compute for the quantum stage itself (the encoding and decoding still take classical time)

These are headline numbers and the actual gain in any given tenant depends on problem size and constraint density. For small problems, classical optimization is competitive; for large problems with dense constraints, the quantum advantage opens up.

## 6. Edge Computing

The Edge Computing module at `/edge-computing` is the platform's strategy for operations that need real-time response without paying the cloud round-trip cost. Anything that runs in under 100 ms and is latency-sensitive runs at the edge.

### 6.1 Use Cases

Four headline use cases:

- **Real-time QC inspection** — camera-based component inspection at workshop speed. A camera mounted over a bay analyzes the work in real time and flags issues without waiting for a cloud upload.
- **License plate recognition (LPR)** — instantaneous customer identification at the shop entrance. The customer pulls in, the camera reads the plate, and the platform pulls up the customer's record before the customer reaches the counter.
- **OBD data processing** — local fault code analysis. OBD-II data streams into a local edge node that triages diagnostic trouble codes without needing cloud round-trips.
- **Voice command processing** — local speech recognition. Voice commands ("Log 5 liters of Castrol 5W-30 to job 347") process on-device so the technician gets sub-second confirmation.

### 6.2 Architecture

```
IoT Device -> Edge Node (local hardware) -> SalisAuto API
                       |
                 Local AI Processing
                 (no cloud round-trip)
                       |
                 Results returned in <100 ms
```

The edge node is typically a small Linux box (Intel NUC-class or NVIDIA Jetson-class for GPU-accelerated CV) deployed on-premises at the shop. It synchronizes asynchronously with the cloud SalisAuto instance for record-keeping but does not block on cloud availability for its core function.

## 7. IoT Integration via MQTT

The IoT Dashboard at `/iot-dashboard` exposes real-time monitoring of all workshop sensors. Integration is over MQTT, which is the protocol of choice for low-latency, low-bandwidth, intermittent-connection IoT scenarios.

### 7.1 Connected Sensor Types

Seven sensor types ship in the supported library:

| Sensor | Location | Measures |
|---|---|---|
| Temperature | Workshop, paint bay | Ambient temperature |
| Humidity | Body shop | Moisture (paint quality) |
| CO2 | Workshop | Air quality, ventilation |
| Oil mist | Bay exhaust | Pollution compliance |
| Noise | Workshop | OSHA compliance |
| Pressure | Air compressor | System pressure |
| Power | Charging bays | EV charging status |

### 7.2 Dashboard Features

The dashboard presents:

- **Live gauge visualizations** — speedometer-style current reading for each sensor.
- **Historical charts** — sensor reading trends over time, scrubbable.
- **Alert thresholds** — red/yellow/green status bands. Cross a threshold and the gauge turns yellow; cross the critical threshold and it turns red.
- **Automated alerts** — SMS or email dispatched when a threshold is exceeded.
- **Predictive equipment maintenance** — sensor-based equipment health. A compressor whose pressure curve is degrading over weeks gets flagged for service before it actually fails.

### 7.3 Use Case Examples

A paint bay with humidity above 70% degrades paint quality; the platform alerts the body shop manager before the day's work is compromised. A workshop with CO2 above OSHA thresholds triggers the ventilation system and notifies the safety officer. A compressor whose pressure cycle time is increasing month over month gets a scheduled maintenance recommendation before catastrophic failure.

## 8. Digital Twin Viewer

The Digital Twin Viewer at `/digital-twin-viewer` is a 3D digital replica of a vehicle that mirrors real-world sensor data.

### 8.1 What the Twin Shows

- **Real-time component health indicators** — green/yellow/red overlays on each component based on live data.
- **Sensor data overlaid on 3D model** — temperature readings on the engine, pressure readings on the brake lines, voltage on the battery.
- **Predicted failure zones** — highlighted in red or yellow based on the platform's predictive maintenance model.
- **Service history events plotted in time** — a timeline scrubber that replays the vehicle's history.

### 8.2 Interaction

The viewer supports:

- Rotate and zoom the 3D model
- Click any component → see detailed health data and history
- Timeline scrub → replay historical states (useful for diagnostic reasoning)

### 8.3 Use Case

A fleet manager looking at the digital twin of a tractor-trailer can see at a glance which trailers are approaching brake-pad wear thresholds, which tractors are showing transmission temperature anomalies, and which units have upcoming scheduled maintenance.

## 9. Drone Inspection

Drone Inspection at `/drone-inspection` automates exterior vehicle inspection through an autonomous drone that captures multi-angle photos and feeds them into AI damage detection.

### 9.1 The Drone Workflow

```
Customer Vehicle Parked
         v
Drone Dispatched
         v
Autonomous flight path around vehicle
   (front, sides, rear, roof, undercarriage)
         v
High-resolution photo capture (all angles)
         v
AI damage detection analysis
         v
Inspection report with annotated images
         v
Saved to vehicle record
```

### 9.2 Use Cases

- **Pre-service condition documentation** — record exterior condition before work begins, protecting both shop and customer from disputes about pre-existing damage.
- **Fleet inspection** — when a fleet drops off multiple vehicles, the drone can document them all in a fraction of the time a human walkaround would take.
- **Insurance damage assessment** — formal documentation suitable for insurance claims.
- **Pre-purchase inspection** — for used-vehicle sales, an objective drone-captured inspection adds credibility.

The annotated photos and the AI damage detection report attach permanently to the vehicle record, building a visual history alongside the service ledger.

## 10. Sustainable Energy Monitoring

The Sustainable Energy Monitoring module at `/sustainable-energy-monitoring` tracks the environmental footprint of the shop's operations.

### 10.1 Monitored Systems

- **Solar panels** — energy generated vs. consumed
- **EV charging bays** — power consumption per session
- **Workshop lighting** — LED efficiency tracking
- **HVAC systems** — climate control efficiency
- **Air compressors** — power draw optimization

### 10.2 Sustainability Metrics

- Carbon footprint per vehicle serviced
- Energy cost per square meter of workshop
- Renewable energy percentage
- CO2 offset tracking

For tenants pursuing sustainability certifications (LEED, ISO 14001) or marketing themselves as green operators, this surface provides the data and reports they need.

## 11. Digital Signage, Kiosk, and Mobile Device Management

Section 16 also wraps the physical device estate of the shop into a single management surface.

### 11.1 Digital Signage (`/digital-signage`)

Manages customer-facing display screens in the waiting area and workshop. Content management covers:

- Current promotions and offers
- Real-time job progress queue (so customers in the waiting room can see their car's status)
- Workshop tips and safety messages
- Entertainment content scheduling

### 11.2 Kiosk Check-In (`/kiosk-checkin`)

The self-service customer check-in terminal. Detailed coverage of the kiosk flow lives in `21_customer_experience_features.md`; from the emerging-tech perspective, the kiosk is a managed device that runs a specific app under MDM control.

### 11.3 Security Cameras (`/security-cameras`)

CCTV integration for workshop security monitoring:

- Live camera feed display
- Motion detection alerts
- Recording management
- Incident linking — a security event can be linked to a specific job card for context

### 11.4 Mobile Device Management (`/mobile-device-management`)

Central management for all devices used in the garage:

- Tablets (for technicians)
- OBD scanners
- Barcode readers
- Kiosk terminals
- Digital signage displays

MDM provides central provisioning, policy enforcement (which apps can run, which settings are locked), and inventory tracking (which device is assigned to which technician, which is in repair, which is decommissioned). For shops with dozens of devices, MDM is the only sane way to keep the fleet consistent and secure.

## 11.5 Practical Use Cases — Frontier Tech in Day-to-Day Operations

Each emerging technology module ships with at least one well-defined operational use case. The following scenarios illustrate how frontier tech plugs into the daily rhythm of a working shop.

### 11.5.1 Use Case — AR-Guided Junior Technician

A junior technician who has been on the floor for three months is assigned a brake-pad replacement on a vehicle the shop has never serviced before. Rather than pulling out the paper service manual, the technician opens the AR Repair Guide on their tablet at `/technician-portal/guides`, selects "Brake pad replacement", and points the camera at the wheel well. The system recognizes the caliper, overlays the first step ("Locate the slide pins — circled in AR"), and walks the technician through the procedure. At each step the technician confirms verbally; the AR overlay anchors the torque spec to the relevant bolt as soon as the technician's wrench enters the frame. The repair completes in approximately the same time a senior technician would take, without any procedural mistakes.

### 11.5.2 Use Case — Blockchain History at Vehicle Resale

A customer is selling their 4-year-old vehicle. They use the customer portal to generate a blockchain service history report. The report shows every service since they bought the vehicle, with on-chain hashes verifiable through a public blockchain explorer. The prospective buyer's mechanic verifies the history independently. The vehicle commands a premium over comparable vehicles whose history is paper-only or stored in a single shop's database. The shop gets a referral bonus for the buyer's first service.

### 11.5.3 Use Case — Quantum Optimization for Holiday-Season Fleet Routing

The week before Eid, a fleet customer needs every one of 40 vehicles serviced before the holiday. The platform's quantum optimizer encodes the problem — 40 vehicles, 12 available technicians, 8 bays, varying service durations, parts availability — as a QUBO. The quantum annealer returns a schedule that completes all 40 vehicles by the deadline with 42% better technician utilization than the previous (classical, heuristic) schedule produced. The fleet customer ships every vehicle on time and the shop earns a peak-season throughput record.

### 11.5.4 Use Case — IoT-Driven Compressor Maintenance

The shop's main air compressor is monitored continuously through the IoT Dashboard. Over six weeks the pressure cycle time creeps up by 12% — invisible to the eye, but the historical chart makes the trend obvious. The platform flags the compressor for preventive maintenance. A technician services the compressor (replaces a worn valve seat) during a scheduled downtime window. The compressor avoids a catastrophic failure that would have shut down all pneumatic tools mid-shift, costing the shop a half-day of revenue.

### 11.5.5 Use Case — Drone Pre-Inspection at Fleet Drop-Off

A logistics company drops off five tractor-trailer units for routine inspection. Rather than walking around each unit manually (a 15-minute process per unit), the shop's drone runs the pre-defined inspection flight path on all five units in about 20 minutes total. The drone-captured photos feed the AI damage detection model; the resulting report flags one trailer with a minor side-panel impact that the fleet driver hadn't noticed. The shop documents the pre-existing damage on the job card and the customer accepts the report at sign-off, eliminating any subsequent dispute.

### 11.5.6 Use Case — Smart Contract Settlement for a Service Subscription

A fleet customer subscribes to a monthly service package — $5,000/month for unlimited routine maintenance across their fleet. The subscription is implemented as a smart contract on the blockchain. Each completed service event triggers the contract to verify the service against the subscription terms. At month end, the contract auto-bills the customer for $5,000 from their pre-authorized account. No invoicing, no follow-up, no aging receivables. The shop spends zero administrative time on the account.

### 11.5.7 Use Case — Edge LPR at the Customer Entrance

A camera at the shop entrance runs license plate recognition on the edge node. When a returning customer's vehicle pulls in, the customer's profile pulls up on the receptionist's screen before the customer reaches the desk. The receptionist greets the customer by name, references their last service, and asks if they're here for the upcoming oil change reminder. Customer satisfaction lifts measurably; CSAT for first-contact interactions climbs 0.3 points.

### 11.5.8 Use Case — Digital Twin Health Check for a Fleet Audit

A fleet operator requests a health audit across their 50-vehicle fleet. The fleet manager opens the Digital Twin Viewer for each vehicle in turn, captures screenshots of the component health overlays, and exports a summary report. Vehicles showing yellow or red overlays are scheduled for preventive service; vehicles showing all green are cleared. The audit takes one afternoon for a fleet that would have required weeks of physical inspection.

## 11.6 Cross-Module Integration Matrix

The emerging-tech modules don't live in isolation; they integrate with core ERP flows. The integration matrix:

| Module | Integrates with | Integration point |
|---|---|---|
| AR Repair Guide | Job Cards | Step completion writes back to job card timeline |
| AR Overlay | Job Cards | Torque confirmations logged as job-card events |
| VR Showroom | Customer Profile + Sales | Configurations become quotes |
| Blockchain History | Vehicle Record + Service History | Each service event writes an on-chain hash |
| Smart Contracts | Payments + Subscriptions | Auto-billing through Stripe/PayPal rails |
| Quantum Optimization | Scheduling + Dispatch | Schedule decisions written to workshop calendar |
| Edge Computing | QC + LPR + OBD + Voice | Sub-100ms responses replace cloud round-trips |
| IoT | Equipment Maintenance + Compliance | Sensor data triggers maintenance tasks + compliance alerts |
| Digital Twin | Vehicle Health + Predictive Maintenance | 3D overlays of predictive maintenance scores |
| Drone Inspection | Vehicle Check-In + Inspection Reports | Photos and damage detection attach to vehicle record |
| Sustainable Energy | Operations Reports | Carbon footprint feeds ESG reporting |
| Digital Signage | Job Queue + Marketing | Live job status + promotional content |
| MDM | All shop-floor devices | Provisioning, policy, inventory |

## 11.7 Technical Approach Reference

Each module's technical approach is summarized in a single line per module so engineers can quickly orient before diving deeper.

| Module | Technical approach |
|---|---|
| AR Repair Guide | Computer-vision component recognition + step overlay + hand recognition + STT confirmation |
| AR Overlay | Persistent annotation anchored to detected components |
| VR Showroom | 3D model rendering + paint shader applied to detected vehicle model |
| Blockchain History | SHA-256 hash of service event + block submission to on-chain ledger |
| Smart Contracts | On-chain contracts triggered by verified service events |
| Quantum Optimization | QUBO encoding + quantum annealing + classical decoding |
| Edge Computing | Local Linux node (Intel NUC / NVIDIA Jetson class) with on-device inference |
| IoT | MQTT broker + sensor agents + threshold + alert dispatch |
| Digital Twin | 3D model + real-time sensor data overlay + predictive maintenance overlays |
| Drone Inspection | Pre-programmed flight path + multi-angle capture + AI damage detection |
| Sustainable Energy | Multi-source meter ingestion + carbon-footprint calculation |
| Digital Signage | Content management + live data overlay + scheduled playback |
| MDM | Device enrollment + policy push + inventory tracking |

## 12. NextGen Technologies (Experimental Pilots)

The NextGen Technologies surface at `/nextgen-technologies` showcases cutting-edge pilots that haven't reached production status. Current featured pilots:

- **Quantum computing optimization trials** — beyond the validated workloads in section 5, deeper experiments with quantum hardware vendors.
- **Brain-computer interface (future concept)** — exploratory work on hands-free workshop interfaces.
- **Holographic display integration** — visualizing repair guides without a screen.
- **Fully autonomous inspection drones** — beyond the drone workflow in section 9, drones that operate independently with minimal human dispatch.

These are deliberately positioned as pilots. They're useful for differentiating sales conversations and for signaling the platform's direction of travel, but they are not committed roadmap items in the same sense as the seven live modules at the top of Section 16.

## 13. Cross-References and Sources

### Cross-References

- For the AI architecture that underlies the chatbot, smart assignment, predictive maintenance, and sentiment analysis used elsewhere in the platform, see `07_ai_and_automation.md`.
- For the Quality Control workflow that Computer Vision QC plugs into, see `15_core_service_operations_workflows.md`.
- For the kiosk's role in the customer journey, see `21_customer_experience_features.md`.
- For the operational deployment of the IoT and edge hardware, see `23_operations_runbooks.md`.

### Additional content - 2026-06-15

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

## Sources

- `_ORGANIZED/ui_screens/emerging_technologies.md` (Screens 202–218)
- `_ORGANIZED/product_features/ai_automation_and_workflows.md` (quantum, voice, AI architecture)

### Audiences

- Product managers planning frontier-tech roadmaps
- Sales engineers differentiating against legacy competitors
- Investor relations and PR
- R&D and innovation leads
- Shop owners evaluating physical-device investments
0 vehicles, 12 available technicians, 8 bays, varying service durations, parts availability — as a QUBO. The quantum annealer returns a schedule that completes all 40 vehicles by the deadline with 42% better technician utilization than the previous (classical, heuristic) schedule produced. The fleet customer ships every vehicle on time and the shop earns a peak-season throughput record.

### 11.5.4 Use Case — IoT-Driven Compressor Maintenance

The shop's main air compressor is monitored continuously through the IoT Dashboard. Over six weeks the pressure cycle time creeps up by 12% — invisible to the eye, but the historical chart makes the trend obvious. The platform flags the compressor for preventive maintenance. A technician services the compressor (replaces a worn valve seat) during a scheduled downtime window. The compressor avoids a catastrophic failure that would have shut down all pneumatic tools mid-shift, costing the shop a half-day of revenue.

### 11.5.5 Use Case — Drone Pre-Inspection at Fleet Drop-Off

A logistics company drops off five tractor-trailer units for routine inspection. Rather than walking around each unit manually (a 15-minute process per unit), the shop's drone runs the pre-defined inspection flight path on all five units in about 20 minutes total. The drone-captured photos feed the AI damage detection model; the resulting report flags one trailer with a minor side-panel impact that the fleet driver hadn't noticed. The shop documents the pre-existing damage on the job card and the customer accepts the report at sign-off, eliminating any subsequent dispute.

### 11.5.6 Use Case — Smart Contract Settlement for a Service Subscription

A fleet customer subscribes to a monthly service package — $5,000/month for unlimited routine maintenance across their fleet. The subscription is implemented as a smart contract on the blockchain. Each completed service event triggers the contract to verify the service against the subscription terms. At month end, the contract auto-bills the customer for $5,000 from their pre-authorized account. No invoicing, no follow-up, no aging receivables. The shop spends zero administrative time on the account.

### 11.5.7 Use Case — Edge LPR at the Customer Entrance

A camera at the shop entrance runs license plate recognition on the edge node. When a returning customer's vehicle pulls in, the customer's profile pulls up on the receptionist's screen before the customer reaches the desk. The receptionist greets the customer by name, references their last service, and asks if they're here for the upcoming oil change reminder. Customer satisfaction lifts measurably; CSAT for first-contact interactions climbs 0.3 points.

### 11.5.8 Use Case — Digital Twin Health Check for a Fleet Audit

A fleet operator requests a health audit across their 50-vehicle fleet. The fleet manager opens the Digital Twin Viewer for each vehicle in turn, captures screenshots of the component health overlays, and exports a summary report. Vehicles showing yellow or red overlays are scheduled for preventive service; vehicles showing all green are cleared. The audit takes one afternoon for a fleet that would have required weeks of physical inspection.

## 11.6 Cross-Module Integration Matrix

The emerging-tech modules don't live in isolation; they integrate with core ERP flows. The integration matrix:

| Module | Integrates with | Integration point |
|---|---|---|
| AR Repair Guide | Job Cards | Step completion writes back to job card timeline |
| AR Overlay | Job Cards | Torque confirmations logged as job-card events |
| VR Showroom | Customer Profile + Sales | Configurations become quotes |
| Blockchain History | Vehicle Record + Service History | Each service event writes an on-chain hash |
| Smart Contracts | Payments + Subscriptions | Auto-billing through Stripe/PayPal rails |
| Quantum Optimization | Scheduling + Dispatch | Schedule decisions written to workshop calendar |
| Edge Computing | QC + LPR + OBD + Voice | Sub-100ms responses replace cloud round-trips |
| IoT | Equipment Maintenance + Compliance | Sensor data triggers maintenance tasks + compliance alerts |
| Digital Twin | Vehicle Health + Predictive Maintenance | 3D overlays of predictive maintenance scores |
| Drone Inspection | Vehicle Check-In + Inspection Reports | Photos and damage detection attach to vehicle record |
| Sustainable Energy | Operations Reports | Carbon footprint feeds ESG reporting |
| Digital Signage | Job Queue + Marketing | Live job status + promotional content |
| MDM | All shop-floor devices | Provisioning, policy, inventory |

## 11.7 Technical Approach Reference

Each module's technical approach is summarized in a single line per module so engineers can quickly orient before diving deeper.

| Module | Technical approach |
|---|---|
| AR Repair Guide | Computer-vision component recognition + step overlay + hand recognition + STT confirmation |
| AR Overlay | Persistent annotation anchored to detected components |
| VR Showroom | 3D model rendering + paint shader applied to detected vehicle model |
| Blockchain History | SHA-256 hash of service event + block submission to on-chain ledger |
| Smart Contracts | On-chain contracts triggered by verified service events |
| Quantum Optimization | QUBO encoding + quantum annealing + classical decoding |
| Edge Computing | Local Linux node (Intel NUC / NVIDIA Jetson class) with on-device inference |
| IoT | MQTT broker + sensor agents + threshold + alert dispatch |
| Digital Twin | 3D model + real-time sensor data overlay + predictive maintenance overlays |
| Drone Inspection | Pre-programmed flight path + multi-angle capture + AI damage detection |
| Sustainable Energy | Multi-source meter ingestion + carbon-footprint calculation |
| Digital Signage | Content management + live data overlay + scheduled playback |
| MDM | Device enrollment + policy push + inventory tracking |

## 12. NextGen Technologies (Experimental Pilots)

The NextGen Technologies surface at `/nextgen-technologies` showcases cutting-edge pilots that haven't reached production status. Current featured pilots:

- **Quantum computing optimization trials** — beyond the validated workloads in section 5, deeper experiments with quantum hardware vendors.
- **Brain-computer interface (future concept)** — exploratory work on hands-free workshop interfaces.
- **Holographic display integration** — visualizing repair guides without a screen.
- **Fully autonomous inspection drones** — beyond the drone workflow in section 9, drones that operate independently with minimal human dispatch.

These are deliberately positioned as pilots. They're useful for differentiating sales conversations and for signaling the platform's direction of travel, but they are not committed roadmap items in the same sense as the seven live modules at the top of Section 16.

## 13. Cross-References and Sources

### Cross-References

- For the AI architecture that underlies the chatbot, smart assignment, predictive maintenance, and sentiment analysis used elsewhere in the platform, see `07_ai_and_automation.md`.
- For the Quality Control workflow that Computer Vision QC plugs into, see `15_core_service_operations_workflows.md`.
- For the kiosk's role in the customer journey, see `21_customer_experience_features.md`.
- For the operational deployment of the IoT and edge hardware, see `23_operations_runbooks.md`.

### Sources

- `_ORGANIZED/ui_screens/emerging_technologies.md` (Screens 202–218)
- `_ORGANIZED/product_features/ai_automation_and_workflows.md` (quantum, voice, AI architecture)

### Audiences

- Product managers planning frontier-tech roadmaps
- Sales engineers differentiating against legacy competitors
- Investor relations and PR
- R&D and innovation leads
- Shop owners evaluating physical-device investments
