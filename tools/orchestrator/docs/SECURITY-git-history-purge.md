# Git history purge — `audits/slsdb.sql` (DEF-001 residual)

**Why:** `audits/slsdb.sql` is a production DB dump containing ~370 users' PII and
password hashes. It was removed from the working tree, but it is **still in git
history** (and in PR refs/caches), so anyone who can clone can recover it. This
runbook removes it from all history and lists the credential rotation that must
follow.

> ⚠️ This rewrites **all** history and force-pushes **every branch and tag**.
> As of 2026-10-23 the remote had **148 branches and 3 tags** — count them
> yourself before you start (`git ls-remote origin | grep -c refs/heads/`), and
> re-count immediately before the push, because agents add branches daily and a
> count written into this file goes stale within a day. It is destructive and
> coordinated. The repo owner runs it — not an agent. Tell every collaborator to
> stop pushing first, and to re-clone afterward. Do a dry run and keep the
> pre-rewrite mirror as a backup until you've confirmed the result.

## 0. Prerequisites
```bash
pip install git-filter-repo        # the supported tool (git's own docs recommend it over filter-branch)
```

**Run this on Linux (or in a Linux container), not on Windows.** git-for-Windows'
`fast-import` rejects any path containing a colon, and this history contains one
(`…/prompt_2026-02-15T05:13:58.438Z.json`). On Windows the rewrite dies with
`OSError: [Errno 22] Invalid argument` on a pipe flush inside git-filter-repo,
which reads like a Python bug and is not one. A Docker image with
`git`, `git-lfs` and `git-filter-repo` is enough.

## 1. Fresh MIRROR clone (never run filter-repo on a working clone)
```bash
git clone --mirror https://github.com/tazamohd/SalisAuto-Unified.git salis-mirror.git
cd salis-mirror.git
cp -r . ../salis-mirror-BACKUP.git     # keep a backup until you've verified
```

## 2. Confirm every path the blob sits under, before rewriting
```bash
git log --all --oneline -- audits/slsdb.sql slsdb.sql
git rev-list --all --objects | grep slsdb.sql   # the authoritative list of paths to purge
```
The blob has been seen under **two** paths — `audits/slsdb.sql` and
repository-root `slsdb.sql` — and it is the *root* copy that is still in history
today. A runbook that names only one path purges nothing when the blob sits at
the other, and its verify step then "passes" vacuously. Purge every path this
command prints, not the one named below.

## 3. Remove the file from ALL history
```bash
git filter-repo --invert-paths --force \
  --path audits/slsdb.sql \
  --path slsdb.sql \
  --path user_credentials.csv \
  --path-glob '*user_credentials.csv'
```
(If more secrets are suspected, add more `--path` entries, or use
`--replace-text replacements.txt` to scrub strings.)

## 4. Verify it is gone
```bash
# The object-level grep is the real check. The path-scoped log alone can
# false-pass when the path list was wrong.
git log --all --oneline -- audits/slsdb.sql slsdb.sql     # must print NOTHING
git rev-list --all --objects | grep -c slsdb.sql          # must print 0
git rev-list --all --objects | grep -c user_credentials   # must print 0
git cat-file --batch-all-objects --batch-check | grep -c .   # sanity: objects repacked
```

## 5. Force-push the rewritten history (all branches + tags)
```bash
git push --force --mirror origin
```

## 6. GitHub-side cleanup (the part filter-repo can't do)
- Open a **GitHub Support** request to purge cached views and **PR ref blobs**
  (the dump is reachable via PR #50's refs even after the force-push).
- Close/!re-open or delete stale PRs that still reference the old SHAs.
- Confirm the blob 404s on github.com before declaring done.

## 7. Everyone re-clones
The old SHAs are gone; existing clones will conflict. Each collaborator:
```bash
# easiest: delete the local clone and clone fresh
```

## 8. Rotate every credential the dump could expose
- **Database:** rotate the Postgres password(s) in the dump's connection context.
- **App users:** force a password reset for all users in the dump (hashes are
  bcrypt/argon2 but must be treated as compromised).
- **Any API keys / secrets** present in the SQL (session secrets, tokens).
- Update `.env`/secret stores on every environment.

## 9. Close out
- The gitleaks allowlist entry for `audits/slsdb.sql` is **already removed** in
  the same change as this runbook, so there is nothing left to delete at close
  out. It had to go early rather than at close out: the entry was path-scoped to
  `audits/slsdb.sql`, and the blob also sat at the repository root, so the
  exemption never covered the copy that actually mattered and only weakened the
  rule. The `sql-database-dump` rule matches the pg_dump banner by content, so
  the root-path copy is caught with no allowlist entry at all — and a
  re-introduction under any path is caught too.
- Update `project-control/DEFECTS.json` DEF-001 residual → closed.
- Record the PDPL/SDAIA breach-notification decision per `LEGAL_REVIEW_REQUIRED.md`.
