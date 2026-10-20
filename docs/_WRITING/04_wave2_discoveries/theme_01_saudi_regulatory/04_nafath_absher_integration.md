# Nafath and Absher Integration for SalisAuto Customer Identity and Vehicle Registration

## Executive Summary

Nafath (the National Single Sign-On platform operated by the Saudi Data and Artificial Intelligence Authority) and Absher (the Ministry of Interior's citizen services platform) together form the backbone of digital identity in Saudi Arabia. Nafath provides identity assertion and step-up authentication via a mobile-app OTP or biometric flow tied to the National ID or Iqama; Absher exposes citizen and resident services including vehicle ownership, traffic violations, driver licensing, and residency status. For SalisAuto, integrating with Nafath and Absher is foundational: every dealership transaction touching a customer must verify identity to a level proportionate to the transaction risk, and every vehicle service interaction benefits from authoritative vehicle ownership lookup. This document defines the integration architecture, the consent and data minimization model, and the operational runbooks for Nafath authentication and Absher data retrieval.

## Table of Contents

- [1. Saudi Digital Identity Landscape](#1-saudi-digital-identity-landscape)
- [2. Nafath Integration Architecture](#2-nafath-integration-architecture)
- [3. Absher Data Linkage and Vehicle Registration](#3-absher-data-linkage-and-vehicle-registration)
- [4. Consent, Data Minimization, and PDPL Alignment](#4-consent-data-minimization-and-pdpl-alignment)
- [5. Authentication Levels and Risk-Based Step-Up](#5-authentication-levels-and-risk-based-step-up)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Operational Runbooks and Failure Modes](#7-operational-runbooks-and-failure-modes)

## 1. Saudi Digital Identity Landscape

### 1.1 Institutional Custodianship

The Saudi National ID system has historically been the responsibility of the Ministry of Interior, with civil records (Ahwal Madaniya) holding the canonical identity register. Absher was launched by MoI in 2010 as the citizen-facing portal. Nafath, originally a National Information Center service, was integrated into SDAIA's portfolio and now operates as the federal SSO across hundreds of government and private-sector services. The Communications, Space and Technology Commission (CST, formerly CITC) regulates the underlying telecom and SIM-binding aspects.

### 1.2 Legal Basis for Identity Use

Saudi Arabia's e-Commerce Law (Royal Decree M/126 of 1440H) and the Anti-Cyber Crime Law (Royal Decree M/17 of 1428H) both presume that customer identification in digital transactions follows recognized national identity frameworks. The Personal Data Protection Law (PDPL, Royal Decree M/19 of 1443H) further requires that PII collection be minimized to what is necessary for the stated purpose. Together these laws make Nafath the de facto compliant route for digital identity assertion and Absher the authoritative source for derived identity-linked records.

### 1.3 Relevance to SalisAuto

For SalisAuto, the relevance is direct: a customer purchasing a vehicle, taking out a service contract, requesting a warranty claim, or registering for a loyalty programme is providing PII that the PDPL classifies as personal data. Verifying the data via Nafath converts a self-declared identity into a verified identity, materially reducing fraud risk and audit exposure. Looking up vehicle registration via Absher (with consent) replaces manual data entry that is error-prone and creates a clean audit trail.

## 2. Nafath Integration Architecture

### 2.1 Integration Models

Nafath supports two primary integration models. The first is OAuth2/OIDC-style authentication where the user is redirected to Nafath's hosted login, completes OTP or biometric verification on the Nafath mobile app, and Nafath returns an ID token containing the verified national identifier. The second is a server-to-server "transaction confirmation" where the service initiates a confirmation request to Nafath, the user receives a push notification on the Nafath app showing a one-time verification code, and the user confirms by entering the matching code presented at the service. The transaction confirmation model is particularly suited to in-dealership scenarios where the customer is physically present but interacting via a salesperson's terminal.

### 2.2 Onboarding with SDAIA

Becoming a Nafath relying party requires onboarding with SDAIA's Nafath team. The onboarding includes a legal agreement specifying permitted use cases, a technical integration test against the staging environment, a security assessment (which dovetails with NCA ECC compliance), and production credentials issuance. SalisAuto pursues two relying-party registrations: one for the customer-facing identity assertion (vehicle sale, service request, loyalty) and one for the salesperson-facing in-store transaction confirmation.

### 2.3 Technical Architecture

```
+----------------------------------------------------------------+
|                Nafath Integration Topology                     |
+----------------------------------------------------------------+
|                                                                |
|   [Customer Mobile Browser]    [Salesperson Tablet]            |
|         |                            |                         |
|         |  OIDC Redirect             |  Server-to-Server       |
|         v                            v                         |
|   [SLIS-GMS Auth Gateway]                                      |
|         |                                                      |
|         |  Signed JWT, mTLS                                    |
|         v                                                      |
|   [Nafath Relying Party Service]                               |
|         |                                                      |
|         |  Nafath API (TLS 1.3, request signing)               |
|         v                                                      |
|   [SDAIA Nafath Platform]                                      |
|         |                                                      |
|         v                                                      |
|   [Citizen on Nafath Mobile App - OTP / Biometric]             |
|                                                                |
+----------------------------------------------------------------+
```

The Nafath Relying Party Service in SLIS-GMS is a dedicated microservice with its own KMS-protected client credentials. The service emits structured events to the SIEM for every verification request, response, and timeout. Credentials are rotated quarterly.

### 2.4 Token Handling

Nafath returns claims that include the verified national identifier, the user's full legal name (Arabic and transliterated English), date of birth, and verification level. SalisAuto stores only the minimum subset needed for the transaction — typically the national identifier hash, the full name, and the date of birth. Storing the full token beyond the immediate session is prohibited by SalisAuto policy; tokens are short-lived and discarded post-use.

## 3. Absher Data Linkage and Vehicle Registration

### 3.1 Absher API Surface

Absher exposes a range of services under MoI authority. Those relevant to automotive include vehicle ownership lookup, traffic violations history, driver licence validity, transfer of vehicle ownership, vehicle inspection (Fahas) status, vehicle insurance status (linked to Najm), and authorization to drive (Tafweed). Each service has distinct authorization scopes and data sensitivity.

### 3.2 Integration Channels

Absher integration is not a self-service developer programme like Nafath. It typically requires a sector-level agreement (with the Ministry of Interior, often via Yakeen or Tahaqaq services for verified data sharing), or it operates indirectly through ecosystem players (e.g., insurance brokers who integrate Najm for traffic violation history). SalisAuto's strategy is to access Absher-derived data through Yakeen and Tahaqaq where possible, and through licensed data brokers for the rest.

### 3.3 Vehicle Registration Linkage

When a SalisAuto-equipped dealership sells a vehicle, the ownership transfer ultimately occurs on the Absher platform. The salesperson initiates the transfer in SLIS-GMS, which generates a transfer instruction. The customer logs into Absher to confirm the transfer; the dealership confirms the seller side via its corporate Absher account or via Tahaqaq. SLIS-GMS receives a confirmation event (via webhook from a licensed integration partner) and updates the sales order to "ownership transferred". The chain-of-custody from sales floor to MoI registration is auditable end-to-end.

### 3.4 Warranty and Service Linkage

For service operations, the workshop's job-card system in SLIS-GMS uses Absher-derived vehicle data to pre-populate the make, model, model year, plate number, chassis number, and current owner. The technician's data entry is reduced to service-specific fields. When a vehicle changes ownership, SLIS-GMS receives a webhook and updates the service history record's "current owner" pointer while preserving the historical chain for warranty validity assessment.

| Service | Source | Authorization | Refresh Cadence |
|---|---|---|---|
| Vehicle ownership | Absher via Tahaqaq | Customer consent + Tahaqaq agreement | On-demand + on transfer event |
| Driver licence | Absher via Yakeen | Customer consent | Per loan application |
| Traffic violations | Najm | Customer consent | On service intake |
| Vehicle inspection (Fahas) | MoT via Najm | Dealership operational | On warranty claim |
| Vehicle insurance | CCHI/Najm | Operational | On service intake |

## 4. Consent, Data Minimization, and PDPL Alignment

### 4.1 Consent Capture

Every Nafath and Absher data flow begins with an explicit, granular consent. The consent screen identifies the data items to be retrieved, the purpose, the retention period, and the lawful basis. Consent is recorded with a cryptographically signed timestamp and the relying party context. Withdrawal of consent is honoured immediately for future use and triggers a data deletion workflow for the relevant cached items, subject to legal retention exceptions (e.g., contract execution, dispute resolution).

### 4.2 Data Minimization

SLIS-GMS implements data minimization at multiple layers. At the API layer, Absher requests specify only the required fields rather than full record pulls. At the storage layer, retrieved data is partitioned by purpose — vehicle service data lives in the workshop database, vehicle sale data in the sales database, and never the twain shall meet unless a separate consent permits cross-purpose use. At the access layer, role-based access controls ensure that, for example, a finance officer cannot see a customer's traffic violation history unless authorized for a credit decision.

### 4.3 PDPL Cross-Reference

The PDPL requires data controllers to maintain records of processing activities (Article 18), implement data protection by design (Article 19), and respond to data subject requests within 30 days (Articles 4 and 9). SalisAuto's Nafath/Absher integration is designed with these in mind: a processing register entry exists for each integration; data protection by design is evidenced through the data minimization architecture; and a self-service customer portal supports data subject requests including the export and deletion of Nafath/Absher-derived data.

## 5. Authentication Levels and Risk-Based Step-Up

### 5.1 Authentication Levels

SalisAuto defines four authentication levels:

- **AL1 — Self-declared:** Name and mobile only, no verification. Permitted for browsing and quote requests.
- **AL2 — Mobile OTP:** SMS or in-app OTP. Permitted for service booking and low-value transactions.
- **AL3 — Nafath OTP:** Nafath app verification. Required for vehicle sale, loan application, and warranty claim.
- **AL4 — Nafath Biometric + Document Scan:** Highest assurance. Required for cross-border or unusually high-value transactions.

### 5.2 Risk-Based Step-Up Triggers

A transaction at risk score above threshold triggers a step-up. Risk factors include transaction amount, device unfamiliarity, geo-velocity, deviation from customer pattern, and watchlist matches. The step-up engine is part of the SLIS-GMS Identity & Access service and is configurable per dealership policy within parameters set by SalisAuto.

| Transaction Type | Default AL | Step-Up Triggers |
|---|---|---|
| Quote request | AL1 | None |
| Service booking | AL2 | Repeat no-show |
| Parts purchase under SAR 500 | AL2 | None |
| Parts purchase SAR 500-5000 | AL2 | BNPL invokes AL3 |
| Vehicle sale | AL3 | Cross-region invokes AL4 |
| Loan application | AL3 | Always plus document scan |
| Warranty claim | AL3 | None |
| Account password reset | AL3 | New device invokes AL4 |

## 6. Practical Use Cases

### Use Case 1: Vehicle Purchase Flow

A customer walks into a Riyadh dealership to buy a new SUV. The salesperson initiates the sale in SLIS-GMS; at the contract stage, SLIS-GMS triggers a Nafath transaction confirmation on the customer's phone. The customer confirms in the Nafath app, returning a verified national ID. SLIS-GMS retrieves the customer's driver licence validity via Absher/Yakeen with consent. The sales contract is generated and electronically signed (via Nafath signature). On payment receipt, SLIS-GMS initiates the Absher ownership transfer instruction; the customer confirms in Absher within 24 hours, and SLIS-GMS receives the transfer confirmation webhook.

### Use Case 2: Service Reception with Pre-Populated Data

A customer brings a vehicle for service. The reception advisor scans the plate (via camera + OCR or Najm API), SLIS-GMS retrieves the vehicle make/model/year and the current owner identity. The customer is asked to confirm via Nafath OTP. The service advisor proceeds with diagnostic intake using the pre-populated data; the customer never has to dictate VIN or registration details.

### Use Case 3: Warranty Claim with Ownership Verification

A used vehicle is brought in for warranty service. The advisor checks the service history (chain of owners) in SLIS-GMS. The current ownership is verified via Absher/Tahaqaq. The warranty terms are evaluated against the chain (e.g., transferable to second owner but not third). The decision is captured with the verification artefacts attached to the claim file.

## 7. Operational Runbooks and Failure Modes

### 7.1 Nafath Unavailability

Nafath outages have occurred periodically. The SLIS-GMS Identity & Access service detects elevated error rates and engages a degraded mode. In degraded mode, low-risk transactions fall back to AL2 (mobile OTP) with a flagged audit entry. High-risk transactions are deferred with a customer-facing message. The runbook specifies that degraded mode beyond 4 hours triggers a status page update and customer email notifications. Full Nafath outage is treated as a P2 incident with SalisAuto SecOps engaged.

### 7.2 Absher Data Mismatch

Where Absher-returned vehicle data conflicts with dealership-held data (e.g., plate number mismatch indicating a re-plated vehicle), SLIS-GMS flags the discrepancy for service advisor review. The advisor follows a verification sub-runbook (visual inspection of registration document, photo capture, manual override with reason code). The override is logged and reviewed by the dealership service manager weekly.

### 7.3 Consent Withdrawal

When a customer withdraws consent via the SalisAuto self-service portal, an event is published to a deletion workflow. Nafath/Absher-derived data is purged from caches within 24 hours; data retained under contract or legal obligation (e.g., vehicle sale records for tax audit) is retained with a flag indicating consent withdrawal. The customer receives a confirmation of the actions taken.

### 7.4 Cross-Border Considerations

For Saudi residents purchasing vehicles for export to other GCC countries, additional verification is required. The customer must complete AL4 verification and provide documentation of export intent. SalisAuto's customs integration (FASAH) is informed of the export and customs clearance is initiated through the appropriate workflow.

## Related Topics

- [05_qiwa_wps_integration.md](./05_qiwa_wps_integration.md) — Employee identity integration via Qiwa
- [01_pdpl_personal_data_protection.md](../../_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/01_pdpl_personal_data_protection.md) — PDPL framework
- [03_sama_cybersecurity_framework.md](./03_sama_cybersecurity_framework.md) — Identity in financial flows
- [09_saudi_localization_and_compliance.md](../../_TOPIC_FULL/09_saudi_localization_and_compliance.md) — Regulatory landscape
- [06_customs_fasah_integration.md](../../_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/06_customs_fasah_integration.md) — Vehicle export workflows

## Sources

- SDAIA Nafath Service Documentation
- Ministry of Interior Absher Platform documentation
- Royal Decree M/126 of 1440H — e-Commerce Law
- Royal Decree M/17 of 1428H — Anti-Cyber Crime Law
- Royal Decree M/19 of 1443H — Personal Data Protection Law
- Yakeen and Tahaqaq verified-data services documentation
- Najm for Insurance Services API documentation

## Audiences

- Customer Identity Product Managers
- Integration Engineers building Nafath/Absher connectors
- Compliance Officers responsible for PDPL alignment
- Dealership Sales and Service Management
- Customer Support Teams handling identity disputes
