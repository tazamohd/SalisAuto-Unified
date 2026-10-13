# Git history purge — `audits/slsdb.sql` (DEF-001 residual)

**Why:** `audits/slsdb.sql` is a production DB dump containing ~370 users' PII and
password hashes. It was removed from the working tree, but it is **still in git
history** (and in PR refs/caches), so anyone who can clone can recover it. This
runbook removes it from all history and lists the credential rotation that must
follow.

> ⚠️ This rewrites **all** history and force-pushes **all 103 branches**. It is
> destructive and coordinated. The repo owner runs it — not an agent. Tell every
> collaborator to stop pushing first, and to re-clone afterward. Do a dry run and
> keep the pre-rewrite mirror as a backup until you've confirmed the result.

## 0. Prerequisites
```bash
pip install git-filter-repo        # the supported tool (git's own docs recommend it over filter-branch)
```

## 1. Fresh MIRROR clone (never run filter-repo on a working clone)
```bash
git clone --mirror https://github.com/tazamohd/SalisAuto-Unified.git salis-mirror.git
cd salis-mirror.git
cp -r . ../salis-mirror-BACKUP.git     # keep a backup until you've verified
```

## 2. Remove the file from ALL history
```bash
git filter-repo --path audits/slsdb.sql --invert-paths --force
```
(If more secrets are suspected, add more `--path` entries, or use
`--replace-text replacements.txt` to scrub strings.)

## 3. Verify it is gone
```bash
git log --all --oneline -- audits/slsdb.sql     # must print NOTHING
git cat-file --batch-all-objects --batch-check | grep -c .   # sanity: objects repacked
```

## 4. Force-push the rewritten history (all branches + tags)
```bash
git push --force --mirror origin
```

## 5. GitHub-side cleanup (the part filter-repo can't do)
- Open a **GitHub Support** request to purge cached views and **PR ref blobs**
  (the dump is reachable via PR #50's refs even after the force-push).
- Close/!re-open or delete stale PRs that still reference the old SHAs.
- Confirm the blob 404s on github.com before declaring done.

## 6. Everyone re-clones
The old SHAs are gone; existing clones will conflict. Each collaborator:
```bash
# easiest: delete the local clone and clone fresh
```

## 7. Rotate every credential the dump could expose
- **Database:** rotate the Postgres password(s) in the dump's connection context.
- **App users:** force a password reset for all users in the dump (hashes are
  bcrypt/argon2 but must be treated as compromised).
- **Any API keys / secrets** present in the SQL (session secrets, tokens).
- Update `.env`/secret stores on every environment.

## 8. Close out
- Delete the temporary gitleaks allowlist entry for `audits/slsdb.sql` in
  `.gitleaks.toml` (it was a stopgap; once the blob is gone the allowlist must go
  too, so a re-introduction is caught).
- Update `project-control/DEFECTS.json` DEF-001 residual → closed.
- Record the PDPL/SDAIA breach-notification decision per `LEGAL_REVIEW_REQUIRED.md`.
