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
| Data-backed (live API) | 238 | 435 |
| Mock-only (design fixtures) | 0 | 435 |
| End-to-end covered | 435 | 435 |
| Content-asserted (not just routed) | 435 | 435 |
| Has a loading state | 266 | 435 |
| Has an error state | 211 | 435 |
| Has an empty state | 262 | 435 |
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
| app | 315 | 222 | 88 |
| call-center | 2 | 0 | 2 |
| customer-app | 11 | 6 | 0 |
| portal | 8 | 8 | 4 |
| reference | 28 | 0 | 0 |
| kiosk | 1 | 1 | 1 |
| native | 2 | 0 | 0 |
| public | 39 | 0 | 0 |

## By capability

| Capability | Screens | Data-backed | Loading | Error | Empty | Arabic verified |
| --- | --- | --- | --- | --- | --- | --- |
| CAP-WORKSHOP | 25 | 25 | 24 | 23 | 20 | 25 |
| CAP-CUSTOMERS | 4 | 4 | 4 | 4 | 4 | 4 |
| CAP-VEHICLES | 5 | 5 | 5 | 5 | 5 | 5 |
| CAP-INVENTORY | 10 | 10 | 10 | 10 | 10 | 10 |
| CAP-PROCUREMENT | 9 | 9 | 9 | 9 | 9 | 9 |
| CAP-BILLING | 6 | 6 | 6 | 4 | 4 | 6 |
| CAP-ACCOUNTING | 21 | 21 | 21 | 13 | 12 | 21 |
| CAP-HR | 15 | 15 | 15 | 14 | 12 | 15 |
| CAP-CRM | 16 | 14 | 14 | 13 | 16 | 16 |
| CAP-REPORTING | 16 | 16 | 16 | 9 | 7 | 16 |
| CAP-GOVERNANCE | 7 | 7 | 7 | 6 | 7 | 7 |
| CAP-PORTALS | 25 | 23 | 23 | 23 | 17 | 25 |
| CAP-AI | 19 | 5 | 5 | 5 | 18 | 19 |
| CAP-PLATFORM | 37 | 14 | 18 | 11 | 25 | 31 |
| CAP-IDENTITY | 19 | 1 | 1 | 1 | 2 | 19 |
| CAP-WEBSITE | 39 | 0 | 0 | 0 | 0 | 39 |
| CAP-CUSTOMERAPP | 11 | 6 | 11 | 11 | 11 | 11 |
| CAP-DESIGNSYSTEM | 151 | 57 | 77 | 50 | 83 | 129 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
