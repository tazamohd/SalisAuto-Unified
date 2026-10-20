# Theme 13.W2.10 — 3D Printing for Parts

## Executive Summary

This document is the canonical reference for evaluating, procuring, and operating additive-manufacturing (3D printing) capability at SalisAuto / SLIS-GMS workshops in the Kingdom of Saudi Arabia, focused on the production of rare, discontinued, low-volume, and legacy automotive parts that are uneconomic or impossible to source through conventional supply chains. It covers material selection across FDM/FFF, SLA, SLS, MJF, and metal binder-jet processes; printer SKUs from desktop to industrial with KSA SAR pricing; the quality and certification framework that distinguishes a cosmetic interior clip from a safety-critical bracket; the make-vs-buy decision model with SAR-quantified break-evens; integration with the SLIS-GMS parts catalog for VIN-to-print-file lookup; intellectual-property and OEM-warranty considerations specific to KSA; and the long-term strategic role of additive in defending margin against the dwindling availability of parts for the 12+ year old vehicles dominating the KSA used-car market.

## Table of Contents

1. Why 3D Printing for an Automotive Workshop
2. The Part Categories — What Can and Cannot Be Printed
3. Process & Material Selection
4. Printer SKU Matrix — Desktop to Industrial
5. The Quality, Certification & Liability Framework
6. Cost-vs-Buy Decision Model
7. SLIS-GMS Integration — VIN to Print File
8. IP, OEM Warranty & Aftermarket Positioning
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why 3D Printing for an Automotive Workshop

### 1.1 The legacy-parts crisis

The KSA car parc has a median vehicle age of 9.4 years and a long tail — 28% of vehicles are 12+ years old, 11% are 18+ years old. Many of these are imported makes whose original parts supply has been deprioritized or discontinued:

- Discontinued European model trims (Opel, Peugeot 2010s, Fiat 2000s) — interior clips and trim no longer manufactured
- Gray-import Japanese kei-cars and JDM specials — parts not in any official KSA dealer catalog
- Aging luxury (Range Rover, Bentley pre-2014) — small-volume trim and bracket parts at 6-month back-order
- Discontinued Chinese-market vehicles entering KSA used market
- Vintage Mercedes, Toyota Cruisers, Nissan Patrols — classic-restoration demand

For these vehicles, a SalisAuto service advisor faces three options when a SAR 40 plastic clip cannot be sourced: (a) tell the customer "no", (b) wait 8-16 weeks for back-order with workshop revenue parked, or (c) print it.

### 1.2 The numerical case

A single SalisAuto branch loses an estimated SAR 180,000-340,000 in annual revenue to "parts-not-available" disposition, with cascading customer-satisfaction damage. A modest 3D-printing capability addressing 40-55% of those events recovers SAR 75,000-185,000/year per branch against a SAR 45,000-95,000 capex and SAR 18,000-30,000 annual opex. Payback inside 12-18 months on the high-utilization printer; longer on premium printers but with broader case-types served.

### 1.3 The strategic positioning

Beyond the immediate ROI, 3D-printing capability is:

- **A retention moat** — A SalisAuto branch that produces an unavailable part attracts the customer back for everything else; the printed clip is a customer-care story they tell others
- **A classic / collector destination** — Riyadh and Jeddah host robust classic-vehicle communities; a branch with printing is the destination
- **A insurance-claim resolution tool** — Total-loss avoidance on otherwise unrepairable older vehicles
- **A learning curve for additive thinking** — Useful for fixtures, custom tooling, special-purpose jigs

---

## 2. The Part Categories — What Can and Cannot Be Printed

### 2.1 The decision matrix

| Category | Print? | Process | Notes |
|----------|--------|---------|-------|
| Interior trim clips, fasteners, retainers | Yes (high volume) | FDM/MJF | Most common workshop use; PA12-CF or ABS |
| Dashboard trim panels, vents | Yes | MJF/SLS | Cosmetic finish; PA12 + post-process |
| Door cards, console panels | Limited | MJF | Large format constraint; surface-finish challenges |
| Mirror caps, bumper insert tabs | Yes | SLS/MJF | Weather/UV resistance critical |
| Headlight tabs and mounts | Yes (load-careful) | MJF/SLS | Vibration and heat near-engine; PA12 with reinforcement |
| Wheel hub caps and trims | Yes (cosmetic only) | MJF | Cosmetic, not structural |
| Engine bay brackets — low-load | Conditional | SLS / metal SLM | Engineering review mandatory |
| Suspension brackets, structural | NO | n/a | Safety-critical; never printed |
| Brake components | NO | n/a | Safety-critical; never printed |
| Steering components | NO | n/a | Safety-critical; never printed |
| Airbag components | NO | n/a | Safety-critical; certification-bound |
| Exhaust manifolds / housings | Conditional | metal SLM | Heat exposure; SS316L typical |
| Restoration emblems and badges | Yes | SLA/MJF | Cosmetic; chromed after |
| Custom diagnostic-tool fixtures | Yes | FDM/FFF | Workshop-internal tooling |
| Master keys and key blanks | NO | n/a | Legal and security restrictions |

### 2.2 The "yes-but-engineering-review" gate

Any part meeting any of the following triggers a mandatory engineering review before printing:

- Located within the safety-critical chain (brake, steering, suspension, airbag, structural body)
- Under cyclic load > 50 N or cyclic moment > 10 N·m
- Exposed to temperatures > 90°C continuous or > 130°C peak
- Holds or restrains a fluid under pressure
- Affects passive-safety performance

Engineering review is performed by the SalisAuto Additive Manufacturing Engineer (centralized, supporting all branches) and documented in an Engineering Review Record (ERR). Without a signed ERR, the part is not printed.

---

## 3. Process & Material Selection

### 3.1 The process families

| Process | Tech | Layer | Materials | Strength | Cost/part |
|---------|------|-------|-----------|----------|-----------|
| FDM/FFF | Filament extrusion | 100-300 μm | PLA, ABS, PETG, PA, PA-CF, PA-GF | Low-Med | Lowest |
| SLA / DLP | Photopolymer resin | 25-100 μm | Various resins | Med (brittle) | Low-Med |
| SLS | Powder bed laser sinter | 60-120 μm | PA11, PA12 | Med-High | Med |
| MJF (HP) | Powder bed binder + fusing agent | 80 μm | PA12, PA11, PA12-GB | High | Med |
| Metal DMLS/SLM | Powder bed laser melt | 30-60 μm | SS316L, SS17-4PH, AlSi10Mg, Ti6Al4V | Very High | High |
| Metal binder jet | Powder bed binder + sinter | 50-100 μm | SS316L, SS17-4PH | High | Med-High |

### 3.2 The SalisAuto reference process map

- **Cosmetic interior** — MJF in PA12 (HP Multi Jet Fusion). Production-quality finish, isotropic strength, ready for paint or dye.
- **Functional clip/retainer** — MJF in PA12 or PA12-GB (glass-bead reinforced). Snap-fit reliable.
- **High-volume jig / tool / workshop fixture** — FDM in PETG or PA-CF. Fast, low cost.
- **Cosmetic small detail (emblem, knob)** — SLA in tough/durable resin, hand-finished and metallized.
- **Engine-bay metal bracket** — Metal binder jet SS316L (in-house) or outsourced DMLS via service bureau.
- **Restoration trim** — MJF dyed black or post-painted.

### 3.3 Material temperature and UV considerations

KSA is hostile to many additive plastics:

| Material | Cont. temp | UV resistance | KSA verdict |
|----------|-----------|----------------|-------------|
| PLA | 50°C | Poor | Interior only; never under-hood; never exterior |
| ABS | 90°C | Fair | Interior + shaded exterior |
| PETG | 70°C | Good | Workshop tools, interior |
| PA12 (MJF/SLS) | 130°C peak / 90°C cont | Good (excellent with dye) | Most automotive uses; preferred |
| PA12-CF / PA12-GB | 130°C peak | Good | Higher stiffness; under-hood OK |
| PA11 | 130°C peak | Good | More flexible than PA12; clips/snaps |
| ASA | 95°C | Excellent | External cosmetic (mirror caps) |
| TPU (flex) | 80°C | Fair-good | Gaskets, dampers |
| SS316L | > 500°C | n/a (metal) | Under-hood, structural-light |

KSA ambient + cabin temperatures can exceed 75-85°C parked in summer. PLA is functionally banned from any visible interior surface in SalisAuto-printed parts.

---

## 4. Printer SKU Matrix — Desktop to Industrial

### 4.1 The tier map

| Tier | Use | Footprint |
|------|-----|-----------|
| Tier-1 Desktop FDM | Tools, jigs, low-volume cosmetic | 0.4 m² |
| Tier-2 Workshop FDM | Production of functional plastic parts | 0.8 m² |
| Tier-3 SLA / DLP | Cosmetic detail | 0.5 m² |
| Tier-4 SLS / MJF | Production-quality polymer | 6-12 m² (full ecosystem) |
| Tier-5 Metal | Low-volume metal | 25-50 m² (full ecosystem) |

### 4.2 SKU table

| SKU | Process | Build vol | KSA SAR ex-VAT |
|-----|---------|-----------|----------------|
| Prusa MK4S | FDM | 250×210×220 | 4,800-5,800 |
| Bambu Lab X1 Carbon | FDM (auto-tuning) | 256×256×256 | 6,200-7,800 |
| UltiMaker S5 | FDM dual extrusion | 330×240×300 | 35,000-42,000 |
| UltiMaker S7 Pro Bundle | FDM dual, conditioned | 330×240×300 | 56,000-68,000 |
| Markforged Onyx Pro | FDM + continuous fiber | 320×132×154 | 78,000-95,000 |
| Markforged X7 | FDM industrial + Kevlar/carbon | 330×270×200 | 235,000-280,000 |
| Formlabs Form 4 | SLA | 200×125×210 | 18,000-22,000 |
| Formlabs Fuse 1+ 30W | SLS | 165×165×300 | 168,000-195,000 |
| HP Jet Fusion 5200 series | MJF | 380×284×380 | 1,800,000-2,200,000 |
| HP Jet Fusion 5420W | MJF (white) | 380×284×380 | 2,000,000-2,400,000 |
| Markforged Metal X System | Metal bound deposition + sinter | 300×220×180 | 540,000-680,000 |
| Desktop Metal Studio System 2 | Metal binder jet (sintered) | 300×200×200 | 580,000-720,000 |
| EOS M 290 | Metal DMLS | 250×250×325 | 2,800,000-3,400,000 |

### 4.3 The SalisAuto recommended deployment

| Branch class | Tier | Recommended SKU(s) | Capex |
|--------------|------|--------------------|-------|
| Every branch | Tier-1 + Tier-2 | 2× Bambu Lab X1 Carbon + 1× UltiMaker S5 | ~50,000 SAR |
| Flagship branches | + Tier-3 SLA | + Formlabs Form 4 | ~70,000 SAR |
| Centralized Production Hub (1 nationally) | + Tier-4 MJF + Tier-5 metal | + HP Jet Fusion 5200 + Markforged Metal X | ~2.8M SAR |
| Outsourced (alternative) | n/a | Service bureau partnership | Per-part pricing |

The recommended strategy: every branch has FDM capability for fixtures and basic parts; one central Production Hub services the network with industrial-grade MJF and metal. Branches submit print requests via SLIS-GMS; the Hub dispatches finished parts via in-network logistics (overnight to 90% of KSA branches).

---

## 5. The Quality, Certification & Liability Framework

### 5.1 The three quality tiers for printed parts

| Tier | Definition | Quality controls | Documentation |
|------|------------|------------------|---------------|
| Q1 — Cosmetic | Visible, non-load-bearing, non-safety | Visual + dimensional check (caliper, ±0.3 mm) | Print log only |
| Q2 — Functional | Load-bearing under normal duty cycle | Visual + dimensional + drop/snap test | Print log + Q2 test record |
| Q3 — Engineered | Engineering-reviewed per §2.2 | Full FAI (First Article Inspection); destructive sample test; mechanical test report; ERR | Print log + Q3 test pack + ERR + lot traceability |

### 5.2 The First Article Inspection (FAI)

For Q3 parts, the first instance off the printer is destructively tested:

- Tensile or 3-point bend (depending on geometry)
- Dimensional CMM-grade scan vs. CAD
- Surface roughness (Ra) measurement
- Material density (via Archimedes for metal)

Test data signed by the AM Engineer; lot approved for production. Subsequent parts traceable via QR-code marked on a non-visible surface.

### 5.3 The legal/liability frame

KSA has no automotive-specific additive-parts regulation as of 2026. Liability falls under general product-liability rules and the contract between SalisAuto and the customer. The SalisAuto policy:

- Q1 cosmetic — included in normal labor warranty (typically 3 months)
- Q2 functional — warrantied 12 months against material failure under normal use
- Q3 engineered — warrantied 24 months; engineering review signed; insurance underwriter notified
- Every printed part marked with a unique serial linked to: SLIS-GMS RO, print job, operator, material lot, machine ID
- Customer signs an "Additive Manufactured Part Disclosure" annex to the RO acknowledging the part is non-OEM
- For any vehicle still under OEM warranty: customer is informed in writing that fitting a non-OEM additive part may affect OEM warranty on the affected sub-system

### 5.4 The do-not-print list

A maintained list documents parts SalisAuto will not print regardless of customer request: airbag components, brake components, steering components, fuel-system parts, electrical safety-critical components, seat-belt anchors and components, child-restraint anchors, anti-roll bars, and any homologation-marked component. Updated quarterly by Legal + AM Engineering.

---

## 6. Cost-vs-Buy Decision Model

### 6.1 The break-even framework

For each candidate part, compare:

- **Buy cost** = OEM/aftermarket part price + import/customs + freight + parts-counter handling + downtime cost of waiting
- **Print cost** = (material + machine time + labor + post-process + QC) per part + amortized engineering review (Q3 only)

Print is preferred when:

- Buy total > 1.3 × Print total OR
- Wait time > 7 days AND part is Q1/Q2 AND customer-care impact > SAR 200 OR
- Part is unavailable for purchase at any price within service window

### 6.2 Worked examples

| Example | Buy (SAR) | Print (SAR) | Lead time | Decision |
|---------|-----------|--------------|-----------|----------|
| Trim clip 1995 Mercedes W202 (discontinued) | unavailable | 22 (PA12, 8g, 12 min) | n/a / 4 hrs | Print |
| Door card retainer 2008 Honda Civic | 38 OEM, 14 days | 28 (PA12, 14g, 22 min) | 14 days vs 6 hours | Print |
| Bumper bracket 2014 BMW 3-Series | 220 OEM, 21 days | 65 (PA12-CF, 32g, 1.4 hrs) + Q2 test | 21 days vs 1 day | Print |
| Mirror cap 2019 Hyundai Tucson (cosmetic) | 95 OEM, 3 days | 42 (PA12, post-paint) | 3 days vs 1 day | Buy (close break-even, no urgency) |
| Headlight tab 2011 Range Rover (Q3) | 480 + 35 days lead | 220 incl Q3 test + ERR + 4 days | 35 days vs 5 days | Print |
| Brake caliper bracket | 380 OEM | n/a | 7 days | Always Buy (Q3 banned) |

### 6.3 The integrated workflow

```
  RO opened in SLIS-GMS
        |
  Part needed --> Parts Catalogue lookup
        |
  + Available in KSA stock -> Buy (standard flow)
        |
  + Available but back-order > 7 days -> Decision
        |
  + Not available at any source -> Decision
        |
        v
  AM Decision Engine queries:
    - Tier of part (Q1/Q2/Q3 / do-not-print)
    - Print file exists in library?
    - If Q3: ERR exists?
        |
        v
  + Print file exists, Q1/Q2 -> Print queue
  + Print file does not exist -> AM Engineer scan/CAD job
  + Q3 without ERR -> AM Engineer ERR job
  + Do-not-print -> Escalate / negotiate timeline with customer
        |
        v
  Print -> QC -> Install -> RO updated with serial
```

---

## 7. SLIS-GMS Integration — VIN to Print File

### 7.1 The Print Library

SalisAuto maintains a Print Library — a versioned repository of approved STL/STEP files for printable parts, indexed by:

- OEM part number
- VIN range
- Make / model / year
- Material recommendation
- Quality tier (Q1/Q2/Q3)
- ERR ID (Q3 only)
- Test record references

### 7.2 The integration flow

When a Parts Counter clerk enters a VIN+part-number in SLIS-GMS:

- The catalog returns standard sourcing (OEM, aftermarket, stock, back-order)
- In parallel, the Print Library is queried; if a match exists, the screen offers "Print this part" with estimated time and cost
- The clerk consults with the customer on cost/time options
- If printing is chosen, a Print Job is created (SLIS-GMS RO + Print Library file ID + material + quantity)
- The Job routes to the appropriate printer (local FDM, central MJF Hub, or service bureau)
- Status flows back to the RO (Queued → Printing → Post-process → QC → Ready → Installed)
- The printed part's serial is recorded against the RO for warranty traceability

### 7.3 The CAD / scan pipeline for new files

When a part is not in the Print Library, the workflow:

- Service Advisor takes 3D scan (Artec Leo, Revopoint Range, or photogrammetry via iPhone Lidar) on-site, ~20 min
- Scan uploads to AM Engineering queue (central)
- AM Engineer prepares printable STL/STEP within 24-72 hours (Q1/Q2) or 1-3 weeks (Q3 with ERR)
- File added to Print Library, available immediately to all branches
- Library grows: ~120-180 net-new files/month at maturity

### 7.4 Scanning hardware

| SKU | Resolution | KSA SAR ex-VAT |
|-----|-----------|----------------|
| Revopoint POP 3 Plus | 0.04 mm | 3,200-3,800 |
| Revopoint Range 2 | 0.10 mm (large) | 7,200-8,500 |
| Artec Leo (handheld pro) | 0.1 mm | 95,000-115,000 |
| iPhone 15 Pro / 16 Pro (Lidar) | ~2 mm (with apps) | 4,800-6,500 |

For branches, Revopoint POP 3 Plus + iPhone Lidar covers most needs. The central AM Engineering team has Artec Leo for precision work.

---

## 8. IP, OEM Warranty & Aftermarket Positioning

### 8.1 Intellectual property considerations

OEM-designed parts may be protected by:

- **Design rights** — In KSA, registered industrial designs (SAIP) for ~10 years from registration. Most automotive interior clips are not registered designs because they are functional.
- **Copyright** — CAD files themselves are copyrightable; reverse-engineered scans of a physical part generally are not.
- **Trademark** — Logos and brand marks are protected; SalisAuto policy forbids printing OEM logos.
- **Patents** — Some functional designs are patented; SalisAuto policy bans printing any part bearing a clear patent claim and consults Legal where uncertain.

The reverse-engineering of an unmarked, unregistered functional plastic clip from a discontinued vehicle for individual repair purposes presents minimal IP risk in the KSA context. SalisAuto Legal maintains a working policy memo updated annually.

### 8.2 OEM warranty implications

Fitting a non-OEM additive part to a vehicle under OEM warranty:

- Does not automatically void the entire OEM warranty (consumer-protection regs)
- May void warranty on the affected sub-system if the printed part is determined to have caused a failure
- SalisAuto disclosure to customer (§5.3) preserves SalisAuto's legal position

For out-of-warranty vehicles (the dominant SalisAuto additive-target demographic), the question is moot.

### 8.3 The aftermarket positioning

SalisAuto markets additively manufactured parts as:

- "SalisAuto Heritage Parts" for classic/restoration
- "SalisAuto Quick-Fix" for back-order avoidance
- Never represented as OEM
- Pricing typically 60-85% of OEM (cosmetic) or 80-110% of OEM (functional, Q2) — competitive but premium-positioned vs. cheap aftermarket

### 8.4 Strategic positioning vs. service-bureau-only competitors

KSA hosts general-purpose 3D-printing service bureaus (Immensa, 3DTechIndustries, Falcon Viz) capable of producing parts on contract. SalisAuto's advantage over purely outsourced printing:

- VIN-integrated library — the right file for this vehicle
- Engineering review on staff — Q3 capability
- Same-day local fulfillment for Q1
- Warranty embedded in the RO
- Library compounds — every job adds to the catalog
- Customer-relationship continuity

For high-volume metal and exotic-material work, SalisAuto outsources to specialized bureaus while owning the customer relationship.

---

## 9. Use Cases

### Use Case 1 — 1998 Mercedes W202 wood-trim retainer clip

A loyal customer brings a 1998 Mercedes for routine service. A dashboard wood-trim is loose; the diagnostic shows three retainer clips have aged and broken. The OEM catalog returns "discontinued, not available". The Service Advisor consults the Print Library: no current match. The advisor takes 12 minutes to scan the surviving clip with a Revopoint POP 3 Plus; the file uploads to AM Engineering. Within 48 hours the AM Engineer returns an approved Q1 print file. The branch's UltiMaker S5 prints 6 clips in 38 minutes in ASA. Total customer cost SAR 95 (would have been "no, sorry" before). The customer tells three friends. The file lives in the Library — the next W202 retainer-clip request, anywhere in the network, takes 38 minutes start to finish.

### Use Case 2 — 2012 Range Rover headlight mounting tab

A 2012 Range Rover comes in after a minor parking-lot collision; the front-left headlight mounting tab has snapped. OEM parts return SAR 480, 35-day back-order. The customer needs the vehicle in 6 days for a Madinah road trip. The Service Manager invokes the AM workflow. Print Library has an existing Q3 print file for this exact tab (added 8 months ago by another branch). The file's ERR records mechanical testing at 280 N pull-out vs. OEM 240 N. The branch dispatches a Print Job to the central MJF Hub; the part arrives in PA12-CF on the morning of day 4, post-processed and QC'd. Installed day 5. Customer leaves day 6 as scheduled.

### Use Case 3 — Custom diagnostic-tool fixture for hybrid HV-battery service

The Service Director identifies that a particular hybrid HV battery requires a specialized prying-tool fixture to safely separate the upper module pack from the lower without damage. The OEM specialized tool costs SAR 22,000 and has a 12-week lead time from the manufacturer. The AM Engineer designs a fixture in PA12-CF FDM. Total cost: SAR 280, fabricated in 2 days. The fixture is mechanically validated against the OEM tool, documented, and added to the Workshop Tooling Library. Every SalisAuto branch servicing this vehicle family receives the fixture on request. The classic "buy-vs-make" calculus tips toward make.

---

## 10. Related Topics

- Theme 06 — Parts Operations & Inventory Management (sourcing waterfall)
- Theme 13.W2.4 — Asset Tagging & Lifecycle (printer-asset tracking)
- Theme 18 — EV-Service Capability (printed jigs for HV battery work)
- Theme 19 — Customer Experience (back-order avoidance narrative)
- Theme 22 — Intellectual Property Policy
- Theme 23 — Heritage / Classic Vehicle Service Line

---

## 11. Sources

- Saudi Authority for Intellectual Property (SAIP) — Industrial Design Registration framework
- KSA Consumer Protection Law (2014 + amendments)
- HP Multi Jet Fusion — Production-Quality Polymer Properties (2024)
- UltiMaker S-Series technical datasheets
- Markforged Composites Material datasheets (Onyx, PA-CF, etc.)
- Formlabs Fuse 1+ technical specification
- Wohlers Report 2024 — Additive Manufacturing State of the Industry
- KAUST Additive Manufacturing Lab — KSA Materials Initiative publications

---

## 12. Audiences

- Parts Director — sourcing waterfall integration
- Service Director — workflow integration, customer-care positioning
- Additive Manufacturing Engineer (central) — engineering review, library curation
- Branch Manager — local printer operations
- Legal Counsel — IP and warranty policy
- IT Infrastructure Lead — SLIS-GMS Print Library integration
- Finance Director — make-vs-buy ROI tracking
- Procurement Lead — printer / service-bureau contract terms
