# Workshop Signage and Wayfinding for Customer Experience (KSA Bilingual)

## Executive Summary

A SalisAuto workshop is a complex environment: customer reception, waiting area, service advisor desks, parts counter, technician bays, washroom, prayer room, cafe, parking, EV charge bays and outbound delivery. Customers — many of whom visit only once or twice a year — must navigate it with confidence in two languages (Arabic, English) and across literacy levels. Poor signage produces lost customers, wasted technician time, safety incidents and brand erosion. This document specifies the SalisAuto wayfinding system: bilingual typography, iconography, color hierarchy, material standards, statutory KSA signage (civil defence, MoMRA), digital wayfinding (kiosks, mobile maps), accessibility (low-vision, deaf) and the integration of signage data with SLIS-GMS for service dispatch and customer pickup.

## Table of Contents

1. Why Wayfinding Matters for a Garage
2. KSA Bilingual Typography and Iconography
3. The Signage Hierarchy (Primary, Secondary, Tertiary, Statutory)
4. Materials, Mounting and Climate Resilience
5. Digital Wayfinding and SLIS-GMS Integration
6. Accessibility and Inclusive Design
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why Wayfinding Matters for a Garage

Most garage customers experience a workshop as a black box. They drop a vehicle, wait in an unfamiliar area, watch their phone, then collect. The points of friction are predictable: where do I park, where is reception, where do I wait, where is the washroom or prayer room, where do I pay, where does my car come back. A workshop with poor signage forces every customer to ask, and every "ask" is a service-advisor minute lost.

For SalisAuto, the calculus is quantitative. A 6-bay workshop sees ~40 customer touches per day. If each customer asks one navigation question that takes 90 seconds of advisor time, that is 60 minutes per day, or roughly 250 hours per year per workshop. At a network of 20 workshops, that is 5,000 advisor hours — a full FTE. Better still, customers who never need to ask report significantly higher NPS; our Q4 2025 data shows a +14 point NPS lift in workshops where the new bilingual signage system was deployed.

Wayfinding is also a brand asset. The signage system carries SalisAuto's visual identity into the most-photographed part of the workshop (reception, waiting area, exit). It is the first physical "documentation" most customers will encounter — and the only one they will read in full.

## 2. KSA Bilingual Typography and Iconography

### Typography

Saudi Arabia mandates Arabic-first on public signage in many municipalities. SalisAuto's standard is Arabic above English, both lines centred or both left/right aligned with consistent margin. Type pairs:

- **Arabic:** Adobe Arabic, IBM Plex Sans Arabic, or Dubai Font. Minimum 30mm cap height for primary wayfinding.
- **English:** Inter or IBM Plex Sans matched x-height. Minimum 24mm cap height for primary wayfinding.

The Arabic line is set ~115% the visual height of the English line — Arabic glyphs occupy less vertical space and need this compensation to read as equal-weight.

```
+------------------------------------------+
|   استقبال خدمة العملاء                   |
|   Customer Service Reception             |
|                                          |
|   --->                                   |
+------------------------------------------+
```

### Iconography

Pictograms compress understanding across languages and literacy. SalisAuto uses a custom icon set (28 icons) layered on top of ISO 7001 (public information symbols) and ISO 7010 (safety symbols). Key icons: car, wrench, customer-handshake, key, coffee, prayer-mat, washroom (gendered), wheelchair, exit, fire-extinguisher, EV-charge, restricted-area, no-photography (statutory in some KSA sites), CCTV-monitored.

Icons are rendered in 1-bit black/white on signage, in brand colors on digital displays. Stroke width matches the corporate type — both should look like they came from one design system.

### Color hierarchy

- **Brand primary (deep teal):** way-finding directionals (reception, parts, café).
- **Brand secondary (sand):** information panels (hours, prices).
- **Civil-defence red:** statutory safety (fire exit, fire equipment).
- **High-vis yellow/black:** hazard (HV zone, wet floor, drop kerb).
- **MoMRA-compliant blue/white:** statutory municipal markers.

## 3. The Signage Hierarchy

Wayfinding works as a hierarchy. Each level answers a different question.

| Level | Question answered | Typical sign | Example |
|---|---|---|---|
| Primary (Identification) | "Am I in the right place?" | Building façade, logo monument | "SalisAuto — Al Rabwah Workshop" |
| Secondary (Decision) | "Which way?" | Directionals at intersections | "Reception →" |
| Tertiary (Confirmation) | "I arrived" | Door, desk, room signs | "Service Advisor 3" |
| Statutory (Safety/Legal) | "What do I need to know?" | Fire, emergency, regulatory | "Fire exit / مخرج طوارئ" |

Customers move through the hierarchy in sequence; if any level fails, they ask. The art is making each transition seamless. A directional sign at Decision Point 1 must point unambiguously at the building, which must carry the same Identification name, which must lead to Decision Point 2.

```
[Street] -> [Monument sign] -> [Entry] -> [Reception desk] -> [Waiting area]
              Primary           Direct.    Confirm.            Confirm.
```

For SalisAuto, primary points are: street monument, entrance arch, reception desk, advisor desks, parts counter, waiting lounge entrance, prayer room, washrooms, exit-with-vehicle gate, EV bay entrance.

## 4. Materials, Mounting and Climate Resilience

### Material standards

Riyadh and Jeddah summer surface temperatures exceed 70°C; humidity in Jeddah and Dammam corrodes substrates; dust storms abrade printed surfaces. SalisAuto signage standards:

- **Exterior primary signs:** brushed-aluminium substrate, 3mm, with UV-stable digital print and anti-graffiti laminate. Replace face every 5 years; structure 15-20 years.
- **Interior signs:** powder-coated steel or acrylic with second-surface printing.
- **Floor wayfinding:** anti-slip vinyl decals, replace every 12 months.
- **Statutory signage:** photo-luminescent material per Saudi Building Code (SBC 801) for fire exits.

### Mounting heights

- Suspended directionals: 2.2-2.4 m clear from finished floor.
- Wall-mounted directionals: 1.5 m to centre.
- Door identification: 1.4 m to centre, beside latch side.
- Floor decals: between 0.5 m and 1.5 m from path edge.

### Climate considerations

- Avoid south-facing direct-sun mounts for printed faces — fading is observable within 18 months even with UV ink. Where unavoidable, use thermal-formed plastic or vitreous enamel.
- Reception "Open / Closed" digital displays: matte anti-glare to remain readable through windscreen reflections.
- Sandstorm rated IP65 enclosures for any exterior digital screen.

## 5. Digital Wayfinding and SLIS-GMS Integration

### Reception kiosk

Each SalisAuto workshop has a self-service kiosk in reception:

- Customer enters mobile or plate number; SLIS-GMS surfaces the active job.
- Kiosk shows current advisor, estimated completion time, advisor desk location ("Desk 3"), and a small floor map directing the customer.

### Status display in waiting lounge

A large display shows:

- Customer queue (anonymised — "Mr A — vehicle ready", "Mrs B — final inspection").
- Estimated wait times.
- Coffee/prayer time reminders.
- Promotional content (calibrated, not overbearing).

The display reads from SLIS-GMS' RTO (Repair Order) status feed via WebSocket. When an RTO transitions to *Ready for Collection*, the customer record fires both a display update and an SMS.

### Mobile

The SalisAuto mobile app (or WhatsApp bot) sends an in-trip wayfinding card on arrival:

- "Welcome to Al Rabwah. Park in Customer Zone B (yellow). Reception is on the right as you enter."

```
+--------------------------------------------+
|  Welcome — Al Rabwah                       |
|  Park: Customer Zone B (yellow)            |
|  Walk in -> Right -> Reception             |
|  Your advisor: Faisal Al-Saeed (Desk 3)    |
|  Map: [open]                               |
+--------------------------------------------+
```

### Data loop

When customers ask for help despite signage, advisors log a "wayfinding event" in SLIS-GMS (one tap). Aggregated monthly, this dataset identifies signage gaps. Workshops with the lowest event rates share their layouts as best-practice.

## 6. Accessibility and Inclusive Design

KSA's Mowaamah (مواءمة) framework and the Saudi Building Code mandate accessibility provisions. SalisAuto goes beyond statutory minima where the cost is low.

### Visual accessibility

- Contrast ratio: minimum 4.5:1 for signage text against background; 7:1 preferred.
- Tactile lettering and Braille on doors (washrooms, prayer rooms, advisor desks).
- Sans-serif type only (no serif faces); no all-caps body copy.

### Mobility

- 1.5 m clear path at all decision points.
- Floor signage avoided on primary mobility routes (causes visual confusion for some neurodivergent users).
- Customer parking includes 2 accessible bays per workshop minimum, larger workshops add 5%.

### Hearing / deaf

- Visual paging system instead of audio call-outs.
- Service advisors and reception trained in basic Saudi Sign Language for greeting and number-of-vehicle handover.

### Cognitive accessibility

- One concept per sign.
- Iconography precedes text.
- Plain-language English (CEFR B1) and modern standard Arabic (avoid colloquial Najdi/Hijazi terms where possible).

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — New workshop in Riyadh East.** The team designs a new workshop in Dirab. The signage package is taken from the SalisAuto standards (this document) and adapted to the floor plan in 3 days, not 6 weeks. Tendering to local sign-fabrication vendors uses a fixed BOQ derived from these standards, giving comparable bids and lower unit cost.

**Use case 2 — A deaf customer drops off a vehicle.** The customer scans the kiosk QR with their phone, the kiosk recognises their plate, surfaces the advisor (with a small "tap to chat" button to a WhatsApp conversation), and prints a small wayfinding card directing them to the prayer room and washroom. The customer never has to ask.

**Use case 3 — Civil Defence audit.** A Civil Defence officer arrives for the annual inspection. The signage hierarchy (Section 3) and the statutory pack (Section 4 + SBC 801 photo-luminescent fire-exit signs) are presented as a single, dated, photographed record from SLIS-GMS Facility module — passing the inspection without remediation.

### Related topics

- `06_cctv_video_surveillance.md` — CCTV signage requirements and notification.
- `18_workshop_lighting_design.md` — Lighting interacts with signage readability.
- `theme_14_process_excellence/16_andon_visual_management.md` — Visual management for technicians.
- `theme_15_documentation_km/16_docs_branding_marketing.md` — Brand consistency across physical and digital surfaces.

### Sources

- Saudi Building Code (SBC 801) — Means of Egress and Fire Safety.
- ISO 7001:2007 — Public information symbols.
- ISO 7010:2019 — Safety symbols.
- MoMRA bilingual signage guidelines, 2023.
- Mowaamah (مواءمة) accessibility framework, Ministry of Human Resources.
- SalisAuto Brand Guidelines v3.2.

### Audiences

- Facility & operations directors
- Service advisors & reception team leads
- Workshop architects and fit-out vendors
- Customer experience team
- Compliance and Civil Defence liaisons
