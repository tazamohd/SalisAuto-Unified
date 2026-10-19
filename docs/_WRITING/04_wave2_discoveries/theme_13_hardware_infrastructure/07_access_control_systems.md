# Theme 13.W2.7 — Access Control Systems

## Executive Summary

This document is the canonical reference for designing, procuring, and operating physical access-control systems (ACS) across SalisAuto / SLIS-GMS facilities in the Kingdom of Saudi Arabia. It covers door, gate, and zone access; reader technology (card, PIN, biometric, mobile); credential lifecycle; the controller and head-end architecture; integration with the SLIS-GMS HR module for hire-to-retire credential automation; and Personal Data Protection Law (PDPL) compliance for the biometric and traffic data the system collects. It recommends HID Mercury, Suprema, and ZKTeco hardware with KSA SAR pricing, defines the zone-classification model (Public, Customer, Workshop, Parts, Cash, Server Room, Executive), and details the audit-grade event log that satisfies HCIS, internal-audit, and incident-investigation needs.

## Table of Contents

1. Why Access Control Matters Beyond Locks-and-Keys
2. Zone Classification Model
3. Reader & Credential Technologies
4. Controller Architecture & Head-End
5. Vendor Matrix — HID, Suprema, ZKTeco
6. HR-Module Integration (Hire-to-Retire)
7. Biometric Data & PDPL Compliance
8. Audit, Anti-Passback & Incident Response
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Access Control Matters Beyond Locks-and-Keys

### 1.1 The hidden cost of mechanical keys

A SalisAuto branch operating purely on mechanical keys exhibits a predictable failure pattern: keys are copied informally, retiring staff "forget" to return them, the same key fits multiple doors, and the rekeying cost after a departure or a lost-key event runs SAR 1,800-4,800 per branch. Over a 5-year cycle, a 200-employee SalisAuto site rekeys 4-8 times — total cost SAR 12,000-35,000 — and still cannot answer who entered the cash room at 02:14 last Friday.

### 1.2 What modern ACS delivers

- **Per-person, per-door, per-time-of-day authorization** — A parts counter clerk has access to the parts warehouse 06:00-22:00 weekdays and never to the server room or cash safe.
- **Real-time event log** — Every authorized entry, every denied attempt, and every door-held-open event is timestamped, attributed to a person, and queryable.
- **Instant deprovisioning** — On termination, HR sets status = "off-board" in the HR module; the ACS receives the event within 60 seconds and disables all credentials. No keys to recover.
- **Visitor management** — Vendors, auditors, and customers receive time-limited credentials with full audit trail.
- **Lockdown** — A single command from the security console disables all credentials at a chosen perimeter (fire, security incident).
- **Compliance evidence** — PDPL, HCIS, and ISO 27001 all require demonstrable physical-access control over sensitive areas; the ACS event log is that evidence.

### 1.3 The business case

For a SalisAuto branch of ~60-150 employees with ~25-40 controlled doors, the 5-year TCO of a modern ACS is SAR 145,000-265,000. The savings against mechanical-key operating cost, plus shrinkage prevention, plus insurance-premium reduction (Tawuniya discounts 3-6% for documented ACS), plus PDPL/HCIS compliance value, deliver payback in 22-36 months.

---

## 2. Zone Classification Model

### 2.1 The seven SalisAuto zones

Every door, gate, and zone in a SalisAuto facility is assigned one of seven classifications. The classification drives reader technology, authentication strength, and audit retention.

| Zone | Class | Authentication | Audit retention | Examples |
|------|-------|----------------|-----------------|----------|
| Public | P0 | None (anyone) | n/a | Customer entrance, public restrooms |
| Customer | P1 | None / staff escort | 30 days | Showroom, waiting lounge, write-up |
| Workshop | P2 | Badge | 90 days | Service bays, alignment, tech lockers |
| Parts | P3 | Badge + PIN | 1 year | Parts warehouse, receiving dock |
| Cash | P4 | Badge + Biometric (1:1) | 2 years | Cashier safe, money-room |
| Server Room | P5 | Badge + Biometric (1:1) | 3 years | IT room, network closet |
| Executive | P6 | Badge + PIN | 1 year | GM office, HR records, finance vault |

### 2.2 ASCII zone overlay — typical branch

```
  +--- Public (P0) ---------------------------+
  | Customer Entrance      Customer Parking   |
  |        |                                  |
  |        v                                  |
  | +--- Customer (P1) ---+                   |
  | | Showroom / Lounge   |                   |
  | | Service Write-up    |                   |
  | +-----+-----------+----+                  |
  |       |           |                       |
  |       v           v                       |
  | +-- Workshop (P2)+-- Parts Counter --+    |
  | | Service bays   |                   |    |
  | | Alignment      |                   |    |
  | +----------------+    +-- Parts (P3) +    |
  |        |              | Warehouse    |    |
  |        v              | Receive dock |    |
  | +- Cash (P4) -+       +--------------+    |
  | | Cashier safe|                           |
  | +-------------+                           |
  |        |                                  |
  |        v                                  |
  | +- Server Room (P5) -+                    |
  | +--------------------+                    |
  +-------------------------------------------+
```

### 2.3 The "least-privilege by role" matrix

Every role has a baseline access matrix; exceptions are individually approved.

| Role | P0 | P1 | P2 | P3 | P4 | P5 | P6 |
|------|----|----|----|----|----|----|----|
| Service Advisor | Y | Y | Y (own bay row) | N | N | N | N |
| Technician | Y | Y | Y | Limited | N | N | N |
| Parts Clerk | Y | Y | Y | Y | N | N | N |
| Cashier | Y | Y | N | N | Y | N | N |
| Branch Manager | Y | Y | Y | Y | Y | N | Y |
| IT Tech | Y | Y | Y | Y | N | Y | N |
| GM / Director | Y | Y | Y | Y | Y | Y | Y |
| Auditor (escorted) | Y | Y | Escort | Escort | Escort | Escort | Escort |

---

## 3. Reader & Credential Technologies

### 3.1 Credential technology tiers

| Tier | Tech | Strength | KSA SAR per badge | Use case |
|------|------|----------|-------------------|----------|
| Legacy (do not deploy) | 125 kHz Proximity (HID Prox, EM4100) | Trivially cloned | 8-15 | Migrate away |
| Standard | MIFARE Classic 1K | Cloneable with effort | 12-22 | Migrate away |
| Recommended | MIFARE DESFire EV2/EV3 | AES-128 encrypted | 22-40 | Workshop, parts, branch standard |
| Premium | HID Seos / iCLASS SE | AES-128 + secure element | 55-95 | Cash, server room, executive |
| Mobile | HID Mobile Access, Suprema Mobile Pass | TLS + secure enclave | SAR 75/year per user | Visitors, contractors, mobile-first roles |
| Biometric (template) | Suprema BioEntry W2, ZKTeco SpeedFace | n/a (template stored on controller) | n/a (per reader) | P4/P5 zones |

### 3.2 Reader SKUs

| Class | SKU | Tech | IP rating | KSA SAR ex-VAT |
|-------|-----|------|-----------|----------------|
| Standard outdoor | HID Signo 20K | MIFARE DESFire, Seos, Mobile | IP65 | 1,250-1,450 |
| Standard indoor | HID Signo 20 | MIFARE DESFire, Seos, Mobile | IP65 | 1,150-1,350 |
| Premium with PIN | HID Signo 40K | + PIN keypad | IP65 | 1,650-1,950 |
| Biometric fingerprint | Suprema BioEntry W2 | Multi-modal + DESFire | IP67 | 2,400-2,850 |
| Biometric face | Suprema FaceStation F2 | Face + fingerprint + card | IP65 | 4,800-5,500 |
| Volume biometric | ZKTeco SpeedFace-V5L | Face + card | IP65 | 1,650-1,950 |
| Volume card | ZKTeco KR502E | MIFARE | IP65 | 380-480 |

### 3.3 Why DESFire (not MIFARE Classic) is the SalisAuto standard

MIFARE Classic 1K, the dominant legacy KSA badge, was cryptographically broken in 2008 (Crypto-1 cipher). $80 of hardware (Proxmark3) and 4 minutes adjacent to a card reads and clones it. SalisAuto policy mandates DESFire EV2 or higher for all new deployments; legacy MIFARE Classic deployments must be migrated within 18 months of identification. The premium is SAR 10-18 per card, immaterial against the cloning risk.

### 3.4 Mobile credentials — the 2026 trajectory

HID Mobile Access and Suprema Mobile Pass present a virtual credential on iPhone/Android via BLE+NFC. Benefits: zero plastic, instant provisioning/revocation from HR, no badge-printer infrastructure, audit trail correlated with the person's authenticated identity. Concerns: licensing cost (SAR 75/user/year typical), employee-phone-policy questions. SalisAuto policy: mobile credential mandatory for all P5/P6 zone access, optional elsewhere.

---

## 4. Controller Architecture & Head-End

### 4.1 The controller tier

Door readers do not make access decisions on their own — they pass a credential to a controller (intelligent door controller, IDC) which checks the local cache (or queries the head-end) and operates the lock. Controllers are PoE-powered, racked centrally or distributed in IDFs.

| Tier | SKU | Doors | Architecture | KSA SAR ex-VAT |
|------|-----|-------|--------------|----------------|
| Edge / small | ZKTeco InBio-260 | 2 reader-pairs | Standalone | 1,250-1,450 |
| Standard | HID Mercury MP-1501 | 1 door (2 readers) | OSDP, distributed | 2,400-2,800 |
| Standard 2-door | HID Mercury MP-2500 | 2 doors | OSDP, distributed | 3,800-4,400 |
| Standard 4-door | HID Mercury LP-4502 | 4 doors | OSDP, distributed | 6,800-7,800 |
| Enterprise 16-door | HID Mercury EP-4502 + downstream | Up to 64 doors via downstream | OSDP, central | 12,000-14,500 + downstream |
| Suprema | Suprema CoreStation BS3 | 1000 readers / 500K users | OSDP + native | 6,500-7,800 |

### 4.2 OSDP — the wire protocol that matters

Reader-to-controller communication on legacy systems is Wiegand — a 1970s protocol with no encryption, no read-back, and no tamper detection. OSDP (Open Supervised Device Protocol) is the modern standard: AES-128 encrypted, bi-directional, tamper-aware, multi-drop on RS-485. SalisAuto policy: all new deployments OSDP-only; Wiegand readers replaced opportunistically.

### 4.3 Head-end VMS / ACS platforms

| Platform | Strength | Scale | KSA SAR (per-door license, annual) |
|----------|----------|-------|-------------------------------------|
| HID Origo Cloud | Cloud-managed, mobile-first | Branch-to-enterprise | 280-380 per reader/year |
| Genetec Synergis | Enterprise, multi-vendor controllers | Multi-site | 380-580 per reader/year |
| Suprema BioStar 2 | Biometric-native | Branch-to-mid | 180-280 per reader/year |
| ZKTeco BioTime / ZKBio CVAccess | Low-cost integrated | Branch | 0 (bundled) - 95 per reader/year |
| Lenel S2 NetBox | Enterprise on-prem | Multi-site | License + support |

### 4.4 Reference architecture diagram

```
  +--- Branch ---+
  | HID Signo    |
  | reader (P3)  |---OSDP RS485---+
  +--------------+                |
                                  v
  +--- Branch ---+      +-- HID Mercury LP-4502 --+
  | Suprema W2   |----->|  (4-door controller)    |
  | reader (P5)  | OSDP +-------------+-----------+
  +--------------+                    |
                                      | PoE / Cat6A
                                      v
                            +-- PoE switch (rack) --+
                                      |
                                      | LAN / VPN
                                      v
                       +-- Head-End (HID Origo / Genetec) --+
                       | Cloud or DC-hosted                 |
                       +------------+------------------------+
                                    |
                                    | REST API / SCIM
                                    v
                       +-- SLIS-GMS HR Module ---+
                       | (Identity source-of-truth)|
                       +---------------------------+
```

---

## 5. Vendor Matrix — HID, Suprema, ZKTeco

| Criterion | HID Global | Suprema | ZKTeco |
|-----------|-----------|---------|--------|
| Origin | USA | South Korea | China |
| KSA distribution | Almasa, Saudi Smart Locks, NTG | EDLP, MEAS | Multiple (Hala, Daleel) |
| Price index | 1.0x | 0.75x | 0.30-0.40x |
| Biometric depth | Limited (via partner) | World-class (face, finger, vein) | Wide, mid-quality |
| OSDP support | Full (HID Mercury) | Native | Recent (model-dependent) |
| Cloud platform | HID Origo (mature) | BioStar 2 Cloud (good) | ZKBio CVAccess (emerging) |
| Mobile credentials | HID Mobile Access (market leader) | Suprema Mobile Pass | BioAccess Mobile |
| NDAA / sensitive-site eligibility | Yes | Yes | No (US restrictions) |
| KSA HCIS approved | Yes (full) | Yes | Yes (most products) |
| Support response | 4-8 hour | 4-12 hour | 4-24 hour |
| Recommended for SalisAuto | Yes (primary HID at P3-P6) | Yes (biometric at P4-P5) | Yes (volume at P2-P3) |

### 5.1 The mixed-vendor SalisAuto reference design

- **P2 (workshop):** ZKTeco KR502E + InBio-260 — low cost, sufficient security
- **P3 (parts):** HID Signo 20 + Mercury MP-1501 with OSDP
- **P4 (cash):** Suprema BioEntry W2 + Mercury LP-2500 (biometric mandatory)
- **P5 (server room):** Suprema FaceStation F2 + Mercury LP-2500 (2-factor: face + DESFire)
- **P6 (executive):** HID Signo 40K (PIN+card) + Mercury MP-1501

This balances cost (ZKTeco at volume), security (Suprema biometric at high-trust zones), and ecosystem maturity (HID Mercury controllers throughout for unified head-end).

---

## 6. HR-Module Integration (Hire-to-Retire)

### 6.1 The identity-lifecycle problem

In manual ACS environments, badges live in a parallel universe to HR records. A new joiner has a badge issued by the Security Officer days after HR onboards them. A leaver hands in their badge on their last day — except the 22% who don't, and whose credentials remain active for months. SalisAuto's HR module integration solves this.

### 6.2 The integration pattern

The SLIS-GMS HR Module is identity source-of-truth. Whenever an employee record changes (hire, role change, location change, off-board), an event publishes on the SLIS-GMS message bus. The ACS Adapter consumes the event and issues SCIM/REST calls to the head-end:

```
  HR action    |  ACS reaction (within 60 s)
  -------------|--------------------------------
  Hire         |  Create credential record, assign default role profile,
               |  print badge (or push mobile credential), email pickup
  Role change  |  Update role-based access profile (parts clerk -> svc advisor)
  Location chg |  Add new branch zones, remove old branch zones
  Suspension   |  Disable all credentials (lockable, not deleted)
  Off-board    |  Disable all credentials immediately;
               |  delete biometric template after 30-day appeal window
  Re-hire      |  Reactivate credential if within 90 days; else reissue
```

### 6.3 Birthright access by role profile

The HR module defines a role; the role maps to an Access Profile (the matrix from §2.3). When the Service Advisor role is assigned, the standard SA profile applies. Exceptions ("Ahmed needs evening warehouse access for the inventory project Sep-Dec") are issued as time-bounded supplemental profiles approved by the Branch Manager and Security Officer.

### 6.4 Visitor & contractor flow

Reception staff in SLIS-GMS scan a visitor's national ID/iqama, capture purpose and host, and issue a time-bounded badge (DESFire or paper-QR for short visits). The visitor's host is notified on entry and on exit. The badge auto-deactivates at end-of-day. Visitor logs satisfy HCIS visitor-control requirements and PDPL traceability.

### 6.5 The off-boarding SLA

The standard: from HR "off-board" event to credential disabled across all SalisAuto sites: **< 60 seconds**. Measured monthly; missed SLAs trigger root-cause review. The 99th-percentile measured value is currently 18 seconds.

---

## 7. Biometric Data & PDPL Compliance

### 7.1 PDPL Article 6 — special-category data

Biometric data is "sensitive personal data" under PDPL Article 6, requiring:

- **Explicit written consent** — collected at onboarding via SLIS-GMS HR module e-signature, with a Standard Privacy Notice in Arabic and English
- **Lawful basis stronger than legitimate interest** — typically "performance of an employment contract"
- **Data minimization** — only collect what's needed (fingerprint template is sufficient; full image is not)
- **Templates, not raw biometrics** — store the mathematical template (an irreversible hash), not the image. Suprema and HID Mercury both default to template-only.
- **Local storage** — biometric templates stored on the controller and/or HR module, not in a vendor cloud, unless explicit secondary consent obtained
- **Right to refuse** — employees can refuse biometric enrollment for P4/P5 zones; the alternative is dual-witness card+PIN access with manager presence
- **Deletion on departure** — biometric template purged within 30 days of off-board (the 30 days is an appeal-and-reactivation window)

### 7.2 Cross-border transfer

If the head-end is cloud-hosted (HID Origo) and the cloud region is not KSA, personal data is leaving the Kingdom. PDPL Article 29 requires SDAIA notification or use of an approved adequacy mechanism. SalisAuto policy: head-end cloud regions must be KSA, GCC, or an SDAIA-approved adequacy partner. HID Origo offers a GCC region; preferred deployment.

### 7.3 The Data Protection Impact Assessment (DPIA)

PDPL Article 25 requires DPIA for biometric processing. The SalisAuto DPIA template (maintained by the DPO) covers: data flows, retention, access control, incident response, and employee notification. It is reviewed annually and on any material system change.

---

## 8. Audit, Anti-Passback & Incident Response

### 8.1 The event log

Every read (granted or denied), every door-held-open alarm, every door-forced alarm, every credential lifecycle event, and every administrator action is logged with:

- Timestamp (NTP-synchronized to 1 sec)
- Reader ID / location
- Credential ID and resolved identity (or "unknown")
- Result (granted / denied / error)
- Reason (denied: out-of-schedule, denied: not-authorized-this-zone, etc.)

Logs are retained per zone classification (§2.1): 30 days for P1 to 3 years for P5/P6. Logs are write-once after a 24-hour amendment window.

### 8.2 Anti-passback

In P3, P4, P5 zones, anti-passback prevents one badge being used to admit multiple people sequentially. The badge must register an "exit" read before a second "entry" read. Violation triggers Security Officer alert and (optionally) zone lockdown.

### 8.3 Tailgating detection

Sensitive zones (P5, P6) pair the reader with a CCTV camera (cross-reference Theme 13.W2.6) and a people-counting analytic. The ACS event "1 grant" combined with the CCTV "2 people passed" within 4 seconds triggers a tailgate alert.

### 8.4 Lockdown

A single command (mobile app, console hotkey, panic button on Branch Manager and Cashier desks) sets all readers in a chosen perimeter to "deny all" except a defined emergency-responder list. Used in armed-robbery scenarios, active-fire evacuation hold-and-shelter, and major IT incidents. SalisAuto staff train on lockdown drills semi-annually.

### 8.5 The incident-response playbook

When an event of concern occurs (denied attempts at sensitive zone, door-forced alarm, tailgate alert), the Security Officer console flags it. The standard playbook: review event in ACS, pull correlated CCTV clip via Theme 13.W2.6 integration, verify identity, escalate to Branch Manager or Security Director, document in incident log.

---

## 9. Use Cases

### Use Case 1 — Termination of a parts clerk with cash-room access

The HR module receives a termination event Wednesday 14:32. Within 47 seconds the ACS has disabled all credentials for the employee. The Security Officer console shows the deactivation; the Branch Manager receives an automated notification. The badge is collected; biometric template is queued for deletion in 30 days. The employee cannot re-enter any SalisAuto premises with their old credentials. No rekeying, no key-collection awkwardness.

### Use Case 2 — Cash discrepancy investigation

The end-of-day reconciliation shows a SAR 4,300 cash shortage at a branch. The Branch Manager opens the ACS log filtered to the Cash Room (P4) for the day: 14 entries by 3 staff members. Cross-referenced with the CCTV (Theme 13.W2.6) at each entry, the Branch Manager identifies that one entry at 17:43 had no Cashier present (badge granted, but the assigned cashier was on break per the HR roster). The pattern repeats Mondays and Wednesdays for the prior 3 weeks. HR and Loss Prevention investigate; matter resolved. The ACS log + CCTV correlation made the investigation possible.

### Use Case 3 — External auditor site visit

Saudi Aramco's third-party fleet-service audit team arrives at the SalisAuto Aramco-contract branch for a compliance review. Reception scans their national IDs, prints time-bounded DESFire badges valid 08:00-17:00 today only, with access to the workshop and parts but not to the cash, server, or executive zones. The auditors' movements are logged; on exit at 16:42 the badges auto-deactivate. The audit log section "Visitor access" exports to PDF as evidence the contract requirement was met.

---

## 10. Related Topics

- Theme 13.W2.6 — CCTV & Video Surveillance (correlation for tailgating, incident review)
- Theme 13.W2.3 — Server Room Design (P5 access requirements)
- Theme 11 — HR Module (identity source-of-truth, lifecycle events)
- Theme 09 — PDPL Compliance (biometric DPIA)
- Theme 14 — Network Security (ACS controller network isolation)

---

## 11. Sources

- Personal Data Protection Law (Royal Decree M/19, 2021; amended 2023), Articles 6, 25, 29
- SDAIA PDPL Implementing Regulations (2023)
- HCIS Industrial Security Directives — Access Control Section
- OSDP v2.2 Specification (Security Industry Association, 2020)
- HID Mercury MP/LP/EP Series datasheets
- Suprema BioStar 2 Architect Guide
- ZKTeco InBio/SpeedFace Product Manual
- SASO IEC 60839-11 Alarm & Electronic Security Systems

---

## 12. Audiences

- IT Infrastructure Lead — controller / network design
- HR Director — credential lifecycle policy
- Security Officer — daily operations, incident response
- Data Protection Officer — PDPL biometric DPIA
- Branch Manager — operational lockdown, zone authorizations
- Procurement Lead — SKU & licensing economics
- Internal Audit — log review, compliance evidence
