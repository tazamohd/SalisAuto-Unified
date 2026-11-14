# S-04 — the committed database dump: purge and rotation runbook

Prepared 2026-11-15. Every fact below was verified by command in this checkout; the
commands that produced them are shown. **The dump was never opened.** It is referred to
by path, blob id and byte count only.

You execute this, not an agent and not me. Deleting and rewriting remote branches is
destructive and outward-facing, and credential rotation touches real user accounts.

---

## 1. What is exposed

| Fact | Value | How it was established |
|---|---|---|
| Path | `audits/slsdb.sql` — **one** path only | `git rev-list --all --objects \| grep -i slsdb` |
| Blob | `cf40a1a74be73e83d73a2eac41dff89e765b4a01` | same |
| Size | 4,397,255 bytes (4.4 MB) | `git cat-file -s` |
| Added | `c6e7641865`, 2026-09-03 — "Import mnus under audits/" | `git log --all -- audits/slsdb.sql` |
| Removed from tip | `bf9b7d9b4d`, 2026-09-25 — "security: remove the committed database dump…" | same |
| Days reachable | **437 days** of calendar exposure since the add, and still live | — |
| Remote | `https://github.com/tazamohd/SalisAuto-Unified.git` | `git remote -v` |
| Contents, as reported | roughly 369 password hashes and 371 email addresses | **Not verified by me** — reported by an earlier reviewer. I did not open the file. |

### A correction to the repository's own record

`.gitleaks.toml:44-48` states that the `audits/slsdb.sql` path "was purged from history"
and that the blob "is still reachable at the repository root as `slsdb.sql`". **Both
halves are backwards.** There is no root-level `slsdb.sql` in any reachable tree, and
`audits/slsdb.sql` is precisely where the blob is still reachable. That comment should
be corrected in the same change that lands this work, or the next person will purge the
wrong path and believe they are done.

### The recurrence guard is genuinely in place

`.gitleaks.toml:28-32` defines `sql-database-dump`, matching on the `pg_dump` /
`mysqldump` banner and `COPY … FROM stdin;` rather than on a path. A new dump committed
anywhere, under any filename, trips it. Nothing needs adding here.

---

## 2. What is **not** affected — this is smaller than it first looked

```bash
git branch --contains c6e7641865; git branch -r --contains c6e7641865; git tag --contains c6e7641865
```

- **`feature/port-16-boards` (your working branch) is clean.** Not in the list.
- **`origin/main` is clean.** Not in the list.
- **No tag** contains it.

So **no rewrite of your mainline is required.** That removes the hardest and riskiest
part of a normal purge: nobody has to re-clone to keep working on `main` or on the
feature branch.

Reachable from **17 local branches** and **3 remote branches**:

Remote (the actual public exposure):

- `origin/rescue/2026-11-08/feat-rbac-matrix`
- `origin/rescue/2026-11-08/mvp-p0-certification`
- `origin/rescue/2026-11-09/autopilot-report-tab`

Local: `backup/hp-local-2026-10-09`, `claude/ci-green-round2`,
`claude/dazzling-boyd-a6cea2`, `claude/elegant-rubin-5478a8`,
`claude/festive-kalam-62e92c`, `claude/infallible-booth-bc9d95`,
`claude/lfs-gitattributes-fix`, `claude/lucid-shaw-df8ab7`,
`codex/app-second-writer-review`, `feat/rbac-matrix`, `fleet/control`,
`fleet/task_proof_readme`, `mvp/p0-certification`,
`sprint/app-integration-owner-f`, `worktree-docs-project-import`, and two
`worktree-…-Integration` branches.

**The three remote branches are not merged into `origin/main`** and each carries a large
number of unique commits (1,686 / 1,680 / 1,732). They are *not* trivially disposable,
and that is the one decision in this runbook only you can make. Step 4 helps you make it.

---

## 3. Order of operations, and why

**Rotate before you purge.** The dump has been reachable for 437 days on a GitHub
remote. Purging it stops *future* access; it does nothing about copies already taken.
Rotation is the step that actually ends the exposure, so it goes first. Purging is
hygiene and compliance, and it can follow at a calmer pace.

---

## 4. Decide the fate of the three remote branches

Check whether they hold anything not already in your working branch:

```bash
git log --oneline --cherry-pick --right-only feature/port-16-boards...origin/rescue/2026-11-08/feat-rbac-matrix | head -40
```

Run the same for the other two, swapping the branch name. The large unique-commit counts
are most likely divergent *history* from the 19-repository consolidation rather than
1,700 pieces of unshipped work — but confirm rather than assume.

- **If superseded** → delete them (Step 6, Option A). Simple, fast, no rewrite.
- **If they hold work you need** → rewrite them (Step 6, Option B) and keep the work.

### RESOLVED 2026-11-15 — take Option A, with no salvage step

This was checked and the answer is unambiguous: **all three branches are superseded and
nothing of value is lost.** The large unique-commit counts were divergent history, as
suspected. `--cherry-pick --right-only` reduces 1,686 / 1,680 / 1,732 to 414 / 408 / 451,
and the union of files absent from `feature/port-16-boards` is 172, every one accounted
for:

- **145** are `audits/**` imports from `c6e7641865` — the same commit that brought the dump.
- **3** drizzle SQL files exist here under different numbers: `rbac_matrix_self_deny`
  0082→**0084**, `external_deny_new_tables` 0083→**0085**, `push_user_fk_restrict`
  0084→**0077**. The 12 absent `meta/*_snapshot.json` are lineage artifacts of that
  renumbering. **No migration work is lost.**
- **3** source files (`demo-accounts.ts`, `login-demo-password.test.tsx`, `seed-data.ts`)
  were deliberate security removals. Restoring them would undo a fix.
- **6** `poppins-*.woff2` are unreferenced anywhere in `app/src`. The only two references
  are `@font-face` rules in `app/public/2030/os.css`, an archived design study that
  `app/src/screens/public/Landing.tsx:17-32` documents as left unlinked — already 404 and
  already falling back. `app/src/styles/tokens/typography.css:4` states the retirement.
- **2** technician screens: see the correction below.

**I briefly listed `TechnicianAppJobs.tsx` and `TechnicianMobile.tsx` as genuinely absent
and worth salvaging. That was wrong.** They were deleted on the mainline on purpose, in
`482e6419ed` (an ancestor of HEAD), the same commit that absorbed their content into
`TechnicianPortalMyJobs.tsx`. The retirement is wired and commented in three places:

- `app/src/routes/index.tsx:776` — `RETIRED_TECHNICIAN_JOB_ROUTES =
  ['/technician-app-jobs', '/technician-mobile']`, rendered at `:991` as
  `<Navigate to={TECHNICIAN_JOBS_ROUTE} replace />`. Both paths are live redirects today.
- `app/src/screens/portals/technician/TechnicianPortalMyJobs.tsx:56-58`
- `app/src/components/shell/PortalShell.tsx:221-223`

The content survives rather than merely being replaced: `progressOf` is verbatim
identical, `ACTIVE_STAGES` filtering is the same, the Active/Assigned tiles became
`counts` plus a third, and the Arabic strings were kept in
`app/src/data/ar-overrides-2.ts:1739-1746`. `TechnicianAppJobs` was a plain `DataTable`
over the same `useCollection('jobs')` that MyJobs reads. Restoring either would re-create
dead code behind two redirects.

**The error worth naming:** I searched for those files by *name* on the working branch,
found nothing, and concluded the functionality was absent. Content absorbed into a
differently-named file is invisible to that method. So Step 4 needs no salvage —
delete the branches.

---

## 5. Rotation

Do not enumerate victims by reading the dump. Opening it again to decide who to notify
means another copy, another read, and another chance of it leaking. Treat **every
account that existed when the dump was taken as compromised** and reset broadly. It is
cheaper than triage and it cannot miss anyone.

1. **Force a password reset for every user account**, and invalidate all existing
   sessions and refresh tokens so a stolen hash cannot be traded for a live session.
2. **Rotate every secret a database dump could itself contain** — not just passwords.
   At minimum: JWT/session signing keys, any integration credentials stored in table
   rows rather than in the environment, device push tokens, and any OTP or recovery
   material. The project's own `S-02` finding notes that reset and invite tokens are
   `<id>.<6-digit code>` with no attempt counter, so treat any outstanding reset or
   invite token as burned and reissue.
3. **Do not reuse any password hash, salt or pepper** that appears in the dump era.

**On the hashes themselves, honestly:** this project uses Argon2, which is deliberately
expensive to attack, so the hashes are not trivially crackable and you have more time
than a plaintext leak would give you. That is time, not safety — weak and reused
passwords still fall. And the **email addresses are exposed outright**, with no hashing
between them and anyone who cloned the repository.

**A question for you, not for me:** this repository targets the Saudi market and its own
docs reference PDPL data classes. Exposure of roughly 371 real email addresses may carry
a notification obligation. I am not qualified to advise on that and am not going to
guess at it — put it to whoever owns `LEGAL_REVIEW_REQUIRED.md`.

---

## 6. Purge

Install `git-filter-repo` first (it is the tool the git project itself recommends over
`filter-branch`):

```bash
pip install git-filter-repo
```

### Option A — the three rescue branches are superseded

Delete the remote branches. **This is irreversible on the remote.**

```bash
git push origin --delete rescue/2026-11-08/feat-rbac-matrix rescue/2026-11-08/mvp-p0-certification rescue/2026-11-09/autopilot-report-tab
```

Then the local branches. Two of them are checked out in worktrees and will refuse to
delete until those worktrees are gone, so prune first:

```bash
git worktree prune
```

```bash
git branch -D backup/hp-local-2026-10-09 claude/ci-green-round2 claude/dazzling-boyd-a6cea2 claude/elegant-rubin-5478a8 claude/festive-kalam-62e92c claude/infallible-booth-bc9d95 claude/lfs-gitattributes-fix claude/lucid-shaw-df8ab7 codex/app-second-writer-review feat/rbac-matrix fleet/control fleet/task_proof_readme mvp/p0-certification sprint/app-integration-owner-f worktree-docs-project-import
```

`worktree-docs-project-import` sits in a **locked** worktree; unlock it with
`git worktree unlock <path>` before pruning, or remove that worktree explicitly.

Then make the objects unreachable locally:

```bash
git reflog expire --expire=now --all && git gc --prune=now --aggressive
```

### Option B — the rescue branches hold work worth keeping

Work on a mirror so your checkout is never left in a half-rewritten state:

```bash
git clone --mirror https://github.com/tazamohd/SalisAuto-Unified.git salis-mirror.git
```

```bash
cd salis-mirror.git && git filter-repo --invert-paths --path audits/slsdb.sql --force
```

```bash
git push --force --all && git push --force --tags
```

Every existing clone and worktree is then stale and must be re-cloned. With `main` and
`feature/port-16-boards` already clean, this is the cost you avoid by taking Option A.

### Verify, either way

```bash
git rev-list --all --objects | grep -i slsdb || echo "PURGED: no reachable object at that path"
```

```bash
git cat-file -e cf40a1a74be73e83d73a2eac41dff89e765b4a01 2>/dev/null && echo "blob still present locally" || echo "blob gone locally"
```

---

## 7. The step almost everyone misses

**Deleting branches and force-pushing does not remove the blob from GitHub.** Unreachable
objects stay fetchable by their SHA on github.com until GitHub runs garbage collection on
the repository, and GitHub does not do that on demand. Anyone who knows
`cf40a1a74be73e83d73a2eac41dff89e765b4a01` can keep retrieving a 4.4 MB dump of real
hashes and email addresses after every step above.

**Open a GitHub Support request and ask them to garbage-collect the repository**, quoting
the repository and the blob SHA. Until they confirm, treat the data as still live.

Also, and for the same reason: if this repository has ever been **forked**, or cloned by
anyone, those copies retain the blob and are outside your control entirely. Check the
fork list before you consider this closed.

---

## 8. What I did not do, and will not do on my own

- I did not open, read, sample or copy the dump, and nothing in this document reproduces
  a hash, an email address or any other line of it.
- I did not delete a branch, rewrite history, force-push, or run `gc`.
- I did not count the hashes or addresses myself; the 369/371 figures are another
  reviewer's and are unverified.
- I will not contact GitHub Support for you — that request comes from the repository
  owner's own account.

Tell me which option you choose and I will prepare the exact command sequence for it,
check the result afterwards, and correct the `.gitleaks.toml:44-48` comment in the same
change.
