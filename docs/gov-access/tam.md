**Status:** OPEN · **Register row:** [REGISTER.md](REGISTER.md) · **Code stops at:** `server/src/integrations/gov/tam.ts`

# TAM — access not yet granted

## What this product needs

تم

## What exists in the repository

- Port: `A workshop intake should be able to confirm that the person handing over a vehicle is its owner or is authorised to act for the owner, before work and before release. Today the intake records a name and a phone number.` in `server/src/integrations/gov/tam.ts`, with this product's own
  request and result types. The only implementation throws
  `GovAccessNotConfigured`; a route maps it to 503 `external_dependency_unavailable`.
- Integration Center row "TAM" with status `not_connected`.
- Status row `gov_tam` on `GET /api/v1/diagnostics/integrations`, `configured: false`.

Nothing in the repository contacts TAM, and no endpoint, credential or field of
theirs is named anywhere. The types in the port are ours; they do not describe
what TAM returns.

## Open questions

TamPort.checkOwnership

## Who decides

Product owner and legal (data-sharing and consent), with the integration
architect for the technical agreement. Engineering does not approach the
authority on its own.

## When access is granted

Record the agreement and the written interface in this file, move the register
row to `agreed`, then build the live adapter as a separate task behind the
three-state idiom in `server/src/integrations/config.ts` — still no `mock`
that invents their answer.
