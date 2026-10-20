# KSA NCA OTCC (Operational Technology Cybersecurity Controls) Audit Preparation Playbook

## Executive Summary

The National Cybersecurity Authority (NCA) of the Kingdom of Saudi Arabia issued the Operational Technology Cybersecurity Controls (OTCC-1:2022) in late 2022 to provide a sector-agnostic baseline for the cybersecurity of OT, ICS, SCADA, IIoT, and embedded systems present in any KSA entity operating critical industrial infrastructure or any vendor connecting to such infrastructure. While SalisAuto's SLIS-GMS is primarily an enterprise-SaaS workload, three product lines drag the company inside OTCC scope: (1) the workshop-floor IoT sensors that monitor lifts, compressors, paint-booth temperature, and EV battery testing rigs at customer sites; (2) the EMS / ambulance vertical's vehicle telematics, dispatch beacons, and ready-room hardware; (3) the planned integration with smart-parking and fleet-EV charging infrastructure. This playbook walks through the OTCC domain structure, the differences from ECC, the scoping logic for an IT-led organisation suddenly responsible for OT controls, the Purdue-model architecture template SalisAuto must adopt, the evidence pack, and the Haseen-portal submission workflow. The playbook is designed to be runnable by a SalisAuto CISO who has never previously owned OT.

## Table of Contents

1. OTCC-1:2022 — Standard Overview
2. Scoping OTCC for SalisAuto's IoT Footprint
3. OTCC Domains, Sub-domains, Controls
4. The Purdue Model and Architecture Requirements
5. Control Mapping (OTCC vs ECC vs IEC 62443)
6. Evidence Catalogue
7. Audit Lifecycle and Common Findings
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. OTCC-1:2022 — Standard Overview

### 1.1 Authoring and Authority

OTCC-1:2022 was issued by the NCA in October 2022 to fill a gap left by ECC (which is IT-centric) and CSCC (Critical Systems, mostly IT). OT systems — programmable logic controllers (PLCs), distributed control systems (DCS), Industrial IoT, SCADA, building-management systems (BMS), medical devices, vehicle telematics — were not adequately covered. OTCC complements rather than replaces ECC. Entities in OT-bearing sectors (oil and gas, water, power, transport, healthcare, smart cities) must implement OTCC; entities like SalisAuto that connect to such infrastructure are dragged in via flow-down.

### 1.2 Standard at a Glance

OTCC-1:2022 is structured as:

- 4 main domains.
- 23 sub-domains.
- 47 main controls.
- 122 sub-controls.

| Domain | Code | Topics |
|--------|------|--------|
| Cybersecurity Governance | 1- | Strategy, mgmt, policy, RACI, risk, project security |
| Cybersecurity Defence | 2- | Asset mgmt, identity, network, physical, vulnerability, event, incident |
| Cybersecurity Resilience | 3- | Resilience aspects in OT |
| Third-Party and Cloud Cybersecurity in OT | 4- | OT supply chain, cloud-OT hybrid |

Control identifiers follow `OTCC-X-Y-Z`. Example: `OTCC-2-1-1` is the first control of the OT Asset Management sub-domain.

### 1.3 Relationship to ECC and CSCC

```
+--------------------------------------------------------------+
|                    NCA Regulatory Stack                      |
|                                                              |
|   ECC-1:2018 (baseline IT controls — all in-scope entities)  |
|             |                                                |
|             +--- CSCC-1:2019 (Critical Systems uplift)       |
|             |                                                |
|             +--- CCC-1:2020 (Cloud)                          |
|             |                                                |
|             +--- OTCC-1:2022 (Operational Technology)        |
|             |                                                |
|             +--- DCC-1:2023 (Data)                           |
+--------------------------------------------------------------+
```

OTCC borrows ECC structure but adds OT-specific controls (e.g., safety integrity, change control under live process conditions, hard-coded passwords on PLCs).

### 1.4 Why SalisAuto Cares

1. **Customer flow-down.** Aramco-affiliated dealer groups, Royal Commission for Jubail and Yanbu (RCJY) fleet operators, and Ministry of Health EMS customers will require OTCC attestation for any vendor connecting devices into their OT networks.
2. **EMS vertical hardware.** SalisAuto's ambulance dispatch beacons and ready-room hardware are OT for OTCC purposes once integrated with the customer's operational environment.
3. **IoT roadmap.** SLIS-GMS Roadmap 2026/27 includes workshop-IoT sensors (oil-level, compressor pressure, paint-booth WBGT) at dealer customers — direct OT scope.

---

## 2. Scoping OTCC for SalisAuto

### 2.1 Scope Statement

> "OTCC controls apply to all operational-technology assets owned, operated, or remotely connected to by SalisAuto Technologies LLC in delivery of the SLIS-GMS IoT sensor service, the SalisAuto EMS Hardware Product Line, and any embedded systems shipped to or installed at KSA customer sites. Includes the OT-engineering workstations, OT historian, sensor gateways, ambulance hardware lab in Riyadh, and the AWS Bahrain OT-Cloud Landing Zone."

### 2.2 In/Out

| Asset Class | Status | Notes |
|-------------|--------|-------|
| SLIS-GMS enterprise SaaS | Out | ECC + CCC only |
| Workshop-IoT sensors (customer-installed) | In | Field assets |
| Sensor gateway / edge appliance | In | Level 1 Purdue |
| AWS IoT Core ingestion | In | Level 4/5 boundary |
| Historian / time-series DB | In | Level 3 Purdue |
| OT engineering workstations | In | Level 3.5 / DMZ |
| EMS dispatch beacons | In | Mobile OT |
| Ambulance ready-room hardware | In | Edge OT |
| Customer's broader OT network | No | Customer ownership |
| Corporate IT laptops | Out | ECC scope |

### 2.3 Sector Determination

OTCC requires identifying the sector. SalisAuto sits across automotive (no specific OT sector regulator), healthcare-adjacent (EMS, MoH), and smart-cities (planned). The CISO declares the SLIS-GMS IoT product to NCA under the Manufacturing/Transport sector.

---

## 3. OTCC Domains, Sub-domains, Controls

### 3.1 Domain 1 — Cybersecurity Governance

| Sub-domain | Code | Topic |
|------------|------|-------|
| 1-1 | OT Cybersecurity Strategy | OT-specific strategy |
| 1-2 | OT Cybersecurity Management | OT CISO or designate |
| 1-3 | OT Policies and Procedures | OT-tailored policy set |
| 1-4 | OT Roles and Responsibilities | OT RACI |
| 1-5 | OT Risk Management | OT risk methodology (IEC 62443-3-2 aligned) |
| 1-6 | OT Cybersecurity in Projects | Secure-by-design for OT |
| 1-7 | OT Compliance | Tracks regulatory landscape |
| 1-8 | OT Review & Audit | OT-specific internal audit |
| 1-9 | OT Human Resources | OT-specific vetting, training |
| 1-10 | Cybersecurity Awareness & Training in OT | OT engineer awareness |

### 3.2 Domain 2 — Cybersecurity Defence

| Sub-domain | Code | Topic |
|------------|------|-------|
| 2-1 | OT Asset Management | Authoritative OT asset inventory |
| 2-2 | OT Identity & Access Mgmt | OT IDAM, default-credential ban |
| 2-3 | OT Information System Protection | Hardening, hardening baselines |
| 2-4 | OT Email Protection | OT engineering workstations |
| 2-5 | OT Network Security | Zoning, conduits, IDS |
| 2-6 | OT Mobile Devices Security | Field-engineer laptops |
| 2-7 | OT Data & Information Protection | Historian data classification |
| 2-8 | OT Cryptography | OT-tolerant crypto |
| 2-9 | OT Backups | Configurations, PLC programs |
| 2-10 | OT Vulnerability Management | OT-safe scanning |
| 2-11 | OT Penetration Testing | OT-safe testing |
| 2-12 | OT Cybersecurity Event Logs & Monitoring | OT-aware SIEM |
| 2-13 | OT Cybersecurity Incident & Threat Mgmt | OT IR |
| 2-14 | OT Physical Security | OT cabinets, sensor enclosures |
| 2-15 | OT Web Application Security | OT HMIs / web portals |

### 3.3 Domain 3 — Cybersecurity Resilience

| Sub-domain | Code | Topic |
|------------|------|-------|
| 3-1 | OT Resilience Aspects of BCM | OT-specific BCP |

### 3.4 Domain 4 — Third Party & Cloud in OT

| Sub-domain | Code | Topic |
|------------|------|-------|
| 4-1 | Third-Party OT Cybersecurity | Vendor and integrator controls |
| 4-2 | Cloud Computing & Hosting Cybersecurity in OT | OT-cloud interface |

---

## 4. The Purdue Model and Architecture Requirements

### 4.1 Purdue Reference Architecture

```
+-----------------------------------------------------------+
| Level 5: Enterprise Network (ERP, HR, Email)              |
+-----------------------------------------------------------+
| Level 4: Business Planning & Logistics                    |
+-----------------------------------------------------------+
| -- Industrial DMZ (Level 3.5) --                          |
| Patch servers, jump hosts, historian replicas             |
+-----------------------------------------------------------+
| Level 3: Site Operations (Historian, engineering ws)      |
+-----------------------------------------------------------+
| Level 2: Supervisory Control (HMI, SCADA)                 |
+-----------------------------------------------------------+
| Level 1: Basic Control (PLC, RTU, sensor gateway)         |
+-----------------------------------------------------------+
| Level 0: Process (Sensors, actuators)                     |
+-----------------------------------------------------------+
```

### 4.2 SalisAuto Mapping

| Purdue Level | SalisAuto Asset | Control Focus |
|--------------|-----------------|---------------|
| L0 | Workshop sensors, EMS sirens, ambulance telematics | Physical, tamper-evident |
| L1 | Edge gateway, MQTT broker | Hardening, identity, crypto |
| L2 | Customer-side HMI (Tier-1 customers) | Identity, session control |
| L3 | SalisAuto historian, IoT TSDB | Backup, hardening, SIEM |
| L3.5 (IDMZ) | Jump host, reverse proxy | Conduit control |
| L4 | SLIS-GMS SaaS | ECC + CCC |
| L5 | Customer ERP | Out of SalisAuto scope |

### 4.3 Zoning and Conduits (IEC 62443-3-2)

Network segmentation enforced through firewall rules and AWS security groups. Every conduit between zones is documented. The IDMZ is the only allowed bridge between OT (L0-L3) and IT (L4-L5).

### 4.4 Safe Remote Access

OT remote access goes through jump hosts in the IDMZ with MFA, session recording, and time-bound credentials. No direct VPN to L1/L2.

---

## 5. Control Mapping

### 5.1 Cross-Standard Map

| Topic | OTCC | ECC | IEC 62443 | NIST CSF |
|-------|------|-----|-----------|----------|
| Governance & Strategy | 1-1 | 1-1 | 62443-2-1 | ID.GV |
| Asset Inventory | 2-1 | 2-1 | 62443-2-1 ASR | ID.AM |
| IDAM | 2-2 | 2-2 | 62443-3-3 IAC | PR.AC |
| Network Zoning | 2-5 | 2-5 | 62443-3-2 | PR.AC-5 |
| Vulnerability Mgmt | 2-10 | 2-10 | 62443-2-3 | DE.CM, PR.IP |
| Pen Test | 2-11 | 2-11 | 62443-2-3 | DE.CM |
| Logs & Monitoring | 2-12 | 2-12 | 62443-3-3 SI | DE.AE |
| Incident | 2-13 | 2-13 | 62443-2-1 | RS.* |
| BCM | 3-1 | 3-1 | 62443-2-1 | RC.* |
| Third Party | 4-1 | 4-1 | 62443-2-4 | ID.SC |

### 5.2 IoT-Specific Considerations

SalisAuto's IoT footprint is constrained Linux-based devices with limited compute. Controls must tolerate: no agent-based EDR, infrequent patching windows (workshop operations), no full SIEM agent. Compensating controls: network-based monitoring, signed firmware, attestation chains, mutual-TLS to gateways.

---

## 6. Evidence Catalogue

| Evidence ID | Description | Location | Owner |
|-------------|-------------|----------|-------|
| OTCC-001 | OT Cybersecurity Policy | SharePoint | OT Lead |
| OTCC-002 | OT asset register (CMDB) | ServiceNow OT | OT Lead |
| OTCC-003 | Purdue architecture diagram (current) | Confluence | Architect |
| OTCC-004 | OT risk register (IEC 62443-3-2 aligned) | GRC tool | OT Lead |
| OTCC-005 | OT IDAM design + signed-off RACI | SharePoint | CISO |
| OTCC-006 | OT hardening baselines (Linux gateway, edge) | GitHub | DevOps |
| OTCC-007 | Firmware signing key custody record | HSM | CISO |
| OTCC-008 | OT segmentation rules (firewall, AWS SG) | NetOps | NetOps |
| OTCC-009 | OT vulnerability scan reports (passive) | Tenable.OT | SecOps |
| OTCC-010 | OT pen-test report (last cycle) | SharePoint | CISO |
| OTCC-011 | OT SIEM rules and OT log inventory | SIEM | SecOps |
| OTCC-012 | OT incident response runbook | Confluence | SecOps |
| OTCC-013 | OT BCP / failover plan | BCM portal | BCM |
| OTCC-014 | OT third-party register (integrators, OEMs) | Procurement | Procurement |
| OTCC-015 | OT physical security inspection log | Facilities | Facilities |
| OTCC-016 | OT engineer training records | LMS | HR |
| OTCC-017 | OT change-management records | ServiceNow | OT Lead |
| OTCC-018 | OT backup test reports (configs, PLC) | Backup system | OT Lead |
| OTCC-019 | OT-Cloud landing zone evidence | AWS Audit Mgr | DevOps |
| OTCC-020 | Haseen submission record | Haseen portal | CISO |

---

## 7. Audit Lifecycle and Common Findings

### 7.1 Annual Cycle

```
Jan         Apr         Jul         Oct         Dec
 |           |           |           |           |
 v           v           v           v           v
[Re-baseline [Internal   [Tabletop   [Haseen     [Year-end
 OT scope]   OT audit]   OT IR ex]   submission] report]
```

### 7.2 NCA Process

Self-assessment is recorded on Haseen. NCA may request supporting evidence or an on-site inspection at any time. Sector regulators (Aramco for hydrocarbons; SEC for utilities) layer additional inspection regimes.

### 7.3 Common Findings (from peer engagements)

1. **No authoritative OT asset inventory.** Spreadsheets out of date.
2. **Default credentials on edge gateways.**
3. **Flat networks** — no zoning between L1 and L3.
4. **Vulnerability scans done with IT tools** that crashed PLCs.
5. **Remote-access without MFA or session recording.**
6. **Firmware updates unsigned.**
7. **No OT incident-response runbook** — IT runbook copied without OT-safe steps.
8. **Logs lost** because OT historian disk full.
9. **No segregation of OT engineer privileges** — same admin account used everywhere.

---

## 8. Use Cases

### Use Case 1 — Workshop IoT Sensor Deployment at Toyota Dealer

SalisAuto installs 8 sensors (oil-level, compressor pressure, lift status, paint-booth WBGT) at a Toyota dealer. Each sensor reports through a SalisAuto edge gateway over mutual-TLS to AWS IoT Core. The gateway runs a hardened Yocto build with signed firmware. Network conduit through dealer firewall is documented; the dealer's IT signs the conduit agreement. OTCC-2-5 evidence: firewall rule artefact. OTCC-2-2 evidence: per-device X.509 identity. OTCC-2-10 evidence: monthly passive vulnerability scan. The Toyota cybersecurity team accepts the bundle in onboarding.

### Use Case 2 — EMS Dispatch Beacon Incident

A SalisAuto-shipped dispatch beacon in a Red Crescent ambulance starts emitting anomalous traffic at 02:17. SIEM rule (OTCC-2-12) fires. SOC analyst pulls the runbook (OTCC-2-13) and contains by revoking the beacon's mTLS cert at AWS IoT Core. Field engineer dispatched within 4 hours to replace device. Root cause: memory-corruption bug, not malicious. Beacon firmware patched within 7 days, signed (OTCC-2-3), rolled out via OTA. GOSI not invoked (no health impact). Customer (Red Crescent) notified per OTCC-2-13 timelines. Evidence retained for Haseen.

### Use Case 3 — Aramco Affiliate Customer Onboarding

An Aramco-affiliated dealer requires OTCC attestation to allow SalisAuto IoT into its dealer-workshop OT network. SalisAuto CISO supplies: (a) OTCC self-assessment scorecard; (b) Purdue architecture diagram; (c) IEC 62443-3-2 zone/conduit document for the dealer's specific deployment; (d) penetration test summary; (e) IR runbook. Aramco's vendor-cyber team approves. Conduit goes live within 6 weeks of contract sign — versus 4-month typical timeline for non-OTCC vendors.

---

## 9. Related Topics

- NCA ECC (Playbook 01)
- NCA CCC Cloud Controls (Playbook adjacent)
- IEC 62443 (industrial automation cybersecurity)
- ISO 27001 IoT extension (ISO 27400 family)
- Purdue Enterprise Reference Architecture
- SAMA CSF (Playbook 02)
- Aramco Vendor Cybersecurity Requirements
- NCA Haseen platform
- AWS IoT Core / AWS Greengrass
- Tenable.OT / Claroty / Dragos OT-IDS

---

## 10. Sources

- NCA Operational Technology Cybersecurity Controls OTCC-1:2022
- NCA Essential Cybersecurity Controls ECC-1:2018
- NCA Cloud Cybersecurity Controls CCC-1:2020
- NCA Critical Systems Cybersecurity Controls CSCC-1:2019
- NCA Cybersecurity Regulatory Framework
- IEC 62443-2-1, 62443-3-2, 62443-3-3, 62443-4-1, 62443-4-2
- Purdue Enterprise Reference Architecture (Williams 1989)
- NIST SP 800-82 Rev 3 — OT Security
- ISA-95 / ISA-99
- Aramco SACS-002 (Third-Party Cybersecurity)
- AWS IoT Security Best Practices

---

## 11. Audiences

- SalisAuto CISO (delegated OT Lead)
- OT Engineering Lead
- Cloud Architect
- Field-engineer dispatch managers
- EMS Product Manager
- Procurement (third-party flow-down)
- Internal Audit
- NCA assessors
- Customer cybersecurity reviewers (Aramco, RCJY, MoH, Toyota)
- Board Risk Committee
