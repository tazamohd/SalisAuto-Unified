# ADR-0011: An unconfigured integration refuses; it never simulates

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 15 AI & Automation / 06 Auth & Security
- **Source:** `server/src/auth/otp.ts`, `server/src/integrations/config.ts`

## Context

Two external dependencies are referenced by the product and configured in no
environment this code has run in: a messaging provider for one-time codes, and
the OBD bridge that talks to a scan tool in a bay.

The convenient development behaviour is a stub that returns success. It keeps
the UI flowing and the demo smooth. It also means the system reports that a
code was delivered to a customer who never received one, and that a car was
diagnosed when no scan tool was ever attached.

The second is worse than a bug. It is a fabricated diagnosis on a vehicle.

## Decision

The default transport for both **fails, visibly**, with
`external_dependency_unavailable` (503) naming the configuration that is
missing.

- The default OTP transport throws `TransportUnavailable`, whose message says
  which keys to set. A development transport exists, writes the code to the
  server log, and states on every send that it is a development transport.
- `OBD_TRANSPORT` accepts `unconfigured` (default) and `mock`. There is
  deliberately **no `live` value**: a live bridge needs an adapter this
  repository does not ship, so `obdConfigured` is false even when a URL and
  token are populated. The status surface has one honest answer.

Nothing returns a cheerful 200 for work that was never done.

## Alternatives considered

- **Silent stubs returning success.** Produces confident false statements about
  the physical world and about messages sent to customers.
- **Feature flags hiding the surface entirely.** Hides the gap from the team as
  well as the user, so the missing integration stops being tracked.
- **500 on unconfigured.** Misleads: the service is fine, the integration is
  not, and the client should say the feature is unavailable rather than that
  something broke. This is why the code maps to 503.

## Consequences

- A deployment without a messaging provider cannot complete OTP flows, and this
  is loud rather than mysterious.
- `configured` is a first-class property of a transport, reported honestly to
  status surfaces.
- Demos require a real transport or the explicit development one; there is no
  accidental fake.
- The rule generalises: [Files and Storage](../FILES_STORAGE.md) and
  [AI Governance](../AI_GOVERNANCE.md) both cite it as the interim position for
  a capability that does not exist yet.
- A future contributor "fixing" a 503 by making the stub return success would
  be reversing a deliberate decision. That is what this record is for.

## Related

[Notifications](../NOTIFICATIONS.md) · [Error Handling](../ERROR_HANDLING.md) · [ADR-0012](0012-fail-fast-configuration.md)
