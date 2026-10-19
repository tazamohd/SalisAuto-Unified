# NPHIES (KSA National Platform for Health Information Exchange Services) Audit Preparation Playbook

## Executive Summary

NPHIES — the National Platform for Health Information Exchange Services — is the Council of Health Insurance (CHI) and Ministry of Health (MoH) of Saudi Arabia's nationwide, mandatory, real-time exchange platform for healthcare claims, eligibility, pre-authorisation, and clinical documents. Every licensed payer, provider, and health-tech intermediary in KSA must integrate with NPHIES. SalisAuto's SLIS-GMS is not natively a healthcare product, but four exposure pathways draw it into NPHIES scope: (1) employee occupational-health data flowing through GOSI and HCP claims; (2) the EMS / ambulance vertical, where dispatch hardware integrates with hospital reception desks and pre-hospital electronic patient records; (3) any future motor-insurance integration where personal-injury claims under motor-third-party-liability touch health claims; (4) future expansion into commercial fleet medical fitness programmes. This playbook walks through the NPHIES architecture, the FHIR R4 data profile, the conformance and security mandates set by CHI, the PDPL alignment, the audit lifecycle, and the evidence pack required. It is calibrated to a SalisAuto reality where health data is an adjacent but real obligation, not a core product line.

## Table of Contents

1. NPHIES — Programme Overview
2. Determining SalisAuto's Health-Data Exposure
3. Technical Architecture — FHIR R4, Profiles, Conformance
4. Security and Privacy Mandates
5. PDPL Alignment for Health Data
6. Control Mapping and Evidence Catalogue
7. Audit Lifecycle and Common Findings
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. NPHIES — Programme Overview

### 1.1 Authoring and Authority

NPHIES is operated by the Council of Health Insurance (CHI), Riyadh, with policy oversight from the Ministry of Health (MoH) and technical execution through CCHI/CHI's NPHIES Programme Office. Issued under Royal Decree and CHI Resolution 1812 (1442H), it is the mandatory national platform for health-insurance transactions. Full nationwide rollout was completed by 2023; all licensed payers and providers must transact through NPHIES for eligibility, pre-authorisation, claims, payment, and clinical-data exchange.

### 1.2 Programme at a Glance

| Element | Description |
|---------|-------------|
| Operator | CHI (Council of Health Insurance) |
| Data standard | HL7 FHIR R4 (KSA-specific profiles, IG) |
| Identity standard | OAuth 2.0 / OIDC / mutual-TLS |
| Membership | All licensed payers, providers, intermediaries |
| Scope | Eligibility, pre-auth, claims, payment, clinical |
| Real-time? | Yes — synchronous APIs |
| KSA hosting requirement | Mandatory (data residency) |
| Audit frequency | Annual + ad-hoc |

### 1.3 Architecture

```
+--------------------+        +--------------------+
|   Payer Systems    | <----> |                    | <----> |  Provider Systems |
+--------------------+        |   NPHIES Hub       |        +--------------------+
|   Pharmacy / Lab   | <----> |  (FHIR API + ESB)  | <----> |  Hospital EMR     |
+--------------------+        |                    |        +--------------------+
|   EMS / Ambulance  | <----> |                    | <----> |  Insurance        |
+--------------------+        +--------------------+        +--------------------+
                                        |
                                        v
                              +-----------------------+
                              |   CHI / MoH Analytics |
                              +-----------------------+
```

### 1.4 Why SalisAuto Cares

1. **EMS vertical mandatory integration.** Pre-hospital ePCR data and dispatch coordination touch NPHIES if SalisAuto operates a provider-facing integration.
2. **Employee occupational-health data.** SalisAuto's group-medical insurance and GOSI occupational-hazard claims flow through NPHIES; SalisAuto as employer is a data subject but also a data processor for its own workforce data.
3. **Future motor-injury integration.** Motor third-party-liability claims for personal injury intersect with NPHIES through hospital admissions.
4. **PDPL convergence.** Health data is "sensitive personal data" under PDPL Art. 6; NPHIES interface controls are the natural enforcement point.

---

## 2. Determining SalisAuto's Health-Data Exposure

### 2.1 Exposure Scoring

| Pathway | Today | 2026 | 2027+ |
|---------|-------|------|-------|
| Employee health data | Indirect (broker) | Indirect | Indirect |
| EMS dispatch hardware | Yes (limited) | Expanded | Provider-tier |
| ePCR (electronic patient care record) | No | Pilot | Yes |
| Motor-injury claim linkage | No | No | Pilot |
| Fleet medical fitness | No | No | Pilot |

### 2.2 Scope Statement

> "NPHIES scope applies to SalisAuto Technologies LLC EMS Vertical Product Line, including dispatch hardware integrating with KSA hospitals and Red Crescent operations, any SalisAuto-managed integration that transmits FHIR-formatted health resources, and the secure infrastructure (KSA-resident) that processes such data. SalisAuto's employee-health-broker data flow is OUT of scope (broker is the data controller) but is monitored under PDPL."

### 2.3 Roles under NPHIES

NPHIES recognises distinct roles: Payer, Provider, Pharmacy, Lab, Intermediary, TPA, Regulator. SalisAuto's EMS vertical is classified as **Intermediary / Provider Sub-system** depending on the customer engagement model. SalisAuto registers a separate NPHIES Identity per legal entity per role.

---

## 3. Technical Architecture

### 3.1 FHIR R4 Adoption

NPHIES uses HL7 FHIR R4 with KSA-specific Implementation Guide (IG). Resources used by SalisAuto's EMS integration:

| FHIR Resource | EMS Usage |
|---------------|-----------|
| Patient | Patient registration |
| Encounter | Ambulance call → ED handover |
| Coverage | Insurance verification |
| ClaimResponse | Emergency-care claim outcome |
| Observation | Vital signs en route |
| MedicationAdministration | Pre-hospital meds |
| Condition | Initial impressions |
| Practitioner | Crew identity |
| Organization | Ambulance service org |
| Location | Pickup, drop-off |

### 3.2 Conformance

Every SalisAuto outbound message validates against the relevant KSA NPHIES IG profile (e.g., `KSA-Encounter`, `KSA-Coverage`). Validation occurs both at the source (SalisAuto Gateway) and at the NPHIES Hub. Conformance failures are logged and trigger remediation.

### 3.3 Identity and Authentication

- mTLS at the transport layer (NPHIES-issued client certs).
- OAuth 2.0 client_credentials grant with NPHIES authorisation server.
- Token lifetimes ≤ 1 hour; refresh disallowed.
- Per-message signature for clinical artefacts (JWS).

### 3.4 Data Flow

```
+---------------------+     +------------------+     +---------------------+
| SalisAuto EMS Hub   |     |   SalisAuto      |     |   NPHIES National   |
|  (KSA region)       | --> | FHIR Gateway     | --> |   Hub               |
+---------------------+     +------------------+     +---------------------+
        |                            ^                          |
        |                            |                          v
        v                            |              +---------------------+
+---------------------+               |              |  CHI / MoH          |
|  Audit Vault (KSA)  | <-------------+              |  Analytics          |
+---------------------+                              +---------------------+
```

### 3.5 Data Residency

CHI requires all NPHIES-mediated PHI to be stored in KSA. SalisAuto uses AWS Middle East (Bahrain) for SLIS-GMS, but for NPHIES workloads provisions a separate Saudi-region landing zone (AWS Riyadh region or STC Cloud KSA) to satisfy residency.

---

## 4. Security and Privacy Mandates

### 4.1 NPHIES Security Manual

CHI publishes a Security & Privacy Manual that augments NCA ECC for health-data participants. Highlights:

- Encryption in transit (TLS 1.2+ / mTLS).
- Encryption at rest (AES-256, KMS-backed).
- Logical separation between tenants.
- Strict RBAC; least privilege; just-in-time elevation.
- 24x7 monitoring of NPHIES interface health.
- Annual penetration test.
- Quarterly vulnerability scans.
- Incident notification to CHI within 24 hours of confirmed breach affecting PHI.

### 4.2 Privacy Controls

- Consent capture mandatory (per PDPL).
- Purpose-limitation enforced (claims, eligibility, clinical handover only).
- Retention schedules aligned to MoH directives (typically 10 years for clinical, 5 years for claims).
- Data-subject rights (access, rectification, erasure within statutory limits) operationalised via SalisAuto Privacy Portal.

### 4.3 Conformance Testing

Sandbox environment supplied by CHI. New integrations pass:

1. Functional conformance — message profiles validate.
2. Security conformance — mTLS, OAuth.
3. Operational conformance — load, error handling.
4. Privacy conformance — DPIA submitted.

Only then production credentials are issued.

---

## 5. PDPL Alignment for Health Data

### 5.1 PDPL Sensitive Data

Saudi PDPL Article 6 classifies health data as **sensitive personal data**, requiring:

- Heightened consent (explicit, written, purpose-specific).
- Tighter purpose limitation.
- Mandatory DPIA.
- Faster breach notification.
- Higher penalties for misuse.

### 5.2 PDPL ↔ NPHIES Mapping

| PDPL Article | NPHIES Touchpoint | SalisAuto Action |
|--------------|------------------|------------------|
| Art. 4 (lawful basis) | Provider role; care delivery | Document basis per data subject |
| Art. 5 (purpose limit) | Eligibility/claims/clinical only | Tag each FHIR resource purpose |
| Art. 6 (sensitive) | All PHI | Heightened controls (KMS, MFA, log) |
| Art. 8 (transparency) | Privacy notice | Patient-facing notice via provider |
| Art. 11 (security) | Security Manual | Implement ECC + NPHIES uplifts |
| Art. 12 (breach) | 24h to CHI; 72h to SDAIA | Dual-channel notification process |
| Art. 17 (DSAR) | Patient access via provider | Integrate with provider DSAR flow |

### 5.3 DPIA Template

The SalisAuto NPHIES DPIA covers: purpose, data categories, data subjects, recipients, transfers (none cross-border), lawful basis (consent + Art. 5 care delivery), risks, mitigations, residual risk acceptance, review cadence. Reviewed annually and on material change.

---

## 6. Control Mapping and Evidence Catalogue

### 6.1 Cross-Control Mapping

| Topic | NPHIES | NCA ECC | NCA OTCC | PDPL | ISO 27001 |
|-------|--------|---------|----------|------|-----------|
| Encryption transit | mTLS req | 2-8 | 2-8 | Art. 11 | A.8.24 |
| IDAM | RBAC req | 2-2 | 2-2 | Art. 11 | A.5.15 |
| Logging | 12-mo retention | 2-12 | 2-12 | Art. 11 | A.8.15 |
| Incident notif | 24h to CHI | 2-13 | 2-13 | Art. 12 | A.5.24 |
| BCP | Required | 3-1 | 3-1 | n/a | A.5.30 |
| 3rd-party | Required | 4-1 | 4-1 | Art. 13 | A.5.21 |
| Residency | KSA-only | n/a | n/a | Art. 29 | A.5.34 |
| Consent | Patient | n/a | n/a | Art. 6 | A.5.34 |
| Pen test | Annual | 2-11 | 2-11 | implied | A.8.8 |

### 6.2 Evidence Catalogue

| Evidence ID | Description | Location | Owner |
|-------------|-------------|----------|-------|
| NPH-001 | NPHIES Onboarding Application | CHI portal | EMS Product Mgr |
| NPH-002 | Conformance Test Pass Cert (sandbox) | CHI portal | Integration Lead |
| NPH-003 | KSA Data Residency Architecture | Confluence | Cloud Architect |
| NPH-004 | mTLS Certificate Inventory | HSM | CISO |
| NPH-005 | FHIR Profile Validation Logs | Splunk | DevOps |
| NPH-006 | DPIA — NPHIES Integration | Privacy Portal | DPO |
| NPH-007 | Patient Consent Flow Documentation | Privacy Portal | DPO |
| NPH-008 | Pen Test Report (annual) | SharePoint | CISO |
| NPH-009 | Vulnerability Scan Reports (quarterly) | SecOps tools | CISO |
| NPH-010 | NPHIES Interface Monitoring Dashboards | Datadog/Splunk | SRE |
| NPH-011 | Breach Notification Procedure (24h CHI / 72h SDAIA) | Confluence | DPO + CISO |
| NPH-012 | Audit logs — 12 month retention | KSA-region S3 | DevOps |
| NPH-013 | BCP — NPHIES Failover Plan | BCM portal | BCM |
| NPH-014 | Third-party register (sub-processors) | Procurement | DPO |
| NPH-015 | NPHIES role registration evidence | CHI portal | EMS Product Mgr |
| NPH-016 | Training records — health-data handlers | LMS | HR |
| NPH-017 | Data-subject rights handling log | Privacy Portal | DPO |
| NPH-018 | Internal audit report — NPHIES | Audit | Internal Audit |
| NPH-019 | CHI annual self-attestation | CHI portal | EMS Product Mgr |
| NPH-020 | MoH retention-schedule compliance log | Records Mgmt | DPO |

---

## 7. Audit Lifecycle and Common Findings

### 7.1 Annual Cycle

```
Jan         Apr         Jul         Oct         Dec
 |           |           |           |           |
 v           v           v           v           v
[DPIA       [Pen test   [Internal   [CHI         [Year-end
 refresh]    + scan]     audit]      attestation] report]
```

### 7.2 CHI Audit Process

CHI's NPHIES Programme Office may conduct desk-based or on-site audits. Triggers: incident, complaint, anomaly in transaction patterns, random sample. Audits typically span 1-2 weeks.

### 7.3 Common Findings

1. **Data residency drift** — backup or DR copy out of KSA.
2. **Consent capture incomplete** — patient consent not propagated through all integrations.
3. **Audit logs short of 12-month retention.**
4. **Pen-test scope excludes NPHIES sandbox interaction.**
5. **DPIA outdated** — material change not reflected.
6. **Breach notification process untested** — no tabletop exercise.
7. **Profile validation disabled in production** under volume pressure.
8. **Sub-processors not enumerated** in DPA.

---

## 8. Use Cases

### Use Case 1 — Pre-Hospital ePCR to ED Handover

A Red Crescent ambulance picks up a road-accident casualty. The SalisAuto-supplied tablet captures vitals, AMPLE history, and pre-hospital interventions as FHIR Observation, Condition, MedicationAdministration resources. The bundle is signed with the crew's JWS, transmitted via mTLS to SalisAuto's KSA-resident FHIR gateway, then forwarded to NPHIES which routes to the receiving hospital's EMR. ED clinicians see pre-hospital data on arrival, saving an average 11 minutes in triage. Audit-log evidence (NPH-012) confirms residency, profile validation, identity, and end-to-end timing. CHI inspector samples 50 calls; zero findings.

### Use Case 2 — Motor TPL Personal-Injury Claim

A motorist insured under a SalisAuto-distributed motor TPL policy is hospitalised after an accident. The motor insurer needs to coordinate with the health-claims pathway. SalisAuto's integration shares only the policy reference and consent token with the hospital's NPHIES interface; the hospital initiates the health-claim leg directly with the health insurer through NPHIES. SalisAuto's role is strictly notification — no PHI flows through the motor-product systems. DPIA (NPH-006) confirms the architecture; PDPL Art. 5 purpose-limitation satisfied.

### Use Case 3 — CHI Tabletop Breach Exercise

SalisAuto's annual tabletop simulates a leaked mTLS key affecting EMS Hub. The Incident Commander (CISO) coordinates: (1) revoke compromised cert; (2) rotate within 4 hours; (3) confirm no exfiltration via SIEM; (4) draft CHI notification (24h window); (5) draft SDAIA notification (72h window per PDPL); (6) prepare customer-facing comms. Exercise produces 5 corrective actions; all closed within 60 days. Evidence retained for CHI annual review.

---

## 9. Related Topics

- Saudi PDPL (Personal Data Protection Law)
- SDAIA enforcement
- KSA health-data residency
- HL7 FHIR R4 / KSA IG
- MoH retention schedules
- NCA ECC / OTCC (Playbooks 01, 08)
- ISO 27799 (health-data InfoSec)
- ISO 27001 (Playbook 01)
- Red Crescent / EMS operations
- AWS Riyadh region / STC Cloud KSA

---

## 10. Sources

- CHI Resolution 1812 (1442H) — NPHIES mandate
- CHI NPHIES Programme — Security & Privacy Manual
- CHI NPHIES Implementation Guide (FHIR R4 profiles)
- KSA Personal Data Protection Law (Royal Decree M/19 of 1443H)
- PDPL Implementing Regulations (SDAIA, 2023)
- MoH National Health Information Centre directives
- HL7 FHIR R4 specification
- ISO 27799:2016 — Health informatics — Information security management
- NCA ECC-1:2018, OTCC-1:2022
- AWS Saudi Arabia region service availability

---

## 11. Audiences

- SalisAuto EMS Vertical Product Manager
- DPO (Data Protection Officer)
- CISO
- Cloud Architect
- Integration / FHIR Lead
- Compliance Officer
- Legal Counsel
- Customer integration teams (Red Crescent, MoH hospitals, private hospitals)
- CHI inspectors
- SDAIA inspectors
- Internal Audit
