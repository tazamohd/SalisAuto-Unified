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

**Status:** GENERATED · **Sources as of:** 2026-09-27

Whether the traceability chain actually resolves, measured rather than asserted. The chain itself and the full matrix are in [the requirements traceability matrix](../09_SYSTEM_ANALYSIS/REQUIREMENTS_TRACEABILITY_MATRIX.md); this is the summary a reader needs before deciding how much to trust the set.

## Chain integrity

| Link | Resolved | Of | How the link is made |
| --- | --- | --- | --- |
| Objective → capability | 18 | 18 | Declared in `tools/docs/lib/model.mjs` — the only hand-asserted link |
| Capability → requirement | 18 | 18 | One functional requirement generated per capability |
| Capability → endpoint | 552 | 552 | Permission module |
| Capability → screen | 435 | 435 | Permission module, or screen domain where the screen has none |
| Endpoint → entity | 364 | 552 | Table name via the collection definition |
| Endpoint → permission | 515 | 552 | `requirePermission` call in the handler |
| Entity → relationship | 83 | 87 | Column name resolving to a table name |
| Rule → enforcing function | 31 | 31 | The exported function itself |
| Endpoint → test | 552 | 552 | Path string appearing in a spec file |

## Where it is intact

Every screen and every endpoint maps to a capability — 435 and 552 respectively, with no orphans. That is enforced: `docs:check` fails when a screen or an endpoint maps to nothing, so a new endpoint with an unmapped permission module breaks the build on the day it is added rather than becoming an untraced orphan found during an audit.

Every business rule names the function that enforces it, every entity is catalogued from the schema, and every permission cell is read from the matrix the server enforces with.

## Where it is weak

**The top link is stated, not signed.** Objectives and their mapping to capabilities are declared by a human; the 20 business needs of the requirements baseline quote the workspace documents that state them, and everything below is parsed from code. What the baseline cannot yet claim is a product owner's signature — the needs are stated, the sign-off is open.

**Endpoint-to-test matching is by path string.** 0 of 552 endpoints have no spec file naming their path. A test reaching an endpoint through a helper or a golden path does not match, so this over-reports — and it is still the right number to drive down.

**2 rule guard(s) have no test naming them**, and 5 capabilities have no linked test suite.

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
