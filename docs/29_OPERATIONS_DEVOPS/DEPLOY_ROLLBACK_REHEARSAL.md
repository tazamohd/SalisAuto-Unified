**Status:** OPERATIONAL PROCEDURE + REHEARSAL · **Prepared:** 2026-10-27 · **Task:** MVP-25 (master C051) · **Rehearsed:** 2026-10-27, `verdict: passed` (§5) · **Owner of the destructive action:** the repository owner **[H]** — no agent may take it

# Deployment, migration, rollback and recovery — the staging procedure set

This is the four procedures MVP-25 asked for, each already mechanised in this
repository, and the rehearsal that proves them with representative writes. The
production cutover forms and go/no-go live in
[`GO_LIVE_RUNBOOK.md`](GO_LIVE_RUNBOOK.md) and
[`CUTOVER_EXECUTION_PACK.md`](../30_RELEASE_CERTIFICATION/CUTOVER_EXECUTION_PACK.md);
nothing here authorises a production action.

| # | Procedure | Mechanised by | Rehearsed by |
|---|---|---|---|
| 1 | Cutover / deploy (staging shape) | `deploy/staging/deploy.sh` + `.github/workflows/deploy-api-staging.yml` (guarded migrator first, build+start second, external verification third, `mark-verified.sh` last) | rehearsal phases A–B |
| 2 | Schema compatibility (can the old code run on the new schema?) | `server/scripts/check-schema-compat.mjs` (static, per release range) + `deploy/staging/rollback.sh` refuses to roll back without its verdict | static verdict + phase C (live boot of the previous code on the migrated schema) |
| 3 | Application rollback | `deploy/staging/rollback.sh` (guarded, logged) + `mark-verified.sh` keeping `:verified` / `:previous` | phase E, first half |
| 4 | Recovery decision + the destructive restore | §4 decision tree below; the restore itself is `BACKUP_RESTORE_DRILL.md` §8's mechanism, gated on the owner **[H]** | phase E, second half |

Run the rehearsal any time the deploy path or a migration range changes:

```bash
cd server && npm run ops:deploy-rehearsal -- --self-hosted   # throwaway PostgreSQL 16
```

---

## 1. Cutover / deploy (staging shape)

The staging deploy is already ordered so a failure cannot half-apply (README
[`deploy/staging/README.md`](../../deploy/staging/README.md) §"Migrations are
not run by the api container"):

1. **Migrate first, guarded** — `deploy.sh` runs `npm run db:migrate:deploy`
   (`server/scripts/deploy-migrate.ts`): advisory lock so two deploys cannot
   interleave, a `pg_dump` backup **always** (validated with `pg_restore
   --list`), the migrations as the owner, then verification (journal complete,
   every tenant table still `FORCE ROW LEVEL SECURITY`, the application role
   reads zero cross-tenant rows). Any failure stops the deploy **before the
   api is touched**.
2. **Build and start second** — `docker compose up -d --build --wait`; the
   deploy fails loudly if `/ready` never turns green.
3. **Verify from outside third** — the workflow's HTTPS checks (`/ready` +
   a login that must get the structured `401`).
4. **Only then does the image become the rollback baseline** —
   `mark-verified.sh` promotes `salis-api:verified` (and rotates the old one to
   `:previous`, recording `PREVIOUS_REVISION`). A deploy that came up healthy
   but failed verification never reaches this step, so a re-run can never
   overwrite the last known-good image.

**What the rehearsal added (2026-10-27).** The pre-migrate backup is taken
before anything else, so even a deploy that fails at the migration leaves the
money and stock exactly as they were, plus a backup on disk — phase D proved
both properties with live totals.

**Known trap the rehearsal caught (fix applied).** Drizzle applies only
journal entries whose `when` timestamp exceeds the newest one recorded in the
database. `0136_customer_part_warranties` carries a future-dated `when`
(2026-11-25), so 0137–0139 (dated 2026-10-25) could never apply to a database
already at 0136 — the deploy would fail verification with *137 rows vs the
committed 140*, loudly but confusingly. The three entries' `when` values were
raised above 0136's (they were unreleased, untracked files; the SQL is
untouched). Four committed historical pairs (0020>0021, 0089>0090,
0090>0091, 0095>0096) have the same shape and were **not** rewritten — any
new migration dated before the tip's timestamp will be skipped the same way;
the post-migration verification is the backstop that catches it. Check with:

```bash
node -e "const j=require('./server/drizzle/meta/_journal.json');let bad=0;
for(let i=1;i<j.entries.length;i++)if(j.entries[i].when<=j.entries[i-1].when){bad++;
console.log(j.entries[i-1].tag,'>',j.entries[i].tag)}console.log('violations:',bad)"
```

## 2. Schema compatibility — the question an application rollback depends on

`GO_LIVE_RUNBOOK.md` §9.2: an API rollback is "safe only when the previous
code works against the current schema… verify it in the rehearsal, not during
the incident." The verification has two halves:

**Static, before the release** — the range verdict over exactly the
migrations this release adds:

```bash
cd server && node scripts/check-schema-compat.mjs <prevServerDir> .
```

`<prevServerDir>` is a checkout of the release being deployed *over* (the
previous verified revision). The scanner flags every statement that removes,
renames or narrows what older code reads or writes (`DROP TABLE/COLUMN`,
`TRUNCATE`, `RENAME`, `ALTER … TYPE`, `SET NOT NULL`, `ADD COLUMN NOT NULL`
without a default); constraints and indexes are "noted" (they accept everything
consistent the older code already wrote — the shape 0137/0138 use, `NOT VALID`
by design). Verdicts: **additive** → an application rollback needs no restore;
**incompatible** → rollback goes through the database-restore path and the
owner **[H]**. Exit 0/1, `--json` for tooling. Unit-tested in
`server/tests/schema-compat.test.ts`; the range pair for this tree
(0136 → 0139) reads **additive**.

**Live, in the rehearsal** — phase C boots the *previous* release's actual API
process against the migrated database and requires it to read the rows both
releases wrote **and** to book one more paid invoice of its own. Reading alone
would miss write-path breakage; writing alone would miss read-path breakage.

## 3. Application rollback (staging)

```bash
bash /opt/salis/staging/src/deploy/staging/rollback.sh \
  --reason "symptom, and the check that failed" \
  --to verified            # or: previous, when verified itself is the bad one
```

`rollback.sh` re-tags the chosen rollback image and restarts the api with
`--no-build --wait`, and refuses when:

- no `--reason` is given (an unaudited rollback is not run);
- the target tag does not exist, or `--to previous` is asked for without a
  `:verified` to anchor the chain;
- the api is already running the target image ("rolling back" onto the broken
  image would change nothing and look like success);
- no schema-compatibility evidence exists: pass `--prev-server-dir <dir>` (a
  checkout of the target revision; the scanner runs against the deployed tree
  and must say **additive**) or `--assume-additive "<rehearsal or drill record
  that proved it>"`. Without one of the two it will not proceed.

It appends one JSON line to `/opt/salis/staging/ROLLBACK_LOG` (when, from, to,
image id, reason, compat evidence, operator) and rewrites `DEPLOYED_REVISION`
so a stale `mark-verified.sh` run refuses instead of promoting an image that is
no longer serving. `--dry-run` checks everything and touches nothing.

**It never touches the database.** If the compatibility verdict is
incompatible, it says so and points at §4's restore path — which is the owner's
decision, not a script's.

## 4. Recovery decision tree

Decide fast, decide once, record the row in `ROLLBACK_LOG` (or the cutover log
§4.4 of the execution pack) either way. The incident commander calls the
rollback component; **the repository owner approves any restore that loses
accepted writes** **[H]**.

| Symptom after a deploy | Action | Authority | Money/stock outcome (as rehearsed) |
|---|---|---|---|
| Deploy failed at/before the migration (`deploy.sh` exited; api never restarted) | **Nothing to roll back** — the old api kept serving. Read the backup path from the log; fix forward. | deploy operator | unchanged, proven by totals (phase D) |
| Migration applied, new api unhealthy (`/ready` never green, verification failed) | Application rollback (§3). Static verdict **additive** required — the rehearsal's phase C is what makes it safe. | deploy operator | unchanged; every write kept (phase E, first half: payments lost 0) |
| New api healthy, then found bad (wrong behaviour, not data loss) | Same as above: rollback app, fix forward. The forward-only migrations stay. | incident commander | writes up to now kept |
| Data is wrong / money or stock corrupted / cross-tenant exposure suspected | **Not a rollback first.** Stop writers (compose down api), preserve the pre-migrate backup, follow `security-breach-response.md` if isolation is suspected. Then the restore decision below. | owner **[H]** | see below |
| Restore decided (schema incompatible, or corruption the forward fix cannot answer) | The §8 mechanism, **into a recreated database** (see the correction below), then boot the **previous** revision and re-verify **from the previous tree** | owner **[H]** — every write after the backup is lost, counted first | exactly the backup point: rehearsed as 2 payments / 86 250 halalas given up, phase-A totals exact |

**Correction to `BACKUP_RESTORE_DRILL.md` §8 / runbook §9.3, found by the
rehearsal.** `pg_restore --clean --if-exists …` **over the live database
fails** when the release added objects that depend on older ones (0138's
foreign keys depend on `users_org_id_key`; the older dump does not contain
them, so `--clean` cannot drop what they depend on). The working form — what
the drill itself has always done into its scratch database — is:

```bash
# api stopped first; connection parameters from PG* env, never flags
psql … -c 'drop database "<db>" with (force); create database "<db>"'   # or terminate + drop + create
"$PG_BIN/pg_restore" --exit-on-error --single-transaction \
  --dbname=<database> "$DEPLOY_BACKUP_DIR/<db>-pre-migrate-<timestamp>.dump"
```

After the restore: start the **previous** revision's api, confirm `/ready`,
then run the guarded migrator **from the previous tree** (`db:migrate:deploy`:
it must report `pending none`, journal complete, RLS forced, isolation clean —
phase E did exactly this) before reopening to users.

## 5. The rehearsal — protocol and the 2026-10-27 run

`server/scripts/deploy-rehearsal.ts` (`npm run ops:deploy-rehearsal`), record
in `server/var/deploy-rehearsal/<stamp>/record.json`:

- **Never touches a real database.** Its own database (default
  `mvp25_rehearsal`, name-gated), on either the configured cluster or — with
  `--self-hosted` — a throwaway PostgreSQL 16 it starts, owns and stops
  itself. It refuses `NODE_ENV=production`, refuses one role for owner and
  app, and asserts at the end that no `Rehearsal %` rows exist in any other
  database on the cluster.
- **Real code, real writes.** The previous release is a git worktree of
  `--prev-sha` (default `HEAD`) with its own `npm ci`; the new release is the
  working tree. Representative writes are the ones a bookkeeper recognises: a
  customer, an invoice issued and **paid in full**, a stock receipt.
- Phases A–E as summarised in §1–§4's table; every phase's outcome is a field
  of `record.json`, and the verdict is `passed` only when every guard held.

**2026-10-27 run** (`20261027T012908756Z`, previous release
`211a37cfea2e99df2ae6a17c6b76c044d44e8aa4` at 0136, new release this tree at
0139, throwaway cluster 16.14):

| Phase | Outcome |
|---|---|
| A | previous release: 137 migrations, invoice `INV-2026-0143` paid 34 500 halalas, stock +3; snapshot `payments=3/164500` |
| B | guarded migrator applied 0137+0138+0139 with backup `1a094c63…`, new api wrote `INV-2026-0144` paid 46 000 halalas, stock +3 |
| C | **previous code on the new schema**: served both releases' invoices and booked `INV-2026-0145` paid 40 250 halalas |
| D | broken migration **refused**, restore hint printed, journal unchanged, serving api unaffected, money/stock totals unchanged |
| E | application rollback: payments lost **0**; authorised restore (rehearsal decision) reproduced phase A exactly, gave up **2 payments / 86 250 halalas** (the counted post-backup writes), previous tree re-verified, service restored |
| — | static compatibility 0136→0139 **additive**; no rehearsal rows in any other database; **verdict: passed** |

The run is reproducible evidence, not a one-off claim: the same command on any
machine with git, node ≥ 22, npm and a PostgreSQL 16 install reruns it.

## 6. Ownership

| Action | Owner |
|---|---|
| Running a staging deploy (`deploy.sh` / the workflow) | deploy operator |
| Marking an image verified (rollback baseline) | the workflow, after external verification |
| Application rollback (`rollback.sh`) | the incident commander on duty |
| Database restore (loses writes) | **repository owner [H]**, with the counted loss read back to them first |
| The rehearsal itself | any engineer, any time; `record.json` is the artefact |
| `ROLLBACK_LOG`, `DEPLOYED_REVISION`, `VERIFIED_REVISION`, `PREVIOUS_REVISION` (all on the VPS) | deploy operator, kept accurate |
