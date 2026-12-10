# SALIS AUTO — implementation notes

This repository now contains a working implementation of the Claude Design
handoff in `project/`: a React + Vite frontend carrying all 306 design screens,
and an Express + Prisma + PostgreSQL backend with real authentication,
role-based access control and row-level tenant isolation.

The design bundle in `project/` is **untouched** and remains the source of
truth. Screens are regenerated from it, not hand-maintained.

---

## Layout

```
packages/shared    RBAC engine, nav model, Arabic dictionary, demo tables.
                   Imported by BOTH the web app and the API so the permission
                   matrix cannot drift between them.
apps/api           Express + Prisma. JWT auth, RBAC middleware, RLS, seed.
apps/web           React 18 + Vite + TS + Tailwind. 306 generated screens.
tools/             Generators: gms-data port, screen transpiler, smoke tests.
project/           The original design handoff (read-only).
```

## Running it

```bash
npm install

# 1. Database roles (once per database). Creates salis_app and salis_system.
psql -d salis -f apps/api/prisma/roles.sql

# 2. Schema, policies, demo data.
cp apps/api/.env.example apps/api/.env      # then edit the credentials
npm run db:migrate -w @salis/api
npx tsx apps/api/src/db/applyRls.ts
npm run db:seed -w @salis/api

# 3. Run
npm run dev:api      # :4000
npm run dev:web      # :5173
```

Sign in with any of the 14 demo accounts from `handoff/README.md` §3 —
`owner@salisauto.sa`, `tech@salisauto.sa`, … — password `Demo@1234`.

## Regenerating the screens

```bash
node tools/port-gms-data.mjs      # project/gms-data.js  -> packages/shared
node tools/build-screen-registry.mjs
node tools/dc2tsx.mjs             # 306 .dc.html -> apps/web/src/screens/*.tsx
```

`apps/web/src/screens/` is generated output — never edit it. Change the design
file and re-run, or add a patch under `tools/patches/`.

---

## Key decisions

### Screens are transpiled, not retyped

`handoff/README.md` asks for pixel-perfect recreation of 306 screens. A
transpiler (`tools/dc2tsx.mjs`) converts each prototype's markup to JSX and
carries its `renderVals()` logic class across verbatim — the design's `DCLogic`
is a React component in all but name, so the port is close to an identity
transform. This preserves every inline style declaration exactly and means a
design change re-lands with one command.

The trade-off: generated screens keep the prototypes' inline styles rather than
being rewritten into Tailwind classes, and carry `@ts-nocheck` for the untyped
logic bodies (syntax errors still surface, which is what catches transpiler
bugs). Hand-written app code under `src/app` is fully typed.

### Per-screen shells were kept

`handoff/README.md` §5 suggests replacing the 160 per-screen sidebars with one
`AppShell`. That was **not** done: excising the shell from 160 independently
hand-built screens is high-risk and would break the pixel fidelity that is the
point of the port.

It matters less than it looks. Every sidebar renders from the shared `NAV` data
through the shared RBAC engine, so a nav or permission change is still one edit
— the duplication is markup, not behaviour. Extracting `AppShell` remains a
worthwhile follow-up, best done screen-group by screen-group with visual
diffing.

### Two database roles, deliberately

Tenant isolation is enforced in PostgreSQL (`apps/api/prisma/rls.sql`), not only
in application code. That only works if the application connects as a role that
*cannot* bypass RLS:

- `salis_app` — NOBYPASSRLS. Everything tenant-scoped, via `withTenant()`.
- `salis_system` — BYPASSRLS, DML only. The few paths with no tenant yet:
  login, public signup, the superadmin console, seeding. Grep `prismaSystem`
  to review that surface.

This was found the hard way: with the API connected as `postgres`, every policy
was silently inert and cross-tenant reads succeeded. `src/db/__checks__/rls.check.ts`
now proves isolation rather than assuming it.

### Money is integer halalas

No floats anywhere. Totals are computed server-side from line items; VAT rounds
once on the invoice total, not per line. The client never supplies a total.

---

## What is verified

Run against a live PostgreSQL 16 and a real browser:

| Check | Result |
|---|---|
| `tsc` across shared / api / web | 0 errors |
| `vite build` | 306 screens, code-split |
| Prisma migrate + RLS + seed | applied; 41 policies |
| Tenant isolation (`rls.check.ts`) | cross-tenant read by primary key blocked |
| Login → JWT → refresh rotation | works; replayed refresh revokes the family |
| RBAC on the API | storekeeper 403 on `/reports/executive`, 200 on `/reports/operational` |
| Job lifecycle state machine | illegal transitions 409; role gates enforced |
| Estimate itemised approval | totals recomputed server-side from approved lines |
| Invoice issue | ZATCA TLV QR decodes to all 5 mandatory tags; hash chain set |
| Payments | overpayment rejected; exact payment marks paid |
| Double-entry posting | unbalanced entries refused |
| API surface (`src/db/__checks__/routes.check.ts`) | 161/161 documented endpoints mounted (276 routes total) |
| TOTP 2FA | codes generated by an independent RFC 6238 implementation verify; wrong codes rejected |
| Receipt PDF | valid PDF 1.4 — header, xref offset, trailer and extractable text |
| Browser smoke (`tools/smoke-ui.mjs`) | 10/10 screens render, 0 console errors, 0 unresolved holes |
| Full route sweep, desktop (`tools/sweep-screens.mjs`) | **193/193 routes clean** — 0 console errors, 0 unresolved template holes, 0 blank screens |
| Full route sweep, mobile (`--viewport mobile`) | **193/193 routes clean** — exercises the 113 `.Mobile` variants |
| Screen index filter | 190 cards in 24 groups; `invoice` → 4 in 2 groups, `فواتير` → 1, nonsense → 0, cleared → 190 |
| Arabic / RTL | `dir=rtl`, Arabic labels, mirrored sidebar |
| RBAC nav filtering in the UI | owner 92 links vs storekeeper 28 |

## Defects found in the design and fixed in the port

1. **`fadeUp` animated opacity on 299 of 303 screens.** The design team
   identified this bug (a panel can render permanently invisible if the
   keyframe never advances in a throttled tab) and fixed it on 4 files only.
   The port drops the buggy keyframe everywhere in favour of the corrected
   transform-only version.

2. **107 duplicated keys in the Arabic dictionary**, 23 with differing
   translations, of which three kept the wrong sense — most notably `Decline`
   resolving to "انخفاض" (*a decrease*) on an estimate's reject button. See
   `AR_OVERRIDES` in `packages/shared/src/i18n.ts`.

3. **SVG presentation attributes** (`stroke-dasharray`, `text-anchor`,
   `font-size`, …) are kebab-case in the prototypes' inline charts. React drops
   unknown kebab-case DOM properties silently, which would have rendered every
   donut and gauge wrong. Mapped in the transpiler.

4. **Sidebar links were dead after the port.** The transpiler rewrites static
   `href`s, but screens render nav links from `NAV` data at runtime, so ~250
   sidebars still pointed at `.dc.html` files. `NAV` is now rewritten to app
   routes in `apps/web/src/dc/gms.ts`, carrying an explicit `screenKey` so RBAC
   filtering still resolves.

Four more were mine, found only by driving a browser over every route — none of
them visible to `tsc` or the bundler:

5. **Prefilled textareas rendered empty.** React ignores children on a
   `<textarea>`, so the SMS and WhatsApp campaign bodies and the AI system
   prompt came out blank. Compiled to `defaultValue`.
6. **Prefilled inputs were frozen.** `value` without `onChange` makes React
   treat a field as controlled and refuse typing. Now `defaultValue` /
   `defaultChecked`, with any explicit `readOnly` still in force; fields that do
   have a handler stay controlled.
7. **Inline event handlers were passed as strings.** The screen Index wires
   `oninput="filterScreens(this.value)"`; React rejects a non-function listener,
   so its filter never ran. Inline handlers now compile to a function with
   `this` bound to the element.
8. **The `.standalone` exports threw on mount**, loading data through
   `import(window.__resources.gmsData)` — a bundler map that exists only inside
   that export. Repointed at the shared module.

### A note on measurement

Two of the above were first mis-diagnosed, and both mistakes are worth
recording because the design transcripts show the same traps:

- I reported `filterScreens` as undefined in the design. It is defined — as an
  arrow function assigned to `window` inside the screen's own logic, a shape a
  grep for `function filterScreens` misses.
- I then reported its filter as still broken after fixing it, because the check
  counted inline `display` while the design toggles a `.hide` class.

Both times the code was fine and the measurement was wrong. When a check
disagrees with the source, verify the check first.

## Known gaps

- **Delivery integrations are stubbed**, marked `TODO(delivery)`: email/SMS
  dispatch and campaign sending. OTP codes and generated passwords are logged
  at debug level in development instead.
- **File storage** registers metadata and issues signed upload/download URLs,
  but no object store is attached — swap the two `signUrl` helpers in
  `src/routes/files.ts` for an S3/GCS SDK call.
- **SSO, social sign-in and WebAuthn** answer `501 not_configured` with the
  credential each needs, rather than 404ing. TOTP two-factor is fully
  implemented (`src/auth/totp.ts`).
- **`POST /admin/roles` deliberately refuses.** The 14 roles are baked into the
  permission matrix, the JWT claim and a database enum; a runtime-created role
  would have no matrix column and no data scope. Use
  `PATCH /admin/permissions` to change an existing role's grants.
- **The PDF writer is text-only Latin-1** (`src/domain/pdf.ts`). Arabic
  receipts need an embedded font with bidi shaping.
- **ZATCA phase 2 is partial.** The QR TLV payload and invoice hash chain are
  implemented; the signed XML invoice and the cryptographic stamp need real
  onboarding credentials.
- **No model provider is wired.** `/ai/chat` and `/ai/agents/:id/run` return an
  explicit error saying so rather than pretending to answer. The rest of the AI
  surface (agents, conversations, analytics, model settings) serves real data.
- **Diagnostics streams poll the row.** SSE endpoints are real and reconnect,
  but a multi-instance deployment should replace the interval with Postgres
  `LISTEN/NOTIFY`; the client contract does not change. There is no live OBD
  bridge — `handoff/README.md` §10 lists that as out of scope.
- **Insurance and loan reports** report on what exists (policy expiry, open
  receivables) and say so, because the design defines no claim or loan-
  application entity to report on.
- **`AR_AMBIGUOUS`** lists five keys whose single English string carries two
  senses in the UI (`Condition` as part-condition vs rule-condition). These
  need context-qualified keys before they can be right everywhere.
- **Webfonts** load from `fonts.googleapis.com`. Networkless environments fall
  back to the system stack; self-host them for offline or air-gapped use.
