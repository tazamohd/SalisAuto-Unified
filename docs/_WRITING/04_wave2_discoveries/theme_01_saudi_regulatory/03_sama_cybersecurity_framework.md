# SAMA Cyber Security Framework (CSF) for SalisAuto's Financial Services Boundary

## Executive Summary

The Saudi Central Bank (SAMA) Cyber Security Framework, first issued in May 2017 and updated through subsequent circulars, governs cybersecurity for all SAMA-supervised institutions and any third-party servicing them. SalisAuto sits outside SAMA's direct supervision today, but multiple business expansion vectors — Buy-Now-Pay-Later (BNPL) integrations with Tabby and Tamara, embedded auto loans with Saudi banks, dealer floor-plan financing, F&I (Finance & Insurance) module operations, and the potential for SalisAuto's own payments service — each pull the platform partially or fully into SAMA's regulatory perimeter. This document defines the precise scope triggers, maps SAMA CSF domains to SLIS-GMS components, and establishes a "boundary control" architecture so that SalisAuto can integrate with financial services without inheriting the full regulatory weight of a SAMA-supervised entity.

## Table of Contents

- [1. SAMA Regulatory Reach and Trigger Events](#1-sama-regulatory-reach-and-trigger-events)
- [2. SAMA CSF Structure and Maturity Levels](#2-sama-csf-structure-and-maturity-levels)
- [3. SalisAuto Financial Service Surfaces](#3-salisauto-financial-service-surfaces)
- [4. Boundary Control Architecture](#4-boundary-control-architecture)
- [5. Control Mapping by Integration Type](#5-control-mapping-by-integration-type)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Audit Posture and Bank Partner Onboarding](#7-audit-posture-and-bank-partner-onboarding)

## 1. SAMA Regulatory Reach and Trigger Events

### 1.1 SAMA Mandate

The Saudi Central Bank derives its authority from the Saudi Central Bank Law issued by Royal Decree M/36 dated 11/04/1442H, which replaced the prior SAMA charter. SAMA supervises banks, insurance companies, finance companies (including consumer finance and BNPL operators licensed under the Finance Companies Control Law), payment service providers under the Payment Services Provider Regulations 2020, and money exchangers. SAMA's regulatory writ extends to third parties via the IT Governance Framework and the Cyber Security Framework, both of which obligate supervised institutions to flow down control requirements to their service providers.

### 1.2 Trigger Events for SalisAuto

SalisAuto enters SAMA's reach incrementally:

- **Trigger A — BNPL Integration (Tabby/Tamara):** When SLIS-GMS surfaces a BNPL checkout option for parts or accessories purchases. Tabby and Tamara are SAMA-licensed BNPL operators (Tabby holds a SAMA permitted-activity authorization; Tamara is similarly licensed). SalisAuto becomes a sub-processor and inherits the BNPL operator's flow-down requirements.

- **Trigger B — Auto Loan Origination:** When SLIS-GMS captures loan applications and submits them to bank partners (Riyad Bank, Al Rajhi Bank, SAB, Bank Albilad, etc.). SalisAuto operates as an origination channel and processes PII for credit assessment.

- **Trigger C — F&I Module:** When SalisAuto operates Finance & Insurance modules that include insurance product distribution, premium calculation, and policy issuance. Insurance distribution invokes both SAMA and the Insurance Authority (CCHI/IA) oversight.

- **Trigger D — Floor-Plan / Dealer Financing:** When SalisAuto integrates dealer inventory financing with banks. Inventory data, depreciation calculations, and audit trails become regulated.

- **Trigger E — SalisAuto Pay (Future):** Should SalisAuto launch its own payment service or stored-value wallet, full SAMA licensing under the PSP Regulations would apply — a strategic decision requiring explicit Board authorization.

### 1.3 Boundary Principle

SalisAuto's strategic position is to remain a "technology service provider" rather than a "financial institution". The boundary principle is that SalisAuto provides infrastructure, integration plumbing, and tenant-facing UI for financial services delivered and licensed by partners. This positioning keeps SalisAuto in the SAMA "third party" category rather than the supervised entity category. The architectural and contractual implementation of this boundary is the central subject of this document.

## 2. SAMA CSF Structure and Maturity Levels

### 2.1 Domain Structure

SAMA CSF is organized into four main domains and twenty-eight sub-domains, with control objectives and specific controls under each. The four domains are:

- **Cyber Security Leadership and Governance**
- **Cyber Security Risk Management and Compliance**
- **Cyber Security Operations and Technology**
- **Third Party Cyber Security**

Each control has a target maturity level on a five-point scale (Non-Existent, Ad-Hoc, Repeatable but Informal, Structured and Formalised, Managed and Measurable, Adaptive). SAMA's expectation for supervised institutions is generally Level 4 (Managed and Measurable), and the institution is expected to flow this down to third parties through contract.

### 2.2 Flow-Down Mechanism

The flow-down mechanism manifests as contractual cybersecurity schedules in agreements between SAMA-supervised institutions and SalisAuto. These schedules typically reference SAMA CSF directly, require annual third-party audits (often ISO 27001 with a SAMA mapping addendum), permit on-site inspections by the bank's cybersecurity team, and impose breach notification timelines (often within 4 hours of detection — significantly tighter than the 72-hour PDPL timeline).

### 2.3 Maturity Target for SalisAuto

While SalisAuto need not achieve Level 4 maturity across all 28 sub-domains uniformly, the controls touching the financial services boundary must achieve Level 4. Controls not touching financial services may remain at Level 3 provided the rest of the regulatory stack (NCA ECC, CCC, PDPL) is satisfied. The maturity decision is documented in the Information Security Management System (ISMS) scope statement.

## 3. SalisAuto Financial Service Surfaces

### 3.1 BNPL Checkout Surface

The BNPL checkout is invoked when a customer purchases parts, accessories, extended warranty, or service packages exceeding a threshold (typically SAR 500). The surface includes a redirect to Tabby/Tamara hosted pages, a webhook receiver for transaction status, and a reconciliation job that matches BNPL settlements against SLIS-GMS sales records. The PII passing through includes customer name, mobile number (Nafath-validated), national ID hash, vehicle reference, and transaction amount.

### 3.2 Auto Loan Origination Surface

The auto loan surface captures the loan application within SLIS-GMS — applicant demographics, employment data (often verified via Mudad or GOSI), vehicle specification, requested loan parameters, and consent to credit bureau (SIMAH) inquiry. Data is transmitted via secure API to the bank partner, with the bank returning a decision asynchronously. SalisAuto retains the application record for audit but the credit decision logic resides at the bank.

### 3.3 F&I Module Surface

The F&I module integrates with insurance providers (Tawuniya, Bupa Arabia, Walaa, Salama, etc.) via the CCHI/Najm rails for compulsory third-party motor insurance, and via direct API for comprehensive cover. Premium calculation, policy issuance, and certificate generation occur through the insurer's system; SalisAuto orchestrates and presents.

### 3.4 Floor-Plan Financing Surface

Floor-plan financing tracks dealer-owned inventory financed by a bank. SLIS-GMS produces audit reports of stock-on-hand, sold units pending settlement, and aged inventory. The data is provided to the bank under contractual obligation with strict access controls.

## 4. Boundary Control Architecture

### 4.1 Network Boundary

Financial service integrations are routed through a dedicated VPC ("fin-vpc") in `me-south-1` with no shared workloads from the general SLIS-GMS application VPC. Cross-VPC traffic uses AWS PrivateLink endpoints with explicit allow-lists. The fin-vpc has its own NAT gateways, its own KMS keys, and its own CloudTrail trail.

### 4.2 Data Boundary

Financial data is segregated by database. Customer PII for loan applications resides in a dedicated PostgreSQL cluster with row-level encryption using a CMK that is not used elsewhere. Application data flowing into the fin-vpc is tagged with `fin:scope=true` and an automated job verifies no leakage into general analytics.

### 4.3 Identity Boundary

Engineers authorized to access fin-vpc are a strict subset of SalisAuto staff, named in a register that is reviewed monthly. Access requires Nafath-federated MFA plus hardware security key. Just-in-time access is granted for incident response only, with all sessions recorded.

### 4.4 Contractual Boundary

A separate Schedule (Financial Services Annex) is attached to the main SaaS subscription agreement when a dealership opts into BNPL, loan origination, or F&I features. The Annex sets out SAMA CSF flow-down obligations, audit rights, breach notification SLAs, and indemnities specific to financial scope.

```
+---------------------------------------------------------------+
|              SAMA Boundary Control Architecture               |
+---------------------------------------------------------------+
|                                                               |
|   [Dealership Browser]                                        |
|         |                                                     |
|         v                                                     |
|   [CloudFront + WAF]                                          |
|         |                                                     |
|    +----+--------------------+                                |
|    |                         |                                |
|    v                         v                                |
| [app-vpc - General SaaS]  [fin-vpc - SAMA Scope]              |
|    |                         |                                |
|    | (General PostgreSQL)    | (Hardened PostgreSQL)          |
|    | (Shared KMS CMK)        | (Dedicated KMS CMK)            |
|    | (Standard CloudTrail)   | (Enhanced CloudTrail + SIEM)   |
|    | (Tier 2 Logging)        | (Tier 4 Maturity Logging)      |
|    |                         |                                |
|    |                         +--->[Tabby/Tamara API]           |
|    |                         +--->[Bank Loan API]              |
|    |                         +--->[Najm/CCHI Insurance API]    |
|    |                                                          |
|    +--->[General External Services]                           |
|                                                               |
+---------------------------------------------------------------+
```

## 5. Control Mapping by Integration Type

### 5.1 BNPL Integration Control Set

| SAMA CSF Sub-Domain | Control | SalisAuto Implementation |
|---|---|---|
| 3.3.5 Application Security | Secure coding | OWASP ASVS Level 2 verification on BNPL pages |
| 3.3.7 Cryptography | Strong crypto | TLS 1.3, AES-256-GCM at rest |
| 3.3.10 Identity & Access | MFA | Nafath OTP for high-value transactions |
| 3.3.11 Logging & Monitoring | Comprehensive logs | All BNPL transactions logged to SIEM |
| 3.3.14 Vulnerability Management | Patch cycle | 30-day cycle for critical, 90-day for high |
| 4.1 Third Party Risk | Risk assessment | Tabby/Tamara assessed annually |

### 5.2 Loan Origination Control Set

| SAMA CSF Sub-Domain | Control | SalisAuto Implementation |
|---|---|---|
| 2.3 Compliance | Regulatory mapping | SIMAH consent capture audited |
| 3.1 HR Security | Background checks | Enhanced for fin-vpc staff |
| 3.3.4 Data Security | DLP | DLP rules on loan application database |
| 3.3.8 Network Security | Segmentation | fin-vpc isolation |
| 3.3.12 Incident Management | 4-hour notification | Runbook tested quarterly |
| 4.2 Contractual | Schedules signed | Per-bank financial annex |

### 5.3 F&I and Insurance Control Set

| SAMA CSF Sub-Domain | Control | SalisAuto Implementation |
|---|---|---|
| 3.3.6 Payment Systems | Tokenisation | Card data never touched (insurer tokenises) |
| 3.3.9 Endpoints | Hardened workstations | Dealership F&I terminals image baseline |
| 3.3.13 BCP | Failover | 4h RTO for F&I module |
| 4.1 Third Party | Insurer assessment | Tawuniya, Bupa etc. assessed |

## 6. Practical Use Cases

### Use Case 1: Tabby BNPL Launch for Parts Department

The dealership wants to offer Tabby for accessories purchases above SAR 500. SalisAuto's product team activates the BNPL feature flag, the legal team triggers a Financial Services Annex to the subscription agreement, and Tabby's integration team performs a security review of the SalisAuto BNPL surface. Within 30 days, a joint risk assessment is signed and the feature is enabled. The fin-vpc logs are reviewed in the first week to verify expected transaction flow.

### Use Case 2: Riyad Bank Auto Loan Origination

Riyad Bank engages SalisAuto to embed loan origination in its dealer network. The bank's third-party risk team performs a SAMA CSF maturity assessment against SalisAuto, requesting evidence at Level 4 for relevant controls. SalisAuto presents the boundary control architecture, the fin-vpc design, the contractual annex template, and an independent audit report. The bank's risk committee approves with two contractual amendments (tightened breach notification to 2 hours, additional indemnity cap).

### Use Case 3: SAMA Inspection of a Bank Partner

SAMA conducts a routine cybersecurity inspection of a bank partner. The bank's CISO is asked about third-party risk management for its dealer-channel auto loan origination. The CISO presents the SalisAuto Financial Services Annex, the most recent third-party assessment, and SalisAuto's audit report. SAMA requests additional evidence; SalisAuto's compliance team produces it within 48 hours through the GRC tool.

## 7. Audit Posture and Bank Partner Onboarding

### 7.1 Annual Third-Party Audit

SalisAuto commissions an annual ISO 27001 audit with a SAMA CSF mapping addendum from a Big 4 firm with Saudi presence (KPMG, PwC, EY, Deloitte). The audit report is structured so that bank partners can extract sub-reports relevant to their flow-down obligations. The scope of the SAMA addendum is limited to fin-vpc and its supporting controls, not the entire SalisAuto estate.

### 7.2 Bank Onboarding Workflow

A new bank partner triggers a six-step onboarding workflow: (1) Initial third-party questionnaire response within 10 business days; (2) Architecture walkthrough and live evidence demonstration; (3) Penetration test report exchange; (4) Financial Services Annex negotiation; (5) Joint tabletop incident exercise; (6) Go-live and 90-day intensive monitoring.

### 7.3 Continuous Compliance

The GRC tool is configured with the SAMA CSF framework and continuously monitors control state. Drift triggers automated tickets, and a quarterly steering committee with the SalisAuto CISO, COO, and Head of Financial Partnerships reviews the posture and approves any control exception requests.

## Related Topics

- [01_nca_ccc_cloud_cybersecurity_controls.md](./01_nca_ccc_cloud_cybersecurity_controls.md) — Underlying cloud controls
- [05_sama_central_bank_requirements.md](../../_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/05_sama_central_bank_requirements.md) — Broader SAMA landscape
- [09_saudi_localization_and_compliance.md](../../_TOPIC_FULL/09_saudi_localization_and_compliance.md) — Regulatory landscape
- [04_nafath_absher_integration.md](./04_nafath_absher_integration.md) — Identity verification for loan origination
- [01_pdpl_personal_data_protection.md](../../_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/01_pdpl_personal_data_protection.md) — PDPL overlay on financial data

## Sources

- Royal Decree M/36 dated 11/04/1442H — Saudi Central Bank Law
- SAMA Cyber Security Framework, Version 1.0, May 2017
- SAMA IT Governance Framework
- SAMA Payment Services Provider Regulations, 2020
- SAMA Buy Now Pay Later Rules
- Finance Companies Control Law (Royal Decree M/51 of 1433H)
- ISO 27001:2022

## Audiences

- SalisAuto CISO, CFO, and Head of Financial Partnerships
- Bank Third-Party Risk Management teams
- BNPL Operator Integration Engineers
- F&I Module Product Managers
- Insurance Distribution Compliance Officers
