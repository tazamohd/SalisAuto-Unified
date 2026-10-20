# Emerging Technologies

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/emerging_technologies_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 03 Devops Engineering angle in depth._

## Executive summary

SalisAuto's Emerging Technologies surface — Screens 202 through 218, mapped under Section 16 in the workflow-based navigation — positions the platform as a frontier ERP rather than a pure feature ERP. Seven live frontier modules ship today (IoT Dashboard, AR Repair Guide, VR Showroom, Blockchain Service History, Digital Twin Viewer, Drone Inspection, Edge Computing) and four pilot modules (Quantum Computing Optimization, Smart Contracts, Sustainable Energy Monitoring, Mobile Device Management) extend the surface into experimental territory. These are not roadmap candy: every module ships with a working UI surface, named routes, measurable use cases, and concrete integration points into core ERP flows (job cards, inventory, QC, customer history). The AR Repair Guide at `/technician-portal/guides` overlays repair steps on the engine bay through computer-vision component recognition. Blockchain Service History at `/blockchain-service-history` hashes each completed service event (SHA-256) and submits it as an immutable block. Quantum Computing Optimization at `/quantum-computing-optimization` encodes routing and scheduling problems as QUBO and dispatches them to a quantum processor, re

## 1. Theme 03 Devops Engineering - regulatory and policy context

Augmented Reality: Repair Guides and Overlay 3. Virtual Reality: VR Showroom 4. Blockchain: Service History and Smart Contracts 5. Quantum Computing Optimization 6.

## 2. Source-document key facts

IoT Integration via MQTT 8. Digital Twin Viewer 9. Drone Inspection 10. Sustainable Energy Monitoring 11.

## 3. Technical surface area

Digital Signage, Kiosk, and Mobile Device Management 12. NextGen Technologies (Experimental Pilots) 13. Cross-References and Sources The Emerging Technologies hub at `/emerging-technologies` is the entry point into all the frontier modules. It surfaces a status indicator next to each technology so a manager can tell at a glance which capabilities are live in their tenant.

## 4. Operational workflows

``` +------------------------------------------------------+ | EMERGING TECHNOLOGIES | |------------------------------------------------------| | Technology Status Use Case | |------------------------------------------------------| | IoT Dashboard Live Workshop sensors | | AR Repair Guide Live Technician aid | | VR Showroom Live Customer experience | | Blockchain Records Live Service history | | Digital Twin Live Vehicle monitoring | | Drone Inspection Live Exterior assessment | | Edge Computing Live Local AI processing | +------------------------------------------------------+ | -> /nextgen-technologies (pilots and experiments) | +------------------------------------------------------+ ``` Section 16 also exposes parallel hardware-management surfaces — Digital Signage, Kiosk Check-In, Security Cameras, Mobile Device Management — and the sustainability surface for energy monitoring. The AR layer is the most directly operational of the emerging technologies: technicians actively use it on the shop floor. Two screens cover it. The AR Repair Guide screen — also routable as `/ar-repair-guide` — turns a phone camera into a guided repair assistant.

## 5. Compliance and audit posture

The technician points the device at the engine bay, the computer-vision system recognizes the components in view, and the screen overlays the next step of the repair on the live camera feed. The flow: ``` Technician points device camera at engine bay v Computer vision recognizes components v Repair steps overlaid in real-time: "Step 3: Locate the oil drain plug (highlighted in AR)" "Apply 25 Nm torque <->" v Hand recognition guides hand placement "Place wrench here -> turn counterclockwise" v Voice confirmation "Step 3 complete, moving to step 4" ``` The current AR guide library covers six common procedures: - Oil and filter change (all makes/models) - Brake pad replacement - Air filter replacement - Battery replacement - Spark plug replacement - Timing belt (selected vehicles) The selection criterion for the launch library was frequency: these are the six procedures that account for the largest share of routine technician work. Specialty repairs (transmission, suspension rebuild, EV-specific work) are on the roadmap. While the Repair Guide is step-by-step instruction, the AR Overlay is live visual annotation during active repairs.

## 6. Risk and exposure analysis

It is intended for technicians who already know what they're doing but want persistent visual cues anchored to the physical components in front of them: - **Torque specifications** — overlaid on fasteners. A technician about to torque a bolt sees the spec value next to the bolt without consulting the manual. - **Wire colors** — electrical harness identification. Critical for hybrids and EVs where mis-identifying a wire can be dangerous.

## 7. Stakeholder map

- **Part locations** — "Coolant temperature sensor is HERE" with an arrow pointing to the actual component on the engine. - **Clearances** — measurement guides for assembly. When seating a head gasket or aligning a transmission, the overlay shows required clearances. - **Safety warnings** — highlights hot surfaces, high-voltage zones (orange high-voltage cabling on hybrids/EVs).

## 8. Implementation checklist

The AR stack uses computer vision component recognition trained on common engine bays plus a hand-recognition layer for the guided steps. The current production model runs on the technician's device (phone or tablet) using the Edge Computing layer (section 6) to keep latency under 100 ms — high enough latency would make the AR feel laggy and unusable in practice. The VR Showroom at `/vr-showroom` is the customer-engagement frontier. It lets a customer browse and configure vehicle models in 3D and visualize modifications on their actual vehicle.

## 9. KPIs and observability

- **Browse vehicle models in 3D** — walk around any model in the catalog at life size. - **Configure color, trim, options virtually** — see paint colors, wheel options, interior trim choices applied to a virtual representation. - **View modification options on the customer's actual vehicle** — when a customer's vehicle is in the system, the VR experience can apply potential modifications (body kits, wheel upgrades, paint changes) to a model of their actual vehicle. - **Walk around virtual vehicle at life size** — full scale, full immersion.

## 10. Roadmap and open questions

- **Test different paint colors on their real vehicle** — a use case that's almost impossible without VR. The VR Showroom is positioned as an upsell driver. A customer waiting for their oil change can try a paint change on their car in VR; the conversion rate from VR session to paint quote is high enough to justify the hardware. Three concrete business outcomes: - Increased upsell of accessories and modifications - Customer engagement while waiting (turning idle waiting-room time into sales time) - Remote sales capability — a customer doesn't need to visit the shop to evaluate a configuration The blockchain layer addresses two structurally different problems: tamper-proof historical records, and automatable agreements.

## Practical use cases

1. **Theme 03 Devops Engineering compliance review** - Use this expansion to brief auditors and regulators on the Emerging Technologies surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Emerging Technologies module's Theme 03 Devops Engineering angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Emerging Technologies architecture from a Theme 03 Devops Engineering lens.

## Related topics

- Brief and full-topic counterparts for `Emerging Technologies` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_03_devops_engineering`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/`.

## Sources

- `_ORGANIZED/overview/emerging_technologies_v3.md`

## Audiences

- Compliance officers and theme 03 devops engineering subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
