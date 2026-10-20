# NCA Operational Technology Cybersecurity Controls (OTCC-1:2022) for SalisAuto Workshop Integrations

## Executive Summary

The National Cybersecurity Authority's Operational Technology Cybersecurity Controls (OTCC-1:2022) extend the Essential Cybersecurity Controls into the industrial control system, IoT, and embedded equipment domain. For SalisAuto, OTCC becomes material the moment SLIS-GMS integrates with workshop floor equipment — two-post lifts with telemetry, wheel alignment machines, tyre changers with API endpoints, brake test rigs, OBD-II scan tools, and emerging connected diagnostic gear. The dealership service bay is no longer purely mechanical; it is a converged IT/OT environment where a compromised alignment machine can pivot into the dealership LAN and ultimately into SalisAuto's cloud tenant. This document defines the OT scoping decisions SalisAuto must make, the network segmentation architecture, and the shared accountability model with dealership facilities teams.

## Table of Contents

- [1. Regulatory Context and Scope Triggers](#1-regulatory-context-and-scope-triggers)
- [2. Workshop Equipment Inventory and OT Classification](#2-workshop-equipment-inventory-and-ot-classification)
- [3. Network Architecture and Segmentation](#3-network-architecture-and-segmentation)
- [4. OTCC Control Mapping to SalisAuto Components](#4-otcc-control-mapping-to-salisauto-components)
- [5. Scoping Decisions and Boundary Definition](#5-scoping-decisions-and-boundary-definition)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Operational Runbook and Shared Accountability](#7-operational-runbook-and-shared-accountability)

## 1. Regulatory Context and Scope Triggers

### 1.1 OTCC Origin and Applicability

OTCC-1:2022 was published by the NCA in late 2022 as a sectoral overlay primarily targeting Saudi Arabia's critical national infrastructure (CNI) — oil and gas, electricity, water, and petrochemicals — where Aramco's prior history of OT cybersecurity incidents (notably Shamoon in 2012 and the 2017 TRITON/Triconex attack on a Saudi petrochemical facility) catalyzed regulatory urgency. While the automotive aftermarket is not designated CNI, the OTCC framework explicitly applies to any entity operating OT components where compromise could result in physical harm, safety degradation, or material business disruption. A modern workshop with hydraulic lifts capable of lifting 5-ton vehicles clearly meets the safety threshold.

The NCA's applicability test is risk-based rather than sector-based. SalisAuto's exposure to OTCC arises in three distinct scenarios: (a) when SLIS-GMS directly integrates with workshop equipment for job-card automation or KPI capture; (b) when SalisAuto provides an IoT gateway or edge appliance to dealerships; (c) when SalisAuto's mobile technician app interfaces with diagnostic tools via Bluetooth or Wi-Fi. Each scenario expands the OT attack surface and pulls SalisAuto into a co-responsible position.

### 1.2 Boundary with ECC and CCC

ECC-1:2018 covers traditional IT systems, CCC-1:2020 covers cloud workloads, and OTCC-1:2022 covers OT and IoT. The three frameworks are intentionally non-overlapping but contiguous. A diagnostic tool that uploads readings to SalisAuto's cloud crosses all three boundaries: the tool itself is OT, the LAN transit is ECC, and the cloud ingest is CCC. SalisAuto's compliance architecture must therefore present a unified control narrative that satisfies all three without redundant evidence collection.

### 1.3 Safety Integrity Considerations

Unlike pure IT controls, OTCC explicitly incorporates safety integrity levels (SIL) and functional safety considerations drawn from IEC 61508 and IEC 62443. A vehicle lift that fails open due to a cyber incident is not just a data integrity problem — it is a workplace safety hazard regulated separately under Saudi Ministry of Human Resources and Social Development occupational safety rules. SalisAuto's risk register must reflect this multi-jurisdictional impact.

## 2. Workshop Equipment Inventory and OT Classification

### 2.1 Equipment Categories

A typical SalisAuto-enabled dealership workshop contains the following equipment classes, each with distinct OT risk profiles.

| Equipment Class | Connectivity | Risk Profile | OTCC Tier |
|---|---|---|---|
| 2-post / 4-post hydraulic lifts | Often standalone; some smart variants with Modbus/Ethernet | Safety-critical | Tier 1 |
| Wheel alignment machines (Hunter, John Bean, Hofmann) | Ethernet + USB; cloud reporting modules | Data integrity | Tier 2 |
| Tyre changers and balancers | Mostly standalone; premium with Bluetooth | Low | Tier 3 |
| Brake testers and roller dynos | Ethernet to inspection PC | Safety + compliance | Tier 2 |
| OBD-II / OEM diagnostic tools (J2534, ODX) | Bluetooth / Wi-Fi / USB | Vehicle integrity | Tier 2 |
| Paint mixing systems | Ethernet | Recipe IP | Tier 3 |
| AC service stations (refrigerant recovery) | Often standalone | Environmental | Tier 3 |
| Workshop ERP terminals | Standard LAN | IT (ECC scope) | n/a |
| CCTV and access control | IP networked | Hybrid IT/OT | Tier 2 |

Tier 1 equipment requires the strictest OTCC controls including air-gapped or unidirectional gateway access, manual configuration change approval, and embedded safety logic that cannot be remotely overridden. Tier 2 permits monitored two-way connectivity through a DMZ, while Tier 3 is treated similarly to IT endpoints with strong network access control.

### 2.2 Asset Identification Methodology

SalisAuto's deployment engineer conducts an OT asset survey at every dealership onboarding. The survey captures: manufacturer and model, firmware version, MAC and IP, supported protocols (Modbus, OPC-UA, proprietary), exposed services, default credential status, and physical location. The survey output is loaded into SLIS-GMS Facilities Module as a parent record per workshop, with each asset as a child record carrying its OTCC tier classification.

## 3. Network Architecture and Segmentation

### 3.1 Purdue Reference Model Adaptation

OTCC implicitly adopts the Purdue Enterprise Reference Architecture as the segmentation baseline. For a SalisAuto dealership the model collapses to five practical zones.

```
+---------------------------------------------------------------+
|       Level 5: Enterprise / SalisAuto Cloud (me-south-1)      |
|                  [SaaS Application APIs]                      |
+----------------------------+----------------------------------+
                             |
                       [TLS 1.3 / mTLS]
                             |
+----------------------------v----------------------------------+
|       Level 4: Dealership Business LAN                        |
|       [Sales terminals, F&I PCs, Back-office]                 |
+----------------------------+----------------------------------+
                             |
                  [Firewall + IDS/IPS]
                             |
+----------------------------v----------------------------------+
|       Level 3.5: IT/OT DMZ                                    |
|       [Edge gateway, Historian, Jump server]                  |
+----------------------------+----------------------------------+
                             |
              [Unidirectional or strictly filtered]
                             |
+----------------------------v----------------------------------+
|       Level 3: Workshop Supervisory                           |
|       [Alignment PCs, Brake test PC, Job-card terminals]      |
+----------------------------+----------------------------------+
                             |
                       [OT VLAN]
                             |
+----------------------------v----------------------------------+
|       Level 2/1/0: Equipment and Sensors                      |
|       [Lifts, balancers, diagnostic tools, paint mixers]      |
+---------------------------------------------------------------+
```

### 3.2 Edge Gateway Architecture

SalisAuto deploys a hardened edge gateway (likely an industrial-grade Linux appliance such as Siemens IPC or Advantech UNO) at the Level 3.5 boundary. The gateway runs three logical functions: (a) protocol translation from Modbus/OPC-UA to MQTT-over-TLS for cloud transport, (b) local store-and-forward buffering during connectivity loss, (c) policy enforcement preventing unauthorized command paths from cloud to OT. The gateway is the only device permitted to initiate connections across the IT/OT boundary, and only outbound. Inbound management is via a separately authenticated jump server with Nafath-federated MFA.

### 3.3 Wireless Considerations

Bluetooth-paired diagnostic tools introduce a residual risk that cannot be eliminated by network segmentation. Mitigation requires technician device hardening (managed Android tablets with MDM, certificate-based Bluetooth pairing where supported, and automatic Bluetooth disable in inactivity). The OTCC control set explicitly addresses wireless attack surface in OTCC-2-7, and SalisAuto's Mobile Workshop App implements pairing logs, RSSI bounds, and device allow-listing.

## 4. OTCC Control Mapping to SalisAuto Components

| OTCC Control ID | Domain | SalisAuto Component | Implementation Note |
|---|---|---|---|
| OTCC-1-1 | Governance | Facilities Module Policy | Dealership-specific OT policy template provided |
| OTCC-2-1 | Asset Management | OT Asset Inventory | Auto-discovery agents on Level 3.5 gateway |
| OTCC-2-3 | IAM | Edge Gateway Auth | RBAC with Nafath federation for engineers |
| OTCC-2-4 | Cryptography | MQTT Transport | TLS 1.3 with certificate pinning |
| OTCC-2-5 | Network Security | VLAN Segmentation | Reference design shipped to dealership |
| OTCC-2-7 | Wireless | Bluetooth Diagnostics | Device allow-list + pairing log |
| OTCC-2-8 | Patch Management | Firmware Update Service | Tier 1 manual approval, Tier 2/3 staged |
| OTCC-2-10 | Logging & Monitoring | Edge Telemetry | Forwarded to SalisAuto SIEM |
| OTCC-2-12 | Removable Media | USB Policy on Diagnostic PCs | Endpoint protection enforces allow-list |
| OTCC-3-1 | Resilience | OT BCP | Failover to manual workflow documented |
| OTCC-4-1 | Third-Party | Equipment Vendor Risk | SBOM and vulnerability subscription per vendor |

### 4.1 Patch Management for Tier 1 Equipment

Hydraulic lift controllers, being safety-critical, cannot be patched on automated schedules. OTCC-2-8 requires a manual change approval process where each firmware update is risk-assessed, tested on a non-production unit, and rolled out with a documented rollback procedure. SalisAuto's Facilities Module workflow captures this approval chain (dealership service manager + SalisAuto OT lead) and stores the evidence for the 7-year retention period mandated by NCA audit expectations.

### 4.2 SBOM and Vendor Risk

For each equipment vendor (Hunter, Hofmann, Bosch, Snap-on, John Bean, Texa, Launch, etc.) SalisAuto's procurement playbook requires the vendor to provide a Software Bill of Materials, a security contact, and a commitment to disclose vulnerabilities within agreed timeframes. Where vendors cannot or will not provide SBOMs (common in lower-tier Chinese-import equipment), the dealership is notified of the elevated residual risk and offered a compensating control (typically isolating the equipment behind an even tighter VLAN).

## 5. Scoping Decisions and Boundary Definition

### 5.1 In-Scope for SalisAuto

SalisAuto holds OTCC accountability for: (a) the edge gateway hardware and software it provides; (b) the cloud-side ingestion pipeline that consumes OT telemetry; (c) the mobile diagnostic app under SalisAuto brand; (d) the reference network design documentation; (e) the configuration management baseline for Level 3.5 components.

### 5.2 Out-of-Scope for SalisAuto

SalisAuto explicitly disclaims OTCC accountability for: (a) the OT equipment itself, which remains the responsibility of the equipment manufacturer and the dealership owner; (b) the dealership LAN infrastructure beyond the edge gateway; (c) physical security of the workshop; (d) employee training on safe operation of mechanical equipment.

### 5.3 Joint Scope

A joint scope exists at the integration boundary. The contract specifies that SalisAuto provides the reference architecture and the dealership implements it, with SalisAuto providing remote assistance during commissioning. Joint scope is documented in the Statement of OT Responsibilities (SoR) which is signed alongside the SaaS subscription agreement and the Data Processing Addendum.

| Function | SalisAuto | Dealership | Equipment Vendor |
|---|---|---|---|
| Edge gateway provision | Yes | No | No |
| Edge gateway physical placement | No | Yes | No |
| OT VLAN configuration | Design only | Implementation | No |
| Equipment firmware updates | Coordination | Approval | Authoring |
| Incident response Tier 1 | Coordination | Lead | Vendor support |
| OTCC audit response | SaaS portion | Workshop portion | Vendor portion |

## 6. Practical Use Cases

### Use Case 1: Hunter Alignment Machine Integration

A dealership service manager wants alignment readings to auto-populate the SLIS-GMS job card. The deployment engineer commissions the Hunter machine to push readings via its API to the edge gateway on a dedicated OT VLAN. The edge gateway publishes the reading on an MQTT topic, the cloud subscriber writes it to the job card, and a checksum verifies integrity. OTCC controls satisfied: OTCC-2-1 (inventory), OTCC-2-4 (encrypted transport), OTCC-2-5 (segmentation), OTCC-2-10 (logging).

### Use Case 2: Suspected OT Compromise

A workshop reports that a brake tester displays anomalous values. The dealership service manager invokes the OT incident response runbook (provided in the SalisAuto Facilities Module). The edge gateway isolates the affected VLAN, SalisAuto's SecOps reviews telemetry logs, and the brake tester vendor is engaged. Manual brake testing procedures are reactivated to continue operations. Post-incident, the runbook produces an evidence pack mapped to OTCC-3-1 and OTCC-4-1.

### Use Case 3: NCA Sector Inspection

The NCA conducts an OT cybersecurity inspection of a major dealership chain. The dealership chain points the inspector to the SalisAuto Facilities Module dashboard which shows: inventory completeness 98%, segmentation compliance 100%, patching SLA adherence 94%, logging coverage 100%. SalisAuto provides supporting documentation for the SaaS-side controls within 48 hours of request.

## 7. Operational Runbook and Shared Accountability

### 7.1 Commissioning Runbook

Pre-go-live, a 12-step OT commissioning runbook is executed jointly. Steps include site survey, equipment baseline, network architecture review with the dealership IT lead, VLAN configuration, edge gateway installation, secure boot verification, certificate provisioning, integration testing per equipment class, monitoring instrumentation validation, incident response tabletop, sign-off by SalisAuto OT lead and dealership service manager, and final handover.

### 7.2 Ongoing Operations

Monthly, SalisAuto produces a dealership-specific OT cybersecurity posture report covering inventory drift, patch lag, anomaly events, and configuration baseline deviations. Quarterly, a joint review meeting between SalisAuto and the dealership service management reviews the report and agrees remediation actions. Annually, the OT BCP is tested via a tabletop exercise involving a simulated lift failure or alignment machine compromise.

### 7.3 Escalation Matrix

Incidents are classified P1 through P4. P1 (safety-impacting) triggers immediate physical isolation and notification to dealership service manager within 15 minutes. P2 (operational) triggers notification within 1 hour. P3 (degraded but operational) and P4 (informational) follow standard ticketing. NCA notification thresholds align with NCA incident reporting guidance — generally any incident with potential national impact requires notification within 72 hours, though OT-specific timelines may be tighter for safety incidents.

## Related Topics

- [01_nca_ccc_cloud_cybersecurity_controls.md](./01_nca_ccc_cloud_cybersecurity_controls.md) — Cloud control layer
- [03_nca_ecc_cybersecurity_controls.md](../../_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/03_nca_ecc_cybersecurity_controls.md) — Underlying IT controls
- [09_saudi_localization_and_compliance.md](../../_TOPIC_FULL/09_saudi_localization_and_compliance.md) — Regulatory landscape
- IEC 62443 industrial cybersecurity reference
- Workshop equipment vendor SBOM library

## Sources

- National Cybersecurity Authority, *Operational Technology Cybersecurity Controls OTCC-1:2022*
- IEC 62443 series — Industrial communication networks: IT security for networks and systems
- IEC 61508 — Functional safety of electrical/electronic/programmable safety-related systems
- ISA-99 / Purdue Enterprise Reference Architecture
- Saudi Ministry of Human Resources and Social Development — Occupational Safety guidance

## Audiences

- SalisAuto OT Security Architects and Deployment Engineers
- Dealership Service Managers and IT Leads
- Workshop Equipment Vendor Account Managers
- Compliance Auditors covering OT scope
- Insurance Underwriters assessing workshop cyber risk
