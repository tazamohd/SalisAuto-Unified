<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/MASTER_REGISTRY.json (built by app/scripts/build-registry.mjs)
-->

# Screen registry

**Status:** GENERATED (a view over a registry this documentation does not own) · **Sources as of:** 2026-12-29

`project-control/MASTER_REGISTRY.json` is built by `app/scripts/build-registry.mjs` from the screen sources and the design bundle. This document is a reading of it, not a second copy — the numbers below change when that registry is rebuilt, never when someone edits this file.

## Totals

| Measure | Count | Of |
| --- | --- | --- |
| Registered capabilities | 490 | — |
| Product screens | 421 | 490 |
| Reference-only | 28 | 490 |
| Rendered | 490 | 490 |
| Placeholder | 0 | 490 |
| Data-backed (live API) | 369 | 490 |
| Mock-only (design fixtures) | 8 | 490 |
| No backend collection yet | 1 | 490 |
| End-to-end covered | 490 | 490 |
| Content-asserted (not just routed) | 490 | 490 |
| Has a loading state | 367 | 490 |
| Has an error state | 360 | 490 |
| Has an empty state | 370 | 490 |
| Arabic verified | 490 | 490 |
| RTL hazards | 0 | — |
| Tablet verified | 490 | 490 |
| Golden paths passing | 23 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **9 of 490 product screens are not yet connected to the API** (1 with no backend collection, 8 on design fixtures), and only 490 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 30 | 14 | 0 |
| app | 364 | 325 | 94 |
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
| CAP-WORKSHOP | 59 | 51 | 58 | 58 | 58 | 59 |
| CAP-CUSTOMERS | 5 | 5 | 5 | 5 | 5 | 5 |
| CAP-VEHICLES | 19 | 14 | 14 | 14 | 15 | 19 |
| CAP-INVENTORY | 13 | 13 | 13 | 13 | 13 | 13 |
| CAP-PROCUREMENT | 19 | 19 | 19 | 19 | 19 | 19 |
| CAP-BILLING | 13 | 11 | 12 | 12 | 12 | 13 |
| CAP-ACCOUNTING | 46 | 45 | 45 | 45 | 45 | 46 |
| CAP-HR | 23 | 21 | 21 | 21 | 21 | 23 |
| CAP-CRM | 30 | 25 | 25 | 25 | 25 | 30 |
| CAP-REPORTING | 18 | 18 | 18 | 18 | 18 | 18 |
| CAP-GOVERNANCE | 8 | 8 | 8 | 8 | 8 | 8 |
| CAP-PORTALS | 44 | 42 | 42 | 42 | 42 | 44 |
| CAP-AI | 22 | 13 | 13 | 13 | 17 | 22 |
| CAP-PLATFORM | 59 | 52 | 54 | 53 | 54 | 59 |
| CAP-IDENTITY | 30 | 14 | 30 | 30 | 30 | 30 |
| CAP-WEBSITE | 43 | 7 | 7 | 7 | 7 | 43 |
| CAP-CUSTOMERAPP | 11 | 11 | 11 | 11 | 11 | 11 |
| CAP-DESIGNSYSTEM | 28 | 0 | 6 | 0 | 6 | 28 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
