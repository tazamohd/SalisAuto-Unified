<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/MASTER_REGISTRY.json (built by app/scripts/build-registry.mjs)
-->

# Screen registry

**Status:** GENERATED (a view over a registry this documentation does not own) · **Sources as of:** 2026-11-20

`project-control/MASTER_REGISTRY.json` is built by `app/scripts/build-registry.mjs` from the screen sources and the design bundle. This document is a reading of it, not a second copy — the numbers below change when that registry is rebuilt, never when someone edits this file.

## Totals

| Measure | Count | Of |
| --- | --- | --- |
| Registered capabilities | 469 | — |
| Product screens | 410 | 469 |
| Reference-only | 28 | 469 |
| Rendered | 469 | 469 |
| Placeholder | 0 | 469 |
| Data-backed (live API) | 335 | 469 |
| Mock-only (design fixtures) | 5 | 469 |
| No backend collection yet | 2 | 469 |
| End-to-end covered | 469 | 469 |
| Content-asserted (not just routed) | 466 | 469 |
| Has a loading state | 343 | 469 |
| Has an error state | 336 | 469 |
| Has an empty state | 348 | 469 |
| Arabic verified | 469 | 469 |
| RTL hazards | 0 | — |
| Tablet verified | 469 | 469 |
| Golden paths passing | 23 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **7 of 469 product screens are not yet connected to the API** (2 with no backend collection, 5 on design fixtures), and only 469 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 30 | 3 | 0 |
| app | 343 | 307 | 94 |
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
| CAP-VEHICLES | 19 | 15 | 15 | 15 | 15 | 19 |
| CAP-INVENTORY | 12 | 12 | 12 | 12 | 12 | 12 |
| CAP-PROCUREMENT | 16 | 16 | 16 | 16 | 16 | 16 |
| CAP-BILLING | 13 | 10 | 12 | 12 | 12 | 13 |
| CAP-ACCOUNTING | 43 | 39 | 41 | 41 | 41 | 43 |
| CAP-HR | 22 | 21 | 21 | 21 | 21 | 22 |
| CAP-CRM | 31 | 26 | 26 | 25 | 26 | 31 |
| CAP-REPORTING | 18 | 18 | 18 | 18 | 18 | 18 |
| CAP-GOVERNANCE | 8 | 8 | 8 | 8 | 8 | 8 |
| CAP-PORTALS | 41 | 39 | 39 | 39 | 39 | 41 |
| CAP-AI | 22 | 13 | 13 | 13 | 15 | 22 |
| CAP-PLATFORM | 56 | 47 | 50 | 50 | 49 | 56 |
| CAP-IDENTITY | 30 | 3 | 3 | 3 | 9 | 30 |
| CAP-WEBSITE | 43 | 3 | 4 | 4 | 4 | 43 |
| CAP-CUSTOMERAPP | 11 | 10 | 11 | 11 | 11 | 11 |
| CAP-DESIGNSYSTEM | 28 | 0 | 6 | 0 | 6 | 28 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
