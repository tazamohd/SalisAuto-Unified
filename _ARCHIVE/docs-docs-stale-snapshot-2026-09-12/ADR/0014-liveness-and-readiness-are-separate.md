# ADR-0014: Liveness and readiness are separate endpoints

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 03 Integration & Release
- **Source:** `server/src/routes/health.ts`

## Context

Orchestrators ask two different questions and a single `/health` endpoint
conflates them:

- *Is this process alive?* If not, restart it.
- *Can this process serve traffic?* If not, stop routing to it.

A single endpoint that checks the database answers the second question and is
then wired to the first. When the database has a brief blip, every healthy
container fails its liveness probe and is restarted simultaneously — turning a
30-second database hiccup into a full outage with cold caches and a thundering
reconnect.

## Decision

Two endpoints, both unauthenticated, both disclosing nothing beyond their
answer.

| Endpoint | Question | Touches the database |
|----------|----------|----------------------|
| `GET /health` | Is this process running? | **No** |
| `GET /ready` | Can it serve traffic? | Yes — `select 1` |

`/health` returns status and uptime and must never touch the database.
`/ready` returns 503 with an `err` log line when the probe fails.

## Alternatives considered

- **One endpoint checking everything.** The failure mode above.
- **One endpoint checking nothing.** Traffic keeps being routed to an instance
  that cannot serve it.
- **Deep dependency checks in readiness** (integrations, external APIs). An
  unconfigured integration would then take the instance out of rotation, when
  the correct behaviour is to serve a 503 for that feature only — see
  [ADR-0011](0011-unconfigured-integrations-refuse.md).

## Consequences

- **The probes must be wired correctly.** Pointing liveness at `/ready` restores
  exactly the failure this decision prevents, so it is called out in
  [Operations](../OPERATIONS.md) and [Observability](../OBSERVABILITY.md).
- During a database outage, instances stay alive and report not-ready — so they
  recover in place rather than restarting.
- Both endpoints are unauthenticated, which is required by the probes and
  acceptable because neither discloses anything.
- Nothing currently alerts on a sustained not-ready state. The signal exists;
  the alerting does not.

## Related

[Operations](../OPERATIONS.md) · [Observability](../OBSERVABILITY.md) · [Deployment](../DEPLOYMENT.md)
