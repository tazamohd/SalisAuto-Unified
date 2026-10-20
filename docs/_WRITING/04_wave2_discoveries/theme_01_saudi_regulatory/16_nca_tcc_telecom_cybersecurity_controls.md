# NCA Telecommunications Cybersecurity Controls (TCC) for SalisAuto / SLIS-GMS

## Executive Summary

The National Cybersecurity Authority's Telecommunications Cybersecurity Controls (TCC-1:2022) supplement the Essential Cybersecurity Controls (ECC) for any entity that provides, consumes, or intermediates regulated telecommunications services within the Kingdom. SalisAuto's SLIS-GMS depends materially on Communications and Information Technology Commission (CITC)-regulated channels — Twilio SMS for OTP and service notifications, WhatsApp Business API for customer engagement, voice over IP for dealership call recording, and aggregator-routed bulk SMS for marketing — placing the platform within the TCC scope. This document specifies the TCC clauses applicable to SalisAuto as a telecommunications service consumer, the sender-ID and route-disclosure obligations imposed on aggregators, the lawful interception architecture for content stored on SLIS-GMS, and the residency controls binding subscriber data inside the Kingdom.

## Table of Contents

- [1. Regulatory Foundation: NCA, CITC, and the Telecommunications Stack](#1-regulatory-foundation-nca-citc-and-the-telecommunications-stack)
- [2. TCC-1:2022 Scope and Applicability to SalisAuto](#2-tcc-12022-scope-and-applicability-to-salisauto)
- [3. SMS, WhatsApp Business, and Voice Channels — Control Mapping](#3-sms-whatsapp-business-and-voice-channels--control-mapping)
- [4. Subscriber Data Residency and Lawful Interception](#4-subscriber-data-residency-and-lawful-interception)
- [5. SLIS-GMS Communications Architecture Compliance](#5-slis-gms-communications-architecture-compliance)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Audit, Reporting, and Sanctions](#7-audit-reporting-and-sanctions)

## 1. Regulatory Foundation: NCA, CITC, and the Telecommunications Stack

### 1.1 Statutory Architecture

The Telecommunications Cybersecurity Controls sit within a layered statutory architecture. The Telecommunications and Information Technology Act (Royal Decree M/106 dated 02/11/1443H), which replaced the 2001 Telecommunications Act, vests sector regulatory authority in CITC and creates the licensing categories under which all SMS, voice, and messaging traffic flowing into Saudi end-users must pass. The National Cybersecurity Authority Statute (Royal Order A/6 dated 11/02/1439H) vests cybersecurity policy authority in the NCA, which issued TCC-1:2022 as a complement to the Essential Cybersecurity Controls (ECC-1:2018) and the Cloud Cybersecurity Controls (CCC-1:2020). The Personal Data Protection Law (Royal Decree M/19 dated 09/02/1443H) overlays subscriber-data residency and lawful-disclosure requirements that the TCC operationalizes for the telecommunications context.

### 1.2 The NCA-CITC Coordination Model

CITC issues licenses and tariff approvals; the NCA issues cybersecurity controls. The two regulators coordinate through a joint operations protocol formalized in 2022 under which licensed telecommunications providers and Class A enrolled consumers are subject to NCA controls as a condition of their CITC license. For SalisAuto, the practical effect is that the Twilio Saudi instance, the WhatsApp Business Account routed via Meta's Riyadh partner, and the SMS aggregator routes purchased through Saudi Telecom Company (STC), Mobily, and Zain are all CITC-licensed channels whose security is governed by NCA controls.

### 1.3 The TCC-1:2022 Control Catalog

TCC-1:2022 contains 47 controls organized into five domains: Cybersecurity Governance for Telecommunications (8 controls), Cybersecurity Defense for Telecommunications Infrastructure (14 controls), Cybersecurity Resilience for Telecommunications (8 controls), Cybersecurity for Third-Party and Cloud Telecommunications Services (9 controls), and Industrial Control Systems Cybersecurity for Telecommunications (8 controls). For SalisAuto, the Third-Party domain and Defense domain carry the operative weight; the Industrial Control Systems domain applies primarily to fixed-line and tower operators.

## 2. TCC-1:2022 Scope and Applicability to SalisAuto

### 2.1 Direct and Indirect Scope

The TCC applies directly to entities holding a CITC license under the Class A (Service Provider), Class B (Reseller), or Class C (Value-Added Service Provider) categories. SalisAuto does not hold a CITC license and is not directly a TCC subject. However, the TCC includes flow-down provisions binding consumers of licensed services to comply with controls that protect the licensed channel from misuse. The flow-down provisions are operationalized through the contracts that aggregators and platform providers (Twilio, WhatsApp Business Solution Providers, voice carriers) impose on their Saudi customers under regulatory direction.

### 2.2 Class A Consumer Status

CITC introduced the "Class A Consumer" concept in 2023 to classify high-volume corporate consumers of licensed telecommunications services. Class A Consumers include any entity sending more than 5 million SMS messages annually, operating an enterprise PBX with more than 100 simultaneous channels, or consuming voice services through a sovereign-routed trunk. SalisAuto's projected SMS volume across the SLIS-GMS tenant base exceeds the threshold by Year 2 of operations. Class A Consumer status triggers direct TCC obligations including registration with the CITC Operator Portal, periodic security attestations, and incident reporting parallel to the licensed operator's own reporting.

### 2.3 The Tenant Multiplier

A complicating factor for SalisAuto is the multi-tenant SLIS-GMS architecture. Each dealership tenant uses the platform to send messages to its own end-customers. The aggregate traffic from the platform exceeds individual tenant thresholds even when no single tenant does. CITC's position, clarified in a March 2024 advisory, is that the platform operator is the consumer of record for threshold purposes regardless of which tenant originates the traffic. SalisAuto is therefore the Class A Consumer subject; the dealership tenants are downstream beneficiaries.

## 3. SMS, WhatsApp Business, and Voice Channels — Control Mapping

### 3.1 SMS Channel Architecture

SLIS-GMS SMS traffic originates in the platform, traverses Twilio's Saudi sender-ID infrastructure, routes to the appropriate mobile network operator (STC, Mobily, or Zain) via the licensed aggregator interconnect, and terminates on the subscriber's handset. Every step of the chain carries TCC obligations. The sender ID must be registered with the CITC Sender ID Registry; messages must carry a classification flag distinguishing transactional from marketing content; opt-out instructions must be embedded in any marketing message in Arabic and English; and routing through grey routes (international interconnects masquerading as domestic) is prohibited and triggers blocking.

### 3.2 WhatsApp Business Channel Architecture

WhatsApp Business messages routed via Meta's Business Solution Provider partners require pre-approved message templates under the WhatsApp Business Solution Terms. The CITC has additionally required that Saudi-bound WhatsApp Business traffic be subject to the same opt-in/opt-out and classification rules as SMS. The CITC's 2024 advisory on Over-the-Top messaging clarifies that the same Sender ID Registry framework extends to WhatsApp Business display names. SalisAuto must register its WhatsApp Business display name ("SalisAuto", "Dealership Name powered by SLIS"), maintain template approval, and segregate transactional from marketing templates.

### 3.3 Voice Channel Architecture

Voice channels include dealership call-center inbound and outbound, service-bay technician hand-off calls, and automated voice notifications. Saudi voice services route through licensed carriers (STC, Mobily, Zain, or the Class B resellers). Call recording, where enabled by the dealership tenant, must comply with the consent requirements of the PDPL and the lawful-recording provisions of Article 33 of the Telecommunications Act. The TCC adds technical controls including encryption of recorded files at rest, segregation of customer voice data from operational telemetry, and retention windows aligned with the underlying legal purpose.

| Channel | Primary TCC Control | CITC Registration | Encryption Standard | Residency |
|---|---|---|---|---|
| Twilio SMS (OTP, transactional) | TCC-2.3.4 Message Classification | Sender ID Registry | TLS 1.3 in transit | KSA region |
| Twilio SMS (marketing) | TCC-2.3.5 Opt-In Management | Sender ID + Campaign | TLS 1.3 in transit | KSA region |
| WhatsApp Business (transactional) | TCC-2.4.1 OTT Messaging | Display Name Registry | Signal Protocol E2E | Meta KSA edge |
| WhatsApp Business (marketing) | TCC-2.4.2 OTT Opt-In | Display Name + Template | Signal Protocol E2E | Meta KSA edge |
| Voice (call center) | TCC-2.5.1 Voice Recording | Carrier-level | AES-256 at rest | KSA datacenter |
| Voice (IVR notifications) | TCC-2.5.2 Automated Voice | Carrier-level | AES-256 at rest | KSA datacenter |

### 3.4 The Sender ID Registry

The Sender ID Registry is a CITC-operated database of approved alphanumeric and numeric SMS originator strings. Saudi mobile network operators block any SMS arriving with an unregistered sender ID. SalisAuto must register every sender ID used by the platform — typically one per tenant for branded delivery — and maintain registration through annual renewals. The TCC requires that the registration include the underlying legal entity, the message classification (transactional, promotional, service), the expected daily volume, and the opt-out handling mechanism. Registration changes (new tenants, renamed senders) must be filed within 14 days of the operational change.

## 4. Subscriber Data Residency and Lawful Interception

### 4.1 Residency of Subscriber Identifiers

The Personal Data Protection Law combined with the CITC subscriber-data circular requires that the subscriber identifier (the mobile number, the corresponding national identity reference where available, and the message content history) be stored within the Kingdom. SLIS-GMS's communications database — including the message dispatch log, the delivery receipts, and the customer engagement timeline — must therefore reside on Saudi-region infrastructure. Cross-border transfer of these data sets is permissible only under the limited exceptions of the PDPL Executive Regulations and only for the limited purposes specified.

### 4.2 Lawful Interception Obligations

Article 33 of the Telecommunications Act and the implementing CITC regulations require that licensed operators provide lawful interception capabilities to designated authorities (the Public Prosecution, the Presidency of State Security, the Ministry of Interior). The flow-down to consumers is limited but operative: when served with a lawful disclosure order, SalisAuto must produce the message history, delivery confirmations, and account holder identification for the specified subscriber within the timeframe specified in the order. The TCC requires that the lawful interception interface be operationally tested annually and that the response capability be staffed by named personnel cleared at the appropriate vetting level.

### 4.3 The Disclosure Workflow

The disclosure workflow is operationalized through the SLIS-GMS Lawful Disclosure module. The module accepts inbound orders, verifies the issuing authority, scopes the data response to the order parameters, generates the disclosure package in the prescribed format, and produces a chain-of-custody audit trail. Disclosure responses must be delivered through encrypted channels approved by the requesting authority. The platform retains no operational discretion on the response — disclosure is mandatory subject only to procedural verification that the order is valid.

### 4.4 Data Retention Windows

The TCC and the underlying telecommunications regulations prescribe data retention windows that interact with the PDPL minimization principle. Message dispatch logs must be retained for 12 months minimum and 36 months maximum. Delivery receipts must be retained for the same period. Voice recordings, where lawfully captured, must be retained for the period dictated by the underlying business purpose but not less than 6 months for service quality calls and not less than 24 months for compliance-related calls. The retention windows are enforced by the SLIS-GMS Data Lifecycle module which applies automated deletion at end-of-window.

## 5. SLIS-GMS Communications Architecture Compliance

### 5.1 The Compliance Reference Architecture

```
+--------------------------------------------------------------+
|           SLIS-GMS Communications Compliance Stack           |
+--------------------------------------------------------------+
|                                                              |
|   [Tenant Dealership]                                        |
|        |                                                     |
|        v                                                     |
|   [SLIS-GMS Messaging Orchestrator (KSA Region)]             |
|        |                                                     |
|        +---> [Message Classification Engine]                 |
|        |        - Transactional / Marketing flag             |
|        |        - Template registry validation               |
|        |        - Opt-in status check                         |
|        |                                                     |
|        +---> [Sender ID Routing]                              |
|        |        - CITC Sender ID Registry lookup              |
|        |        - Aggregator route selection                  |
|        |                                                     |
|        +---> [Dispatch Channels]                              |
|        |        - Twilio SMS (KSA)                            |
|        |        - WhatsApp Business (KSA edge)                |
|        |        - Voice Carrier (KSA)                         |
|        |                                                     |
|        +---> [Audit & Retention]                              |
|                 - Dispatch log (12-36 months)                 |
|                 - Delivery receipts                           |
|                 - Lawful Disclosure interface                 |
|                                                              |
+--------------------------------------------------------------+
```

### 5.2 Aggregator Diversity and Resilience

The TCC Resilience domain requires that critical communications channels avoid single points of failure. SLIS-GMS therefore provisions parallel aggregator routes for SMS — primary through one licensed aggregator and failover through a second — with automated route health monitoring. The failover mechanism executes within 90 seconds of detecting a primary route degradation. Aggregator diversity also addresses the regulatory risk of an individual aggregator losing or having suspended its CITC license, which has occurred at least twice in the 2022-2024 period.

### 5.3 Secrets and Credential Management

The TCC requires that credentials granting access to telecommunications dispatch infrastructure be managed through a vaulted secrets store, rotated on schedule, and never embedded in application source or configuration. SLIS-GMS uses a Saudi-region instance of HashiCorp Vault for Twilio API keys, WhatsApp Business access tokens, and aggregator API credentials. Rotation is automated on a 90-day cycle with break-glass procedures for emergency rotation following any suspected compromise.

### 5.4 Anti-Abuse and Throttling

The TCC requires that telecommunications service consumers implement anti-abuse controls preventing their infrastructure from being weaponized for spam, smishing, or unauthorized bulk messaging. SLIS-GMS implements per-tenant throttling, per-recipient deduplication, content filtering for prohibited categories (gambling, alcohol, illicit financial products), and anomaly detection on dispatch volumes. The anti-abuse layer is supervised by a Security Operations Center function with on-call escalation.

## 6. Practical Use Cases

### Use Case 1: New Dealership Tenant Onboarding with Sender ID Registration

A new dealership tenant is onboarded to SLIS-GMS with a planned go-live in 45 days. The onboarding workflow requires registration of a tenant-branded sender ID ("BIN-LADIN-AUTO" for the example). The SLIS-GMS Compliance team submits the registration to the CITC Sender ID Registry on behalf of the tenant, including the legal entity reference, the expected daily volume, the message classification mix, and the opt-out handling. CITC approval is received within 7 business days, the sender ID is configured in the messaging orchestrator, and the tenant goes live with branded SMS delivery on schedule. The dealership's customers receive messages clearly identifying the sender, supporting trust and complying with TCC sender identification requirements.

### Use Case 2: Lawful Disclosure Order Response

The Public Prosecution serves a lawful disclosure order on SalisAuto requesting message history and customer engagement records for a specified mobile number in connection with a financial fraud investigation. The Lawful Disclosure module receives the order, the verification team confirms the issuing authority and the order parameters, the scoped data response is generated covering the 24-month period requested, and the disclosure package is transmitted via the encrypted channel specified in the order. Total elapsed time from order receipt to disclosure: 18 hours, well within the 72-hour window specified in the order. The chain-of-custody audit trail is preserved for potential future verification.

### Use Case 3: Aggregator License Suspension Failover

A licensed SMS aggregator used as the primary route for one tenant cluster has its CITC license temporarily suspended following a regulatory infraction unrelated to SalisAuto. The aggregator notifies SalisAuto of the suspension 6 hours in advance. The messaging orchestrator's failover routine activates, switching dispatch for the affected tenants to the secondary aggregator. Sender ID re-registration on the secondary route is expedited through pre-positioned registrations maintained for exactly this scenario. Customer-facing message delivery experiences a 22-minute disruption during the transition, well within the SLA tolerance and significantly better than the 48-hour disruption that would have resulted from a single-route architecture.

## 7. Audit, Reporting, and Sanctions

### 7.1 Self-Attestation Cadence

Class A Consumers are required to submit an annual self-attestation against the applicable TCC controls. The attestation is filed through the CITC Operator Portal and is reviewed by the joint NCA-CITC compliance team. Self-attestations supported by independent ISO 27001 or SOC 2 Type II reports receive expedited review. SalisAuto's self-attestation is prepared by the Security and Compliance team with sign-off from the CISO and the Chief Legal Officer, filed in January each year for the prior calendar year.

### 7.2 Independent Assessment

Every three years, Class A Consumers must engage an NCA-accredited assessor for an independent assessment of TCC compliance. The accredited assessor list is published by NCA and includes the major audit firms and specialized cybersecurity assessors. The assessment report is filed with NCA and CITC and forms part of the consumer's regulatory record. Material gaps identified must be remediated within 90 days subject to extension on application.

### 7.3 Incident Reporting

Cybersecurity incidents affecting the telecommunications channel — unauthorized access to dispatch infrastructure, mass mis-delivery events, sender ID hijacking, credential compromise — must be reported to NCA and CITC within 72 hours under the joint reporting protocol. The reporting includes incident classification, scope assessment, customer impact estimate, and remediation plan. False or late reporting attracts sanctions independent of the underlying incident.

### 7.4 Sanctions and Penalties

Sanctions under the joint NCA-CITC enforcement framework range from formal warnings through monetary penalties (up to SAR 25 million for severe violations under the Telecommunications Act) to suspension of dispatch privileges. The most severe sanction — termination of the consumer's ability to send Saudi-bound messages through any licensed channel — has been applied in 2023 to two non-compliant consumers and represents an existential risk for any platform business dependent on customer communications. The reputational impact of sanctions is amplified by NCA's practice of publishing enforcement actions on its public portal.

---

### Related Topics

- NCA Essential Cybersecurity Controls (Theme 1, Document 01)
- NCA Cloud Cybersecurity Controls (Theme 1, Document 01)
- Personal Data Protection Law and Subscriber Data (Theme 4, Document 02)
- TIA Marketing Communications Compliance (Theme 1, Document 19)
- WhatsApp Business and Twilio Integration Architecture (Theme 5, Document 03)

### Sources

- Royal Decree M/106 dated 02/11/1443H — Telecommunications and Information Technology Act
- Royal Order A/6 dated 11/02/1439H — National Cybersecurity Authority Statute
- Royal Decree M/19 dated 09/02/1443H — Personal Data Protection Law
- NCA Telecommunications Cybersecurity Controls TCC-1:2022
- NCA Essential Cybersecurity Controls ECC-1:2018
- CITC Sender ID Registration Framework 2023
- CITC Class A Consumer Designation Circular 2023
- CITC Over-the-Top Messaging Advisory 2024
- Joint NCA-CITC Incident Reporting Protocol 2022

### Audiences

- SalisAuto Chief Information Security Officer
- SalisAuto Communications Platform Engineering Team
- SLIS-GMS Implementation Consultants (Communications Module)
- Dealership Tenant Compliance Officers
- External Cybersecurity Assessors
- Legal Counsel on Lawful Disclosure Matters
