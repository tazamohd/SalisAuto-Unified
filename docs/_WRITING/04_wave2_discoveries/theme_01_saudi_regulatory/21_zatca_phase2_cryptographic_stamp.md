# ZATCA Phase 2 Cryptographic Stamping for SalisAuto / SLIS-GMS

## Executive Summary

ZATCA Phase 2 (Integration Phase) e-invoicing transforms invoicing from a simple PDF-generation exercise into a cryptographic protocol with binding obligations on tax payers, software vendors, and clearance APIs. The Phase 2 framework, anchored by the e-invoicing Implementing Regulations and the technical specification XSD/SDS bundles issued by ZATCA, requires that every invoice be signed by a registered Cryptographic Stamp Identifier (CSID), embedded in a structured QR code carrying Base64 TLV (Tag-Length-Value) payload data, cleared through ZATCA's clearance API (Standard) or reported within 24 hours (Simplified), and chained through a Previous Invoice Hash (PIH) sequence that prevents tampering and supports forensic reconstruction. This document specifies the cryptographic stamping mechanics, the TLV payload structure, the certificate lifecycle, the hash chain architecture, and the SLIS-GMS technical implementation that supports dealership tenants in achieving and sustaining Phase 2 compliance.

## Table of Contents

- [1. Regulatory Foundation and the Phase 2 Architecture](#1-regulatory-foundation-and-the-phase-2-architecture)
- [2. Cryptographic Stamp Identifier (CSID) Lifecycle](#2-cryptographic-stamp-identifier-csid-lifecycle)
- [3. Base64 TLV QR Code Structure and Payload Composition](#3-base64-tlv-qr-code-structure-and-payload-composition)
- [4. Previous Invoice Hash Chain and Tamper Evidence](#4-previous-invoice-hash-chain-and-tamper-evidence)
- [5. SLIS-GMS Cryptographic Stamping Subsystem](#5-slis-gms-cryptographic-stamping-subsystem)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Operational Failure Modes and Recovery Procedures](#7-operational-failure-modes-and-recovery-procedures)

## 1. Regulatory Foundation and the Phase 2 Architecture

### 1.1 The Two-Phase Migration

The Saudi e-invoicing regime was launched on 4 December 2021 as Phase 1 (Generation Phase) with the basic obligation to issue structured XML/PDF/A-3 invoices and abandon paper-only or scanned-document invoicing. Phase 2 (Integration Phase) commenced on 1 January 2023 for the first wave of taxpayers (those with annual revenue above SAR 3 billion) and rolls in successive waves through 2024 and 2025 by revenue band. The Phase 2 obligation adds cryptographic stamping, ZATCA Fatoora platform integration, and the clearance / reporting workflow split.

### 1.2 The Standard vs Simplified Distinction

ZATCA's Phase 2 framework distinguishes Standard Tax Invoices from Simplified Tax Invoices. Standard invoices, issued for B2B and B2G transactions, must be cleared by ZATCA's Fatoora platform synchronously before being released to the buyer — clearance returns a Clearance Status Code (CSC) and a UUID that must be embedded in the invoice. Simplified invoices, issued for B2C transactions, follow a "report within 24 hours" model — the invoice is stamped and issued first, then reported asynchronously to ZATCA. The distinction governs the technical workflow and the failure handling strategy.

### 1.3 The Compliance Solution Mark

ZATCA requires that any software used to issue Phase 2 e-invoices be a Compliance Solution that has obtained the Compliance Mark through ZATCA's certification process. The certification verifies that the solution produces invoices conforming to the XSD, applies cryptographic stamps correctly, generates the TLV QR code per specification, manages the Previous Invoice Hash chain, and integrates correctly with the Fatoora clearance and reporting APIs. SLIS-GMS as a multi-tenant platform requires its own Compliance Solution registration plus a delegated CSID enrolment workflow for each dealership tenant.

### 1.4 The Wave Schedule

Phase 2 rolls in waves keyed to the taxpayer's annual VAT-applicable revenue. The first wave (revenue above SAR 3 billion) was effective 1 January 2023; subsequent waves cascade down the revenue scale through 2024-2025. The wave assignment is communicated by ZATCA via Etimad, the official tax-administration portal, and is binding from the assigned date. SalisAuto's dealership tenants must be tracked individually for their wave assignment so that the platform configuration switches into Phase 2 mode at the correct date.

## 2. Cryptographic Stamp Identifier (CSID) Lifecycle

### 2.1 The CSID Concept

The Cryptographic Stamp Identifier is the X.509 certificate identifying the EGS (E-Invoice Generation Solution) instance authorised to sign invoices for a specific taxpayer at a specific business location. The CSID is issued by ZATCA after a Compliance CSID Request (CSR-equivalent) is submitted via the Fatoora portal and an On-Boarding process is completed. Each CSID is bound to a single taxpayer, a single EGS instance, and a defined VAT-registration scope.

### 2.2 The CSID Onboarding Flow

The onboarding flow is:

1. The EGS generates a key pair (typically ECDSA secp256k1 or RSA 2048+).
2. The EGS generates a CSR with embedded organisational identification matching the taxpayer's VAT registration.
3. The EGS submits the CSR to ZATCA's Compliance Onboarding API with an OTP obtained from the Fatoora portal.
4. ZATCA returns a Compliance CSID (provisional certificate) valid for a short window.
5. The EGS issues sample invoices signed with the Compliance CSID against the Compliance API.
6. On successful compliance demonstration, the EGS requests the Production CSID via the Compliance API.
7. The Production CSID is issued and used for actual invoice signing.

### 2.3 CSID Storage and Protection

The private key associated with the CSID must never leave the EGS environment. In SLIS-GMS, private keys are stored in AWS KMS (or equivalent HSM-backed key store) under per-tenant key isolation, with signing operations exposed via a controlled internal API. The KMS configuration enforces that only the cryptographic stamping subsystem can request signing operations; no human operator and no other service has direct access to the private key material.

### 2.4 CSID Renewal

CSIDs have a defined validity period (typically 12 months). Renewal must be performed before expiry — late renewal triggers an invoice issuance outage. SLIS-GMS runs a renewal cron at T-60 days, T-30 days, and T-7 days before expiry, with escalation to the tenant administrator and to SalisAuto operations. Renewal uses the same onboarding flow with the Compliance CSID intermediate step.

| CSID Phase | Validity | Operation Allowed | Action Required |
|---|---|---|---|
| Compliance CSID | Hours-days | Sample signing | Promote to Production |
| Production CSID (fresh) | 12 months | Production signing | None |
| Production CSID (T-60) | <60 days remaining | Production signing | Renewal advisory |
| Production CSID (T-7) | <7 days remaining | Production signing | Renewal mandatory |
| Production CSID (expired) | 0 | Signing blocked | Reissue mandatory |

## 3. Base64 TLV QR Code Structure and Payload Composition

### 3.1 The TLV Encoding

The Phase 2 QR code is not a free-format payload — it is a structured Tag-Length-Value sequence specified by ZATCA. Each field is encoded as Tag (1 byte), Length (1 byte), Value (N bytes), and the complete sequence is Base64-encoded before being embedded in the QR code.

### 3.2 The Mandatory Fields

The mandatory TLV fields for a Phase 2 standard tax invoice are:

| Tag | Field | Format | Example |
|---|---|---|---|
| 1 | Seller Name | UTF-8 string | "Salisco Auto Dealership LLC" |
| 2 | VAT Registration Number | 15-digit string | "300000000000003" |
| 3 | Invoice Timestamp | ISO 8601 UTC | "2026-06-03T10:30:45Z" |
| 4 | Invoice Total (with VAT) | Decimal string | "12500.00" |
| 5 | VAT Total | Decimal string | "1630.43" |
| 6 | Hash of XML Invoice | Base64 SHA-256 | "Ab3X..." |
| 7 | ECDSA Signature | Base64 | "MEQCIH..." |
| 8 | Public Key | Base64 X.509 | "MIIBIjAN..." |
| 9 | Signature of CSID | Base64 | "MEUCIQ..." |

### 3.3 The QR Code Lifecycle

The QR code is generated at invoice issuance, after the XML invoice has been built and the hash and signature computed. The QR code is embedded in the human-readable PDF/A-3 representation of the invoice and is the primary verification artefact for consumer-side and authority-side validation. A consumer scanning the QR with the Fatoora consumer app sees the seller, the VAT, the totals, and a verification status — failure to verify (signature invalid, hash mismatch, certificate revoked) is the primary consumer-facing red flag.

### 3.4 The Verification Path

The verification path consumes the Base64 TLV, decodes the structure, extracts the public key, validates the certificate chain against ZATCA's root, validates the ECDSA signature over the canonicalised XML hash, and reports a binary verified/not-verified result with structured error detail. SLIS-GMS implements both the issuing path (build TLV, sign, embed in QR) and the verification path (consume TLV, decode, validate) — the latter being used for incoming-invoice processing in the procurement module.

## 4. Previous Invoice Hash Chain and Tamper Evidence

### 4.1 The Hash Chain Concept

Every Phase 2 invoice references the SHA-256 hash of the immediately previous invoice issued by the same EGS instance. The chain is initialised by a known genesis value at the first invoice. The chain provides tamper evidence: removing or modifying any invoice breaks the hash chain at that point and renders all subsequent invoices verifiably out of sequence.

### 4.2 The Sequence Discipline

The hash chain enforces a strict sequence discipline. Two invoices cannot be issued in parallel — they must serialise, each consuming the prior's hash and producing the next. In a multi-tenant, multi-branch deployment, this means each EGS instance (typically one per branch per device, registered as a separate Production CSID) has its own independent hash chain.

### 4.3 Sequence Failures and Reconstruction

Sequence failures arise from: software faults that drop a hash, manual interventions that bypass the chain, parallel-issuance race conditions, and database corruption. ZATCA requires that the chain be reconstructable from issued invoices, and that any sequence break be documented and reported. SLIS-GMS implements a chain-integrity verification cron that walks the chain and reports any break to operations within minutes.

```
+--------------------------------------------------------------+
|                  ZATCA Phase 2 Hash Chain                    |
+--------------------------------------------------------------+
|                                                              |
|  Genesis (0000...00)                                         |
|       |                                                      |
|       v                                                      |
|  Invoice 1 -> Hash(Invoice 1) = H1                           |
|       |                                                      |
|       v                                                      |
|  Invoice 2 (PIH=H1) -> Hash(Invoice 2) = H2                  |
|       |                                                      |
|       v                                                      |
|  Invoice 3 (PIH=H2) -> Hash(Invoice 3) = H3                  |
|       |                                                      |
|       v                                                      |
|  Invoice N (PIH=H[N-1]) -> Hash(Invoice N) = HN              |
|                                                              |
|  Tamper detection: any modification to invoice K             |
|  changes HK, which breaks the PIH reference in invoice       |
|  K+1, which propagates downstream until detected.            |
|                                                              |
+--------------------------------------------------------------+
```

### 4.4 Multi-Device Chain Management

For dealerships with multiple service-bay devices or multiple sales-desk devices, each device runs its own EGS instance with its own CSID and its own hash chain. SLIS-GMS routes invoice issuance to the correct EGS instance based on device registration, ensuring the chain integrity is preserved per device. The aggregation for tenant-level reporting joins the device chains by VAT registration without merging the cryptographic chains themselves.

## 5. SLIS-GMS Cryptographic Stamping Subsystem

### 5.1 The Subsystem Architecture

The SLIS-GMS cryptographic stamping subsystem is a dedicated service isolated from the main application stack. It exposes a narrow internal API: `sign-invoice` (input: canonicalised XML, output: TLV-encoded signature payload), `verify-invoice` (input: TLV payload + XML, output: validation result), `renew-csid` (administrative operation), and `chain-integrity-check` (operational diagnostic).

### 5.2 The Per-Tenant Configuration

Each tenant has: VAT registration number, ZATCA wave assignment, business-location registrations, device registrations (one EGS instance per device), per-device CSID, per-device hash chain head, and per-device sequence counter. Configuration is held in a per-tenant configuration store with encryption at rest and access logged.

### 5.3 The Failure Handling

Phase 2 requires synchronous clearance for Standard invoices. ZATCA Fatoora API failures (timeout, 5xx, intermittent network) must be handled gracefully: SLIS-GMS implements a retry policy with exponential backoff capped at 30 seconds, fallback queueing for asynchronous re-clearance attempt within the 24-hour permitted window for Simplified invoices, and operator alert with the invoice held in a clearance-pending state. The platform never silently issues an unsigned invoice.

### 5.4 The Observability Posture

The subsystem emits structured telemetry on every operation: sign success/failure with detailed reason, clearance success/failure with ZATCA response code, chain integrity verifications, CSID renewal status, certificate expiry advance warnings, TLV encoding errors, and verification path results. The metrics are surfaced in the operations dashboard with alerts on threshold breaches.

| Telemetry Metric | Alert Threshold | Operational Action |
|---|---|---|
| Clearance failure rate per tenant | >2% over 1 hour | Investigate Fatoora API health |
| CSID renewal advance warning | T-30 days | Tenant admin notification |
| Chain integrity break | Any occurrence | Operations escalation immediately |
| TLV encoding error | Any occurrence | Code-defect escalation |
| Sign latency p99 | >2 seconds | Performance investigation |

## 6. Practical Use Cases

**Use Case 1 — First-Wave Tenant Onboarding.** A large dealership tenant assigned to the first Phase 2 wave (revenue above SAR 3 billion) must transition from Phase 1 invoicing to Phase 2 clearance within 30 days. SLIS-GMS executes the parallel-running mode: invoices are issued under Phase 1 conventions while Phase 2 stamping runs in shadow mode, validating end-to-end signing and clearance without releasing Phase 2 invoices. After 14 days of clean shadow runs, the tenant cuts over to Phase 2 issuance with a one-hour change window and full rollback to Phase 1 available for 72 hours.

**Use Case 2 — Multi-Branch Service Workshop.** A dealership operates four service workshop locations, each with three service-bay devices. Each device runs an independent EGS instance with its own Production CSID and hash chain. The chain-integrity cron runs hourly, validating each chain independently. A device replacement (failed tablet, technician replacement device) triggers the onboarding workflow for a new CSID; the prior CSID is revoked through the Fatoora portal and its hash chain is sealed (no further invoices issued under that chain).

**Use Case 3 — Adversarial Audit Reconstruction.** A ZATCA tax audit demands reconstruction of all invoices issued by a specific tenant over a 24-month window. SLIS-GMS produces: the full XML invoice archive, the TLV payloads, the certificate chain for the period (including any renewals), the hash chain walk demonstrating integrity, and a reconciliation report against the tenant's submitted VAT returns. The reconstruction completes within 4 hours for tenants up to 500,000 invoices.

## 7. Operational Failure Modes and Recovery Procedures

The subsystem documents specific failure modes: CSID-expired-during-issuance (caught at sign time, request held), KMS-unavailable (signing paused, operator alert), Fatoora-API-unreachable (retry then queue per invoice type), chain-break-detected (chain sealed, new chain initialised after investigation), and TLV-encoding-defect (invoice rejected, code review). Each failure mode has a documented runbook with required actions, escalation path, and recovery validation checklist.

The recovery posture distinguishes recoverable failures (transient, no consumer-visible impact) from non-recoverable failures (chain break, audit reconstruction required). Non-recoverable failures trigger a documented post-incident review with reporting to ZATCA where required and customer communication where consumer-visible impact occurred.

## Related Topics

- ZATCA Phase 1 Generation Phase baseline
- VAT registration and 15-digit identifier discipline
- Fatoora portal operations
- Etimad tax-administration portal integration
- Saudi e-invoicing XSD/SDS specification
- ECDSA secp256k1 cryptographic primitives

## Sources

- ZATCA E-Invoicing Implementing Regulations
- ZATCA Phase 2 Technical Specification (XSD/SDS bundles)
- Fatoora Developer Portal documentation
- ZATCA Compliance Solution certification guide
- RFC 7807 Problem Details (referenced for error model)
- X.509 certificate standard

## Audiences

- Compliance and tax officers at dealership tenants
- SalisAuto platform engineering team responsible for the stamping subsystem
- SalisAuto operations team monitoring clearance health
- ZATCA-facing administrators managing CSID enrolment
- Auditors conducting Phase 2 readiness reviews
- Tenant administrators managing device registrations and renewals
