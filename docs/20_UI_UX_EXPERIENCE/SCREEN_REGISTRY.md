<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/MASTER_REGISTRY.json (built by app/scripts/build-registry.mjs)
-->

# Screen registry

**Status:** GENERATED (a view over a registry this documentation does not own) · **Sources as of:** 2026-09-27

`project-control/MASTER_REGISTRY.json` is built by `app/scripts/build-registry.mjs` from the screen sources and the design bundle. This document is a reading of it, not a second copy — the numbers below change when that registry is rebuilt, never when someone edits this file.

## Totals

| Measure | Count | Of |
| --- | --- | --- |
| Registered capabilities | 432 | — |
| Product screens | 373 | 432 |
| Reference-only | 28 | 432 |
| Rendered | 432 | 432 |
| Placeholder | 0 | 432 |
| Data-backed (live API) | 298 | 432 |
| Mock-only (design fixtures) | 1 | 432 |
| No backend collection yet | 4 | 432 |
| End-to-end covered | 432 | 432 |
| Content-asserted (not just routed) | 432 | 432 |
| Has a loading state | 325 | 432 |
| Has an error state | 287 | 432 |
| Has an empty state | 309 | 432 |
| Arabic verified | 404 | 432 |
| RTL hazards | 0 | — |
| Tablet verified | 432 | 432 |
| Golden paths passing | 23 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **5 of 432 product screens are not yet connected to the API** (4 with no backend collection, 1 on design fixtures), and only 432 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 29 | 1 | 0 |
| app | 312 | 276 | 85 |
| call-center | 2 | 2 | 2 |
| customer-app | 11 | 10 | 0 |
| portal | 8 | 8 | 4 |
| reference | 28 | 0 | 0 |
| kiosk | 1 | 1 | 1 |
| native | 2 | 0 | 0 |
| public | 39 | 0 | 0 |

## By capability

| Capability | Screens | Data-backed | Loading | Error | Empty | Arabic verified |
| --- | --- | --- | --- | --- | --- | --- |
| CAP-WORKSHOP | 43 | 43 | 42 | 43 | 43 | 43 |
| CAP-CUSTOMERS | 4 | 4 | 4 | 4 | 4 | 4 |
| CAP-VEHICLES | 11 | 11 | 11 | 11 | 11 | 11 |
| CAP-INVENTORY | 14 | 14 | 14 | 14 | 14 | 14 |
| CAP-PROCUREMENT | 9 | 9 | 9 | 9 | 9 | 9 |
| CAP-BILLING | 7 | 7 | 7 | 7 | 7 | 7 |
| CAP-ACCOUNTING | 21 | 21 | 21 | 16 | 16 | 21 |
| CAP-HR | 19 | 19 | 19 | 18 | 16 | 19 |
| CAP-CRM | 22 | 22 | 22 | 21 | 22 | 22 |
| CAP-REPORTING | 16 | 16 | 16 | 11 | 11 | 16 |
| CAP-GOVERNANCE | 7 | 7 | 7 | 7 | 7 | 7 |
| CAP-PORTALS | 26 | 24 | 24 | 24 | 22 | 26 |
| CAP-AI | 15 | 10 | 9 | 10 | 11 | 15 |
| CAP-PLATFORM | 44 | 26 | 32 | 26 | 29 | 38 |
| CAP-IDENTITY | 19 | 1 | 1 | 1 | 2 | 19 |
| CAP-WEBSITE | 39 | 0 | 0 | 0 | 0 | 39 |
| CAP-CUSTOMERAPP | 7 | 6 | 7 | 7 | 7 | 7 |
| CAP-DESIGNSYSTEM | 109 | 58 | 80 | 58 | 78 | 87 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
