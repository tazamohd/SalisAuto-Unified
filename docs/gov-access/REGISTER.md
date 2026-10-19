**Status:** NORMATIVE · **Owner:** Integration architect · **Rule:** `AGENTS.md` §5

# Government and regulated-provider access register

Every external dependency that needs an authority's or a licensed provider's
approval or credentials before it can be called. Each row names where the code
stops. Until a row's status changes, every call behind it refuses with
`GovAccessNotConfigured` → 503 `external_dependency_unavailable`, nothing is
sent, and nothing that looks like their answer is stored or shown.

Statuses: **not_connected** (no agreement, no credentials, no published
interface in hand) · **requested** (a request is with the authority; say to whom
and when) · **agreed** (agreement signed, interface received; a live adapter may
now be built, still behind the three-state idiom) · **live**.

`server/tests/gov-access.test.ts` checks that every port registered in
`server/src/integrations/gov/index.ts` has a row here and a doc with open
questions.

## Register

| Authority / provider | Status | Source file where the code stops | Port | Doc | Tasks that use it |
| --- | --- | --- | --- | --- | --- |
| Najm (accident reports) | not_connected | `server/src/integrations/gov/najm.ts` | `NajmPort.lookupAccidentReport` | [docs/gov-access/najm.md](najm.md) | V5-22 (defines it); insurance case intake (`server/src/routes/insurance-incidents.ts`) would consume it |
| Taqdeer (damage assessment) | not_connected | `server/src/integrations/gov/taqdeer.ts` | `TaqdeerPort.lookupDamageAssessment` | [docs/gov-access/taqdeer.md](taqdeer.md) | V5-22 (defines it); insurance repair estimates would consume it |
| Moroor (General Department of Traffic) | not_connected | `server/src/integrations/gov/moroor.ts` | `MoroorPort.lookupVehicleRegistration` | [docs/gov-access/moroor.md](moroor.md) | V5-22 (defines it); vehicle file and intake would consume it |
| TAM (vehicle services; platform identity to confirm) | not_connected | `server/src/integrations/gov/tam.ts` | `TamPort.checkOwnership` | [docs/gov-access/tam.md](tam.md) | V5-22 (defines it); workshop intake would consume it |
| MOJAZ (vehicle history reports) | not_connected | `server/src/integrations/gov/mojaz.ts` | `MojazPort.lookupVehicleHistory` | [docs/gov-access/mojaz.md](mojaz.md) | V5-22 (defines it); pre-purchase and intake inspection would consume it |

## Shared boundary

| Item | Where |
| --- | --- |
| Error every port throws | `GovAccessNotConfigured` — `server/src/integrations/gov-access.ts` |
| Route mapping to the 503 envelope | `govAccessUnavailable` — same file |
| Status rows on `GET /diagnostics/integrations` | `govAccessStatuses()` — `server/src/integrations/gov/index.ts`, wired in `server/src/app.ts` |
| Integration Center rows (`not_connected`) | `server/src/db/seed-data.ts` `SYS_INTEGRATIONS`, mirrored in `app/src/data/generated/tables.ts` and `project/gms-data.js` |
| Provider doc pointer | `docs/17_API_INTEGRATION/PROVIDERS.md` §8 |

## Not in this register (and why)

- **ZATCA** publishes its Fatoora interface and is already built behind
  `ZATCA_MODE` (`server/src/zatca`); it follows the provider idiom in
  `PROVIDERS.md`, not this register.
- **Absher Business** appears in the seeded Integration Center as `connected`
  with no adapter behind it. That row predates this register and is a claim
  this project cannot stand behind; it is noted here so the next task that
  touches it gives it a row and sets it `not_connected`.

## Changing a row

A status moves only with evidence: a signed agreement or a written interface
from the authority, named in the doc. Moving to `agreed` or `live` is a
separate task with its own review; it never happens inside the task that
defined the port.
