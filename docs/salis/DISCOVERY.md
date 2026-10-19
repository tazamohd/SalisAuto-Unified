# Discovery — security gate re-check (V5-00, checklist P0-01 step 0)

Measured 2026-10-19 on `5b4846a1`.
- Environment: Node v22.22.0, a local PostgreSQL 16 cluster, CI's two-role arrangement (owner `salis`, runtime `salis_app`) with throwaway credentials.
- Actions for people are in [`HUMAN_ACTIONS.md`](HUMAN_ACTIONS.md).

## 0. Brief vs. repository — two mismatches

- **There is no `AGENTS.md` or `CLAUDE.md` at the repository root.** The only files with those names are `.codex/AGENTS.md`, which says it "supplements the root `AGENTS.md`" that does not exist, and `tools/opencode/AGENTS.md`. So the "test and gate commands" below are the ones `.github/workflows/ci.yml` runs for each package.
- **`server/drizzle/` has no duplicate numbers.** The brief says two files share 0088 and two share 0099. On this tip the directory holds 90 migrations, `0000`–`0089`, one per number. The only `0088` is `0088_saas_plans.sql`, and no `0099` exists. `ls server/drizzle | sed 's/_.*//' | sort | uniq -d` prints nothing. The audit the brief came from was probably taken on another branch.

## 1. Auth-bypass flags — whole repository

The search was case-insensitive across the whole tree, `legacy/`, `platform/`, `project/`, `audits/`, docker files and CI included. Patterns: `AUTH_BYPASS|AUTH_DISABLED|SKIP_AUTH|DISABLE_AUTH|BYPASS_AUTH|NO_AUTH|DEV_AUTH|AUTH_OFF`, then a second pass for `DEMO_MODE|demo/login|devLogin|DEV_LOGIN|MOCK_AUTH|TEST_MODE|SKIP_OTP|OTP_BYPASS|ALLOW_ANON|INSECURE`.

| Where | Finding | Live? |
|---|---|---|
| `server/src`, `app/src`, `packages/`, root `Dockerfile`, `docker-compose.yml`, `server/Dockerfile`, entrypoints, `.github/`, `deploy/`, `nginx.conf`, `vercel.json` | **No bypass flag.** `server/tests/env.test.ts:36` asserts that `AUTH_BYPASS=true` is dropped by `loadEnv`. | — |
| `legacy/salis-gms/server/auth.ts:168-185` | `AUTH_BYPASS=true` turns `isAuthenticated` into `next()`. It throws in production only. | Legacy only. CI typechecks and tests it (`ci.yml:905`). Neither compose file nor the Dockerfile builds or deploys it. |
| `legacy/salis-gms/server/demo-config.ts:160-165`, `legacy/salis-gms/docker-compose.yml:33` (`DEMO_MODE: "true"`) | Anonymous `POST /api/demo/login`. | Legacy only. `docs/unification/MIGRATION_MAP.md:66` records it as DROP, never ported. |
| `audits/fixes/server/middleware/auth.ts` | Reference patch. It honours `AUTH_BYPASS` outside production. | Not wired. `audits/` has no server source. |
| `audits/.replit:48` | `AUTH_BYPASS = "true"` under `[userenv.development]`. | Inert, since nothing in `audits/` reads it. **Removed in this task**, so the repo no longer ships a bypass default. |

## 2. Content-Security-Policy

**API (`server/src/app.ts:383-394`).** A real CSP is set. `@fastify/helmet` is registered
with `useDefaults: false` and these directives:
- `default-src 'none'`
- `frame-ancestors 'none'`
- `base-uri 'none'`
- `form-action 'none'`

It also sets `frameguard: { action: 'deny' }`. This is the strictest workable policy for a process that serves only JSON. `server/tests/security.test.ts` covers it, and that test passed in the run below.

**SPA (`nginx.conf:7`, repeated at `:44` and `:59`).** A real CSP is set. nginx drops inherited `add_header` lines inside a nested `location`, which the comment at `:37` explains. That is why the block repeats. The policy:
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

The same value is generated from `app/security-headers.mjs` into `vercel.json`, `app/vercel.json` and `app/public/.htaccess`. `npm run check-headers` (inside `npm run gates`) passed, so those copies are in sync. `sites/salisauto/{vercel.json,netlify.toml}` use a hash-pinned `script-src`.

**Camera and microphone (OC-11).** `Permissions-Policy` sets `camera=()` and `microphone=()` (`nginx.conf:12`, `app/security-headers.mjs:102-113`). This does not block the app's capture paths:
- On the web, `app/src/components/ui/CameraCapture.tsx:130` uses `<input type="file" capture="environment">`. The OS file picker handles that, and it needs no `camera` permission.
- On mobile, `app/src/lib/capture.ts` uses `@capacitor/camera` and `@capacitor/barcode-scanner`. Those get native OS permission and are served from the app bundle, not through nginx.
- Nothing in `app/src` calls `getUserMedia` or uses `MediaRecorder`.

No ID in the repository is labelled `OC-11`, so this check rests on the capture code itself.

**Verdict.** A real CSP is set on both the API and the SPA. Nothing needed fixing.

## 3. Hard-coded secrets and committed dumps

No live credential was found at the tip. File-level detail is in `HUMAN_ACTIONS.md`. What was checked:
- Patterns: GitHub PAT, AWS, `sk-`/`sk_live_`, Slack, Google key, PEM private key, JWT, DB URL with a password. Every hit was a documentation example, an HTML slug, a placeholder host, or a CI `localhost` service.
- No `.env`, key or keystore file is tracked.
- CI's "No database dumps in the tracked tree" step (`ci.yml:1088`), run locally, printed `No database dumps or credential-hash dumps in the tracked tree.`
- `.gitleaks.toml` is present.
- History could not be checked, because this clone is shallow. The `audits/slsdb.sql` purge (U2) is still a human action.

## 4. `npm run check-migrations` (server)

```
check-migrations OK — 90 migrations, journal and files in step, tip snapshot 0089_snapshot.json present, generate reports no schema changes
exit=0
```

The gate itself rejects duplicate numbers. `scripts/check-migrations.mjs` flags any two journal entries that share a 4-digit prefix ("share the number"), and any entry whose number does not match its journal position. So a second `0088` or `0099` would fail the gate. On this tip there is none, and nothing needs renumbering. This task wrote no migration. The next free number is `0090`.

## 5. Gate and test results (real counts)

| Package | Command | Result |
|---|---|---|
| server | `npm run check-migrations` | **pass**, see §4 |
| server | `npm run typecheck` | **pass**, 0 errors. A first run showed 316 errors only because `packages/contract` had no `node_modules`. CI runs `npm ci` there first, and after doing the same the count was 0. |
| server | `npx tsx scripts/migrate.ts` (NODE_ENV=test) | `migrations applied` |
| server | `npx vitest run` (PostgreSQL 16 available) | **218 files passed (218), 3614 tests passed (3614)**, 1676 s |
| app | `npm run gates`: registry, expand-assertions, check-no-fake, check-tokens, check-ux, check-i18n, check-a11y, check-headers, check-icons, check-native, check-store | **pass**, exit 0 |
| app | `npm run lint:css` | **pass**: "logical-css: clean — no physical-direction utilities in src/" |
| app | `npm run lint:a11y` | **pass**: "a11y-copy: clean — every aria-label goes through t()" |
| app | `npx vitest run` | **264 files passed (264), 5547 passed and 1 expected-fail (5548)**, 304 s |
| app | `npm run typecheck` | **FAIL, 1 error**: `src/data/ar-overrides.ts(8376,3): TS1117`, a duplicate key at lines 3 and 8376 with different Arabic values. It was already present at the tip and is not touched by this task. See `HUMAN_ACTIONS.md`. |

Not run:
- Playwright e2e and live e2e. They need a browser-driven stack, and this task changed no runtime code.
- The `legacy/salis-gms` suite. Legacy was not touched.

## 6. Government or third-party access

None was reached. This task touches only docs and an inert `.replit` line. `docs/gov-access/REGISTER.md` does not exist in this repository, so it was neither read nor created.
