# Supplier e-invoicing (PS-1)

Status: port built, no access. `server/src/gov/ports/supplier-einvoice.ts` defines `SupplierEInvoiceSubmitter`; the only implementation raises `GovAccessNotConfigured`. `POST /finance/invoices/:id/zatca` answers 503 with Arabic and English `messages`.

## Open questions (a human must answer; nothing is guessed in code)

1. Is a supplier's invoice to a workshop a standard (B2B, cleared) tax invoice, and does the supplier submit it itself or does the platform submit on its behalf?
2. Who holds the EGS unit, certificate and hash chain for a supplier organisation? The existing `zatca` service keys these to the workshop organisation, which a supplier's home organisation does not have.
3. If the platform submits for the supplier, what authorisation does the supplier give, and where is it recorded?
4. Which fields of `supplier_invoices` (seller and buyer VAT numbers, line tax category, issue date and time) are mandatory, and what must be added?
5. What does the portal show after clearance (QR, status, rejection reasons), and how are rejections surfaced in Arabic?
6. Credit notes: how does a voided supplier invoice reach the authority?

## Boundary

Our code ends at the port. No endpoint, field name or signing scheme is assumed. Test servers exist only in test files.
