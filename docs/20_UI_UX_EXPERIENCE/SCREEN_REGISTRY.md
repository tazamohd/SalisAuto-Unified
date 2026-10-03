<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/MASTER_REGISTRY.json (built by app/scripts/build-registry.mjs)
-->

# Screen registry

**Status:** GENERATED (a view over a registry this documentation does not own) · **Sources as of:** 2026-10-02

`project-control/MASTER_REGISTRY.json` is built by `app/scripts/build-registry.mjs` from the screen sources and the design bundle. This document is a reading of it, not a second copy — the numbers below change when that registry is rebuilt, never when someone edits this file.

## Totals

| Measure | Count | Of |
| --- | --- | --- |
| Registered capabilities | 431 | — |
| Product screens | 372 | 431 |
| Reference-only | 28 | 431 |
| Rendered | 431 | 431 |
| Placeholder | 0 | 431 |
| Data-backed (live API) | 302 | 431 |
| Mock-only (design fixtures) | 0 | 431 |
| No backend collection yet | 0 | 431 |
| End-to-end covered | 431 | 431 |
| Content-asserted (not just routed) | 431 | 431 |
| Has a loading state | 331 | 431 |
| Has an error state | 303 | 431 |
| Has an empty state | 323 | 431 |
| Arabic verified | 431 | 431 |
| RTL hazards | 0 | — |
| Tablet verified | 431 | 431 |
| Golden paths passing | 23 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **0 of 431 product screens are not yet connected to the API** (0 with no backend collection, 0 on design fixtures), and only 431 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 29 | 1 | 0 |
| app | 310 | 279 | 85 |
| call-center | 2 | 2 | 2 |
| customer-app | 11 | 10 | 0 |
| portal | 8 | 8 | 4 |
| reference | 28 | 0 | 0 |
| kiosk | 1 | 1 | 1 |
| native | 2 | 0 | 0 |
| public | 40 | 1 | 0 |

## By capability

| Capability | Screens | Data-backed | Loading | Error | Empty | Arabic verified |
| --- | --- | --- | --- | --- | --- | --- |
| CAP-WORKSHOP | 41 | 41 | 41 | 41 | 41 | 41 |
| CAP-CUSTOMERS | 4 | 4 | 4 | 4 | 4 | 4 |
| CAP-VEHICLES | 11 | 11 | 11 | 11 | 11 | 11 |
| CAP-INVENTORY | 11 | 11 | 11 | 11 | 11 | 11 |
| CAP-PROCUREMENT | 3 | 3 | 3 | 3 | 3 | 3 |
| CAP-BILLING | 7 | 7 | 7 | 7 | 7 | 7 |
| CAP-ACCOUNTING | 13 | 13 | 13 | 13 | 11 | 13 |
| CAP-HR | 18 | 18 | 18 | 18 | 16 | 18 |
| CAP-CRM | 21 | 21 | 21 | 21 | 21 | 21 |
| CAP-REPORTING | 11 | 11 | 11 | 11 | 11 | 11 |
| CAP-GOVERNANCE | 2 | 2 | 2 | 2 | 2 | 2 |
| CAP-PORTALS | 17 | 15 | 15 | 15 | 13 | 17 |
| CAP-AI | 15 | 11 | 11 | 11 | 13 | 15 |
| CAP-PLATFORM | 42 | 25 | 31 | 25 | 29 | 42 |
| CAP-IDENTITY | 19 | 1 | 1 | 1 | 2 | 19 |
| CAP-WEBSITE | 40 | 1 | 1 | 1 | 1 | 40 |
| CAP-CUSTOMERAPP | 7 | 6 | 7 | 7 | 7 | 7 |
| CAP-DESIGNSYSTEM | 149 | 101 | 123 | 101 | 120 | 149 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
