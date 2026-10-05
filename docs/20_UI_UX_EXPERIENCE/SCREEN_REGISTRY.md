<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/MASTER_REGISTRY.json (built by app/scripts/build-registry.mjs)
-->

# Screen registry

**Status:** GENERATED (a view over a registry this documentation does not own) · **Sources as of:** 2026-10-05

`project-control/MASTER_REGISTRY.json` is built by `app/scripts/build-registry.mjs` from the screen sources and the design bundle. This document is a reading of it, not a second copy — the numbers below change when that registry is rebuilt, never when someone edits this file.

## Totals

| Measure | Count | Of |
| --- | --- | --- |
| Registered capabilities | 435 | — |
| Product screens | 376 | 435 |
| Reference-only | 28 | 435 |
| Rendered | 435 | 435 |
| Placeholder | 0 | 435 |
| Data-backed (live API) | 302 | 435 |
| Mock-only (design fixtures) | 0 | 435 |
| No backend collection yet | 4 | 435 |
| End-to-end covered | 435 | 435 |
| Content-asserted (not just routed) | 435 | 435 |
| Has a loading state | 306 | 435 |
| Has an error state | 300 | 435 |
| Has an empty state | 310 | 435 |
| Arabic verified | 407 | 435 |
| RTL hazards | 0 | — |
| Tablet verified | 435 | 435 |
| Golden paths passing | 23 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **4 of 435 product screens are not yet connected to the API** (4 with no backend collection, 0 on design fixtures), and only 435 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 30 | 2 | 0 |
| app | 312 | 277 | 85 |
| call-center | 2 | 2 | 2 |
| customer-app | 11 | 10 | 0 |
| portal | 9 | 9 | 4 |
| reference | 28 | 0 | 0 |
| kiosk | 1 | 1 | 1 |
| native | 2 | 0 | 0 |
| public | 40 | 1 | 0 |

## By capability

| Capability | Screens | Data-backed | Loading | Error | Empty | Arabic verified |
| --- | --- | --- | --- | --- | --- | --- |
| CAP-WORKSHOP | 46 | 44 | 44 | 44 | 44 | 46 |
| CAP-CUSTOMERS | 4 | 4 | 4 | 4 | 4 | 4 |
| CAP-VEHICLES | 17 | 12 | 12 | 12 | 12 | 17 |
| CAP-INVENTORY | 11 | 11 | 11 | 11 | 11 | 11 |
| CAP-PROCUREMENT | 15 | 15 | 15 | 15 | 15 | 15 |
| CAP-BILLING | 10 | 9 | 9 | 9 | 9 | 10 |
| CAP-ACCOUNTING | 34 | 33 | 33 | 33 | 33 | 34 |
| CAP-HR | 22 | 20 | 20 | 20 | 20 | 22 |
| CAP-CRM | 30 | 25 | 25 | 25 | 25 | 30 |
| CAP-REPORTING | 17 | 17 | 17 | 17 | 17 | 17 |
| CAP-GOVERNANCE | 7 | 7 | 7 | 7 | 7 | 7 |
| CAP-PORTALS | 49 | 46 | 47 | 47 | 47 | 49 |
| CAP-AI | 22 | 10 | 10 | 10 | 15 | 22 |
| CAP-PLATFORM | 151 | 49 | 55 | 49 | 56 | 123 |
| CAP-IDENTITY | 0 | 0 | 0 | 0 | 0 | 0 |
| CAP-WEBSITE | 0 | 0 | 0 | 0 | 0 | 0 |
| CAP-CUSTOMERAPP | 0 | 0 | 0 | 0 | 0 | 0 |
| CAP-DESIGNSYSTEM | 0 | 0 | 0 | 0 | 0 | 0 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
