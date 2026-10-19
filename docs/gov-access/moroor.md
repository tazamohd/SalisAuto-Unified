**Status:** OPEN · **Register row:** [REGISTER.md](REGISTER.md) · **Code stops at:** `server/src/integrations/gov/moroor.ts`

# Moroor (General Department of Traffic) — access not yet granted

## What this product needs

المرور

## What exists in the repository

- Port: `A vehicle file should be able to show whether the registration and the periodic inspection are current, so an intake can flag an expired vehicle before work starts. Today the file holds what the customer typed.` in `server/src/integrations/gov/moroor.ts`, with this product's own
  request and result types. The only implementation throws
  `GovAccessNotConfigured`; a route maps it to 503 `external_dependency_unavailable`.
- Integration Center row "Moroor (General Department of Traffic)" with status `not_connected`.
- Status row `gov_moroor` on `GET /api/v1/diagnostics/integrations`, `configured: false`.

Nothing in the repository contacts Moroor (General Department of Traffic), and no endpoint, credential or field of
theirs is named anywhere. The types in the port are ours; they do not describe
what Moroor (General Department of Traffic) returns.

## Open questions

MoroorPort.lookupVehicleRegistration

## Who decides

Product owner and legal (data-sharing and consent), with the integration
architect for the technical agreement. Engineering does not approach the
authority on its own.

## When access is granted

Record the agreement and the written interface in this file, move the register
row to `agreed`, then build the live adapter as a separate task behind the
three-state idiom in `server/src/integrations/config.ts` — still no `mock`
that invents their answer.
