# DOC-01 — API extractor repair — Report

**Task:** DOC-01 — API extractor repair
**Model:** gpt-6-astra (per prompt; session executed by opencode on GLM)
**Date:** 2026-10-07
**Workspace:** `OneDrive\Desktop\SalisAuto-Unified`
**Base commit:** `e1b6f9889` (HEAD during the work; working tree also carries a concurrent DOC-03/DOC-09 session's changes, untouched by this task)
**Status:** COMPLETED (with dashboard infrastructure note)

---

## Dashboard note

`node project-control/documentation-repair/control.mjs start DOC-01 …` fails with
`Cannot find module` — `control.mjs` (and `tasks.json`/`audit/` copies referenced by
the README) were not committed to this repository; they exist only in the cloud
workspace per `VERIFICATION.md`. No `SALIS_DASHBOARD_URL`/`SALIS_DASHBOARD_TOKEN`
was set and nothing listens on `127.0.0.1:8787`. The user was asked how to proceed
and directed continuation ("BEST PRACTICE / CONTINUE"), waiving Step 0; no
dashboard state was fabricated. This matches the note in `reports/DOC-03.md`.
**Owning task:** dashboard infrastructure (control.mjs restoration) is outside
DOC-01's file scope.

---

## What D01 looked like at this HEAD

The audit (2026-10-06, commit `a4a8fe3d` — **not** an ancestor of HEAD) reported 97
phantom history endpoints and 109 omitted method/path pairs. At HEAD
`e1b6f9889`, commit `44830159d` ("Sprint 5") had already fixed the history
expansion to read `registerOne` call sites. Verified live: the extractor emitted
exactly `GET /api/v1/estimates/:id/history` and `GET /api/v1/jobs/:id/history`
and zero phantoms (`/api/v1/customers/:id/history` absent). The remaining D01
defects at HEAD, all fixed by this task:

1. **Auth submodules not scanned.** Only `auth/routes.ts` was enumerated;
   `auth/factor-routes.ts` (17 registration sites: `/auth/2fa*`,
   `/auth/biometric/*`, `/auth/sso/*`, `/admin/sso`) was invisible.
2. **Nested route packs not scanned.** `readdirSync(routesDir)` is flat;
   `routes/workshop-ops/*.ts` (21 registration sites across 8 files) was invisible.
3. **Second registry module invisible.** `registry-workshop-ops.ts` spreads 13
   collections onto `COLLECTIONS`; `extractCollections` parsed `registry.ts` only,
   so 66 uniform routes (bays, tyres, storage, loaners…) were undocumented while
   `registerCollectionRoutes` served them.
4. **Handler generics unmatched.** `app.get<{Querystring…}>('/crm/portal-messages')`
   and `app.put/delete<{Params…}>('/org-decisions/:key')` (3 routes) did not match
   the handler pattern.
5. **Non-history template paths silently dropped.** Any `${…}` path outside
   `history.ts` hit a bare `continue` — `customer-app.ts`'s
   `visibility(segment, module, entity)` helper (2 endpoints) vanished with no
   trace.
6. **No exclusion inventory.** Nothing recorded *why* an unserved source
   (`collections.ts`, the feature-flagged metrics plugin) was absent, so
   omissions were indistinguishable from deliberate exclusions.

## Files touched

| File | Action | Outcome |
|------|--------|---------|
| `tools/docs/lib/extract-api.mjs` | FIX | Recursive `routes/**/*.ts` walk + all `server/src/auth/*.ts` scanned; `extractCollections` parses every `registry*.ts` (dedup by key); handler regex steps over Fastify generics; generic helper-template expansion over literal call sites with parameter binding (module literals resolve); unresolvable templates become reasoned exclusions, never silent drops; new `extractRouteInventory()` returns endpoints + per-file site ledger + exclusions; `EXCLUDED_SOURCES` declares `collections.ts` (GENERATED shapes) and `observability/plugin.ts` (feature-flagged `/metrics`) with reasons; dynamic `(dynamic: …)` modules no longer leak into endpoint domains. |
| `tools/docs/lib/model.mjs` | FIX | Builds from `extractRouteInventory`; model exposes `routeInventory` (ledger + exclusions) for the parity check. |
| `tools/docs/tests/runtime-parity.test.mjs` | CREATE | Builds the real app via `buildApp` under tsx (`server/node_modules/tsx`, `--tsconfig server/tsconfig.json`), checks every documented endpoint with `app.hasRoute` (phantom direction) and parses `app.printRoutes()` for the reverse direction (omissions compared structurally because find-my-way prints union param nodes `:id\|:widgetKey`). Excludes HEAD/OPTIONS (framework echoes) and `GET /metrics` explicitly — and asserts `/metrics` is *absent* in the flag-off baseline (METRICS_TOKEN deleted, NODE_ENV=test). Skips with stated reasons when tsx or `server/.env` is missing; `SALIS_SKIP_RUNTIME_PARITY=1` escape hatch. Writes only to the OS temp dir. |
| `tools/docs/tests/matching.test.mjs` | EXTEND | 7 D01 regression tests against the real tree: registerOne-only history (incl. explicit phantom assertions), auth routes outside `auth/routes.ts` (2fa, biometric credentials, admin/sso + domain), nested packs + second registry module, handler generics, helper-template expansion with module resolution, `helperTemplateExpansions` unit test, exclusion-reason completeness. 22 tests total in the file, all passing. |
| `tools/docs/check.mjs` | EXTEND | New check #11 "route parity": fails on `route-site-unrepresented` (scanned file with sites contributing nothing) and `route-template-unresolved`; report block prints route files scanned, sites→endpoints, and every exclusion with its reason. Read-only — computes from the in-memory model, writes nothing. (Pre-existing regenerate-on-check behaviour unchanged; checker semantics are D11's scope.) |

## Acceptance criteria status

| Criterion | Status |
|-----------|--------|
| History routes only for `registerOne` call sites (jobs, estimates); phantom history endpoints gone | ✅ Verified at HEAD before the work (Sprint-5 commit `44830159d`) and locked by a regression test: exactly 2 history endpoints, `customers/:id/history` and `accounting/coa/:id/history` asserted absent |
| Auth submodule / route-helper routes extracted; omitted pairs represented or excluded with a reason | ✅ 71 previously omitted method/path pairs now documented (17 factor-routes, 21 workshop-ops explicit, 66−… registry-workshop-ops uniform routes, 3 generics, 2 catalogue templates); total 955→1026; remaining exclusions are exactly 2 declared sources with reasons (collections.ts GENERATED shapes; feature-flagged `/metrics`) |
| `runtime-parity.test.mjs` exists, builds the app (`buildApp` + `app.hasRoute`), excludes HEAD/OPTIONS and feature-flagged metrics explicitly | ✅ Created; **PASS** in this environment (app built, parity holds both directions, `/metrics` asserted absent under the flag-off baseline) |
| `matching.test.mjs` has regression cases for `registerOne` and auth routes outside `auth/routes.ts` | ✅ Both, plus packs/registry/generics/helper-template/exclusion cases |
| `check.mjs` gains a route-parity check that reports without silently mutating the checkout | ✅ Report-only parity check added (the check itself writes nothing) |
| No downstream Markdown regenerated or hand-edited | ✅ `generate.mjs`/`check.mjs` never executed by this task; `git status` scoped to this session shows only the five `tools/docs` files (the modified `docs/requirements/*.md` etc. in the tree belong to the concurrent DOC-03 session and were not touched) |

## Evidence (dated runs)

- Commit under test: `e1b6f9889` (working tree; DOC-01 delta = the five files above).
- `node --test "tools/docs/tests/*.test.mjs"` → **23 pass, 0 fail, 0 skipped**
  (22 in `matching.test.mjs`, 1 runtime-parity; 2026-10-07).
- Runtime parity detail: `buildApp` via tsx 4.23.12; every documented endpoint
  `hasRoute === true`; registered-minus-exclusions structurally ⊆ documented;
  `/metrics` absent with METRICS_TOKEN removed.
- In-memory model verification (`buildModel()`, no writes): 1026 endpoints
  (643 GENERATED / 383 EXPLICIT), 0 endpoints outside the capability map,
  111 route files scanned, 0 unrepresented files, 0 unresolved templates,
  2 reasoned exclusions.

## Notes for owning tasks

- **Dashboard infra:** `control.mjs`/`tasks.json` missing from the repo (see
  Dashboard note) — needs restoration by the program owner before lifecycle
  commands can run locally.
- **DOC-02:** untouched extractor families (security/relationships) remain.
- **D11 / checker semantics:** `check.mjs` still regenerates into the tree before
  comparing (the audit's snapshot caveat); DOC-01's addition is read-only, but the
  pre-existing behaviour is unchanged and still owned by D11.
- **DOC-17:** regeneration will now emit 1026 endpoints (from 955); the stale
  995/764/231 figures cited in the audit must not be reused.
- **CI owner (FILE_UPDATE_PLAN line 205):** `node --test tools/docs/tests/` with a
  bare directory argument fails on Node 26/Windows (directory treated as a module
  path); use the glob form `node --test "tools/docs/tests/*.test.mjs"`.
