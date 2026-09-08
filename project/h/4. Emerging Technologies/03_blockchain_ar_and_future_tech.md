# Blockchain, AR, and Future Technology

| | |
|---|---|
| **Audience** | Business owners, technicians and lead technicians, sales engineers, product and innovation leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_ai_and_machine_learning.md`, `02_iot_obd_telematics_and_computer_vision.md`, `../10. Future Trends/02_how_the_roadmap_responds.md`, `../2. Core Functionalities/02_customers_vehicles_and_crm.md` |

## Summary

The Emerging Technologies group in the navigation holds modules that go beyond conventional garage software: an immutable service ledger on a blockchain, smart contracts that pay themselves, augmented and virtual reality for technicians and customers, a digital twin of the vehicle, drone inspection, quantum-inspired optimisation, and a NextGen surface for experimental pilots. This document explains what each does, what value it delivers today, and how the pilots are governed. Blockchain and smart contracts require the ENTERPRISE plan; the rest require PRO.

## Blockchain service history

Blockchain Service History at `/blockchain-service-history` gives every vehicle a tamper-proof maintenance ledger.

1. A service is completed on a job card.
2. The record is hashed with SHA-256.
3. The hash is submitted as a transaction and confirmed as an immutable block.
4. The block hash is stored in the SALIS AUTO database against the vehicle.
5. The customer or a third party verifies the chain through a blockchain explorer.

| Recorded field | Why it matters |
|---|---|
| Service date and mileage | Odometer fraud becomes impossible because mileage is fixed at each event |
| Services performed and parts replaced with part numbers | Buyers and insurers see exactly what was done |
| Technician and cost | Accountability and warranty evidence |
| Inspection photo hash | Photos cannot be swapped after the fact |

The value shows up at resale, where a verified history supports a higher price, in insurance claims, where insurers get a single source of truth, and at ownership transfer, where the chain proves provenance. The security brief also lists blockchain-backed audit as an option for payment records and warranty claims.

## Smart contracts

Smart Contracts at `/smart-contracts` automate four agreement types.

| Agreement | Trigger | Action |
|---|---|---|
| Service agreement | Service verified complete | Payment released |
| Warranty claim | Conditions met | Claim processed automatically |
| Fleet contract | Month end | Monthly billing issued |
| Supplier agreement | Delivery confirmed | Supplier paid |

The product roadmap plan explicitly excludes crypto-native settlement, so these contracts automate business rules and record outcomes on the ledger rather than moving cryptocurrency.

## Augmented reality for technicians

AR Repair Guide at `/ar-repair-guide` (also reachable from the technician portal guides area) overlays repair steps on the engine bay through a device camera. Computer vision recognises components, the step is highlighted in place, hand recognition guides tool placement, and a voice confirmation advances to the next step. The guide library covers oil and filter change, brake pad replacement, air filter, battery, spark plug, and timing belt on selected vehicles. AR Overlay at `/ar-overlay` adds persistent cues during work: torque specifications anchored to fasteners, wire colours on harnesses, arrow-anchored part locations, clearance guides, and safety warnings for hot surfaces and high-voltage zones on hybrids and EVs. AI repair-guide generation requires ENTERPRISE. Interactive 3D Parts at `/interactive-3d-parts` lets staff and customers explore exploded views.

## Virtual reality and the showroom

VR Showroom at `/vr-showroom` lets customers browse and configure vehicle models in 3D, preview paint colours on their own car, and supports remote sales. It is most relevant to dealers and body shops; independent garages rarely need it.

## Digital twin and drone inspection

Digital Twin Viewer at `/digital-twin-viewer` renders a 3D replica of the vehicle with real-time component health, predicted failure zones from the predictive models, and a timeline that can be scrubbed backwards through the service history. Drone Inspection at `/drone-inspection` flies an autonomous path around a parked vehicle (front, sides, rear, roof, undercarriage), captures high-resolution photos, feeds the damage-detection model, and annotates the report onto the vehicle record. Both depend on external providers being configured; the app shows no secrets.

## Quantum-inspired optimisation

Quantum Computing Optimization at `/quantum-computing-optimization` encodes scheduling and routing problems as QUBO formulations, dispatches them to a quantum processor or simulator, and applies the decoded solution. Targets are route optimisation for mobile service, staff scheduling with 100 or more constraints, parts demand forecasting, and multi-variable pricing. Reported gains are a 35% route-efficiency improvement and 42% better technician utilisation at sub-millisecond compute. Readers should treat these as pilot figures.

## NextGen Technologies and pilots

NextGen Technologies at `/nextgen-technologies` is an aggregate view of experimental capabilities: neural diagnostics and training sessions, vision QC, natural-language service requests, and reinforcement-learning parts optimisation. The brief also lists quantum trials, brain-computer interface, holographic display, and autonomous inspection drones as tracked pilots. The Emerging Technologies hub at `/emerging-technologies` is the entry point for the whole group.

## What is real today versus roadmap

| Module | Status in sources |
|---|---|
| Blockchain service history, smart contracts | Live UI, ENTERPRISE plan, needs blockchain provider configured |
| AR repair guide and overlay, 3D parts | Live UI, PRO plan, guide generation needs ENTERPRISE and AI key |
| VR showroom, digital twin, drone inspection | Live UI, PRO plan, needs external providers |
| Quantum optimisation | Live UI with reported pilot gains |
| NextGen pilots | Experimental, tracked for evaluation |

The product roadmap plan written at planning time kept VR and AR overlay and blockchain provenance on the innovation backlog, and the shipped product has since delivered UI surfaces for them. The handbook reports the shipped state and notes that external provider configuration decides whether each feature does real work in a given deployment.

## Governance of pilots

- Every feature must state a metric and a kill criterion, per the roadmap principles.
- Pilots run behind plan gating and feature toggles so a tenant can opt in.
- Vehicle and customer data used by pilots stay under PDPL consent rules.
- Results are reviewed quarterly and features without lift are sunset.

## Open items

- Which blockchain network or provider is used for the service ledger `[to confirm]`.
- Drone and VR provider partnerships in Saudi Arabia `[to confirm]`.
- Whether the quantum module runs on a real quantum processor or a classical simulator `[to confirm]`.
