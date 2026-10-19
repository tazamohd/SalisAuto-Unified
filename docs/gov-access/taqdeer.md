**Status:** OPEN · **Register row:** [REGISTER.md](REGISTER.md) · **Code stops at:** `server/src/integrations/gov/taqdeer.ts`

# Taqdeer — access not yet granted

## What this product needs

تقدير

## What exists in the repository

- Port: `An insurance repair estimate should reconcile against the damage assessment the insurer relies on: the assessed zones, their severity, and any assessed amount. Today the estimate is built from the workshop's own inspection only.` in `server/src/integrations/gov/taqdeer.ts`, with this product's own
  request and result types. The only implementation throws
  `GovAccessNotConfigured`; a route maps it to 503 `external_dependency_unavailable`.
- Integration Center row "Taqdeer" with status `not_connected`.
- Status row `gov_taqdeer` on `GET /api/v1/diagnostics/integrations`, `configured: false`.

Nothing in the repository contacts Taqdeer, and no endpoint, credential or field of
theirs is named anywhere. The types in the port are ours; they do not describe
what Taqdeer returns.

## Open questions

TaqdeerPort.lookupDamageAssessment

## Who decides

Product owner and legal (data-sharing and consent), with the integration
architect for the technical agreement. Engineering does not approach the
authority on its own.

## When access is granted

Record the agreement and the written interface in this file, move the register
row to `agreed`, then build the live adapter as a separate task behind the
three-state idiom in `server/src/integrations/config.ts` — still no `mock`
that invents their answer.
