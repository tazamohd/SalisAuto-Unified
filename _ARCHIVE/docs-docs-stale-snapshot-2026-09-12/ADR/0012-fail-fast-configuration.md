# ADR-0012: Configuration is validated once at boot, and no secret has a default

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 03 Integration & Release
- **Source:** `server/src/env.ts`, `server/src/integrations/config.ts`

## Context

Reading `process.env` where it is needed spreads configuration across the
codebase, defers every failure to the first request that happens to touch the
missing value, and invites a fallback literal so local development "just
works". A fallback literal for a secret is a credential committed to the
repository, readable by anyone with clone access, and usually forgotten.

## Decision

**One schema, one parse, at boot.** A Zod schema in `server/src/env.ts`
validates the whole environment before anything else runs. An invalid
environment stops the process with a message naming every offending key.

**No secret has a default literal.** A missing `JWT_SECRET` stops the process
in production rather than letting the API run on a value an attacker can read
in the repository.

`.env` is read into `process.env` **without overwriting anything already
set**, so a real deployment's environment always beats a developer's file. The
file is git-ignored; only `.env.example` is committed, listing key names with
no values.

Non-secret defaults are allowed and are documented where they encode a business
decision rather than a preference:

- `VAT_RATE_BPS` defaults to 1500. A Saudi rate change is a deployment setting,
  and the tax-return endpoint always names the rate it computed under.
- `PUBLIC_LEAD_ORG_ID` defaults to the demo organization so the public lead
  endpoint works out of the box. Every public lead is written to exactly this
  organization, so an unauthenticated POST can never escalate into another
  tenant. A real deployment must set it.

## Alternatives considered

- **Read `process.env` at each use site.** Failures surface late, in
  production, on the unlucky request.
- **Defaults for secrets to ease local setup.** The default becomes the
  production value somewhere, eventually. This is a well-trodden incident.
- **A configuration service.** Unwarranted at this size and adds a boot-time
  dependency.

## Consequences

- A misconfigured deployment fails at startup, loudly, before serving a single
  request. There is no degraded-start mode.
- Adding a configuration key means editing the schema and `.env.example`
  together; the example file stays complete by construction.
- Documentation can list key **names** freely without risk of leaking values —
  which is what [Operations](../OPERATIONS.md) does.
- Tests must supply a valid environment, which makes the required set explicit.
- The integration config follows the same rule: an integration with no
  credentials reports itself unconfigured rather than pretending — see
  [ADR-0011](0011-unconfigured-integrations-refuse.md).

## Related

[Operations](../OPERATIONS.md) · [Deployment](../DEPLOYMENT.md) · [ADR-0008](0008-two-token-authentication.md)
