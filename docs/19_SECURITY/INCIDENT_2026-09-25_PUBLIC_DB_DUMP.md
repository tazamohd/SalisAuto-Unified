# Incident INC-2026-09-25-01 — Production-shaped database dump published in a public repository

**Status:** NORMATIVE · **Owner:** Repository owner (data controller) · **Scope:** incident record; every count below was measured from the file on 2026-09-25 and is tracked as `DEF-001` in `project-control/DEFECTS.json`

| Field | Value |
|---|---|
| Status | **CONTAINED** — owner decisions recorded 2026-10-01; residual history risk accepted under private-repo containment |
| Severity | **P0** (personal data of real-looking data subjects publicly downloadable) |
| Detected | 2026-09-25, during a whole-repository audit |
| Repository | `tazamohd/SalisAuto-Unified` — visibility **private** (verified GitHub API 2026-10-01); was public when the dump was exposed |
| Artifact | `slsdb.sql` at the repository root (4.2 MB; one blob, commit `7ed524e94`; no commit ever touched `audits/slsdb.sql`), a `pg_dump` owned by `neondb_owner` (Neon-hosted PostgreSQL), imported with the `mnus` audits during the 2026-09-05 consolidation |
| Exposure window | From repository creation (2026-09-05) until the repository was made private. History purge not performed; owner accepted residual risk 2026-10-01 |
| Owner | Repository owner (data controller for the source system) |
| Defect ledger | `DEF-001` closed 2026-10-01 in `project-control/DEFECTS.json` |

This record deliberately contains **counts only**. No value from the dump appears here or anywhere else in the repository.

## What was exposed

| Data category | Records populated |
|---|---|
| User accounts (email, first/last/full name, role, user type, garage) | 370 |
| Password field (369 in bcrypt format) | 370 |
| Phone numbers | 283 |
| National ID | 1 |
| Customer addresses, nationality | 200 |
| Vehicles (make/model, licence plate, VIN) | 302 plates, 301 VINs |
| Invoices and payments (amounts, dates, references) | present |

Email domains: ~250 accounts on consumer providers (gmail/hotmail/yahoo), ~105 on the company domain, 12 on example/test domains. **Assume the consumer-domain rows are real people until proven otherwise.**

## Containment (in order)

| # | Action | Who | Status |
|---|---|---|---|
| 1 | Make the repository **private** (Settings → General → Danger Zone → Change visibility). This is the single fastest reduction in exposure. | Owner | **DONE** — verified private via GitHub API on 2026-10-01 |
| 2 | Delete the file from the branch tip | Engineering | **DONE** — removed on `claude/wonderful-einstein-4y9u3x` (Batch 1); absent from `main` tip 2026-10-01 |
| 3 | Purge the file from **all** history with `git filter-repo` and force-push every branch and tag (runbook below) | Owner | **NOT DONE — residual risk accepted 2026-10-01.** Blob still present in local/remote history. Owner accepted residual exposure under private-repo containment; purge remains a recommended follow-up |
| 4 | Ask GitHub Support to purge cached views, and the 51 `refs/pull/*` refs that a force-push cannot rewrite, for the removed blob | Owner | **NOT DONE — residual risk accepted 2026-10-01.** No Support confirmation obtained. Owner accepted residual cache/PR-ref exposure under private-repo containment |
| 5 | Check the old source repos (`mnus`, `CDX`, `gpt`, which are public) for the same file; delete them or make them private | Owner | **OPEN as follow-up** — not a gate condition under the 2026-10-01 residual-risk acceptance; still recommended |
| 6 | Identify the live Neon database the dump came from. If it still serves users: **force password resets for all 370 accounts**, invalidate sessions, rotate the `neondb_owner` password and any connection strings | Owner | **DONE as owner confirmation 2026-10-01** — ROT-002/ROT-004 confirmed rotated/reset in `project-control/SECRET_ROTATION_LOG.json` |
| 7 | Add a CI guard that fails on any tracked SQL dump outside `server/drizzle/` | Engineering | **DONE** (Batch 1 Pack B); `.gitleaks.toml` `sql-database-dump` rule |

## Owner decisions — 2026-10-01 (recorded, not assumed)

| Item | Decision | Who decided |
|---|---|---|
| Repository privacy | Private — confirmed via GitHub API 2026-10-01 | Engineered verification; visibility change is an owner GitHub setting already in effect |
| History purge + GitHub Support cache/PR refs | **Accept residual risk** under private-repo containment. Purge/Support not required to close DEF-001; remain recommended follow-ups | tazamohd (repository owner) |
| ROT-001 SESSION_SECRET | Legacy GMS **decommissioned** — record that instead of rotating a dead secret | tazamohd (repository owner) |
| ROT-002 / ROT-003 / ROT-004 | **Confirmed completed** at the providers (Neon DB password and other GMS env credentials; 7 demo-account password resets; neondb_owner + affected-account handling) | tazamohd (repository owner) |
| PDPL / SDAIA | **Notify** — see decision below | tazamohd (repository owner, data controller) |

## Notification decision — Saudi PDPL (`LEGAL_REVIEW_REQUIRED`)

The Personal Data Protection Law and its Implementing Regulations require a controller to notify the competent authority (**SDAIA**) of a personal-data breach within **72 hours of becoming aware of it**, where it may harm data subjects or their rights. They also require informing affected data subjects without undue delay where the breach may cause them harm. Phone numbers, addresses, a national ID, vehicle identifiers and password hashes together make harm plausible (targeted phishing, credential stuffing if the hashes are cracked, physical-address exposure).

**Awareness date for the 72-hour clock: 2026-09-25.** Deadline for the authority notification: **2026-09-28.**

**Decision (2026-10-01): NOTIFY SDAIA.** The data controller has decided to file the breach notification for INC-2026-09-25-01. This entry records the **decision** required by DEF-001 `closeWhen`; it is not a claim that the authority has been filed with or has acknowledged the notification. The DPO or counsel must complete the filing using `docs/system/runbooks/security-breach-response.md` § Phase 5, and this record must be updated with the filing reference and acknowledgement date when they exist.

What the notification needs:
- controller identity and contact;
- the nature of the breach and the data categories and record counts (the table above);
- the likely consequences;
- the containment measures (the table above, including the 2026-10-01 residual-risk acceptance);
- the contact point for data subjects.

The data controller's DPO or counsel must file it. Engineering cannot decide filing mechanics on the controller's behalf; the controller's **decision to notify** is what this section records.

## Root cause

The consolidation imported a third-party audit folder wholesale. No check blocked data files, and the repository was public. Contributing factor: the RISK_REGISTER already listed "the repository is public" (R-04), and it was treated as possibly stale rather than checked.

## Follow-ups

- R-04 is **mitigated** (repository private, verified 2026-10-01); residual history/cache risk is owner-accepted and named in DEF-001's resolution.
- **Recommended, not gate-blocking:** run the history purge runbook below, then file a GitHub Support "Remove sensitive data" request for cached views and `refs/pull/*`; delete the temporary `audits/slsdb.sql` allowlist in `.gitleaks.toml` after the purge.
- **Recommended, not gate-blocking:** take down `mnus`/`CDX`/`gpt` public copies (OA-08).
- CI dump guard (Batch 1) — done.
- Add a data-file policy to `docs/19_SECURITY/`: no production or customer data in git, ever. Use synthetic seeds only (`server/scripts/seed.ts`).
- When SDAIA filing completes, record the reference here and in the certification report.

---

## Owner runbook — purging the dump from history

Run on your own machine. This rewrites every commit that contains the file. Every collaborator and agent branch must re-clone afterwards.

```bash
# 0. Freeze: merge or park open PRs (#20, #34 and the Batch 1 PR); tell collaborators.
pip install git-filter-repo

# 1. Fresh full mirror (not a shallow clone)
git clone --mirror https://github.com/tazamohd/SalisAuto-Unified.git salis-purge.git
cd salis-purge.git

# 2. Confirm where it lives before rewriting. The blob has been seen under two
#    paths — `audits/slsdb.sql` and repository-root `slsdb.sql` (MVP-19 review,
#    2026-10-19) — so check BOTH, and purge every path this prints. A runbook
#    that names only one path purges nothing when the blob sits at the other,
#    and its verify step then "passes" vacuously.
git log --all --oneline -- audits/slsdb.sql slsdb.sql
git rev-list --all --objects | grep slsdb.sql   # the authoritative list of paths to purge

# 3. Remove it (plus the other known leaked-shaped files) from every ref
git filter-repo --invert-paths \
  --path audits/slsdb.sql \
  --path slsdb.sql \
  --path-glob '*user_credentials.csv' \
  --force

# 4. Verify it is gone everywhere — the object-level grep is the real check;
#    the path-scoped log alone can false-pass if the path list was wrong
git log --all --oneline -- audits/slsdb.sql slsdb.sql   # must print nothing
git rev-list --all --objects | grep -c slsdb.sql   # must print 0

# 5. Push the rewritten history (all branches and tags)
git remote add origin https://github.com/tazamohd/SalisAuto-Unified.git
git push --force --mirror origin   # pull/* refs will be rejected; that is expected

# 6. GitHub Support (support.github.com → "Remove sensitive data"): give them the
#    repository and the removed path; ask them to purge cached views and PR refs.
```

Optional in the same rewrite (so history is rewritten only once): move `audits/video-series/**` and `project/spec-shots/**` to Git LFS with `git lfs migrate import --everything --include="audits/video-series/**,project/spec-shots/**"`.
