# Integration Center — open questions

V5-03 (checklist P0-14). The Center is the shared status model and credential
store every later integration task uses, including the government ones
(GV-01..04, register row **G-02**). This file holds what is *not* known yet, so
none of it becomes a guess in code.

Source files where our code stops:

- `server/src/integrations/center/port.ts` — the `IntegrationAdapter` port. An
  integration with no adapter raises `IntegrationNotConfigured`, which the
  route answers as `external_dependency_unavailable` (503) with the reason in
  Arabic and English.
- `server/src/integrations/center/adapters.ts` — the four adapters this build
  ships (ZATCA, SMS/WhatsApp, the OBD scan-tool bridge since MVP-16 §5.1, and
  TecDoc). Card payment is checked account by account instead, by
  `server/src/modules/payments/card-account.service.ts`. They report what those modules already decide and change
  nothing about how they behave.
- `server/src/integrations/center/service.ts` — the status rule, the sealed
  credential store, the trail.
- `server/src/routes/integration-center.ts` — the HTTP surface.
- `packages/contract/src/entities/integration-center.ts` — the four statuses,
  the catalog, and `integrationStatusFor`, which is the only thing allowed to
  compute a status.

## What is settled

- **Four statuses, and `live` is earned.** `not_connected` ·
  `needs_credentials` · `sandbox` · `live`. Nothing reaches `sandbox` or
  `live` without a credential set on record *and* a health check that passed
  in that mode. The rule is one function in the contract, and the table's
  `integrations_live_needs_health_check` CHECK (drizzle/0108) holds the column
  to it, so a seed, a repair script or a restore cannot write the claim back
  in.
- **The catalog is a catalog.** Thirty entries, four adapters. Every entry
  without an adapter declares no credential fields, because this repository
  does not know that provider's field names, and a form asking for "API key"
  when a provider issues a merchant id and two certificates is a form that
  cannot be filled in.
- **Credentials are sealed per organization** with
  `server/src/security/secretbox.ts` (AES-256-GCM under
  `AUTH_ENCRYPTION_KEY`), the same helper the TOTP secret and the per-org OIDC
  client secret use. No read path in the Center selects the ciphertext column:
  the field *names* are stored in clear beside it and answer "what is on
  record", so a credential value is never in memory on a read. A deployment
  with no encryption key refuses to store a credential rather than storing one
  in clear.
- **A health check reads configuration; it does not call a provider.** A
  request to a provider's live endpoint to "test" a connection is a real
  request, billed and logged on their side, that nobody asked for. What the
  check establishes is whether the credentials this deployment or organization
  holds are complete, and for ZATCA whether this organization has onboarded an
  EGS unit.

## Open questions for a human

1. **Per-tenant credentials for the shipped adapters.** Answered for card
   payment on 26 and 28 Dec 2026: each workshop connects its own Moyasar
   accounts (`docs/gov-access/online-payment.md`). As first asked: their
   credentials are deployment-scoped today: one Moyasar account and one
   Unifonic account per deployment, read from the environment at boot. A
   workshop with its own merchant account or its own CST-approved sender name
   would need the adapter to resolve credentials per request, which changes
   how `paymentGatewayFor` and `messagingTransportFor` are constructed. That
   is a change to live payment and messaging behaviour and was deliberately
   not made here. **Question:** is per-tenant billing with the workshop's own
   provider accounts a product requirement, and if so for which providers
   first?
2. **Whether any provider offers a documented health ping.** Moyasar,
   Unifonic and Fatoora may each expose a cheap unauthenticated or
   authenticated endpoint that confirms a credential without creating a
   charge, a message or a document. None is called today because none is
   documented here. **Question:** for each of the three, what is the official
   "verify my credentials" call, and what does it cost?
3. **Sandbox for the government integrations.** ZATCA's `sandbox` and
   `simulation` environments are documented and the ZATCA module already
   knows them. For identity verification, vehicle and driver documents,
   labour systems and the commercial registry, nothing is known about whether
   a test environment exists at all, or how it is applied for. **Question:**
   for each authority, is there a sandbox, and is access to it part of the
   same application as production?
4. **Who may see a credential's field names.** The Center shows which fields
   are on record (names, never values) to anyone with `settings:v`. For a
   government integration a field name may itself name a scheme a workshop
   would rather not publish. **Question:** should the field-name list be
   narrowed to `settings:e` for the government category?
5. **Sync.** No shipped adapter has a batch to sync: ZATCA clears an invoice
   as it is issued, the gateway is driven by checkouts and webhooks, and a
   message goes out when something sends one. The controls exist and refuse,
   in writing, with the reason. **Question:** which integration is expected to
   pull on a schedule first (an accounting ledger export is the likely
   candidate), and at what cadence?

## What a later task does

A task granted access to a provider:

1. writes an adapter under `server/src/integrations/center/adapters.ts` (or a
   file beside it) implementing `IntegrationAdapter`, and for an **authority**
   a port under `server/src/gov/ports/` as `AGENTS.md` requires — the Center
   reports the status, the gov port does the work;
2. fills in that catalog entry's `credentialKeys` from the provider's own
   documentation and sets `hasAdapter: true`;
3. leaves `integrationStatusFor` alone. A new adapter changes what a health
   check can conclude; it does not change what `live` means.
