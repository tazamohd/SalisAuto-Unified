# Yakeen Identity Verification Platform for SalisAuto / SLIS-GMS

## Executive Summary

Yakeen is the National Information Center's identity verification platform providing programmatic confirmation of identity, residency, and demographic data drawn from the Civil Status registry, the Iqama registry, and the Saudi business registries. Operated under the Ministry of Interior and governed by the National Information Center Statute (Royal Order A/4 dated 04/01/1437H) together with the Personal Data Protection Law (Royal Decree M/19 dated 09/02/1443H), Yakeen is the canonical KYC backbone for licensed financial institutions, government service providers, and authorized commercial intermediaries. SalisAuto's SLIS-GMS depends on Yakeen for customer identity verification at finance origination, employee onboarding identity confirmation, and dealership ownership verification. This document specifies the Yakeen integration pathway, the consent model, the data minimization architecture, and the SLIS-GMS configuration that satisfies the licensing terms.

## Table of Contents

- [1. Regulatory Foundation and the Yakeen Service Catalog](#1-regulatory-foundation-and-the-yakeen-service-catalog)
- [2. Licensing and Authorized Use Cases](#2-licensing-and-authorized-use-cases)
- [3. Consent, Data Minimization, and PDPL Alignment](#3-consent-data-minimization-and-pdpl-alignment)
- [4. Technical Integration Architecture](#4-technical-integration-architecture)
- [5. SLIS-GMS Identity Workflows](#5-slis-gms-identity-workflows)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Audit, Logging, and Sanctions](#7-audit-logging-and-sanctions)

## 1. Regulatory Foundation and the Yakeen Service Catalog

### 1.1 Statutory and Institutional Position

Yakeen is operated by the National Information Center (NIC), itself established under the Ministry of Interior. The NIC's statutory mandate covers the operation of the national data backbone including the Civil Status registry, the Iqama registry, the unified national address registry, and the business registries operated jointly with the Ministry of Commerce. Yakeen is the access surface for licensed third parties to verify data points against these registries under controlled, logged, consent-bound conditions.

The Personal Data Protection Law (PDPL) overlays Yakeen access by classifying the underlying data as sensitive personal data subject to the strictest handling controls. The PDPL's data minimization principle requires that verification be limited to the data points strictly necessary for the lawful purpose. The PDPL's purpose limitation principle requires that data obtained via Yakeen not be repurposed without renewed consent.

### 1.2 The Service Catalog

Yakeen offers a service catalog organized by the verification subject and the verification depth. The catalog distinguishes between identity confirmation services (yes/no answers to identity questions), demographic data services (returning specific demographic attributes), and document verification services (validating documents such as the driving license or the vehicle registration card).

| Service | Returns | Typical Use |
|---|---|---|
| Citizen Verification | Name, DOB, gender, nationality match | Saudi national KYC |
| Resident Verification | Name, DOB, nationality, Iqama status | Expatriate KYC |
| Driving License Verification | License validity, class, expiry | Insurance, fleet management |
| Vehicle Registration Verification | Owner, plate, make, model, year | Title transfer, fleet onboarding |
| Business Registry Verification | CR validity, legal form, status | B2B contracting, dealership onboarding |
| Address Verification | Confirmed national address | Document delivery, compliance mailings |
| Family Composition (restricted) | Dependents per applicant | Specific insurance products |

### 1.3 The CITC and SAMA Overlays

Yakeen integration for financial services use cases is subject to additional overlays from SAMA's KYC framework, the SAMA Anti-Money Laundering Rules, and the Counter-Terrorist Financing Rules. The SAMA framework specifies the minimum identity verification depth for customer onboarding, the periodic refresh cadence for existing customers, and the enhanced verification requirements for higher-risk customer segments. For non-financial commercial use cases including dealership operations, the verification depth is typically lighter but still must satisfy the Commercial Transactions Law and the Consumer Protection Law.

## 2. Licensing and Authorized Use Cases

### 2.1 The Licensing Model

Yakeen access is licensed by the NIC on a per-entity, per-use-case basis. Entities apply through the NIC Portal, demonstrating their legal basis for accessing the data category requested, their technical capability to handle the data securely, and their commitment to the audit and logging obligations imposed by the license. License categories include Financial Institution Licenses (governing SAMA-supervised entities), Commercial Licenses (governing private sector entities with a legitimate verification need), Government Licenses (covering public sector use), and Special-Purpose Licenses (covering specific regulated activities).

### 2.2 SalisAuto Licensing Pathway

SalisAuto's licensing pathway depends on the use case profile. For dealership customer onboarding at the point of vehicle sale, the relevant license category is Commercial with the Vehicle Sales sub-category. For finance application support where the finance provider is the licensee, SLIS-GMS operates as a downstream service consumer of the finance provider's license — the finance provider sponsors the integration. For employee onboarding identity confirmation at dealerships, the relevant license category is Commercial with the Human Resources sub-category.

The SalisAuto platform-level approach is to hold a multi-purpose Commercial License covering the platform's direct use cases (employee onboarding, dealership ownership verification, internal compliance KYC) and to support customer-sponsored access for the use cases where the licensee identity is the customer (finance origination, insurance product distribution).

### 2.3 Authorized Use Restrictions

The Yakeen license is purpose-bound. Each license specifies the lawful purposes for which the data obtained may be used and prohibits secondary use without renewed consent. Marketing use of Yakeen-derived data is prohibited absent specific authorization. Use of Yakeen-derived data to populate third-party CRM systems other than for the original lawful purpose is prohibited. Sale or transfer of Yakeen-derived data is prohibited under all circumstances and triggers the most severe enforcement category.

### 2.4 The Annual Audit and License Renewal

Yakeen licenses are renewed annually subject to satisfactory audit of usage patterns. The NIC's audit team reviews query volumes, query patterns, consent capture evidence, and compliance with usage restrictions. Material deviations trigger license suspension pending remediation. The annual audit creates strong incentives for the licensee to maintain rigorous internal controls and to deny non-conforming usage requests even when commercial pressure to comply exists.

## 3. Consent, Data Minimization, and PDPL Alignment

### 3.1 The Consent Requirement

Yakeen queries require explicit, informed, contemporaneous consent from the data subject. The consent must specify the verifying entity, the purpose of verification, the data points to be retrieved, and the retention period for the retrieved data. Consent is captured and stored prior to the query and is presented on demand to NIC audit and to PDPL regulator audit. Implied consent, bundled consent, or consent buried in terms-of-service text does not satisfy the standard.

### 3.2 The Consent Capture Modes

SLIS-GMS implements three consent capture modes depending on the channel. In-person consent at a dealership uses a tablet-based consent capture with the customer's signature, the consent text in Arabic and English, and a photo of the customer's identification document for cross-verification. Remote consent for online finance applications uses Nafath single sign-on which provides government-authenticated consent capture as part of the authentication flow. Telephone consent for service-related verification uses recorded voice consent following a scripted disclosure read by the dealership representative.

### 3.3 Data Minimization in Query Construction

The PDPL data minimization principle is operationalized in SLIS-GMS by constructing each Yakeen query to return only the data points strictly required for the lawful purpose. A finance origination query returns the citizen verification and the demographic confirmation but does not return family composition. A vehicle transfer query returns the vehicle registration verification but does not return unrelated owner data. Query construction is templated against the use case and the templates are governed by the Compliance Engineering team to prevent ad hoc expansion of returned data.

### 3.4 Retention and Deletion

Yakeen-returned data is retained only for the period justified by the lawful purpose. Verification confirmations supporting a completed transaction are retained as part of the transaction record under the applicable statutory retention. Verification queries that did not result in a transaction (failed onboardings, abandoned finance applications) are retained for a 90-day grace period and then deleted. The SLIS-GMS Data Lifecycle module enforces deletion automatically with audit logs of deletion events.

## 4. Technical Integration Architecture

### 4.1 Connection Channel

Yakeen exposes its services through a SOAP-based API gateway (legacy) and a REST API surface (modern). New integrations are required to use the REST surface. The connection is TLS 1.3 with mutual TLS authentication, the SLIS-GMS-side certificate being issued by the NIC's certification authority and bound to the licensed entity. Connection from non-Saudi IP addresses is rejected by the gateway; integrations must originate from Saudi-resident infrastructure.

### 4.2 Authentication and Authorization

Each Yakeen query carries authentication tokens identifying the licensed entity, the authorized operator within the entity, and the consent reference. The operator identity must correspond to a vetted person on the entity's authorized operator list, which is filed with the NIC and updated quarterly. Anomalous patterns — queries outside business hours, queries by inactive operators, queries from unusual locations — trigger automated review and may suspend the operator's access pending investigation.

### 4.3 Logging Requirements

Every Yakeen query and response must be logged in immutable form with the following minimum elements: query timestamp, querying entity, operator identity, consent reference, query parameters, response parameters, and outcome. The logs must be retained for 7 years and made available to NIC on demand. SLIS-GMS implements Yakeen logging in a write-once-read-many ledger isolated from the operational platform with separate access controls.

### 4.4 The Resilience Profile

Yakeen availability has historically been high but not perfect. Outage events of 1-4 hours occur approximately twice annually, typically during NIC maintenance windows announced in advance. SLIS-GMS implements queue-based degradation: during Yakeen outages, identity verification dependent flows queue for retry rather than block customer-facing operations. Finance origination is the exception — a finance application cannot proceed without verified identity, so during Yakeen outages the finance flow is paused with clear customer messaging.

```
+--------------------------------------------------------------+
|             SLIS-GMS Yakeen Integration Stack                |
+--------------------------------------------------------------+
|                                                              |
|   [Customer / Employee / Dealership]                         |
|        |                                                     |
|        v                                                     |
|   [Consent Capture]                                          |
|        - In-person tablet                                    |
|        - Nafath SSO                                          |
|        - Voice script (telephone)                            |
|        |                                                     |
|        v                                                     |
|   [SLIS-GMS Identity Service]                                |
|        |                                                     |
|        +--> [Query Template Engine]                          |
|        |       - Use case selection                          |
|        |       - Minimal data set                            |
|        |                                                     |
|        +--> [Yakeen Gateway Client]                          |
|        |       - mTLS certificate                            |
|        |       - Operator token                              |
|        |       - Consent reference                           |
|        |                                                     |
|        +--> [Immutable Audit Ledger]                         |
|                - Query log                                    |
|                - Response log                                 |
|                - 7-year retention                             |
|                                                              |
+--------------------------------------------------------------+
```

## 5. SLIS-GMS Identity Workflows

### 5.1 Customer Onboarding at Vehicle Sale

The customer onboarding workflow at vehicle sale captures the customer's identity document, presents the consent disclosure on the dealership tablet, captures the customer's signed consent, performs the Yakeen verification, and returns the result to the dealership representative. The result populates the customer record with verified name, date of birth, and national identifier reference (the actual identifier number is not stored in the dealership-accessible record; only a hashed reference is stored).

### 5.2 Finance Application Identity Confirmation

The finance application workflow extends the basic onboarding with additional Yakeen queries to confirm the data points required by the finance provider's KYC framework. For SAMA-licensed finance providers, the verification typically includes citizen status confirmation, address verification, employment status confirmation through the GOSI integration (separate from Yakeen but consent-bundled), and a clean status check against the SIMAH credit bureau (also separate but consent-bundled).

### 5.3 Employee Onboarding

Employee onboarding at the dealership level captures the prospective employee's identity, performs the Yakeen verification, confirms the residency status for expatriate employees through the Iqama subsystem, and validates the professional certifications where applicable. Employee onboarding consent is captured during the recruitment process and bundled with the broader employment data consent.

### 5.4 Dealership Ownership Verification

Dealership ownership verification at the tenant onboarding stage uses the Yakeen business registry service to confirm the legal entity status, the commercial registration validity, the legal form, and the relationship between the operational dealership and its registered legal entity. This verification supports the SLIS-GMS Know Your Tenant compliance posture and is repeated annually as a condition of continued platform access.

## 6. Practical Use Cases

### Use Case 1: Vehicle Purchase Finance Origination

A Saudi national customer visits a dealership tenant to purchase a vehicle and requests finance through one of the platform's bank-owned finance partners. The dealership representative initiates the SLIS-GMS finance application workflow. The customer is presented with the consent disclosure covering identity verification, employment verification, and credit bureau verification on a single tablet screen with separate signature blocks. After consent capture, the platform performs the Yakeen citizen verification (confirming name, DOB, national identifier), the Yakeen address verification (confirming national address for document delivery), the GOSI employment verification (confirming employer and tenure), and the SIMAH credit pull. The finance application is submitted to the bank with verified identity attached. Total elapsed time from initiation to verified submission: 6 minutes.

### Use Case 2: Dealership Network Expansion Tenant Onboarding

A new dealership group with 12 outlets across three regions is onboarded as a SLIS-GMS tenant. The SLIS-GMS Tenant Compliance workflow uses Yakeen to verify the legal entity status of the group's holding company and each operational entity, the commercial registration validity, the legal form, and the ownership structure to the natural person level. The verification surfaces that one of the 12 outlets is operating under a commercial registration that lapsed two months prior. The onboarding is paused for that outlet pending registration renewal. The remaining 11 outlets proceed to live status.

### Use Case 3: Expatriate Employee Iqama Renewal Monitoring

A dealership employs 47 expatriate technicians and service personnel under various Iqama categories. The SLIS-GMS HR module performs monthly Yakeen Iqama status verification for the full expatriate population to identify upcoming expiries and any status changes. The verification identifies 3 employees with Iqama expiry within 60 days. The HR module alerts the dealership's HR manager and initiates the renewal preparation workflow. The verification also identifies one employee whose sponsorship has been transferred — a status that the employee had not reported — triggering an HR escalation for review.

## 7. Audit, Logging, and Sanctions

### 7.1 The NIC Audit Program

NIC conducts a structured audit program for Yakeen licensees including annual baseline audits, risk-based deep-dive audits for licensees with elevated query volumes or anomaly profiles, and incident-triggered audits following complaints or technical events. The audits examine consent capture practices, data minimization adherence, retention compliance, and the integrity of the immutable audit ledger. SLIS-GMS supports audit response through a dedicated Audit Response team and pre-positioned audit packs.

### 7.2 PDPL Regulator Audit

The PDPL regulator (the Saudi Data and Artificial Intelligence Authority, SDAIA) holds parallel audit authority over the PDPL aspects of Yakeen usage including consent quality, purpose limitation, and the data subject rights handling. SDAIA audits may overlap with NIC audits or proceed independently. SLIS-GMS coordinates the two audit responses through a unified audit response procedure.

### 7.3 Operator Discipline

Operator discipline under the Yakeen framework includes operator-specific access suspension for individuals exhibiting anomalous query patterns, mandatory retraining for operators failing periodic certification, and removal from the authorized operator list for confirmed violations. The licensee is responsible for operator discipline and bears reputational risk for individual operator misconduct. SLIS-GMS supports operator discipline through usage analytics highlighting operators with outlier patterns.

### 7.4 Sanctions for Material Violations

Material violations of the Yakeen license terms trigger sanctions ranging from license suspension (typically 30-90 days for remediation) to permanent license revocation for severe or repeated violations. The PDPL overlay adds financial penalties up to SAR 5 million per violation. Reputational sanctions include publication of enforcement actions on the SDAIA portal and the NIC's licensee transparency report. The combined regulatory exposure is sufficient to make Yakeen compliance a top-of-mind operational priority for any platform business that depends on identity verification.

---

### Related Topics

- Nafath and Absher Integration (Theme 1, Document 04)
- Personal Data Protection Law (Theme 4, Document 02)
- SAMA Anti-Money Laundering Rules (Theme 1, Document 09)
- SIMAH Credit Bureau Integration (Theme 5, Document 07)
- GOSI Employment Verification (Theme 1, Document 05)

### Sources

- Royal Order A/4 dated 04/01/1437H — National Information Center Statute
- Royal Decree M/19 dated 09/02/1443H — Personal Data Protection Law
- Royal Decree M/5 dated 22/02/1386H — Banking Control Law (KYC Foundation)
- SDAIA Personal Data Protection Implementing Regulations 2023
- NIC Yakeen Service Catalog (current version)
- NIC Yakeen Technical Integration Guide
- NIC Yakeen License Terms and Conditions
- SAMA Anti-Money Laundering Rules
- SAMA Counter-Terrorist Financing Rules

### Audiences

- SalisAuto Compliance and Privacy Office
- SLIS-GMS Identity Service Engineering Team
- Dealership Tenant Compliance Officers
- HR Onboarding Functions at Dealerships
- SAMA-Licensed Finance Partner Integration Teams
- External Auditors and Privacy Counsel
