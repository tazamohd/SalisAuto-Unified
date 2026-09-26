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
| Data-backed (live API) | 304 | 435 |
| Mock-only (design fixtures) | 0 | 435 |
| End-to-end covered | 435 | 435 |
| Content-asserted (not just routed) | 435 | 435 |
| Has a loading state | 326 | 435 |
| Has an error state | 269 | 435 |
| Has an empty state | 280 | 435 |
| Arabic verified | 407 | 435 |
| RTL hazards | 0 | — |
| Tablet verified | 435 | 435 |
| Golden paths passing | 23 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **0 of 435 still read design fixtures rather than the API**, and only 435 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 29 | 1 | 0 |
| app | 315 | 282 | 88 |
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
| CAP-WORKSHOP | 39 | 39 | 37 | 37 | 34 | 39 |
| CAP-CUSTOMERS | 5 | 5 | 5 | 4 | 5 | 5 |
| CAP-VEHICLES | 11 | 11 | 11 | 11 | 11 | 11 |
| CAP-INVENTORY | 16 | 16 | 15 | 16 | 16 | 16 |
| CAP-PROCUREMENT | 9 | 9 | 9 | 9 | 9 | 9 |
| CAP-BILLING | 7 | 7 | 7 | 5 | 5 | 7 |
| CAP-ACCOUNTING | 21 | 21 | 21 | 13 | 12 | 21 |
| CAP-HR | 17 | 17 | 17 | 16 | 14 | 17 |
| CAP-CRM | 21 | 21 | 21 | 20 | 17 | 21 |
| CAP-REPORTING | 17 | 17 | 17 | 10 | 8 | 17 |
| CAP-GOVERNANCE | 8 | 8 | 8 | 7 | 8 | 8 |
| CAP-PORTALS | 29 | 27 | 27 | 27 | 21 | 29 |
| CAP-AI | 19 | 18 | 18 | 15 | 16 | 19 |
| CAP-PLATFORM | 41 | 24 | 28 | 21 | 27 | 35 |
| CAP-IDENTITY | 19 | 1 | 1 | 1 | 2 | 19 |
| CAP-WEBSITE | 39 | 0 | 0 | 0 | 0 | 39 |
| CAP-CUSTOMERAPP | 7 | 6 | 7 | 7 | 7 | 7 |
| CAP-DESIGNSYSTEM | 110 | 57 | 77 | 50 | 68 | 88 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
