# E-Invoicing, VAT, and Zakat Compliance

| | |
|---|---|
| **Audience** | Compliance officers, accountants, procurement, tenants preparing for an audit |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_compliance_bundle_overview.md`, `../c/User Documentation/02_front_office_how_to.md`, `../e/Help Center/Articles/03_issuing_a_zatca_compliant_invoice.md` |

## Summary

The Kingdom's e-invoicing programme, known as Fatoorah and administered by the tax and customs authority, requires structured electronic invoices. Phase 2 adds integration with the authority, meaning invoices must carry a code and be submitted for clearance. SALIS AUTO builds this into the invoicing flow rather than bolting it on, and the platform is in production with Phase 2 compliance.

## What the regulation requires

| Requirement | Detail |
|---|---|
| Structured invoices | Electronic, in the required format, not a scanned document or a spreadsheet |
| Identification code | A machine-readable code carried on the invoice |
| Clearance or reporting | Submission to the authority, with the treatment depending on invoice type |
| Tax registration number | The issuing business's registration, shown on the invoice |
| VAT | 15 percent on taxable supply, calculated and shown |
| Retention | Records kept for five years |
| Integrity | Invoices must not be silently altered after issue |

## How the platform meets it

Invoicing runs as a sequence, and the compliance steps are part of it rather than an afterthought:

1. The invoice is generated from the job card, so its lines match the work actually performed and approved.
2. VAT is calculated per line automatically at 15 percent. The total, subtotal, and tax are shown separately.
3. The tenant's tax registration number, held in tenant settings, is applied.
4. The invoice is validated against the required structure before submission.
5. The code is generated.
6. The invoice is submitted for clearance to the authority endpoint configured for the environment.
7. The result is recorded against the invoice, so a rejected invoice is visibly rejected rather than silently unfiled.

Credentials for the authority endpoint are supplied as environment variables and referenced by name only, never by value, in any documentation.

## Correction, not deletion

The most important operational rule. An invoice is editable only while it is a draft. After it is sent:

| Situation | Correct action |
|---|---|
| Error found on a sent invoice | Cancel and reissue, or issue a correction |
| Rejected at clearance | Fix the cause and resubmit. Rejection is not deletion |
| Customer disputes an amount | Correct through the proper mechanism, leaving the trail |
| Duplicate invoice raised | Cancel the duplicate; do not delete it |

Deletion is restricted to administrator and manager roles and removes line items and payments with the invoice. It leaves a gap that an auditor will find. Cancellation preserves the record, which is what the retention obligation requires.

## Retention and integrity

Invoices are archived for five years. The audit trail records who did what to which record and when, and is immutable. Service history is hash-chained using a cryptographic digest, so a tampered history is detectable rather than merely discouraged. Together these answer the integrity requirement with evidence rather than assertion.

## Zakat

Zakat at 2.5 percent, where applicable to the business, is supported in the accounting module alongside VAT. Whether and how it applies depends on the tenant's own structure and status, which is a matter for their accountant rather than for the platform.

## What a tenant still owns

The platform makes compliance possible; it does not make it automatic. A tenant remains responsible for:

- Holding a valid tax registration and entering it correctly.
- Issuing an invoice for every taxable supply, which means invoicing every completed job.
- Reviewing rejections rather than ignoring them.
- Filing returns on time.
- Retaining the records the platform produces.

The most common failure is not technical. It is a completed job that was never invoiced, which the month-end procedure exists to catch.

## Phase 3 and what comes next

The e-invoicing programme has proceeded in phases and continues to develop. A technical reference for the next phase exists in the project plans library. Any tenant conversation about future requirements should be based on current published guidance rather than on this document.

## Preparing for a tax audit

| Evidence | Where it comes from |
|---|---|
| Complete invoice record for the period | Invoice list, filtered by date |
| Clearance status per invoice | Recorded against each invoice |
| VAT summary | The VAT report for the period |
| Audit trail of changes | The audit log |
| Corrections and cancellations, with reasons | The invoice history |

## Open items

- Confirm current phase requirements against published authority guidance before relying on this document `[to confirm]`.
- Confirm the correction mechanism available for an already-cleared invoice in the current configuration `[to confirm]`.
