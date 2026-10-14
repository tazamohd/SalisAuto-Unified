# Classification changes

Date: 2026-10-06

Source: `project-control/mvp/scripts/build-capability-matrix.mjs`

## Classification model

- `PRODUCTION_READY` and `TESTED` -> DONE
- `DATA_BACKED` -> NEEDS OWNERSHIP FIX
- `IMPLEMENTED` content-only auth/ungated surfaces -> DONE
- Other `IMPLEMENTED` content-only surfaces -> MVP GAP
- `REFERENCE_ONLY` -> POST-MVP
- MVP-relevant external dependencies -> EXTERNAL DEPENDENCY
- Speculative external technologies -> FUTURE

## Result

- DONE: 157
- NEEDS OWNERSHIP FIX: 214
- MVP GAP: 5
- POST-MVP: 28
- EXTERNAL DEPENDENCY: 7
- FUTURE: 24

## Interpretation

The matrix should not be read as "157 production-ready features." It is an MVP lane classification:

- DONE includes screens that are sufficient for MVP evidence or content-only scope.
- NEEDS OWNERSHIP FIX is the largest bucket because many screens are data-backed but not yet at the TESTED / PRODUCTION_READY rung.
- MVP GAP is small but important: these are implemented surfaces that need direct MVP closure or explicit scope removal.
- EXTERNAL DEPENDENCY and FUTURE should not block the MVP unless the owner pulls them into the MVP contract.

## Required review

The next sprint must review the 214 NEEDS OWNERSHIP FIX rows and split them into:

- truly MVP required
- already covered by another golden path
- post-MVP but data-backed
- reference/admin material
