# ZATCA E-Invoicing Integration Guide

| | |
|---|---|
| **Audience** | Integration and backend engineers, implementation consultants configuring a tenant, technical sales answering ZATCA questions |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_integration_catalogue.md`, `../../salisauto_Legal_Compliance_Bundle17/02_zatca_vat_and_zakat_compliance.md`, `../salisauto_HelpCenter_Tutorial_Bundle15/04_tutorial_accounting_month_end.md` |

## Summary

SALIS AUTO is certified for ZATCA (Zakat, Tax and Customs Authority) e-invoicing Phase 1 (QR code) and Phase 2 (Fatoorah, real-time integration). This guide explains how an invoice flows through validation, QR generation, submission, and clearance inside the product; what has to be configured per tenant; how failures are handled; and how the signer is architected so that Phase 3, when published, is an adapter change rather than a rewrite. Regulatory background (VAT thresholds, Zakat, filing calendar) lives in the compliance bundle.

## 1. What the integration must produce

| Requirement | How SALIS AUTO meets it |
|---|---|
| Seller name in Arabic and English | Garage profile with Arabic company name and address |
| Seller VAT registration number (TRN), 15 digits | Validated on entry; pattern `^3\d{14}$`; displayed as `310 122 393 500 003` |
| Invoice date, Gregorian and Hijri | Dual-date rendering from the Hijri utilities |
| Sequential invoice number | Enforced by the invoice service |
| Totals and VAT amount in SAR | 15% VAT applied automatically; VAT (15%) shown as its own line |
| QR code (Phase 1 minimum) | TLV-encoded, Base64 string embedded in the PDF |
| Phase 2 cryptographic stamp | UUID plus QR hash returned by ZATCA and stored with the invoice |
| Buyer TRN on B2B invoices | Captured on the customer record |
| Archive | Signed XML retained; 5-year archival in product documentation, 10-year retention in the corporate legal manual (see open items) |
| Invoice format | UBL 2.1 XML |

QR TLV tags: 1 seller name, 2 VAT registration number, 3 timestamp (ISO 8601), 4 total with VAT (two decimals), 5 VAT amount (two decimals). The encoder auto-detects the runtime (browser or Node) to produce the Base64 string.

## 2. Tenant configuration

Per-garage settings are stored in the Saudi tax compliance table: VAT registration number, VAT enabled flag, VAT rate (default 0.15), ZATCA certified flag and certification date, Zakat enabled flag and rate (default 0.025), Arabic invoice flag, Arabic company name and address.

Configuration steps for a new tenant:

1. Enter the TRN and Arabic legal name and address in garage settings; confirm the TRN validates.
2. Set VAT to 15% (and any zero-rated categories such as export services if relevant).
3. Onboard the tenant's e-invoicing unit with ZATCA: certificate, unit identifier, and the one-time onboarding password are supplied through environment configuration (`ZATCA_CERT`, `ZATCA_UNIT_ID`, `ZATCA_OTP`; the API brief also references `ZATCA_API_KEY` and `ZATCA_API_SECRET`). Never place these values in tickets or documents.
4. Set the environment flag: sandbox for testing, production for live clearance. Sandbox and production are selectable at tenant level.
5. Issue a test invoice in sandbox, validate, generate the QR, submit, and confirm a cleared status before switching to production.

## 3. Runtime flow

```
Job card completed
   → Invoice created with line items (atomic)         POST /api/invoices/with-items
   → Invoice finalised                                 POST /api/invoices/:id/finalize
   → Validate against ZATCA rules                      POST /api/saudi/zatca/validate-invoice/:id
   → Generate QR (TLV → Base64)                        GET  /api/saudi/zatca/qr/:invoiceId
   → Submit for Phase 2 clearance                      POST /api/saudi/zatca/submit/:invoiceId
   → Clearance status and stamp stored on the invoice
   → PDF with QR and stamp sent to the customer        POST /api/invoices/:id/send, GET /api/invoices/:id/pdf
   → VAT summary for the period                        GET  /api/saudi/vat/summary
```

Compliance endpoints require an authenticated session; the Hijri date endpoint is public. B2B invoices are cleared in real time; B2C invoices are reported in daily batches within 24 hours, per the compliance calendar. Validation failures name the field; typical causes are a malformed seller VAT number, missing buyer details on B2B invoices, rounding differences in totals, and timestamps outside tolerance.

## 4. Failure handling and operations

| Situation | Behaviour | Operator action |
|---|---|---|
| ZATCA unreachable | Submission queued with retry and exponential backoff | Watch the queued-versus-cleared indicator; no manual resubmit |
| Validation error | Invoice flagged with the failing field | Correct the invoice, re-validate |
| Clearance rejected | Rejection reason stored | Manual override workflow requires a justification and is audit-logged |
| Certificate approaching expiry | Alerts at T-30, T-7, T-1 | Renew; certificates are held in key-management storage with quarterly rotation rehearsals |
| Reconciliation gap | Daily reconciliation report | Finance reviews daily; monthly clearance success-rate review |

Monitoring targets from the Phase 3 reference: p95 sign-plus-QR under 200 ms; a Sev-1 alarm if clearance success drops below 99% for more than 15 minutes; every clearance attempt logged immutably with hash chaining.

## 5. Architecture: modular signer

- The signer is a dedicated service using an adapter pattern. A Phase 2 adapter is the current implementation; a Phase 3 adapter slot is scaffolded but not implemented.
- The dispatch layer routes each invoice through the active adapter according to tenant configuration.
- UBL XML generation is parameterised with declarative, field-by-field schema rules, so new required fields ship as configuration plus an adapter update rather than a core refactor.
- Per-tenant feature flag for Phase 3 mode allows pilot tenants to opt in early; reporting distinguishes Phase 2 and Phase 3 invoices; both run side by side during cutover with no data loss.
- If GCC harmonisation arrives, the same framework hosts a UAE FTA adapter and a Bahrain NBR adapter behind a single signer with country-configured dispatch.

## 6. Test infrastructure

- Conformance suite: schema validation against the published XSDs, QR-TLV decode and re-encode round trip, independent signature verification, certificate-chain validation, a clearance mock for offline tests, and a golden-file regression set.
- ZATCA sandbox exercised automatically every night; errors triaged within 24 hours.
- Customer dry-run mode: a tenant can submit-but-not-issue invoices for review before cutover.
- Release checklist: XSD validation, TLV round trip, signature verifies, cert chain valid, p95 latency regression under 10%, conformance green, documentation and bilingual release note updated.

## 7. Phase 3 readiness (anticipatory)

What the reference plan expects Phase 3 may bring: sector-specific schemas, cross-border GCC reporting, tighter clearance SLAs including real-time B2C, an enhanced QR payload, shorter certificate lifecycles, deeper audit-trail requirements, stamping of credit and debit notes, and buyer-side validation. Commitments: readiness signal within 7 days of a published spec, engineering plan within 14 days, conformance green within 30 days, pre-cutover education for 100% of tenants, zero Sev-1 incidents tied to cutover, at least 99.5% clearance success from day one, and under 14 days migration per tenant. Communication plan: internal notice within 4 hours of publication, customer email and webinar within 14 days, weekly customer email from T-60, a pilot cohort of about 25 tenants, 72-hour on-call surge at cutover, and 30/60/90-day reviews.

## 8. Integrator checklist

- [ ] Tenant TRN, Arabic name, and address entered and validated.
- [ ] VAT 15% and Zakat settings confirmed.
- [ ] E-invoicing unit onboarded; secrets held only in environment configuration.
- [ ] Sandbox test invoice cleared end to end.
- [ ] Production flag set; first live invoice cleared and reviewed by the accountant.
- [ ] Daily reconciliation report recipient assigned.
- [ ] Certificate expiry alert recipient assigned.
- [ ] Accountant trained on validate → QR → submit and the gate-pass step.

## Open items

- Reconcile the invoice archive period stated in product documentation (5 years) with the corporate retention schedule (10 years) `[to confirm with legal]`.
- Confirm which ZATCA environment variables the current build reads `[to confirm with engineering]`.
- Confirm whether credit and debit notes are already stamped in the current release `[to confirm]`.
