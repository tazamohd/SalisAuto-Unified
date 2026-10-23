# Branded documents and ZATCA — open questions (V5-02)

**Authority:** ZATCA (Zakat, Tax and Customs Authority) — e-invoicing.
**Register row:** G-06 in `docs/gov-access/REGISTER.md`.
**Source file where our code stops:** `server/src/zatca/service.ts` (existing).
The branded document engine (`server/src/branding/assemble.ts`,
`packages/contract/src/entities/brand-profile.ts`, `server/src/routes/branded-documents.ts`)
**only reads** an invoice and prints what the record holds. It never builds XML,
never computes or changes a hash, never touches the chain and never recomputes
the QR; it prints `invoices.qr_code` verbatim. No call is made to ZATCA and no
credential is needed.

These are questions for a person with the regulation and, where noted, the
authority — not defects to be guessed at in code.

1. **Scannable QR on a printed invoice.** The engine prints the stored QR
   payload as text, because the repository has no QR-image library and this task
   could not add a dependency. The existing print view (`InvoicePrint.tsx`)
   does the same. A printed simplified tax invoice presumably needs a scannable
   code. Which library does the team approve, and should the image be drawn
   server-side (so the archived copy carries it) or in the viewer?
2. **Fields the printed document must carry.** The locked set is: document
   title (bilingual), seller registered name (AR/EN), seller VAT number, seller
   address (when the branch records one), document number, issue date and time,
   buyer name and VAT number (when recorded), line description / quantity / unit
   price / net, discount, taxable amount, VAT amount and rate, total. Is anything
   mandatory missing — for example a per-line VAT rate and per-line VAT amount,
   the buyer's address on a standard (B2B) invoice, or the seller's full
   national address? The data for the buyer address exists (`invoices.buyer_address`)
   but is not printed yet.
3. **VAT rate source.** The rate printed is the deployment's `VAT_RATE_BPS`, not
   a per-line rate. Confirm that is right for every line the workshop sells
   (zero-rated or exempt lines would not be).
4. **Archive format and retention.** The archive keeps self-contained HTML with
   its SHA-256. Does the retention rule require a PDF/A or the signed XML to be
   the copy of record? The signed XML stays on the invoice row
   (`signed_xml`); the archive does not replace it.
5. **Arabic-first.** Locked labels print Arabic and English together whatever
   the document language, so a document is never Arabic-less. Confirm that is
   the intended reading of the Arabic-invoice requirement.
6. **E-mailed copies.** Mail clients commonly drop inline images, so an e-mailed
   branded document can lose its logo and stamp; the locked content is text and
   is unaffected. Confirm an e-mailed copy is a courtesy copy and the archived
   file is the copy of record.

## Reuse

Anything that prints an invoice, estimate or job card in the organization's brand
should call `renderBrandedDocument` rather than build its own layout, so the
locked blocks stay in one place: OC-10 (bilingual invoice) when it lands,
OC-08 (deposits), MM-11 (promotions printed on a document), CC-07 (commission
statements if they are ever printed on branded paper). None of them may add a
field to a layout that names a locked block.
