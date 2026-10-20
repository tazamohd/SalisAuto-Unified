# NCA Cloud Cybersecurity Controls (CCC-1:2020) for SalisAuto / SLIS-GMS

## Executive Summary

The National Cybersecurity Authority's Cloud Cybersecurity Controls (CCC-1:2020), issued under Royal Decree authority and aligned with NCA's mandate per Royal Order 6801 (1438H), establish the minimum cybersecurity baseline for any cloud service provider (CSP) or cloud service tenant (CST) handling Saudi data. SalisAuto, hosted primarily on AWS Middle East (Bahrain) `me-south-1` with planned expansion into a Saudi-resident region, sits as a CST under Part 2 of CCC-1:2020 while simultaneously operating SaaS for dealership tenants — making the platform a sub-CSP under Part 1. This document maps every applicable CCC domain to SalisAuto's hosting strategy, defines required evidence artefacts, and provides a provider-vs-customer responsibility matrix that the SLIS-GMS compliance team must operationalize before any Tier-1 dealer onboards.

## Table of Contents

- [1. Regulatory Foundation and Applicability](#1-regulatory-foundation-and-applicability)
- [2. CCC Domain Structure and SalisAuto Mapping](#2-ccc-domain-structure-and-salisauto-mapping)
- [3. Hosting Strategy: me-south-1 and Alternative Regions](#3-hosting-strategy-me-south-1-and-alternative-regions)
- [4. Required Evidence Artefacts](#4-required-evidence-artefacts)
- [5. Provider vs Customer Responsibility Matrix](#5-provider-vs-customer-responsibility-matrix)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Implementation Roadmap and Audit Posture](#7-implementation-roadmap-and-audit-posture)

## 1. Regulatory Foundation and Applicability

### 1.1 Legal Hierarchy

The NCA was established by Royal Order Number 6801 dated 11/02/1438H and confirmed by Council of Ministers Resolution 57 of 1439H as the competent authority for cybersecurity in the Kingdom. CCC-1:2020 was published in December 2020 as a sectoral overlay on the Essential Cybersecurity Controls (ECC-1:2018), specifically targeting workloads where data leaves the customer-controlled physical environment. Unlike ECC, which addresses on-premise and traditional outsourcing, CCC directly addresses the shared responsibility model that defines public cloud, hybrid, and community cloud arrangements.

For SalisAuto, applicability is triggered the moment dealership PII, vehicle ownership records, or financial transaction data crosses the AWS API endpoint — irrespective of whether the underlying infrastructure is in Bahrain, Riyadh, or Frankfurt. The CCC distinguishes between four service models (IaaS, PaaS, SaaS, and managed services) and four deployment models (public, private, community, hybrid). SLIS-GMS operates as a multi-tenant SaaS on a public IaaS substrate — placing it squarely in the most demanding control band.

### 1.2 Dual-Role Classification

A subtle but critical interpretation that SalisAuto's legal counsel must internalize is the dual-role classification. When AWS hosts the SLIS-GMS platform, AWS is the CSP and SalisAuto is the CST. When a Saudi dealership signs a SaaS subscription with SalisAuto, SalisAuto becomes a CSP relative to the dealership-CST. This means SalisAuto must simultaneously satisfy Part 2 (CST controls) inheriting from AWS attestations, and Part 1 (CSP controls) attestable to dealership auditors. The technical implication is that AWS responsibility statements cannot be passed through verbatim — SalisAuto must produce its own attestation layer.

### 1.3 Data Classification Trigger

CCC controls scale with data sensitivity. The NCA Data Classification Policy defines four tiers: Top Secret, Secret, Confidential, and Public. Vehicle ownership data linked to Absher identity, dealership financial books, and warranty claim records typically map to **Confidential**, while aggregated showroom traffic analytics map to **Public**. SalisAuto's data classification matrix must be embedded in the database schema (column-level tagging) so that CCC-2-2 (data residency) and CCC-3-1 (cryptography) can be enforced programmatically rather than by policy alone.

## 2. CCC Domain Structure and SalisAuto Mapping

CCC-1:2020 is organized into four main domains: Cybersecurity Governance, Cybersecurity Defense, Cybersecurity Resilience, and Third-Party Cybersecurity. Within each domain, controls are further partitioned between CSP obligations (Part 1) and CST obligations (Part 2). The following table summarizes the highest-impact controls for SalisAuto.

| CCC Control ID | Domain | Scope | SalisAuto Implementation |
|---|---|---|---|
| CCC-1-1 | Governance | CSP | Dedicated cloud security committee chaired by SalisAuto CISO; quarterly minutes archived |
| CCC-1-3 | Governance | CSP | Cloud cybersecurity policy ratified by Board; reviewed every 12 months |
| CCC-2-1 | Defense | CSP | Asset inventory in AWS Config with custom tags `sa:dataclass`, `sa:tenant`, `sa:residency` |
| CCC-2-2 | Defense | CSP/CST | Data residency enforcement via S3 bucket policies + AWS Control Tower SCPs |
| CCC-2-3 | Defense | CSP | IAM Identity Center federated to Nafath-backed corporate IdP for privileged access |
| CCC-2-4 | Defense | CSP | Cryptography using AWS KMS with imported BYOK keys generated on Saudi HSM |
| CCC-2-12 | Defense | CSP | Tenant isolation via separate VPCs, namespace separation in EKS, row-level security in PostgreSQL |
| CCC-3-1 | Resilience | CSP | RTO ≤ 4h, RPO ≤ 15min documented; quarterly DR drill evidence stored in SharePoint |
| CCC-4-1 | Third-Party | CST | AWS attestation pack (SOC2, ISO 27001, CSA STAR) ingested into SalisAuto GRC tool |
| CCC-1-8 | Governance | CSP | Cybersecurity in HR — background checks for all engineers with prod access |

### 2.1 Governance Domain Deep-Dive

The Cybersecurity Governance domain demands an organizational structure where cybersecurity reports independently of IT operations. For a company of SalisAuto's size (estimated 80-150 engineers at scale), this means the CISO function cannot be collapsed under the CTO. The NCA's expectation is a direct reporting line to the CEO or Board Audit Committee. Practically, SalisAuto's CISO will own the cloud cybersecurity policy, the risk register, the supplier assessment programme, and the breach notification runbook. The policy artefact itself must be in Arabic (with English translation acceptable as a secondary), signed by the Chairman, and dated within the past 12 months at any audit point.

### 2.2 Defense Domain Deep-Dive

The Defense domain is where most engineering effort concentrates. Tenant isolation (CCC-2-12) is non-negotiable: each dealership group must have either a dedicated database schema or row-level security with cryptographically enforced tenant context. SalisAuto's chosen pattern — separate Postgres schemas per tenant with a shared catalog database for cross-tenant SaaS metadata — satisfies the control provided the catalog database itself contains no Confidential-tier customer data. Network segmentation (CCC-2-7) requires VPC-level separation between production, staging, and the analytics lake; transit between these must traverse AWS PrivateLink or VPC peering with explicit security group rules, not public internet.

## 3. Hosting Strategy: me-south-1 and Alternative Regions

### 3.1 Primary Region Rationale

AWS `me-south-1` (Bahrain) was launched in July 2019 as the first AWS region serving the GCC. While physically located in Manama, the region is treated by NCA as the de facto regional zone for Saudi workloads pending the maturation of AWS's announced KSA infrastructure. SalisAuto's primary deployment in `me-south-1` is justified by latency (sub-15ms to Riyadh), service breadth (full coverage of EC2, RDS, EKS, KMS, S3, CloudFront, Aurora), and the existence of an AWS landing zone certified against ISO 27001 and SOC2.

### 3.2 Saudi Region Migration Path

AWS announced an Infrastructure Region in Saudi Arabia (planned `me-central-1` or similar designation) in partnership with the Public Investment Fund's subsidiary. Microsoft Azure has already launched its Saudi region in late 2024, and Oracle Cloud Infrastructure operates Jeddah and Riyadh regions. SalisAuto's strategy is region-portable architecture: every Terraform module accepts a region variable, every KMS key is replicated with multi-region keys, every S3 bucket is replicated using SRR/CRR with bidirectional capability. Migration cutover is planned as a Blue/Green using Route53 weighted records, with a documented rollback window of 72 hours.

### 3.3 Alternative Region Strategy

For workloads where Saudi residency is mandatory but `me-south-1` is unavailable (e.g., quantum-resistant key generation that requires a specific HSM model), SalisAuto maintains a documented exception register. The exception register identifies each workload, its data classification, the residency justification, and the compensating controls (typically format-preserving encryption with the master key held in a Saudi-resident HSM). The register is reviewed quarterly by the CISO and the Data Protection Officer.

```
+----------------------------------------------------------+
|              SalisAuto Multi-Region Topology             |
+----------------------------------------------------------+
|                                                          |
|  [Riyadh DC - Future]      [me-south-1 Bahrain - Today]  |
|  +------------------+      +------------------+          |
|  | EKS Production  |<---->| EKS Production   |          |
|  | RDS Aurora MR   |<---->| RDS Aurora MR    |          |
|  | KMS MR Keys     |<---->| KMS MR Keys      |          |
|  | S3 Replicated   |<---->| S3 Replicated    |          |
|  +------------------+      +------------------+          |
|         ^                          ^                     |
|         |                          |                     |
|         +-----+--------------------+                     |
|               |                                          |
|         [Route53 Weighted DNS]                           |
|               |                                          |
|         [CloudFront + Saudi Edge POPs]                   |
|               |                                          |
|         [Dealership Browser/Mobile]                      |
|                                                          |
+----------------------------------------------------------+
```

## 4. Required Evidence Artefacts

The NCA does not currently operate a CCC certification scheme akin to ISO 27001; instead, evidence is collected during sector regulator audits (SAMA for fintech-adjacent functions, MoT for transport, etc.) and during incident investigations. SalisAuto must therefore maintain an evidence library structured by control ID.

| Artefact | Format | Owner | Retention | Refresh Cadence |
|---|---|---|---|---|
| Cloud Cybersecurity Policy | PDF (Arabic + English) | CISO | 7 years | Annual |
| Asset Inventory Export | CSV from AWS Config Aggregator | SecOps | 7 years | Continuous + monthly snapshot |
| Tenant Isolation Test Report | PDF | QA Lead | 3 years | Per release |
| KMS Key Rotation Logs | CloudTrail JSON | SecOps | 7 years | Continuous |
| DR Drill After-Action Report | PDF | Platform Lead | 3 years | Quarterly |
| Supplier Risk Assessment (AWS) | PDF | Procurement + CISO | 7 years | Annual |
| Penetration Test Report | PDF | External assessor | 3 years | Annual + post major release |
| Background Check Records | PDF | HR | Duration of employment + 7 years | Per hire |

## 5. Provider vs Customer Responsibility Matrix

The shared responsibility model under CCC-1:2020 differs subtly from AWS's published shared responsibility model. Where AWS draws the line at "security of the cloud" versus "security in the cloud", CCC introduces a third zone: "security through the cloud" — encompassing the operational interface between CSP and CST including ticketing, change management, and incident notification.

| Control Area | AWS (CSP to SalisAuto) | SalisAuto (CSP to Dealership) | Dealership (CST) |
|---|---|---|---|
| Physical security | Full | N/A (inherited) | N/A |
| Hypervisor patching | Full | N/A (inherited) | N/A |
| Guest OS patching | None | Full | None |
| Application patching | None | Full | None |
| Tenant data encryption at rest | Shared (KMS service) | Configuration + key custody | None |
| Tenant data encryption in transit | Shared (TLS) | Configuration | TLS client validation |
| IAM for dealership users | None | Full (Nafath federation) | User lifecycle ownership |
| Backup orchestration | None | Full | Export request only |
| DR invocation | None | Full | Notified party |
| Incident notification to NCA | None | Full (within 72h) | Notified party |
| Data subject requests (PDPL) | None | Tooling only | Controller responsibility |

### 5.1 Boundary Interface Specification

Each row of the matrix corresponds to an API or operational interface that must be documented. For example, the "Backup orchestration" row is operationalized via the SalisAuto Tenant Admin Console, where the dealership can request a point-in-time export of their data tenant — but cannot directly trigger a backup restore of another tenant. The interface specification (OpenAPI 3.1) is stored in the GRC tool and linked to CCC-2-12 evidence.

## 6. Practical Use Cases

### Use Case 1: Onboarding a New Dealership Group

When Abdullah Al-Othaim Motors signs a SalisAuto subscription, the legal team triggers a CCC due diligence workflow. The dealership receives a provider assurance pack containing: (a) SalisAuto's CCC self-attestation indexed by control ID, (b) the AWS attestation pack covering Part 2 inherited controls, (c) the tenant isolation white paper, (d) the encryption key custody statement. Within 30 days the dealership's CISO countersigns the shared responsibility matrix, designating dealership-side owners for IAM lifecycle and data subject requests.

### Use Case 2: Saudi Region Cutover

When AWS makes `me-central-1` generally available with KMS, EKS, and RDS Aurora support, SalisAuto initiates the migration runbook. Terraform modules are re-applied with the new region variable in a staging environment, full data replication is established, and a parallel-run period of 60 days validates feature parity. Cutover occurs during a weekend maintenance window with Route53 weighted DNS shift in 10% increments. The CCC evidence library is updated to reflect the new primary region within seven days.

### Use Case 3: NCA Spot Audit Response

When the NCA initiates a sector cybersecurity review of automotive ERPs (anticipated within 12-18 months given the sector's growing digitization), SalisAuto's compliance team produces the evidence pack from the GRC tool within 48 hours. The pack includes control narratives, technical evidence (CloudTrail extracts, KMS rotation logs, tenant isolation test reports), and the CISO's signed attestation. A dedicated NCA liaison engineer is on standby to demonstrate live controls during the audit walkthrough.

## 7. Implementation Roadmap and Audit Posture

### 7.1 Phase 1: Foundation (Months 0-3)

Establish the GRC tool (likely Vanta or Drata with custom CCC framework), populate the asset inventory via AWS Config, ratify the Cloud Cybersecurity Policy at Board level, hire or designate the CISO, and complete background checks for all engineers with production access. Output: signed policy, populated GRC tool, evidenced HR controls.

### 7.2 Phase 2: Technical Controls (Months 3-9)

Implement multi-region KMS, deploy tenant isolation pattern, federate IAM Identity Center to corporate IdP (eventually Nafath-backed), instrument CloudTrail aggregation, deploy AWS GuardDuty and Security Hub. Output: technical evidence streams flowing into GRC tool.

### 7.3 Phase 3: Operational Maturity (Months 9-18)

First quarterly DR drill, first annual penetration test, first supplier risk reassessment, first internal CCC audit by independent auditor. Output: audit-ready posture, demonstrable evidence vintage of 12+ months.

## Related Topics

- [09_saudi_localization_and_compliance.md](../../_TOPIC_FULL/09_saudi_localization_and_compliance.md) — Foundational regulatory landscape
- [03_nca_ecc_cybersecurity_controls.md](../../_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/03_nca_ecc_cybersecurity_controls.md) — Underlying ECC framework
- [01_pdpl_personal_data_protection.md](../../_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/01_pdpl_personal_data_protection.md) — Data protection overlay
- [02_nca_otcc_operational_tech.md](./02_nca_otcc_operational_tech.md) — OT controls for workshop equipment
- [03_sama_cybersecurity_framework.md](./03_sama_cybersecurity_framework.md) — SAMA CSF when in financial scope

## Sources

- National Cybersecurity Authority, *Cloud Cybersecurity Controls CCC-1:2020*, December 2020
- Royal Order Number 6801, 11/02/1438H — NCA establishment
- Council of Ministers Resolution 57 of 1439H — NCA mandate confirmation
- NCA Essential Cybersecurity Controls ECC-1:2018
- AWS Compliance Programs — Middle East (Bahrain) Region attestations
- NCA Data Classification Policy

## Audiences

- CISO and Cloud Security Architects
- DevOps and Platform Engineering Leads
- Compliance and Legal Counsel
- AWS Solution Architects assigned to SalisAuto account
- Dealership IT Directors evaluating SaaS subscription
