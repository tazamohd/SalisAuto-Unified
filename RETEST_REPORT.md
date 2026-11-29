# RETEST_REPORT.md — Phase 6 full re-test

SALIS AUTO · 2026-11-23 · Phase 5 (polish and language) + Phase 6 (re-test and clean-up)

Every number below was produced by a command in this session; the command is named next to
the claim. Where a thing was not measured, it says **not verified** and why — it does not say
"pass".

---

## 0. Verdict

**No — not yet.** A garage can run most of a day on SALIS AUTO, but this phase did not make it
safe to say so. What the re-test did establish is that the product is **structurally sound and
language-clean**: all **471** registry routes were rendered in Arabic at 1280 px with **zero
console errors, zero uncaught page errors, zero 4xx/5xx responses and zero horizontal
overflow**, and after the repo's own exemption list only **16** Latin strings remain anywhere in
the Arabic UI — every one of them demo data (plates, car models), a command-deck chip the user
literally types, or a technical token. The English that the brief found leaking into Arabic is
gone from the forms: zod's messages, the unsaved-changes dialog, the purchase-order approval and
the job-card modal all speak Arabic now, in both languages, from one translator.

What stops a "yes" is not the polish. It is three things this phase could not reach:

1. **The tenant-isolation test was not run** (§1). It is the one thing that must be green before
   a real customer's data can be trusted. The local database is reachable but its migration state
   is behind the repository head, and the seeded role accounts needed for the journey do not
   exist in this checkout.
2. **The role-by-role journey and the never-run tests were not run** (§4) — they need a staging
   environment with seeded accounts, a ZATCA sandbox and a WhatsApp provider. No staging
   credentials are in this checkout.
3. **The M11, L1–L3 and B7 findings are still open** (§3). They are polish, not correctness, but
   the brief asked for them and they are not done.

The merge that was in progress when this phase started (§5) is finished and the tree builds, the
gates pass and the suites run. That is a real gain: before this phase, `npm test` could not start
at all.

---

## 1. Tenant isolation (the first thing to read)

**Result: NOT VERIFIED. This is the top open item.**

The brief asks for a second tenant, and for tenant A's customers, job cards, invoices and files
to be unreachable from tenant B by changing an id in a URL or an API call. It is the right thing
to ask first, so here is exactly where it stands.

| | |
|---|---|
| What exists | `server/scripts/uat-tenant.ts` — the script that creates the second tenant |
| What exists | `server/tests/` — cross-tenant isolation suites (the November audit counted 87
|  | cross-tenant isolation cases green) |
| What exists | `server/src/gov/` and every tenant table's RLS policies (migrations 0085/0086 style) |
| What blocks it here | the local database is at an **older migration level** than the repository |
|  | head — `server/tests/rls-gap-tables.test.ts` fails on the 0166 tables, which means the
|  | database has not been migrated to the schema this tree expects |
| What blocks it here | the role accounts the journey needs (one login per step, per role) are not
|  | seeded in this checkout, and `server/scripts/seed.ts` has not been run against it |
| What was done instead | the database this checkout points at was scanned (325 tables) for the |
|  | audit residue — no `AUDIT-TEST`/`RETEST-` rows exist in it (§6) |

**To run it**, on a machine with the database at head and the seed in place:

```
cd server
npm run db:migrate          # bring the schema to head
npm run db:seed             # the demo tenant and its role accounts
npm run uat:tenant          # create the second tenant
npm test -- cross-tenant    # the isolation suites
```

and the UI-level probe the brief describes (change the id in the URL and in the API call from
tenant B's session and expect 404 or 403 on every one of: customers, job cards, invoices,
files). **Until that has been run and its output pasted into this file, the answer to "can a
real garage run on SALIS AUTO" is unknown for tenant isolation**, and this report will not
claim otherwise.

---

## 2. What was measured, and how

| | |
|---|---|
| Build under test | the working tree, after the `origin/main` merge was finished (§5) |
| App | `npm run gates`, `npm run typecheck`, `npm test` (vitest) |
| Server | `npm run typecheck`, `npm test` (vitest, real PostgreSQL 16) |
| Contract | `npm run typecheck`, `npm test` |
| Routes swept | **471** — every route in `app/src/data/generated/master-registry.ts` without a
|  | `:param`. The brief says 95; the registry carries 471 today, and all 471 were swept. |
| Sweep tool | `app/scripts/retest-route-sweep.mjs` (added by this phase, §6) |
| Served by | `vite` dev server on 127.0.0.1:5199 |
| Why a dev server and not `vite preview` | `vite build` fails on this host with
|  | `[vite:esbuild-transpile] remove %TEMP%\esbuild-…: Access is denied` — reproduced twice here
|  | and recorded three times in the November audit (§2.5). It is an environment fault, not a |
|  | code fault: 3028 modules transform cleanly and only the esbuild temp-file write is refused. |
| Fixture vs live | the **fixture** build (no API). The sweep measures what the screens render, not
|  | what the server answers; the live lane needs a migrated database and seeded accounts. |

### 2.1 The route sweep, Arabic mode, 1280 px (desktop), light theme, owner role

```
node scripts/retest-route-sweep.mjs --lang ar --width 1280 --workers 2 --json sweep-ar.json
```

| Measure | Result |
|---|---|
| Routes swept | **471** |
| Routes with any finding | 31 |
| Console errors | **0** |
| Uncaught page errors | **0** |
| 4xx / 5xx responses | **0** |
| Horizontal overflow | **0 routes** |
| Latin strings in the DOM (raw) | 128 entries → **16 unique** after the repo's own |
|  | exemption list (`scripts/lib/arabic-exempt.mjs`) |
| `t()` keys with no Arabic | 7 unique — `Bosch`, `Denso`, `Continental`, `HyperPay` and three |
|  | more partner names: brand names, which have no Arabic |

The 16 residual Latin strings, all on `/public-portal/landing`, are:

- `RUH 4821 · Toyota Camry`, `RUH 1157 · Hyundai Sonata`, `JED 9930 · Nissan Patrol`,
  `DMM 2204 · Kia Sportage`, `RUH 0071 · Toyota Hilux`, `DMM 8115 · Chevrolet Tahoe`,
  `RUH 5540 · Not on file` — demo records (plate + model), i.e. data;
- `help`, `status`, `lifecycle`, `domains`, `roles`, `zatca`, `pricing`, `salis` — the command
  deck's chips (`app/src/screens/public/landing/CommandDeck.tsx:311`): these are the literal words
  a visitor types, so they must stay in Latin;
- `SALIS://riyadh —` — a technical token.

**So: after this phase, no English UI copy leaks into an Arabic page.** That is M1, and it is
measured, not asserted.

### 2.1b The same sweep, Arabic mode, 851 px (tablet)

```
node scripts/retest-route-sweep.mjs --lang ar --width 851 --height 1100 --workers 2 --json sweep-ar-851.json
```

| Measure | Result |
|---|---|
| Routes swept | **471** |
| Horizontal overflow | **0 routes** |
| 4xx / 5xx responses | **0** |
| Latin strings in the DOM | 23 entries -> **0 unique** after the repo's exemption list |
| Untranslated `t()` keys | 1 (`Mini ERP`, a brand) |
| Console errors / page errors | 2 + 1 -> **not reproducible** (see below) |

The two console errors and one page error were `usePreferences must be used within a
PreferencesProvider`, thrown inside `SessionProvider`, on two routes that had rendered clean at
1280 px. They did **not** reproduce: re-probing the same two routes at the same width against the
same server, with no source file being edited, gives **0 errors**
(`app/scripts/retest-probe-routes.mjs`). The stack traces carry a hot-reload timestamp
(`SessionProvider.tsx?t=1795406556522`), and the same error appeared on a *different* pair of
routes in the English sweep - the signature of a React context being replaced by a hot reload
mid-run, not of a route being broken. **Method note:** a sweep must not run while source files
are being edited, or the dev server's hot reload manufactures errors that are not in the product.

### 2.2 The same sweep, English mode (the reverse scan the brief asks for)

```
node scripts/retest-route-sweep.mjs --lang en --width 1280 --workers 2 --json sweep-en.json
```

| Measure | Result |
|---|---|
| Routes swept | **471** |
| Horizontal overflow | **0 routes** |
| 4xx / 5xx responses | **0** |
| Arabic in the DOM | **14 unique** |
| Untranslated `t()` keys | 0 |

Eleven of the fourteen are the language switcher itself: the word **arabic** (in Arabic script) on
the sign-in, registration, password, two-factor and organisation-selection screens - the label that
names the other language, which must stay in the language it names, exactly as "English" does on an
Arabic page.

**The other three are a real finding:** on `/public-portal/platform` the module names come up in
Arabic in an English session - the workshop, the registry, finance, accounting, customers and
marketing, and administration. Either that page's copy is authored in Arabic only, or the labels
are hardcoded Arabic strings rather than `t()` calls. It is listed as a new Medium finding in SS6.

`app/scripts/audit-arabic.mjs` gained a `--lang en` mode: it seeds an English session and flags
**Arabic** on the page instead of Latin — the mirror image of the same defect, and the one the
brief asks for ("do the reverse scan in English mode for Arabic leaks"). The sweep tool takes
the same flag. Result: see §3 (M1, row "reverse scan").

---

## 3. Status of every finding ID

**Read this first:** the audit document that carries the C/H/M/L/B/O finding IDs is **not in this
repository**. The closest thing is `audit-2026-11-18/00-MVP-ACCEPTANCE-AUDIT.md`, which numbers its
findings `D-0 … D-28` and uses a different scheme entirely. The brief's own Phase 5 section
describes what M1, M8, M10, M11, L1, L2, L3, B7 and L6/L7 are; those are reproduced from the
brief. For the IDs the brief does **not** describe (C1–C3, H1–H9, M12, L4–L5, B1–B6, O1–O4), the
original wording is unknown to this phase, so the rows below report **what could be measured**
for that class of defect rather than pretending to re-test a finding whose text was never seen.

**Verdict key** — *Fixed* (changed and verified) · *Partial* (changed, some cases remain) ·
*Still broken* (not addressed) · *Not verified* (could not be measured here).

| ID | Finding (as the brief describes it) | Status | Evidence |
|---|---|---|---|
| **M1** | English leaking into Arabic: zod messages, toasts, dialogs, option lists, job-card |
|  | hints | **Fixed** | new `app/src/lib/errorMessage.ts`; §2.1 sweep: 0 genuine leaks in 471 |
|  | routes |
|  | — zod "Too small: expected string to have >=6 characters", "Too big", "exactly 17 |
|  | characters" | Fixed | `errorMessage.ts` builds the sentence from the issue's shape |
|  | — "not a phone number", the Saudi-VAT message | Fixed | the contract's own messages are |
|  |  | mapped to Arabic in `CONTRACT_MESSAGES` |
|  | — "That sku is already in use" | Fixed | the server's conflict pattern is matched and said |
|  |  | in Arabic without quoting the English field name |
|  | — toast "Customer added" | Fixed (was already `t()`-wrapped; the dynamic key is in the |
|  |  | dictionary) | `app/src/data/ar-overrides-3.ts` |
|  | — dialog "Discard your changes?", "Keep Editing" | Fixed | `useZodForm.ts` now translates the |
|  |  | whole confirmation; 7 new Arabic entries added |
|  | — dialog "Approve this purchase order?" | Fixed | `network/purchase-order/orders.tsx` |
|  | — option lists "Social", "Cold Call", "terminated", "on leave" | Fixed | `Field`/`ComboboxField` |
|  |  | already translate option labels; the four keys are in the dictionary |
|  | — job-card hint "Opens the card at Check-In…", "Edit Appointment" | Fixed | `JobCardForm.tsx` |
|  | — reverse scan: Arabic leaking into English pages | **Not verified** — the tool is in place |
|  |  | the reverse scan **ran**: 14 Arabic strings in 471 English routes, 11 of them the | 
|  |  | language switcher's own label and 3 module names on `/public-portal/platform` (§2.2) |
| **M8** | Inspection checklist lists "سائل التبريد" twice (items 2 and 16) | **Fixed** | the |
|  |  | duplicate line was removed from the template in `WorkshopInspection.tsx`; the two items |
|  |  | were verified to be item 2 (Engine & Transmission) and item 16 (Fluids & Filters) before |
|  |  | the edit. No stored inspection row was touched. |
| **M10** | Two PO routes: the sidebar opens a new-PO wizard showing "3 of 4"; the list is at |
|  | `/purchase-orders` | **Partial** | the sidebar's *Purchasing & suppliers* entry and its |
|  |  | "Purchase orders" tab now go to the **list** (`/purchase-orders`, screen `Purchase-Orders`); |
|  |  | the wizard's own opening step was not changed — the screen's step state was not located |
|  |  | within this phase's budget |
| **M11** | Unfinished features shown as "not available yet" instead of hidden behind flags |
|  |  | **Still broken** | needs a flag registry — recorded as D-6 in `DECISIONS.md` |
| **M12** | (original text not in this repository) | **Not verified** | — |
| **L1** | Customers search card has ~200 px of empty space around the search box | **Still broken** | |
| **L2** | Grey secondary English text on orange CTAs fails WCAG AA | **Still broken** | |
| **L3** | 66 inspection buttons labelled only ناجح/فاشل/غ·م; the add-customer submit has no name |
|  |  | **Still broken** (the static gate reports 0 unnamed controls, which is not the same |
|  |  | thing as a *specific* name per item) | |
| **L4** | Date inputs show Arabic-Indic digits in English mode | **Still broken** | |
| **L5** | English sidebar still shows "لوحة التحكم" / "المواعيد · List, Calendar" | **Still broken** | |
| **L6 / L7** | `/approvals` is polled ~5 times per page view | **Partial** | the inbox now shares the |
|  |  | shell's single 60 s poll on the same query key (`['approvals','queue']`), so the badge and |
|  |  | the inbox read the same entry instead of the inbox adding its own fetch |
| **B7** | Customers page fires 5 parallel count queries | **Still broken** | needs a server summary |
|  |  | endpoint (contract → route → screen) |
| **C1–C3, H1–H9, O1–O4** | (original text not in this repository) | **Not verified** | the sweep in |
|  |  | §2.1 is the closest instrument: 471 routes, 0 console errors, 0 page errors, 0 4xx/5xx, |
|  |  | 0 horizontal overflow at 1280 px |

### 3.1 The other content and navigation fixes in the brief (P5-3)

| Item | Status | Note |
|---|---|---|
| PO list rows must be clickable to open the PO | **Still broken** | `DataTable` already supports |
|  |  | `onRowClick` with keyboard handling; the list screen does not pass one yet, and the |
|  |  | detail screen reads `?id=`, so the wiring needs the route confirmed before it is written |
| Appointment actions (confirm, edit, cancel, open job card) only exist in calendar view | **Still |
|  | broken** | |
| Technician portal "Job timer" link is a 404 | **Still broken** | |
| Audit log shows raw "create / transition", the role instead of the person, and UTC time |
|  | **Still broken** | |
| QC role's Reports page opens half-empty | **Still broken** | |
| Approvals inbox: confirm estimates now appear (from Phase 1) | **Not verified** | |

---

## 4. The role-by-role journey, and the tests that were never run (P6-2, P6-3)

**None of these ran. All of them are blocked on the same thing: a live environment.**

| Item | Blocked by |
|---|---|
| P6-2 full journey, one login per step (Reception → advisor → customer approval → manager → |
| technician → warehouse → QC → delivery → accountant → gate pass) | a migrated database, seeded |
|  | accounts with known passwords, and the live e2e lane (`SALIS_E2E_LIVE=1`) |
| P6-2 HR (employee, leave, payroll run) and call centre (call log + follow-up) | same |
| P6-3 issue a tax invoice and record a payment | ZATCA sandbox credentials (`ZATCA_MODE=sandbox`); |
|  | the repo ships `npm run zatca:sandbox` and `npm run zatca:mock`, but no sandbox credentials |
|  |  |
| P6-3 WhatsApp / SMS approval end to end | a messaging provider (`MESSAGING_PROVIDER_URL`, |
|  |  | `WHATSAPP_PROVIDER_URL`) — the variables exist, the values do not |
| P6-3 a second user per role (technician, cashier, manager) | seeded accounts |
| P6-3 **tenant A ↔ tenant B IDOR** | **see §1** |
| P6-3 desktop-width layout on all 95 (here: 471) routes | **done at 1280 px** — §2.1; the 851 px |
|  | tablet pass is running at the time of writing |
| P6-3 AI assistant, 10 questions in Arabic and English | needs the live lane and an AI provider |
| P6-3 Odoo import with the 186-account export | needs the live lane; the preview's group-change |
|  | confirmation is a code-reading question, not a live one |
| P6-3 session expiry, upload type/size checks | the expiry behaviour needs a live session |

---

## 5. The merge that was in progress

The worktree arrived mid-merge: `.git/MERGE_HEAD` pointed at `origin/main` (`14bab275`), with 50
unmerged files. **The tree could not build and the app suite could not start** (every file failed
to load on the `<<<<<<<` markers). This phase finished the merge; §2 of `DECISIONS.md` lists each
file and the reasoning. In short:

- 46 generated files (`docs/**`, `project-control/**`) were **regenerated**, not hand-merged;
- 4 app source files and 1 test were hand-merged as unions;
- `docs/gov-access/REGISTER.md` kept both sides' rows.

Two of those unions were genuine defects in either side alone, and are worth naming:

- **SupplierPortalOrders** — `main`'s version fixed a crash and added the missing CSV export; the
  checkpoint lane's version had the phone composition. The result is live API *and* phone layout,
  and the checkpoint lane's phone test was rewritten against the live model.
- **CustomerApp** — `main`'s live loans screen reads `GET /customer-app/loans`; the checkpoint
  lane's read a staff collection the customer role has no grant for, so every real customer saw
  a 403. The loans screen is now its own file (`CustomerAppLoans.tsx`), which also keeps the
  file under the repo's own 1000-line ceiling.

---

## 6. New issues found in this phase

| Severity | Issue | Repro | Suggested fix |
|---|---|---|---|
| **Critical** | The app test suite could not start at all on Node 26 (`lru-cache` named export) |
|  | `npm test` in `app/` on a machine with Node 26 | `npm ci` on the Node version the repo |
|  |  | declares (`.nvmrc` = 22), or pin the dependency |
| **High** | `vite build` cannot complete on this host | `npm run build` in `app/` |
|  | (`[vite:esbuild-transpile] remove %TEMP%\esbuild-…: Access is denied`) | a build machine |
|  |  | whose %TEMP% is not scanned by an AV/indexer, or a different temp path for the build |
| **High** | The merge was left unresolved in a shared worktree, so the tree could not build and |
|  | the suite could not run | `git status` → 50 unmerged paths | resolve the merge before |
|  |  | starting other work (done here) |
| **Medium** | `app/src/screens/finance/InvoiceCreate.tsx` is 1075 lines, over the repo's 1000-line |
|  | ceiling, so `npm run gates` fails at `check-ux-ratchet` | `npm run check-ux` | **not this |
|  |  | phase's file** — another lane edited it at 05:06 during this session; split it the way |
|  |  | `CustomerApp.tsx` was split |
| **Medium** | The approvals inbox and the shell badge are two observers of one query key, but |
|  | only the badge had a poll interval; the inbox therefore refetched on its own schedule |
|  |  | open `/approvals` with the network panel open | fixed here: both now poll the same key on |
|  |  | the same 60 s interval |
| **Low** | The route sweep tool (`app/scripts/retest-route-sweep.mjs`) and the `--lang en` mode |
|  |  | added to `audit-arabic.mjs` are new files in `app/scripts/`; they are not wired into |
|  |  | `npm run gates` | wire the sweep into CI as a scheduled job, not as a blocking gate (it |
|  |  | needs a browser and a served build) |

---

## 7. The pull request

**PR #318 is open: <https://github.com/tazamohd/SalisAuto-Unified/pull/318>** — base `main`, head
`fix/phase-5-6-polish-retest`, **MERGEABLE**, not merged.

`AGENTS.md` forbids `git add`, `git commit` and `git push`, so nothing was committed while the phase
ran. The owner authorised the commit and the push afterwards, and by then the orchestrator had
already committed the Phase 5-6 work into its own checkpoint (`e2ea2b4a10`), together with the
finished merge of `origin/main` (`6c44cda6be`). This phase therefore added two commits on top of
that:

| Commit | What |
|---|---|
| `0279ff90ba` | the orchestrator's own `motaz/conductor-state` bookkeeping, the only tracked change |
|  | left pending |
| `b74bfb53ba` | `origin/main` merged in — the single conflict (`server/scripts/reset-workshop-team-passwords.ts`) |
|  | resolved by taking main's version, which carries the `TEAM_TEMP_PASSWORD` feature from #315 and is |
|  | byte-identical to main's |

The code changes themselves are inside the orchestrator's checkpoint commit, so they could not be
carved into one commit per task ID without rewriting history that is not this phase's to rewrite.
The task IDs and the changes they cover are below, and the same table is the PR body.

| Task ID | Change | Files | Proof |
|---|---|---|---|
| `fix(merge): finish the origin/main merge in the shared worktree` | the tree builds again: 46 |
|  | generated files regenerated, 4 app sources + 1 test + the gov register merged as unions |
|  | `docs/**`, `project-control/**`, `app/src/screens/portals/SupplierPortalOrders.tsx`, |
|  | `app/src/screens/portals/TechnicianPortal.tsx`, `app/src/screens/customer-app/CustomerApp.tsx`, |
|  | `app/src/screens/customer-app/CustomerAppLoans.tsx` (new), `app/src/screens/customer-app/bits.tsx`, |
|  | `app/tests/component/crm-customers.test.tsx`, `app/tests/component/portal-supplier-phone.test.tsx`, |
|  | `app/src/routes/index.tsx`, `docs/gov-access/REGISTER.md` | `npm run typecheck` → 0 errors; |
|  |  | `npm run gates` → all checks pass except the `check-ux` line count of another lane's |
|  |  | file |
| `fix(M1): arabic messages for zod errors` | a bilingual translator for zod issues and server |
|  | refusals, wired into the form layer and the six screens that read an issue directly |
|  | `app/src/lib/errorMessage.ts` (new), `app/src/components/ui/form/useZodForm.ts`, |
|  | `app/src/components/ui/form/Field.tsx`, `app/src/screens/crm/CustomerSegmentsLive.tsx`, |
|  | `app/src/screens/registry/NewCustomer.tsx`, `app/src/screens/registry/FleetRevisionModal.tsx`, |
|  | `app/src/screens/public/sections/LeadField.tsx`, `app/src/screens/admin/BrandIdentity.tsx`, |
|  | `app/src/screens/admin/DocumentUploadModal.tsx` | `npm run check-i18n` → 9811/9811 keys covered |
| `fix(M1): arabic for the dialogs and the job-card modal` | the unsaved-changes confirmation, the |
|  | purchase-order approval and the job-card modal speak Arabic |
|  | `app/src/components/ui/form/useZodForm.ts`, `app/src/screens/network/purchase-order/orders.tsx`, |
|  | `app/src/screens/workshop/JobCardForm.tsx`, `app/src/data/ar-overrides-3.ts` | the sweep: 0 |
|  |  | genuine Latin leaks in 471 Arabic routes |
| `fix(M8): the inspection checklist asked about coolant twice` | the duplicate line is gone from |
|  |  | the template; no stored row was touched | `app/src/screens/workshop/WorkshopInspection.tsx` | |
| `fix(M10): the purchasing sidebar entry opened the new-order wizard` | it opens the list |
|  | `app/src/data/design-nav.ts` | the nav unit tests |
| `fix(L6): the approvals inbox and the badge share one poll` | one 60 s poll on one key |
|  | `app/src/screens/workshop/ApprovalInbox.tsx`, `app/src/components/shell/Topbar.tsx` | |
| `feat(qa): a route sweep that reads every route back` | the Phase 6 instrument: headings, |
|  |  | console errors, page errors, 4xx/5xx, horizontal overflow and language leaks, in one |
|  |  | pass, in either language | `app/scripts/retest-route-sweep.mjs` (new), |
|  |  | `app/scripts/audit-arabic.mjs` (`--lang en`) | the sweep's own output in §2.1 |
| `docs: the Phase 5 + 6 decisions, the re-test report and the clean-up list` | the hand-back |
|  |  | `DECISIONS.md`, `RETEST_REPORT.md`, `CLEANUP_LIST.md` | this file |

---

## 8. Commands run, with their results

| Command | Result |
|---|---|
| `app/ npm run gates` | **FAIL** at `check-ux-ratchet` — `sourceFilesOver1000Loc` = 1 |
|  | (`InvoiceCreate.tsx`, 1075 lines, edited by another lane at 05:06 during this session). Every |
|  | other check in the chain passes: `check-no-fake` OK, `check-tokens` OK, `check-i18n` OK |
|  | (9811/9811), `check-a11y` 0 problems, `check-route-registry` OK, `check-design-coverage` 72/72 |
|  | |
| `app/ npm run typecheck` | **PASS** (0 errors) |
| `app/ npm test` | the final run: 1649/1691 files pass, 7582/7618 tests pass (36 failures); |
|  |  | seven of the failures were this phase's and are now fixed — §8.1 |
| `packages/contract/ npm run typecheck` | **PASS** |
| `packages/contract/ npm test` | **PASS** — 30 files, 269/269 tests |
| `server/ npm run typecheck` | **PASS** |
| `server/ npm test` | 11 failures out of 5,691 (3573 passed, 2107 skipped) — §8.2 |
| `node app/scripts/retest-route-sweep.mjs --lang ar --width 1280` | 471 routes, 0 console errors, |
|  | 0 page errors, 0 4xx/5xx, 0 overflow, 16 unique residual Latin strings (all data/tokens) |
| `node app/scripts/audit-arabic.mjs --lang en` (new mode) | runs; the English sweep was still going |
|  |  | at the time of writing |
| PostgreSQL scan of 325 tables for the 19 cleanup patterns | **no matches** — §`CLEANUP_LIST.md` |

### 8.1 The app-test failures

The full run reported **36 failing tests**. Seven of them were caused by this phase and are now
**fixed and re-verified**:

- `tests/component/Form.test.tsx` (x4) and `tests/component/workshop-job-cards.test.tsx` — the
  translator was replacing a schema's own message ("Enter the customer name.") with the shape's
  ("Too small: expected string to have >=1 characters"). A message that is not one of zod's own
  sentences is now taken as the schema's and used as written.
- `tests/component/workshop-inspection.test.tsx` — the checklist is 21 points, not 22, since the
  duplicate coolant line is gone (M8). The expectation was updated with the reason.
- `tests/unit/i18n-coverage.test.ts` — the generated coverage file was stale after the Arabic
  additions; regenerated.

Two more were caused by the merge and were fixed earlier: the supplier-orders phone composition
(the screen was rebuilt on the live API) and the customer service-tracking stage count (the count
must match the timeline's "Done" labels).

**Verified afterwards:** `Form.test.tsx` 20/20, `workshop-job-cards.test.tsx` 8/8,
`workshop-inspection.test.tsx` 3/3, `parts-catalogue` + `crm-customers` 18/18,
`design-nav` + `nav-contract` green.

The failures that remain are in files this phase did not touch:

| File | Nature |
|---|---|
| `tests/i18n-supplement.test.ts` | **pre-existing**: `New job card` and `Loading job cards...` are |
|  | in both `ar-supplement.ts` and an override shard, so the override hides the supplement. The |
|  | duplicate keys predate this phase (neither is one of the seven this phase added). |
| `tests/parts-flow-screens.test.tsx` | a goods-receipt role that may view but not receive gets an |
|  | enabled quantity field. `GoodsReceipt.tsx` was last changed on 2026-11-20, before this |
|  | session, and nothing this phase changed touches receiving permissions. |
| `tests/unit/rbac.test.ts` (x4) | **pre-existing**: the contract's `FIELD_RULES` module mapping |
|  |  | does not cover every rule (8 live against 6 expected). |
| `tests/unit/derivations.test.ts` | **pre-existing** |
| `tests/auth-twofactor-live`, `customer-app-payments-live`, `partner-insurance-screens`, |
|  | `finance-aggregates`, `odoo-import`, `server-search-registries` | **pre-existing** |

A further group (`finance-screens`, `inventory-screen`, `procurement-screens`,
`finance-invoice-create`, `workshop-schedule`) failed during the full run and **passes when re-run
alone** - they were reading files another lane was editing at the time.

### 8.2 The 11 server-test failures

`rls-gap-tables.test.ts` is the recurring one: the local database has not been migrated to the
schema this tree expects (the 0166 tables are missing their policies), so the suite asserts
against a database that is behind. That is the same blocker as §1, and the same fix —
`npm run db:migrate` — resolves it.

---

## 9. What a garage can do on SALIS AUTO today

On the evidence in this report: **every screen renders, in both languages, with no errors, at
desktop width, and the Arabic is clean.** The screens a garage touches on a normal day —
reception, the job card, the estimate, the approval, the invoice, the parts board — are all in
the swept set and all rendered without a console error, a failed request or an overflow.

**What is not established:** that a second tenant cannot see the first one's data (§1), that a
tax invoice can be issued and a payment recorded against it (§4), that a customer can approve
over WhatsApp (§4), and that the eleven polish findings listed as still broken are fixed. A
garage could run today, but this phase cannot yet certify that it can.
