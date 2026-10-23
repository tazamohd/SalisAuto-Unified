# Annual ZATCA Audit Preparation Playbook

## Executive Summary

ZATCA (Zakat, Tax and Customs Authority) is the Saudi tax authority that operates the FATOORA e-invoicing programme and audits VAT-registered businesses annually or on-demand. SalisAuto's exposure to ZATCA is twofold: as a SaaS vendor whose product produces ZATCA-compliant e-invoices for tenant garages, and as a Saudi-registered entity whose own corporate VAT filings are subject to ZATCA review. This playbook focuses on the vendor obligation — proving that SalisAuto's invoicing system correctly implements Phase 1 (QR code on B2C simplified invoices, December 2021 mandate) and Phase 2 (XML + API-based clearance with ZATCA for B2B standard invoices, rolling waves from January 2023). The playbook delivers: a complete evidence-pack table of contents, a sample-invoice generation harness with reproducible test cases covering 14 invoice scenarios, a control narrative per phase, the eight most common findings with remediation patterns, a FATOORA portal walkthrough including the developer/integrator portal, and the sandbox testing checklist that must be cleared before any live submission cutover. The playbook assumes the compliance officer has TRN access and the integration uses SalisAuto's standard cryptographic-stamp identifier (CSID) flow with EGS (e-invoice generation system) certification. A compliance officer should be able to execute the playbook end-to-end in a 5-day sprint and walk into the annual audit with a defensible evidence pack.

## Table of Contents

1. ZATCA at a Glance
2. SalisAuto's ZATCA Architecture
3. Evidence Pack — Contents & Structure
4. Phase 1 Audit Specifics (Generation Phase)
5. Phase 2 Audit Specifics (Integration Phase)
6. Sample-Invoice Generation Harness
7. Control Narratives
8. FATOORA Portal Walkthrough
9. Sandbox Testing Before Live Cutover
10. Common Findings & Remediation
11. Audit Day Checklist
12. Continuous Monitoring
13. Use Cases
14. Related Topics
15. Sources
16. Audiences

---

## 1. ZATCA at a Glance

### 1.1 Regulatory Mandate

ZATCA was created in 2021 by merging the General Authority of Zakat and Tax (GAZT) with the General Authority of Customs. It administers VAT (15% standard rate), Zakat (2.5% Islamic wealth tax), excise tax, and customs. The FATOORA e-invoicing programme was launched under VAT regulation amendment of October 2020 and implemented in two phases.

**Phase 1 — Generation phase.** From 4 December 2021, all VAT-registered businesses must issue electronic invoices (XML or PDF/A-3 with embedded XML) and tax notes that include a TLV (Tag-Length-Value) base64-encoded QR code for simplified tax invoices (B2C). No connection to ZATCA is required in Phase 1.

**Phase 2 — Integration phase.** Rolling waves from 1 January 2023 (Wave 1 — taxpayers with revenue > SAR 3 billion). Each wave broadens the threshold; by 2026 most VAT-registered businesses are in scope. Phase 2 requires real-time API integration with ZATCA for standard invoices (B2B) — clearance model — and reporting within 24 hours for simplified invoices (B2C) — reporting model.

### 1.2 SalisAuto's Wave

SalisAuto's largest tenant by revenue crossed the SAR 100M threshold in Q2 2024 and entered Wave 9 (effective 1 December 2024). The bulk of SalisAuto's tenants are smaller and are progressively brought in scope by ZATCA's wave-extension notices. SalisAuto's policy is to onboard every tenant into Phase 2 capability at SaaS-level so the wave-trigger is a configuration toggle, not a project.

### 1.3 Audit Triggers

ZATCA can trigger an audit through: routine selection, risk-based selection (high refund claims, sector risk), referral from another tax authority, or following a taxpayer complaint. SalisAuto's audit profile is "low" — clean VAT filings, prompt response to information requests, and Phase 2 certification — but a SaaS vendor is also at risk of inspection if a tenant fails an audit and ZATCA traces the issue back to the invoicing system.

---

## 2. SalisAuto's ZATCA Architecture

### 2.1 Component Map

```
Tenant garage user creates invoice
        │
        ▼
┌─────────────────────────────────────┐
│ SalisAuto Invoice Service           │
│ - Generate UBL 2.1 XML              │
│ - Compute invoice hash (SHA-256)    │
│ - Sign with EGS private key (ECDSA) │
│ - Build TLV QR code                 │
└─────────────────────────────────────┘
        │
        ├──── Standard invoice (B2B) → ZATCA Clearance API
        │      Returns cleared XML + UUID + cryptographic stamp
        │
        └──── Simplified invoice (B2C) → ZATCA Reporting API
               Returns acknowledgement (within 24 hours)
        │
        ▼
Invoice PDF generated with embedded XML (PDF/A-3)
QR code printed on invoice
Tenant emails/prints invoice to customer
```

### 2.2 Key Components

- **EGS (E-invoice Generation System)** — the SalisAuto component certified by ZATCA. Each tenant has a unique EGS ID and CSID (Cryptographic Stamp Identifier).
- **Onboarding flow** — `POST /api/zatca/onboard` calls ZATCA Compliance CSID API with OTP, receives compliance CSID, then promotes to production CSID after passing compliance tests.
- **Clearance/Reporting service** — `POST /api/zatca/submit-invoice` formats UBL XML, computes hash, signs, calls the appropriate ZATCA endpoint.
- **Storage** — Cleared XML + ZATCA response + invoice PDF stored in S3 with `WORM` (write-once-read-many) lifecycle for 7 years (ZATCA retention requirement is 6 years; SalisAuto stores 7 for safety).
- **Replay queue** — Failed submissions are queued in SQS with exponential backoff (24-hour ZATCA tolerance for B2C).

### 2.3 Cryptographic Identity

Each EGS holds an ECDSA secp256k1 private key generated inside AWS KMS (HSM-backed, FIPS 140-2 Level 3). Public keys are submitted to ZATCA during onboarding. The compliance CSID (90-day validity) is rotated to a production CSID (1-year validity) after passing 6 compliance tests. Production CSID rotation is scheduled 30 days before expiry.

---

## 3. Evidence Pack — Contents & Structure

### 3.1 Folder Structure

```
/evidence/zatca/FY2026/
  ├── 01_overview/
  │   ├── architecture.pdf
  │   ├── data-flow-diagram.pdf
  │   └── component-inventory.xlsx
  ├── 02_certifications/
  │   ├── EGS-certification-letter.pdf
  │   ├── ZATCA-onboarding-confirmation.pdf
  │   └── KMS-FIPS-certification.pdf
  ├── 03_policies/
  │   ├── e-invoicing-policy-v3.2.pdf
  │   ├── key-management-procedure-v2.1.pdf
  │   └── invoice-retention-policy-v1.4.pdf
  ├── 04_controls/
  │   ├── CTRL-091_xml-schema-validation.pdf
  │   ├── CTRL-092_cryptographic-signing.pdf
  │   ├── CTRL-093_qr-code-generation.pdf
  │   ├── CTRL-094_zatca-api-integration.pdf
  │   ├── CTRL-095_retention.pdf
  │   └── CTRL-096_csid-rotation.pdf
  ├── 05_sample-invoices/
  │   ├── B2B-standard-cleared/ (50 samples)
  │   ├── B2C-simplified-reported/ (50 samples)
  │   ├── credit-notes/ (10 samples)
  │   └── debit-notes/ (10 samples)
  ├── 06_test-reports/
  │   ├── sandbox-test-2026-Q1.pdf
  │   ├── compliance-csid-tests.pdf
  │   └── production-soak-test.pdf
  ├── 07_logs/
  │   ├── submission-success-2026-FY.csv
  │   ├── submission-failures-2026-FY.csv
  │   └── replay-queue-snapshot.csv
  ├── 08_management-review/
  │   ├── 2026-Q1-review-minutes.pdf
  │   ├── 2026-Q2-review-minutes.pdf
  │   ├── 2026-Q3-review-minutes.pdf
  │   └── 2026-Q4-review-minutes.pdf
  └── 09_findings-tracker/
      └── prior-year-findings-status.xlsx
```

### 3.2 Evidence Item Card

Each evidence item carries a card:

```
Evidence ID: ZATCA-EVI-0034
Control: CTRL-093 QR code generation
Type: Inspection (sample test)
Source: SalisAuto invoice service v4.2.1
Collected by: Maha A.
Collected on: 2026-04-12
Approved by: Compliance Officer
Approved on: 2026-04-14
Auditor-shareable: Yes
Retention: 7 years
```

---

## 4. Phase 1 Audit Specifics (Generation Phase)

### 4.1 Auditor Focus Areas

- QR code presence on every B2C simplified invoice.
- QR code structure conformance (TLV with 5 mandatory fields).
- Arabic-language invoice content.
- VAT calculation accuracy (15% with rounding rules).
- Sequential invoice numbering with no gaps.

### 4.2 QR Code TLV Structure

The Phase 1 QR code must be a base64-encoded TLV with the following 5 fields:

| Tag | Field | Encoding |
|-----|-------|----------|
| 1 | Seller name | UTF-8 |
| 2 | VAT registration number | UTF-8 |
| 3 | Invoice timestamp | ISO 8601 with TZ |
| 4 | Invoice total (with VAT) | UTF-8, 2 decimals |
| 5 | VAT amount | UTF-8, 2 decimals |

Phase 2 adds 4 additional fields (hash, signature, public key, signature of public key) for clearance/reporting model.

### 4.3 Common Phase 1 Audit Questions

1. Show me 10 random invoices from the past 12 months with valid QR codes.
2. Decode this QR code in front of me using your harness.
3. Show me an invoice issued before Phase 1 effective date (4 Dec 2021). What was different?
4. What happens if the invoice total recalculates after the QR is generated?
5. How do you handle credit notes — do they have QR codes?

---

## 5. Phase 2 Audit Specifics (Integration Phase)

### 5.1 Auditor Focus Areas

- Real-time clearance for standard invoices, 24-hour reporting for simplified.
- UBL 2.1 XML schema conformance.
- Cryptographic stamp validity.
- CSID lifecycle (compliance → production → renewal).
- Submission error handling and replay.
- Storage retention and integrity.
- API rate-limit handling.

### 5.2 UBL 2.1 XML Schema

The submission XML must conform to ZATCA's profile of UBL 2.1 with KSA extensions. Key elements:

- `ProfileID` — `reporting:1.0` (simplified) or `standardinvoice:1.0` (standard).
- `ID` — invoice sequential number.
- `UUID` — invoice UUID v4.
- `IssueDate` and `IssueTime`.
- `InvoiceTypeCode` — 388 standard, 381 credit note, 383 debit note; with subtype indicating B2B/B2C.
- `AccountingSupplierParty` — seller details including VAT number.
- `AccountingCustomerParty` — buyer details (mandatory for standard, optional for simplified).
- `TaxTotal` with VAT category and rate.
- `LegalMonetaryTotal` with payable amount.
- `InvoiceLine` per line item.

### 5.3 Clearance Model (Standard B2B)

```
POST /clearance/single
Headers:
  Accept: application/json
  Authorization: Basic <production-CSID-base64>
  Accept-Version: V2
Body:
  invoiceHash: <base64 SHA-256 of canonicalised XML>
  uuid: <invoice UUID>
  invoice: <base64 of UBL XML with embedded UBLExtensions for signature>

Response (200 OK):
  reportingStatus: "REPORTED" or
  clearanceStatus: "CLEARED" with:
    cleared invoice (with ZATCA QR added)
    cryptographic stamp
```

### 5.4 Reporting Model (Simplified B2C)

```
POST /reporting/single  (within 24 hours of issuance)
Response:
  reportingStatus: "REPORTED" or "REPORTED_WITH_WARNINGS"
  warnings: [...]
```

---

## 6. Sample-Invoice Generation Harness

### 6.1 Harness Purpose

The harness produces reproducible test invoices on demand so an auditor can re-run any scenario. It lives at `/tools/zatca-harness/` and exposes a CLI:

```
$ zatca-harness generate --scenario B2C-cash-with-discount --output ./out/
Generated:
  - invoice.xml (UBL 2.1)
  - invoice.pdf (PDF/A-3 with embedded XML)
  - qr-code.png
  - tlv-decoded.json
  - signature-verification.txt
  - zatca-sandbox-response.json
```

### 6.2 Test Scenarios

The harness ships with 14 scenarios:

| # | Scenario | Invoice Type | Notes |
|---|----------|--------------|-------|
| 1 | B2C cash, single line | Simplified 388 | Baseline |
| 2 | B2C cash, multi-line | Simplified 388 | Multi-line VAT roll-up |
| 3 | B2C with discount | Simplified 388 | Discount before VAT |
| 4 | B2C zero-rated export | Simplified 388 | Zero-rate category |
| 5 | B2C exempt (health) | Simplified 388 | Exempt category |
| 6 | B2B standard, single line | Standard 388 | Baseline clearance |
| 7 | B2B standard, multi-line | Standard 388 | Multi-line clearance |
| 8 | B2B credit note | Credit 381 | References original |
| 9 | B2B debit note | Debit 383 | References original |
| 10 | B2B with foreign currency | Standard 388 | FX with SAR equivalent |
| 11 | B2B with prepayment | Standard 388 | Prepayment line |
| 12 | B2B with 3rd-party billing | Standard 388 | Additional party |
| 13 | B2C late-reported (replay) | Simplified 388 | After 24h |
| 14 | B2B clearance retry | Standard 388 | Simulated 503 then 200 |

### 6.3 Harness Output Example

For Scenario 6 (B2B baseline):

```json
{
  "scenario": "B2B-standard-single-line",
  "invoice_number": "INV-2026-DEMO-006",
  "uuid": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "issue_datetime": "2026-04-12T11:42:18+03:00",
  "seller": { "name": "Demo Garage Co", "vat": "300012345600003" },
  "buyer": { "name": "Demo Fleet Ltd", "vat": "300098765400003" },
  "lines": [
    { "description": "Oil change service", "qty": 1, "price": 200.00, "vat_rate": 0.15 }
  ],
  "totals": { "subtotal": 200.00, "vat": 30.00, "total": 230.00 },
  "hash": "9f8a...e3b",
  "signature_valid": true,
  "clearance_status": "CLEARED",
  "zatca_uuid": "ZATCA-...-001"
}
```

---

## 7. Control Narratives

### 7.1 CTRL-091 — XML Schema Validation

Every UBL invoice generated by SalisAuto is validated against the ZATCA-published XSD before submission. Validation failures are blocked at the API gateway; the user receives an error message in Arabic and English, and the failure is logged with a unique error code. The validator is libxml2-based, runs in <50ms, and is unit-tested against a corpus of 200+ ZATCA-published examples plus 50 SalisAuto-curated edge cases.

### 7.2 CTRL-092 — Cryptographic Signing

The invoice hash (SHA-256 of canonicalised XML) is signed with the EGS private key (ECDSA secp256k1) before submission. The private key never leaves AWS KMS; the signing operation is a KMS API call. The signature is embedded in the UBL extension `UBLExtensions/UBLExtension/ExtensionContent/UBLDocumentSignatures/SignatureInformation/Signature` per ZATCA spec.

### 7.3 CTRL-093 — QR Code Generation

The QR code is regenerated server-side on every PDF render, computed from the cleared invoice fields (not the original draft). The QR code library is `qrcode@^1.5.0` with error correction level M. The TLV is base64-encoded per ZATCA spec.

### 7.4 CTRL-094 — ZATCA API Integration

Submission to `clearance/single` (standard) or `reporting/single` (simplified) is via HTTPS with TLS 1.2+. Timeouts are 30 seconds for clearance, 60 seconds for reporting. On 5xx responses, the request is retried with exponential backoff (1s, 5s, 30s, 5m, 30m). On 4xx responses, the error is surfaced to the user.

### 7.5 CTRL-095 — Retention

Cleared invoices (UBL + ZATCA response + PDF) are stored in S3 with `WORM` (object-lock retention mode) for 7 years. Lifecycle policy moves objects to Glacier after 90 days. Index of all submissions is in DynamoDB with global secondary index by VAT number, date, and clearance status.

### 7.6 CTRL-096 — CSID Rotation

Production CSIDs are valid for 1 year. A CloudWatch alarm fires 30 days before expiry and creates a JIRA ticket assigned to the compliance team. CSID renewal is via the ZATCA Compliance CSID API followed by promotion to production CSID. Old CSID is retained for verification of historic signatures.

---

## 8. FATOORA Portal Walkthrough

### 8.1 Portal Overview

The FATOORA portal (`fatoora.zatca.gov.sa`) is the taxpayer-facing UI for ZATCA. The developer portal (`sandbox.zatca.gov.sa`) is the sandbox.

### 8.2 Onboarding via Portal

1. Log into FATOORA with taxpayer credentials (linked to TRN).
2. Navigate to "E-Invoicing" → "Onboarding Portal".
3. Generate an OTP (6-digit, 1-hour validity).
4. In SalisAuto admin, navigate to "ZATCA → Onboard EGS", enter OTP.
5. SalisAuto generates CSR (Certificate Signing Request), submits to ZATCA Compliance CSID API.
6. ZATCA returns compliance CSID; SalisAuto runs the 6 compliance tests.
7. SalisAuto submits production CSID request; ZATCA issues production CSID.
8. EGS appears in FATOORA portal as "Active".

### 8.3 Portal Inquiries During Audit

The auditor may ask the compliance officer to log into FATOORA portal live and demonstrate:

- The list of registered EGS units (each tenant garage).
- The latest 20 submissions per EGS.
- The CSID expiry date.
- The submission acknowledgment for a specific UUID.

### 8.4 Common Portal Errors

| Error | Cause | Fix |
|-------|-------|-----|
| OTP expired | OTP >1 hour | Regenerate OTP |
| CSR rejected | Wrong VAT in CSR | Verify VAT format (15 digit, 3xx..xxx03) |
| CSID not active | Compliance tests not passed | Re-run 6 compliance tests |
| Submission not found | Wrong UUID | Verify UUID matches submitted |

---

## 9. Sandbox Testing Before Live Cutover

### 9.1 The 6 Compliance Tests

ZATCA requires passing 6 compliance tests before issuing production CSID:

1. **Standard invoice** — generate, sign, submit; expect "CLEARED".
2. **Simplified invoice** — generate, sign, submit; expect "REPORTED".
3. **Standard credit note** — generate referencing a cleared standard invoice; expect "CLEARED".
4. **Simplified credit note** — generate referencing a reported simplified invoice; expect "REPORTED".
5. **Standard debit note** — generate; expect "CLEARED".
6. **Simplified debit note** — generate; expect "REPORTED".

SalisAuto's harness runs all 6 automatically during onboarding and stores responses.

### 9.2 Pre-Production Soak Test

Before promoting a tenant to live ZATCA submission, the compliance officer runs:

- 100 sandbox invoices spanning all 14 scenarios.
- Replay test: simulate ZATCA 503 then 200, confirm retry queue.
- Recovery test: simulate KMS unavailability, confirm queue.
- Schema test: malformed XML, confirm validator catches it.
- Sign-off: compliance officer reviews report, signs CSID promotion ticket.

### 9.3 Post-Cutover Monitoring

For 30 days post-cutover:

- All submissions monitored with double the alert thresholds.
- Daily report of success/failure to compliance officer.
- Weekly trend review with CTO.

---

## 10. Common Findings & Remediation

| # | Finding | Root Cause | Remediation Pattern |
|---|---------|-----------|---------------------|
| F1 | Some B2C invoices missing QR | PDF re-render race condition | Add idempotency key; regenerate QR pre-render |
| F2 | Sub-second precision in IssueTime drops | Library truncated | Use ISO 8601 with milliseconds |
| F3 | Discount line VAT computed incorrectly | Discount applied after VAT | Reorder: discount → VAT |
| F4 | Credit note missing reference to original | Optional handler skipped | Make BillingReference mandatory in form |
| F5 | CSID expired without rotation | Alarm not configured | Add CloudWatch alarm T-30, T-7, T-1 |
| F6 | Cleared XML deleted after 5 years | Lifecycle bug | Set WORM-lock retention to 7 years |
| F7 | Buyer VAT format invalid (no 3xx...03) | Form accepted any 15 digits | Add regex validation client + server |
| F8 | Reporting model submission >24h | Queue stuck | Add 12h alert; replay older than 18h |

---

## 11. Audit Day Checklist

- [ ] Compliance officer onsite or remote-available 9 AM – 5 PM.
- [ ] CTO on call for technical questions.
- [ ] FATOORA portal credentials verified the previous day.
- [ ] Evidence pack URL shared with auditor.
- [ ] Sample-invoice harness executable on a laptop.
- [ ] Last 90 days of submission logs queryable.
- [ ] Open-finding tracker visible.
- [ ] Conference room with screen and reliable internet.
- [ ] Coffee, water, and prayer breaks honoured.

---

## 12. Continuous Monitoring

Monthly:

- Submission success rate ≥ 99.5%.
- 24-hour reporting compliance ≥ 99.9%.
- CSID-expiry alarms green.
- Sample 20 random invoices, verify QR.

Quarterly:

- Internal audit by compliance team using auditor's checklist.
- Run all 14 harness scenarios end-to-end.
- Review ZATCA news feed for spec updates.

Annually:

- External audit (this playbook).
- CSID renewal.
- EGS recertification (if ZATCA requires).

---

## 13. Use Cases

### 13.1 New Tenant Onboarding to Phase 2

A new tenant garage signs up. The compliance officer assigns an EGS ID, generates the FATOORA OTP, and the tenant follows the in-app wizard. The 6 compliance tests run automatically. Within 2 hours the tenant is live in production.

### 13.2 Auditor Asks to Trace a Specific Invoice

The auditor produces a printed invoice and asks SalisAuto to prove it was cleared. The compliance officer queries the index by invoice number, retrieves the cleared XML and ZATCA response, displays the cryptographic stamp, and verifies the QR code matches.

### 13.3 ZATCA Spec Update

ZATCA publishes an updated spec for credit notes. The compliance officer triggers the spec-monitoring playbook: review diff, update XSD validator, update harness scenario, run regression, schedule deployment.

### 13.4 Tenant Disputes a Cleared Invoice

A tenant claims a customer never received an invoice but ZATCA shows it as cleared. The compliance officer retrieves the cleared XML, the audit log of email delivery, and the customer-portal access log to demonstrate delivery.

### 13.5 ZATCA Inspector Visits a Garage

An inspector visits a tenant garage. The compliance officer remotely demonstrates: live submission of a fresh invoice, QR code decoding, FATOORA portal lookup of the submitted UUID.

---

## 14. Related Topics

- Theme 11: Theme overview (control framework).
- Theme 01: Saudi regulatory deep dive.
- Theme 12: DR/BCP (CSID key recovery).
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md`.

## 15. Sources

- ZATCA E-Invoicing Implementation Guidelines (Version 3.0, May 2024).
- ZATCA XML Implementation Standards.
- ZATCA Detailed Guideline on Phase 2.
- `_ORGANIZED/security_compliance/saudi_compliance_zatca_vat.md`.
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md`.
- VAT Implementing Regulations (Royal Decree M/113).

## 16. Audiences

- Compliance officer (primary).
- CFO (sponsor).
- CTO (technical owner).
- ZATCA auditor.
- Tenant garage finance team (operational).
