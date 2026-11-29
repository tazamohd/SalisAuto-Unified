# ZATCA and billing core (C3): open questions

Register row: G-06. Our code stops at `server/src/routes/billing.ts` and
`server/src/services/billing/index.ts`. Both call only the existing
`ZatcaService` (`server/src/zatca/service.ts`) and its local mock. When the org
has no active production EGS unit, they refuse with `GovAccessNotConfigured`,
built in `server/src/gov/ports/zatca-einvoicing.ts`. In that case the invoice
stays a draft and nothing is sent. No new endpoint, field name or signing
scheme was added.

## What is built

- **Kind and status.** Every invoice has a kind, `b2b` or `b2c`. The kind sets
  the ZATCA profile (standard or simplified). The billing status runs
  `draft → sending → cleared | rejected`. A rejected invoice carries its reasons
  as ZATCA reported them in `zatca_messages` (`CODE: message`).
- **Frozen after clearance.** Once an invoice is cleared or reported, migration
  0173 freezes the row and its lines. Only the settlement bookkeeping columns
  can still change, and the route refuses an edit too.
- **Fix and resubmit.** This works only on a rejected invoice. The rejected
  document is cancelled (its signed XML, hash and ICV stay as they were), and a
  corrected copy is issued under the next ICV. The copy points back to it
  through `resubmits_invoice_id`.
- **Credit note.** This is the only way to correct a cleared invoice. It goes
  through ZATCA and is capped at what is left on the invoice. A short pay that
  is accepted, or a dispute resolved with a credit, issues a one-line credit
  note for the agreed amount (VAT 15% split from the gross).

## Open questions

1. **Resubmitting a rejected invoice.** We void the rejected document and
   issue a new one with the next ICV and PIH. Does ZATCA (and the tax adviser)
   accept this for a rejected standard invoice? Or must the same invoice number
   be reused?
2. **Simplified with a buyer VAT number.** We allow a `b2c` invoice whose buyer
   has a VAT number, and it is reported as simplified. Is that allowed for a
   VAT-registered buyer who did not ask for a standard invoice?
3. **Credit notes by amount.** A short pay or dispute credit has no source
   line: it is one line with quantity 1, reason `amount_changed`, and a net
   amount whose 15% VAT adds up to the agreed gross. Does ZATCA accept a credit
   note whose line does not match an original line? Is "amount_changed" (KSA-10
   reason text) the right reason for an insurer short pay?
4. **Reported shown as cleared.** In the product, a simplified invoice that
   ZATCA has accepted for reporting is shown as "cleared". Is it acceptable to
   describe it that way to the user? It is still subject to the 24-hour
   reporting window.
5. **Totals that cannot be reached.** Some gross amounts cannot be reached at
   15% on a whole-halala net. For example, 3,115.00 falls between 3,114.99
   and 3,115.01. A credit for such an amount is refused rather than rounded.
   Should the adviser allow a one-halala rounding line instead?
