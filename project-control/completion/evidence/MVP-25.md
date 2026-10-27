# MVP-25 — Evidence: safe deployment, migration and rollback demonstrated

**Outcome: done — with the staging-half of the demonstration executed on a locally owned throwaway environment rather than the staging VPS, which no agent can reach (DEF-091 CI dead, DEF-092 staging secrets truncated), and with two real release-blocking defects found and resolved/filed on the way (§6).** The four procedures (cutover/deploy, schema compatibility, application rollback, recovery decision) are written, mechanised, versioned in this repository, owned by named roles, and **rehearsed end-to-end with representative money and stock writes: `verdict: passed`**. The destructive action (database restore) is demonstrated as a *rehearsal decision on a throwaway database* only; in production it remains the repository owner's **[H]** decision and nothing here supplies or simulates it.

**Release SHA: `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4`** (`HEAD` at the passing run — the "previous release" of the rehearsed pair and the base the new release's 3 migrations sit on; the rehearsal's `record.json` pins it). **No commit was made by this task** — every change was left in the working tree for the orchestrator, which landed a mid-session snapshot (`3bb443530`, "land multi-session working-tree snapshot") containing earlier states of this task's files; the working tree still carries the final versions on top, and the diff between them is exactly the fixes §6 describes. (Same mid-session-`main`-movement pattern MVP-09 §"Release SHA" recorded.)

**Environment:** Windows 11 (win32), PowerShell 5.1, Node v26.2.0, npm 12.0.2, git 2.56.0.windows.2, Git Bash 5.3.15 (for the shell scripts). **Databases:** the configured `server/.env` cluster (`localhost:55432`) came and went with other lanes' sessions mid-task and was never written to; the passing rehearsal ran `--self-hosted` against a throwaway **PostgreSQL 16.14** the script started, owned and stopped itself, and the full server test suite ran against a second throwaway 16.14 on `127.0.0.1:55499`. Docker Desktop cannot start on this machine (its WSL disk points at an absent `D:` — same as MVP-09 recorded), so the VPS-shaped half (`docker compose`, image tags) is verified by inspection + `bash -n` + argument-refusal runs, not by execution — stated plainly in §4.

**Mode: fixture/live.** No government, payment or external endpoint was contacted. ZATCA stayed `off`; the rehearsal's payments are `method: 'Cash'` rows in a throwaway database.

**Recorded 2026-10-27, ~05:45 +0300.**

---

## 1. Prerequisites — checked against the tree, not the queue order

| Prerequisite | What the tree holds | Conclusion |
|---|---|---|
| **MVP-07** | No `project-control/completion/evidence/MVP-07.md`, and no file anywhere in `project-control/` or `docs/` describes an MVP-07 scope (searched). | **No evidence.** Recorded, not assumed away (same finding as MVP-09 §2.1). |
| **MVP-09** | `MVP-09.md` exists: **done**, migrations 0137/0138 + adversarial suites, run against a real PostgreSQL. Its FK migrations are half of this rehearsal's release range. | **Met.** |
| **MVP-24** | No `MVP-24.md`; no file in the repository mentions MVP-24 (searched `*.md`, `*.json`). | **No evidence.** Recorded. |

MVP-25 proceeded because none of its work depends on what MVP-07/MVP-24 might have delivered: it builds on the deploy path (MVP-02's `deploy/staging/`), the guarded migrator and the reference-integrity migrations (both present and evidenced).

## 2. What was built (contract → server → UI not applicable: no schema, contract or screen change)

| File | What it is |
|---|---|
| `server/scripts/check-schema-compat.mjs` (+ `check-schema-compat.d.mts`) | The schema-compatibility procedure, mechanised: the additive/incompatible verdict over exactly the migrations a release adds, between two `server/` checkouts. Breaking = drops/renames/type-narrowing/`SET NOT NULL`/`NOT NULL` without default; constraints and indexes are "noted". Exit 0/1, `--json`. |
| `server/tests/schema-compat.test.ts` | 10 unit tests, no database: the verdict vocabulary, incl. the shapes 0137–0139 actually use and the "a migration that prevents a truncation is not a truncation" lesson. |
| `server/scripts/deploy-rehearsal.ts` (+ `ops:deploy-rehearsal` npm script) | The rehearsal: five phases (§4) on a name-gated throwaway database (`mvp25_rehearsal*`), previous release from a real git worktree, writes through the real HTTP API, guarded migrator, broken-migration scenario, application rollback, owner-shaped restore, `record.json` + transcript + logs + backups under `server/var/deploy-rehearsal/<stamp>/`. `--self-hosted` starts/owns/stops its own PostgreSQL 16. |
| `deploy/staging/rollback.sh` | The guarded application rollback on the VPS: refuses without `--reason`, without a target image, when the target **is** the running image, and without schema-compatibility evidence (`--prev-server-dir` runs the scanner, or `--assume-additive` cites the rehearsal record). Writes `ROLLBACK_LOG` (JSON lines), rewrites `DEPLOYED_REVISION` so a stale `mark-verified.sh` refuses. **Never touches the database.** `--dry-run`. |
| `deploy/staging/mark-verified.sh` (3-line change) | Also records `PREVIOUS_REVISION` when rotating, so `rollback.sh --to previous` can name the revision it restores. |
| `docs/29_OPERATIONS_DEVOPS/DEPLOY_ROLLBACK_REHEARSAL.md` | The four procedures + the recovery decision tree (symptom → action → authority → money/stock outcome), ownership table, the rehearsal protocol and the 2026-10-27 run. |
| `docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md` §9.2/§9.3, `BACKUP_RESTORE_DRILL.md` §8, `deploy/staging/README.md` §6, `RUNBOOK_INDEX.md` §1.1 | Minimal edits: pointer to the mechanised verification, and the restore-command correction (§6.2). |
| `server/drizzle/meta/_journal.json` | `when` of the three **unreleased** entries 0137/0138/0139 raised above 0136's future-dated value (§6.1). No SQL changed. |
| `project-control/DEFECTS.json` | DEF-094 filed (§6.1). |
| `docs/gov-access/REGISTER.md` | MVP-25 checked line (§8). |

## 3. Acceptance criteria — evidence

**"Failed deploy does not silently lose money/stock."** Phase D of the passing run (`server/var/deploy-rehearsal/20261027T012908756Z/`): a release whose migration fails mid-flight was **refused** (guarded migrator exit ≠ 0, the restore command printed), the journal was **unchanged** (140 = 140), the API serving through the failure was **unaffected** (`/ready` stayed green — deploy.sh's "the api was NOT restarted" contract), and the money/stock totals were **identical to the byte** (`payments=5/250750 halalas, movements=3, partOnHand=151` before and after). The pre-migration backup also exists for that failed deploy (it is taken before anything is migrated).

**"Rollback/recovery is demonstrated, versioned and owned."** Demonstrated: application rollback kept the serving previous release with **0 payments lost** (phase E first half); the destructive recovery reproduced the backup point exactly — totals matched phase A (`payments=3/164500`, movements=1, partOnHand=145), journal back at 137, and the **counted** loss was exactly the 2 post-backup payments (46 000 + 40 250 = **86 250 halalas**), with the previous tree re-verifying the restored database (`pending none`, journal complete, RLS forced, isolation clean) and the restored service serving `INV-2026-0143` as paid while the post-backup `INV-2026-0144` is gone. Versioned: every procedure is a tracked file (`rollback.sh`, the scanner, the rehearsal, the doc); the VPS side keeps `ROLLBACK_LOG`, `DEPLOYED_REVISION`, `VERIFIED_REVISION`, `PREVIOUS_REVISION`. Owned: the doc's §6 ownership table; the restore is the repository owner's **[H]** decision, and the rehearsal's own restore is labelled a rehearsal decision on a throwaway database.

**"Destructive actions require their actual authorization."** `rollback.sh` refuses to run the compatibility gamble without cited evidence and **cannot** restore the database at all; the rehearsal's restore carries an explicit `authorized` string naming itself a rehearsal decision and stating a production restore requires the owner **[H]**; the runbook/drill restore procedures now name the authority. No owner signature was invented anywhere in this task.

## 4. The rehearsed pair and the run

Previous release: git worktree of `211a37cf` (journal tip **0136**, 137 entries). New release: this working tree (tip **0139**; the range is MVP-09's 0137+0138 and another lane's 0139). Static compatibility verdict over that range: **additive** (`check-schema-compat.mjs` exit 0; 47 constraints/indexes noted, 0 breaking). Phases: A prev-release deploy + writes (`INV-2026-0143` paid 34 500); B guarded migrate (backup sha256 `1a094c63…`) + new-API writes (`INV-2026-0144` paid 46 000); **C — the §9.2 question answered with a process: the previous release's API booted on the migrated schema, read both releases' invoices, and booked `INV-2026-0145` paid 40 250 itself**; D broken migration contained; E rollback + restore as in §3. Final guard: no `Rehearsal %` rows in any other database on the cluster. **`verdict: passed`, exit 0.** Record: `server/var/deploy-rehearsal/20261027T012908756Z/record.json`.

What was **not** executed and why, plainly: the staging VPS path (`deploy.sh`'s docker build/start, `mark-verified.sh`, `rollback.sh`'s docker branch) — no VPS is reachable from an agent, CI is dead (DEF-091) and the staging database secrets are malformed (DEF-092). Those scripts are verified by `bash -n` (all three), by `rollback.sh`'s argument refusals firing (missing `--reason` → exit 1; bad `--to` → exit 1), and by code inspection against the compose file they drive. Running them once on the real VPS is the operator action listed in §7.

## 5. Commands run and results

| Command | Result |
|---|---|
| `npm run check-migrations` (server) | OK — 140 migrations, tip snapshot 0139, generate reports no changes (before and after the journal fix) |
| `node scripts/check-schema-compat.mjs <prev> .` (server) | **additive** — range 0137, 0138, 0139; 47 noted, 0 breaking; exit 0 |
| `npm run ops:deploy-rehearsal -- --self-hosted` (server) | **passed** (transcript §4); two earlier runs failed while the defects of §6 were being found — their records kept alongside |
| `npx vitest run tests/schema-compat.test.ts` (server) | 10 passed |
| `npm run typecheck` (server) | exit 0 for this task's files; **one pre-existing error remains in another lane's untracked `tests/obd-live-bridge.test.ts`** (`liveObdBridge` not exported — already recorded as E-03 in the MVP-30 pack; not mine to fix) |
| `npm test` (server, throwaway PG16.14) | **297 files, 4883 passed, 1 expected fail, 1 skipped** — includes the migrated-to-0139 schema rebuilt from the journal |
| `npm run typecheck` + `npm test` (packages/contract) | exit 0; 22 passed |
| `npm run gates` (app) | exit 0 (golden paths 23/23, a11y/bundle/i18n/headers/store all clean) |
| `npm run typecheck` (app) | exit 0 |
| `npm test` (app) | 300 files, 5942 passed, 1 expected fail |
| `bash -n` on `rollback.sh`, `mark-verified.sh`, `deploy.sh` (Git Bash) | all exit 0 |
| `rollback.sh` refusals (Git Bash, no docker) | missing `--reason` → refused; bad `--to` → refused (both exit 1, correct messages) |

## 6. Real defects the rehearsal found (this is what rehearsals are for)

1. **The release could not ship: drizzle would have skipped 0137–0139.** `0136`'s journal `when` is future-dated (2026-11-25); drizzle applies only entries newer than the newest applied, so on any database already at 0136 the three new migrations report `pending none` and fail verification (137 vs 140) — loudly, but terminally. **Fixed in-tree** by raising the three *unreleased* entries' `when` above 0136 (metadata only; no SQL; `check-migrations` green before and after; the full server suite then rebuilt fresh databases through the raised chain). Four **committed** historical pairs (0020>0021, 0089>0090, 0090>0091, 0095>0096) were deliberately not rewritten. Filed as **DEF-094** with the one-line check to run before authoring any migration.
2. **The documented restore command fails on exactly the scenario it exists for.** `pg_restore --clean` over the live database cannot drop `users_org_id_key` because 0138's new FKs (absent from the older dump) depend on it — the rehearsal's first restore attempt failed there. **Corrected** in `GO_LIVE_RUNBOOK.md` §9.3, `BACKUP_RESTORE_DRILL.md` §8 and the rehearsal (restore into a **recreated** database, which is what the drill itself always did into scratch); the passing run's phase E is the corrected form.

## 7. External actions still needed (owner/operator, in unlocking order)

1. **[H]** Re-set the staging secrets (DEF-092) and file the GitHub Support ticket (DEF-091) so the workflow path — and with it a `mark-verified.sh`/`rollback.sh` execution on the real VPS — becomes possible; then run one workflow deploy and one `rollback.sh --dry-run` there, attaching the VPS output beside this evidence.
2. **[D]** Decide DEF-094's permanent gate: regularise the four committed non-monotonic journal pairs (their authors) or accept the verification backstop, then add the monotonicity check to `check-migrations`.
3. **[H]** The owner decision path for a production restore (runbook §9.3) remains exactly as it was — nothing here signs it.

## 8. Government-access register

Line appended to `docs/gov-access/REGISTER.md`: **MVP-25 checked, 2026-10-27 — none found, checked** (no authority or payment endpoint reachable from the new tooling; ZATCA stayed `off`; the restore-past-a-cleared-document rule is restated in the procedure).

## 9. New gaps and next eligible task

- The VPS-shaped half is inspection-verified, not executed (§4) — closed by action 1 above.
- `server/tests/obd-live-bridge.test.ts` (another lane, untracked) still fails server `typecheck` — pre-existing, recorded, untouched.
- The rehearsal currently cleans up after itself but keeps its record dirs and backups in `server/var/` (gitignored): nothing prunes old ones yet — the backup-retention gap already owned by `BACKUP_RESTORE_DRILL.md` §7.
- **Next eligible task:** not asserted by this lane (queue order is not completion). MVP-30's execution pack is on the tree from another lane and is the natural consumer of this rehearsal record; MVP-07 and MVP-24 still have no evidence on the tree.
