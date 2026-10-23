# Counsel Handoff Package — Payment Processor Correction (Stripe → Moyasar)

| Field          | Value                        |
|----------------|------------------------------|
| Prepared       | 2026-10-15                   |
| Prepared by    | SALIS AUTO PMO               |
| Status         | Draft — pending counsel review |
| Related DPA    | SA-LGL-003 (v1.1, Draft)     |
| Classification | Internal — Confidential      |

---

## 1. Purpose

This package documents a factual correction to the SALIS AUTO legal documents: the payment processor was identified as **Stripe**, but the selected processor is **Moyasar**. The correction was applied across the Data Processing Agreement (DPA), Privacy Policy, Cookie Policy, and End User License Agreement (EULA), and the documents are submitted for counsel review and sign-off.

## 2. Summary of Change

| Item            | Before       | After         |
|-----------------|--------------|---------------|
| Payment processor | Stripe     | Moyasar       |
| Jurisdiction    | "Compliant jurisdiction" | Kingdom of Saudi Arabia |

Moyasar is a SAMA-licensed payment service provider domiciled in the Kingdom of Saudi Arabia (per `docs/management/vendor-management-plan.md` and `docs/project-management/procurement-management.md`). This change removes the payment processor's reliance on the "compliant jurisdiction" designation and aligns it with the DPA's primary-processing location in the Kingdom.

## 3. Documents Amended

| Document                                             | Section / Location              | Change                                      |
|------------------------------------------------------|---------------------------------|---------------------------------------------|
| `data-processing-agreement.md` (SA-LGL-003)          | §4.1 Current Sub-processors     | Stripe → Moyasar; location → KSA           |
| `data-processing-agreement.md` (SA-LGL-003)          | Header / §14 Document Control   | Bumped to v1.1; status set to Draft; revision noted |
| `privacy-policy.md`                                  | §7.1 Third-Party Recipients     | "Payment processor (Stripe)" → "Payment processor (Moyasar)" |
| `cookie-policy.md`                                   | §4.2 Third-Party Cookies        | Stripe → Moyasar (payment session / fraud-prevention cookie) |
| `end-user-license-agreement.md`                      | §3.1 Permitted Uses             | "make payments via Stripe" → "make payments via Moyasar" |
| `end-user-license-agreement.md`                      | §6.1 In-App Purchases           | "processed through Stripe" → "processed through Moyasar" |
| `end-user-license-agreement.md`                      | §6.4 In-App Purchases           | "subject to Stripe's terms" → "subject to Moyasar's terms" |

## 4. Sub-processor List — Before / After

### Before (DPA §4.1)

| Sub-processor            | Processing Activity | Data Processed                     | Location              |
|--------------------------|---------------------|------------------------------------|-----------------------|
| Cloud hosting provider   | Infrastructure      | All tenant data (encrypted)        | Kingdom of Saudi Arabia |
| ZATCA (Fatoora Platform) | E-invoice clearance | Invoice data, VAT numbers, XML     | Kingdom of Saudi Arabia |
| **Stripe**               | Payment processing  | Transaction amounts, payment tokens | **Compliant jurisdiction** |
| SMS provider             | OTP / notifications | Phone numbers, message content     | Kingdom of Saudi Arabia |
| Email service provider   | Transactional email | Email addresses, notification content | Compliant jurisdiction |

### After (DPA §4.1)

| Sub-processor            | Processing Activity | Data Processed                     | Location              |
|--------------------------|---------------------|------------------------------------|-----------------------|
| Cloud hosting provider   | Infrastructure      | All tenant data (encrypted)        | Kingdom of Saudi Arabia |
| ZATCA (Fatoora Platform) | E-invoice clearance | Invoice data, VAT numbers, XML     | Kingdom of Saudi Arabia |
| **Moyasar**              | Payment processing  | Transaction amounts, payment tokens | **Kingdom of Saudi Arabia** |
| SMS provider             | OTP / notifications | Phone numbers, message content     | Kingdom of Saudi Arabia |
| Email service provider   | Transactional email | Email addresses, notification content | Compliant jurisdiction |

No other sub-processor changed. The email service provider remains listed as "Compliant jurisdiction" and is out of scope for this correction.

## 5. Basis and Rationale

- **Selected processor**: Moyasar is a SAMA-licensed payment service provider operating in Saudi Arabia and settling in SAR.
- **Data residency**: The change aligns the payment processor's location with DPA §9.1, which states that all primary data processing occurs within the Kingdom of Saudi Arabia.
- **No data-category change**: The processor continues to receive transaction amounts and payment tokens; card details remain tokenized and are not stored by SALIS AUTO.
- **PDPL alignment**: A KSA-domiciled, SAMA-licensed processor reduces cross-border transfer considerations under DPA §9.

## 6. Items for Counsel Review

1. Confirm the processor designation and that "transaction amounts, payment tokens" accurately describes data processed by Moyasar.
2. Confirm the "Kingdom of Saudi Arabia" location assertion and SAMA-license basis are sufficient for the sub-processor disclosure.
3. Confirm no cross-border transfer safeguards under DPA §9 are now required for the payment processor.
4. Confirm the EULA references to Moyasar's terms of service and privacy policy are appropriate.
5. Review the DPA v1.1 Draft status and authorize re-approval to "Approved" upon sign-off.

## 7. Open Items (Outside Legal Docs)

The following non-legal documents still reflect Stripe as current and Moyasar as an alternative/evaluated vendor, and should be reconciled by the PMO:

- `docs/management/vendor-management-plan.md` — line 58: lists Stripe as the payment gateway with Moyasar as comparison; line 276: lists Stripe as current and Moyasar as "evaluated".
- `docs/project-management/procurement-management.md` — line 61: lists Moyasar as "Payment gateway (alt)".

Recommendation: update these to reflect Moyasar as the selected, current processor so vendor-management and procurement records agree with the legal documents.

## 8. Sign-off

| Role                       | Name | Date | Signature |
|----------------------------|------|------|-----------|
| Legal counsel — review     |      |      |           |
| PMO — approval             |      |      |           |
| Data Protection Officer    |      |      |           |
