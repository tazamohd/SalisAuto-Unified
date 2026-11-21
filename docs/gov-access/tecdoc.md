# TecDoc parts catalogue (TecAlliance) — open questions

TecDoc is the aftermarket parts catalogue the requirements name
(`docs/requirements/technician-knowledge-library.md`, row "Parts data";
`docs/_WRITING/02_full_topics/10_integrations.md` §9.4): the right part for
this vehicle, cross-references between brands, then the supplier network. It
is a commercial subscription from TecAlliance, per workshop. It is **not a
government authority**, but it has a register row — **G-32** — because a
screen stops at it and the refusal envelope is the same
`external_dependency_unavailable`; it is also listed in the Integration
Center as a third-party boundary.

This file holds what is *not* known yet, so none of it becomes a guess in
code. Nothing here has been confirmed with TecAlliance.

## Source files where our code stops

- `server/src/integrations/tecdoc.ts` — the `PartsCatalog` port. The
  `unconfigured` default raises `PartsCatalogUnavailable` (a
  `IntegrationNotConfigured`), which the route answers as the contract's
  `external_dependency_unavailable` (503) with the reason in Arabic and
  English. The `mock` transport answers every lookup with **no article** and
  `mock: true`. There is no `live` transport.
- `server/src/integrations/center/adapters.ts` `tecdocAdapter` — the
  Integration Center health check for catalog key `tecdoc`: reads the field
  names the workshop sealed (never a value) and the deployment's transport,
  opens no socket, and never reports `live`.
- `server/src/routes/parts-catalog.ts` — the HTTP surface: status, search,
  vehicle applicability, the lookup log, and catalogue references on a part.
- `packages/contract/src/entities/parts-catalog.ts` — the shapes; the catalog
  entry and `TECDOC_CREDENTIAL_KEYS` live in `integration-center.ts`.
- `server/drizzle/0156_parts_catalog.sql` — `parts_catalog_lookups` and
  `part_catalog_references`.
- `app/src/screens/parts/PartsCatalogue.tsx` — the screen (`/parts-catalogue`),
  which shows the status, the refusal in the server's words, the lookup log
  and a part's references. The vehicle-applicability route has no screen yet
  (question 4 decides what the screen would ask).

## What is settled

- **Credentials are the workshop's, sealed per organization.** Catalog entry
  `tecdoc` is `tenant`-scoped with `hasAdapter: true`, so a workshop can save
  `TECDOC_API_KEY` and `TECDOC_PROVIDER_ID` in the Integration Center today.
  The Center stores names in clear and values sealed under
  `AUTH_ENCRYPTION_KEY`; no route returns a value and no transport in this
  build reads one.
- **Status is earned, not configured.** With a complete set the entry reads
  `needs_credentials` under the unconfigured transport (no adapter can use
  the set) and `sandbox` under the mock. `live` requires an adapter whose
  health check passed in live mode, which this build cannot produce.
- **A lookup that cannot be answered is refused, and not logged.** The 503
  rolls the transaction back. The mock's empty answer *is* logged, flagged as
  a mock, so a lookup log never reads as if a catalogue had been consulted.
- **The cache is the lookup log**, with a one-day window
  (`CACHE_TTL_MS` in the route), served only under the transport that wrote
  the row: switching the deployment to `unconfigured` restores the refusal
  for every question. A purge nulls `articles` and `expires_at` and keeps
  the row.
- **Provenance is the server's to decide.** A reference saved with an
  `articleId` is accepted only when a non-mock answer this workshop received
  names that article, and its brand, number and OE numbers are taken from
  that answer; otherwise the request is refused (422) rather than recorded as
  typed in.
- **References need no provider.** Brand, article number and OE numbers on
  one of the workshop's own parts are the workshop's data (`source =
  'manual'`); a reference saved from a catalogue answer carries the provider's
  `article_id` (`source = 'catalog'`). Uniqueness is on the normalised number
  (`normalizePartNumber`), live rows only.
- **No endpoint, field name or signing scheme is in code**, and no provider
  URL is declared in the environment: the adapter that does not exist yet adds
  the configuration it needs.

## Open questions

1. **Licence and account.** Which TecAlliance product covers a Saudi
   workshop: the TecDoc Catalogue web service (per-call), a data licence, or
   a reseller's API? Per workshop or per platform? Who signs — the workshop,
   or SALIS as a platform with sub-accounts? Until this is answered the
   credential scope stays `tenant`, which is the conservative reading.
2. **Credential fields.** The two names declared (`TECDOC_API_KEY`,
   `TECDOC_PROVIDER_ID`) are the ones every published description of the
   catalogue web service agrees on. Does a subscription also issue a
   catalogue user or a separate key per environment? Which TecAlliance
   environment does a key belong to, and how does a call tell — so the
   adapter can report `sandbox` or `live` honestly rather than assume?
3. **The endpoint and the request shape.** The web service's base URL, the
   JSON method names for article search, vehicle lookup and cross-references,
   the paging parameters, the language and country codes it expects for
   Arabic and Saudi Arabia, and the rate limits. Written down from the
   provider's documentation under the licence, not from memory.
4. **Vehicle mapping.** Our `vehicles` row holds plate, make/model, brand,
   series, model, year and VIN as the owner recorded them. TecDoc identifies
   a passenger car by its own vehicle id (K-type). Does the licence include a
   VIN lookup, and if not, how is a `vehicles` row mapped to a catalogue
   vehicle — a one-time selection a clerk confirms and we store, or a fuzzy
   match the screen must label as such?
5. **Caching and retention.** Does the licence allow caching responses at
   all, and for how long? The one-day window in `parts-catalog.ts` is our
   assumption, and the stored `articles` column must be purged on whatever
   schedule the licence sets. Are article images allowed to be shown from the
   provider's URLs, or must they be fetched under a separate media licence?
6. **Credential handoff to the adapter.** The Center seals values and hands
   none out by design. A live adapter needs an unsealer scoped to one
   organization and one provider key, used inside the request's transaction
   and never logged. Where that helper lives and who may call it is a
   security review question, not a port question.
7. **Arabic.** Does the catalogue return Arabic generic-article names or
   criteria, or does the screen show the provider's English with our own
   labels around it? The contract has no `genericArticleNameAr` for this
   reason: it is added when the answer is known.
8. **Supplier network handoff.** The requirement row ends "then the supplier
   network". Once an article is known, should a parts-network request
   (`parts-network.ts`) carry its brand, article number and OE numbers? That
   is a follow-up on the network's request shape, not on this port.

## Who uses or would reuse this

- Spare Parts / Inventory — `app/src/screens/parts/PartsCatalogue.tsx` (built,
  on the boundary), linked from `SparePartsList.tsx`.
- Technician knowledge library roadmap, phase 2 ("TecDoc applicability into
  Spare Parts") — `docs/requirements/technician-knowledge-library.md`.
- Parts network requests and quotations (`server/src/routes/parts-network.ts`)
  — would reuse a part's catalogue references to describe what is being
  asked for (question 8).
- The OEM parts-availability feature-map item (`PartsAvailability.tsx`) —
  reads stock only today; a catalogue cross-reference would widen "do we have
  this" to "do we have an equivalent".
