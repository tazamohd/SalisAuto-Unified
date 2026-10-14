# SALIS AUTO — Sprint Plan

The execution schedule that carries the product from its measured state to
**production ready** (S9) and **completely done** (S11). This page is the
policy; the live task state is `project-control/tracker/SPRINTS.json`, the
agent membership of each group is `project-control/OWNERSHIP.json`
(`sessionGroups`), and the dashboard renders both. Wave semantics are in
`project-control/DEPENDENCIES.json`.

**Status:** AUTHORED · **Plan date:** 2026-09-29

---

## Where the plan starts (measured, 2026-09-26 sources)

| Measure | Value |
|---|---|
| Capabilities rendered / placeholder / mock-only | 435 / 0 / 0 |
| Wired to the live API | 194 of 435 |
| Capabilities with no backend collection | 115 (BLK-013, the only open blocker) |
| Production-readiness criteria | 10 of 15 met |
| Release gates | 4 pass, 0 fail, **10 uncheckable** |
| Golden paths | 23 of 23 passing |
| Status ladder | 187 IMPLEMENTED · 105 DATA_BACKED · 64 TESTED · 7 VISUAL_VERIFIED · 17 PRODUCTION_READY · 27 EXTERNAL_DEPENDENCY · 28 REFERENCE_ONLY |

The failing criteria are the work: PR-13 (BLK-013), PR-12 (392/545
endpoint tests), PR-10 (407/435 Arabic), PR-15 (no elicited requirements baseline).
**PR-14 closed: 29 of 29 lifecycles now declare and enforce their legal
transitions.** Behind them sits the structural
fact this plan opens with: **10 of 14 release gates have never produced an
artefact**, so no release claim can currently be evidence-backed. Sprint 0
exists to fix that before anything else claims progress.

## The two targets

- **Production ready — end of S9.** 15 of 15 readiness criteria; the 22
  certification categories each ≥ 9.5; `docs/SALIS_AUTO_FINAL_PRODUCTION_CERTIFICATION.md`
  generated from the registry and CI artefacts; no absolute blocker.
- **Completely done — end of S11.** Production ready plus: store submissions
  lodged; integrations live or explicitly `EXTERNAL_DEPENDENCY` with the
  provisioning status recorded; `apps-v2`, `legacy/` and archive disposition
  decided; every capability at the `PRODUCTION_READY` rung or a recorded
  external dependency; the final evidence pack archived.

## Session groups

Groups assign sprint work; agents remain the path owners. D is independent by
design — it verifies what the other groups build, and no group certifies its
own work (agent 03 retains merge authority; D supplies the evidence 03
re-verifies).

| Group | Name | Agents | Owns | Completion gate |
|---|---|---|---|---|
| **A** | Architecture, CI & release control | 01, 02, 03 | CI workflows, gate tooling, evidence registries, defect tracking, staging and deployment configuration | All mandatory gates decidable and passing; release evidence complete |
| **B** | Backend, data & business rules | 05, 06 | Database, migrations, APIs, authorization, tenant isolation, lifecycle rules, integration adapters | All retained backend capabilities data-backed; lifecycle integrity verified; no backend blockers |
| **C** | Frontend, Arabic & mobile | 04, 08–17, 25, 18, 19 | Screens, API clients, UI states, Arabic/RTL, accessibility fixes, Capacitor | No production mock flows; applicable UI states complete; Arabic/RTL verified; mobile submissions completed |
| **D** | Independent QA, security & certification | 07, 21, 22, 23, 24 | Test suites, e2e journeys, security checks, performance verification, restore verification, requirements traceability | Evidence supports every release claim; no unresolved release blockers |

## The schedule

| Sprint | Window | Focus | Groups | Exit |
|---|---|---|---|---|
| **S0** | wk 1 | Release-evidence infrastructure | A, D | `RELEASE_GATES.json`: 0 uncheckable |
| **S1** | wk 2–3 | Backend fill I — finance/workshop-adjacent (~40 caps) | B, C, D | cluster DATA_BACKED |
| **S2** | wk 4–5 | Backend fill II — fleet/insurance/loans/HR (~40 caps) | B, C, D | cluster DATA_BACKED |
| **S3** | wk 6–7 | Backend fill III — remaining ~35 caps + channel reads | A, B, C, D | **BLOCKERS open: 0** (PR-13) |
| **S4** | wk 8–9 | Wiring sweep ×115 + state completion | B, C, D | noBackend 0; states 435/435 |
| **S5** | wk 10–11 | Endpoint tests → 545 ∥ Arabic → 435 | C, D | PR-12, PR-10 met |
| **S6** | wk 12 | Lifecycles 1 → 29 declared + enforced | B, C, D | PR-14 met; integrity green |
| **S7** | wk 13 | Perf budgets, axe strict, ratchets `--strict` | A, C, D | gates red on any regression |
| **S8** | wk 14 | Staging provision, restore drill, adapters | A, B, C, D | RB-12 pass with evidence |
| **S9** | wk 15 | Requirements baseline, final sweep, certification | A, B, C, D | **PRODUCTION READY** |
| **S10** | wk 16–17 | Store submissions; integrations live as credentials arrive | A, B, C, D | submissions lodged |
| **S11** | wk 18–19 | Consolidation and convergence | A, B, C, D | **COMPLETELY DONE** |

The serial constraint is real: every capability that needs new persistence
waits behind one backend path (`server/src/registry.ts`, the schema, the
migrations are single shared files). Sprints 1–3 are therefore backend-first
by design, and C works ahead against `packages/contract` schemas so it is
never idle waiting on B.

## Tasks

Full task detail — id, title, group, agents, per-task exit condition, status —
lives in `project-control/tracker/SPRINTS.json`. That file is canonical for
state; this section records the shape of each sprint and why it is ordered
as it is.

- **S0** makes every gate decidable: Postgres and secrets in CI (S0-A1), a
  defect tracker for RB-01/02 (S0-A2), strict-ratchet baselines (S0-A3), and
  D's artefact-format definition with a first evidence baseline (S0-D1).
- **S1–S3** clear BLK-013 in three slices (~40 + ~40 + ~35 capabilities):
  schema, RLS, seed, collections, then explicit-route money behaviours, with
  authz scopes (S2-B2) and channel reads (S3-B1). A closes the blocker in the
  registries (S3-A1); D writes endpoint tests as collections land and runs the
  RBAC lab per collection.
- **S4** is the R-10 sprint: the mock-to-API swap for 115 capabilities happens
  under D's behaviour-diff verification, alongside state completion
  (loading 222→435, error 182→435, empty 274→435) and promotion of the 7
  capabilities one rung below `PRODUCTION_READY`.
- **S5–S6** close PR-12, PR-10 and PR-14 in two parallel tracks plus a
  lifecycle sprint; D archives integrity evidence.
- **S7** flips the ratchets to zero-gates and closes a11y/security/perf
  findings — hardening happens before staging so staging certifies the final
  shape, not a draft.
- **S8** is the external-dependency sprint: staging, restore drill (RB-12),
  Capacitor pipeline, and adapters finalised at `EXTERNAL_DEPENDENCY`. What
  the user has not provisioned cannot block the code — it ships complete with
  mocked contracts and tested failure states.
- **S9** closes PR-15 (requirements baseline), runs the final sweep and
  generates the certification report.
- **S10–S11** are beyond production: store submissions, live integrations as
  credentials arrive, consolidation decisions, and the convergence of the
  status ladder.

## Handoffs and the failure points they prevent

1. **B → C (S1–S4):** C builds against contract schemas, never against live
   promises; wiring happens only after D's diff check. Prevents R-05 (shared-
   file contention) and R-10 (silent mock-swap behaviour change).
2. **A → all (S0):** no sprint claims progress against a gate that cannot
   decide. Prevents gate ceremony.
3. **D's veto:** every merge is re-verified by D; no group ships its own
   claim. Prevents R-11 (completion without evidence).
4. **External floor (S8–S10):** credentials and hosting — ZATCA, payments,
   Unifonic, WhatsApp, SES, OIDC, map tiles, the OBD bridge, managed
   Postgres — are user-provisioned. They set a floor the code cannot move;
   every task that touches them records status rather than blocking.

## Change control

The sprint schedule changes only here and in `SPRINTS.json`, together. A task
status change is a `SPRINTS.json` edit plus regeneration; a scope change is an
edit to both files with the reason recorded in the sprint's `focus`. If
reality diverges from this plan — a sprint slips, a gate stays red — the
divergence is recorded in `SPRINTS.json` (`status: blocked` plus a
`BLOCKERS.json` entry), not absorbed silently.
