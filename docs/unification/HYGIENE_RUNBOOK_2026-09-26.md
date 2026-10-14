# Hygiene batch 11 — owner runbook

**Status:** OWNER ACTION REQUIRED [H] · **Date:** 2026-09-26 · **Track:** a4-hygiene (packs HY1, HY2, HY3)

The hygiene PR removes directories and adds Git LFS tracking. Two things in it cannot be done from a branch:

- publishing archive tags, which needs someone with push rights on tags;
- rewriting history, which needs an owner decision and a force-push to `main`.

This page lists those steps as exact commands.

## 1. Archive tags for the removed directories (HY1, HY2)

Every removed directory is intact at `7d58be6acc5e23d7ad136853f82c551c6835d75a`, the `main` commit this batch branched from (merge of PR #56). Tag that commit, not a later one: after the hygiene PR merges, `main` no longer contains these paths.

```sh
git fetch origin main
BASE=7d58be6acc5e23d7ad136853f82c551c6835d75a
git cat-file -e "$BASE^{commit}" || { echo "base commit missing — fetch it first"; exit 1; }

git tag -a archive/apps-v2                  "$BASE" -m "apps-v2/ (Prisma rewrite) before removal in hygiene batch 11"
git tag -a archive/legacy-erp-scaffold      "$BASE" -m "legacy/erp-scaffold/ before removal in hygiene batch 11"
git tag -a archive/legacy-gms-design-system "$BASE" -m "legacy/gms-design-system/ before removal in hygiene batch 11"
git tag -a archive/sites-salisco            "$BASE" -m "sites/salisco/ static site before removal in hygiene batch 11"
git tag -a archive/sites-design-studies     "$BASE" -m "sites/design-studies/ (The Floor in 2030) before removal in hygiene batch 11"
git tag -a archive/app-salisco              "$BASE" -m "app/salisco/ before removal in hygiene batch 11"
git tag -a archive/app-fitness-landing      "$BASE" -m "app/fitness-landing/ before removal in hygiene batch 11"

git push origin \
  archive/apps-v2 archive/legacy-erp-scaffold archive/legacy-gms-design-system \
  archive/sites-salisco archive/sites-design-studies archive/app-salisco archive/app-fitness-landing
```

To recover one later, for example: `git archive archive/apps-v2 apps-v2 | tar -x`, or `git checkout archive/apps-v2 -- apps-v2`.

`legacy/salis-gms/` is **not** removed. The ZATCA port is reading it in parallel, and its CI job (`legacy/salis-gms / Typecheck, test and build`) stays.

### Proof the removals were unreferenced (recorded 2026-09-26)

| Check | Result |
|---|---|
| `.github/workflows/*` | Only the removed `apps-v2`, `legacy-erp-scaffold` and `legacy-gms-design-system` jobs in `ci.yml` named these paths. They were removed with the directories. |
| Docs links | No Markdown link anywhere in the repository targets a removed path. The prose mentions in `README.md` and `docs/I18N_RTL.md` were updated. The mentions in `docs/unification/*` are dated history and were left as written. |
| Registries (`project-control/`, `tools/docs`, `app/scripts`) | No reference. |
| `vercel.json` / `netlify.toml` | `sites/design-studies/vercel.json` was the directory's own file. No other config builds from a removed path. |
| Vercel (team `salis`) | Four projects are linked to this repository: `salisauto-unified` (Vite, serves `salisauto.app`), `salisauto-app` (Vite, `app/`), `saleisco-com` (Next.js, `sites/salisco-next/site`) and `salisauto-marketing` (static). None of them uses a removed directory. The Vercel API does not return each project's root directory, so the mapping is inferred from framework and build configuration. **[H]** Confirm under *Project → Settings → Build and Deployment → Root Directory* that no project points at `sites/design-studies` or `sites/salisco`. |

`site/` and `sites/salisco-next/` are kept because both are still deployed: `site/` goes to Hostinger through `deploy-hostinger.yml`, and `sites/salisco-next/` is deployed by the Vercel project `saleisco-com`.

## 2. Hostinger deploy (HY2)

`deploy-hostinger.yml` now waits for the `CI` workflow to finish green on a push to `main`. It then deploys the exact commit CI tested, and only when that commit changed `site/`. The temporary DNS debug step was removed.

**[H]** If the `getaddrinfo EAI_AGAIN` failure that step was investigating is still open, set `HOSTINGER_FTP_SERVER` to a bare hostname: no scheme, no path, no trailing whitespace.

## 3. Git LFS history migration (HY3)

The root `.gitattributes` now routes binaries under `audits/video-series/`, `project/spec-shots/` and `project/2/` through LFS, but **for new commits only**. Existing blobs, both in history and at the current tip, are still ordinary Git objects, so the clone is still roughly 257 MB of `.git`.

Rewriting history changes every commit SHA from the first affected commit onward. Every open branch and PR has to be rebased or recreated afterwards. Do it in a quiet window.

```sh
# 0. Announce a freeze; make sure nothing is mid-merge. Install git-lfs >= 3.
git lfs install

# 1. Work on a fresh mirror clone, never on a working checkout.
git clone --mirror git@github.com:tazamohd/SalisAuto-Unified.git salis-mirror.git
cd salis-mirror.git

# 2. Rewrite every ref, converting only the three trees' binaries.
git lfs migrate import --everything --include="\
audits/video-series/**/*.mp3,audits/video-series/**/*.mp4,audits/video-series/**/*.wav,\
audits/video-series/**/*.m4a,audits/video-series/**/*.mov,audits/video-series/**/*.webm,\
audits/video-series/**/*.png,audits/video-series/**/*.jpg,audits/video-series/**/*.jpeg,\
audits/video-series/**/*.pdf,audits/video-series/**/*.xlsx,\
project/spec-shots/**/*.png,project/spec-shots/**/*.jpg,project/spec-shots/**/*.jpeg,project/spec-shots/**/*.webp,\
project/2/**/*.pdf,project/2/**/*.xlsx,project/2/**/*.png,project/2/**/*.jpg,project/2/**/*.jpeg,project/2/**/*.mp4"

# 3. Check: pointers at the tip, and the size drop.
git lfs ls-files --all | head
git count-objects -vH

# 4. Publish. Branch protection on main must allow the force-push for this one operation.
git push --force --all
git push --force --tags
git lfs push --all origin
```

Afterwards:

- Re-apply branch protection.
- Tell everyone to re-clone. `git pull` onto rewritten history produces duplicate commits.
- GitHub keeps the old objects until its own garbage collection runs. Ask GitHub Support to purge them if the size matters for billing.
- Check that the archive tags from §1 still resolve. `--everything` rewrites tags too, so each tag keeps its tree under a new SHA.

## 4. Root npm workspaces (HY3), deliberately not done

This pack allowed root workspaces only if `app`, `server` and `packages/contract` would build and test identically, and Vercel's `app/` build would be unaffected. That condition is not met, so no root `package.json` was added.

- **Vercel.** The root `vercel.json` runs `cd app && npm install`. With a root `package.json` declaring workspaces, npm installs the whole workspace from the root and hoists dependencies. Vercel projects rooted at `app/` then resolve modules differently from today, and `app/package-lock.json` stops being the lockfile that is read.
- **CI.** Every CI job runs `npm ci` against a per-package lockfile (`cache-dependency-path: app/package-lock.json`, `server/package-lock.json`, `packages/contract/package-lock.json`), and `npm audit` runs per lockfile. Workspaces replace those three lockfiles with one root lockfile, which changes every job's install step and cache key in the same PR.
- **Dependency versions.** The lockfiles disagree on shared tooling. `app` resolves `vitest` 3.2.7 and `@types/node` 26.1.2, while `server` resolves `vitest` 4.1.11 and `@types/node` 22.20.1. A single root lockfile would hoist one version of each and nest the other, so at least one package would test under a different resolution than today. That is not "identical". (`zod` and `typescript` already agree at 3.25.76 and 5.9.3.)

Revisit it as its own change that moves CI, the audit step and the Vercel install command together.
