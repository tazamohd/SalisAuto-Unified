# Human actions — security gate re-check (V5-00)

Measured 2026-10-19 on `5b4846a1` (branch tip at the start of V5-00). Only file paths and
pattern types appear here; no secret value is reproduced. Evidence and commands are in
[`DISCOVERY.md`](DISCOVERY.md).

Agents cannot do these. Each needs the repository owner, or someone with access to the
provider.

## U2 — purge the database dump from git history

| | |
|---|---|
| What | `audits/slsdb.sql`, a 4.4 MB `pg_dump` (370 user rows with password hashes, phones, VINs, plates). Incident record: `docs/19_SECURITY/INCIDENT_2026-09-25_PUBLIC_DB_DUMP.md` (DEF-001). |
| Tip state | **Absent.** `git ls-files` finds no `.sql` file outside `server/drizzle/`, `legacy/salis-gms/migrations/`, `platform/super-app/platform/migrations/` and `tools/orchestrator/supabase/schema.sql`. All of those are schema DDL, not dumps. CI's "No database dumps in the tracked tree" step, run locally, printed `No database dumps or credential-hash dumps in the tracked tree.` |
| History state | **Not verified here.** This clone is shallow (266 commits, `git rev-parse --is-shallow-repository` = `true`), and `git log --all -- audits/slsdb.sql` returns nothing in it. The incident record says the blob is still in remote history, along with 51 `refs/pull/*` refs. |
| Action (owner) | 1. Run `git filter-repo --path audits/slsdb.sql --invert-paths` on a full mirror clone, then force-push every branch and tag. 2. Ask GitHub Support to drop cached views and the `refs/pull/*` refs that still hold the blob. 3. Check the old public source repos (`mnus`, `CDX`, `gpt`) for the same file, then delete them or make them private. |
| Status | Owner accepted the residual risk on 2026-10-01 while the repo is private. Still recommended. **Agents must not rewrite history.** |

## Credential rotation — no open items

`project-control/SECRET_ROTATION_LOG.json` has five entries: BLK-003 (GitHub PATs), and
ROT-001 to ROT-004 (GMS session secret, the GMS `.env`, demo passwords, Neon owner and
dumped hashes). The owner has confirmed all five as resolved. This scan found **no live
credential at the tip** (see below), so it adds no new rotation.

## Committed credential-looking files at the tip

| Path | What it is | Action |
|---|---|---|
| `tools/orchestrator/.env.fleet.example` | Example file. | None |
| `legacy/salis-gms/.env.example`, `server/.env.example` | Example files. Their DB URLs point at `localhost`. | None |
| `project-control/SECRET_ROTATION_LOG.json` | The rotation ledger. It holds no secrets. | None |
| `docs/19_SECURITY/INCIDENT_2026-09-25_PUBLIC_DB_DUMP.md` | Incident record. It holds counts only. | None |
| `server/src/zatca/keys.ts`, `legacy/salis-gms/server/services/zatca-signing.ts`, `server/tests/zatca-signing.test.ts`, `project-control/release-gates.mjs` | Contain a `-----BEGIN … PRIVATE KEY-----` banner. In these files it is PEM parsing, a test that generates its own key, or the release gate's pattern. | None. Confirm in review that `keys.ts` holds no literal key. |

No tracked `.env`, `.pem`, `.key`, `.p12`, `.pfx`, `.jks`, keystore, service-account JSON,
`.sqlite` or `.db` file was found.

## Pattern scan — every hit was a false positive

The scan used `git grep -I`, recording file:line only, for these patterns:
- GitHub PAT: `ghp_`, `github_pat_`, `gho_`
- AWS key: `AKIA…`
- `sk-…`, `sk_live_…`
- Slack: `xox?-`
- Google key: `AIza…`
- private-key banners
- three-part JWTs
- `postgres://user:password@host`

- `AKIA…` appears once, in `platform/super-app/.claude/skills/security-reviewer/references/secret-scanning.md:62`, as a documentation example of the pattern.
- `sk-…` appears five times, in `sites/salisauto/resources/training/guides/*.html`. They are HTML id/slug strings (`sk-appointm…`, `sk-customer…`), not keys.
- `postgres://user:pw@host` URLs with a non-local host point only at placeholder hosts: `hostname`, `host`, `REPLICA`, `db.example`. The remaining hits are CI service containers on `localhost` with throwaway CI passwords: `.github/workflows/ci.yml`, `restore-drill-quarterly.yml`, `staging-uat-tenant.yml`, `legacy/salis-gms/.github/workflows/ci.yml`, `app/e2e/live/check-api.mjs`, and the legacy test `globalSetup.ts`.
- No GitHub PAT, Slack token, Google API key or JWT matched anywhere at the tip.

## Pending decision — the app typecheck is red on the tip

`app` has `npm run typecheck`, which CI runs, and it fails with one error:
`src/data/ar-overrides.ts(8376,3): TS1117`. The same English key appears at lines 3 and 8376
with **different** Arabic values. Picking one is a translation decision, so this
security-only task leaves it alone. Its likely origin is `ec4b3d55` (MVP-18). A product or
translation owner should choose which Arabic string to keep.
