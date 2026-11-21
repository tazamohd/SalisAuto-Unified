# Accounting / ERP export — open questions

Register row: **G-30**. Written by the external-dependency audit, 2026-11-18.
Third-party commercial dependency, not a government API.

## Status: no outbound call to any accounting system exists

**There is no ERP or accounting-system adapter in this repository.** No outbound HTTP
call to Qoyod, Wafeq, Zoho, Odoo, QuickBooks or Xero exists anywhere under
`server/src/`. There is no port for one, no credential, and no row in the Integration
Center catalog for one beyond the two listed-and-not-connected entries
(`accounting_ledger`, `erp_suite` in
`packages/contract/src/entities/integration-center.ts:436` and `:446`, both
`hasAdapter: false`).

### The one thing that looks like an integration and is not

`Odoo` appears a great deal in `server/src/accounting/` — `account.payment`,
`account.journal`, `account.partner`, `account.tax`, `res.partner`,
`account.payment.method.line`. **These are comments describing the shape of our own
internal ledger** (for example `server/src/accounting/account-payments.ts:1-4`,
`server/src/accounting/templates/sa-garage.ts:1`,
`server/src/accounting/accounts.ts:3`). The product has its own chart of accounts, its
own journals and its own postings. It does not talk to Odoo.

The only genuine ERP exchange is a **file import in the other direction**: the
accountant exports from their own Odoo and SALIS AUTO reads the file.

- `POST /data-import/odoo-accounts` and `POST /data-import/odoo-partners` —
  `server/src/routes/data-import.ts:71-72` imports the bespoke judges
  (`server/src/odoo-import/accounts.ts`, `server/src/odoo-import/partners.ts`), routed
  at `server/src/routes/data-import.ts:168`.
- `app/src/screens/accounting/OdooImport.tsx` — the screen that uploads it.
- Rows are matched to what an earlier run made through `odoo_external_ids`, so a
  re-import updates rather than duplicates.

That is a **file import**, not an integration: no credential, no endpoint, no callback,
nothing to go live.

## Why the catalogue wants one

`docs/17_API_INTEGRATION/SALIS_EXTERNAL_API_CATALOGUE.md` §13 argues for a
one-way push to the tenant's general ledger, prioritising **Qoyod and Wafeq** because
they are Saudi-built and ZATCA-aware, with Zoho and Odoo for larger multi-branch
tenants. The stated value is removing the single most common objection to adopting a
new workshop system — "my accountant already uses Qoyod". The catalogue's own design
note is right: **one-way push is enough**, and bidirectional sync should be resisted.

## Open questions

1. **Which accounting system do tenants actually use?** Nobody has asked. A push that
   covers one system and silently covers none of the others is worse than no push,
   because the reconciliation would be half-automatic in a way the user cannot see.
   This is the same lesson as the bank feed (G-21) and it should be asked before any
   adapter is written.
2. **Who owns the credential?** Per organization (each tenant connects its own ledger)
   or per deployment (one push target for all)? The Integration Center already stores
   tenant-scoped sealed credentials for TecDoc, so the mechanism exists — but a
   per-tenant push means N adapters' worth of onboarding and N credential sets.
3. **Does the target ledger issue the tax invoice too?** This is the correctness
   question, and it is not in the catalogue. If Qoyod is ZATCA-aware and pushes a
   SALIS AUTO invoice into it, and SALIS AUTO also issues and clears that invoice
   (G-06), the same sale may be reported twice. Either the push is to a
   non-filing ledger, or the invoice pushed must be unambiguously marked as
   non-filing. **This must be answered before a push exists.**
4. **Chart-of-accounts mapping.** Our chart is the seeded Saudi garage template
   (`server/src/accounting/templates/sa-garage.ts`); a tenant's is theirs. Is there a
   mapping table, or is the push a set of documents with their own accounts? A push
   that posts to account codes the tenant does not have is a rejected batch.
5. **Which entities, and in which direction of truth?** Invoices, payments, purchase
   bills? Does SALIS AUTO remain the system of record for the workshop's own ledger
   while also feeding a second one?
6. **Sandbox availability.** Does the target offer a sandbox, and is the OAuth/app
   model per-tenant?
7. **What is the PDPL / residency position?** A push sends B2B invoices — which carry
   customer names, addresses and VAT numbers — to a third-party processor. Is the
   processor inside the KSA? Is it a sub-processor to be recorded under G-07?
8. **Error and retry semantics.** A rejected batch must not be reported as a
   successful push, and must be re-sendable without duplicating. The pattern the
   repository already uses is the card refund's: a row written `processing` **before**
   the provider is called, `failed` on refusal, retried under the same idempotency
   key. A push should copy it, not invent its own.

## What must not happen

- No credential for an accounting system until a tenant has named the system it uses.
- No outbound call to an accounting API before the double-filing question (3) is
  answered.
- No claim that a push was accepted because a 2xx came back; the provider's own
  statement of acceptance is the only evidence.
