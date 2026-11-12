# Partner portals — architecture and recipes

For the agents building the insurer, fleet and supplier portals on top of the
foundation. Read this once, then use the recipes. Everything here is in the
code; paths are exact.

The design boards are in `project/partner-portals/` (`INS*`, `FLT*`, `SUP*`,
plus the foundation's `PartnerSignIn`, `PartnerJoin`, `PartnerInvite`,
`PTStates`). Names, numbers and organisations on the boards are illustrations,
not data.

## 1. The model in one page

A **partner** is an organisation that is not a workshop: an insurer, a fleet
operator or a supplier. It works *with* workshops, and it must see only the
workshops that agreed.

- **Home organisation.** Every partner has an ordinary `organizations` row
  (kind `insurer`, `fleet` or `supplier`). Its users are ordinary `users` rows
  in that organisation, with the user role `partner`. A partner's JWT carries
  its **home** `orgId`, so everything the partner owns (its members, its
  invitations, its own drafts) is the unchanged `p_tenant` policy.
- **Partner profile.** `partner_organizations` (one per home organisation) holds
  the kind, the registration number and the status. `partner_members` holds who
  belongs and their **partner role** (`ins_reviewer`, `flt_manager`,
  `sup_sales`, …), their approval and request limits and their vehicle scope.
- **Scope `partner`.** The `partner` user role has data scope `partner`. It is
  not a workshop scope: it passes the restrictive policies (`r_branch`,
  `r_own`, `r_self`, `r_external`) because it is none of those, and it reaches a
  workshop's rows only through a policy that names it.
- **Link.** `partner_workshop_links` is the only thing that opens a workshop's
  data to a partner. A row per (workshop, partner) pair, with a status.
  Either side starts one, only the other side accepts, and a trigger
  (`partner_links_guard`) holds that rule so a route bug cannot break it.
  Only an **active** link opens anything; revoking one closes access on the
  very next statement.
- **The GUC.** `withPartner()` resolves the member and sets `app.partner_org_id`
  for the transaction. Two SQL functions read it: `app_partner_org()` (which
  partner am I) and `app_partner_tenants()` (the set of workshop `org_id`s with
  an active link to me). The GUC is set in one place, `applyPartnerContext`,
  and nowhere else. Do not call `set_config('app.partner_org_id', …)` from a route;
  the only other place it appears is the isolation test, which sets it to prove the policies.

So a partner reads workshop W's row if, and only if, the row's `org_id` is in
`app_partner_tenants()`, which means W has an active link to this partner.
Nothing in a route can widen that, and a missing GUC returns the empty set
(fail closed).

### What a route has to get right

| Layer | Question | Where |
|---|---|---|
| `requirePermission(principal, module, action)` | May the **user role** `partner` reach this module? | `server/src/security/permissions.ts` |
| `withPartner(db, principal, fn)` | Is this user an *active member of an active partner*, with a second factor enrolled? Sets the GUC | `server/src/partner/context.ts` |
| `requirePartnerKind(ctx, 'insurer')` | Is this partner of the kind this route is for? | same |
| `requirePartnerGrant(ctx, module, action)` | May this member's **partner role** do it? | same |
| RLS (`p_partner`) | Is this row on a workshop linked to me? | the table's migration |

The first four are courtesy and clarity; the last is the boundary. Application
`WHERE` clauses may be added for the planner and never replace the policy. A
cross-tenant read is **404, never 403**: a 403 would confirm the record exists.
RLS gives you the 404 for free (the row is invisible); do not write an
`if (row.orgId !== …) throw forbidden(…)`.

## 2. Who owns what

Migrations (the foundation is 0149–0154). `npm run check-migrations` requires
each migration's number to equal its journal position, so numbers cannot be
reserved in ranges: a portal's migrations take the next free numbers when it
merges, and the tip snapshot is regenerated with `npm run db:snapshot`.

| Portal | Migrations | Server code | App code |
|---|---|---|---|
| Supplier | `0155`–`0159` | `server/src/partner/supplier/**` | `app/src/screens/partner/supplier/**` |
| Fleet | `0160`–`0164` | `server/src/partner/fleet/**` | `app/src/screens/partner/fleet/**` |
| Insurer | `0165`–`0167` | `server/src/partner/insurer/**` | `app/src/screens/partner/insurer/**` |

Each portal also owns, and nobody else edits:

- its screen barrel `app/src/screens/domains/partner-insurer.ts` (or
  `-fleet`, `-supplier`);
- its server tests `server/tests/partner-<kind>-*.test.ts`;
- its contract entities `packages/contract/src/entities/partner-<kind>.ts`
  (add one `export * from './partner-<kind>'` line to
  `entities/index.ts`).

The foundation owns, and portals do not edit, `server/src/partner/*.ts`
(`context`, the four route files, `present`), `server/src/auth/partner-onboarding.ts`,
`packages/contract/src/entities/partner.ts`, `app/src/components/shell/PartnerShell.tsx`,
`app/src/screens/partner/Partner{SignIn,Join,Invite,Home,Security}.tsx`.
If the foundation is wrong, say so rather than patching around it.

### Shared files you may touch, and how

Smallest possible edit, one line or one block, in the place named:

| File | The edit |
|---|---|
| `server/src/app.ts` | One `register<Kind>Routes(app, { db })` call beside `registerPartnerFoundation(...)`. |
| `server/src/db/schema.ts` | Append your tables at the end, under a `// ── Partner · <kind> ──` banner. |
| `server/drizzle/meta/_journal.json` | One entry per migration, idx and tag continuing the sequence, then `npm run db:snapshot`. |
| `packages/contract/src/entities/index.ts` | One export line for your entity file. |
| `packages/contract/src/rbac.ts` | **Do not** add modules. The three kind modules exist: `partnerinsurer`, `partnerfleet`, `partnersupplier`. If you truly need a finer module, ask: a new module touches the generated app matrix and the parity test. |
| `app/src/routes/index.tsx` | One `lazyBarrel(...)` entry for your barrel with `shell: PartnerShell`. No route array: each screen is a spec screen (see 6.2) and the spec route loop routes it. |
| `app/src/data/generated/rbac.ts` | One `SCREEN_MODULE` line per screen, e.g. `"Partner-Insurer-Claims": "partnerinsurer"`. The file is generated, but this table is the one `port-design-data.mjs` refuses to regenerate over (it fails rather than drop an entry), so the hand entries are the source. |
| `app/src/data/ar-overrides-3.ts` | Arabic for every new `t()` key, appended under your own banner comment. |
| `app/src/screens/partner/kind-homes.ts` | Your kind's one line, to put your home dashboard on `/partner`. |
| `docs/gov-access/REGISTER.md` | Rows for any government or regulated dependency you find (see §8). |

Then `npm run registry` from `app/`; it regenerates the files under
`project-control/` and `app/src/data/generated/`. Do not hand-edit those.

## 3. Recipe: a partner-scoped table

Use this for any table a partner reads, or writes, **on a workshop's behalf**:
a claim an insurer reviews, a service request a fleet raises, a quotation a
supplier sends.

The rows belong to the **workshop's** organisation (`org_id` = the workshop),
because the workshop is the tenant that owns the work. The partner is a column
on the row.

### 3.1 Migration

Hand-written SQL in your range, style of `0085`/`0086` and the foundation's
`0152_partner_workshop_links.sql`. Money is `bigint` halalas, timestamps are
`timestamptz`.

```sql
CREATE TABLE IF NOT EXISTS "insurer_claim_reviews" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,            -- the WORKSHOP that owns the claim
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"insurer_partner_id" varchar(26) NOT NULL,  -- which partner reviews it
	"approved_halalas" bigint,                  -- never numeric, never SAR
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "insurer_claim_reviews" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurer_claim_reviews" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
-- The workshop's own side: unchanged from every tenant table.
CREATE POLICY p_tenant ON "insurer_claim_reviews" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
-- The partner's side: linked workshops only, and only rows that name this partner.
CREATE POLICY p_partner ON "insurer_claim_reviews" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  );
--> statement-breakpoint
-- The same four restrictive policies as every tenant table (copy them from 0152).
CREATE POLICY r_branch   ON "insurer_claim_reviews" AS RESTRICTIVE FOR ALL USING (…) WITH CHECK (…);
CREATE POLICY r_own      ON "insurer_claim_reviews" AS RESTRICTIVE FOR ALL USING (…) WITH CHECK (…);
CREATE POLICY r_self     ON "insurer_claim_reviews" AS RESTRICTIVE FOR ALL USING (…) WITH CHECK (…);
CREATE POLICY r_external ON "insurer_claim_reviews" AS RESTRICTIVE FOR ALL USING (…) WITH CHECK (…);
--> statement-breakpoint
CREATE TRIGGER insurer_claim_reviews_bump_version BEFORE UPDATE ON "insurer_claim_reviews"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
```

Rules that bit people before, held by tests:

- **Wrap every `app_*()` call as `(SELECT app_…())`.** The `rls-initplan`
  test fails an unwrapped call, because Postgres would re-evaluate it per row.
- **`app_partner_tenants()` already means "active links only".** Do not
  re-check the link's status in your policy.
- **Name the partner on the row** (`insurer_partner_id = (SELECT app_partner_org())`)
  when two partners of the same kind can both be linked to one workshop. The
  link opens the *workshop*; this predicate is what keeps one insurer from
  reading another insurer's rows at the same workshop. It is the case people
  forget.
- Narrow the verbs when a partner must not write. A table the partner only
  reads takes `FOR SELECT` for `p_partner`; add `FOR INSERT` / `FOR UPDATE`
  policies with their own `WITH CHECK` for exactly what it may change.
- Grant to the app role the way the neighbouring migrations do.
- A table that holds the **partner's own** data and no workshop's (a
  supplier's catalogue, say) is a plain tenant table in the partner's *home*
  organisation: `p_tenant` only, no `p_partner`. A workshop that needs to see
  it gets a narrow `FOR SELECT` policy of its own, or a route that returns
  exactly the fields it should.

### 3.2 Schema, snapshot, check

Append the Drizzle table to `server/src/db/schema.ts`, with the same columns
(`bigint(..., { mode: 'number' })` for halalas).

```
cd server
npm run db:snapshot          # writes drizzle/meta/NNNN_snapshot.json
npm run check-migrations     # "generate reports no schema changes" is the proof
npm run db:migrate
```

Run `npm test -- rls-initplan` after the migration: it fails any policy that
calls an `app_*()` function without the `(SELECT …)` wrapper.

### 3.3 Prove it

Add the isolation tests to your own file. `server/tests/partner-foundation.test.ts`
is the model: it builds a throwaway table with exactly this recipe and proves
that a partner reads a linked workshop and not an unlinked one, that a declined
or revoked link opens nothing, that a second partner at the same workshop
cannot read the first's rows, and that a write into an unlinked workshop is
refused. A new table's tests must show the same four things on the real table.

## 4. Recipe: a partner route

```ts
// server/src/partner/insurer/claims-routes.ts
import type { FastifyInstance } from 'fastify'
import { and, eq, isNull } from 'drizzle-orm'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import { insurerClaimReviews } from '../../db/schema'
import { notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { mayApproveHalalas, requirePartnerGrant, requirePartnerKind, withPartner } from '..'

export function registerInsurerClaimRoutes(app: FastifyInstance, deps: { db: Database }): void {
  const { db } = deps

  app.post('/partner/insurer/claims/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'partnerinsurer', 'a')          // 1. the user role
    const { id } = parseId(request.params)
    const { amountHalalas } = parse(approveBody, request.body)   // contract zod entity

    return withPartner(db, principal, async (tx, ctx) => {       // 2. active member, MFA, GUC
      requirePartnerKind(ctx, 'insurer')                          // 3. this kind's route
      requirePartnerGrant(ctx, 'partnerinsurer', 'a')             // 4. this member's role
      if (!mayApproveHalalas(ctx, amountHalalas)) {               // 5. their own money limit
        throw ruleViolated('That is above your approval limit.', 'amountHalalas')
      }

      // 6. RLS decides which rows exist for this partner. A row on an unlinked
      //    workshop is simply not here, and the answer is 404.
      const [claim] = await tx
        .select()
        .from(insurerClaimReviews)
        .where(and(eq(insurerClaimReviews.id, id), isNull(insurerClaimReviews.deletedAt)))
        .limit(1)
      if (!claim) throw notFound('Claim')

      await tx.update(insurerClaimReviews).set({ approvedHalalas: amountHalalas, decidedAt: new Date(), updatedBy: principal.userId })
        .where(eq(insurerClaimReviews.id, id))
      await writeAudit(tx, { actor: principal, action: 'approve', entity: 'insurer_claim_review', entityId: id, after: { amountHalalas }, ...metaOf(request) })
      return { id, approvedHalalas: amountHalalas }
    })
  })
}
```

Notes:

- **Register it** with one line in `server/src/app.ts` beside
  `registerPartnerFoundation`. Routes live under the API prefix, so the path is
  `/api/v1/partner/insurer/…`.
- **Money limits.** `mayApproveHalalas(ctx, amount)` compares halalas with the
  member's own `approvalLimitHalalas`; `null` approves nothing, except the
  account owner, who has no per-person ceiling because they set everyone
  else's. Request limits (`requestLimitHalalas`) are the fleet requester's
  equivalent; they are checked the same way in your route.
- **Vehicle scope.** A member with a vehicle scope (`ctx.scope.vehicleIds`,
  fleet drivers) sees only those vehicles. That narrows *within* a linked
  workshop's rows, so it is an application filter *and* should be a policy
  predicate on your table if the scope is a security promise rather than a
  convenience. Say which in your migration comment.
- **Audit.** `writeAudit` writes under the partner's home organisation. The
  workshop's own audit view does not show partner actions. If a workshop needs
  to see "the insurer approved this", write that into a row the workshop can
  read (a status, a decided-by name, as `invited_by_name` does on links), not
  into the audit log.
- **The auth plane.** Never call `withAuthPlane` outside `server/src/auth/**`;
  `isolation.test.ts` scans for it. Anything a signed-out visitor does belongs
  in `server/src/auth/`, as `partner-onboarding.ts` does.
- **Second factor.** `withPartner` refuses (403, with `field: 'mfa_enrolment'`)
  a member who has not enrolled one, except on `GET /partner/me`. In tests give
  the fixture a confirmed `user_mfa` row, as `makePartner` does in
  `partner-foundation.test.ts`, or insert the member with `mfa_required = false`
  when the test is not about the second factor.
- **Pending government dependencies** (Najm, a licence check) end at a port in
  `server/src/gov/ports/` that raises `GovAccessNotConfigured`, and the route
  answers 503 with `messages: { en, ar }`. See §8.

### Route testing fixtures

`makePartner(kind, label, { role, mfa, memberStatus, partnerStatus })` and
`link(partnerOrgId, workshopOrgId, status)` in
`server/tests/partner-foundation.test.ts` build a partner, a member with a
token, and a link. Copy them into your own test file (or, if you need them in
three files, move them to `server/tests/helpers/` in your own change). Use the
`harness` the neighbouring tests use; run `npm test -- partner-<kind>`.

## 5. Recipe: contract first

Add the zod entity to `packages/contract/src/entities/partner-<kind>.ts`
**before** the route and the screen. Both sides import it; the app imports it
type-only (`import type { … } from '@contract'`) so zod stays out of the entry
chunk. Money fields use `halalas` from `primitives`. Run
`cd packages/contract && npm run typecheck && npm test`.

## 6. Recipe: a screen

### 6.1 The files

```
app/src/screens/partner/insurer/InsurerClaims.tsx     the screen
app/src/screens/domains/partner-insurer.ts            your barrel
```

```ts
// app/src/screens/domains/partner-insurer.ts
import type { DomainScreens } from '../registry'
import { PartnerShell } from '@/components/shell/PartnerShell'
import { InsurerClaims } from '../partner/insurer/InsurerClaims'

export const SCREENS: DomainScreens = {
  'Partner-Insurer-Claims': { component: InsurerClaims, shell: PartnerShell },
}
```

Screen names follow `Partner-<Kind>-<Name>`; routes `/partner/<kind>/<name>`.
**These names are already in the nav table** (`app/src/data/partner-nav.ts`),
transcribed from the boards' sidebars: `Partner-Insurer-Claims`,
`Partner-Insurer-Surveys`, `Partner-Insurer-Payments`, `Partner-Insurer-Network`,
`Partner-Insurer-Settings`; `Partner-Fleet-Vehicles|Request|Approvals|Billing|Settings`;
`Partner-Supplier-Requests|Orders|Delivery|Catalog|Finance`. Use them. The shell
shows a nav item **only when the screen is registered and mapped to a module**
(`canScreen` fails closed on an unmapped screen), so you never edit the nav to
add a destination, and an unbuilt destination is never a dead link. If the
boards need a destination the table lacks, add a line to that table in the
same change.

### 6.2 Register it

The foundation's `Partner-Home` and `Partner-Security` are registered as spec
screens, and yours are too: add one entry per screen to
`app/src/data/generated/spec-screens.ts` (next free `id`, `designScreen: null`,
`route: "/partner/<kind>/<slug>"`) and one to `spec-screen-details.ts`, then
add the barrel to `composeScreens` in `app/src/routes/index.tsx`. The spec
route loop wraps the screen in `RequireAccess` with the barrel's shell, so no
route array is needed:

```ts
'partner-insurer': lazyBarrel(
  () => import('@/screens/domains/partner-insurer'),
  ['Partner-Insurer-Claims' /* … */],
  { shell: PartnerShell },
),
```

Add `"Partner-Insurer-Claims": "partnerinsurer"` to `SCREEN_MODULE`
(`app/src/data/generated/rbac.ts`), then `npm run registry`. The screen needs
the four states (loading, empty, error, success), a phone layout, and Arabic,
or `check-design-coverage` and the UX ratchet will say so.

### 6.3 What to reuse

| Need | Use |
|---|---|
| Who am I, my role, my grants, linked workshops | `usePartnerMe()` / `usePartnerMeData()` (`app/src/data/usePartnerMe.tsx`) — a read; the shell already fetched it |
| API calls | add a function to `partnerApi` in `app/src/data/repository/apis-partner.ts`, typed with your contract entity. One client; do not make a second |
| Loading, empty, error, offline, permission, under review, suspended | `app/src/components/partner/PartnerStates.tsx` — `PartnerEmpty`, `PartnerError`, `PartnerOffline`, `PartnerPermission`, `PartnerUnderReview`, `PartnerSessionExpired`, `PartnerSuspended`, `PartnerLoading`, and `PartnerState` for a new one |
| Role and kind names | `PARTNER_ROLE_LABEL`, `PARTNER_KIND_LABEL` in `app/src/data/partner-vocabulary.ts` |
| Forms | `PartnerField` (label, hint, error tied to the control) with `Input`, `Select`, `Textarea` |
| Page chrome, tables, tiles, status, money | `PageHeader`, `DataTable` (with `mobileCard`), `KpiCard`, `StatusChip`, `Card`, `Money halalas={…}` |
| Confirm with undo | `useToast().show({ title, action: { label: 'Undo', onClick } }, 8000)` — see `PartnerHome` |
| A member's grant in the UI | `me.member.grants.<module>.includes('a')` to show or hide a button. This is a courtesy: the server checks again |
| Your portal's home dashboard | register it in `app/src/screens/partner/kind-homes.ts` |

### 6.4 The house rules, restated because they fail CI

- **Palette: blue and orange only**, through tokens (`bg-salis-blue`,
  `bg-orange-tint`, `text-orange-ink`, `var(--tint-blue)`). Success is blue,
  attention and error are orange, always with an icon and text. No red, green,
  yellow, teal, purple or pink; no hex literals. The `inlineTokens` ratchet in
  `project-control/BASELINE.json` is **3** and may only fall.
- **Logical CSS only:** `ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`,
  `text-start`. Never `pl-`, `pr-`, `ml-`, `mr-`, `left-`, `right-`.
- **Every string through `t()`**, including `aria-label`, and an Arabic entry
  in `app/src/data/ar-overrides-3.ts` for every literal key. A string that
  comes from a table (a nav label, a status) goes through `Bilingual en ar` or
  `t(KEY)` with the key present in the dictionary.
- **No placeholders:** no TODO/FIXME, no «coming soon», no fake rows. A screen
  with no data yet shows the real empty state.
- **Money is halalas** end to end; format at the edge with `Money`.

## 7. Where things are

| Thing | Path |
|---|---|
| Kinds, roles, grants, entities | `packages/contract/src/entities/partner.ts` |
| Modules and the user role `partner` | `packages/contract/src/rbac.ts` |
| Tables | `server/drizzle/0149`–`0154`; `server/src/db/schema.ts` (end) |
| The GUC, `withPartner`, grant checks | `server/src/partner/context.ts` |
| Partner's own routes | `server/src/partner/partner-routes.ts` |
| Workshop's side of links | `server/src/partner/workshop-routes.ts` |
| Platform review of applications | `server/src/partner/platform-routes.ts` |
| Public sign-up and invitation routes | `server/src/partner/public-routes.ts` |
| Signed-out onboarding (the only `withAuthPlane` use) | `server/src/auth/partner-onboarding.ts` |
| Tests for all of the above | `server/tests/partner-foundation.test.ts` |
| Shell, three compositions | `app/src/components/shell/PartnerShell.tsx` |
| Nav per kind | `app/src/data/partner-nav.ts` |
| Client | `app/src/data/repository/apis-partner.ts` |
| Sign-in, join, invitation, overview, two-step setup | `app/src/screens/partner/` |
| Barrel and routes | `app/src/screens/domains/partner.ts`; `PARTNER_ENTRY_ROUTES` in `app/src/routes/index.tsx`; `Partner-Home`/`Partner-Security` in `spec-screens.ts` |

Public routes (no session): `/partner/sign-in`, `/partner/join`,
`/partner/invite/:token`. Signed-in: `/partner` (overview, every kind),
`/partner/security` (two-step setup). An unauthenticated visit to a
`Partner-…` screen redirects to `/partner/sign-in`, not `/login`.

## 8. Government and regulated dependencies

`AGENTS.md` applies in full. Before building anything that talks to an
authority, read `docs/gov-access/REGISTER.md`; reuse a port and the
`gov_integrations` table. The partner rows are PP-1 (commercial registry,
**already wired** for registration), PP-2 (VAT number, nothing to call), PP-3
(Najm, for insurers; reuse G-09, which is blocked) and PP-4 (insurer licence,
authority unconfirmed). An unconfigured integration returns
`GovAccessNotConfigured` with a localized message; never return a made-up
"verified". Write what is still needed to `docs/gov-access/<name>.md`, not as a
TODO. Before you finish, add or update rows in the register for everything you
found, including "checked, none found".

## 9. Before you hand over

```
cd packages/contract && npm run typecheck && npm test
cd server            && npm run typecheck && npm run check-migrations && npm test
cd app               && npm run gates && npm run typecheck && npm test
```

`npm test` in `server/` needs Postgres. If none is reachable, say so; never
claim it passed. Do not `git add`, commit or push; do not edit
`project-control/BASELINE.json`; do not add dependencies.

## 10. Known edges of the foundation

- **No search field** in the shell's top bar. The boards draw one; there is no
  partner-side search endpoint yet, and a field that finds nothing would be a
  placeholder. Add it with the first screen that has something to search.
- **No QR code** on the two-step setup (no QR dependency). The key and the
  `otpauth://` address are shown.
- **No platform review screen.** Applications are reviewed through
  `GET /platform/partner-applications` and `POST …/:id/decision`; a screen for
  the platform operator is a platform-admin task, not a partner portal's.
- **The team and settings screens** (`INSSettings`, `FLTSettings`) are the
  portals' to build, on `GET/POST/PATCH /partner/team…` which already exist and
  are tested.
- **Workshop-side audit.** See §4: partner actions are audited under the
  partner's home organisation.
