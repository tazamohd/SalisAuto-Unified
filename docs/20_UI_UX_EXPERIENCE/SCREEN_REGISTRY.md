<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/MASTER_REGISTRY.json (built by app/scripts/build-registry.mjs)
-->

# Screen registry

**Status:** GENERATED (a view over a registry this documentation does not own) · **Sources as of:** 2026-11-18

`project-control/MASTER_REGISTRY.json` is built by `app/scripts/build-registry.mjs` from the screen sources and the design bundle. This document is a reading of it, not a second copy — the numbers below change when that registry is rebuilt, never when someone edits this file.

## Totals

| Measure | Count | Of |
| --- | --- | --- |
| Registered capabilities | 471 | — |
| Product screens | 412 | 471 |
| Reference-only | 28 | 471 |
| Rendered | 471 | 471 |
| Placeholder | 0 | 471 |
| Data-backed (live API) | 352 | 471 |
| Mock-only (design fixtures) | 0 | 471 |
| No backend collection yet | 0 | 471 |
| End-to-end covered | 471 | 471 |
| Content-asserted (not just routed) | 471 | 471 |
| Has a loading state | 345 | 471 |
| Has an error state | 339 | 471 |
| Has an empty state | 348 | 471 |
| Arabic verified | 471 | 471 |
| RTL hazards | 0 | — |
| Tablet verified | 471 | 471 |
| Golden paths passing | 23 of 23 | — |

## The gap this table is really showing

Every screen renders and every screen has an end-to-end assertion on its content. But **352 of 471 screens are data-backed** — none reads a design fixture or names a missing collection, and the other 119 read no collection by design (content-only, reference-only or waiting on an external service), and all 471 are tablet-verified. "Rendered and asserted" is a real achievement and it is not the same as "wired to production data" — conflating the two is how a project reports itself ready and then discovers the last third of the work.

## By surface

| Surface | Screens | Data-backed | In navigation |
| --- | --- | --- | --- |
| auth | 30 | 8 | 0 |
| app | 345 | 315 | 93 |
| call-center | 2 | 2 | 2 |
| customer-app | 11 | 10 | 0 |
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
| CAP-VEHICLES | 19 | 14 | 14 | 14 | 14 | 19 |
| CAP-INVENTORY | 13 | 13 | 13 | 13 | 13 | 13 |
| CAP-PROCUREMENT | 17 | 17 | 17 | 17 | 17 | 17 |
| CAP-BILLING | 13 | 12 | 12 | 12 | 12 | 13 |
| CAP-ACCOUNTING | 43 | 42 | 42 | 42 | 42 | 43 |
| CAP-HR | 22 | 20 | 20 | 20 | 20 | 22 |
| CAP-CRM | 30 | 25 | 25 | 25 | 25 | 30 |
| CAP-REPORTING | 18 | 18 | 18 | 18 | 18 | 18 |
| CAP-GOVERNANCE | 8 | 8 | 8 | 8 | 8 | 8 |
| CAP-PORTALS | 42 | 40 | 40 | 40 | 40 | 42 |
| CAP-AI | 22 | 13 | 13 | 13 | 17 | 22 |
| CAP-PLATFORM | 56 | 50 | 50 | 50 | 50 | 56 |
| CAP-IDENTITY | 30 | 8 | 8 | 8 | 9 | 30 |
| CAP-WEBSITE | 43 | 7 | 7 | 7 | 7 | 43 |
| CAP-CUSTOMERAPP | 11 | 10 | 11 | 11 | 11 | 11 |
| CAP-DESIGNSYSTEM | 28 | 0 | 6 | 0 | 6 | 28 |

## Full registry

The per-screen rows — route, shell, module, permissions, states, design source, flags — are in `project-control/MASTER_REGISTRY.json`. They are not duplicated here: a 424-row table in Markdown is unreadable and would go stale the moment a screen is added.
