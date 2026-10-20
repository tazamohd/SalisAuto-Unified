# Theme 13.W2.6 — CCTV & Video Surveillance for Service Bays

## Executive Summary

This document is the canonical reference for designing, procuring, installing, and operating CCTV and video-surveillance infrastructure across SalisAuto / SLIS-GMS workshops, parts warehouses, customer waiting lounges, perimeter fence-lines, and reception areas in the Kingdom of Saudi Arabia. It specifies camera densities per bay type, recommends Hikvision, Dahua, and Axis SKUs with KSA SAR pricing, defines ONVIF Profile S/T/G integration patterns with SLIS-GMS video-evidence workflows, and addresses Personal Data Protection Law (PDPL) compliance including signage, retention limits, data subject access requests, and the High Commission for Industrial Security (HCIS) requirements that apply to larger facilities. The document also covers the AI-analytics layer — license-plate recognition for service-arrival logging, dwell-time analytics for waiting-lounge UX, and forensic search to resolve damage disputes.

## Table of Contents

1. Why CCTV Matters in a Workshop Context
2. Camera Densities & Placement per Zone
3. Camera Technology & SKU Selection
4. Network Video Recorder (NVR) Architecture
5. ONVIF Integration with SLIS-GMS
6. PDPL & HCIS Compliance
7. AI Analytics — ANPR, Dwell-Time, Forensic Search
8. Vendor Matrix — Hikvision, Dahua, Axis in KSA
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why CCTV Matters in a Workshop Context

### 1.1 The five business reasons

Video surveillance in an automotive service workshop is not an undifferentiated "security" expense. It serves five distinct, quantifiable business functions, each with its own ROI calculation:

- **Damage-dispute resolution** — Customer-vehicle damage allegations (door dings, scratches, missing trim) are the single most expensive customer-service friction in service operations. A typical SalisAuto site receives 8-15 such complaints per month. Without video, ~40% are paid out at SAR 800-3,500 each (combined annual exposure SAR 75,000-225,000). With proper video coverage and a 30-second pre-/post-receipt clip protocol, pay-out rate drops to 5-8%.
- **Parts shrinkage prevention** — KSA workshop parts shrinkage runs 0.8-2.4% of parts revenue absent surveillance. Coverage of the parts counter, receiving dock, and tool crib brings it to 0.1-0.3%. On a SAR 4.5M annual parts revenue, that's SAR 35,000-95,000 recovered.
- **Workshop safety incident reconstruction** — Lift drops, fluid spills, slips, and tool injuries are investigated by HCIS (for HCIS-scoped facilities) and by GOSI for workers-compensation claims. Video evidence accelerates resolution and reduces premium impact.
- **Workmanship quality assurance** — Selective review of bay video lets the service manager investigate "the customer says it wasn't tightened" disputes objectively.
- **Insurance premium reduction** — Tawuniya and Bupa property/business interruption policies discount 4-9% with documented CCTV coverage meeting their specifications.

### 1.2 The five reasons CCTV projects fail

Workshop CCTV projects that fail to deliver the above ROI typically share one or more of:

- Insufficient resolution at the relevant distance (the parts-counter camera at 8m with a 2MP wide-angle lens cannot read invoice numbers)
- No night-vision coverage of bays that run a second shift or overnight emergency repairs
- Storage retention shorter than the average dispute-discovery interval (customer complains 18 days after pickup; footage is gone after 14)
- No documented access-control over who can review footage (PDPL violation)
- No integration with the DMS, so investigating a specific RO requires manual time-line scrubbing

This document addresses each.

---

## 2. Camera Densities & Placement per Zone

### 2.1 Coverage map per zone type

| Zone | Recommended camera count | Resolution per camera | Coverage objective |
|------|--------------------------|------------------------|--------------------|
| Service bay (3.5m × 6m) | 2 (one per long wall) | 4MP minimum | Full lift area, both vehicle flanks |
| Service-write-up lane | 1 per lane | 4MP + ANPR | Plate capture + advisor walk-around |
| Parts counter | 2 (counter face + customer side) | 4MP, faces readable to 4m | Cash/parts handover capture |
| Parts warehouse / receiving | 1 per 60 m² + 1 dock door | 4MP | Inventory movement, dock activity |
| Tool crib | 1 covering door + 1 covering shelving | 4MP | Tool checkout/return |
| Reception/waiting | 2 (entrance + seating area) | 4MP, faces ≥3m | Visitor flow, complaint reconstruction |
| Cashier station | 1 over-shoulder + 1 customer-side | 4MP | Cash drawer + faces |
| Customer-vehicle parking | 1 per 12 stalls | 4MP + ANPR on entry/exit | Damage-dispute reference |
| Perimeter fence | 1 per 30m of fence + corners | 4MP IR + thermal optional | Intrusion detection |
| Server room | 1 covering rack-row entry | 2MP | HCIS/audit compliance |

A representative 8-bay SalisAuto branch needs **34-42 cameras**.

### 2.2 ASCII placement diagram — service bay

```
  +-------------------- 6.0 m ---------------------+
  | CAM-A (4MP dome,                CAM-B (4MP dome|
  |   ceiling, ↘ toward             ceiling, ↙ from
  |   driver-side)                  passenger-side)|
  |       \                                 /      |
  |        \   +------ LIFT POST ------+   /       |
  |         \  |                       |  /        |
  |          \ |   VEHICLE             | /         |
  3.5         \|                       |/          |
  m            +-----------------------+           |
  |            |    LIFT POST          |           |
  |                                                |
  | Bay door (roll-up)         Tech workbench      |
  +------------------------------------------------+
```

Two cameras per bay, ceiling-mounted at opposite long-wall corners, angled 30-40° down. This eliminates the blind side under the lift and gives both vehicle flanks for damage-dispute reconstruction.

### 2.3 Lens selection

- **Service bays:** 2.8mm fixed-focal dome, 102° HFOV — covers full bay from 3.5m ceiling.
- **Parts counter (customer side):** 4mm bullet — narrower FOV concentrates resolution on faces and currency.
- **Perimeter:** 6mm or motorized varifocal 2.7-13.5mm — long-range plate/face capture.
- **ANPR:** dedicated 8-12mm lens with IR-cut filter, GPU-assisted plate decode.

---

## 3. Camera Technology & SKU Selection

### 3.1 Resolution-vs-distance reality

A 4MP (2688×1520) camera produces ~62 pixels per meter at 8m on a typical 2.8mm lens. Forensic-grade face identification requires ~80 px/face (~25cm vertical → 80 px), achievable to ~6.5m. Number-plate recognition requires ~150 px across the plate (520mm KSA plate → 150 px), achievable to ~5.5m on the same lens. Beyond these distances, upgrade to 8MP or to a narrower-FOV lens.

### 3.2 Recommended SKUs per zone

| Zone | SKU | Sensor | Lens | Night IR | KSA SAR ex-VAT |
|------|-----|--------|------|----------|----------------|
| Service bay | Hikvision DS-2CD2143G2-IS (4MP AcuSense dome) | 1/3" CMOS | 2.8mm fixed | 30m IR | 520-680 |
| Service bay (premium) | Axis M3216-LVE (4MP dome, IK10) | 1/3" CMOS | 3.4-8.9mm varifocal | 20m IR | 2,400-2,850 |
| Parts counter | Dahua IPC-HFW3441T-ZAS (4MP varifocal bullet) | 1/3" CMOS | 2.7-13.5mm | 60m IR | 880-1,050 |
| Reception | Hikvision DS-2CD2746G2-IZS (4MP varifocal turret) | 1/2.7" CMOS | 2.8-12mm | 40m IR | 1,050-1,250 |
| Perimeter | Hikvision DS-2CD2T87G2-L (8MP ColorVu bullet) | 1/1.8" CMOS | 4mm fixed | Full color 24/7 | 1,650-1,950 |
| ANPR / write-up lane | Dahua ITC237-PW6M-IRLZF1050 | 1/1.8" CMOS | 10-50mm motorized | IR + supplemental | 4,800-5,800 |
| Perimeter thermal | Axis Q1942-E PT 35mm | Thermal | 35mm | n/a | 38,000-46,000 |
| Tool crib | Hikvision DS-2CD2143G2-IS | 1/3" CMOS | 2.8mm fixed | 30m IR | 520-680 |

### 3.3 Power — PoE vs PoE+

All cameras above are PoE (IEEE 802.3af, ~13W) except the ANPR camera which needs PoE+ (802.3at, ~25W). The PoE switch budget must include 30% headroom; a 24-port PoE+ switch at 370W total budget supports 24 standard cameras with margin, or 16 cameras plus 4 ANPR/heated.

---

## 4. Network Video Recorder (NVR) Architecture

### 4.1 Storage math

| Variable | Value |
|----------|-------|
| Resolution | 4MP (2688×1520) |
| Codec | H.265+ (smart streaming) |
| Bitrate (motion-mixed) | ~3.5 Mbps |
| Hours/day | 24 |
| Days retained | 30 |
| Per-camera storage | ~1.13 TB |

For a 40-camera branch: ~45 TB raw. Apply RAID-5 overhead (1 disk parity): provision ~56 TB raw across 8× 8TB drives, or 6× 12TB drives. With ANPR and bay cameras at 6MP/upgraded streams, plan 75-90 TB raw.

### 4.2 Recommended NVR SKUs

| Tier | SKU | Channels | Bays | RAID | SAR ex-VAT |
|------|-----|----------|------|------|------------|
| Small branch (≤16 cam) | Hikvision DS-7716NXI-I4/16P | 16 | 4 × HDD | RAID 0/1/5 | 3,800-4,400 |
| Medium branch (32 cam) | Hikvision DS-9632NI-I8 | 32 | 8 × HDD | RAID 0/1/5/6/10 | 7,800-8,900 |
| Large branch / multi-site | Dahua NVR608-64-4KS2 | 64 | 8 × HDD | RAID 0/1/5/6/10/50 | 11,500-13,500 |
| Enterprise / VMS | Milestone XProtect Express+ on Dell PowerEdge R250 | 48+ | 4 × 12TB | hardware RAID-5 | 38,000-48,000 |
| HDD (Surveillance grade) | WD Purple Pro 12TB WD121PURP | n/a | n/a | n/a | 1,650-1,850 |

### 4.3 NVR redundancy

For any branch processing > SAR 8M/year in service revenue, deploy dual NVRs with N+1 stream duplication, or a primary NVR with footage rsync'd nightly to a central VMS at the corporate datacentre. The catastrophic loss-of-evidence scenario (single NVR drive controller failure during a damage-dispute window) is not theoretical; it has happened twice in the SalisAuto network.

---

## 5. ONVIF Integration with SLIS-GMS

### 5.1 ONVIF Profile selection

ONVIF defines profiles; SLIS-GMS uses:

- **Profile S** — Live streaming, PTZ control. Used by the security-operator console.
- **Profile T** — Advanced video, H.265, analytics metadata, motion zones. Used by the AI analytics ingest.
- **Profile G** — Edge storage and playback. Used by branches without central NVR.
- **Profile M** — Metadata and analytics. Used by the ANPR-to-DMS bridge.

All recommended cameras and NVRs above support Profile S+T at minimum.

### 5.2 The SLIS-GMS video-evidence workflow

```
  +-----------+   +--------------+   +----------------+   +-----------+
  |  Camera   |-->|     NVR      |-->|  VMS / archive |-->|  SLIS-GMS |
  |  (ONVIF)  |   |  (retain 30d)|   | (retain 365d)  |   | RO ↔ clip |
  +-----------+   +--------------+   +----------------+   +-----------+
        |                                                       |
        +---- ANPR plate decode ---> SLIS-GMS service arrival --+
        +---- Motion events ------> SLIS-GMS audit log ---------+
```

When a service advisor opens a Repair Order, SLIS-GMS records a timestamp and the write-up-lane camera ID. The "Attach video receipt" UI button calls the NVR's ONVIF playback endpoint with `±60 seconds around RO open`, snips the clip via the VMS export API, and stores the H.265 file in the RO's evidence folder. On RO close, a second clip is captured for vehicle handover. Both clips remain attached to the RO indefinitely.

### 5.3 ANPR-to-DMS plate matching

The ANPR camera at the service-write-up lane decodes the plate and publishes via MQTT to the SLIS-GMS bus. The DMS searches the customer-vehicle table; if matched, the advisor's screen pre-populates with last RO, last service date, and warranty status. A 200ms latency target is met by 4MP ANPR with on-camera plate decode (Dahua ITC family) rather than NVR-side decode.

---

## 6. PDPL & HCIS Compliance

### 6.1 PDPL (Personal Data Protection Law, KSA, in force 14 Sep 2023)

CCTV footage is "personal data" under PDPL Article 1 because individuals are identifiable from it. SalisAuto must:

- **Publish a Notice** — visible signage at every entrance and in every monitored zone, in Arabic and English, stating: who is the controller (SalisAuto legal entity), why footage is captured, who can access it, retention period, and the contact for data-subject requests. Recommended sign size: minimum A4 at entrances, A5 at sub-zones.
- **Establish a lawful basis** — under PDPL, the basis is "legitimate interests" (security, asset protection, dispute resolution) plus, for ANPR-DMS matching, "performance of a contract" (the service appointment).
- **Limit retention** — the default is 30 days. Specific clips tied to an RO, an incident, or a complaint may be retained for the full statute of limitations on the underlying matter (typically 1-3 years for civil claims).
- **Honor Data Subject Rights (DSR)** — a customer can request a copy of their footage (Article 4). SalisAuto must respond within 30 days, redact other identifiable individuals (faces of other customers/staff blurred), and either deliver via a secure portal or in-person on request.
- **Restrict access** — only named, role-permissioned staff (Branch Manager, Security Officer, HR Director, DPO) may review footage. Every review must be logged with reviewer ID, RO/incident reference, and reason.
- **Notify SDAIA on breach** — any unauthorized disclosure of footage within 72 hours.

### 6.2 HCIS (High Commission for Industrial Security)

HCIS coverage applies to industrial facilities, fuel depots, and selected service categories. SalisAuto sites with fuel storage > 5,000 L or holding > 50 tonnes of hazardous fluids fall in scope. HCIS Spec CCT-201 requires:

- Perimeter coverage with no blind zones > 2m
- 30-day minimum on-site retention plus 90-day off-site backup
- Independent power to the NVR (UPS + genset)
- Audit log of all camera offline events > 5 minutes
- Annual third-party audit

Most SalisAuto service-only sites are out of HCIS scope but enter scope if collocated with parts-distribution warehouses holding > 50t of lubricants/fluids.

### 6.3 The signage template

| Element | Required text (Ar/En) |
|---------|------------------------|
| Header | "تنبيه: المراقبة بالفيديو / NOTICE: Video Surveillance" |
| Purpose | "لأغراض الأمن وحماية الأصول وتسوية النزاعات / For security, asset protection, and dispute resolution" |
| Controller | "SalisAuto Co. (CR 1010xxxxxxx)" |
| Retention | "تُحفظ التسجيلات لمدة 30 يومًا / Recordings retained 30 days" |
| Contact | "dpo@salisauto.sa  |  +966 11 xxx xxxx" |

---

## 7. AI Analytics — ANPR, Dwell-Time, Forensic Search

### 7.1 ANPR (Automatic Number Plate Recognition)

KSA plates have a stable format (3 letters + 4 digits, Arabic-Latin bilingual). The recommended ANPR camera (Dahua ITC237) achieves 96-98% read accuracy on the bilingual band at distances 4-8m, day and night, with on-camera GPU. Integration with SLIS-GMS yields:

- Service-write-up auto-population (200 ms target)
- Workshop dwell-time tracking (entry plate → exit plate timestamp)
- Repeat-visitor identification for marketing
- Customer-parking duration analytics

### 7.2 Dwell-time analytics

Heat-map and dwell-time analytics on the waiting-lounge cameras (a feature standard on Hikvision DeepinView and Axis ARTPEC-8 platforms) reveal:

- Average customer wait time and 95th percentile
- Seating-zone utilization (which seats fill first; which never fill — informing layout)
- Coffee-bar peak hours (informing staffing)

A SalisAuto Riyadh-Olaya pilot reduced average wait time from 38 min to 24 min after dwell-analytics surfaced an unstaffed advisor-handoff bottleneck.

### 7.3 Forensic search

Hikvision AcuSense and Axis ACAP allow filtered search ("find any human entering this zone between 02:00 and 06:00 last Tuesday", "find any red sedan parked > 4 hours"). For damage-dispute investigation this collapses 6 hours of manual scrubbing to under 5 minutes.

---

## 8. Vendor Matrix — Hikvision, Dahua, Axis in KSA

| Criterion | Hikvision | Dahua | Axis |
|-----------|-----------|-------|------|
| KSA distributor | Saudi Business Machines, Almasa, Logicom | Almoayed Tech, Hala Trading | Axis Communications ME (Dubai) + KSA partners |
| Price index (per equivalent SKU) | 1.0x | 0.85-0.95x | 2.8-3.5x |
| AI camera depth | Very deep (AcuSense, DeepinView) | Deep (WizMind, WizSense) | Premium (ACAP open platform) |
| Integration openness | ONVIF Profile S/T/G; HikCentral closed | ONVIF Profile S/T/G; DSS Pro semi-open | ONVIF + open ACAP SDK |
| US-government concerns (NDAA Section 889) | Banned for US-federal use | Banned for US-federal use | NDAA-compliant |
| KSA government tender eligibility | Yes (most tenders) | Yes (most tenders) | Yes |
| SASO certification | Yes | Yes | Yes |
| Local support response | 4-8 hour | 4-12 hour | 24-48 hour |
| Recommended for SalisAuto branches | Yes (primary) | Yes (secondary) | Premium / perimeter only |

### 8.1 The mixed-vendor design

The SalisAuto reference design is Hikvision-primary (volume cameras + NVR), Dahua-secondary (ANPR specialists), and Axis at the security-sensitive perimeter (thermal cameras at fuel depots, cashier-zone reception). This balances unit cost, AI depth, and the geo-political risk of relying on a single Chinese vendor for security infrastructure.

---

## 9. Use Cases

### Use Case 1 — Customer claims a scratch on the rear quarter-panel that "wasn't there at drop-off"

Three days after RO close, a customer returns claiming damage caused during service. The Service Manager opens the RO in SLIS-GMS, clicks "Video evidence", selects "RO open clip" and "RO close clip". The pre-service clip clearly shows the scratch was present at drop-off (the advisor noted "minor scuff" but did not photograph it). The Service Manager exports the 60-second clip with a watermark to PDF and sends to the customer. The complaint is withdrawn. No payout. Total time: 9 minutes. Without CCTV: 4-week investigation, likely SAR 1,800 goodwill payout.

### Use Case 2 — Parts shrinkage investigation

The October parts inventory shows a SAR 24,000 variance. The Parts Manager runs a forensic-search query on the parts-counter NVR: "find all human activity at the after-hours counter between 18:00 and 06:00 in October". The query returns 47 events; reviewing reveals a tech entering the counter 11 times after-hours during the month, all aligned with cleaning-shift attendance. HR and Loss Prevention review the video and identify a pattern. The matter is referred to internal investigation. Variance source identified in 3 hours of review (vs. weeks of inventory recounts).

### Use Case 3 — PDPL data-subject access request

A customer files a written request under PDPL Article 4 asking for "all video footage of me on your premises". The DPO retrieves the customer's RO history, identifies the three visit dates, pulls clips from the NVR covering reception and write-up lane on those dates (clips totaling 28 minutes), runs each through the VMS face-blur tool to redact other individuals, and delivers via the secure customer portal. Response time: 14 days (PDPL allows 30). Documented in the DSR log. Compliance maintained.

---

## 10. Related Topics

- Theme 13.W2.1 — UPS & Power Protection (NVR power continuity)
- Theme 13.W2.2 — Structured Cabling (PoE infrastructure, Cat6A runs)
- Theme 13.W2.3 — Server Room Design (NVR rack placement)
- Theme 13.W2.7 — Access Control Systems (CCTV + ACS unified ops)
- Theme 09 — PDPL Compliance (cross-reference)
- Theme 11 — HR Module (CCTV review-access permissioning)

---

## 11. Sources

- Personal Data Protection Law (Royal Decree M/19, 2021; amended 2023)
- SDAIA PDPL Implementing Regulations (2023)
- HCIS Industrial Security Directives — Spec CCT-201
- Hikvision Product Catalogue KSA Edition 2025
- Dahua Technology MENA Solutions Guide 2025
- Axis Communications Saudi Arabia partner list
- ONVIF Specification — Profiles S, T, G, M
- SASO IEC 62676-1 Video Surveillance Standards

---

## 12. Audiences

- IT Infrastructure Lead — NVR/network design and procurement
- Branch Manager — daily operations, signage compliance
- Loss Prevention / Security Officer — review workflow, incident response
- Service Manager — damage-dispute resolution
- Data Protection Officer — PDPL compliance, DSR fulfillment
- HR Director — review-access permissioning, incident HR follow-up
- Finance — insurance premium negotiation, ROI tracking
