**Status:** OPEN · **Register row:** [REGISTER.md](REGISTER.md) · **Code stops at:** `server/src/integrations/gov/mojaz.ts`

# MOJAZ — access not yet granted

## What this product needs

موجز

## What exists in the repository

- Port: `A pre-purchase or intake inspection should be able to attach a vehicle history: recorded accidents, number of previous owners, last recorded odometer. Today the inspector records what they can see.` in `server/src/integrations/gov/mojaz.ts`, with this product's own
  request and result types. The only implementation throws
  `GovAccessNotConfigured`; a route maps it to 503 `external_dependency_unavailable`.
- Integration Center row "MOJAZ" with status `not_connected`.
- Status row `gov_mojaz` on `GET /api/v1/diagnostics/integrations`, `configured: false`.

Nothing in the repository contacts MOJAZ, and no endpoint, credential or field of
theirs is named anywhere. The types in the port are ours; they do not describe
what MOJAZ returns.

## Open questions

MojazPort.lookupVehicleHistory

## Who decides

Product owner and legal (data-sharing and consent), with the integration
architect for the technical agreement. Engineering does not approach the
authority on its own.

## When access is granted

Record the agreement and the written interface in this file, move the register
row to `agreed`, then build the live adapter as a separate task behind the
three-state idiom in `server/src/integrations/config.ts` — still no `mock`
that invents their answer.
