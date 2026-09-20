# CONSOLIDATION 2026-09-20 — second sync of every tazamohd source into SalisAuto-Unified

The 2026-09-05 pass (`SOURCE_INVENTORY.md`) seeded this repository from `sicine` and merged
`SlClNe` as it stood that day. Since then the account gained three repositories and four of
the existing ones kept moving. This pass brings every one of them in, records the decision for
each, and names what can be deleted.

Method: the authenticated GitHub repository list (19 repositories), a shallow or bounded clone
of each one that changed after 2026-09-05, a `git merge-base` and `git diff` against this
repository, and a listing of the Replit account (5 apps) and the Vercel team `salis4`
(5 projects).

---

## 1. What changed in this pass

| Source | State on 2026-09-05 | State on 2026-09-20 | What was done |
|---|---|---|---|
| **SlClNe `main`** | merged at `b7375f65` | `70c922a4` (PR #170), **324 commits ahead** | Merged. 97 files conflicted; every conflict was resolved in favour of SlClNe `main` (see §2). `app/` and `packages/` are now byte-identical to SlClNe `main`. |
| **SlClNe `ux/page-upgrade`** | merged (17 commits) | unchanged, never merged into SlClNe `main` | Its non-conflicting output (`sites/salisauto`, `sites/salisco`, brand and enablement docs) stays. Its `app/` snapshot is superseded (see §2). Archived as `archive/slclne-ux-page-upgrade`. |
| **sicine** | seed | PR #2 `site/salisauto-resources-scenes` (2026-09-06) | Delta merged: `sites/salisco/robots.txt`, three variant pages, `.github/workflows/site.yml`, and `sites/salisauto`'s `check.mjs`, `netlify.toml` and `vercel.json`. Its `sites/salisauto` build line predates the seven-page site on `ux/page-upgrade` (the branch was a worktree of the same clone, per `SOURCE_INVENTORY.md` §2), so the seven-page line stays and was made to pass `check.mjs`. Its `main` is archived as `archive/sicine-main`; its 8 unmerged provenance branches were pushed here under their own names (§3). |
| **SALIS-GMS** | `clean-source` `e3a60a40` imported | `clean-source` unchanged and **identical** to `legacy/salis-gms/`; three newer branches | Five branches pushed here as `import/salis-gms/*` (§3). Nothing to merge into the tree. |
| **salisco-site** | static corporate site at `site/` | rebuilt as a Next.js app, deployed on Vercel (`eb6d31e`, 2026-09-13) | Imported whole at `sites/salisco-next/` (`site/` = the Next app, `design/` = its handoff). The old `site/` is now SlClNe's saleisco.com marketing site. |
| **sitestest** (new) | — | "SALIS AUTO — The Floor in 2030" design study, deployed on Vercel (`b915e32`) | Imported whole at `sites/design-studies/`. |
| **GOO** | empty | Agent Company Map, a Vite app (`089b9bb`, 2026-09-16) | Imported whole at `tools/agent-company-map/`. |
| **aistudio** (new) | — | one commit: the Google AI Studio template README | Rejected. No content. |
| **ss** | empty | still empty | Rejected. |
| GMS, platform, platformgf, mnus, opncode, CDX, gpt, design, platform-, slisco-cd | decided on 2026-09-05 | no pushes since | Decisions stand. |

## 2. How the SlClNe conflict was resolved, and what it cost

The merge base of the two lines is `abd7a83e` (SlClNe PR #86, 2026-09-05). From there SlClNe
`main` moved 324 commits (BLK-004 buckets A–J, the Parts Network domain, tax-compliance
screens, registry regeneration, a 48k-line server change). This repository moved 202 commits,
of which the ones that touch `app/` are the `ux/page-upgrade` merge and two commits explicitly
labelled `wip: snapshot of uncommitted work` (`cbd1641d`, `d2244d50`). Both sides rewrote the
same 97 files.

Decision: **SlClNe `main` wins every conflict, and `app/` + `packages/` are taken from it
whole.** Reasons:

- The unified side of the conflicts is a 2026-09-04 work-in-progress snapshot; the SlClNe side
  is two weeks of reviewed, merged pull requests that typecheck and pass their suite.
- Keeping the snapshot's non-conflicting files while taking SlClNe's conflicting ones does not
  compile: the snapshot's `Customers.tsx`, `Vehicles.tsx`, `JobCards.tsx` depend on a
  `DataTable` and `Toast` API that only exist in the snapshot's own copies.
- Nothing is lost from history. The snapshot remains at `cbd1641d` and `d2244d50` on `main`,
  and the whole branch is archived as `archive/slclne-ux-page-upgrade`. Anyone who wants a
  piece of it (the inventory screens, the command palette, the settings shell) can cherry-pick
  from there against the current `app/`.

Verification after the merge (this container, Node 22.22.2):

| Gate | Result |
|---|---|
| `app` typecheck | clean |
| `app` unit + component suite | **4,226 / 4,226** in 136 files |
| `server` typecheck | fails in `src/routes/canned-jobs.ts`, `src/routes/workshop.ts`, `scripts/rbac-lab.ts` — **identical failures on SlClNe `main` itself** at `70c922a4`; not introduced by this merge |
| `server` suite | not run: needs a live PostgreSQL |
| e2e, `npm run gates`, docs drift check | not run here |

The unified-side server fixes from the first pass (`335c36a9`, `ccdc8219`) merged without
conflict and are retained.

## 3. Branches now held by this repository

Every line that used to live only in `sicine` or `SALIS-GMS` now has a branch here, so deleting
those repositories loses nothing:

| Branch here | Source | Tip |
|---|---|---|
| `archive/sicine-main` | sicine `main` | `84488a15` |
| `archive/slclne-main-2026-09-20` | SlClNe `main` | `70c922a4` |
| `archive/slclne-ux-page-upgrade` | SlClNe `ux/page-upgrade` | `288f5d9a` |
| `chore/update-logo` | sicine | `2b6ed337` |
| `import/gms/ecc-tools` | sicine ← GMS | `37cc4ff8` |
| `import/mnus/ruflo-install` | sicine ← mnus | `4a0866d4` |
| `import/salis-gms/main-frozen-2026-06` | sicine ← SALIS-GMS `main` | `7780dbba` |
| `import/salis-gms/scan-check-review-run` | sicine ← SALIS-GMS | `7c29ad40` |
| `import/salis-gms/sharp-clarke` | sicine ← SALIS-GMS | `6a63ef1f` |
| `import/salis-gms/clean-source` | SALIS-GMS `clean-source` | `e3a60a40` |
| `import/salis-gms/spike-public-portal-otp` | SALIS-GMS (2026-09-18) | `929257da` |
| `import/salis-gms/peaceful-goldberg-2026-09-11` | SALIS-GMS | `9eba3aee` |
| `import/salis-gms/salvage-2026-09-09` | SALIS-GMS | `a8a9149f` |
| `import/salis-gms/fervent-gauss-2026-09-04` | SALIS-GMS | `866311cd` |
| `import/slclne/wire-create-forms` | sicine ← SlClNe | `1a199fc4` |
| `site/salisauto-resources-scenes` | sicine PR #2 | `1b1662b1` |

Not ported: SlClNe's other 55 branches and SALIS-GMS's other 74 branches. They are agent
working branches from June–August 2026 (`agent-*/`, `claude/*`, `sprint*`), all older than the
mainlines that superseded them. They are the one thing deleting those two repositories would
lose; if any of them matters, push it here first with
`git push <this-repo> <remote>/<branch>:refs/heads/import/<repo>/<branch>`.

## 4. Repository disposition — the delete list

This session has no GitHub tool that deletes or archives a repository, so nothing was deleted.
Each row is a recommendation for the owner to act on at
`https://github.com/tazamohd/<repo>/settings` after this pull request merges.

| Repository | Recommendation | Why it is safe |
|---|---|---|
| `SalisAuto-Unified` | **keep** — the destination | — |
| `sicine` | delete | `main` archived, all 8 unmerged branches ported, 2026-09-06 delta merged |
| `SlClNe` | **repoint the three Vercel projects (§6) first, then archive, then delete** | `main` merged and archived; 55 agent branches not ported (§3); `salisauto.app` deploys from it today |
| `SALIS-GMS` | **archive first, delete after** | `clean-source` identical to `legacy/salis-gms/`; 5 newer branches ported; 74 agent branches not ported. **Rotate the credentials in its tracked `.env` before or when deleting.** |
| `salisco-site` | delete | imported at `sites/salisco-next/`. No Vercel project builds from it (verified 2026-09-20). |
| `sitestest` | delete | imported at `sites/design-studies/`. No Vercel project builds from it. |
| `GOO` | delete | imported at `tools/agent-company-map/`. The `agent-company-map` Vercel project was a CLI upload, not linked to the repo. |
| `mnus` | delete | imported at `audits/` in the seed |
| `GMS` | delete | imported at `legacy/gms-design-system/` and `import/gms/ecc-tools`. **Rotate the credentials in its tracked `.env` and `user_credentials.csv`.** |
| `platform` | delete | imported at `legacy/erp-scaffold/` |
| `platformgf` | delete | imported at `platform/super-app/` |
| `opncode` | delete | imported at `tools/opencode/` |
| `CDX`, `gpt` | delete | byte-identical earlier snapshots of `mnus` |
| `aistudio` | delete | a template README, nothing else |
| `ss`, `platform-`, `slisco-cd`, `design` | delete | empty |

## 5. Replit

The account holds five apps. Only one is a SALIS source:

| App | Updated | Relation | Recommendation |
|---|---|---|---|
| Garage Management System (LoginDashboard) | 2026-08-06 | The origin of `SALIS-GMS`: same Express + Drizzle + wouter + shadcn stack, same `replit.md`, 35 pages. SALIS-GMS `clean-source` (2026-09-03) has 202 pages and a 22k-line route file — it is this app plus five months of work. | Superseded. Delete after confirming nothing in it post-dates 2026-08-06 that SALIS-GMS lacks (its last update is a month older than `clean-source`, so nothing should). |
| Attached Assets Manager | 2026-07-27 | pnpm-workspace template, `replit.md` unfilled | Not a SALIS source. Owner's call. |
| Cleaning Platform Egypt | 2026-07-25 | pnpm-workspace template, `replit.md` unfilled | Not a SALIS source. Owner's call. |
| ImageAttachmentGen | 2026-05-06 | not inspected; name unrelated | Owner's call. |
| PhotoManager | 2026-03-08 | not inspected; name unrelated | Owner's call. |

This session cannot delete Replit apps. Delete from the app's menu on replit.com.

## 6. Vercel (team `salis4`) — corrected after inspecting each project's Git link

| Project | Git source today | Domains | What to do |
|---|---|---|---|
| `salis-auto-2030-landing-*` | **SlClNe `main`** (root `vercel.json`: builds `app/`, serves `/2030`) | `salisauto.app`, `www.salisauto.app` | Repoint to `SalisAuto-Unified` after PR #1 merges. This is the live product domain. |
| `saleisco-company-site` | **SlClNe `main`** (Vite) | `saleisco-company-site.vercel.app` | Repoint to `SalisAuto-Unified` after PR #1 merges. Latest deployment is BLOCKED. |
| `salisco-site-replacement-*` | **SlClNe `main`** | `salisco-site-replacement-*.vercel.app` | Repoint to `SalisAuto-Unified` after PR #1 merges. Latest deployment is BLOCKED. |
| `agent-company-map` | none (CLI upload) | `agent-company-map.vercel.app` | Optional: connect to `SalisAuto-Unified`, root `tools/agent-company-map`. |
| `public-portal-landing-*` | none (CLI upload) | `public-portal-landing-*.vercel.app` | Nothing required. |

No Vercel project builds from `salisco-site`, `sitestest` or `GOO` (the `sites` project the sitestest
README names no longer exists), so those three repositories can be deleted without any Vercel work.
`SlClNe`, on the other hand, must **not** be deleted until the three projects above are repointed,
or `salisauto.app` stops deploying.

Repointing cannot be done through the Vercel API available to this session (changing a project's Git
connection is a dashboard action). For each of the three projects: Vercel → project → Settings → Git
→ Disconnect → Connect Git Repository → `tazamohd/SalisAuto-Unified`, keep the existing root directory,
production branch `main`.

---

## 7. Outcome, end of day 2026-09-20

What actually happened after the sections above were written, so the record matches reality.

| Item | Outcome |
|---|---|
| PR #1 (this consolidation) | Merged to `main` by the owner. CI was red on merge. |
| PR #2 | Merged. Fixed every red check: the token baseline, the orphaned invariants migration (now `0027`), the OTP cleanup role in the registration test, docs and site regeneration, the secrets job's PR permission, and the marketing site's own `check.mjs` (single bootstrap script, one `<h1>` per resource page, sized logos, matching CSP hash). `main` is green on all nine checks. |
| `SlClNe` | **Deleted by the owner** before the Vercel projects were repointed. Nothing of `main` or `ux/page-upgrade` was lost: both are on `archive/slclne-main-2026-09-20` and `archive/slclne-ux-page-upgrade` here. Its 55 agent branches are gone unless the owner's local clone holds them; GitHub can restore a deleted repository for 90 days. |
| `sicine` | Deleted by the owner. `archive/sicine-main` and its 8 provenance branches live here. |
| `platformgf` | Re-verified: `main` is byte-identical to `platform/super-app/` (254 files). Its `gms` branch is a committed `node_modules` folder, nothing else. Both extra branches preserved as `import/platformgf/*`. Safe to delete. |
| `user_credentials.csv` | Removed from the tip of `import/mnus/ruflo-install`. Still in that branch's history and in the public `mnus`/`CDX`/`gpt` repositories until those are deleted. The 7 demo accounts must be re-passworded wherever they still exist. |
| `GMS/.env` | Holds a `localhost` database URL and a `SESSION_SECRET`. Rotate the secret only if GMS was ever deployed. |

### Hosting, corrected a second time

Section 6 said three Vercel projects served `salisauto.app`. They were *linked* to it, but the
domain's DNS pointed at **Netlify**, so the live site was a Netlify deploy of SlClNe that could
never update again once SlClNe was deleted. The cutover done today:

1. New Vercel project **`salisauto-unified`**, linked to `tazamohd/SalisAuto-Unified`,
   production branch `main`, root `vercel.json` (builds `app/`). Production deployments of
   `main` are READY.
2. `www.salisauto.app` (primary) and `salisauto.app` (308 → `www`) attached to it, after the
   owner detached them from the old project.
3. The owner switched the registrar's nameservers from Netlify's (`*.nsone.net`) to
   `ns1.vercel-dns.com` / `ns2.vercel-dns.com`. Verified live at 20:59 UTC: both hosts resolve
   to Vercel and answer with `server: Vercel`; the apex redirects to `www`.

Every push to `main` now deploys `salisauto.app`.

### Left for the owner

- Delete on GitHub: `mnus`, `CDX`, `gpt`, `GMS`, `platform`, `platformgf`, `opncode`,
  `salisco-site`, `sitestest`, `GOO`, `aistudio`, `ss`, `platform-`, `slisco-cd`, `design`.
  Archive or delete `SALIS-GMS` (its 74 agent branches are the only thing not ported).
- Delete the Replit app "Garage Management System (LoginDashboard)"; decide on the four
  non-SALIS apps.
- Delete the Netlify site and DNS zone for `salisauto.app`, and the three idle Vercel projects
  (`salis-auto-2030-landing-*`, `saleisco-company-site`, `salisco-site-replacement-*`).
- Known, pre-existing: `server` typecheck fails locally in `src/routes/canned-jobs.ts`,
  `src/routes/workshop.ts` and `scripts/rbac-lab.ts` exactly as on SlClNe's last commit. CI's
  server typecheck job passes with its own settings. Small type annotations, not logic.
