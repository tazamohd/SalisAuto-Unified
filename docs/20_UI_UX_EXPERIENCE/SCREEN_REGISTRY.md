<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/MASTER_REGISTRY.json (built by app/scripts/build-registry.mjs)
-->

# Screen registry

**Status:** GENERATED (a view over a registry this documentation does not own) · **Sources as of:** 2026-11-29

`project-control/MASTER_REGISTRY.json` is built by `app/scripts/build-registry.mjs` from the screen sources and the design bundle. This document is a reading of it, not a second copy — the numbers below change when that registry is rebuilt, never when someone edits this file.

## Totals

| Measure | Count | Of |
| --- | --- | --- |
| Registered capabilities | 473 | — |
| Product screens | 412 | 473 |
| Reference-only | 28 | 473 |
| Rendered | 473 | 473 |
| Placeholder | 0 | 473 |
| Data-backed (live API) | 359 | 473 |
| Mock-only (design fixtures) | 0 | 473 |
| No backend collection yet | 0 | 473 |
| End-to-end covered | 473 | 473 |
| Content-asserted (not just routed) | 473 | 473 |
| Has a loading state | 349 | 473 |
| Has an error state | 343 | 473 |
| Has an empty state | 353 | 473 |
| Arabic verified | 473 | 473 |
| RTL hazards | 0 | — |
| Tablet verified | 473 | 473 |
| Golden paths passing | 20 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **0 of 473 product screens are not yet connected to the API** (0 with no backend collection, 0 on design fixtures), and only 473 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 30 | 11 | 0 |
| app | 347 | 318 | 93 |
| call-center | 2 | 2 | 2 |
| customer-app | 11 | 11 | 0 |
| portal | 9 | 9 | 4 |
| reference | 28 | 0 | 0 |
| kiosk | 1 | 1 | 1 |
| native | 2 | 0 | 0 |
| public | 43 | 7 | 0 |

## By capability

| Capability | Screens | Data-backed | Loading | Error | Empty | Arabic verified |
| --- | --- | --- | --- | --- | --- | --- |
| CAP-WORKSHOP | 51 | 50 | 50 | 50 | 50 | 51 |
| CAP-CUSTOMERS | 5 | 5 | 5 | 5 | 5 | 5 |
| CAP-VEHICLES | 19 | 14 | 14 | 14 | 15 | 19 |
| CAP-INVENTORY | 13 | 13 | 13 | 13 | 13 | 13 |
| CAP-PROCUREMENT | 17 | 17 | 17 | 17 | 17 | 17 |
| CAP-BILLING | 13 | 12 | 12 | 12 | 12 | 13 |
| CAP-ACCOUNTING | 43 | 42 | 42 | 42 | 42 | 43 |
| CAP-HR | 24 | 22 | 22 | 22 | 22 | 24 |
| CAP-CRM | 30 | 25 | 25 | 25 | 25 | 30 |
| CAP-REPORTING | 18 | 18 | 18 | 18 | 18 | 18 |
| CAP-GOVERNANCE | 8 | 8 | 8 | 8 | 8 | 8 |
| CAP-PORTALS | 42 | 40 | 40 | 40 | 40 | 42 |
| CAP-AI | 22 | 13 | 13 | 13 | 17 | 22 |
| CAP-PLATFORM | 56 | 51 | 51 | 51 | 51 | 56 |
| CAP-IDENTITY | 30 | 11 | 30 | 30 | 30 | 30 |
| CAP-WEBSITE | 43 | 7 | 7 | 7 | 7 | 43 |
| CAP-CUSTOMERAPP | 11 | 11 | 11 | 11 | 11 | 11 |
| CAP-DESIGNSYSTEM | 28 | 0 | 6 | 0 | 6 | 28 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
