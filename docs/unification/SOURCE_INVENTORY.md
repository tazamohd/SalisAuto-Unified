# SOURCE_INVENTORY

Phase 0 evidence scan, 2026-09-05. Every Salis/SLS/SLIS/SISP/SalisAuto source that was
searched for, what was found, and its exact state at the moment of the scan.

Discovery method: recursive `.git` search under `C:\Users\Salisco` (depth 4), Git remotes and
worktrees of every repository found, and the full authenticated GitHub repository list for
owner `tazamohd` (16 repositories, `gh repo list`). Every repository in that list was probed
for size, default branch, last push and top-level tree before being included or rejected.

---

## 1. The decisive finding

**The consolidation this task asks for already exists in part.** GitHub repository
`tazamohd/sicine` (private) is a monorepo assembled on **3 September 2026** from all 16
`tazamohd` repositories. Its root `README.md` carries the provenance table for every folder.

`sicine` is a **co-location** monorepo, not a unified product: the imported lines sit
side by side under `legacy/`, `apps-v2/`, `platform/`, `audits/` and `tools/`, each with its
own stack, schema and identity model. The consolidation work it performed — deciding what to
import, excluding empty and duplicate repositories, excluding tracked secrets — is real and
should not be redone. The *unification* work — one identity model, one schema, one design
system, one API contract — has not been done and is what remains.

`SalisAuto-Unified` was therefore seeded from `sicine` rather than assembled from scratch, so
that its consolidated history and provenance branches are preserved. See
`ARCHITECTURE_DECISIONS.md` ADR-001 for why the destination is a new repository rather than
`sicine` itself.

---

## 2. Local working trees found

| Path | Repo | Branch | HEAD | Dirty | Status |
|---|---|---|---|---|---|
| `C:\Users\Salisco\OneDrive\Desktop\SlClNe` | `tazamohd/SlClNe` (+ `sicine` remote) | `ux/page-upgrade` | `7d83317a` 2026-09-05 16:39 | 22 untracked | **Required source. Preserved read-only.** 15 architecture docs existed only here; 17 commits of site/brand/i18n/e2e work existed only here. Both migrated. |
| `C:\Users\Salisco\SlClNe` | `tazamohd/SlClNe` | `main` | `b7375f65` 2026-09-05 18:40 | clean | Second clone, ahead of the Desktop clone on `main`. Merged. |
| `C:\Users\Salisco\SALIS-GMS` | `tazamohd/SALIS-GMS` (+ `slclne` remote) | `clean-source` | `e3a60a40` 2026-09-02 05:15 | 13 modified | Garage Management System. Already imported into the consolidated root at `legacy/salis-gms/`. Preserved read-only. |
| `C:\Users\Salisco\AppData\Local\Temp\...\sicine-site` | `tazamohd/SlClNe` worktree | `site/salisauto-resources-scenes` | `b2403676` | — | Temporary worktree of the Desktop clone. Not a separate source. |

No other `.git` directory exists under `C:\Users\Salisco` to depth 4 apart from
`.claude/awesome-design-md`, which is unrelated tooling.

`C:\Users\Salisco\OneDrive\Desktop\PROJECT` and `...\New folder` are **not** repositories.
They hold documentation bundles, screenshot archives, knowledge-base starters and vehicle-data
templates. They are evidence sources, not code sources, and were not imported.

### Uncommitted user work — preserved, not destroyed

The Desktop `SlClNe` tree held 22 untracked paths. They were triaged, not swept:

- **15 architecture documents** (`docs/AI_GOVERNANCE.md`, `BACKUP_RESTORE.md`, `DATABASE.md`,
  `DATA_MODEL.md`, `DEPLOYMENT.md`, `DISASTER_RECOVERY.md`, `DOCS_INDEX.md`,
  `ERROR_HANDLING.md`, `FILES_STORAGE.md`, `I18N_RTL.md`, `MOBILE_RESPONSIVE.md`,
  `NOTIFICATIONS.md`, `OBSERVABILITY.md`, `OPERATIONS.md`, `STATE_MACHINES.md`) existed in no
  repository at all. Copied into the unified repo verbatim; the source files were left in place.
- 7 remaining paths are shell-quoting accidents (`$n`, `({js`, `{`,
  `e.tagName.toLowerCase()`, `app/768`, `cw`, `app/e2e2-fails.json`). Left untouched in the
  source tree; not imported.

Three equivalent 0-byte accident files that had been *committed* in the consolidated history
(`{const`, `sites/salisauto/console.log('pages`, `sites/salisauto/m[1]))`) were removed from
the unified repo.

---

## 3. Remote repositories — all 16, with the include/reject decision

| Repository | Vis. | Size | Last push | Decision | Reason |
|---|---|---|---|---|---|
| `sicine` | private | 414 MB | 2026-09-05 | **SEED** | The 2026-09-03 consolidation of all 16 repos. Basis of the unified working tree. |
| `SlClNe` | public | 52 MB | 2026-09-05 | **MERGED** | The live product line (React app, Express server, e2e, CI). Newer than the seed on `main` and on `ux/page-upgrade`; both merged in. |
| `SALIS-GMS` | public | 206 MB | 2026-09-04 | **IMPORTED** (via seed) | Garage Management System, Replit-era, newest line. Present at `legacy/salis-gms/`. Other lines on `import/salis-gms/*` branches. |
| `GMS` | public | 1.9 MB | 2026-08-28 | **IMPORTED** (via seed) | Design-system rebuild scaffold. Present at `legacy/gms-design-system/`. |
| `platform` | public | 0.9 MB | 2026-06-30 | **IMPORTED** (via seed) | Vite ERP scaffold, 16 pages. Present at `legacy/erp-scaffold/`. |
| `platformgf` | private | 21 MB | 2026-07-16 | **IMPORTED** (via seed) | Automotive super-app plan, agents, skills, wallet module. Present at `platform/super-app/`. |
| `mnus` | public | 161 MB | 2026-09-04 | **IMPORTED** (via seed) | Platform audit reports, fixes package, design blueprint. Present at `audits/`. |
| `opncode` | private | 22 MB | 2026-06-29 | **IMPORTED** (via seed) | OpenCode command bundle, ECC agent tracker. Present at `tools/opencode/`. |
| `salisco-site` | public | 268 KB | 2026-06-08 | **IMPORTED** (via seed) | Salisco corporate site. Present at `site/`. |
| `CDX` | public | 2.7 MB | 2026-06-06 | **REJECTED** | Byte-identical in size and tree to `gpt`; both are earlier snapshots of the `mnus` line. Superseded. |
| `gpt` | public | 2.7 MB | 2026-06-06 | **REJECTED** | Same as `CDX`. Superseded by `mnus`. |
| `design` | private | 0 KB | 2026-07-15 | **REJECTED** | `.gitattributes` and `README.md` only. |
| `platform-` | public | 0 KB | 2026-06-20 | **REJECTED** | Empty repository. |
| `ss` | public | 0 KB | 2026-08-31 | **REJECTED** | Empty repository. |
| `GOO` | public | 0 KB | 2026-06-18 | **REJECTED** | Empty repository. |
| `slisco-cd` | public | 0 KB | 2026-06-07 | **REJECTED** | Empty repository. |

### Sources named in the brief that do not exist

Searched for and **not found**, locally or in the authenticated GitHub account. Recorded as
unavailable; no content was invented for them:

- `SLIS-GMS` — no repository. The name appears only as the board title inside
  `SalisAuto_Screenshot_Backlog_Evaluation.md`. The code line it refers to is `SALIS-GMS`.
- `sls` — no repository.
- `mero`, branch `salisauto-v5` — no repository, no such branch on any repository found.
- `SISP` / `SalisAuto-SP` — no repository. Spare-parts code exists inside `SALIS-GMS` and the
  root product, not as a separate repository.
- `Genesis-AI-Workspace` — no repository. Product documentation, architecture, governance and
  decision records live in `docs/` and `project-control/` of the product line itself.
- `xzgent` — no repository. The nearest thing is `tools/opencode/` (from `opncode`), which is
  agent tooling and is correctly kept out of the product dependency graph.
- `screens.rar`, `New folder7.rar` — the archives themselves were not found, but their
  extracted contents are present: `C:\Users\Salisco\OneDrive\Desktop\New folder` holds the
  **24 board screenshots dated 2026-08-27** that the backlog evaluation was written from, and
  `...\PROJECT\screens` holds **210 named product-screen PNGs** (`accounts_payable.png`,
  `ai_chatbot.png`, …), which are design evidence rather than board evidence.

The authenticated account belongs to one organization, `somotaza`, which contains **no
repositories**. A GitHub search for Genesis/SISP/mero/sls across everything the token can read
returns nothing. There is no second account or organization holding the missing sources.

### Backlog evidence

`SalisAuto_Screenshot_Backlog_Evaluation.md` was found at
`C:\Users\Salisco\Downloads\SalisAuto_Screenshot_Backlog_Evaluation.md` (171 lines). It
normalizes a 364-card board into **70 capabilities** scored out of 100 across four priority
bands, and states plainly that its titles are truncated interpretations of screenshots. It is
used as backlog evidence in `CAPABILITY_MATRIX.csv`, and its own caveat is honoured: a
capability's status there comes from code evidence in this repository, never from a card.

---

## 4. Secrets found — paths only, never values

- `C:\Users\Salisco\SALIS-GMS\.env` — tracked in the source working tree. **Must be rotated.**
- The seed consolidation already excluded `GMS/.env` and `user_credentials.csv` from the
  import and flagged both for rotation in its README. That flag stands.
- The unified `.gitignore` carries `**/.env`, `**/.env.*` (with `.env.example` and
  `.env.production.example` unignored) and `**/user_credentials.csv` at the root, so no
  subdirectory can reintroduce one.

Agent B's scan re-checks this against the unified tree; its findings are in
`docs/unification/scan/B-data-security.md`.

---

## 5. Unified destination

- **Local working tree:** `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`
- **One root `.git`, no nested repositories** — verified with `find . -mindepth 2 -name .git`.
- **Default branch:** `main`
- Source repositories and the original `SlClNe` and `SALIS-GMS` folders are untouched
  read-only migration sources. Nothing in them was deleted, reset, cleaned or renamed.

---

## 6. Addendum 2026-09-20 — second sync

The account now lists **19** repositories (three new since this inventory: `aistudio`,
`sitestest`, and `GOO`, which was empty on 2026-09-05 and now holds the Agent Company Map).
Four repositories moved after the first pass: `SlClNe` (324 commits on `main`), `sicine`
(one PR), `SALIS-GMS` (three new branches) and `salisco-site` (rebuilt on Next.js). All of it
is now in this repository. The per-repository disposition, the branch map and the delete list
are in `CONSOLIDATION_2026-09-20.md`; the README's layout table is current.
