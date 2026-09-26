# Incident INC-2026-09-25-01 — Production-shaped database dump published in a public repository

**Status:** NORMATIVE · **Owner:** Repository owner (data controller) · **Scope:** incident record; every count below was measured from the file on 2026-09-25 and is tracked as `DEF-001` in `project-control/DEFECTS.json`

| Field | Value |
|---|---|
| Status | **OPEN** — containment in progress |
| Severity | **P0** (personal data of real-looking data subjects publicly downloadable) |
| Detected | 2026-09-25, during a whole-repository audit |
| Repository | `tazamohd/SalisAuto-Unified` — visibility **public**, GitHub Pages enabled |
| Artifact | `audits/slsdb.sql` (4.4 MB), a `pg_dump` owned by `neondb_owner` (Neon-hosted PostgreSQL), imported with the `mnus` audits during the 2026-09-05 consolidation |
| Exposure window | From repository creation (2026-09-05) until history is purged and GitHub caches are cleared — at least 20 days |
| Owner | Repository owner (data controller for the source system) |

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
| 1 | Make the repository **private** (Settings → General → Danger Zone → Change visibility). This is the single fastest reduction in exposure. | Owner | **TODO — now** |
| 2 | Delete the file from the branch tip | Engineering | Done on `claude/wonderful-einstein-4y9u3x` (Batch 1) |
| 3 | Purge the file from **all** history with `git filter-repo` and force-push every branch and tag (runbook below) | Owner | TODO |
| 4 | Ask GitHub Support to purge cached views, and the 51 `refs/pull/*` refs that a force-push cannot rewrite, for the removed blob | Owner | TODO, after 3 |
| 5 | Check the old source repos (`mnus`, `CDX`, `gpt`, which are public) for the same file; delete them or make them private | Owner | TODO |
| 6 | Identify the live Neon database the dump came from. If it still serves users: **force password resets for all 370 accounts**, invalidate sessions, rotate the `neondb_owner` password and any connection strings | Owner | TODO |
| 7 | Add a CI guard that fails on any tracked SQL dump outside `server/drizzle/` | Engineering | In Batch 1 (Pack B) |

## Notification assessment — Saudi PDPL (`LEGAL_REVIEW_REQUIRED`)

The Personal Data Protection Law and its Implementing Regulations require a controller to notify the competent authority (**SDAIA**) of a personal-data breach within **72 hours of becoming aware of it**, where it may harm data subjects or their rights. They also require informing affected data subjects without undue delay where the breach may cause them harm. Phone numbers, addresses, a national ID, vehicle identifiers and password hashes together make harm plausible (targeted phishing, credential stuffing if the hashes are cracked, physical-address exposure).

**Awareness date for the 72-hour clock: 2026-09-25.** Deadline for the authority notification: **2026-09-28**.

What the notification needs:
- controller identity and contact;
- the nature of the breach and the data categories and record counts (the table above);
- the likely consequences;
- the containment measures (the table above);
- the contact point for data subjects.

The data controller's DPO or counsel must confirm the obligation and file it. Engineering cannot decide this on the controller's behalf.

## Root cause

The consolidation imported a third-party audit folder wholesale. No check blocked data files, and the repository was public. Contributing factor: the RISK_REGISTER already listed "the repository is public" (R-04), and it was treated as possibly stale rather than checked.

## Follow-ups

- Keep R-04 **open** until visibility is private.
- CI dump guard (Batch 1).
- Add a data-file policy to `docs/19_SECURITY/`: no production or customer data in git, ever. Use synthetic seeds only (`server/scripts/seed.ts`).

---

## Owner runbook — purging the dump from history

Run on your own machine. This rewrites every commit that contains the file. Every collaborator and agent branch must re-clone afterwards.

```bash
# 0. Freeze: merge or park open PRs (#20, #34 and the Batch 1 PR); tell collaborators.
pip install git-filter-repo

# 1. Fresh full mirror (not a shallow clone)
git clone --mirror https://github.com/tazamohd/SalisAuto-Unified.git salis-purge.git
cd salis-purge.git

# 2. Confirm where it lives before rewriting
git log --all --oneline -- audits/slsdb.sql

# 3. Remove it (plus the other known leaked-shaped files) from every ref
git filter-repo --invert-paths \
  --path audits/slsdb.sql \
  --path-glob '*user_credentials.csv' \
  --force

# 4. Verify it is gone everywhere
git log --all --oneline -- audits/slsdb.sql   # must print nothing
git rev-list --all --objects | grep -c slsdb.sql   # must print 0

# 5. Push the rewritten history (all branches and tags)
git remote add origin https://github.com/tazamohd/SalisAuto-Unified.git
git push --force --mirror origin   # pull/* refs will be rejected; that is expected

# 6. GitHub Support (support.github.com → "Remove sensitive data"): give them the
#    repository and the removed path; ask them to purge cached views and PR refs.
```

Optional in the same rewrite (so history is rewritten only once): move `audits/video-series/**` and `project/spec-shots/**` to Git LFS with `git lfs migrate import --everything --include="audits/video-series/**,project/spec-shots/**"`.
