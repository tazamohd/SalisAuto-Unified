<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/design.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - app/src/**
       - project-control/MASTER_REGISTRY.json
-->

# Frontend design

**Status:** GENERATED · **Sources as of:** 2026-09-27

Covers: the repository seam, screen states, navigation, Arabic and RTL, the mobile shell.

## The repository seam

Screens never call HTTP. They call `app/src/data/repository.ts`, which is backed either by the ported design fixtures or by its HTTP implementation (`createHttpRepository`, in the same file). That indirection is what makes the fixture-to-API migration **per collection and reversible** rather than a single flag day.

`ENDPOINTS` in `app/src/data/repository.ts` maps each collection to its URL, and it is typed as a **total** `Record<CollectionKey, string>`. Adding a collection to the repository fails the typecheck until someone decides where it comes from, so the gap cannot be forgotten and cannot be papered over.

## Current state of the migration

| Measure | Count | Of |
| --- | --- | --- |
| Screens reading the live API | 264 | 435 |
| Screens reading design fixtures | 0 | 435 |
| Rendering | 435 | 435 |
| Content-asserted end to end | 432 | 435 |

## Screen states

Four states a data-backed screen needs, and the counts that have them:

| State | Screens with it | Why it matters |
| --- | --- | --- |
| Loading | 288 of 435 | A screen that renders empty while fetching reads as "no data" and is indistinguishable from a real empty result |
| Error | 263 of 435 | A failed fetch with no error state is a blank screen the user cannot act on |
| Empty | 316 of 435 | Zero rows is a normal state and needs its own design, not a table with no rows |
| Permission | enforced by `RequireAccess` | A screen a role may not see must not render and then fail; it must not be reachable |

The gap is real: a fixture-backed screen has no fetch to fail, so it needs no loading or error state — which is exactly why those counts will have to rise as the remaining screens are connected.

## Arabic and RTL

407 of 435 screens are Arabic-verified and RTL hazards are held at **0**. RTL is treated as a correctness property rather than a styling preference: logical CSS properties are linted (`app/scripts/check-logical-css.mjs`), because a physical `margin-left` is a bug in an RTL layout and will not be caught by eye.

## Mobile

The same source is packaged for iOS and Android with Capacitor — not a second codebase, and not a web view of a different build. Responsive layout is a property of the screens themselves.

**435 of 435 screens are tablet-verified**, which is the weakest number on this page. A tablet is the primary device on a workshop floor.
