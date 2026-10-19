# Theme 13.2 — Network & Connectivity

## Executive Summary

SalisAuto is a browser-first, real-time platform. The customer experience is gated by the customer's network: bandwidth determines how fast pages load, latency determines how snappy the UI feels, jitter determines whether the WebSocket connection survives a heavy upload, packet-loss determines whether a barcode scan registers, and WiFi coverage determines whether the technician in Bay 18 can sync a photo before the customer asks. This document specifies the network architecture for SalisAuto deployments: the per-portal bandwidth budget, the WiFi planning approach for the physically challenging service-bay environment (reinforced concrete, metal vehicles, EM interference from welding and lifts), the 4G/5G failover design, the SD-WAN considerations for multi-site customers, and the latency targets for the real-time WebSocket and MQTT layers. The document is opinionated — it names equipment, it specifies coverage densities, it gives the customer's IT lead a defensible architecture rather than a menu of options. Customers who deploy to the specifications in this document are eligible for performance SLAs; customers who deviate are still supported but performance commitments are reduced. The network is half of the platform.

## Table of Contents

1. The Network Reference Architecture
2. Bandwidth Budgeting per Portal
3. WiFi Coverage Design for Service Bays
4. 4G/5G Failover Strategy
5. SD-WAN for Multi-Site Customers
6. WebSocket & MQTT Latency Requirements
7. VLAN, Segmentation & PCI Scope
8. Edge Hardware Recommendations
9. Network Monitoring & Performance Telemetry
10. Use Cases
11. Related Topics
12. Sources
13. Audiences

---

## 1. The Network Reference Architecture

### 1.1 The four-layer model

Every SalisAuto deployment follows a standard four-layer model:

```
                  +--------------------------------+
                  | Layer 4 — SalisAuto Cloud      |
                  | (AWS me-south-1 / eu-west-1)   |
                  +-------------+------------------+
                                |
                          Internet (BGP)
                                |
                  +-------------v------------------+
                  | Layer 3 — Site Edge / SD-WAN   |
                  | (FortiGate / Meraki / Cisco)   |
                  | + Primary ISP + 4G/5G failover |
                  +-------------+------------------+
                                |
                  +-------------v------------------+
                  | Layer 2 — Distribution         |
                  | PoE+ switches, VLANs           |
                  | (Cisco Catalyst, Aruba CX)     |
                  +-------------+------------------+
                                |
                  +-------------v------------------+
                  | Layer 1 — Access               |
                  | WiFi APs, wired runs to desks  |
                  | IoT MQTT gateway, IP cameras   |
                  +--------------------------------+
```

### 1.2 The dual-ISP requirement

SalisAuto's Recommended-tier network design specifies **dual ISP** at every site: a primary fibre connection (STC Business or Mobily Business) and a 4G/5G failover (typically the other operator to avoid correlated outages). The dual-ISP architecture is non-optional for any site with SLA commitments, fleet-management contracts, or after-hours kiosks.

### 1.3 The VLAN baseline

A minimum-viable VLAN map for a SalisAuto site:

| VLAN ID | Purpose | Tier |
|---------|---------|------|
| 10 | Corporate / staff PCs and laptops | All |
| 20 | POS / Payment (PCI scope) | All |
| 30 | Guest WiFi (customers in lobby) | All |
| 40 | Workshop tablets and bay scanners | All |
| 50 | Signage and Kiosks | Recommended+ |
| 60 | IoT (MQTT, sensors, cameras) | Recommended+ |
| 70 | OBD/Diagnostic equipment (workshop floor) | Premium |
| 99 | Management (switch/AP/firewall admin) | All |

Each VLAN has its own broadcast domain, DHCP scope, firewall policy and (where appropriate) bandwidth quota.

---

## 2. Bandwidth Budgeting per Portal

### 2.1 The per-user budget

SalisAuto's portals are heterogeneous in their bandwidth appetite. The Service Advisor portal is the heaviest because of inspection-photo uploads; the Customer portal is the lightest because most of it is text and forms. The bandwidth budget per concurrent user (peak, not average):

| Portal | Peak Down | Peak Up | Notes |
|--------|-----------|---------|-------|
| Service Advisor (`/service-advisor`) | 4-6 Mbps | 2-3 Mbps | Up dominated by photo upload; down by parts catalogue image loads |
| Technician Tablet (`/technician-portal`) | 2-3 Mbps | 4-6 Mbps | Up dominated by inspection photo + video upload |
| Manager Dashboard (`/manager-dashboard`) | 3-5 Mbps | 0.5 Mbps | Down dominated by KPI charts and live ops feed |
| Kiosk (`/kiosk-checkin`) | 1-2 Mbps | 0.3 Mbps | Light, mostly form interactions |
| Customer Portal (`/customer-portal`) | 1-2 Mbps | 0.3 Mbps | Light, predominantly text |
| Cashier (`/cashier`) | 1-2 Mbps | 0.5 Mbps | Receipt printing is local, network for sync only |
| Parts (`/parts-manager`) | 2-4 Mbps | 0.5 Mbps | Parts catalogue browsing |
| Digital Signage display | 0.5-1 Mbps | minimal | Mostly cached content |
| AR Overlay (`/ar-overlay`) | 8-12 Mbps | 8-12 Mbps | Live AR model streaming |
| VR Showroom (`/vr-showroom`) | 20-30 Mbps | 1 Mbps | Down-only initial asset load |
| WebSocket real-time | 0.1 Mbps continuous | 0.05 Mbps | Low bandwidth but latency-sensitive |
| MQTT IoT (per 10 sensors) | 0.01 Mbps | 0.05 Mbps | Tiny but persistent |

### 2.2 The site-aggregate calculation

A 40-bay dealership with the recommended-tier deployment running at peak operates:
- 8 Service Advisor sessions = 8 * 5 Mbps down + 2.5 Mbps up = 40 down / 20 up
- 20 Technician tablet sessions = 20 * 2.5 Mbps down + 5 Mbps up = 50 down / 100 up
- 4 Manager dashboards = 4 * 4 + 0.5 = 16 down / 2 up
- 2 Kiosks = 2 * 1.5 + 0.3 = 3 down / 0.6 up
- 4 Cashier sessions = 4 * 1.5 + 0.5 = 6 down / 2 up
- 3 Parts sessions = 3 * 3 + 0.5 = 9 down / 1.5 up
- 4 Signage displays = 4 * 0.75 = 3 down
- ~120 connected IoT sensors via MQTT gateway = 0.12 down / 0.6 up

**Aggregate peak: ~127 Mbps down / ~127 Mbps up**

Apply a contention overhead (1.4x for headroom) → **180 Mbps symmetric** is the recommended ISP commitment for a 40-bay dealership. STC Business fibre at 200/200 Mbps is the standard recommended product (KSA SAR 1,200-1,500/month).

### 2.3 The smaller-site budget

An 8-bay independent garage runs at 30-40 Mbps peak. STC Business fibre at 100/100 Mbps (SAR 600-800/month) is sufficient. The 4G failover (Mobily Business mobile broadband, SAR 200-300/month) provides degraded-but-acceptable continuity at 25-50 Mbps.

### 2.4 The flagship-site budget

A flagship OEM dealership with the Premium tier and AR/VR adoption needs 300-500 Mbps symmetric (200 Mbps primary fibre + 200 Mbps secondary fibre + 100 Mbps 5G failover). Dual-fibre with active/active SD-WAN is the recommended design.

---

## 3. WiFi Coverage Design for Service Bays

### 3.1 Why service-bay WiFi is hard

A modern dealership workshop is one of the most hostile environments for WiFi:
- **Reinforced concrete** floor and ceiling slabs (RF attenuation 10-20 dB per slab)
- **Steel rebar** in walls reflects and re-radiates signals
- **Vehicles** are large mobile metal objects that block and reflect
- **Hoists / lifts** when in raised position create a metal canopy
- **Welding equipment** and arc-welding produce broad-spectrum EM interference
- **Compressors** and air-tools produce high-frequency noise
- **Variable-frequency drives** in alignment machines generate interference at 2.4 GHz
- **Microwaves** in the staff canteen (always located right next to the bay wall)
- **Adjacent dealerships'** WiFi networks compete for the same spectrum

Result: WiFi designed for an office (one AP per ~1500 sq ft) fails in workshops. Workshop WiFi requires **2-3x the AP density** of an office.

### 3.2 The site-survey requirement

Every new SalisAuto deployment includes a mandatory pre-installation WiFi site survey. The survey:
- Uses Ekahau Sidekick 2 or Aruba Wireless Survey Tool
- Measures signal strength at every bay, lift position, parts aisle and lobby seat
- Identifies dead zones, interference sources and channel collisions
- Produces a heat-map deliverable that drives AP placement and count
- Repeats after installation to verify

The survey is included in the implementation partner's scope; SalisAuto provides the methodology and the verification template.

### 3.3 AP density and placement

Recommended density:
- **Service bay area**: 1 AP per 6-8 bays (typically wall-mounted at 3.5m height, between bays not above them — above is blocked by the bay's overhead infrastructure)
- **Parts warehouse**: 1 AP per 200-300 sq m (depending on shelving height — high-stacked storage needs more)
- **Office / advisor area**: 1 AP per 150-200 sq m
- **Customer lobby**: 1 AP per 200 sq m (lower density acceptable, guest VLAN)

A 40-bay dealership with a 600 sq m parts warehouse, 200 sq m office and 150 sq m lobby needs approximately:
- 6 APs for bays (40 bays / 7 per AP)
- 3 APs for parts warehouse
- 2 APs for office
- 1 AP for lobby
- **Total 12 APs**

### 3.4 AP SKU recommendations

| Tier | SKU | Standard | Notes | KSA SAR ex-VAT |
|------|-----|----------|-------|----------------|
| Minimum | Ubiquiti U6-Lite | WiFi 6 | 1.5 Gbps aggregate, 2x2 MU-MIMO | 380-450 |
| Recommended | Ubiquiti U6-LR | WiFi 6 | 3 Gbps aggregate, 4x4 MU-MIMO, long-range | 580-680 |
| Recommended (alt) | Aruba Instant On AP25 | WiFi 6 | Cloud-managed, easy onboarding | 720-820 |
| Premium | Aruba AP-655 | WiFi 6E | Tri-band (2.4/5/6 GHz), advanced QoS | 2,400-2,800 |
| Premium (alt) | Cisco Meraki MR57 | WiFi 6E | Cloud-managed, advanced analytics | 3,200-3,800 |

### 3.5 Channel planning

- 2.4 GHz: limited to channels 1, 6, 11 (KSA spectrum allocation). Used for legacy IoT only.
- 5 GHz: 25 channels available (UNII-1/2/2E/3). Used for tablets, PCs, signage.
- 6 GHz (WiFi 6E): 24 additional 20-MHz channels, available in KSA from 2024 per CITC ruling. Used for premium-tier high-bandwidth clients only.

Channel planning is automated by the WiFi controller (Aruba, Meraki, UniFi Network Application) using DFS (Dynamic Frequency Selection) and automatic channel selection, but the site-survey identifies fixed sources of interference (welding bays, microwaves) that benefit from manual channel placement.

### 3.6 Power-over-Ethernet

All APs are PoE+ (802.3at, 30W) — the WiFi 6E APs in the Premium tier require PoE++ (802.3bt, 60W). The PoE budget must be planned at the switch:
- 12 APs * 20W typical = 240W PoE budget required
- Cisco Catalyst CBS350-48FP delivers 740W total PoE budget — sufficient
- Each switch port: 25W (PoE+) or 60W (PoE++) capacity

### 3.7 Roaming

Tablets and mobile devices roam between APs as technicians walk between bays. The roaming must be seamless — the technician must not be required to re-authenticate. The WPA3-Enterprise authentication with the customer's RADIUS server (or the cloud RADIUS-as-a-Service from the WiFi vendor) supports fast-transition (802.11r) for sub-50ms handoff. The Recommended tier requires this; the Minimum tier accepts ~200ms handoff which is acceptable for short tablet sessions.

---

## 4. 4G/5G Failover Strategy

### 4.1 Why failover matters

KSA's fibre ISP uptime is typically 99.5-99.8% per quarter — meaning 1.5-4 hours of downtime per quarter on average. For a busy dealership, a 30-minute outage during the Saturday morning rush is a measurable revenue event. The 4G/5G failover converts these outages into transparent transitions.

### 4.2 The failover model

Two failover models are supported:

**Model A — Edge-router native failover (Minimum tier)**
- A single edge router (e.g., Cradlepoint AER2200, Cisco IR1101, Teltonika RUTX50) with primary WAN on fibre and secondary WAN on built-in 4G/5G modem
- Failover triggered by WAN-link probe failure (configurable, typically 3 failed pings to 8.8.8.8 over 15 seconds)
- Failback triggered by primary WAN-link recovery + 5-minute stability window
- The failover is observed by SalisAuto operations (the platform monitors session-source IPs and emits an event)

**Model B — SD-WAN with active/active (Recommended tier+)**
- Two ISPs run continuously, traffic balanced across both
- Application-aware routing: WebSocket and MQTT traffic preferred over the lower-latency path; bulk file upload tolerates the slower path
- Sub-second failover (no user-visible interruption)
- See Section 5

### 4.3 4G/5G operator selection

The failover operator should be **different from the primary fibre operator** to avoid correlated outages (a major STC infrastructure fault that takes out fibre often also takes out STC mobile). Recommended combinations:

- Primary STC Business fibre + Mobily Business 5G failover
- Primary Mobily Business fibre + STC Business 5G failover
- Primary STC Business fibre + Zain Business 4G failover

5G availability is improving rapidly in KSA major cities (full Riyadh, Jeddah, Dammam, Khobar coverage; partial Madinah, Makkah, Buraidah). Outside these cities, 4G LTE is the failover technology.

### 4.4 The data SIM specification

Failover SIMs are M2M-class with the following minimum specifications:
- Static APN with IPSec to SalisAuto cloud (or to the SD-WAN headend)
- 50 GB/month data allowance minimum (most sites consume 5-15 GB/month in normal failover use)
- Auto-top-up to 100 GB if consumed
- M2M tariff (not consumer) for SLA and APN customisation

KSA monthly cost: SAR 200-400 per SIM depending on operator and bundle.

### 4.5 Failover testing

Failover must be tested:
- Weekly automated test (the SD-WAN appliance briefly fails the primary link and verifies the secondary)
- Monthly observed test (an engineer disconnects the primary fibre at the demarcation point and verifies seamless transition)
- Quarterly tabletop with the Section 12.2 (DR theme) tabletop exercise

A failover that has never been tested is a failover that doesn't work.

---

## 5. SD-WAN for Multi-Site Customers

### 5.1 When SD-WAN is required

SD-WAN becomes the right architecture when:
- The customer operates 3 or more sites
- Sites need to communicate (e.g., the parts warehouse in Riyadh feeds the Jeddah dealership)
- Application-aware routing matters (WebSocket and MQTT prioritised over bulk traffic)
- Centralised security policy is required
- Cloud-edge integration matters (direct break-out to SalisAuto cloud from the SD-WAN edge, not via a backhauled head office)

Single-site customers can deploy a single edge router with built-in failover; SD-WAN is overkill.

### 5.2 SD-WAN vendor options

| Vendor | Product | Notes | KSA SAR |
|--------|---------|-------|---------|
| Fortinet | FortiGate 100F + FortiManager + FortiAnalyzer | Strong KSA channel via Almutlaq; integrated NGFW + SD-WAN | 28,000-34,000 capex + 8,000-12,000 subscription/y per site |
| Cisco Meraki | MX85 + Dashboard | Cloud-managed, easy multi-site, good KSA support via Cisco partners | 12,000-18,000 capex + 5,000-7,000 subscription/y per site |
| Cisco Catalyst | C8200-1N-4T + vManage | Enterprise-grade, complex but powerful | 22,000-32,000 capex + 9,000-13,000 subscription/y per site |
| HPE Aruba | EdgeConnect SD-WAN | Strong WAN-optimisation, partner via Almutlaq | 24,000-30,000 capex + 7,000-10,000 subscription/y per site |
| Versa | Versa SD-WAN (via STC Business) | Managed-service from STC, no upfront capex | SAR 4,000-7,000/month per site managed |

### 5.3 The application-aware routing matrix

A typical SD-WAN policy:

| Application | Primary path preference | Secondary | QoS |
|-------------|------------------------|-----------|-----|
| SalisAuto WebSocket | Lowest-latency | Either | Highest priority |
| SalisAuto MQTT | Lowest-latency | Either | Highest priority |
| ZATCA invoice clearance API | Most reliable | Backup | High priority |
| Mada payment | Most reliable | Backup | Highest priority |
| Photo/video upload | Highest-bandwidth | Either | Medium priority |
| Office productivity (M365, Google Workspace) | Either | Either | Medium |
| Streaming media (YouTube, Netflix) | Cheaper path | n/a | Low priority |
| Guest WiFi | Cheaper path | n/a | Lowest, capped |

### 5.4 Cloud break-out

SalisAuto cloud-edge SaaS traffic should break out at the local SD-WAN edge — meaning a SalisAuto request from the Riyadh site goes Riyadh → SalisAuto cloud (AWS me-south-1) directly, not Riyadh → head office → SalisAuto cloud. This:
- Reduces latency
- Reduces head-office bandwidth requirements
- Distributes failure domains

The SalisAuto cloud-edge integration is documented in the Architecture topic (`_TOPIC_FULL/06_architecture.md`).

---

## 6. WebSocket & MQTT Latency Requirements

### 6.1 The latency budget

SalisAuto's real-time features (live job-progress updates, technician-to-advisor messaging, parts-availability lookup, MQTT IoT events) require sub-second end-to-end latency. The budget:

| Hop | Target | Note |
|-----|--------|------|
| Client → Edge (in-building) | < 5 ms | WiFi or LAN |
| Edge → ISP PoP | < 15 ms | STC Business fibre |
| ISP PoP → AWS me-south-1 | < 25 ms | KSA-hosted region |
| AWS internal (LB → service) | < 20 ms | SalisAuto's responsibility |
| Service → response → return | < 50 ms | Total |
| **End-to-end target** | **< 200 ms** | Sub-200ms feels instant |

### 6.2 Why latency, not bandwidth, dominates

A high-bandwidth, high-latency connection (satellite, 4G with poor signal) makes SalisAuto feel slow even though pages load. WebSocket round-trips compound: 10 small messages at 400ms each is 4 seconds of perceived delay even though total data is 5 KB. The site survey measures latency to AWS me-south-1, not just signal strength.

### 6.3 Jitter tolerance

WebSocket and MQTT tolerate up to ~30ms of jitter without user-visible impact. Above that, the platform's reconnection logic kicks in (the client reconnects, re-syncs state, briefly shows a "Reconnecting…" indicator). Jitter above 100ms causes user complaints. The SD-WAN application-aware routing keeps WebSocket on the lower-jitter path.

### 6.4 Packet loss

Acceptable packet loss for WebSocket: < 0.1%. Above 0.5%, the user experience degrades noticeably. Above 2%, the platform becomes unusable. The site survey measures sustained packet loss to AWS over a 60-second window.

### 6.5 Testing tools

- Network performance: SpeedTest CLI (Ookla)
- Latency to SalisAuto cloud: `mtr-go` or `pathping` to `api.salisauto.com`
- WebSocket performance: SalisAuto's hosted `/diagnostic/websocket-test` page (runs from the customer's browser, measures real-world WebSocket performance against the SalisAuto cloud)
- WiFi: Ekahau Insight (continuous), Wireshark (point-in-time)
- IoT: MQTT-Explorer for broker reachability and round-trip

---

## 7. VLAN, Segmentation & PCI Scope

### 7.1 The PCI scope boundary

VLAN 20 (POS / Payment) is in PCI DSS scope. Any device on that VLAN, any switch carrying that VLAN, and any firewall enforcing that VLAN's policy is in scope. The deliberate design:
- VLAN 20 contains: cashier PCs, PIN-pads, receipt printers (when network-attached)
- VLAN 20 does NOT contain: tablets, signage, IoT, kiosks (unless the kiosk takes payments — then the kiosk's payment subsystem is on VLAN 20 via a dedicated NIC)
- VLAN 20 traffic is explicitly firewalled: PIN-pads talk to acquirer IPs only; cashier PCs talk to SalisAuto cloud and the in-building PIN-pad/printer only

This is the same model described in `05_pos_hardware_integration.md`.

### 7.2 The IoT scope

VLAN 60 (IoT) is segmented because:
- IoT devices typically have weak security (default passwords, unpatched firmware)
- The MQTT broker is the single egress point — sensors talk only to the broker, not to the wider LAN
- An exploited IoT device cannot pivot to cashier or advisor PCs

### 7.3 The guest WiFi scope

VLAN 30 (guest) is firewalled to allow only internet access. It cannot reach any other VLAN. The guest SSID is rate-limited (10 Mbps per device, 50 Mbps aggregate) so customer streaming does not impact business traffic.

### 7.4 The management VLAN

VLAN 99 (management) carries switch, AP, and firewall management traffic. It is reachable only from a designated jumphost. The customer's IT admin connects to the jumphost via VPN to manage the network — they cannot directly access management interfaces from a workstation.

---

## 8. Edge Hardware Recommendations

### 8.1 The site-edge appliance matrix

| Tier | Appliance | Throughput | Notes | KSA SAR |
|------|-----------|------------|-------|---------|
| Minimum (small garage) | Teltonika RUTX50 | 200 Mbps | Industrial router with built-in 5G, dual WAN | 3,200-3,800 |
| Minimum (small garage, no 5G) | Cisco RV340 | 900 Mbps | Dual-WAN, VPN, no built-in cellular | 1,400-1,800 |
| Recommended | Fortinet FortiGate 60F | 10 Gbps (firewall) | NGFW + SD-WAN built in | 8,000-10,000 |
| Recommended (alt) | Cisco Meraki MX67 | 450 Mbps SD-WAN | Cloud-managed, dual-WAN | 6,500-8,000 |
| Premium | Fortinet FortiGate 100F | 20 Gbps firewall, 10 Gbps SD-WAN | NGFW + SD-WAN | 22,000-26,000 |
| Premium (alt) | Cisco Meraki MX85 | 1 Gbps SD-WAN | 12x 1GbE + 2x 10GbE | 18,000-22,000 |

### 8.2 The PoE+ switch matrix

| Use case | SKU | Ports | PoE budget | KSA SAR |
|----------|-----|-------|------------|---------|
| 8-bay garage | Cisco CBS350-24FP | 24 1GbE PoE+ | 370W | 3,800-4,500 |
| 40-bay dealership | Cisco CBS350-48FP | 48 1GbE PoE+ | 740W | 7,200-8,200 |
| 40-bay flagship | Aruba CX 6200F 48G PoE | 48 1GbE PoE+ + 4 10GbE SFP+ | 740W | 9,500-11,000 |
| High-bandwidth IoT/Signage | Cisco Catalyst 9300L | 48 1GbE PoE+ + 4 10GbE SFP+ | 880W | 18,000-22,000 |

### 8.3 The 4G/5G modem matrix

| Tier | SKU | Standard | Notes | KSA SAR |
|------|-----|----------|-------|---------|
| Built-in (small garage) | Teltonika RUTX50 internal | 5G NR | Used as primary edge | included |
| Add-on to existing edge | Cradlepoint AER2200 | LTE Cat 18 / 5G | M2M-grade, USB to edge | 4,800-5,800 |
| Add-on (premium) | Cradlepoint E3000 | 5G NR (mmWave) | High-bandwidth failover | 8,200-9,800 |

---

## 9. Network Monitoring & Performance Telemetry

### 9.1 The customer-facing dashboard

SalisAuto provides a per-customer network-health dashboard (within the Admin portal) that shows:
- Per-site uptime over the last 30 days
- Per-portal average page-load times (last 24 hours)
- WebSocket connection health (drops per hour)
- Concurrent users by portal
- Bandwidth utilisation
- Failover events

Data is collected via:
- Synthetic monitoring (SalisAuto-controlled probes from the customer's WiFi network, running 24/7)
- Real-user monitoring (RUM) — the browser reports navigation timings and resource load times
- Edge-appliance telemetry (where available — Meraki and Fortinet both expose APIs)

### 9.2 SalisAuto's SLA reference

Per-portal page-load p95 targets:
- Service Advisor — page-load p95 ≤ 3.5 seconds, time-to-interactive p95 ≤ 5 seconds
- Manager Dashboard — p95 ≤ 4.5 seconds
- Customer Portal — p95 ≤ 3 seconds
- Kiosk — p95 ≤ 2.5 seconds

If the customer's deployed network meets the specifications in this document, SalisAuto commits to these SLAs.

### 9.3 The customer's own monitoring

Customers with mature IT teams should layer their own monitoring:
- PRTG or LibreNMS for switch / AP health
- Grafana + Prometheus for SD-WAN telemetry
- ManageEngine OpManager for an integrated view

SalisAuto integrates with PagerDuty, Microsoft Teams and Slack for incident notifications — the customer can subscribe to network-health events via webhook.

---

## 10. Use Cases

### 10.1 Use Case — Dealership opens with insufficient bandwidth

A new dealership in Buraidah commissions SalisAuto on a 50/10 Mbps fibre connection. The site has 18 bays. Within a week, technician tablet sync is slow, photo uploads time out and advisors complain the work-order screen loads slowly. SalisAuto's network-health dashboard shows sustained 95% utilisation on the uplink during peak. The customer upgrades to 100/100 Mbps STC Business fibre. Issues resolve within the day of upgrade. Lesson: do the bandwidth budget *before* the site goes live, not after.

### 10.2 Use Case — WiFi dead zone in Bay 22

A 40-bay dealership in Jeddah reports that tablet sync regularly fails in Bay 22 — the back-left corner of the workshop. The site survey is repeated and discovers: Bay 22 is the alignment-machine bay. The variable-frequency drive in the alignment machine produces continuous broadband interference at 2.4 GHz that desensitises any AP within 4m. Solution: move the nearest AP to a 5 GHz-only configuration, install a dedicated AP on a side wall 5m from the alignment machine, channel-plan around the interference source. Issue resolved.

### 10.3 Use Case — 4G failover saves Saturday morning

A Riyadh dealership's STC Business fibre drops at 07:45 on a Saturday morning due to a fibre-cut at the kerb. The Fortinet FortiGate 60F detects the outage in 12 seconds and transitions all traffic to the Mobily 5G failover SIM. Customers in the lobby and technicians in the bay don't notice. STC restores service 4 hours later. The dealership operated at full capacity during the outage — saved ~SAR 80,000 of revenue.

### 10.4 Use Case — SD-WAN routing for AR/VR

A premium dealership in Riyadh deploys the AR overlay module on iPad Pros and the VR showroom on Meta Quest 3. The Cisco Meraki MX85 SD-WAN routes AR overlay traffic over the lower-latency fibre (STC) and VR asset-download over the higher-bandwidth (Mobily 5G), balancing the load. Customers in the showroom report smooth VR experiences even during peak hours.

### 10.5 Use Case — PCI segmentation reduces audit scope

An OEM-flagship dealership in Riyadh's annual PCI ROC audit is initially scoped to include 47 endpoints. After deploying the network re-architecture per this document (VLAN 20 for payment, VLAN 30 for guest, VLAN 60 for IoT, with FortiGate enforcement and documented segmentation), the scope reduces to 8 endpoints (cashier PCs + PIN-pads). Audit cost drops by SAR 80,000 and audit duration shortens from 8 weeks to 3.

---

## 11. Related Topics

- `00_theme_overview.md` — hardware playbook framing
- `01_workstation_specifications.md` — endpoints these networks serve
- `03_mobile_device_management.md` — tablets on the network
- `04_ksa_hardware_vendor_recommendations.md` — KSA distributor matrix
- `05_pos_hardware_integration.md` — PCI scope detail
- `06_iot_sensor_catalogue.md` — MQTT and sensor topology
- `_TOPIC_FULL/06_architecture.md` — the cloud-edge architecture this network connects to
- `_TOPIC_FULL/11_security_and_compliance.md` — security posture
- `_ORGANIZED/operations/network_monitoring.md` — monitoring runbooks

---

## 12. Sources

- Fortinet FortiGate 60F / 100F datasheets (Fortinet, 2025)
- Cisco Meraki MX85 datasheet (Cisco, 2025)
- Cisco Catalyst CBS350 series datasheet (Cisco, 2024)
- Aruba CX 6200F switch datasheet (HPE Aruba, 2024)
- Ubiquiti UniFi U6-Lite / U6-LR datasheets (Ubiquiti, 2024)
- Aruba AP-505 / AP-655 datasheets (HPE Aruba, 2024)
- Cisco Meraki MR57 datasheet (Cisco, 2025)
- Cradlepoint AER2200 / E3000 specs (Ericsson Cradlepoint, 2024)
- Teltonika RUTX50 user manual (Teltonika Networks, 2024)
- STC Business Fibre commercial terms (STC, 2025)
- Mobily Business broadband terms (Mobily, 2025)
- CITC 6 GHz spectrum decision (CITC, 2024)
- Ekahau Sidekick 2 product brief (Ekahau, 2024)
- WiFi 6 / 6E design guide (Wi-Fi Alliance, 2024)
- PCI DSS v4.0 network segmentation guidance (PCI SSC, 2022)

---

## 13. Audiences

- **Customer IT Lead** — primary owner of network design
- **Implementation Partner** — site survey and installation
- **SalisAuto Pre-Sales Engineer** — bandwidth budgeting for proposals
- **CFO** — ISP cost planning
- **CISO** — PCI segmentation, IoT segmentation
- **Network Operations Team** — monitoring and incident response
- **Workshop Manager** — WiFi coverage expectations
- **CITC Compliance Officer** — spectrum management
