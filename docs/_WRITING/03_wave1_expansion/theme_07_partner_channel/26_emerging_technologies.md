# Emerging Technologies

_Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_07_partner_channel`. Source: `_ORGANIZED/overview/emerging_technologies_v7.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/emerging_technologies_v3.md`. This expansion takes the source content and develops the Theme 03 Devops Engineering angle in depth._ SalisAuto's Emerging Technologies surface — Screens 202 through 218, mapped under Section 16 in the workflow-based navigation — positions the platform as a frontier ERP rather than a pure feature ERP. Seven live frontier modules ship today (IoT Dashboard, AR Repair Guide, VR Showroom, Blockchain Service History, Digital Twin Viewer, Drone Inspection, Edge Computing) and four pilot modules (Quantum Computing Optimization, Smart Contracts, Sustainable Energy Monitoring, Mobile Device Management) extend the surface into experimental territory. These are not roadmap candy: every module ships with a working UI surface, named routes, measurable use cases, and concrete integration points into core ERP flows (job cards, inventory, QC, customer history). Th

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/emerging_technologies_v7.md` as material that belongs in theme `theme_07_partner_channel` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

Blockchain Service History at `/blockchain-service-history` hashes each completed service event (SHA-256) and submits it as an immutable block. Quantum Computing Optimization at `/quantum-computing-optimization` encodes routing and scheduling problems as QUBO and dispatches them to a quantum processor, re Augmented Reality: Repair Guides and Overlay 3. Virtual Reality: VR Showroom 4. Blockchain: Service History and Smart Contracts 5.

## Connection to the parent theme

Quantum Computing Optimization 6. IoT Integration via MQTT 8. Digital Twin Viewer 9. Drone Inspection 10.

## Differences from existing wave-1 expansions

Sustainable Energy Monitoring 11. Digital Signage, Kiosk, and Mobile Device Management 12. NextGen Technologies (Experimental Pilots) 13. Cross-References and Sources The Emerging Technologies hub at `/emerging-technologies` is the entry point into all the frontier modules.

## Open questions raised

It surfaces a status indicator next to each technology so a manager can tell at a glance which capabilities are live in their tenant. ``` +------------------------------------------------------+ | EMERGING TECHNOLOGIES | |------------------------------------------------------| | Technology Status Use Case | |------------------------------------------------------| | IoT Dashboard Live Workshop sensors | | AR Repair Guide Live Technician aid | | VR Showroom Live Customer experience | | Blockchain Records Live Service history | | Digital Twin Live Vehicle monitoring | | Drone Inspection Live Exterior assessment | | Edge Computing Live Local AI processing | +------------------------------------------------------+ | -> /nextgen-technologies (pilots and experiments) | +------------------------------------------------------+ ``` Section 16 also exposes parallel hardware-management surfaces — Digital Signage, Kiosk Check-In, Security Cameras, Mobile Device Management — and the sustainability surface for energy monitoring. The AR layer is the most directly operational of the emerging technologies: technicians actively use it on the shop floor. Two screens cover it.

## Recommended next steps

The AR Repair Guide screen — also routable as `/ar-repair-guide` — turns a phone camera into a guided repair assistant. The technician points the device at the engine bay, the computer-vision system recognizes the components in view, and the screen overlays the next step of the repair on the live camera feed. The flow: ``` Technician points device camera at engine bay v Computer vision recognizes components v Repair steps overlaid in real-time: "Step 3: Locate the oil drain plug (highlighted in AR)" "Apply 25 Nm torque <->" v Hand recognition guides hand placement "Place wrench here -> turn counterclockwise" v Voice confirmation "Step 3 complete, moving to step 4" ``` The current AR guide library covers six common procedures: - Oil and filter change (all makes/models) - Brake pad replacement - Air filter replacement - Battery replacement - Spark plug replacement - Timing belt (selected vehicles) The selection criterion for the launch library was frequency: these are the six procedures that account for the largest share of routine technician work. Specialty repairs (transmission, suspension rebuild, EV-specific work) are on the roadmap.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_07_partner_channel` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/emerging_technologies_v7.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_07_partner_channel/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_07_partner_channel/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
