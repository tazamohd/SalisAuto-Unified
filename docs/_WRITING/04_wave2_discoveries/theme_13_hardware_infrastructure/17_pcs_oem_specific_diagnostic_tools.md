# OEM-Specific Diagnostic Tools (Techstream, ISTA, XENTRY, and Beyond)

## Executive Summary

The SalisAuto independent workshop's competitive frontier is **dealer-equivalent diagnostics for non-dealer prices**. To deliver that, our workshops carry OEM-specific PCs running the manufacturer's own software: Toyota Techstream / GTS+, BMW ISTA (with ISPI Next), Mercedes-Benz XENTRY Diagnosis Pad, VAG ODIS, Ford FDRS, Hyundai/Kia GDS, Nissan Consult and Volvo VIDA. This document specifies the SalisAuto diagnostic-tool standard: hardware platforms, licensing, OEM access (SAE J3138, EU R2RMI, KSA private-import equivalents), VCI hardware, security gateway access (FCA SGW, GM, VAG), data logging into SLIS-GMS, technician training, audit trails for sensitive write operations, and offline capability for KSA's intermittent connectivity environments.

## Table of Contents

1. Why OEM Tools Beat Generic Scanners
2. The OEM Stack at a SalisAuto Workshop
3. Hardware Platform Standard
4. Licensing, Access and Compliance
5. SLIS-GMS Integration and Audit
6. Training and Tool Discipline
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why OEM Tools Beat Generic Scanners

Generic scan tools (Autel, Launch, Snap-on) excel at reading and clearing OBD-II diagnostic trouble codes (DTCs). For 70% of jobs that is enough. The remaining 30% — the high-margin work — needs OEM functionality:

- **Online programming/coding** (BMW FA recode, MB SCN coding, VAG long coding).
- **Component activation / actuator tests** at the depth the OEM service manual assumes.
- **Adaptive value resets** (steering angle, throttle body, transmission learn).
- **Key/immobiliser programming** (where authorised; many jurisdictions require manufacturer login).
- **Calibration** for ADAS sensors after windscreen replacement, after suspension work.
- **Battery registration** (modern stop-start systems require BMS write).
- **TPM sensor learn** for some marques.

An independent workshop that owns these capabilities can price service jobs as the dealer does (sometimes higher because of speed and customer service), and capture the body-shop calibration market that generic scanners cannot serve.

For SalisAuto, a single missed ADAS calibration job is roughly equivalent in revenue to the annual subscription cost of two OEM tools. The break-even is fast.

## 2. The OEM Stack at a SalisAuto Workshop

A SalisAuto workshop carries OEM tools matched to its catchment vehicle parc. Riyadh East and Jeddah North carry a different mix from Dammam. The standard Tier-1 mix (Riyadh hub):

| Brand | Tool name | Hardware | VCI | License model |
|---|---|---|---|---|
| Toyota / Lexus | Techstream / GTS+ | Windows laptop (T-spec) | Mini-VCI / VIM | Annual + per-job tokens |
| BMW / MINI / Rolls | ISTA | ISPI Next / Yodo PC | ENET cable or ICOM Next | TIS subscription + tokens |
| Mercedes-Benz | XENTRY Diagnosis Pad | Pad 2 or Win laptop | MUX C6 / XENTRY-Connect | XENTRY-Flash + StarConnect |
| VAG (VW/Audi/Skoda/Seat) | ODIS Service / ODIS Engineering | Win laptop (S-spec) | VAS 6154 | erWin + GeKo (component prot.) |
| Ford / Lincoln | FDRS | Win laptop | VCM3 | FordEtis subscription |
| Hyundai / Kia / Genesis | KDS / GDS-2 | Tablet (KDS) | VCI-II | HKMC subscription |
| Nissan / Infiniti | Consult-4 | Win laptop | Consult VI | NERS subscription |
| Volvo | VIDA | Win laptop | DICE / VICE | VIDA-All-In-One |
| Stellantis (FCA + PSA) | wiTECH 2 / DiagBox | Win laptop | MicroPod 2 / DS Box | TechAuthority + SGW key |

Tier-2 workshops carry a subset. Tier-3 (mall service-point) carry generic + Toyota/Hyundai only — covering ~65% of the KSA parc.

```
   Workshop Network
                +------------------------+
   Tier 1 hub:  | All 9 stacks + cal rig |
   Tier 2     : | 5 stacks               |
   Tier 3     : | 2 stacks               |
                +------------------------+
```

## 3. Hardware Platform Standard

SalisAuto's diagnostic PCs are mission-critical and live in a hostile environment (dust, vibration, technicians moving them). Standard:

- **Workstation:** Lenovo ThinkPad P14s or Dell Latitude 5430 Rugged. 16 GB RAM minimum, 32 GB for ODIS-Engineering and ISTA. SSD 512 GB minimum.
- **OS:** Windows 11 Pro (some OEMs still demand Win 10 — maintained in a VM image).
- **Battery:** 2 batteries per laptop; field workers can hot-swap.
- **Network:** dual NIC (Ethernet for ENET vehicle interface + Wi-Fi for cloud).
- **Trolley:** insulated workshop trolley with locking drawer for VCI, leads, OBD breakout box.
- **Adapters:** 12V/24V vehicle power, 220V mains, USB-C dock.

### Imaging and recovery

Each OEM tool is built once on a golden image (carefully — some OEMs disallow imaging in TOS, so we use vendor recovery media). Images are stored offline; recovery to a new laptop is <2 hours.

### Naming and inventory

Each laptop has a unique SLIS-GMS asset tag. Naming convention: `WSP-{site}-{brand}-{seq}`, e.g. `WSP-RYD1-BMW-02`. SLIS-GMS Asset module records license keys, VCI serials, last-patched date and license expiry.

### Lifecycle

- Hardware refresh every 4 years.
- Software updates monthly (most OEMs push monthly).
- Annual full re-image to drop accumulated cruft.

## 4. Licensing, Access and Compliance

### OEM access in KSA

The European "Right to Repair" framework (R2RMI) gives independent shops access to OEM data and tools. KSA has no equivalent statute but most OEMs sell access globally through their portals: TIS (BMW), StarConnect (MB), erWin (VAG), Toyota TIS / TechStream Online, etc. Some restrict by region or require a brick-and-mortar workshop verification. SalisAuto's procurement team maintains the relationships.

### Security gateway (SGW)

Modern vehicles ship with a Security Gateway module that prevents writes to controllers (programming, key learn, immobiliser) without an authenticated session. Each OEM has its own approach:

- FCA / Stellantis: AutoAuth (now SecureGateway) — independent shops register, pay annual fee, log every authenticated session.
- VAG: GeKo (Komponentenschutz) — component protection requires erWin login + token.
- BMW: ISPI online + AOS account.
- Mercedes: XENTRY Flash + StarConnect login with technician identity.

SalisAuto policy: every SGW-protected operation is logged in SLIS-GMS with technician identity, vehicle VIN, controller, before/after coding values. This produces an audit trail that protects the workshop, the technician and the customer.

### Tokens and cost recovery

Many OEMs charge per session or per token (e.g., BMW ProgrammingTokens, MB XENTRY Flash credits). SalisAuto's pricing engine surfaces the consumed token cost on the RTO so the service advisor can quote it correctly. The pricing model is "cost + margin", not "absorb and lose money".

```
[Quote] -> [Customer Approve]
        -> [Technician open session in OEM tool]
        -> [SGW auth via OEM portal]
        -> [Session id written to SLIS-GMS]
        -> [Token consumed -> logged]
        -> [Coding diff captured]
        -> [Close session]
        -> [Invoice line: programming + tokens]
```

### Personal data

OEM tools collect VIN, ECU data and sometimes customer name (during key registration). SalisAuto's data-protection policy (compliant with KSA PDPL) treats this as personal data; retention is set per controller policy and the data is processed under our standard processing record.

## 5. SLIS-GMS Integration and Audit

### Session capture

The SalisAuto SLIS-GMS Diagnostics module reads from each OEM tool through one of three mechanisms:

1. **Native API/export:** a few OEMs expose JSON exports (FDRS reports, XENTRY logs).
2. **File-watcher:** SLIS-GMS agent watches the OEM tool's report folder and ingests artifacts.
3. **Operator capture:** a small SLIS-GMS plug-in invokes a "Capture Session" macro that screen-grabs and OCRs the key panels.

The captured data is linked to the active RTO (Repair Order). Customers can later see "Toyota Techstream — DTCs cleared on 2026-04-12 by technician M. Al-Otaibi" on their job history.

### Audit operations

For SGW-protected writes (programming, key, coding), SLIS-GMS enforces a two-step approval:

- Technician opens the session.
- Supervisor approves via a one-tap mobile prompt.
- Without supervisor approval, the session can still proceed (tool independence) but is flagged "unsupervised" on the audit log and routed for retrospective review.

### Search and learning

The captured DTC stream is the most valuable diagnostic dataset SalisAuto owns. Patterns ("CRV 2018 — P0420 + P0171 across N=43 vehicles in Jeddah") flow into the predictive parts planner and the technician knowledge base (`theme_15_documentation_km`).

## 6. Training and Tool Discipline

A SalisAuto technician earns OEM-tool credentials in a defined sequence:

| Stage | Capability | Assessment |
|---|---|---|
| Bronze | Read & clear DTCs | Practical, 1 day |
| Silver | Component activation, adaptive resets | Practical + theory, 3 days |
| Gold | Programming, coding (token-bearing) | Vendor exam (Toyota T-TEP, BMW ISIS) |
| Platinum | Key learn, immobiliser, ADAS cal | OEM master certification |

Only Gold and Platinum technicians may consume tokens, and only Platinum may calibrate ADAS. The discipline is set by SLIS-GMS — the system blocks an unauthorised technician from opening an SGW session.

```
Bronze (90% of techs) ---> read DTCs only
Silver (60% of techs) ---> + actuator tests
Gold (30% of techs)   ---> + programming, coding
Platinum (8% of techs)---> + key, ADAS, battery cell
```

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — BMW G20 brake fluid service.** Customer brings 2022 BMW 330i for brake fluid replacement. Technician uses ISTA to perform "bleeding routine" actuating ABS modulator. Without ISTA, generic scanner can fluid-flush but cannot cycle ABS solenoids — air remains, brake feel is off. With ISTA, the job is dealer-equivalent at 30% lower cost; the customer saves and SalisAuto retains 100% of the brake service market for that vehicle class.

**Use case 2 — Mercedes ADAS calibration.** A 2024 Mercedes E-Class returns from a windscreen replacement. The forward-facing camera requires SCN coding and a dynamic calibration drive. Platinum technician opens XENTRY Diagnosis Pad, performs the calibration, captures the report, attaches it to the RTO. SLIS-GMS produces the customer-facing PDF; the customer can show it to insurance.

**Use case 3 — Toyota smart key registration.** Customer lost the second key on a 2021 Camry. Technician uses Techstream + GR8 emulator to register a new immobiliser-encoded key. Supervisor approves the session in SLIS-GMS. Session id, key id, VIN and technician are logged. If the customer ever disputes the key registration, the audit trail demonstrates legitimacy.

### Related topics

- `theme_14_process_excellence/16_andon_visual_management.md` — Andon for diagnostic queues.
- `04_asset_tagging_lifecycle.md` — Asset lifecycle for diagnostic PCs.
- `theme_15_documentation_km/20_glossary_expansion_management.md` — Glossary of OEM-specific terms.

### Sources

- Toyota TIS / Techstream documentation, 2025.
- BMW ISTA technical reference, 2025.
- Mercedes-Benz XENTRY Diagnosis Pad guides, 2025.
- VAG ODIS Service manuals, 2025.
- SAE J3138 — Diagnostic Link Connector Security.
- EU 2018/858 Right-to-Repair regulation.
- KSA PDPL — Personal Data Protection Law, 2023.

### Audiences

- Workshop managers
- Master technicians (Gold/Platinum)
- Procurement (tooling)
- SLIS-GMS engineering team
- Compliance officers
