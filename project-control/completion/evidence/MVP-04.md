# MVP-04 — Evidence: bundle, public-site and release-documentation checks

**Outcome: DONE for the five work items, with two verifications that this environment could not
complete.** The Arabic overrides now load as three parallel shards instead of one 794 kB chunk, the
static site's stale 37-module copy is 38 in both languages and its gate reports zero findings, the
garage directory says so when the map tiles cannot be reached, the documentation extractors read the
SQL-loop RLS and the real guard helpers (six false RLS findings and 75 false "unguarded" rows are
gone), and GAP-003, GAP-004, DEF-013, MVP-16 and the BLK-013 counts are corrected against the
current code. **Two things are not demonstrated here:** the four database-backed assertions that
pin GAP-004 could not be executed (the PostgreSQL relay went down mid-run — §5), and
`tools/docs/check.mjs` is still red on the **pre-existing** legacy-document backlog (1,338
problems: 1,274 unclassified documents in `docs/_WRITING`, 52 broken links and 12 unbalanced code
fences in that same tree) — the documentation-repair campaign owns it, and every check in this
task's scope reads **0** (§4.4).

**Release SHA.** The task started at `30d0c1681` ("fix(app): guard the generated nav and spec
files against curated loss"). **This is a shared working tree, and the tree moved underneath the
task** — the orchestrator landed the accumulated tree several times while the work was running,
so this work is committed in other people's commits, not in one of mine:

| Commit | What it carries from MVP-04 |
| --- | --- |
| `3bb4435306` "chore(staging): land multi-session working-tree snapshot" | the sharded Arabic dictionary (`app/src/data/ar-overrides-{1,2,3}.ts` + the loader) and the tile-error notice (`app/src/components/ui/GarageMap.tsx`) |
| `5cee2b7b63` "chore(staging): land PRIORITY-01 verification lane and multi-session working tree" | the documentation extractors and their fixtures, the canonical record updates (GAP-003/004, DEF-013, BLK-013, MVP-16, `VERIFIED_CLAIMS.md`), the gov-access register note, the new e2e spec |
| `6b7493a5ed` "fix(site): publish 38 permission modules, and reconcile #181 with #183 (#218)" | the static-site templates and the training-course counts (37 → 38) |
| `8c0c6f0046` "merge: bring origin/main into the 16-board port and renumber the opening-balance migration" | the three shards after that merge |

At the time of writing: branch `feature/port-16-boards` at `7be199e25`, `origin/main` at
`ddcfbdbf5`, and `origin/main` already contains the functional work (the shards, the site copy,
the extractors) through `56851bbf8` "Land the shared working tree's accumulated work (#222)".
**This agent staged, committed and pushed nothing during the work** — see §7 for what the owner's
final instruction changed.

**Environment.** Windows 11 Home (10.0.26300), PowerShell 5.1, Node v26.2.0, npm 12.0.2, an
OneDrive-synced shared worktree. **PostgreSQL was reachable only briefly:** the relay at
`localhost:55432` answered long enough for `npm run db:migrate` to apply the whole migration set
("migrations applied"; afterwards 296 public tables and 1,183 RLS policies) and then stopped
answering mid-suite (`Error: write CONNECTION_CLOSED localhost:55432`) and the port went dark —
Docker Desktop cannot start on this host ("Docker Desktop is unable to start"). The local
PostgreSQL on 5432 rejects this project's roles (`password authentication failed` for both
`salis_app` and `postgres`). **Every database-backed suite below is therefore stated as not run —
not as passed.**

**Fixture/live mode: fixture only.** No API server was started. The app's own mock repository
served the UI, the smoke ran against the production build served by `vite preview` on
`http://localhost:4173`, and the Arabic and e2e work ran in a browser against that same build.
No government, payment or provider endpoint was called by this task; no credential was created,
read or changed; no `.env` value was written.

**Recorded:** 2026-10-27.

---

## 1. The five work items

| # | Item | Outcome | Evidence |
| --- | --- | --- | --- |
| 1 | Reduce the Arabic overrides loading without losing a translation | **done** | §3.1 |
| 2 | Regenerate the static site against the current registry, in both languages | **done** | §3.2 |
| 3 | Capture failed external resources; give unavailable external content usable error handling | **done** | §3.3 |
| 4 | Teach the extractors the SQL-loop RLS and the real guard helpers; add 0114/0128 fixtures; classify deliberate self-service and webhook controls | **done** | §3.4 |
| 5 | Verify GAP-003/GAP-004, DEF-013, MVP-16 and the old backend-missing counts; update the canonical records | **done**, with one verification owed (§4.1, §6) | §4 |

---

## 2. Files changed by this task

**Application (Arabic dictionary, tile handling, tooling):**

- `app/src/data/ar-overrides.ts` — now the loader: three parallel dynamic imports, one merged
  record, no static re-export (a static re-export would fold the shards back into one chunk).
- `app/src/data/ar-overrides-1.ts`, `-2.ts`, `-3.ts` — the 8,817 keys, split at entry boundaries
  near the thirds of the old file. Verified key-for-key identical to the pre-split dictionary
  (§3.1).
- `app/src/providers/PreferencesProvider.tsx`, `app/src/screens/enterprise/GlobalizationLayer.tsx` —
  resolve the dictionary through `loadArOverrides()`.
- `app/src/data/ar-def013.test.ts`, `app/src/data/ar-coverage.test.ts`,
  `app/tests/i18n-supplement.test.ts`, `app/tests/helpers/render.tsx`,
  `app/tests/inventory-screen.test.tsx`, `app/tests/unit/registration-vocabulary.test.ts`,
  `app/tests/unit/notification-events.test.ts`, `app/tests/component/globalization-layer.test.tsx`,
  `app/tests/component/Form.test.tsx` — the tests that imported the merged record statically now
  await the loader.
- `app/scripts/check-i18n.mjs`, `app/scripts/check-verified-claims.mjs`,
  `app/scripts/lib/i18n-coverage.mjs`, `app/scripts/build-registry.mjs` — read the three shards.
- `app/scripts/check-bundle.mjs` — the `ar-overrides` allowance (760 kB) is **removed**; the
  mechanism stays for a genuinely exceptional chunk.
- `app/src/components/ui/GarageMap.tsx` — the tile-error notice.
- `app/src/data/ar-supplement.ts` — two new Arabic strings for that notice.
- `app/scripts/smoke.mjs` — external failures are captured with their exact URL and reported.
- `app/e2e/find-a-garage-tiles.spec.ts` — **new**: three specs (desktop + mobile, English +
  Arabic) that block the tile host and assert the notice, the exact failed URL shape and that the
  directory still works.

**Static site and its sources:**

- `sites/salisauto/config.mjs`, `blocks.mjs`, `mocks.mjs`, `page-info.mjs`, `page-more.mjs`,
  `page-product.mjs` — 37 → 38 in English and Arabic.
- `sites/salisauto/check.mjs` — the history comment no longer says "the registry now says 37".
- `docs/training/admin-course.md`, `manager-course.md`, `owner-ceo-course.md`,
  `assessment-bank.md` — the course and quiz counts, with the per-role grants corrected against
  the registry matrix (`impersonation` is the 38th module: owner 37 of 38, super admin 37 of 38,
  manager 35 of 38).

**Documentation tooling:**

- `tools/docs/lib/extract-security.mjs` — the wrapped-call RLS loop shape (0114, 0128), with the
  parsing split out into `parseSecuritySql` so a fixture can drive it.
- `tools/docs/lib/extract-api.mjs` — the real guard helpers, the collection registry split, the
  route-file walk, Fastify generic annotations, template routes, and the public-path list from
  `app.ts`.
- `tools/docs/generators/control.mjs` — the gap report's guard section, now three classified
  buckets instead of one "unguarded" list.
- `tools/docs/tests/matching.test.mjs` — the regression fixtures.

**Canonical records:** `project-control/mvp/MVP_GAPS.json`, `project-control/DEFECTS.json`,
`project-control/BLK013_SCOPE.md`, `MVP-16-OPEN-WORK.md`, `VERIFIED_CLAIMS.md`,
`docs/30_RELEASE_CERTIFICATION/V1_1_REPORT_2026-10-05.md`, `docs/gov-access/REGISTER.md`.

---

## 3. What was verified, and how

### 3.1 The Arabic overrides now load as three shards (W1)

**Before** (measured on this tree, `node scripts/check-bundle.mjs`): one chunk,
`ar-overrides-xch-6XDS.js`, **794.0 kB raw / 238.3 kB gzip**, against the 760 kB allowance the file
had been given — **over budget, the gate red**. The task brief recorded the same failure at
781.7 kB; the tree had grown since.

**After**: three chunks, each under the default 375 kB budget with **no allowance at all**:

| Chunk | raw | gzip |
| --- | --- | --- |
| `ar-overrides-1-CRQ9jsNt.js` | 274.7 kB | 85.0 kB |
| `ar-overrides-2-Du61afOC.js` | 289.9 kB | 86.9 kB |
| `ar-overrides-3-B4IeAjFR.js` | 229.5 kB | 69.3 kB |
| entry `index-ixYVheqz.js` | 281.5 kB | 76.4 kB |

`check-bundle: OK — entry index-ixYVheqz.js is 281.5 kB of 300 kB (76.4 kB gzip); 183 lazy chunks
all within budget.`

**No translation was lost, and no string was deleted.** The split was made mechanically and
verified key-for-key: 8,817 keys before, 8,817 after, identical set and identical values (the split
script compared both key sets and refused to write a shard that differed). The three shards load in
parallel (`Promise.all` inside `loadArOverrides()`), so there is no waterfall and no moment when a
partial dictionary can reach `t()`. The merge order with the other dictionaries is unchanged
(generated → supplement → overrides), so an override still wins.

**Arabic-first rendering is preserved.** The session still starts in Arabic
(`initialLanguage()`), and the language-switch check in the smoke run passed
(`ok language switch → RTL + Arabic`) — it awaits the dictionary chunk before asserting, which is
what the shard change could have broken.

### 3.2 The static site publishes 38 and regenerates idempotently (W2)

**The stale copy was in the templates, not in the HTML**: `sites/salisauto/{config,blocks,mocks,
page-info,page-more,page-product}.mjs` carried "thirty-seven"/"سبع وثلاثين"/"37 modules"/"٣٧ وحدة"
in prose, and the training courses under `docs/training/` carried the same figure. `project-control/
PERMISSION_REGISTRY.json` says `totals.modules = 38` — the 38th module is `impersonation` (OC-07
support impersonation) — and `VERIFIED_CLAIMS.md` §2 already said 38. The site had simply not been
rebuilt since that module landed, and its own gate caught it:

```
check: 46 problem(s) across 108 pages
  faq.html - publishes 37 permission modules; the registry says 38
  ... (45 more)
```

**After**: the templates and the courses publish 38 in English and Arabic, and the gate is clean:

```
check: 108 pages, structure, local references, the CSP hash and the published claims are consistent
```

**The per-role figures were corrected against the registry matrix, not guessed**: owner 37 of 38
(everything except `impersonation`), super admin 37 of 38 (`performance` is the one it cannot
reach), manager 35 of 38 (`aiadmin`, `superadmin` and `impersonation` are the three). The role
count stays at **fourteen**: the registry lists 15 roles, of which `test` is the all-access demo
account and not an operational role — `VERIFIED_CLAIMS.md` §2 says so, and nothing here changed it.

**Regeneration is idempotent**: the site was built twice and every generated file's SHA-256 was
compared — `IDENTICAL — regeneration is idempotent`.

### 3.3 The map tiles fail loudly, and failed external resources are reported (W3)

**The external content.** The garage directory's map is the page's only off-origin resource: Leaflet
over `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png` — the single `img-src` exception in the
Content-Security-Policy (`app/security-headers.mjs`). Behind a firewall or on a network that
blocks egress, every tile request fails and the map was a silent grey rectangle. `app/src/
components/ui/GarageMap.tsx` now listens for Leaflet's `tileerror` and raises a translated notice
over the map (cleared by the next successful `tileload`); the pins, the selection and the
directory itself keep working, because those are our own data.

**The exact failed resource URLs are now captured, not swallowed.** `app/scripts/smoke.mjs`
previously dropped every console error matching `isExternal()` with no record of what failed. It now
collects each off-origin failure with **its exact URL, the browser's error and the route that
asked for it**, and prints them after the walk; a **same-origin** request failure is never
classified as external — that is an application defect and fails the run. Nothing is suppressed
globally: `console.error` and `pageerror` from our own origin still fail the route.

**Evidence.** The fresh smoke run on the tree carrying this work was **green with zero external
failures** — this environment reached every host, tiles included:

```
All smoke checks passed — 441 registry routes.
```

**Evidence for the failure path** (which this environment did not produce on its own) is the new
e2e spec, which blocks the tile host deterministically and asserts the notice, the bilingual
wording and the failed URL shape:

```
ok 2 [desktop] › a blocked tile host raises the translated notice and names the URLs that failed
ok 1 [desktop] › the notice is translated when the session is Arabic
ok 3 [desktop] › an unreachable tile host does not stop the directory from listing garages
(mobile ran the same three) — 6 passed
```

The asserted URL shape is `https://{a|b|c}.tile.openstreetmap.org/{z}/{x}/{y}.png` — the exact
resource a blocked environment reports.

**`/public-portal/crm` was checked and needs nothing.** `app/src/screens/public/CRM.tsx` loads no
external resource at all (six feature cards and a section intro, no images, no fonts, no scripts);
it is static copy rendered from our own data, so there is no failed resource to capture on that
route.

### 3.4 The extractors read the real migrations and the real guards (W4)

**The six false RLS findings are gone.** `tenant-table-without-rls` read:

```
6 tenant-scoped table(s) have no RLS policy: brand_branch_details, brand_profiles,
branded_documents, organization_activities, organization_licences, organization_representatives
```

Those six tables *are* protected — by migrations 0114 and 0128, in the wrapped-call form:

```sql
FOREACH t IN ARRAY ARRAY['organization_activities','organization_licences','organization_representatives']
LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
```

The extractor read only the `tenant_tables text[] := ARRAY[…]` shape (0001) and plain
`ALTER TABLE` statements, so a table named inside a loop's array literal — with the ALTER built
through `format()` — was invisible to it. `parseSecuritySql` now parses that shape (and records the
policies the loop creates through `format`, with their real `USING` text). The result:

```
tenantScopedWithoutRls: []
rlsEnabled: 282, forced: 282
```

**The guard false positives are gone, and the detection is not weakened.** The gap report's §3
listed **75** authenticated endpoints as stating "no permission guard in the handler". Every one of
them was either guarded by a helper the parser did not know, or a deliberate surface. The parser now
reads the real helpers — `requireStaticPermission` (the shipped matrix, not the tenant's),
`requirePersona` (the portal personas), `requireImpersonationOperator`, the file-local guard
wrappers (`requireWrite` → `write`, `runVerification`, `mutate`, `archived`, `requireSubject`,
`requireCatalogueRead`), `requireStaff`/`refuseNonStaff`, the HMAC signature checks on the provider
webhooks, and the `PUBLIC_PATHS` list in `app.ts` (the webhooks are public and signature-verified,
not bearer-authenticated — the extractor called them authenticated before).

The same table now reads **18 rows, all classified, none unexplained**:

| Bucket | Count | What it is |
| --- | --- | --- |
| deliberate self-service | 8 | non-public routes of the auth plane: the caller's own profile, password, sessions, role switch |
| tenant- or session-scoped | 9 | shell reads narrowed by row-level security (`/organization`, the feature-flag read, the push-token devices) |
| scope refusal | 1 | `org-settings/effective` names its audience |
| impersonation-session | 1 | ending an impersonation from the banner — gated by the session token that names it |
| local guard helper | 1 | a gate whose module is not statically resolvable (`assertOwnBranch`) |
| **unexplained** | **0** | — |

A route with **no** gate the parser can find is still listed loudly in the first table, so a
genuinely missing guard still fails the report.

**The regression fixtures are in** `tools/docs/tests/matching.test.mjs`: the 0114/0128 loop shape
(parsed from fixture SQL, asserting covered + forced + the policy predicates), the 0046 shape that
must cover **nothing** (a FOREACH loop that only adds triggers), the plain `ALTER` shapes, the six
tables against the real migrations, and the guard shapes (`requireStaticPermission`, `principalOf
(request)`, a module lookup expression, `requirePersona` with and without a resolvable persona,
`requireImpersonationOperator`, the webhook HMAC check, the impersonated-session gate, the
self-service classification, the tenant-scoped classification) — plus the two provider webhooks
being read as public-and-signed.

```
node --test tools/docs/tests/matching.test.mjs tools/docs/tests/runtime-parity.test.mjs
→ tests 34, pass 34, fail 0
```

**The runtime-parity test also stopped failing.** It boots the real Fastify app and compares the
registered routes with the documented ones. It was red before this task — the extractor missed the
sibling collection registry (`registry-workshop-ops.ts`), the `routes/workshop-ops/` subdirectory,
`auth/factor-routes.ts`, Fastify generic annotations (`app.get<{ Querystring: … }>`), a route
registered in a loop over literal outcomes, and a template route inside a parameterised registrar.
It now matches exactly: `✔ documented API registry matches the routes Fastify registers` (1,423
endpoints).

**What did not change:** the parser still fails loudly when a source it depends on changes shape
(`publicAuthSurface()` throws if `PUBLIC_PATHS` or `PUBLIC_AUTH_PATHS` cannot be read), and the
RLS coverage is still derived from the migrations rather than asserted.

---

## 4. The canonical records (W5)

### 4.1 GAP-003 — CLOSED (verified)

`server/src/storage/media.ts` `safePath` asks `path.relative` whether getting from the root to the
resolved path climbs out of it (the shape GAP-002 gave `storage/documents.ts`); the old
`startsWith(\`${root}/\`)` prefix test is gone. **Verified here:** `server/tests/media-safe-path.test.ts`
— **8/8 passed** (a pure unit suite; the Windows flavour is exercised through `path.win32` on any
host, which was the half the original deferral asked for). Record updated with the fix, the
verification and the date; the original `detail` text is kept verbatim.

### 4.2 GAP-004 — CLOSED on file evidence; **the database-backed assertions are still owed**

The decision the record asked for has been taken and implemented: a customer role may hold a
matrix grant, so `self` reads the matrix and cannot write it. Migration
`server/drizzle/0127_rbac_matrix_self_read.sql` carries the change
(`ALTER POLICY r_self ON "rbac_matrix" USING (true) WITH CHECK ((SELECT app_scope()) <> 'self')`),
names GAP-004 in its header, and the pinning suite came with it:
`server/tests/rbac-matrix-enforcement.test.ts:598` — "the self scope reads the matrix but never
writes it (GAP-004, migration 0127)", four assertions (self reads its own org's cells; another
org's cells stay invisible; a self-scoped insert is refused; a self-scoped update is refused and
leaves the cell as it was).

**What ran:** the migration set applied cleanly on a local PostgreSQL (`npm run db:migrate` →
"migrations applied"; 296 public tables and 1,183 RLS policies afterwards) and
`npm run check-migrations` reports "OK — 140 migrations, journal and files in step, tip snapshot
0139_snapshot.json present". **What did not run:** the four assertions above — the database relay
went down mid-suite (`Error: write CONNECTION_CLOSED localhost:55432`). The record says so in the
same words; the run is still owed on a host with PostgreSQL (§6).

### 4.3 DEF-013 — still **open**, deliberately

The four (now eight) labels carry correct Arabic and are pinned by
`app/src/data/ar-def013.test.ts`. **Verified here:** that file passes (9 assertions), together with
`ar-coverage.test.ts` and `i18n-supplement.test.ts` — 18 assertions in all — and the served values
are unchanged after the shard split (`Welcome → «مرحبًا»`, `Decline → «رفض»`, `Job Title →
«المسمى الوظيفي»`, `Auto Financing → «تمويل السيارات»`, `Return → «إرجاع»`, `Est. Return →
«موعد العودة المتوقع»`, `Check In → «إيداع»`, `Check Out → «إخراج»`). The record's evidence field
carries today's verification.

**The defect stays open.** Its `closeWhen` names an **Arabic-speaking owner representative's
review**, recorded on `docs/27_TESTING_VALIDATION/UAT/DEF-013-ARABIC-REVIEW.md` — that sheet is
still unsigned, and the three wording questions it carries (`Credit`, `Issued`, `Keys Returned`) are
still unanswered. **Nothing in this task signs on the owner's behalf, and no test result is offered
as a review.**

### 4.4 The release-documentation checks

`node tools/docs/check.mjs` — the checks in this task's scope read **0**:

| Check | Before | After |
| --- | --- | --- |
| `generated-docs-stale` | 147 generated files differed | **0** (regenerated and committed) |
| `tenant-table-without-rls` | 6 tables | **0** |
| `endpoint-not-in-capability-map` | 7 endpoints | **0** |
| `stale-count-in-authored-doc` | 1 (a dated report quoting a stale denominator) | **0** |

The authored report `docs/30_RELEASE_CERTIFICATION/V1_1_REPORT_2026-10-05.md` was a dated snapshot
whose denominator had moved (435 → 441 registered screens). It now states the figure as of its own
date and points at the registry as the authority for today, rather than being rewritten to a number
it never measured.

**The check is still red — on work that is not this task's.** 1,338 problems remain: **1,274**
`legacy-doc-unclassified` (the `docs/_WRITING` tree has no disposition rule in
`tools/docs/lib/migration.mjs`), **52** `broken-link` and **12** `unbalanced-code-fence`, all
inside that same legacy tree. This is the **documentation-repair campaign's** backlog
(`project-control/documentation-repair/tasks.json`: DOC-04 … DOC-17), not something MVP-04 should
silence. Two of those tasks touch this task's area and were **not** closed by it:
**DOC-02 "Schema/security extractor repair"** stays **QUEUED** — MVP-04 covered the RLS shape and
the guard recognition that DOC-02's finding names, but DOC-02 also owns the schema/relationship
extractors, which this task did not touch.

### 4.5 MVP-16 and the old backend-missing counts

`MVP-16-OPEN-WORK.md` was re-checked against the current code and stays accurate, with one dated
addition: **§3.3's claim that PostgreSQL is down is still true, and the window is narrow** — the
relay answered long enough for the migrations to apply, then dropped mid-suite and the port went
dark, so the server suite still cannot complete here and the release-gate consequence (RB-01/RB-02
undecided) still stands. The record now says that in the same terms.

**The old backend-missing counts were corrected.** `project-control/BLK013_SCOPE.md` still said
"**3** capabilities left out of the 128 this doc originally scoped" and quoted
`BLOCKERS.json … inventoryCount: 3`. The live registry says otherwise: `STATUS.json` reports
`noBackend: 0` and `mockOnly: 0` across 441 capabilities, `BLOCKERS.json` holds no open blocker,
and each of the three "dead ends" has since been wired onto a collection that exists
(`workflowBuilder`, `emergingTechnologies`, `nextGenTechnologies` — `server/src/registry.ts:3396,
:3315, :3338`), with the registry agreeing (`D-WorkflowBuilder`, `F-202`, `F-203` are
`DATA_BACKED`, no `NO_BACKEND` flag). The document now carries that dated correction; the
2026-10-14 analysis stays as the history it is.

---

## 5. Commands run, with results

| Command | Result |
| --- | --- |
| `app: npm run build` | exit 0 |
| `app: node scripts/check-bundle.mjs` | **OK** — entry 281.5 kB / 300 kB; 183 lazy chunks within budget; the 760 kB allowance is gone |
| `app: npm run gates` | exit 0 (registry, expand-assertions, no-fake, tokens, ux, i18n, a11y, headers, permissions, icons, native, store) |
| `app: npm run typecheck` | exit 0 |
| `app: npm test` | **300 files, 5,942 passed, 1 expected fail** |
| `app: node scripts/smoke.mjs` (fresh, tree carrying this work) | **exit 0 — "All smoke checks passed — 441 registry routes"**, zero external failures |
| `app: npx playwright test e2e/find-a-garage-tiles.spec.ts` | **6 passed** (desktop + mobile) |
| `sites/salisauto: node build.mjs && node build-resources.mjs` | 108 pages written; regeneration **idempotent** (SHA-256 comparison across two builds) |
| `sites/salisauto: node check.mjs` | **zero findings** across 108 pages |
| `node tools/docs/generate.mjs` | 150 files written, settled after one pass |
| `node tools/docs/check.mjs` | 1,338 problems — **all** in the legacy-document backlog; every check in this task's scope reads **0** |
| `node --test tools/docs/tests/matching.test.mjs tools/docs/tests/runtime-parity.test.mjs` | **34 passed, 0 failed** |
| `server: npm run typecheck` | exit 0 |
| `server: npm run check-migrations` | **OK — 140 migrations, journal and files in step, tip snapshot 0139_snapshot.json present** |
| `server: npm run db:migrate` | "migrations applied" (296 public tables, 1,183 RLS policies afterwards) |
| `server: npx vitest run tests/media-safe-path.test.ts` | **8 passed** (GAP-003) |
| `server: npx vitest run tests/rbac-matrix-enforcement.test.ts` | **not run** — `Error: write CONNECTION_CLOSED localhost:55432` (the relay died mid-suite) |
| `packages/contract: npm run typecheck` / `npm test` | exit 0 / **22 passed** |
| `app: npx vitest run src/data/ar-def013.test.ts src/data/ar-coverage.test.ts tests/i18n-supplement.test.ts` | **18 passed** (DEF-013 values, the orphan ratchet, the supplement rule) |
| `app: node project-control/mvp/scripts/build-capability-matrix.mjs` | ledger regenerated against the corrected registry (1,426 endpoints) |
| `node project-control/mvp/scripts/build-journey-manifest.mjs` | regenerated |

**A later smoke run is red — on another lane's work, not this task's.** The shared tree advanced
after the green run above: the registry grew from 441 to 466 routes as the `feature/port-16-boards`
lane added screens, and the smoke now fails on **its** routes (`/parts-catalogue`,
`/client-portal-approvals`, `/accounting/configuration*`, `/supplier-bill-detail`,
`/purchase-order-detail`, `/accounting/configuration/import-odoo`) and on tablet touch-target
sizes in its new signature UI. **None of MVP-04's routes is in that failure list**
(`/find-a-garage` and `/public-portal/*` are not). The 35 uncommitted files in the tree belong to
that lane and were left untouched.

### 5.1 Two gates are red on the shared tree, and neither is MVP-04's

The tree moved twice more after the checks above, so the gates were re-run against the tree as it
stands now (`HEAD` = `7be199e25` plus the lane's snapshot `d053cc6aad`). Two are red. Both were
traced to a specific commit with a measurement, not to a guess.

| Gate | At MVP-04's snapshot | Now | Attribution (measured) |
| --- | --- | --- | --- |
| **entry chunk ≤ 300 kB** (`check-bundle`) | 281.5 kB — **OK** | **345.1 kB — over budget** | The `feature/port-16-boards` lane's signature canvas is imported **statically** (`app/src/components/ui/SignaturePad.tsx:5`, `app/src/components/ui/form/SignatureField.tsx:5`) and therefore lands in the entry chunk: the built `index-wq-Po6Ta.js` contains the `signature-canvas` module. MVP-04's own change is not in that chunk's growth — the Arabic shards are still three lazy chunks (297.8 / 323.7 / 361.6 kB, each under the 375 kB budget) and the `ar-overrides` allowance is still gone. |
| **Arabic orphan ratchet ≤ 1550** (`ar-coverage.test.ts`) | 1,588 orphans by the same measurement (the suite's own count was under the baseline and the suite passed in the 19:29 run) | **1,607 — over the baseline** | The translation landing in `7be199e25` added ~2,380 override keys (8,820 → 11,197). The orphan count moved from 1,588 to 1,650 **by the same measurement** across that commit — the shard split itself did not move it (identical at `3bb4435306` and `5cee2b7b63`), and the suite was green in the 19:29 run. |

Neither gate was weakened to make it pass: no budget was widened and no ratchet was raised, because
the honest reading of both is *"another lane's change grew this, and it needs that lane's
attention"* — the lazy import for the canvas, and the translation keys whose sources have not
landed yet. **MVP-04's own gates are green**: the 781.7 kB-versus-760 kB failure is resolved with
no allowance at all, `sites/salisauto/check.mjs` reports zero findings, and the documentation
checks in this task's scope read zero.


---

## 6. External action still needed

1. **Run the server suite on a host with PostgreSQL** — `cd server && npm test`. This is owed for
   GAP-004's four assertions (`server/tests/rbac-matrix-enforcement.test.ts:598`) and for every
   other DB-backed suite in this repository. The migration set itself is proven to apply
   (§5); the assertions are not run.
2. **The owner representative's Arabic review** for DEF-013
   (`docs/27_TESTING_VALIDATION/UAT/DEF-013-ARABIC-REVIEW.md`), including the three wording
   questions on it. A human, not a test.
3. **The documentation-repair campaign's legacy backlog** (1,338 findings; DOC-04 … DOC-17), which
   keeps `tools/docs/check.mjs` red independently of this task.

## 7. New gaps found by this task

1. **`tools/docs/check.mjs` is red on `main` for reasons unrelated to the extractors** — the
   `docs/_WRITING` tree has no disposition rules at all. Recorded here so it is not mistaken for
   MVP-04's work, and so the next task does not "fix" it by deleting the rules.
2. **The extractor silently under-counted the API surface** until the runtime-parity test caught
   it (148 endpoints across five different registration shapes). The gate exists and now passes;
   the lesson is that a *missing* route is invisible in the totals, which is why the parity test
   boots the real app.
3. **The shared working tree was mutated underneath this task** — twice: once with conflict
   markers in 197 files (a concurrent merge), and once with a commit that swept this work into
   another lane's commit. No file was lost, but the release SHA of this work is **not** a single
   commit of mine, and any future task in this tree should expect the same (§2).
4. **The database relay on this host is unreliable** — it accepted the whole migration set and then
   dropped mid-suite. Every database-backed claim in this repository is therefore conditional on
   the host, which is worth a runbook rather than a footnote.
5. **Two gates are red in the shared tree because of another lane's commits** (§5.1): the entry
   chunk at 345.1 kB against a 300 kB budget (the new signature canvas is statically imported into
   the entry), and the Arabic orphan ratchet at 1,607 against a 1,550 baseline (a translation
   landing added ~2,380 keys, 62 of which have no source yet). Both are that lane's to fix — a
   lazy import and either the missing sources or a deliberate ratchet review. **They were not
   silenced here**: no budget was widened and no baseline was raised.

## 8. Next eligible task

**The documentation-repair campaign, starting with DOC-02** ("Schema/security extractor repair",
QUEUED, depends on DOC-01 which is DONE): MVP-04 covered the RLS-shape and guard-recognition half
of its finding, and DOC-02 still owns the schema and relationship extractors plus
`tools/docs/lib/model.mjs` and the check's remaining rules. After that, the legacy-document
disposition backlog (DOC-04 … DOC-17) is what keeps `docs:check` red.

**Nothing in this task needs an owner decision to continue**, except the two human items in §6 —
the Arabic review and a host with PostgreSQL for the server suite.

**Two gates belong to the `feature/port-16-boards` lane and are red in the shared tree** (§5.1): the
entry chunk (345.1 kB against 300 kB — the signature canvas is statically imported into the entry)
and the Arabic orphan ratchet (1,607 against 1,550 — a translation landing whose keys have no
sources yet). They are the next thing that lane should look at; the fix for the first is a lazy
import, and for the second either the missing sources or a deliberate ratchet review. **No budget
was widened and no ratchet was raised to make either pass.**
