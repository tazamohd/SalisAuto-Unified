<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/MASTER_REGISTRY.json (built by app/scripts/build-registry.mjs)
-->

# Screen registry

**Status:** GENERATED (a view over a registry this documentation does not own) · **Sources as of:** 2026-11-13

`project-control/MASTER_REGISTRY.json` is built by `app/scripts/build-registry.mjs` from the screen sources and the design bundle. This document is a reading of it, not a second copy — the numbers below change when that registry is rebuilt, never when someone edits this file.

## Totals

| Measure | Count | Of |
| --- | --- | --- |
| Registered capabilities | 464 | — |
| Product screens | 405 | 464 |
| Reference-only | 28 | 464 |
| Rendered | 464 | 464 |
| Placeholder | 0 | 464 |
| Data-backed (live API) | 328 | 464 |
| Mock-only (design fixtures) | 5 | 464 |
| No backend collection yet | 2 | 464 |
| End-to-end covered | 464 | 464 |
| Content-asserted (not just routed) | 461 | 464 |
| Has a loading state | 334 | 464 |
| Has an error state | 328 | 464 |
| Has an empty state | 335 | 464 |
| Arabic verified | 464 | 464 |
| RTL hazards | 0 | — |
| Tablet verified | 464 | 464 |
| Golden paths passing | 23 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **7 of 464 product screens are not yet connected to the API** (2 with no backend collection, 5 on design fixtures), and only 464 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 30 | 3 | 0 |
| app | 338 | 300 | 93 |
| call-center | 2 | 2 | 2 |
| customer-app | 11 | 10 | 0 |
| portal | 9 | 9 | 4 |
| reference | 28 | 0 | 0 |
| kiosk | 1 | 1 | 1 |
| native | 2 | 0 | 0 |
| public | 43 | 3 | 0 |

## By capability

| Capability | Screens | Data-backed | Loading | Error | Empty | Arabic verified |
| --- | --- | --- | --- | --- | --- | --- |
| CAP-WORKSHOP | 51 | 50 | 50 | 50 | 50 | 51 |
| CAP-CUSTOMERS | 5 | 5 | 5 | 5 | 5 | 5 |
| CAP-VEHICLES | 19 | 14 | 14 | 14 | 14 | 19 |
| CAP-INVENTORY | 12 | 12 | 12 | 12 | 12 | 12 |
| CAP-PROCUREMENT | 15 | 15 | 15 | 15 | 15 | 15 |
| CAP-BILLING | 12 | 10 | 11 | 11 | 11 | 12 |
| CAP-ACCOUNTING | 41 | 37 | 39 | 39 | 39 | 41 |
| CAP-HR | 22 | 20 | 20 | 20 | 20 | 22 |
| CAP-CRM | 30 | 25 | 25 | 25 | 25 | 30 |
| CAP-REPORTING | 18 | 17 | 17 | 17 | 17 | 18 |
| CAP-GOVERNANCE | 8 | 8 | 8 | 8 | 8 | 8 |
| CAP-PORTALS | 41 | 39 | 39 | 39 | 39 | 41 |
| CAP-AI | 22 | 13 | 13 | 13 | 15 | 22 |
| CAP-PLATFORM | 56 | 47 | 49 | 49 | 49 | 56 |
| CAP-IDENTITY | 30 | 3 | 3 | 3 | 4 | 30 |
| CAP-WEBSITE | 43 | 3 | 4 | 4 | 4 | 43 |
| CAP-CUSTOMERAPP | 11 | 10 | 11 | 11 | 11 | 11 |
| CAP-DESIGNSYSTEM | 28 | 0 | 6 | 0 | 6 | 28 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
