# MVP Capability Matrix

Generated: 2026-10-23 from `project-control/MASTER_REGISTRY.json` (generator: `app/scripts/build-registry.mjs`).

## Totals

| Classification | Count | Share |
|---|---:|---:|
| DONE | 157 | 35.6% |
| NEEDS OWNERSHIP FIX | 220 | 49.9% |
| MVP GAP | 5 | 1.1% |
| EXTERNAL DEPENDENCY | 7 | 1.6% |
| POST-MVP | 28 | 6.3% |
| FUTURE | 24 | 5.4% |
| **TOTAL** | **441** | 100% |

Registry status rungs (source of truth, not reclassified silently):

| Registry status | Count | MVP class mapping |
|---|---:|---|
| PRODUCTION_READY | 25 | DONE |
| TESTED | 65 | DONE |
| DATA_BACKED | 220 | NEEDS OWNERSHIP FIX |
| IMPLEMENTED | 72 | DONE (auth content) or MVP GAP |
| BLOCKED | 31 | EXTERNAL DEPENDENCY or FUTURE |
| REFERENCE_ONLY | 28 | POST-MVP |

Full per-row data: `MVP_CAPABILITY_MATRIX.csv`.

## Capability scope slices (GAP-005, GAP-006, GAP-007)

The per-screen classification above is unchanged. The registry attributes a screen to a capability by permission module, which leaves `CAP-CUSTOMERAPP` and `CAP-WEBSITE` empty and files the public-website and auth screens (module `ungated`) under `CAP-PLATFORM`. The table below is the explicit mapping: it re-derives `CAP-*` from surface, category and module, then splits the three capabilities whose scope was unclear. Per-screen detail: `MVP_CAPABILITY_SCOPE_SLICES.csv`. Rules: `project-control/mvp/scripts/build-capability-matrix.mjs`.

| Capability | Slice | Scope | Screens | Data-backed | Endpoints |
|---|---|---|---:|---:|---:|
| CAP-CUSTOMERAPP | ADJACENT | NOT_FROZEN | 4 | 4 | 6 |
| CAP-CUSTOMERAPP | JOURNEY | MVP_REQUIRED | 7 | 6 | 10 |
| CAP-HR | EXTERNAL | EXTERNAL_DEPENDENCY | 2 | 0 | 0 |
| CAP-HR | HR_ADMIN | NOT_FROZEN | 5 | 5 | 63 |
| CAP-HR | MINIMUM_MECHANICS | MVP_REQUIRED | 12 | 12 | 48 |
| CAP-HR | PAYROLL | POST_MVP | 3 | 3 | 19 |
| CAP-IDENTITY | AUTH | MVP_REQUIRED | 30 | 2 | 0 |
| CAP-PLATFORM | CORE | MVP_REQUIRED | 48 | 46 | 227 |
| CAP-PLATFORM | EXTERNAL | EXTERNAL_DEPENDENCY | 6 | 1 | 0 |
| CAP-PLATFORM | REFERENCE | REFERENCE_ONLY | 28 | 0 | 0 |
| CAP-WEBSITE | ACQUISITION_ENTRY | MVP_REQUIRED | 4 | 1 | 2 |
| CAP-WEBSITE | MARKETING_CONTENT | NOT_FROZEN | 36 | 0 | 0 |

Capabilities with no explicit slice (`slice = ALL`) keep their registry attribution and the per-screen classification; they are listed in `MVP_CAPABILITY_MATRIX_COUNTS.json` under `capabilitySlices`.

