<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/MASTER_REGISTRY.json (built by app/scripts/build-registry.mjs)
-->

# Screen registry

**Status:** GENERATED (a view over a registry this documentation does not own) · **Sources as of:** 2026-09-26

`project-control/MASTER_REGISTRY.json` is built by `app/scripts/build-registry.mjs` from the screen sources and the design bundle. This document is a reading of it, not a second copy — the numbers below change when that registry is rebuilt, never when someone edits this file.

## Totals

| Measure | Count | Of |
| --- | --- | --- |
| Registered capabilities | 435 | — |
| Product screens | 380 | 435 |
| Reference-only | 28 | 435 |
| Rendered | 435 | 435 |
| Placeholder | 0 | 435 |
| Data-backed (live API) | 209 | 435 |
| Mock-only (design fixtures) | 0 | 435 |
| No backend collection yet | 100 | 435 |
| End-to-end covered | 435 | 435 |
| Content-asserted (not just routed) | 435 | 435 |
| Has a loading state | 219 | 435 |
| Has an error state | 213 | 435 |
| Has an empty state | 288 | 435 |
| Arabic verified | 407 | 435 |
| RTL hazards | 0 | — |
| Tablet verified | 435 | 435 |
| Golden paths passing | 23 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **100 of 435 product screens are not yet connected to the API** (100 with no backend collection, 0 on design fixtures), and only 435 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 29 | 1 | 0 |
| app | 315 | 191 | 88 |
| call-center | 2 | 2 | 2 |
| customer-app | 11 | 6 | 0 |
| portal | 8 | 8 | 4 |
| reference | 28 | 0 | 0 |
| kiosk | 1 | 1 | 1 |
| native | 2 | 0 | 0 |
| public | 39 | 0 | 0 |

## By capability

| Capability | Screens | Data-backed | Loading | Error | Empty | Arabic verified |
| --- | --- | --- | --- | --- | --- | --- |
| CAP-WORKSHOP | 43 | 27 | 27 | 27 | 27 | 43 |
| CAP-CUSTOMERS | 4 | 4 | 4 | 4 | 4 | 4 |
| CAP-VEHICLES | 19 | 7 | 7 | 7 | 10 | 19 |
| CAP-INVENTORY | 15 | 5 | 5 | 5 | 11 | 15 |
| CAP-PROCUREMENT | 14 | 9 | 9 | 9 | 14 | 14 |
| CAP-BILLING | 10 | 9 | 9 | 9 | 9 | 10 |
| CAP-ACCOUNTING | 34 | 25 | 25 | 25 | 32 | 34 |
| CAP-HR | 23 | 19 | 19 | 19 | 21 | 23 |
| CAP-CRM | 29 | 18 | 18 | 18 | 21 | 29 |
| CAP-REPORTING | 16 | 12 | 12 | 12 | 16 | 16 |
| CAP-GOVERNANCE | 5 | 2 | 2 | 2 | 5 | 5 |
| CAP-PORTALS | 44 | 30 | 35 | 35 | 44 | 44 |
| CAP-AI | 26 | 5 | 5 | 5 | 20 | 26 |
| CAP-PLATFORM | 153 | 37 | 43 | 37 | 55 | 125 |
| CAP-IDENTITY | 0 | 0 | 0 | 0 | 0 | 0 |
| CAP-WEBSITE | 0 | 0 | 0 | 0 | 0 | 0 |
| CAP-CUSTOMERAPP | 0 | 0 | 0 | 0 | 0 | 0 |
| CAP-DESIGNSYSTEM | 0 | 0 | 0 | 0 | 0 | 0 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
