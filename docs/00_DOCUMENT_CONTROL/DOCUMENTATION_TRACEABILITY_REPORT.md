<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/requirements.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts + server/src/routes/*.ts (functional behaviour)
       - packages/contract/src/rules/*.ts (business rules)
       - packages/contract/src/rbac.ts (security requirements)
       - server/src/db/schema.ts (data requirements)
       - server/drizzle/*.sql (isolation requirements)
       - project-control/MASTER_REGISTRY.json (interface requirements)
-->

# Documentation traceability report

**Status:** GENERATED · **Sources as of:** 2026-11-07

Whether the traceability chain actually resolves, measured rather than asserted. The chain itself and the full matrix are in [the requirements traceability matrix](../09_SYSTEM_ANALYSIS/REQUIREMENTS_TRACEABILITY_MATRIX.md); this is the summary a reader needs before deciding how much to trust the set.

## Chain integrity

| Link | Resolved | Of | How the link is made |
| --- | --- | --- | --- |
| Objective → capability | 18 | 18 | Declared in `tools/docs/lib/model.mjs` — the only hand-asserted link |
| Capability → requirement | 18 | 18 | One functional requirement generated per capability |
| Capability → endpoint | 1506 | 1506 | Permission module |
| Capability → screen | 439 | 439 | Permission module, or screen domain where the screen has none |
| Endpoint → entity | 750 | 1506 | Table name via the collection definition |
| Endpoint → permission | 1411 | 1506 | `requirePermission` call in the handler |
| Entity → relationship | 269 | 275 | Column name resolving to a table name |
| Rule → enforcing function | 128 | 128 | The exported function itself |
| Endpoint → test | 1314 | 1506 | Normalised path (+ method where visible) appearing in a spec file |

## Where it is intact

Every screen and every endpoint maps to a capability — 439 and 1506 respectively, with no orphans. That is enforced: `docs:check` fails when a screen or an endpoint maps to nothing, so a new endpoint with an unmapped permission module breaks the build on the day it is added rather than becoming an untraced orphan found during an audit.

Every business rule names the function that enforces it, every entity is catalogued from the schema, and every permission cell is read from the matrix the server enforces with.

## Where it is weak

**The top link is asserted, not derived.** Objectives and their mapping to capabilities are declared by a human; everything below is parsed from code. Business-need anchoring now exists separately in `project-control/REQUIREMENTS_BASELINE.json` (Approved PRD/SRS traced to capabilities with disposition marks); the generated chain below it still begins from hand-declared objectives.

**Endpoint-to-test matching is by normalised path and visible method.** 192 of 1506 endpoints have no spec file naming their path (parameters and literal ids are wildcarded on both sides). A test reaching an endpoint through a golden path or a wrapper that hides the path does not match, so this over-reports — and it is still the right number to drive down.

**8 rule guard(s) have no test naming them**, and 1 capability has no linked test suite.

## Answering the reverse question

Given any artefact, the registries say why it exists:

| Start from | Read | Get |
| --- | --- | --- |
| A table | `project-control/ENTITY_REGISTRY.json` | Endpoints, relationships, RLS status, tests |
| An endpoint | `project-control/API_REGISTRY.json` | Capability, permission, scope, entity, tests |
| A permission cell | `project-control/PERMISSION_REGISTRY.json` | Role, action, data scope, approval ceiling |
| A screen | `project-control/MASTER_REGISTRY.json` | Route, module, states, data backing, coverage |
| A rule | `project-control/BUSINESS_RULES.json` | Enforcing function, file, user-facing message |
| A test | `project-control/TEST_REGISTRY.json` | Suite, kind, paths and roles exercised |
