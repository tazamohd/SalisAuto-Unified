# Discovery — security gate re-check (V5-00, checklist P0-01 step 0)

Measured 2026-10-20 on this branch after merging `origin/main` at `030326d6c` (OC-11, #149), then re-merged at `7d3eafc5d` (GV-04, #148), which changes only docs and the server lockfile. The test counts in §5 were measured there. A later merge of `f6567cc6e` (#152 retention and erasure, #134, #147) re-checked §0 and §4 only. It brought new server code and migrations, so CI on this PR is the source of truth for the server-suite count after it. The first pass was on `5b4846a1`; where that base read differently it is noted inline. Actions for people are in [`HUMAN_ACTIONS.md`](HUMAN_ACTIONS.md).

Environment:
- Node v22.22.0, npm 10.9.4.
- A full (unshallowed) clone, so history scans are complete.
- A local PostgreSQL 16 cluster with CI's two-role arrangement (owner `salis`, runtime `salis_app`) and throwaway credentials.

## 0. Instruction files, and the duplicate-migration premise

**Instruction files.** On the first pass there was no root `AGENTS.md`. `main` now has one, and it is what §5 follows. Every instruction file in the tree (`find . -name AGENTS.md -o -name CLAUDE.md`, `node_modules` and `.git` excluded):
- `AGENTS.md` (root)
- `.codex/AGENTS.md`
- `tools/opencode/AGENTS.md`
- `sites/salisco-next/site/AGENTS.md` and `sites/salisco-next/site/CLAUDE.md`: scoped to that site.

There is no root `CLAUDE.md`.

**Duplicate migration numbers.** The brief said `server/drizzle/` held two files numbered 0088 and two numbered 0099. That was true on `main` before `8cd4fe27`. That commit's message records the repair:
- it deleted nine twin migrations;
- it renumbered `0088_document_expiry_alerts` to `0103`;
- it rebuilt the snapshot chain.

Re-measured on `main` at `784b9d5fc` (2026-10-21): there are 109 migrations, `0000`–`0108`, one file per number. Since the first measurement, `0104_retention` and `0105_erasure_requests` arrived with #152, `0106_ledger_immutability` with #158, `0107_rls_initplan_promotions` with #170 and `0108_integration_center` with #151. `ls server/drizzle/*.sql | sed 's/_.*//' | sort | uniq -d` prints nothing. Nothing needs renumbering.

## 1. Auth-bypass flags — whole repository

The search was case-insensitive across the whole tree, including `legacy/`, `platform/`, `project/`, `audits/`, docker files and CI. Patterns: `AUTH_BYPASS|AUTH_DISABLED|SKIP_AUTH|DISABLE_AUTH|BYPASS_AUTH|NO_AUTH|DEV_AUTH|AUTH_OFF`, then a second pass for `DEMO_MODE|demo/login|devLogin|DEV_LOGIN|MOCK_AUTH|TEST_MODE|SKIP_OTP|OTP_BYPASS|ALLOW_ANON|INSECURE`.

| Where | Finding | Live? |
|---|---|---|
| `server/src`, `app/src`, `packages/`, root `Dockerfile`, `docker-compose.yml`, `server/Dockerfile`, `.github/`, `deploy/`, `nginx.conf`, `vercel.json` | **No bypass flag.** `server/tests/env.test.ts:36` asserts that `AUTH_BYPASS=true` is dropped by `loadEnv`. | — |
| `legacy/salis-gms/server/auth.ts:168-185` | `AUTH_BYPASS=true` turns `isAuthenticated` into `next()`. It throws only when `NODE_ENV=production`. | Legacy only. CI typechecks and tests it (`ci.yml:905`). Neither compose file nor the root Dockerfile builds or deploys it. |
| `legacy/salis-gms/server/demo-config.ts:160-165`, `legacy/salis-gms/docker-compose.yml:33` (`DEMO_MODE: "true"`) | Anonymous `POST /api/demo/login`. | Legacy only. `docs/unification/MIGRATION_MAP.md:66` records it as DROP, never ported. |
| `audits/fixes/server/middleware/auth.ts` | Reference patch. It honoured `AUTH_BYPASS` outside production. | Never wired. **Deleted 2026-10-31** with the rest of `audits/fixes/`; still readable in git history. |
| `audits/.replit:48` | `AUTH_BYPASS = "true"` under `[userenv.development]`. | Inert, since nothing in `audits/` reads it. **Removed by this PR**, so the repo no longer ships a bypass default. |

## 2. Content-Security-Policy and Permissions-Policy

**API (`server/src/app.ts:394-405`).** A real CSP is set. `@fastify/helmet` is registered with `useDefaults: false` and these directives:
- `default-src 'none'`
- `frame-ancestors 'none'`
- `base-uri 'none'`
- `form-action 'none'`

It also sets `frameguard: { action: 'deny' }`. This is the strictest workable policy for a process that serves only JSON. `server/tests/security.test.ts:24-26` asserts the header.

**SPA (`nginx.conf:7`, repeated at `:44` and `:59`).** A real CSP is set. nginx drops inherited `add_header` lines inside a nested `location`, so the block repeats. The policy:
- `default-src 'self'`
- `script-src 'self' https://cdnjs.cloudflare.com`: no `unsafe-inline`, no `unsafe-eval`
- `style-src 'self'`
- `style-src-elem 'self'`
- `style-src-attr 'unsafe-inline'`: the only relaxation, for inline `style=` attributes, not scripts
- `img-src 'self' data: https://*.tile.openstreetmap.org`
- `font-src 'self'`
- `connect-src 'self'`
- `manifest-src 'self'`
- `frame-ancestors 'none'`
- `base-uri 'self'`
- `form-action 'self'`
- `object-src 'none'`

**Are the host configs in step?** It depends on the base.
- **Original base (`5b4846a1`): no.** `app/scripts/gen-headers.mjs` generated and checked only `nginx.conf` and the root `vercel.json`. `app/vercel.json` and `app/public/.htaccess` were hand-kept and had drifted:
  - both lacked the OpenStreetMap `img-src`;
  - both had `geolocation=()`;
  - `.htaccess` allowed `style-src 'self' 'unsafe-inline'`.

  So a passing `check-headers` did not prove those two were in sync.
- **Merged tree: yes.** OC-11 (#149) brought both files under `gen-headers.mjs` (lines 138 and 148). On this tree all four host configs carry the same `img-src`, `style-src`, `geolocation=(self)` and `camera=()`, and `npm run check-headers` covers all four.
- `sites/salisauto/{vercel.json,netlify.toml}` are a separate site with a hash-pinned `script-src`.

**Camera and microphone.** OC-11 is now merged. `camera=()` and `microphone=()` stay denied on purpose (`app/security-headers.mjs:105-137`; procedure in `docs/19_SECURITY/PERMISSIONS_POLICY.md`).
- On the web, capture is an `<input type="file" capture="environment">` (`app/src/components/ui/CameraCapture.tsx`). That goes through the OS file picker, which no Permissions-Policy governs.
- On a device, capture goes through `@capacitor/camera` and `@capacitor/barcode-scanner`, which never see an HTTP header.
- `npm run check-permissions` (in `npm run gates`) fails the build if a media-capture call appears under `app/src` while the feature is denied.

**Verdict.** A real CSP is set on the API and on the SPA. No CSP change was needed.

## 3. Hard-coded secrets and committed dumps

**Working tree.** No live credential was found. The method and every hit are in `HUMAN_ACTIONS.md`. Every match was one of: a documentation example, an HTML slug, a placeholder host, an interpolated `${…}` compose password, a local-only compose default, or a CI service on `localhost`. CI's "No database dumps in the tracked tree" step (`ci.yml:1088`), run locally, printed `No database dumps or credential-hash dumps in the tracked tree.` `.gitleaks.toml` is present.

**History** (full clone, `git log --all -G<pattern>`):
- **No GitHub PAT, Slack token, Google key or live Stripe key** appears in any commit. The `AKIA` hits are a `AKIATEST…` test fixture and docs examples. The `sk_live_` hits are `sk_live_xxxx…` placeholders. The PEM-banner hits are truncated example bodies in reference docs.
- **The 2026-09 incident dump is in history under a different path than recorded.** The incident record names `audits/slsdb.sql`, but no reachable commit holds that path. The blob is at the repository root as **`slsdb.sql`** (4,397,255 bytes, added in `7ed524e94`, 2026-06-09, "Add files via upload"). It is reachable from `main` and from 140 refs in total. A purge that filters only `audits/slsdb.sql` would miss it.
- **A second dump was never recorded:** `server/var/backups/salis_auto-pre-migrate-20261003T132103886Z.dump`. It is a 330,774-byte PostgreSQL custom-format archive (`PGDMP` header), added in `d6cae206f` (2026-10-09). It is reachable from five non-`main` branches, and none of them deletes it.
  - It is not on `main`, and `server/.gitignore` has ignored `/var/` since `561fb5f4d`, so it went in on branches that predate or bypassed that rule.
  - Its contents were not inspected: the repository's `.claude/hooks/guard-destructive.py` blocks `pg_restore`, and the hook was respected.

## 4. `npm run check-migrations` (server)

```
check-migrations OK — 109 migrations, journal and files in step, tip snapshot 0108_snapshot.json present, generate reports no schema changes
```

The gate itself rejects duplicate numbers. `scripts/check-migrations.mjs:69` flags two journal entries that share a 4-digit prefix ("share the number"), and the check above it flags an entry whose number does not match its journal position. A second `0088` or `0099` would therefore fail it. This document adds no migration. On `main` at `784b9d5fc` the next free number is `0109`.

## 5. Gate and test results

Commands follow root `AGENTS.md`: from `app/` run `npm run gates && npm run typecheck && npm test`; from `server/` and `packages/contract/` run `npm run typecheck && npm test`. Results are on the merged tree.

| Package | Command | Result |
|---|---|---|
| server | `npm ci` | **pass.** It failed on `main` until #148 (`7d3eafc5d`) repaired the lockfile: `vitest`'s nested `vite@8.2.2` peer-requires an `esbuild` the lock did not carry. This branch carried the same repair before #148 landed; after merging `main` it no longer differs. |
| server | `npm run typecheck` | **pass**, 0 errors |
| server | `npm run check-migrations` | **pass**, see §4 |
| server | `npx vitest run` (PostgreSQL 16) | **229 files: 216 pass, 13 fail. 3,753 tests: 3,717 pass, 36 fail.** These are `main`'s failures, the same 36 that #148 reported. This PR changes no server code. By file: `promotions` 15, `bi-reports` 5, `seed-fidelity` 4, `customer-notification-preferences` 2, `job-timer` 2, and one each in `commissions`, `customer-self-scope`, `document-verification`, `golden-path-1-money`, `portal-supplier`, `rls-initplan`, `schema-parity`, `transitions`. |
| packages/contract | `npm run typecheck`, `npm test` | **Not applicable.** `packages/contract/package.json` has no `scripts` block. It is typechecked through `server/` and `app/`. |
| app | `npm run gates` (now including `check-permissions`) | **pass** |
| app | `npm run typecheck` | **pass**. The duplicate key in `ar-overrides.ts` reported on the first pass is fixed on `main`. |
| app | `npm run lint:css`, `npm run lint:a11y` | **pass** |
| app | `npx vitest run` | **266 files passed (266); 5,556 passed and 1 expected-fail (5,557)** |
| app | `npm run build` then `npm run check-bundle` | Build **passes**. Bundle budget **fails**: the entry chunk `index-*.js` is 302.9 kB against a 300 kB budget. This is identical on `main`. In CI it is the step that stops "Typecheck, build and gates", so the later gate steps are skipped there. |
| repo | `node tools/docs/check.mjs` | **Fails with 1,331 problems, all already on `main`**: 1,266 unclassified legacy docs, 51 broken links, 12 unbalanced fences, 1 stale count, and the generated-docs-stale set. None names a file this PR adds; the `salis/` rule clears the two that did. Regenerating `main`'s stale set rewrites about 70 files and belongs to the documentation owner, so it is not done here. |

Not run:
- Playwright e2e and live e2e. This PR changes no runtime code.
- The `legacy/salis-gms` suite. It is green in CI on `main`, and nothing under `legacy/` was touched.

## 6. Government or third-party access

None was reached. This PR touches only docs, `tools/docs/lib/migration.mjs`, and one inert `.replit` line. A "checked, none found" line is added to `docs/gov-access/REGISTER.md`.
