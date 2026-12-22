> **UPDATE, 2026-12-22 15:00.** Section 3 (the migration renumbering) is DONE: the
> takeover programme renumbered the three colliding 0184 migrations to 0184, 0185 and
> 0186, and on the merged tree npm run check-migrations reports 187 migrations in step
> and a fresh-database sequence applies all 187 (329 tables, 327 with row-level security).
> Everything else in this document still stands: the staging secrets are still
> write-only, STAGING_AUTO_DEPLOY and PRODUCTION_REVIEW_REQUIRED are still unset, the
> Production environment still has no protection rules, and there are still no DEPLOY_*
> secrets, no production database URL and no SMS or ZATCA provider secret. Nothing in
> this document has been applied.
# SALIS AUTO - release and environment changes, prepared for review ONLY

Prepared 2026-12-22 against main @ 5ea348d4e.

**NOTHING IN THIS DOCUMENT HAS BEEN APPLIED.** No merge, no push, no deploy, no
migration against any staging or production database, no credential provisioned, no
external service configured, no tag pushed, no workflow dispatched. Every command
below is a proposal for a human to run after approval.

---

## 1. What the deployment machinery already does for you

These are facts read from the repo, not proposals:

- **Production deploy is tag-driven and reviewed.** .github/workflows/deploy-api-production.yml
  triggers on push of a vX.Y.Z tag on main and calls deploy-api.yml with
  environment: production. deploy-api.yml refuses anything that is not a vX.Y.Z tag
  on main with a green CI run, and it refuses a production deploy unless
  vars.PRODUCTION_REVIEW_REQUIRED is true AND a required reviewer is configured on the
  environment, printing exactly that instruction when it is not.
- **Production migrations are already preceded by a backup.** The stack's migrator takes
  a pg_dump before it changes the database (deploy/stack). So task 0.3.1 for
  production is, in principle, already satisfied by the deploy path.
- **Staging has a scheduled backup and restore drill.** .github/workflows/staging-backup-drill.yml
  takes a real pg_dump of the staging database and restores it into a disposable
  postgres:16 container on the runner, then verifies four things with the repo's own
  drill (server/scripts/backup-restore-drill.ts): row counts equal on every table
  including drizzle.__drizzle_migrations, RLS enabled and forced on every tenant table
  with identical policy counts, the non-superuser salis_app role reading zero rows of
  another tenant, and the drizzle migration journal identical row for row. The staging
  database is read-only in that workflow.
- **CI runs a backup and restore drill on every push** (job Backup and restore drill),
  and it was green on the head commits of PRs 491, 494 and 496.

**Gap:** project-control/completion/evidence/BACKUP_DRILL_NOT_RUN_fa7072ebeb.json
records a drill that had NOT run. Confirm the scheduled staging drill has actually
executed recently (section 4) rather than trusting the workflow's presence.

## 2. Staging access - the one blocker behind most of this programme

The staging database URL, the staging SSH host, the SSH key, the known hosts and the
SSH user exist ONLY as write-only GitHub Actions secrets:

| Secret (repo level) | Updated |
|---|---|
| STAGING_DATABASE_ADMIN_URL | 2026-10-14 |
| STAGING_DATABASE_URL | 2026-10-14 |
| STAGING_SSH_HOST | 2026-11-18 |
| STAGING_SSH_KEY | 2026-11-18 |
| STAGING_SSH_KNOWN_HOSTS | 2026-11-18 |
| STAGING_SSH_USER | 2026-11-18 |

No agent can read them, and no local copy exists. That is why every staging-dependent
row (0.4.1, 1.11.2, 3.9.1, 4.5.2, 5.4.1, 6.4.1, 7.1.5, 7.2.3, 8.3.1) is blocked.

Two ways forward, both needing your approval:

**Option A - a dispatched workflow (recommended).** The repo already has
"Staging DB setup (MVP-03)", "Staging UAT tenant (MVP-09)" and "Staging backup and
restore drill (MVP-07)" workflows, and a live-e2e job in CI. Running them from the
GitHub Actions tab puts the secrets to work without a human typing a credential.
Proposed, not run:

```
# 1. take and verify a staging backup FIRST (read-only on staging). The
#    migrations in step 2 change the schema, so the restore point has to exist
#    and be verified before they are dispatched - a migration that fails then
#    leaves a verified pre-migration restore point behind it.
gh workflow run staging-backup-drill.yml --repo tazamohd/SalisAuto-Unified

# 2. only once the drill has succeeded: create/migrate the staging database,
#    then the UAT tenant (uses repo secrets)
gh workflow run staging-db-setup.yml --repo tazamohd/SalisAuto-Unified
gh workflow run staging-uat-tenant.yml  --repo tazamohd/SalisAuto-Unified

# 3. deploy the reviewed commit to stage, then run the live e2e lane against it
gh workflow run deploy-api.yml --repo tazamohd/SalisAuto-Unified \
  -f environment=stage -f ref=<the merged commit sha>
```

**Blocker on this path:** staging-uat-tenant.yml needs STAGING_UAT_PASSWORD, which is
not a secret in the repository today. Until it is added, the UAT tenant cannot be
created and the audit rows have no tenant to run against.

**Option B - you open staging yourself** (SSH with the staging key, then run the
migrations and the audit rows by hand), and send me the results. Slower, but the
results are first-hand.

**Note:** the repository variable STAGING_AUTO_DEPLOY is not set, so stage auto-deploy
is off by design (deploy-api-stage.yml requires vars.STAGING_AUTO_DEPLOY == 'true').
Flipping that variable is a change to how releases ship and is listed in section 6,
not done here.

## 3. The migration renumbering - DONE

Three branches each held a different migration tagged 0184. The takeover programme
renumbered them before merging: on current main the migrations are
0184_invoice_one_live_per_job_card, 0185_identity_keys_vehicle_links and
0186_job_card_stage_clock, each with its own snapshot, and
npm run check-migrations reports 187 migrations with the journal and files in step.
The fresh-database sequence applies all 187 (329 tables, 327 with RLS enabled).

The procedure that was used, for reference if it is ever needed again:

```
# on a branch, after merging main in:
git mv server/drizzle/0184_<name>.sql server/drizzle/0185_<name>.sql
git mv server/drizzle/meta/0184_snapshot.json server/drizzle/meta/0185_snapshot.json
# edit server/drizzle/meta/_journal.json: set that entry's tag to the new number
# and bump every later entry's idx by one
npm --prefix server run db:snapshot        # record the tip
npm --prefix server run check-migrations   # prove it
```

## 4. Backups before migrations (task 0.3.1)

Proposed, not run:

```
# staging: the scheduled workflow takes a real dump and restores it into a
# disposable container, then verifies row counts, RLS, isolation and the journal
gh workflow run staging-backup-drill.yml --repo tazamohd/SalisAuto-Unified

# production: the deploy path already dumps before it migrates; to take an
# independent one first, run the repo's own drill against the production URL
# (requires the production database URL, which does not exist as a secret yet)
npm --prefix server run ops:backup -- run
npm --prefix server run ops:restore-drill
```

ops:backup takes a subcommand and exits 2 without one, so the run above is not
"npm run ops:backup" on its own: "run" dumps, encrypts, archives, uploads and prunes;
"check" reports whether the last good backup is late (exit 1 when it is) and never
touches the network; "verify-latest" downloads what is stored and verifies it.

All of these need a database URL that is not in the repository today. The staging
one can be supplied by the backup-drill workflow, which already holds the staging
secret. The production one needs a production database URL to be provisioned (section 5).

## 5. Environment and credentials that must be provisioned (owner action)

**What exists today (re-verified 2026-12-22 15:00):**

| Name | Kind | State |
|---|---|---|
| STAGING_DATABASE_URL | repo secret | present, updated 2026-10-14 |
| STAGING_DATABASE_ADMIN_URL | repo secret | present, updated 2026-10-14 |
| STAGING_SSH_HOST / SSH_USER / SSH_KEY / SSH_KNOWN_HOSTS | repo secrets | present, updated 2026-11-18 |
| API_DOMAIN | repo variable | present: api.salisauto.app |
| STAGING_AUTO_DEPLOY | repo variable | ABSENT, so stage auto-deploy is off |
| PRODUCTION_REVIEW_REQUIRED | repo variable | ABSENT |
| STAGING_UAT_PASSWORD | repo secret | ABSENT - blocks the UAT tenant workflow |

**What is missing and blocks work later in the chain:**

| Needed for | Name | Note |
|---|---|---|
| 7.3.2 production deploy | DEPLOY_SSH_HOST, DEPLOY_SSH_USER, DEPLOY_SSH_PORT, DEPLOY_SSH_KEY, DEPLOY_SSH_KNOWN_HOSTS | referenced by deploy-api.yml; none exist as secrets today |
| 7.3.2 production deploy | a production database URL | no secret exists |
| 7.1.1 / 7.1.4 / 7.1.5 ZATCA | ZATCA_MODE, ZATCA_API_BASE, ZATCA_KEY_ENCRYPTION_KEY | server reads these from server/src/integrations/config.ts:107-116; ZATCA_KEY_ENCRYPTION_KEY must be 32 bytes base64 |
| 7.2.2 SMS | the SMS provider credentials | no SMS secret exists; the server switches channel with OTP_SMS_CHANNEL (sms or whatsapp) |
| 8.3.1 staging re-audit | a staging URL the browser can reach | the UAT tenant workflow can create it, but it needs STAGING_UAT_PASSWORD, which is not a secret today |

**Good news on the production gate:** deploy-api.yml fails closed for production.
It refuses to deploy unless vars.PRODUCTION_REVIEW_REQUIRED is true AND a required
reviewer is configured on the environment, and it prints exactly that instruction.
The Production environment currently has no protection rules and the variable is
unset, so the deploy cannot happen by accident. Enabling it is a deliberate act:
add a required reviewer in Settings > Environments > Production, then set the
variable to true. Not done here.

## 6. Gates that would have to be opened, listed for approval, not opened

| Gate | Where | Current state | What opening it means |
|---|---|---|---|
| STAGING_AUTO_DEPLOY | repo variable | absent | stage deploys automatically after every green CI push to main |
| PRODUCTION_REVIEW_REQUIRED | repo variable | absent | production deploys are permitted past the review check |
| Production environment reviewer | Settings > Environments > Production | no protection rules | a named human must approve each production deploy |
| ZATCA_MODE | server env | default off | the server talks to Fatoora (sandbox, simulation or production) |
| OTP transport | server env | unconfigured refuses to issue a code | one-time codes are delivered |

None of these was opened. Two of them (ZATCA_MODE and the OTP transport) are
deliberately fail-closed in the code: the server refuses to guess.

## 7. Acceptance for task 0.2.2, as commands

The task is done when this passes on the MERGED tree, not on a branch:

```
# a clean, empty database, every migration applied in sequence
npm --prefix server run db:migrate            # exit 0
npm --prefix server run check-migrations      # journal and files in step
npm --prefix server test                     # full server suite green

# and the same, on every branch, before it is merged
```

Evidence for main alone was collected on 2026-12-22 and is recorded in
SALIS-AUTO-TASK-STATUS-2026-12-22.md section 3:
- db:migrate exit 0 in 7.7 s on a fresh database, 187 migration rows,
  329 public tables, 327 with RLS enabled;
- check-migrations OK (187 migrations, tip snapshot 0186_snapshot.json);
- app typecheck clean; app suite 601 files / 8507 tests, 0 failures, 289.5 s;
- npm audit clean on critical and high in all three packages;
- all ten of the workbook's untested scenarios have an automated live spec that passes
  (nine in 37.5 s; FI8 against the ZATCA mock in 1.8 s).

## 8. What this package deliberately does not contain

- No merge commit, no push, no branch deletion.
- No deployment to stage, to delivery or to production, and no release tag.
- No migration run against any database other than a throwaway local instance this
  session created for the check.
- No credential created, rotated or written anywhere.
- No external service called: no Fatoora, no SMS provider, no payment provider.
  The repository's own local ZATCA mock was the only one started.
- No production data read or written.