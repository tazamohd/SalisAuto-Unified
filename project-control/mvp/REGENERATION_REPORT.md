# Regeneration report - MVP P0 lane

Date: 2026-10-06

## Completed regeneration

- `npm run registry` succeeded through the SOURCE_DATE path.
- `node tools/docs/generate.mjs` succeeded: 147 files written, 13 changed, 37/37 required docs.
- `project-control/BLOCKERS.json` regenerated to open 0, resolving stale BLK-013 status from source.
- `project-control/mvp/scripts/build-capability-matrix.mjs` was created and executed.
- Capability matrix outputs exist:
  - `project-control/mvp/MVP_CAPABILITY_MATRIX.csv`
  - `project-control/mvp/MVP_CAPABILITY_MATRIX.md`
  - `project-control/mvp/MVP_CAPABILITY_MATRIX_COUNTS.json`

## Current generated counts

From `MVP_CAPABILITY_MATRIX_COUNTS.json`:

- Total: 435
- DONE: 157
- NEEDS OWNERSHIP FIX: 214
- MVP GAP: 5
- POST-MVP: 28
- EXTERNAL DEPENDENCY: 7
- FUTURE: 24

From `STATUS.json`:

- Capabilities: 435
- Product: 376
- Reference only: 28
- External dependency: 31
- Rendered: 435
- Placeholder: 0
- Mock-only: 0
- No backend: 0
- Data-backed: 306
- Production ready: 25

## Regeneration caveats

- Docs check timed out in the active work state, so documentation consistency should be re-run in a quiet environment before certification.
- Checked-in release-gate status is not certifiable and must not be overwritten with a prose claim.
- Generated green counts are not equivalent to live end-to-end evidence. The golden path evidence has conflicting records and needs a fresh serial run before it can support release.
