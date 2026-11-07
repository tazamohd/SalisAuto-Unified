<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/release.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - the extractors
       - project-control/*.json
-->

# Known limitations

**Sources as of:** 2026-11-07

Properties of the system as it stands. Each is a deliberate position or a known gap — none is a defect report, and none is speculation.

| # | Limitation | Consequence | Evidence |
| --- | --- | --- | --- |
| L-01 | 419 of 775 relationships have no foreign key | Orphaned references are possible; no cascade; integrity depends on application code | `server/src/db/schema.ts` |
| L-02 | 0 of 439 product screens are not connected to the API (0 no backend collection, 0 design fixtures) | Behaviour under real data, latency and error conditions is unproven for those screens | `project-control/STATUS.json` |
| L-03 | 41 of 101 lifecycles declare states but no legal transitions | An illegal status move is refused only where a handler happens to check; none of the undeclared moves money or stock, each is listed with its reason | `packages/contract/src/entities/*.ts` + `docs/12_UML_BPMN_MODELS/STATE_MACHINES.md` |
| L-04 | Only 439 of 439 screens are tablet-verified | Tablet is the primary device on a workshop floor; layout regressions would not be caught | `project-control/STATUS.json` |
| L-05 | The elicited baseline exists (PRD/SRS, Approved) and is traced in `REQUIREMENTS_BASELINE.json`, but the generated catalogue remains IMPLEMENTATION_DERIVED | The as-built catalogue alone cannot answer whether the system does what the business asked for; the baseline artefact and the owner countersignature must be read with it | `project-control/REQUIREMENTS_BASELINE.json` + `docs/requirements/prd.md` |
| L-06 | 175 endpoints have no test matched to them by normalised path | Over-reports (golden paths and path-hiding wrappers do not match), but the write endpoints among them are real exposure | `project-control/API_REGISTRY.json` |
| L-07 | Market, pricing and financial figures are unsourced | Anything in those sections is marked `RESEARCH_REQUIRED` and must not be quoted | `docs/02_MARKET_BUSINESS_RESEARCH/` |
| L-08 | ZATCA and privacy material states system behaviour, not legal sufficiency | Compliance conclusions are marked `LEGAL_REVIEW_REQUIRED` | `docs/26_LEGAL_COMPLIANCE/` |
