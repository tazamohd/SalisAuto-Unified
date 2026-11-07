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
| Registered capabilities | 440 | — |
| Product screens | 381 | 440 |
| Reference-only | 28 | 440 |
| Rendered | 440 | 440 |
| Placeholder | 0 | 440 |
| Data-backed (live API) | 312 | 440 |
| Mock-only (design fixtures) | 0 | 440 |
| No backend collection yet | 0 | 440 |
| End-to-end covered | 440 | 440 |
| Content-asserted (not just routed) | 440 | 440 |
| Has a loading state | 314 | 440 |
| Has an error state | 308 | 440 |
| Has an empty state | 315 | 440 |
| Arabic verified | 440 | 440 |
| RTL hazards | 0 | — |
| Tablet verified | 440 | 440 |
| Golden paths passing | 23 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **0 of 440 product screens are not yet connected to the API** (0 with no backend collection, 0 on design fixtures), and only 440 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 30 | 3 | 0 |
| app | 317 | 286 | 85 |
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
| CAP-INVENTORY | 12 | 12 | 12 | 12 | 12 | 12 |
| CAP-PROCUREMENT | 15 | 15 | 15 | 15 | 15 | 15 |
| CAP-BILLING | 10 | 9 | 9 | 9 | 9 | 10 |
| CAP-ACCOUNTING | 35 | 34 | 34 | 34 | 34 | 35 |
| CAP-HR | 22 | 20 | 20 | 20 | 20 | 22 |
| CAP-CRM | 30 | 25 | 25 | 25 | 25 | 30 |
| CAP-REPORTING | 17 | 17 | 17 | 17 | 17 | 17 |
| CAP-GOVERNANCE | 8 | 8 | 8 | 8 | 8 | 8 |
| CAP-PORTALS | 40 | 38 | 38 | 38 | 38 | 40 |
| CAP-AI | 22 | 13 | 13 | 13 | 15 | 22 |
| CAP-PLATFORM | 54 | 47 | 47 | 47 | 47 | 54 |
| CAP-IDENTITY | 30 | 3 | 3 | 3 | 4 | 30 |
| CAP-WEBSITE | 40 | 1 | 1 | 1 | 1 | 40 |
| CAP-CUSTOMERAPP | 11 | 10 | 11 | 11 | 11 | 11 |
| CAP-DESIGNSYSTEM | 28 | 0 | 6 | 0 | 6 | 28 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
