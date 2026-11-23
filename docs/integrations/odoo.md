# Odoo ERP integration

The workshop's own Odoo server, connected through the Integration Center
(catalog key `odoo`). This is the first **tenant-scoped** adapter: the
credentials belong to the organization, are sealed per organization under
`AUTH_ENCRYPTION_KEY`, and every request goes to the URL the workshop itself
typed in. Odoo is a third party, not an authority — no row in
`docs/gov-access/REGISTER.md` is an Odoo row, and the audit note there records
that this work touched no government boundary.

## What it is

| Piece | File |
|---|---|
| JSON-RPC client (Odoo's documented external API) | `server/src/integrations/odoo/client.ts` |
| Pure payload mapping (money, refs, draft invoice) | `server/src/integrations/odoo/mapping.ts` |
| Integration Center adapter (health check + sync) | `server/src/integrations/odoo/adapter.ts` |
| Catalog entry and credential field names | `packages/contract/src/entities/integration-center.ts` (`ODOO_CREDENTIAL_KEYS`) |
| Tests (fake Odoo lives inside the test files) | `server/tests/odoo-client.test.ts`, `odoo-mapping.test.ts`, `odoo-center.test.ts` |

No new route and no new screen: the Center's existing eight routes and the
System Integrations screen drive everything, because the catalog entry
declares its credential fields and the adapter answers the existing
health-check and sync buttons.

## Setting it up (operator guidance)

1. **In Odoo**: create a dedicated user for the export (so the trail in Odoo
   names it), give it invoicing rights, and mint an API key under
   *Settings → Users → API Keys*. A password also works where the login flow
   allows it, but an API key can be revoked on its own.
2. **In SALIS AUTO**: *System Integrations → Odoo ERP → credentials*, and fill
   the four fields:
   - `base_url` — the server's URL, e.g. `https://erp.example.sa`
     (`/jsonrpc` is derived; do not type it).
   - `database` — the Odoo database name.
   - `username` — the export user's login.
   - `api_key` — the key from step 1.
   The set is sealed at rest; saving it moves the row to `needs_credentials`
   until a check passes.
3. **Run the health check.** It calls Odoo's documented `common.version` and
   `common.authenticate` against your server — a real connection and a real
   login, nothing else. Success reports the server version and the resolved
   user id and the row goes `live`; failure says why (wrong login,
   unreachable, not an Odoo server) in both languages.
4. **Turn sync on and run it.** Each run exports up to 25 issued invoices,
   oldest first, and the run's trail entry says how many were created and how
   many were already there.

## What the sync does

- Exports invoices whose status says they were **issued**
  (`unpaid`, `partial`, `paid`, `overdue`, `credited`) and that carry an
  `issued_at`. Drafts, rejected and cancelled invoices never leave.
- Creates each one in Odoo as a **draft** customer invoice
  (`account.move`, `move_type: out_invoice`) with `ref = "SALIS <code>"`,
  the issue date, the lines in order (bilingual descriptions, quantities,
  **net** unit prices in SAR), a document-level discount as its own negative
  line (so the draft's untaxed total is the discounted net), and a bilingual
  narration carrying SALIS's own net, VAT and gross for reconciliation.
- Finds or creates the customer as a `res.partner` carrying
  `ref = "salis:<customer id>"` (name, phone, email); an invoice with no
  customer record is matched by exact name.
- Is **idempotent against Odoo itself**: before creating anything in a page
  it asks Odoo which refs already exist and skips those. Re-running never
  double-books; a draft deliberately deleted in Odoo would be recreated on
  the next run, which is the honest reading of "Odoo holds what Odoo holds".
  Concurrent runs for one organization are serialized on a transaction-scoped
  advisory lock, so two administrators clicking sync together cannot create
  the same draft twice.
- **Pages past what Odoo already holds** (creating at most 25 drafts and
  scanning at most 20 pages per run), and says in the trail when more remain,
  so a backlog drains across runs. A failed run's trail entry states how many
  drafts had already been created before the failure — they stay in Odoo and
  the next run skips them — and that the failed request itself may have
  reached the server.

## What it deliberately does not do

- **It never posts.** Every exported document is a draft for an accountant to
  review and post in Odoo. SALIS AUTO's statutory document is the
  ZATCA-signed invoice (register row G-06); the Odoo copy is bookkeeping and
  must never be treated as a second tax document.
- **It sets no taxes.** SALIS stores net line prices and computes VAT at
  document level; which tax records apply in the tenant's Odoo chart of
  accounts is that chart's configuration. The narration carries the SALIS
  totals so the reviewer can reconcile before posting.
- **It writes nothing back.** No SALIS row is changed by a sync; payments,
  credit notes and the ZATCA XML, hash chain and QR are untouched.
- **It logs no credential.** Values are opened from the sealed set only for
  the duration of a check or a run, inside the adapter; errors carry Odoo's
  fault message and never a key (pinned by `tests/odoo-client.test.ts`).
- **It cannot be steered into the private network.** The base URL is tenant
  input the server will call, so every request first passes the server-side-
  request-forgery guard (`server/src/security/outbound-url.ts`: https only,
  no loopback/private/link-local addresses, every resolved address checked)
  and refuses redirects. `ODOO_ALLOW_PRIVATE_URLS=true` is the development
  and test exception, and `loadIntegrationConfig` refuses it outright in
  production — an on-premises Odoo on a private address needs a deployment-
  level decision, not a tenant setting.

## Status semantics

- `not_connected` — no credential set stored.
- `needs_credentials` — a set is stored but incomplete, or the last check
  failed (including "server unreachable" and "login refused").
- `live` — the last health check really connected and really authenticated.
  There is no Odoo test-key convention to derive a `sandbox` from: a staging
  server is still a live connection to the server named in the credentials,
  and which server that is remains the operator's choice.

## Open questions (not guessed at, recorded here)

1. **Tax mapping.** Should the export set `tax_ids` on lines once a tenant
   confirms its Odoo tax configuration (e.g. a fixed 15% VAT record), instead
   of leaving taxes to the chart's defaults on a draft? Today the answer is
   deliberately no — a wrong tax id mis-books VAT, a draft with none forces a
   review.
2. **Credit notes and payments.** Issued credit notes (`out_refund`) and
   payment records are not exported. Whether the accountant wants them pushed
   or prefers to settle the drafts inside Odoo is a workflow question for a
   real tenant.
3. **Journal and currency.** The export names no journal and no currency, so
   Odoo applies the company defaults. A multi-currency or multi-journal Odoo
   needs a decision before heavy use.
4. **Batch cadence.** Sync is a button today (25 per run, oldest first). A
   schedule would need a runner with a stored principal — the same question
   the Center's doc (`docs/gov-access/integration-center.md`) already records
   for sync generally.
