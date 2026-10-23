# Integrations

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-INT-001 |
| Type | Normative — entry point |
| Owner | 15 AI & Automation / 12 Accounting & Finance |
| Detail source of truth | [`system/integration/`](system/integration/third-party-services.md) |
| Code source of truth | `server/src/integrations/`, `server/src/auth/otp.ts` |
| Generated | No |
| Last verified | 2026-09-06 against `7d83317a` |

> The required documentation set names one `docs/INTEGRATIONS.md`. Three
> documents under `system/integration/` cover the detail. This page routes to
> them and states the configured status of each integration honestly.

---

## 1. The three detail documents

| Document | Covers |
|----------|--------|
| [Payment gateway](system/integration/payment-gateway.md) | Payment data model, recording flow, balance and status, concurrent payment safety, idempotency, receipts |
| [ZATCA integration](system/integration/zatca-integration.md) | Phase 2 requirements, invoice data model, VAT computation, invoice lifecycle, hash chain, QR code |
| [Third-party services](system/integration/third-party-services.md) | OBD diagnostics, OTP delivery, the integrations registry, external dependency policy, future integration points |

---

## 2. Configured status

Read this table before assuming a capability works. **"Configured" and
"documented" are different facts.**

| Integration | Documented | Adapter in this repo | Configured anywhere | Behaviour today |
|-------------|-----------|----------------------|---------------------|-----------------|
| OTP delivery (email/SMS) | Yes | Transport interface only | **No** | Refuses with 503 naming the missing keys; a development transport logs the code and says so |
| OBD bridge | Yes | `unconfigured` and `mock` only | **No** | `obdConfigured` is false even with a URL and token populated — no live adapter exists |
| Payment gateway | Yes | — | **No** | No gateway client is present in `server/` |
| ZATCA | Yes | — | **No** | VAT computation is implemented in the contract; no ZATCA submission client is present |
| AI / model provider | — | — | **No** | No inference — [AI Governance](AI_GOVERNANCE.md) |
| Object storage | — | — | **No** | No upload path — [Files and Storage](FILES_STORAGE.md) |

`integrations` and `system_health` tables exist and hold registry and status
rows. A row in `integrations` records that an integration is *known*, not that
it is reachable.

---

## 3. The governing rule

**An unconfigured integration refuses; it never simulates.**

The default transport fails visibly with `external_dependency_unavailable`
(503) naming what is missing. Nothing returns a cheerful 200 for work that was
never done — no message the customer never received, no diagnosis of a car that
was never scanned.

503 rather than 500 is deliberate: the service is fine, the integration is not,
and the client should tell the user the feature is unavailable rather than that
something broke.

Full argument: [ADR-0011](ADR/0011-unconfigured-integrations-refuse.md).

A future contributor "fixing" a 503 by making a stub return success would be
reversing that decision.

---

## 4. Adding an integration

1. **Configuration.** Keys go in the schema beside the adapter, following
   `server/src/integrations/config.ts`. No secret gets a default literal, and
   every key is listed in `server/.env.example` with no value —
   [ADR-0012](ADR/0012-fail-fast-configuration.md).
2. **Honest `configured`.** The adapter reports whether it is genuinely wired.
   A populated URL is not the same as a working adapter.
3. **Refuse when unconfigured.** Throw the unavailable error; do not stub.
4. **Tenancy.** An integration reads and writes tenant data through the same
   principal and context as anything else — [ADR-0004](ADR/0004-rls-tenant-isolation.md).
5. **Idempotency.** Anything that moves money or stock, or that a remote system
   may retry, needs a key — [ADR-0010](ADR/0010-idempotency-keys.md).
6. **Redaction.** Provider credentials and any personal data in payloads go
   into `REDACT_PATHS` in the same change —
   [ADR-0013](ADR/0013-json-logs-with-redaction.md).
7. **CSP.** A new origin the browser must reach requires a change to
   `connect-src` in both host configs and a security review —
   [ADR-0018](ADR/0018-generated-security-headers.md).
8. **Data residency.** Saudi constraints apply to anything leaving the
   deployment — [`system/business-continuity.md`](system/business-continuity.md) §5.1.
9. **Failure behaviour.** Document what happens when the provider is down, and
   test that path.

---

## 5. Known gaps

| Gap | Impact |
|-----|--------|
| No integration is configured in any environment | Every documented integration flow is untested end to end against a real provider |
| No retry, backoff or dead-letter policy | Undefined per integration |
| No webhook receiver pattern | Inbound callbacks from a gateway have no documented shape, verification or replay protection |
| No outbound request logging or timeout policy | Timeouts are per call site |
| `system_health` is not fed by probes | The table exists; nothing writes real reachability into it |
| No circuit breaker | A slow provider degrades every request that touches it |
