<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/MASTER_REGISTRY.json (built by app/scripts/build-registry.mjs)
-->

# Screen registry

**Status:** GENERATED (a view over a registry this documentation does not own) · **Sources as of:** 2026-11-07

`project-control/MASTER_REGISTRY.json` is built by `app/scripts/build-registry.mjs` from the screen sources and the design bundle. This document is a reading of it, not a second copy — the numbers below change when that registry is rebuilt, never when someone edits this file.

## Totals

| Measure | Count | Of |
| --- | --- | --- |
| Registered capabilities | 439 | — |
| Product screens | 380 | 439 |
| Reference-only | 28 | 439 |
| Rendered | 439 | 439 |
| Placeholder | 0 | 439 |
| Data-backed (live API) | 308 | 439 |
| Mock-only (design fixtures) | 0 | 439 |
| No backend collection yet | 2 | 439 |
| End-to-end covered | 439 | 439 |
| Content-asserted (not just routed) | 439 | 439 |
| Has a loading state | 313 | 439 |
| Has an error state | 307 | 439 |
| Has an empty state | 314 | 439 |
| Arabic verified | 439 | 439 |
| RTL hazards | 0 | — |
| Tablet verified | 439 | 439 |
| Golden paths passing | 23 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **2 of 439 product screens are not yet connected to the API** (2 with no backend collection, 0 on design fixtures), and only 439 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 30 | 2 | 0 |
| app | 316 | 283 | 85 |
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
| CAP-WORKSHOP | 44 | 43 | 43 | 43 | 43 | 44 |
| CAP-CUSTOMERS | 4 | 4 | 4 | 4 | 4 | 4 |
| CAP-VEHICLES | 18 | 13 | 13 | 13 | 13 | 18 |
| CAP-INVENTORY | 11 | 11 | 11 | 11 | 11 | 11 |
| CAP-PROCUREMENT | 15 | 15 | 15 | 15 | 15 | 15 |
| CAP-BILLING | 10 | 9 | 9 | 9 | 9 | 10 |
| CAP-ACCOUNTING | 35 | 32 | 34 | 34 | 34 | 35 |
| CAP-HR | 22 | 20 | 20 | 20 | 20 | 22 |
| CAP-CRM | 30 | 25 | 25 | 25 | 25 | 30 |
| CAP-REPORTING | 17 | 17 | 17 | 17 | 17 | 17 |
| CAP-GOVERNANCE | 8 | 8 | 8 | 8 | 8 | 8 |
| CAP-PORTALS | 40 | 38 | 38 | 38 | 38 | 40 |
| CAP-AI | 22 | 13 | 13 | 13 | 15 | 22 |
| CAP-PLATFORM | 54 | 47 | 47 | 47 | 47 | 54 |
| CAP-IDENTITY | 30 | 2 | 2 | 2 | 3 | 30 |
| CAP-WEBSITE | 40 | 1 | 1 | 1 | 1 | 40 |
| CAP-CUSTOMERAPP | 11 | 10 | 11 | 11 | 11 | 11 |
| CAP-DESIGNSYSTEM | 28 | 0 | 6 | 0 | 6 | 28 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
