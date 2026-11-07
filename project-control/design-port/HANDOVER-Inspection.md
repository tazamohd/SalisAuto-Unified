# Handover — Inspection, and the state of the pilot

Task-specific handover. Read this, then `project-control/design-port/PLAN.md` (the live plan) and
`WAVE-0.md` (the wave's rails). You should not need the conversation that produced any of them.

- **Branch**: `claude/design-implementation-69zk0o` (PR #232). Start from its tip.
- **Next screen**: `Inspection`, canvas `x=6080`.
- **Ledger**: 3 of 72 ported and swept, 69 owed. `COVERAGE.json` agrees; do not hand-edit it.

---

## 1. Two decisions are waiting on the owner, not on work

These are at the top because they are not findings to rediscover — they are questions already asked,
with the narrowest fix named for each, deliberately not implemented. Both came out of `drizzle/0146`.

**(a) A technician who declines a job can take it straight back.** `0146` makes a released job card
visible to the technician who released it, which is the mechanism that lets the clearing write happen
at all. `POST /jobs/:id/assign` therefore reaches that card: `jobcards` for `technician` is `ve`,
which is exactly what the route requires (`server/src/routes/workshop.ts:199`), and the per-garage
role gate is inert unless `workshop.expectedDurationRoles` is configured (`roleMayAssign`,
`server/src/routes/expected-duration.ts:70`). So *reject with a reason → assign to self → accept own
offer* is reachable with no manager involved, and the history reads "offered by Khalid to Khalid,
accepted" on top of a decline.

This is record integrity, not privilege escalation, and it is the **same question** MVP-10 §5.4
already has open for `POST /jobs/:id/assignment/answer` — where the technician who raised a change
request can answer it themselves, reachable today without `0146`. One owner decision closes both
routes. If the answer is to forbid it, the narrowest shape is to refuse a self-assignment in
`POST /jobs/:id/assign` when the resolved technician's `user_id` is the caller **and** the caller's
scope is `own` or `assigned` — which leaves a manager who is also a technician alone. Recorded in
`project-control/completion/evidence/MVP-10.md` §5.4 and §10.3, and in the `0146` header.

**(b) `updated_by` is not scope-stamped, so `0146`'s closure argument holds per scope, not per
user.** Someone who touched an unassigned job card as an advisor, front-desk clerk or manager and is
later moved to `technician` keeps read and write on the cards still carrying their id — same org,
same branch, cards they personally handled, so nothing new is disclosed, but it is outside the
induction. Fixtures are the same shape: `server/scripts/seed.ts:304` and `scripts/uat-tenant.ts:536`
stamp one system id on every demo card and none is assigned, harmless only because that id is not a
login. Closure independent of scope history needs the release to own its own column — `released_by`,
written only by `/assignment/respond` — and the clause keyed on that instead. That is a second
migration and nobody blocked on it.

---

## 2. The RLS finding, which is the expensive part

MVP-10 §5.1: a technician declining an assignment got **403**, because clearing
`job_cards.assigned_tech_id` was refused `42501 new row violates row-level security policy "r_own"`.
Fixed by `server/drizzle/0146_job_cards_release_clause.sql`. Carry these forward, because each one
cost a round and two of them contradict what the repository previously recorded.

**The mechanism is the `FOR ALL` declaration, not a "re-check".** For a policy declared `FOR ALL`,
PostgreSQL applies the **USING** expression to the new row of an UPDATE as well as to the existing
one, and reports the refusal as *"new row violates row-level security policy"*. That is why the
error named the very clause `0116` had just widened, and why the fix looked as though it had landed.
Measured, on the live schema, before writing anything:

```
real USING, WITH CHECK (true)   ->  ERROR  new row violates ... "r_own"
USING (true), real WITH CHECK   ->  UPDATE 1
```

Each of the other four restrictive policies (`r_branch`, `r_self`, `r_external`,
`r_external_delete`) was dropped in turn against the failing write; none was the refuser. A
`RETURNING` theory was also tested and is wrong — the plain UPDATE fails identically.

**MVP-10 §10.2's recommended fix is a dead end. Do not rebuild it.** The per-command split — a
SELECT policy keeping unassigned work invisible plus an UPDATE policy whose WITH CHECK admits the
NULL — was written out in full and measured. It fails one step further along: an UPDATE needs read
access to the row it writes, so the SELECT policy is applied to the **new** row and refuses it with
*"new row violates row-level security policy `r_own_select`"*. **No arrangement of per-command
policies lets a narrow-scope caller produce a row that its own read policy hides.** §10.2 has been
corrected in place with the measurement rather than left to mislead the next reader. The
`SECURITY DEFINER` alternative was not needed either, and `0121`'s own header records this
repository's preference against a definer function and scope elevation on the request path.

**What landed** is one clause, in *both* halves of a single `FOR ALL` policy:

```sql
OR (assigned_tech_id IS NULL AND updated_by = (SELECT app_user()))
```

An unassigned card belongs, for reading and writing, to whoever last touched it; the release route
already sets `updated_by` in the same UPDATE. Stating the same rule in both halves is the point —
asymmetric halves are what let `0116`'s mistake survive thirty migrations.

**Only one route can write a NULL at all**, which is what bounds the set of rows the clause can ever
admit. The generic `PATCH /jobs/:id` cannot: `jobCardUpdate` is `jobCardCreate.partial()`
(`packages/contract/src/entities/jobCard.ts:144`) and `assignedTechId` is `ulid.optional()` with no
`.nullable()` (`:131`). `0116` recorded this; it was re-verified for `0146` because the clause turns
a NULL into *read* access, so who may write one stopped being incidental.

**The safety case is asserted, not argued.** Five regressions in
`server/tests/job-assignment-response.test.ts` (file is 24/24): the released card still reachable by
its releaser; 404 for a second technician on both the read and the grab; 404 on a card never held;
and the unclaimed release refused `42501` as direct SQL under an own-scope context, because no route
can send that statement (every write path sets `updated_by`). The `it.fails` marker on "returns the
job to the unassigned pool in the same transaction" is gone; with `0146` removed that test fails 403
again, so the pass is attributable to the migration and not to the environment.

---

## 3. Two traps in the server suite that each read as a code regression

**A superuser `DATABASE_URL` silently bypasses RLS.** Run the suite with the bootstrap superuser as
`DATABASE_URL` and ~41 cross-tenant isolation assertions get **200 where they expect 404** — it
reads exactly like a regression from whatever you just changed. `DATABASE_URL` must be the
non-superuser app role; the superuser belongs only in `DATABASE_ADMIN_URL`. PLAN.md §9.5 already says
so and this session still walked into it and briefly mis-reported two failures as pre-existing. Any
suite named `isolation`, `tenant` or `scope` failing wholesale is this.

```
cd server && \
  DATABASE_URL=postgres://salis_app:salis_app@127.0.0.1:5432/salis_test \
  DATABASE_ADMIN_URL=postgres://salis:salis@127.0.0.1:5432/salis_test \
  JWT_SECRET=<any> npm test
```
There is no `server/.env` in this worktree, only `.env.example`, and AGENTS.md forbids creating one —
pass them as environment variables. `JWT_SECRET` is required or every suite fails in `buildApp`.
`npx tsx scripts/migrate.ts` with the same variables migrates a fresh database.

**The harness uses a fixed database name, so two suite runs destroy each other.** A second `npm test`
while one is running produces `database "salis_auto_test" does not exist`, `relation "job_cards" does
not exist` and `ECONNRESET` in both. Never run a targeted file against the same Postgres while a full
run is in flight; a separate database does not help.

Also: the full suite is **~80 minutes** (294 files, serial, each resetting the schema). If you edit a
test file while it is running, that run's evidence is worthless — restart it rather than reporting it.

---

## 4. Where the design port actually is

**Done, swept, and in `PORTED.json`**: `JobCards`, `JobCardDetail`, `CheckIn`. Coverage 3/72, ledger
69. The pilot's remaining five:

| Screen | Canvas name | Why it matters |
|---|---|---|
| **Inspection** | `Inspection` (`x=6080`) | **Take this first.** The only screen with tablet boards (`Inspection.Tablet`, `Inspection.Tablet.Dark` — 6 boards), so it is the one that proves P3's `tablet:` variant. Nothing else in the pilot exercises it. |
| Main / Dashboard | `Main` + `Dashboard.Mobile` | The canvas calls the dashboard `Main`; the registry calls it `Dashboard`. Alias needed (below). |
| Estimate | `Estimate` | |
| QualityCheck | `QualityCheck` | |
| Delivery | `Delivery` | |

**Register `Inspection` in both alias maps before you start**, or the coverage gate will not resolve
it and will report the screen as unported after you have ported it:

- `app/scripts/check-design-coverage.mjs` — `REGISTRY_ALIAS`, canvas name → registry name
- `app/scripts/build-registry.mjs` — `CANVAS_NAME`, registry name → canvas name

Both maps already carry `CheckIn ↔ WorkshopCheckIn` and `Dashboard ↔ Main`; add
`Inspection ↔ WorkshopInspection` (or whatever the screen is actually called) in the same commit as
the screen, then `npm run registry`. This gap is why six of the pilot's eight screens were
unresolvable before; it was a gate defect, not a porting one.

---

## 5. Two shared-layer bugs, generalised

Both were in the layer handed to this lane, not in the ported screens, and both are the kind that
pass every gate.

**A Tailwind utility can compile to nothing, silently.** `tailwind.config.js` nests the brand colour
as `colors.salis.bright`, so the utility is `salis-bright` — **not** `salis-blue-bright`. Nine sites
used the latter across `Sidebar.tsx`, `Toast.tsx` and `MobileShell.tsx`, six of them focus
indicators, and Tailwind emitted no rule and no warning for any of them. Fixed in `7d7c769`.
**Verify any new utility against the built CSS, not the source**: `npm run build`, then grep
`dist/assets/*.css` for the class. A `grep` of `src/` only proves you typed it.

**The icon registry renames some lucide icons.** `Icon name="Ellipsis"` renders nothing, because the
registry keys lucide's `Ellipsis` as `MoreHorizontal`. `app/tests/unit/icon-registry.test.ts` catches
this; run it after adding any icon.

---

## 6. Before you finish anything

From `app/`: `npm run gates && npm run typecheck && npm test` (13 gate links; `check-bundle` is
**not** among them). From `server/` and `packages/contract/`: `npm run typecheck && npm test` — and
`npm install` is needed in **all three** packages. With `packages/contract/node_modules` missing, the
server typecheck reports **756 errors**, 103 of them `TS2307: Cannot find module 'zod'`; it looks
like a broken codebase and is entirely the missing install.

A migration additionally needs `npm run db:snapshot` then `npm run check-migrations`, in that order,
and `salis-db-guard` review before it is committed. `0146` is the latest; take your range from your
brief.

Never raise a ratchet. `project-control/BASELINE.json` is not to be edited at all.
`COVERAGE.json` moves only via `npm run check-design-coverage -- --update`.
`sourceFilesOver1000Loc` is 0 and must stay 0 — `JobCardDetail` was split into
`job-card-detail-parts.tsx` rather than raising it, and `Inspection` is likely to need the same.
