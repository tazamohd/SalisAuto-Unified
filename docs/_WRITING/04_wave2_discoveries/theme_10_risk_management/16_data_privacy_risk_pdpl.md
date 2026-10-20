# Data Privacy Risk under PDPL — SalisAuto / SLIS-GMS

## Executive Summary
Saudi Arabia's Personal Data Protection Law (PDPL), enforced by SDAIA, creates explicit legal obligations and material penalties for mishandling personal data. SalisAuto handles personal data across multiple categories — customers (workshops, retail consumers in some channels), employees, suppliers, and dealer-network contacts — making PDPL risk a board-level concern, not an IT footnote. This document defines our PDPL risk register, data-subject-rights operating model, cross-border transfer controls, breach-notification posture, and the compensating controls that reduce exposure where business needs run up against the strictest interpretation of the law. Goal: zero regulatory enforcement actions, zero reportable breaches caused by control failure, and a data-subject-rights response time well within the 30-day statutory limit, all while preserving the data needed to run the business.

## Table of Contents
1. The PDPL Risk Surface at SalisAuto
2. Data Subject Rights — Operating Model
3. Cross-Border Transfer Risk and Controls
4. Breach Notification and Incident Posture
5. Compensating Controls Where Business Tension Exists
6. Governance, Metrics, and Audit Trail
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. The PDPL Risk Surface at SalisAuto
PDPL applies to processing of personal data of individuals in KSA, regardless of where the controller sits. Our processing footprint includes:

- Customer master data in SAP / CRM (workshop fleet contacts, retail customers, dealer principals)
- HR data in HRIS (employees, candidates, contractors)
- Supplier contact data in procurement systems
- Marketing data in HubSpot / mail platforms (consent-based)
- Operational telemetry (workshop access cards, CCTV, fleet telematics where in scope)
- Support tickets containing customer details and free-text descriptions
- Backups, log archives, and analytical data lakes (often the forgotten copies)

```
PDPL RISK HEAT MAP — INHERENT vs RESIDUAL

Domain                      Inherent   Residual   Trend
Customer CRM (KSA)            High      Medium      ↓
Employee HRIS                 High      Medium      ↓
CCTV / access logs            Medium    Low         →
Marketing consent             High      Low         ↓
Support free-text             High      Medium      →
Backups / log archives        High      Medium      ↓
Cross-border replication      High      Medium      ↓
Vendor sub-processor chain    High      Medium      →
```

The risks that hurt are not the obvious ones (marketing is well controlled); they are the side-channel data flows — debug logs containing personal data, exports to Excel, screenshots in tickets, free-text notes in CRM, third-party support sessions that capture screen recordings.

## 2. Data Subject Rights — Operating Model
PDPL grants data subjects rights including access, correction, deletion, restriction, objection, and the right to be informed. The operational reality is that these requests will arrive, occasionally in volume after publicity events, and we must respond within statutory windows.

**Intake channels.**
- Dedicated email: privacy@salisauto.com (routed to DPO queue)
- Web form on corporate site (structured intake, identity-verification step)
- Workshop counter request form (paper, scanned, ticketed)
- Phone hotline (logged to ticketing system)

**Identity verification.** Requesters must prove identity before sensitive data is released. We tier verification by request sensitivity: low for the right to be informed, higher for access/portability, highest for deletion of long-standing records.

**Workflow.**
1. Intake → DPO triage (24 hours)
2. Identity verification (3-5 days)
3. Scoping — which systems hold this data subject's records (5 days, supported by data-map tooling)
4. Retrieval / action — automated where possible (10 days)
5. Quality review by DPO before release (3 days)
6. Response to data subject with format options (within 30 days from receipt)
7. Documentation in privacy register

**Right to deletion — the hard one.** Deletion conflicts with retention obligations (commercial law, tax, warranty), legal hold, and analytics utility. Our policy: deletion of identifying attributes while preserving operationally necessary anonymized records, with a clear written response explaining the legal basis where full deletion is declined.

**Response SLAs.**
| Right | Statutory limit | Internal target |
|---|---|---|
| Access | 30 days | 15 days |
| Correction | 30 days | 10 days |
| Deletion | 30 days | 20 days |
| Information | Immediate (privacy notice) | At collection |
| Objection (to marketing) | 30 days | 5 days |
| Portability | 30 days | 20 days |

## 3. Cross-Border Transfer Risk and Controls
PDPL restricts cross-border transfer of personal data of KSA residents. Permitted bases include: explicit consent, necessity for performance of a contract, or compliance with an adequacy or appropriate-safeguards mechanism approved by the competent authority. Each of our transfer paths is mapped and justified.

**Transfer inventory.**
- KSA → AWS me-south-1 (Bahrain region for some workloads): intra-region cloud — note Bahrain is outside KSA borders. Status: under data-residency migration to AWS me-central-1 (Riyadh) for in-scope categories.
- KSA → headquarters analytics warehouse (outside KSA): subject to anonymization before export; only aggregated metrics leave.
- KSA → SaaS vendors (HubSpot US, etc.): assessed individually for adequacy and contractual safeguards.
- KSA → group HR system (varies): employee data; consent at hire; data-processing agreements in place.
- KSA → support ticketing (vendor data centers): legitimate-interest basis; vendor DPA; encryption in transit and at rest.

**Controls per transfer path.**
- Data-Processing Agreement with each processor
- Standard Contractual Clauses (or KSA equivalent as published)
- Encryption in transit (TLS 1.3) and at rest (AES-256)
- Access control at recipient end (principle of least privilege documented)
- Sub-processor inventory updated quarterly
- Annual transfer review by DPO

**Mitigation strategies.**
1. Residency: prefer KSA-resident SaaS where available (growing list).
2. Pseudonymization: replace identifiers with tokens before transfer where business need permits.
3. Edge processing: process in KSA, transfer only metrics.
4. Contractual: tighten vendor DPAs; right to audit; breach notification cascades.

```
DATA TRANSFER ARCHITECTURE (target state)

[KSA users] → [KSA cloud region: primary processing & storage]
                         │
                         ├──[Anonymized analytics] → [Group warehouse, EU]
                         ├──[Pseudonymized exports] → [Approved SaaS, post-adequacy]
                         └──[Encrypted DR replica] → [Secondary KSA region]
```

## 4. Breach Notification and Incident Posture
PDPL requires notification to SDAIA without undue delay where a breach is likely to cause harm, and to affected data subjects in defined cases. Our breach posture must therefore include: rapid detection, rapid severity classification, defensible decision on notification, and audit trail of the decision.

**Detection.**
- SIEM alerts on data-exfiltration indicators
- DLP alerts on unusual download/export volumes
- Cloud-storage access-pattern anomalies
- Vendor breach notifications (received from sub-processors)
- HR / hotline reports of lost devices

**Classification within 24 hours.**
| Severity | Criteria | Notify SDAIA | Notify subjects |
|---|---|---|---|
| Critical | Confirmed exposure of sensitive data, > 1,000 subjects | Yes | Yes |
| High | Confirmed exposure, < 1,000 subjects, or sensitive < 100 | Likely | Case-by-case |
| Medium | Suspected exposure, contained, low likelihood of harm | Document, may defer | Usually no |
| Low | Internal mishandling, no third party, no harm | No (log only) | No |

**Notification packet.** Pre-built template: nature of breach, categories of data, approximate number of subjects, likely consequences, measures taken and proposed, contact point. Drafted within 48 hours of severity confirmation, reviewed by DPO + General Counsel + CISO, submitted on regulator portal with confirmation receipt.

## 5. Compensating Controls Where Business Tension Exists
The hard cases sit at the intersection of business need and strict interpretation. Several tensions and our mitigations:

**Marketing analytics.** Tension: utility wants identifiable behavior; PDPL wants minimization. Control: consent + segmented data warehouse with PII in restricted vault, analytics on pseudonymized layer.

**Customer support context.** Tension: support agents need full context to resolve tickets; PDPL says minimum necessary. Control: role-based redaction in ticket display; sensitive fields shown only on click with audit log.

**Workshop CCTV.** Tension: security need vs employee privacy. Control: signage; retention 30 days unless flagged; access limited to security ops; never used for performance management.

**Telematics in dealer test-drive vehicles.** Tension: route data is personal where re-identifiable to test driver. Control: pseudonymization at vehicle, on-device aggregation, raw data not exported.

**HR analytics.** Tension: people analytics for retention prediction. Control: aggregated only; never individual scoring without consent + works-council notification (where applicable).

## 6. Governance, Metrics, and Audit Trail
The DPO owns the program with quarterly reporting to the CRO and an annual report to the Audit Committee.

**Program metrics.**
- Data-subject-rights requests received / closed / median age
- Breach incidents by severity and outcome
- Cross-border transfer inventory completeness
- Privacy-by-design reviews completed per quarter
- Training completion (mandatory annual)
- Vendor DPA coverage of personal-data processors

**Audit trail.** Every privacy decision — DSR response, breach classification, transfer authorization — is logged in the privacy register with timestamps, decision-maker, and rationale, so that if SDAIA or internal audit later reviews, the reasoning is reconstructable.

```
PDPL OPERATING MODEL

[Board / Audit Committee]
        │ annual report
        ▼
[Chief Risk Officer]
        │
        ▼
[Data Protection Officer] ─── owns register, DSRs, breach decisions
        │
        ├── [Privacy Champions network] (one per function)
        ├── [Tech: Security, Data, IT]
        ├── [Legal Counsel]
        └── [Vendor management]
```

## 7. Three Use Cases

**Use Case 1: DSR Surge after Workshop Incident.**
A workshop customer publicly complains. Local news amplifies. Within 7 days we receive 40 access requests and 12 deletion requests, mostly from people who were customers years ago. The DSR workflow scales: pre-built identity-verification flow, data-map tooling that locates records across SAP/CRM/ticketing in minutes, templated responses. All 52 closed within the statutory window. Documented in next board report.

**Use Case 2: Vendor Sub-Processor Change.**
HubSpot adds a new sub-processor. Their notification arrives; DPO review flags that the new sub-processor processes in a jurisdiction we have not assessed. Procurement pauses any new flows; DPO performs adequacy assessment within 14 days; either approves with contractual addendum or transitions affected processing. Decision logged.

**Use Case 3: Cross-Border Replication Discovery.**
An audit reveals that backup tooling has been silently replicating SAP-CRM backups to a secondary region outside KSA for 8 months. Inherent breach risk. DPO + CISO classify: contained, encrypted, no third-party access, no exposure. Severity Medium, no SDAIA notification required, but root-cause is process gap (no privacy review at infrastructure-change time). Privacy-by-design review added to change-management workflow.

## Related Topics
- Theme 10 / 11 — Compliance program design
- Theme 11 — NCA ECC and SDAIA audit prep
- Theme 12 — Data breach playbook
- Vendor management — DPA standards
- Information security — DLP and SIEM

## Sources
- KSA Personal Data Protection Law and Implementing Regulations
- SDAIA Guidance Notes
- ISO/IEC 27701 Privacy Information Management
- Internal: Privacy Register, DSR workflow runbook

## Audiences
- Primary: DPO, CRO, General Counsel, CISO
- Secondary: Function heads owning customer / employee data
- Tertiary: Audit Committee, board
