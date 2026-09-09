# Emerging Technology Roadmap

| | |
|---|---|
| **Audience** | Product leadership, engineering leads, investors, implementation partners scoping hardware |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_innovation_program.md](./02_innovation_program.md), `../06_Product & Module Documentation/`, `../05_Architecture & Design/`, `../09_Security & Compliance/` |

## Summary

SALIS AUTO already ships a set of "frontier" modules (IoT, AR repair guidance, VR showroom, blockchain service history, digital twin, drone inspection, edge computing) alongside pilots in quantum optimisation, smart contracts, sustainable energy, and mobile device management. This document records what exists today, what the decade roadmap says comes next (embedded finance, marketplace, vertical expansion), and the hardware reality that must be in place for any of it to work in a Saudi workshop.

## Frontier modules shipped today

| Module | Surface | What it does |
|---|---|---|
| IoT dashboard | MQTT-fed gauges | Temperature, humidity, CO2, oil mist, noise, pressure, EV-charge power; red, yellow, green thresholds; SMS and email alerts |
| AR repair guides and overlay | Technician portal | Camera recognises engine-bay components; step-by-step overlays; torque specs, wire colours, part locations, clearances, safety warnings for hot surfaces and high-voltage zones |
| VR showroom | Sales | Browse and configure models in 3D; test paint colours on the customer's own vehicle; remote sales |
| Blockchain service history | Vehicle record | Each service event hashed with SHA-256 and anchored as an immutable block; fields include date, mileage, services, parts with numbers, technician, cost, inspection photo hash |
| Smart contracts | Finance | Service agreements, warranty claims, fleet monthly billing, supplier auto-payment on delivery |
| Digital twin viewer | Vehicle record | 3D replica with component health, predicted failure zones, scrubbing timeline |
| Drone inspection | Intake | Autonomous flight path around front, sides, rear, roof, undercarriage feeding AI damage detection |
| Edge computing | Workshop | Local AI with sub-100 ms response: real-time QC inspection, plate recognition for customer identification, OBD fault analysis, voice commands |
| Mobile device management | Admin | Central control of tablets, OBD scanners, barcode readers, kiosks, signage |
| Digital signage | Lobby and workshop | Promotions, live job queue, safety messages |
| Sustainable energy monitoring | Facilities | Solar generation, EV-charge consumption, LED and HVAC efficiency, carbon per vehicle |
| Quantum optimisation (pilot) | Planning | Problems encoded as QUBO: routing, staff scheduling with 100+ constraints, parts demand forecasting, multi-variable pricing; reported gains of 35% route efficiency and 42% technician utilisation in trials |

AR guide coverage today: oil and filter change, brake pads, air filter, battery, spark plugs, timing belt on selected vehicles. Emerging Technologies is gated to the PRO plan and above; AR repair guide, OBD diagnostics, and smart contracts require ENTERPRISE.

## AI and data layer

- Models: OpenAI GPT-4o and GPT-5 with custom machine learning; assistant, chatbot, predictive maintenance, smart scheduling, dynamic pricing, computer-vision QC, retrieval-augmented staff assistant.
- Governance: AI Governance framework v2.0.0 with a mandatory human-approval workflow for consequential recommendations, SDAIA ethics alignment, and a 5% weekly manual review of recommendations by senior technicians.
- Decade view: every job card in the Kingdom is a data point; by Year 5 publish anonymised aftermarket industry reports; by Year 7 sell aggregated benchmarks to insurers, OEMs, and distributors (opt-in, anonymised).

## Roadmap by horizon

| Horizon | Theme | Milestones (from the decade roadmap) |
|---|---|---|
| Now to month 24 | Platform depth | Technician PWA, multi-branch consolidation, public REST API beta, parts marketplace beta with five distributors, first insurance partnership, ISO 27001 stage 1 |
| Months 24 to 36 | Cross-border and financial layer | UAE and Bahrain entities, insurance routing live, parts financing pilot, fleet APIs in production, 60 multi-branch chains |
| Months 36 to 60 | GCC default | Kuwait, Oman, Qatar entry; 12 insurer integrations; 25 distributors on the marketplace; working-capital pilot; SOC 2 Type II; embedded finance as meaningful revenue |
| Months 60 to 84 | Vertical expansion | Tyre shops, body shops, EV-service centres on the same compliance spine; financial services 25 to 35% of revenue by Year 10 |
| Months 84 to 120 | Consolidation and IPO candidacy | Tuck-in acquisitions, pre-IPO discipline, Tadawul or DIFC dual track |

Native iOS and Android apps are planned alongside the PWA. Telematics integration and OEM data licensing have their own plans in the project plan library.

## Vehicle technology shifts to plan for

| Shift | Product implication |
|---|---|
| Electric and hybrid vehicles | High-voltage safety warnings in AR overlays; EV-charge power on the IoT dashboard; EV-service vertical in Year 6 |
| Connected vehicles and OBD | Edge OBD fault analysis; telematics strategy; predictive maintenance fed by live data |
| ADAS calibration | Equipment calibration linkage in the hardware playbook `[to confirm]` |
| Saudi heat and dust | Failure-pattern models tuned to battery, AC, hose, and filter wear |

## Hardware reality check

The hardware theme exists because browser-first does not mean preparation-free. Recurring onboarding failures in 2024 and 2025 came from under-specified advisor PCs, unreliable WiFi in bays, and jammed receipt printers, not from the software. Five hardware domains are documented: workstations, network, mobile device management, KSA vendor recommendations, and POS integration, plus an IoT sensor catalogue and equipment calibration links. The playbook is refreshed semi-annually and attached to every SLA.

Minimum practice for any frontier module rollout:

1. Confirm workstation and tablet specifications against the hardware playbook.
2. Confirm bay WiFi coverage with a site survey before AR or IoT go live.
3. Enrol every device in mobile device management.
4. Buy Mada-certified POS terminals and supported barcode scanners from the vendor list.
5. Plan lifecycle refresh and e-waste disposal at purchase time.

## What the company will not do

The ten-year vision lists explicit exclusions: not an insurer, not a parts distributor, not a hardware company, no dealer DMS for franchise networks, no consumer-direct car-service app, no crypto-native settlement, no unrelated verticals. Emerging-technology bets are evaluated against this list first.

## Open items

- Confirm which frontier modules run on live data versus representative sample data in the current build.
- Confirm the quantum pilot's measured results in a production tenant.
- Confirm the native mobile app timeline.
- Confirm ADAS calibration coverage in the hardware playbook.
