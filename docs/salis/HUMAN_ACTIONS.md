# Human actions — security gate re-check (V5-00)

Measured 2026-10-20 on this branch after merging `origin/main` at `030326d6c`, in a full (unshallowed) clone. Only file paths, sizes and pattern classes appear here; no secret value or row of data is reproduced. Evidence is in [`DISCOVERY.md`](DISCOVERY.md).

Agents cannot do any of these. Each needs the repository owner, or someone with access to the provider.

## U2 — purge database dumps from git history

**Do not rewrite history from an agent session.**

### 1. The incident dump: the real path is `slsdb.sql`

| | |
|---|---|
| What | The `pg_dump` described in `docs/19_SECURITY/INCIDENT_2026-09-25_PUBLIC_DB_DUMP.md` (DEF-001). |
| Where it actually is in history | **`slsdb.sql` at the repository root.** Blob of 4,397,255 bytes, added in `7ed524e94` (2026-06-09, "Add files via upload"). The incident record and its runbook name `audits/slsdb.sql`, but `git rev-list --all -- audits/slsdb.sql` is empty. No reachable commit holds that path. |
| Reach | Reachable from `main` and from 140 refs in total (local and remote branches and tags). |
| Tip state | Absent. No tracked `.sql` file outside the schema-DDL migration folders. CI's dump check passes. |
| Action (owner) | 1. Purge **both** paths on a mirror clone: `git filter-repo --path slsdb.sql --path audits/slsdb.sql --invert-paths`. The runbook's single-path command would leave the blob in place. 2. Force-push every branch and tag. 3. Ask GitHub Support to drop cached views and `refs/pull/*`. 4. Check the old public source repos (`mnus`, `CDX`, `gpt`). 5. Correct the path in the incident record. |
| Status | The owner accepted the residual risk on 2026-10-01 under private-repo containment. That acceptance was made against the wrong path, so the purge is worth re-deciding. |

### 2. A second dump that no record mentions

| | |
|---|---|
| What | `server/var/backups/salis_auto-pre-migrate-20261003T132103886Z.dump`. A 330,774-byte PostgreSQL custom-format archive (`PGDMP` header), added in `d6cae206f` (2026-10-09, "feat(app): integrate admin settings surfaces"). |
| Reach | Five remote branches, and not `main`: `backup/hp-local-2026-10-09`, `fleet/control`, `sprint/app-integration-owner-f`, and two `worktree-…-Integration` branches. None of them deletes the file. |
| Contents | **Not inspected.** The repo's `.claude/hooks/guard-destructive.py` blocks `pg_restore`, and the hook was respected. The name suggests the automatic pre-migration backup of a database. Whether that database was a seeded dev copy or held real users is the open question. |
| Action (owner) | 1. Decide whether those five branches are still needed. Deleting them, plus asking GitHub Support about cached refs, removes the blob without a history rewrite of `main`. 2. If the database held real data, treat this like DEF-001 and add it to `project-control/SECRET_ROTATION_LOG.json`. 3. `server/.gitignore` has ignored `/var/` since `561fb5f4d`, so check how the file got past that rule on these branches (a forced add, or an older ignore file). |

## Credential rotation — no new item

`project-control/SECRET_ROTATION_LOG.json` has five entries, BLK-003 and ROT-001 to ROT-004, and the owner has confirmed all five. This scan found no live credential at the tip or in history (below). The one unknown is the contents of the second dump.

## Secret scan — every hit classified

The scan used `git grep -I` on the tree and `git log --all -G` on history, printing file:line or commit only. Patterns:
- GitHub PAT: `ghp_`, `github_pat_`, `gh[ousr]_`
- AWS `AKIA…`
- `sk-…`, `sk_live_…`
- Slack `xox?-`
- Google `AIza…`
- three-part JWT
- PEM `-----BEGIN … PRIVATE KEY-----`
- `postgres://user:password@host`

| Pattern | Where | What it is |
|---|---|---|
| GitHub PAT, Slack, Google key, JWT | — | **No match** anywhere, tree or history. |
| `AKIA…` | `platform/super-app/.claude/skills/security-reviewer/references/secret-scanning.md:62` | Docs example of the pattern. In history, only an `AKIATEST…` test fixture and the same docs. |
| `sk-…` | `sites/salisauto/resources/training/guides/manual/01-today-front-desk.html:144,148,150,152`, `…/training-guide.html:155` | HTML id/slug strings (`sk-appointm…`, `sk-customer…`), not keys. |
| `sk_live_…` | `docs/_WRITING/02_full_topics/10_integrations.md:265`; in history also `docs/07-professional/integration-guide.md` | The placeholder `sk_live_xxxx…` (8 distinct characters in 34). |
| Full PEM private-key banner | `docs/_WRITING/03_wave1_expansion/New folder/01_cicd_pipeline.md:442` | Prose about the gitleaks rule, with no key body after it. |
| PEM banner as a detection regex | `project-control/release-gates.mjs:705` | The release gate's own `private-key-block` rule. |
| Loose `-----BEGIN` only (no `PRIVATE KEY`) | `server/src/zatca/keys.ts` (certificate and CSR delimiters), `legacy/salis-gms/server/services/zatca-signing.ts` (checks for the generic `-----BEGIN` substring), `server/tests/zatca-signing.test.ts` (asserts output does *not* contain `PRIVATE KEY`) | **Not** private-key matches. They are listed only because the first pass's loose `-----BEGIN` search returned them. |
| PEM bodies in history | `.claude/skills/kubernetes-specialist/references/configuration.md` | Truncated example bodies in a reference doc. |
| DB URL, `localhost` / `127.0.0.1` | `.github/workflows/{ci,restore-drill-quarterly,staging-backup-drill,staging-uat-tenant}.yml`; `app/e2e/live/check-api.mjs`; `server/.env.example`; `legacy/salis-gms/{.env.example,.github/workflows/ci.yml,scripts/check-migration-drift.sh,server/__tests__/globalSetup.ts}`; `docs/SALIS_V5_HANDOFF.md`; `docs/03_PRINCE2_GOVERNANCE/PARALLEL_TRACKS.md`; `docs/unification/scan/G-quality-release.md`; a few `docs/_WRITING` and `platform/` READMEs | CI service containers and local-dev examples with throwaway passwords. |
| DB URL, compose service hosts | `docker-compose.yml:45-46` (host `postgres`), `legacy/salis-gms/docker-compose.prod.yml:34` (host `db`) | Password **interpolated** from the environment: `${POSTGRES_PASSWORD…}`, `${DB_APP_PASSWORD…}`. |
| DB URL, compose service host, literal | `legacy/salis-gms/docker-compose.yml:26` (host `db`) | A 5-character literal default for a container-local database that the legacy compose file starts itself. A dev default, not a credential for any reachable system. |
| DB URL, placeholder hosts | `host`, `hostname`, `REPLICA`, `db.example`, `example.invalid`, `h`, `db`: in `docs/`, `_ARCHIVE/`, `audits/PLATFORM_GUIDE.md`, `platform/…/references`, `project-control/release-gates.mjs:53-54`, `server/tests/{backup-restore-drill,deploy-migrate,scale-drill-dataset}.test.ts`, `docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md:88-89` | Placeholders. |

## Committed credential-looking files at the tip

- No tracked `.env`, `.pem`, `.key`, `.p12`, `.pfx`, `.jks`, keystore, service-account JSON, `.sqlite`, `.db` or `.dump` file.
- The `.env.example` files hold variable names and local-only values.
- `project-control/SECRET_ROTATION_LOG.json` and the incident record hold no secrets.
