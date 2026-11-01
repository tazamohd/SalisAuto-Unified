/** The `IntegrationAdapter` port (V5-03).
 *
 *  A **port**, not a provider's SDK: what "connected" means is decided here,
 *  so the day a provider is actually reachable the change is one adapter and
 *  nothing else. The three shipped adapters wrap code that already existed —
 *  ZATCA, the card gateway, the SMS/WhatsApp provider — and they wrap it
 *  without changing a line of its behaviour. They answer a question about it;
 *  they do not route traffic through it.
 *
 *  Two rules this port is strict about, both inherited from
 *  `gov/ports/document-verifier.ts`:
 *
 *  1. **A health check that cannot reach its provider says so.** There is no
 *     code path here that returns `ok: true` without something having
 *     observed the provider's configuration being complete. An adapter that
 *     could return "probably fine" does not implement this port.
 *
 *  2. **Sandbox is never silently promoted.** `mode` comes from the check,
 *     and the mock transports report `sandbox`. Nothing maps a mock to
 *     `live`, and `integrationStatusFor` only grants `live` when the check
 *     itself said `live`.
 *
 *  A health check in this build reads configuration — it does not open a
 *  socket to a provider. That is deliberate: a credential this deployment
 *  holds is the thing whose completeness we can establish, and a request to a
 *  provider's live endpoint to "test" a connection is a real request, billed
 *  and logged on their side, that nobody asked for. Where a provider offers a
 *  documented ping, the adapter for it adds one; the open questions are in
 *  `docs/gov-access/integration-center.md`.
 */
import type { IntegrationHealth, IntegrationMode, LocalizedMessage } from '@salis/contract'

/** Who is asking, and about which organization. An adapter may need the org
 *  (ZATCA's onboarding state is per organization); the three deployment-scoped
 *  adapters never see a credential value, because their keys live in the
 *  environment they already read. */
export interface IntegrationHealthContext {
  orgId: string
  /** ISO-8601, the moment of the check — passed in so a test can pin it and
   *  so every event in one request carries the same clock. */
  checkedAt: string
  /** The declared credential field names the tenant's sealed set holds.
   *  Names only. An adapter whose credentials are deployment-scoped ignores
   *  this, because its keys are in the environment. */
  storedCredentialKeys: readonly string[]
  /** Opens the tenant's sealed credential set, for the adapter of a
   *  **tenant-scoped** entry whose ping is a real request to the tenant's own
   *  server (Odoo). Null when nothing is stored or no sealing key is
   *  configured. The values stay inside the adapter for the duration of the
   *  call: an adapter must never write one to a log, an error message, an
   *  event detail or a stored body. Deployment- and onboarding-scoped
   *  adapters must not call it, and for them it always answers null. */
  openCredentials: () => Promise<Record<string, string> | null>
}

/** What a sync is handed: the same identity and clock as a health check, and
 *  the same sealed-set opener, plus nothing else — the adapter brings its own
 *  transaction via its deps the way the ZATCA adapter already does. */
export type IntegrationSyncContext = IntegrationHealthContext

/** What a sync run concluded. Counts belong in `detail`'s own wording; the
 *  Center stores the outcome and the sentences, never a provider body. */
export interface IntegrationSyncResult {
  ok: boolean
  detail: LocalizedMessage
}

/** What a check concluded. The contract's `IntegrationHealth` minus
 *  `checkedAt`, which the caller stamps. */
export interface IntegrationHealthResult {
  ok: boolean
  mode: IntegrationMode | null
  detail: LocalizedMessage
  /** Declared credential fields this deployment or tenant is missing, by
   *  name. Drives `needs_credentials`, and is never a value. */
  missingCredentialKeys: readonly string[]
}

/** The adapter interface. */
export interface IntegrationAdapter {
  /** The catalog key this adapter answers for. */
  readonly key: string
  /** Runs the check. Returns a result; it does not throw for an unconfigured
   *  provider, because "not configured" is the answer, not a failure. */
  health(context: IntegrationHealthContext): Promise<IntegrationHealthResult>
  /** Whether this adapter has a sync of its own. False for the three
   *  deployment-scoped adapters: ZATCA clears invoices as they are issued,
   *  the gateway is driven by checkouts and webhooks, and messages go out
   *  when something sends one. None of them has a batch to pull, and a sync
   *  button that pulled nothing would be a button that lies. True for Odoo,
   *  whose batch is the issued invoices not yet in the tenant's ERP. */
  readonly supportsSync: boolean
  /** The sync itself. Present exactly when `supportsSync` is true; `runSync`
   *  refuses before calling a missing one. Returns what happened rather than
   *  throwing for an unreachable provider — "the server could not be reached"
   *  is the run's result, recorded on the trail like any other. */
  sync?(context: IntegrationSyncContext): Promise<IntegrationSyncResult>
}

/** Stamps a result into the contract's health shape. */
export function healthOf(result: IntegrationHealthResult, checkedAt: string): IntegrationHealth {
  return {
    ok: result.ok,
    mode: result.ok ? result.mode : null,
    checkedAt,
    detail: result.detail,
  }
}

/** The integration is not configured, and nothing was sent.
 *
 *  The sibling of `GovAccessNotConfigured` for providers that are not
 *  authorities: same discipline, same localized message, and the route turns
 *  it into the contract's `external_dependency_unavailable` (503). An
 *  integration with no adapter raises this rather than returning a status
 *  that reads like a connection. */
export class IntegrationNotConfigured extends Error {
  readonly providerKey: string
  readonly port = 'IntegrationAdapter'
  readonly doc: string
  readonly messageEn: string
  readonly messageAr: string

  constructor(options: { providerKey: string; message: LocalizedMessage; doc?: string }) {
    super(options.message.en)
    this.name = 'IntegrationNotConfigured'
    this.providerKey = options.providerKey
    this.doc = options.doc ?? INTEGRATION_CENTER_DOC
    this.messageEn = options.message.en
    this.messageAr = options.message.ar
  }
}

/** The doc file holding this work's open questions — one place, so the route,
 *  the adapters and `docs/gov-access/REGISTER.md` all name the same file. */
export const INTEGRATION_CENTER_DOC = 'docs/gov-access/integration-center.md'
