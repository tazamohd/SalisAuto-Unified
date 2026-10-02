# RBAC Activation — Evidence Ledger

Every claim in the RBAC activation effort is pinned here to a commit and raw
command output. A claim without pasted output below is an **assumption**, not
evidence. Plans, rendered UI, fixture tests and generated ledgers are never
cited as production certification.

## Baseline (Sprint 0)

- **Commit:** `b5129f3930cbe344cbe9f115ceea4353b365aaa3`
  (`feat: NS3-NS6 collection smoke tests and fix invalid registry RBAC modules`)
- **Date captured:** 2026-10-02
- **Toolchain:** node v26.2.0, npm 12.0.2
- **Working tree at capture** (`git status --porcelain`):

```
 M docs/30_RELEASE_CERTIFICATION/NS8_ENDPOINT_TRACEABILITY_AUDIT.md
?? !mapped.has(n)
?? ({,+
?? ({,-
?? .claude/settings.json
?? CLAUDE.md
?? ['RB-04'
?? app/({,+
?? app/,
?? app/link.key
?? app/void
?? approvalLimit(r)
?? m[1])
?? names.add(n))
?? test.sh
```

### Preserved user work (S0-1 decision)

- The NS3–NS6 smoke-test block in `server/tests/collections.test.ts` was
  committed by the user in `b5129f393` before this capture — nothing to
  preserve as dirty state.
- `NS8_ENDPOINT_TRACEABILITY_AUDIT.md` carries an uncommitted user edit
  (+15/−6). It is preserved as-is; the S0-3 rewrite builds on the working-copy
  version, not HEAD.
- `.claude/settings.json`, `CLAUDE.md`, `test.sh` are user-side untracked
  files; untouched.

## S0-1 — Baseline suite runs

### app/ (exit codes are the stage's own)

| Stage | Command | Exit |
|---|---|---|
| typecheck | `npm run typecheck` | **0** |
| tests | `npm test` | **1** |
| gates | `npm run gates` | **0** |

Test summary (verbatim from the run):

```
 Test Files  5 failed | 228 passed (233)
      Tests  7 failed | 4959 passed (4966)
   Duration  115.27s
```

Gates detail: check-a11y total 0 (baseline 0); gen-headers OK (8 headers, both
deploy configs in sync); check-icons OK; check-native OK. Palette/RTL/i18n
stages all passed (exit 0 overall).

Failing app tests (all named; triage bucket in brackets):

| Test | Bucket |
|---|---|
| `src/data/ar-coverage.test.ts` — "no new override lands without a source that asks for it (ratchet)" | (b) NS3–NS6 i18n fallout |
| `src/data/ar-coverage.test.ts` — "every supplement key still appears in source" | (b) NS3–NS6 i18n fallout |
| `tests/i18n-supplement.test.ts` — "every entry still has an English source somewhere in src" | (b) NS3–NS6 i18n fallout |
| `tests/i18n-supplement.test.ts` — "never duplicates an override" | (b) NS3–NS6 i18n fallout |
| `tests/finance-report-wiring.test.tsx` — CashFlowStatement fixture case | (b) NS4 cash-flow screen |
| `tests/finance-report-wiring.test.tsx` — CashFlowStatement live case | (b) NS4 cash-flow screen |
| `tests/unit/route-shells.test.ts` — "routes every screen name a domain barrel declares": missing `crm/Customer-LTV-Analysis`, `parts/Parts-Availability` | (b) NS5/NS6 screens |
| `tests/unit/mobile-version.test.ts` — file-level failure (load/unhandled error) | (c) unrelated, to confirm |

**None of the app failures are RBAC suites.** `rbac-matrix`, `route-smoke`,
`settings-role-management`, `dashboard-role-adaptive` all passed.

### server/ (PENDING — suite running against real PostgreSQL)

| Stage | Command | Exit |
|---|---|---|
| typecheck | `npm run typecheck` | _pending_ |
| tests | `npx vitest run` (default + JSON reporter) | _pending_ |

Raw logs and the vitest JSON report will be summarised here when the run
completes; failure triage (S0-2) follows from the JSON output.

## S0-2 — Failing-test triage

App bucket counts: (b) NS3–NS6 regressions = 7, (c) unrelated = 1 file-level.
Server triage: _pending the JSON report._

## S0-3 — Parser-flagged endpoint disposition

**Result: 41/41 dispositioned, 0 DEFECTS.** Every flagged endpoint has a
working control; the parser (`tools/docs/lib/extract-api.mjs` `guardsIn()`)
flags them because it only regex-matches `requirePermission(...)` written
directly in the handler body.

Count reconciliation (verified in the generators):
- The flagged set is computed at `tools/docs/generators/control.mjs:418`
  (`noPermission`); re-running the filter yields exactly **41**
  (1128 guarded + 6 unauthenticated + 41 = 1175 ✓).
- The gap report shows only 40 rows because `control.mjs:493` truncates with
  `noPermission.slice(0, 40)` while the heading uses `.length`. The omitted
  41st row is **`GET /api/v1/security/summary`** (`server/src/routes/security.ts:66`).

Disposition summary (per-endpoint table with exact guard citations lives in
the corrected NS8 audit):

| Classification | Count | Meaning |
|---|---|---|
| PUBLIC-BY-DESIGN | 13 | login/register/OTP/forgot-password etc.; **8 of the 13 are 503 stubs** (2FA, biometric, SSO, social) |
| TOKEN-AUTHORIZED | 5 | refresh/logout/reset-password/invite — a verified token is the credential |
| IDENTITY-SELF-SERVICE | 8 | `/auth/me`, sessions, change-password, performance-reviews mine/acknowledge — `eq(..., principal.userId)` |
| SERVICE-LAYER-GUARD | 1 | `/auth/switch-role` — `RoleSwitchRefused` (`auth/service.ts:1369-1404`): prod-off, platform targets refused, `test` base role only |
| IN-HANDLER-GUARD-PARSER-MISS | 6 | customer-app wallet/notifications — `requireCustomer` helper (customer-app.ts:70) calls `requirePermission('portalcustomer','v')` + scope `self`; regex can't see inside the helper |
| SCOPE-GUARD | 3 | `/org-settings/effective` (OUTSIDE_SCOPES + assertOwnBranch), `/organization` and `/security/summary` (both deliberately ungated, S0-T13, pinned by `security-hardening.test.ts`) |
| PLATFORM-OPERATOR | 5 | `/platform/*` — `requirePlatformOperator` (platform.ts:323, 395, 476, 483, 493) |
| **DEFECT** | **0** | — |

Registry-accuracy finding: `extract-api.mjs:218` marks only `/public*` and the
two probes as unauthenticated, ignoring `isPublicAuthPath`
(`auth/routes.ts:105-111`). The real unauthenticated surface is **24
endpoints, not 6**; 18 public auth routes are mislabelled "Bearer access token
(required)" in `API_REGISTRY.json`.

Risks accepted for now (tracked, not defects):
1. `/auth/2fa/enrol|verify` and `/auth/biometric/enrol` sit in
   `PUBLIC_AUTH_PATHS` while returning 503 stubs. **If a real adapter is ever
   wired, they must move to the authenticated set first.**
2. `allowRoleSwitch` is `NODE_ENV !== 'production'` (`auth/index.ts:68`) — a
   staging box without that env allows switch-role (still `test`-base-role
   only).
3. `/organization` and `/security/summary` are ungated by policy; they should
   be recorded as explicitly-ungated in the contract so audits stop flagging
   them.

Generator fixes queued for Sprint 5 (S5-2/S5-4): remove the `slice(0, 40)`
truncation (control.mjs:493); teach `extract-api.mjs` about `isPublicAuthPath`
and the guard helpers `requirePlatformOperator`, `requireCustomer`,
`refuseNonStaff`, and scope checks.

Known citation defects in the pre-existing NS8 audit, found by direct reading
of `server/src/auth/routes.ts` and `server/src/auth/service.ts`:

- `/auth/switch-role` (handler at `auth/routes.ts:663`) has **no
  `requirePermission`**; its real control is the service refusing via
  `RoleSwitchRefused` (`auth/service.ts:1374-1404`): disabled in production,
  platform targets refused, only `SWITCHABLE_BASE_ROLE` may switch.
- `/auth/invite/:token/accept` (`auth/routes.ts:419`) is authorized by invite
  token possession alone.
- The NS8 audit cites `auth/routes.ts:711` and `:723` for both of the above;
  those lines in fact guard `GET/POST /admin/staff`
  (`requirePermission admin:v` / `admin:c`).
- The NS8 summary rows total 33 under a heading of 41, and endpoints are filed
  under PR-14, which is a lifecycle gate (`tools/docs/generators/release.mjs:55`),
  not an auth gate.

## S0-4 — Repository hygiene findings

- **`app/link.key` is a 0-byte file.** Probe (node, contents never printed):
  `size_bytes=0`, no PEM marker, not base64/hex. It is an empty shell-redirect
  artifact, **not key material**. No rotation needed. Awaiting user go-ahead to
  delete alongside the other artifacts.
- Stray untracked shell-redirect artifacts at repo root and `app/`:
  `({,+`, `({,-`, `!mapped.has(n)`, `['RB-04'`, `approvalLimit(r)`, `m[1])`,
  `names.add(n))`, `app/({,+`, `app/,`, `app/void`, `app/link.key`.
  **Deleted 2026-10-02 with explicit user confirmation** ("delete the junk
  files, they're safe to remove"). All eleven were untracked; `app/link.key`
  was verified 0 bytes before removal. `.claude/settings.json`, `CLAUDE.md`
  and `test.sh` were kept — they are user files, not artifacts.

## Verified-vs-assumed register

| Claim | Status |
|---|---|
| Contract matrix `PERMS` 34 modules × 15 roles enforced server-side via `requirePermission` in handler bodies | Verified by code reading (session 2026-10-02) |
| 137/137 collections declare a `module`; all 8 generic route shapes gated | Verified by grep + code reading |
| 185 tables RLS ENABLE+FORCE, fail-closed GUCs | Verified by migration grep |
| `publicPrincipal` / public approval-token flow | **Does not exist** (0 grep hits) — Sprint 4 designs it |
| Frontend `canScreen` fails open for screens without `SCREEN_MODULE` | Verified (`app/src/data/rbac.ts:111-118`) |
| `PERMISSION_REGISTRY.json` says 36 modules vs contract's 34 | Drift, unreconciled (S1-1) |
| NS8 audit "0 missing guards" | **Not accepted as evidence** — citation defects above; superseded by S0-3 disposition |
| `RELEASE_GATES.json` 13 PASS over a suite with 96 failures (2026-10-02 run) | Gate outputs not accepted as certification while suite exit ≠ 0 |
