**Status:** OPEN · **Register row:** [REGISTER.md](REGISTER.md) · **Code stops at:** `server/src/integrations/gov/najm.ts`

# Najm — access not yet granted

## What this product needs

نجم

## What exists in the repository

- Port: `An insurance case opened from an accident needs the accident report the customer refers to: that it exists, when and where the incident happened, and how fault was allocated between the parties. Today a case records what the customer says and nothing more.` in `server/src/integrations/gov/najm.ts`, with this product's own
  request and result types. The only implementation throws
  `GovAccessNotConfigured`; a route maps it to 503 `external_dependency_unavailable`.
- Integration Center row "Najm" with status `not_connected`.
- Status row `gov_najm` on `GET /api/v1/diagnostics/integrations`, `configured: false`.

Nothing in the repository contacts Najm, and no endpoint, credential or field of
theirs is named anywhere. The types in the port are ours; they do not describe
what Najm returns.

## Open questions

NajmPort.lookupAccidentReport

## Who decides

Product owner and legal (data-sharing and consent), with the integration
architect for the technical agreement. Engineering does not approach the
authority on its own.

## When access is granted

Record the agreement and the written interface in this file, move the register
row to `agreed`, then build the live adapter as a separate task behind the
three-state idiom in `server/src/integrations/config.ts` — still no `mock`
that invents their answer.
