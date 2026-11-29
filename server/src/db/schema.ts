/** The database, derived from `project/handoff/DATA_MODEL.md` and the 35 mock
 *  tables in `app/src/data/generated/tables.ts`.
 *
 *  Three rules hold everywhere in this file:
 *
 *  1. **Universal fields** (`DATA_MODEL.md` §1) — `id` (ULID), `org_id`,
 *     `branch_id`, `created_at`, `updated_at`, `created_by`, `updated_by`,
 *     `deleted_at` and an optimistic-concurrency `version`.
 *  2. **Money is an integer count of halalas.** Any column holding money is
 *     `bigint` and named `*_halalas`, so a `numeric` rounding surprise cannot
 *     reach a ledger. A quantity that multiplies money (estimate, invoice and
 *     canned-job lines) is `numeric(12,3)` via `quantity`, never a float.
 *  3. **`org_id` on every tenant-owned table**, because row-level security
 *     anchors on it. Isolation must not depend on a `WHERE` clause someone
 *     remembers to write.
 *
 *  Columns suffixed `_label` hold a presentation string the design bundle
 *  carried where it had no machine value at all (`"2 weeks ago"`, `"9:00 AM"`).
 *  They are seeded verbatim so a rebuilt screen renders exactly what the
 *  prototype rendered; where a machine value exists it sits beside them.
 */
import { relations, sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  bigint,
  boolean,
  cidr,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'

/** A ULID is 26 characters. The columns are `varchar`, not `char`: `char`
 *  blank-pads to its declared width, so an identifier that is not exactly 26
 *  characters would compare unequal to the value that was written — a class of
 *  bug that shows up as an authorization check silently failing. */
const ULID_LENGTH = 26

/** Organizations sit above tenancy — a row *is* the tenant. */
export const organizations = pgTable('organizations', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  nameAr: varchar('name_ar', { length: 200 }),
  slug: varchar('slug', { length: 80 }).notNull(),
  crNumber: varchar('cr_number', { length: 20 }),
  vatNumber: varchar('vat_number', { length: 20 }),
  /** `garage` · `fleet` · `insurer` · `parts_store` · `supplier` — chosen on
   *  the registration form (`ORGANIZATION_KINDS` in the contract; 0054's
   *  CHECK). Presentation, not authority: every kind runs the same matrix. */
  kind: varchar('kind', { length: 16 }).notNull().default('garage'),
  plan: varchar('plan', { length: 40 }).notNull().default('starter'),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  version: integer('version').notNull().default(1),
  /* ── BLK-013 pack Q: platform admin ── */
  /* `status` above is `active | suspended` only (0036's CHECK) and moves by
   * `LIFECYCLES.organization`; 0036's trigger refuses any change to it or to
   * these three outside the platform scope, so a tenant cannot un-suspend
   * itself through `p_self`. */
  statusReason: text('status_reason'),
  statusChangedAt: timestamp('status_changed_at', { withTimezone: true }),
  statusChangedBy: varchar('status_changed_by', { length: ULID_LENGTH }),
  /* ── end pack Q ── */
  /** The catalogue row `plan` names, where one exists (0088).
   *
   *  `plan` is the label and stays authoritative; this is the link. It is
   *  nullable because 0088 backfills it only where the codes already match —
   *  nothing in the server writes `plan`, so an organization carrying a label
   *  the catalogue does not list has no code path that could repair it before
   *  a constraint landed. See `saasPlans`. */
  saasPlanId: varchar('saas_plan_id', { length: ULID_LENGTH }).references(
    (): AnyPgColumn => saasPlans.id,
    { onDelete: 'restrict' },
  ),
})

/** The universal columns, spread into every tenant-owned table. */
const tenant = {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  orgId: varchar('org_id', { length: ULID_LENGTH })
    .notNull()
    .references(() => organizations.id, { onDelete: 'restrict' }),
  /** Null for rows owned by the organization rather than one branch. */
  branchId: varchar('branch_id', { length: ULID_LENGTH }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: varchar('created_by', { length: ULID_LENGTH }),
  updatedBy: varchar('updated_by', { length: ULID_LENGTH }),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  version: integer('version').notNull().default(1),
}

const money = (name: string) => bigint(name, { mode: 'number' })

/** A line quantity that multiplies money: exact decimal to three places,
 *  never a binary float (`drizzle/0030`). `mode: 'number'` makes drizzle map
 *  the driver's numeric string (`'0.700'`) back to a JS number, so the API
 *  keeps returning a JSON number and no route changes. A raw `db.execute` read
 *  bypasses that mapping and sees the string. The money arithmetic itself is
 *  done on thousandths in `@salis/contract/rules` `computeInvoiceTotals`. */
const quantity = (name: string) => numeric(name, { precision: 12, scale: 3, mode: 'number' })

/* ── OC-04: SaaS plan catalogue and per-tenant feature flags ── */

/** The plan catalogue (OC-04). One row per plan the platform sells; the code
 *  is what `organizations.plan` has always carried, so a tenant's plan string
 *  becomes a reference to a row here rather than free text.
 *
 *  **Names and limits are editable placeholders.** The seeded values carry no
 *  pricing decision — they are what the code needs to run (a resolvable code,
 *  a numeric ceiling for `checkLimit`) and nothing more; real packaging is a
 *  business decision that will edit these rows in place, not a schema change.
 *
 *  Platform-owned, not tenant-owned: no `org_id`, no RLS — the catalogue is
 *  the same for every tenant, is not secret, and only platform operators
 *  write it (through the database; no plan CRUD route exists). */
export const plans = pgTable('plans', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  /** The string `organizations.plan` carries — `starter`, `growth`, … */
  code: varchar('code', { length: 40 }).notNull().unique(),
  /** Display name — a placeholder until packaging decides the real ones. */
  name: varchar('name', { length: 120 }).notNull(),
  /** Numeric ceilings and the default-on feature keys, as JSON:
   *    { "maxUsers": 5, "maxBranches": 1, "features": ["email_receipts"] }
   *  The numeric keys are what `checkLimit` reads; `features` is what a plan
   *  assignment materializes into `tenant_feature_flags`. */
  limits: jsonb('limits').$type<Record<string, unknown>>().notNull().default({}),
  /** Inactive plans stay in the catalogue for history but cannot be assigned. */
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

/** One feature flag for one tenant (OC-04). A row with `source: 'plan'` is the
 *  default the org's plan grants — replaced wholesale whenever the org's plan
 *  is assigned. A row with `source: 'override'` is a platform operator's
 *  per-tenant decision and wins over the plan default. No row means off.
 *
 *  Rows are configuration, not business history: re-assigning a plan replaces
 *  the plan-source rows and lifting an override deletes the override row —
 *  the audit log is what remembers every change. */
export const tenantFeatureFlags = pgTable(
  'tenant_feature_flags',
  {
    ...tenant,
    /** The feature key, e.g. `email_receipts`. */
    key: varchar('key', { length: 80 }).notNull(),
    enabled: boolean('enabled').notNull(),
    /** `plan` · `override` — who decided this row's value. */
    source: varchar('source', { length: 16 }).notNull().default('plan'),
  },
  (t) => ({
    byOrg: index('tenant_feature_flags_org_idx').on(t.orgId, t.key),
  }),
)
/* ── end OC-04 ── */

/* ------------------------------------------------------------------ tenancy */

export const branches = pgTable(
  'branches',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    city: varchar('city', { length: 120 }),
    isMain: boolean('is_main').notNull().default(false),
    /** Where the branch is (0053): the public directory lists a branch on the
     *  map once it has a pin. Micro-degrees like `tow_requests`. */
    address: varchar('address', { length: 300 }),
    phone: varchar('phone', { length: 32 }),
    latMicro: integer('lat_micro'),
    lngMicro: integer('lng_micro'),
    /* ── CC-05: attendance at punch ── */
    geofenceLatMicro: integer('geofence_lat_micro'),
    geofenceLngMicro: integer('geofence_lng_micro'),
    geofenceRadiusM: integer('geofence_radius_m'),
    requireLocation: boolean('require_location').notNull().default(false),
    requireBiometric: boolean('require_biometric').notNull().default(false),
    pdplNoticeAr: text('pdpl_notice_ar'),
    pdplNoticeEn: text('pdpl_notice_en'),
    /* ── end CC-05 ── */
    /* ── V5-01: the branch's national address (0103) ──
     *
     *  Locations are branches, so a registration records the national address
     *  of each site here rather than keeping a second list of places.
     *  `address` / `city` above stay what they were — the line a screen
     *  prints; these are the parts a licence application or a government form
     *  asks for one at a time. All of the mandatory four or none of them
     *  (0103's `branches_address_check`): half an address is not a shorter
     *  address, it is one nobody can file. */
    addrBuildingNumber: varchar('addr_building_number', { length: 4 }),
    addrStreet: varchar('addr_street', { length: 120 }),
    addrSecondaryNumber: varchar('addr_secondary_number', { length: 4 }),
    addrDistrict: varchar('addr_district', { length: 120 }),
    addrPostalCode: varchar('addr_postal_code', { length: 5 }),
    /** The four-letter, four-digit code the postal authority derives from the
     *  rest. Optional, because we do not compute it ourselves. */
    addrShortAddress: varchar('addr_short_address', { length: 8 }),
    /* ── end V5-01 ── */
  },
  (t) => ({ byOrg: index('branches_org_idx').on(t.orgId) }),
)

export const users = pgTable(
  'users',
  {
    ...tenant,
    email: varchar('email', { length: 254 }).notNull(),
    /** Canonical E.164 mobile number used for OTP sign-in. Null until the
     * account registers or verifies one; unique within a tenant, like email. */
    phone: varchar('phone', { length: 32 }),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    /** One of the `RBAC.md` roles. */
    role: varchar('role', { length: 32 }).notNull(),
    /** The role this account is *currently acting as*, or null for its own.
     *
     *  Only the all-access `test` account may set it (`POST /auth/switch-role`),
     *  and the effective role every check reads is `actingRole ?? role`. It is a
     *  column rather than a token claim on purpose: the role is re-read from
     *  this row on every refresh and on `/auth/me`, so a switch takes effect —
     *  and can be taken away — within the access token's lifetime rather than
     *  the refresh token's. */
    actingRole: varchar('acting_role', { length: 32 }),
    /** The `customers` row this account *is*, for portal logins.
     *
     *  An account and a person the workshop bills were never joined, so the
     *  `self` scope had no identity to narrow by and `drizzle/0014` had nothing
     *  to write a policy against. Null for staff, whose scope is decided by
     *  branch or by assignment instead. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    /** The `suppliers` row this account *is*, for a supplier-portal login —
     *  the `external` scope's counterpart of `customerId`.
     *  `drizzle/0069_portal_scopes.sql`'s `app_supplier()` resolves it from the
     *  caller's own row and every `r_external` policy narrows by it. Null for
     *  everyone else, and null for an unlinked supplier, who then sees nothing. */
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    /** The payer partner (an insurer) this account decides for — the insurer
     *  assessor's binding (`drizzle/0180`, `app_payer_partner()`). Null for
     *  everyone else. */
    payerPartnerId: varchar('payer_partner_id', { length: ULID_LENGTH }),
    passwordHash: text('password_hash'),
    /** The account must choose a new password before it may do anything else.
     *
     *  Set when an administrator resets the password or hands out a temporary
     *  one (`drizzle/0103`): that credential is one somebody other than the
     *  account holder chose and still knows, so signing in with it buys
     *  nothing but the chance to replace it. Login still succeeds — refusing
     *  it would leave the holder with no way to clear the flag — and every
     *  route but `POST /auth/change-password` and `GET /auth/me` is refused
     *  (`app.ts`'s authentication hook) until it is false again.
     *
     *  Cleared by `changePassword` and by `resetPassword`, the two paths where
     *  the new password is one only the account holder knows. */
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    /** The instant this account stops working — a time-limited account (OC-07).
     *
     *  Null, for every account that already exists and most that ever will,
     *  means it does not expire. A contractor, an auditor or a locum advisor
     *  gets a date decided when the account is made, instead of one somebody
     *  has to remember to disable.
     *
     *  Deliberately not a `status` value. A status is a state somebody put the
     *  account into and must take it out of; this takes effect on its own. The
     *  two are checked side by side wherever a session is opened or renewed
     *  (`auth/service.ts`) and again per request (`app.ts`), so neither can
     *  stand in for the other and an account can be both suspended and
     *  expired without the row losing either fact. */
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => ({
    emailPerOrg: uniqueIndex('users_org_email_idx').on(t.orgId, t.email),
    phonePerOrg: uniqueIndex('users_org_phone_idx')
      .on(t.orgId, t.phone)
      .where(sql`phone IS NOT NULL AND deleted_at IS NULL`),
    byCustomer: index('users_customer_idx').on(t.orgId, t.customerId),
    bySupplier: index('users_supplier_idx').on(t.orgId, t.supplierId),
    /* BLK-013 pack U: a legal composite FK target for `employees.user_id`
     * (`drizzle/0040`); `id` is the primary key, so it adds no uniqueness. */
    orgScopedId: uniqueIndex('users_org_id_key').on(t.orgId, t.id),
    /* OC-07. Partial in `drizzle/0112`: an account with no expiry is the
     * overwhelming majority and is never the answer to "which accounts lapse
     * this week". */
    byExpiry: index('users_expires_idx').on(t.orgId, t.expiresAt).where(sql`expires_at IS NOT NULL`),
    /* ADR-009 Tier 2 (`drizzle/0138`): the identity the `r_self` customer
     *  policy narrows on, same-tenant by construction. */
    customer: foreignKey({
      name: 'users_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
  }),
)

/** Each login's interface preferences (0168, F-226): the language and theme
 *  the account chose, stored server-side so they follow it across devices.
 *  Null is "not stated on the server" — the client keeps its local resolution,
 *  which is also what an anonymous or offline session sees. The row is its
 *  user's own under every scope: `r_self` in 0168 narrows to
 *  `user_id = app_user()` unconditionally, so even a manager reaches only
 *  their own row here. Name and email stay on `users` — this table repeats
 *  neither, so there is one owner of each fact. */
export const userPrefs = pgTable(
  'user_prefs',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    /** `ar` · `en`, or null for "not stated". */
    language: varchar('language', { length: 2 }),
    /** `light` · `dark`, or null for "not stated". There is no "system": the
     *  app's theme is one of the two (`PreferencesProvider`). */
    theme: varchar('theme', { length: 8 }),
  },
  (t) => ({
    userPerOrg: uniqueIndex('user_prefs_org_user_idx').on(t.orgId, t.userId),
    /* ADR-009 Tier 2 (0138): the preferences belong to one of this
     *  organization's users. */
    user: foreignKey({
      name: 'user_prefs_user_id_users_id_fk',
      columns: [t.orgId, t.userId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
  }),
)

export const userSessions = pgTable(
  'user_sessions',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    refreshTokenHash: text('refresh_token_hash').notNull(),
    /** Rotating refresh tokens share a family; reuse of a retired token in the
     *  family is the signal that one was stolen. */
    familyId: varchar('family_id', { length: ULID_LENGTH }).notNull(),
    userAgent: text('user_agent'),
    ip: varchar('ip', { length: 64 }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    replacedBy: varchar('replaced_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byUser: index('user_sessions_user_idx').on(t.orgId, t.userId),
    /* ADR-009 Tier 2 (`drizzle/0138`): a session belongs to one of this
     *  organization's users — a refresh token with no subject is refused. */
    user: foreignKey({
      name: 'user_sessions_user_fk',
      columns: [t.orgId, t.userId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
  }),
)

/* ── OC-07: support impersonation ── */

/** One impersonation: platform support acting as a named tenant user
 *  (`drizzle/0112`).
 *
 *  **The row is the authority, not the token.** The access token an
 *  impersonated session carries names this row and repeats its deadline, so an
 *  ordinary request can refuse an expired impersonation with no read at all —
 *  but this is what a refresh re-reads and what ending one writes to. A
 *  self-contained token cannot be taken back; a row can, which is what makes
 *  one-click end mean anything. `user_sessions` beside it is built on the same
 *  reasoning.
 *
 *  **`orgId` is the subject's organization**, not the operator's: the record is
 *  about one of that tenant's users, and it is where the audit rows the session
 *  produces are filed (`audit/target.ts`). `actorOrgId` is kept beside it
 *  because where the operator came from is a different fact.
 *
 *  **Who can read it.** The platform scope and the subject themselves, and
 *  nobody else — not the subject's own owner. See the policies in 0112: the
 *  operator's identity is not disclosed to a tenant's auditors (the rule pack Q
 *  settled for `audit/platform.ts`), and it *is* disclosed to the one person it
 *  is about, which is what the banner renders.
 *
 *  **Who can end it.** Those two and nobody else. A tenant administrator who
 *  cuts an account off cannot close its impersonation record — an UPDATE with
 *  RETURNING needs a SELECT policy for the rows it reports, and granting the
 *  tenant one would undo the non-disclosure above. The record is corrected by
 *  the operator's own feed instead, which sweeps a row whose subject has been
 *  cut off and marks it `revoked`; the access stops on the next request
 *  regardless, through the per-request checks in `app.ts`. */
export const impersonationSessions = pgTable(
  'impersonation_sessions',
  {
    ...tenant,
    /** The platform operator who started it, their home tenant and their role.
     *  The role is stored rather than re-read: it is what authorised the
     *  impersonation at the time, and a later role change must not rewrite
     *  what the record says happened. */
    actorUserId: varchar('actor_user_id', { length: ULID_LENGTH }).notNull(),
    actorOrgId: varchar('actor_org_id', { length: ULID_LENGTH }).notNull(),
    actorRole: varchar('actor_role', { length: 32 }).notNull(),
    /** The operator's address and display name as they stood when the
     *  impersonation started.
     *
     *  Snapshotted, not joined: the banner is rendered by the **subject's**
     *  session, and `users` carries `p_tenant`, so a subject cannot read the
     *  row of an operator in another organization — which a platform operator
     *  normally is. Without these the banner would name nobody in exactly the
     *  deployment that matters. They are also the truer record: the identity
     *  that authorised the session, not whatever that account is renamed to
     *  afterwards. */
    actorEmail: varchar('actor_email', { length: 254 }).notNull(),
    actorName: varchar('actor_name', { length: 200 }).notNull(),
    /** The tenant user being acted as, and the role the session therefore ran
     *  with — stored for the same reason as `actorRole`. */
    subjectUserId: varchar('subject_user_id', { length: ULID_LENGTH }).notNull(),
    subjectRole: varchar('subject_role', { length: 32 }).notNull(),
    /** Mandatory, and with a floor the database agrees with rather than trusts
     *  the route about (`length(btrim(reason)) >= 10` in 0112). It is the only
     *  part of the record a reader cannot reconstruct from the rest. */
    reason: text('reason').notNull(),
    /** The refresh **family** the impersonation runs under, not one session row.
     *
     *  A family id survives every rotation (`auth/sessions.ts`), so this link
     *  holds for the whole impersonation instead of going stale on the first
     *  refresh — which is also what lets a refresh re-read the window from the
     *  `fid` the presented token already carries, with no extra claim to
     *  forge. Ending an impersonation is `revokeFamily` on this id: the same
     *  mechanism a stolen refresh token already triggers. */
    familyId: varchar('family_id', { length: ULID_LENGTH }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    /** The deadline, inside `IMPERSONATION_MAX_MINUTES` of `startedAt` — a
     *  CHECK, not only a schema, because the row outlives both the request
     *  that made it and the token it issued. */
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    /** `ended` · `expired` · `revoked` — see `impersonationEndReason`. Null
     *  exactly while `endedAt` is. */
    endedReason: varchar('ended_reason', { length: 16 }),
  },
  (t) => ({
    byOrg: index('impersonation_sessions_org_idx').on(t.orgId, t.branchId),
    live: index('impersonation_sessions_live_idx')
      .on(t.subjectUserId, t.expiresAt)
      .where(sql`ended_at IS NULL`),
    byActor: index('impersonation_sessions_actor_idx').on(t.actorUserId, t.startedAt),
    /* One live impersonation per subject, decided by the database rather than
     * by a check the route makes a statement earlier — see 0112. */
    oneLive: uniqueIndex('impersonation_sessions_one_live_idx')
      .on(t.subjectUserId)
      .where(sql`ended_at IS NULL`),
    byFamily: uniqueIndex('impersonation_sessions_family_idx').on(t.familyId),
  }),
)

/* ── end OC-07 ── */

/** The devices an account has signed in from, one row per device per user.
 *
 *  What a "device" is here: the SHA-256 of a long-lived id this server set in
 *  the `salis_did` cookie, together with the browser and platform family read
 *  off the user agent (`auth/devices.ts`). Neither half is stored — the
 *  fingerprint is a digest, and the label is the family (`Chrome on Android`),
 *  not the agent string. A sign-in whose fingerprint is not already here is a
 *  new device: the account holder is emailed and an audit row is written
 *  (OC-05/T22). It never refuses a sign-in; it only says one happened.
 *
 *  Deliberately not `user_sessions`: a session is one sign-in and is revoked,
 *  rotated and expired, so "have I seen this device before" cannot be asked of
 *  it — a revoked session would make a familiar laptop look new. And
 *  deliberately not `device_tokens`, which is a push address a phone registers
 *  and a phone that never enables notifications has none.
 *
 *  The cookie is a correlator, not a credential: holding it proves nothing and
 *  authorizes nothing. Clearing it makes the next sign-in look new, which is
 *  the safe direction for this feature to fail in — an alert too many, never
 *  one too few.
 *
 *  The `user_id` foreign key cascades, which is the one departure from the
 *  RESTRICT rule 0077 settled; `drizzle/0103` says why at length. In short: a
 *  digest and a browser-family label mean nothing once the account they belong
 *  to is gone, the event is already in the append-only audit log, and RESTRICT
 *  would make every hard delete of a `users` row fail the moment that user had
 *  ever signed in. */
export const userLoginDevices = pgTable(
  'user_login_devices',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    /** `sha256(deviceId + '\n' + userAgentFamily)`, hex. */
    fingerprint: varchar('fingerprint', { length: 64 }).notNull(),
    /** The user-agent family, for the alert and the device list to name. */
    label: varchar('label', { length: 120 }).notNull(),
    lastIp: varchar('last_ip', { length: 64 }),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    loginCount: integer('login_count').notNull().default(1),
  },
  (t) => ({
    byFingerprint: uniqueIndex('user_login_devices_user_fingerprint_idx').on(
      t.orgId,
      t.userId,
      t.fingerprint,
    ),
    byUser: index('user_login_devices_user_idx').on(t.orgId, t.userId),
  }),
)

/* ---------------------------------------------------- customers & vehicles */

export const fleets = pgTable(
  'fleets',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    vehicleCount: integer('vehicle_count').notNull().default(0),
    activeCount: integer('active_count').notNull().default(0),
    contractStatus: varchar('contract_status', { length: 32 }).notNull().default('active'),
    /* Contract terms (F-027). Money is integer halalas like everywhere else. */
    contractType: varchar('contract_type', { length: 32 }),
    contractValueHalalas: money('contract_value_halalas'),
    contractStartDate: date('contract_start_date'),
    contractEndDate: date('contract_end_date'),
    renewalDate: date('renewal_date'),
    contactName: varchar('contact_name', { length: 200 }),
    contactPhone: varchar('contact_phone', { length: 32 }),
    contactEmail: varchar('contact_email', { length: 254 }),
    /* Fleet portal terms (`drizzle/0162`). Integer halalas, null = not set. */
    monthlyBudgetHalalas: money('monthly_budget_halalas'),
    autoApprovalLimitHalalas: money('auto_approval_limit_halalas'),
    /* Fleet payer flow (`drizzle/0175`). The partner the fleet is billed as,
     * linked on first use; auto-approval is off until the fleet manager turns
     * it on (owner #06); the pickup code is stored hashed (owner #15). */
    partnerId: varchar('partner_id', { length: ULID_LENGTH }),
    autoApprovalEnabled: boolean('auto_approval_enabled').notNull().default(false),
    autoApprovalSetBy: varchar('auto_approval_set_by', { length: ULID_LENGTH }),
    poRequired: boolean('po_required').notNull().default(false),
    /** `on_account` · `pay_at_release` (CHECKed). */
    releaseMode: varchar('release_mode', { length: 16 }).notNull().default('on_account'),
    pickupCodeHash: text('pickup_code_hash'),
    pickupCodeRotatedAt: timestamp('pickup_code_rotated_at', { withTimezone: true }),
    termsUpdatedBy: varchar('terms_updated_by', { length: ULID_LENGTH }),
    termsUpdatedAt: timestamp('terms_updated_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('fleets_org_idx').on(t.orgId),
    /* ADR-009 (`drizzle/0138`): legal composite FK target for
     *  `customers.fleet_id`; adds no uniqueness. */
    orgScopedId: uniqueIndex('fleets_org_id_key').on(t.orgId, t.id),
  }),
)

/** One proposed revision of a fleet contract, and the history of them.
 *
 *  Append-only in the strict sense (0160 installs statement-level UPDATE,
 *  DELETE and TRUNCATE refusals on this table and the three below): a version
 *  is written once and never edited. Re-pricing a contract, moving its end date
 *  or changing a downtime target is a **new version**, so the record of what was
 *  offered, when, and who approved it cannot be rewritten after the fact —
 *  the same rule `audit_log` follows, for the same reason.
 *
 *  There is no `status` column. A version's state is derived from the decision
 *  beside it: no decision row is a draft, one decision is approved or rejected.
 *  Storing the verdict in the version row would mean updating it, and an
 *  immutable row cannot carry the one field that is expected to arrive later. */
export const fleetContractVersions = pgTable(
  'fleet_contract_versions',
  {
    ...tenant,
    fleetId: varchar('fleet_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => fleets.id, { onDelete: 'restrict' }),
    /** 1 for the first revision of a fleet's history, then 2, 3 … */
    versionNo: integer('version_no').notNull(),
    contractType: varchar('contract_type', { length: 32 }),
    contractValueHalalas: money('contract_value_halalas'),
    contractStartDate: date('contract_start_date'),
    contractEndDate: date('contract_end_date'),
    renewalDate: date('renewal_date'),
    /** What this revision changes, in one line, for the history list. */
    summary: text('summary'),
    proposedBy: varchar('proposed_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    noPerFleet: uniqueIndex('fleet_contract_versions_fleet_no_idx').on(t.orgId, t.fleetId, t.versionNo),
    byFleet: index('fleet_contract_versions_fleet_idx').on(t.orgId, t.fleetId, t.versionNo),
  }),
)

/** One band of a version's price list. Bands are half-open (`from_units`
 *  inclusive, `to_units` exclusive) so a volume list tiles without
 *  double-charging the boundary; a null `to_units` is the open-ended top band. */
export const fleetContractVersionTiers = pgTable(
  'fleet_contract_version_tiers',
  {
    ...tenant,
    versionId: varchar('version_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => fleetContractVersions.id, { onDelete: 'restrict' }),
    code: varchar('code', { length: 40 }).notNull(),
    label: varchar('label', { length: 120 }).notNull(),
    /** `per_visit` · `per_vehicle` · `per_vehicle_month` · `per_hour` · `per_km` */
    basis: varchar('basis', { length: 24 }).notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    fromUnits: integer('from_units'),
    toUnits: integer('to_units'),
    notes: text('notes'),
    position: integer('position').notNull().default(0),
  },
  (t) => ({
    byVersion: index('fleet_contract_version_tiers_version_idx').on(t.orgId, t.versionId, t.position),
    codePerVersion: uniqueIndex('fleet_contract_version_tiers_version_code_idx').on(t.orgId, t.versionId, t.code),
  }),
)

/** The service promise a version carries: the longest a vehicle of this fleet
 *  may sit in a bay for one class of repair, in whole hours. The class is the
 *  contract's word — a job card records a service and a priority, neither of
 *  which is a repair class, so nothing maps a job onto one. */
export const fleetSlaTargets = pgTable(
  'fleet_sla_targets',
  {
    ...tenant,
    versionId: varchar('version_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => fleetContractVersions.id, { onDelete: 'restrict' }),
    /** `standard` · `major` */
    repairClass: varchar('repair_class', { length: 16 }).notNull(),
    maxDowntimeHours: integer('max_downtime_hours').notNull(),
    notes: text('notes'),
  },
  (t) => ({
    classPerVersion: uniqueIndex('fleet_sla_targets_version_class_idx').on(t.orgId, t.versionId, t.repairClass),
    byVersion: index('fleet_sla_targets_version_idx').on(t.orgId, t.versionId),
  }),
)

/** An approval decision on a version. Append-only like the version itself: the
 *  decision is part of the contract's record, and one version takes at most one
 *  decision — a version already decided is not re-decidable, because a second
 *  verdict on the same terms would be two answers to one question. */
export const fleetContractVersionDecisions = pgTable(
  'fleet_contract_version_decisions',
  {
    ...tenant,
    versionId: varchar('version_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => fleetContractVersions.id, { onDelete: 'restrict' }),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => fleets.id, { onDelete: 'restrict' }),
    /** `approved` · `rejected` */
    decision: varchar('decision', { length: 16 }).notNull(),
    reason: text('reason'),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => ({
    onePerVersion: uniqueIndex('fleet_contract_version_decisions_version_idx').on(t.orgId, t.versionId),
    byFleet: index('fleet_contract_version_decisions_fleet_idx').on(t.orgId, t.fleetId, t.decidedAt),
  }),
)

export const customers = pgTable(
  'customers',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    phone: varchar('phone', { length: 32 }).notNull(),
    email: varchar('email', { length: 254 }),
    type: varchar('type', { length: 16 }).notNull().default('individual'),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }),
    /** This customer may sign in to the fleet portal and decide estimates for
     *  every customer on `fleet_id` (`drizzle/0162`). Set only by staff through
     *  `PUT /fleets/:id/portal-settings`; never accepted from a client. */
    fleetPortalManager: boolean('fleet_portal_manager').notNull().default(false),
    /** Derived from `vehicles`; never accepted from a client. */
    vehicleCount: integer('vehicle_count').notNull().default(0),
    /** Derived from paid invoices; never accepted from a client. */
    totalSpentHalalas: money('total_spent_halalas').notNull().default(0),
    lastVisitAt: timestamp('last_visit_at', { withTimezone: true }),
    lastVisitLabel: varchar('last_visit_label', { length: 64 }),
    notes: text('notes'),
  },
  (t) => ({
    byOrg: index('customers_org_idx').on(t.orgId, t.branchId),
    phonePerOrg: uniqueIndex('customers_org_phone_idx').on(t.orgId, t.phone),
    /* ADR-009 (`drizzle/0138`): legal composite FK target for `users`,
     *  `vehicles`, `job_cards` and `insurance_policies`; adds no uniqueness. */
    orgScopedId: uniqueIndex('customers_org_id_key').on(t.orgId, t.id),
    fleet: foreignKey({
      name: 'customers_fleet_fk',
      columns: [t.orgId, t.fleetId],
      foreignColumns: [fleets.orgId, fleets.id],
    }).onDelete('restrict'),
  }),
)

export const vehicles = pgTable(
  'vehicles',
  {
    ...tenant,
    plate: varchar('plate', { length: 16 }).notNull(),
    makeModel: varchar('make_model', { length: 160 }).notNull(),
    /** `make_model`'s parts (0052) — see `jobCards.vehicleBrand`. */
    vehicleBrand: varchar('vehicle_brand', { length: 60 }),
    vehicleSeries: varchar('vehicle_series', { length: 80 }),
    vehicleModel: varchar('vehicle_model', { length: 60 }),
    vehicleYear: integer('vehicle_year'),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    ownerName: varchar('owner_name', { length: 200 }),
    vin: varchar('vin', { length: 17 }),
    mileageKm: integer('mileage_km').notNull().default(0),
    /** How big the tank is (MM-04, `0096`). Recorded, never derived from a
     *  fill: null means "not recorded", and the fuel reconciliation reports a
     *  vehicle with no tank size as **unmeasured** rather than as passing.
     *
     *  **Litres**, not millilitres: the column is `numeric(12,3)` and holds
     *  55.000 for a 55-litre tank, the same three decimals `fuel_logs.litres`
     *  has had since 0030 — because the reconciliation compares the two and a
     *  float comparison of 60.000 against 60.001 is not one anybody can
     *  trust. The arithmetic that has to be exact happens in millilitres, in
     *  `toLitresMilli`; the column keeps the unit a person reads off a
     *  gauge. The property is named after the column, and the contract's own
     *  field is `tankCapacityLitres` for the same reason. */
    tankCapacityLitres: quantity('tank_capacity_litres'),
    lastServiceAt: timestamp('last_service_at', { withTimezone: true }),
    lastServiceLabel: varchar('last_service_label', { length: 64 }),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    /** `MAINTENANCE_VEHICLE_TYPES` in the contract (0133's CHECK). Null is
     *  "not classified": the vehicle then gets only the templates written for
     *  every vehicle. */
    vehicleType: varchar('vehicle_type', { length: 16 }),
  },
  (t) => ({
    byOrg: index('vehicles_org_idx').on(t.orgId, t.branchId),
    platePerOrg: uniqueIndex('vehicles_org_plate_idx').on(t.orgId, t.plate),
    /** `DATA_MODEL.md`: VIN unique per tenant. */
    vinPerOrg: uniqueIndex('vehicles_org_vin_idx').on(t.orgId, t.vin),
    /* ADR-009 (`drizzle/0138`): legal composite FK target for `job_cards`
     *  and the party/loan tables; adds no uniqueness. */
    orgScopedId: uniqueIndex('vehicles_org_id_key').on(t.orgId, t.id),
    customer: foreignKey({
      name: 'vehicles_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
  }),
)

/** Vehicle party roles (V5-05). Who a vehicle's people and organizations are,
 *  by the role each one holds, so owner, operator, driver and payer are
 *  independent of one another: the driver need not be the owner, and the owner
 *  need not be the party billed.
 *
 *  The directory link `vehicles.customer_id` / `owner_name` stays the owner of
 *  record and is migrated to a `legal_owner` row here (0109); the other roles
 *  are additive. A party is either a `customers` row or an `organizations` row,
 *  named by `party_type` + `party_id`; `party_name` is the denormalised label
 *  kept for display the way `vehicles.owner_name` is. One party may hold
 *  several roles at once (owner, employee of a company, beneficiary), and one
 *  role may be held by several parties — except an exact (role, party) pairing,
 *  which 0109's partial unique index admits only once while active, so adding
 *  the same role to the same party twice is a no-op rather than a duplicate.
 *
 *  `active` plus the `start_date`/`end_date` window say whether a role is
 *  current; a role that ended keeps its row for history. `role`, `party_type`
 *  and the date order are bounded by CHECKs in 0109. */
export const vehicleParties = pgTable(
  'vehicle_parties',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => vehicles.id, { onDelete: 'restrict' }),
    /** One of `VEHICLE_PARTY_ROLES` (contract). 0109's CHECK is the authority:
     *  `legal_owner` · `registered_operator` · `authorized_driver` · `company`
     *  · `responsible_payer` · `beneficiary` · `approval_authority` ·
     *  `warranty_provider` · `insurance_provider`. */
    role: varchar('role', { length: 24 }).notNull(),
    /** `customer` · `organization` — which table `party_id` points into. */
    partyType: varchar('party_type', { length: 16 }).notNull(),
    /** The `customers.id` or `organizations.id` this role belongs to. No FK:
     *  it is polymorphic, and `vehicles.customer_id` carries none either —
     *  existence is checked under the caller's RLS context at write time, the
     *  way the job card's `assigned_tech_id` is. */
    partyId: varchar('party_id', { length: ULID_LENGTH }).notNull(),
    /** Denormalised party label for display, like `vehicles.owner_name`. */
    partyName: varchar('party_name', { length: 200 }),
    /** The day the role began, and the day it ended — null while current. */
    startDate: date('start_date'),
    endDate: date('end_date'),
    active: boolean('active').notNull().default(true),
    notes: text('notes'),
  },
  (t) => ({
    byOrg: index('vehicle_parties_org_idx').on(t.orgId, t.branchId),
    byVehicle: index('vehicle_parties_vehicle_idx').on(t.orgId, t.vehicleId, t.role),
    /** At most one live row per (vehicle, role, party): the same role may go to
     *  many parties and a party may hold many roles, but not the identical
     *  pairing twice. Partial on the soft-delete and `active` flags so a role
     *  that ended, or a row retired, frees the pairing to be set again. */
    oneActivePerPairing: uniqueIndex('vehicle_parties_pairing_idx')
      .on(t.orgId, t.vehicleId, t.role, t.partyId)
      .where(sql`${t.deletedAt} is null and ${t.active}`),
  }),
)
/** Brief 4: shareable vehicle service history. One row per link an owner
 *  mints for a vehicle. The plaintext token is never stored — `token_hash`
 *  (SHA-256 hex) is the only trace of it, and it crosses the API boundary
 *  exactly once, in the create response. The scope switches are columns, so
 *  the public read is a pure function of this row; `expires_at` and
 *  `revoked_at` are the two kill switches every public read checks, and both
 *  read as a 404 outside the window. RLS mirrors `approval_links` (0072):
 *  `p_tenant` admits `external` for the cross-tenant hash lookup, `r_branch`
 *  bypasses it, `r_self` narrows a customer portal through `vehicles`, and
 *  `r_external` admits only the two named server-side principals (0131). */
export const vehicleHistoryShares = pgTable(
  'vehicle_history_shares',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => vehicles.id, { onDelete: 'restrict' }),
    /** SHA-256 hex of the opaque token. The hash is what the public route
     *  looks up; it cannot be reversed into a working link. */
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    includePrices: boolean('include_prices').notNull().default(false),
    includeGarageIdentity: boolean('include_garage_identity').notNull().default(false),
    /** Past this instant the link reads as a 404 — the same answer an unknown
     *  token gets, so a probed URL learns nothing. */
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** Set by the owner's revoke action. Null while the link is live; the
     *  CHECK pins the reason to the same moments (0131). */
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokedReason: text('revoked_reason'),
    /** How many times the public link was opened. Shown to the owner, so a
     *  forwarded link that keeps being read is visible to them. */
    accessCount: integer('access_count').notNull().default(0),
    lastAccessedAt: timestamp('last_accessed_at', { withTimezone: true }),
  },
  (t) => ({
    /** One hash per organization among live rows — the mint's idempotence
     *  under a retry race. */
    tokenPerOrg: uniqueIndex('vehicle_history_shares_token_idx')
      .on(t.orgId, t.tokenHash)
      .where(sql`${t.deletedAt} is null`),
    /** The public lookup filters by hash alone — it does not know the org
     *  yet — so the pair index above cannot serve it. */
    byHash: index('vehicle_history_shares_hash_idx').on(t.tokenHash),
    byVehicle: index('vehicle_history_shares_vehicle_idx').on(t.orgId, t.vehicleId, t.createdAt),
    /** The expiry sweep and the list screen both want live rows only. */
    live: index('vehicle_history_shares_live_idx')
      .on(t.orgId, t.expiresAt)
      .where(sql`${t.revokedAt} is null and ${t.deletedAt} is null`),
  }),
)

/** MM-01 (N03): the driver master record.
 *
 *  A person who drives one of the workshop's vehicles: who they are, the
 *  driving licence they hold and the day it runs out, and the vehicle they
 *  are assigned to.
 *
 *  **This table holds no credential, and may never grow one.** A driver is not
 *  an account: there is no password, no email, no token and no sign-in state
 *  here. A member of staff who also drives has a row in `users` — which does
 *  hold credentials — and a row here; the two are separate records that happen
 *  to describe the same person, and joining them would give a roster entry a
 *  way into the system.
 *
 *  The licence number is the number as printed on the card. Recording it is
 *  not a claim that the card is genuine: checking it against the authority is
 *  a separate concern with its own boundary (`docs/gov-access/REGISTER.md`,
 *  G-01 and G-03) and is not performed here. */
export const drivers = pgTable(
  'drivers',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    /** The driving licence number, as printed — **sealed at rest** (OC-02,
     *  `security/encrypted-fields.ts`, `drizzle/0103`). `text` rather than
     *  `varchar(40)` because the stored value is now a ciphertext envelope,
     *  which is longer than the number it carries and varies in length with
     *  it; the 40-character limit on what a caller may *enter* is still
     *  enforced, by `driverCreate` in the contract.
     *
     *  In Saudi Arabia this number is normally the holder's national ID or
     *  iqama number, which is why it is sealed and not merely the `iqama_number`
     *  column below. */
    licenceNumber: text('licence_number').notNull(),
    /** The keyed hash of `licence_number`, carrying the two things the sealed
     *  column can no longer do for itself: uniqueness per tenant, and lookup.
     *  Randomised ciphertext defeats both — the same licence sealed twice is
     *  two different strings — so a UNIQUE on `licence_number` would have gone
     *  on constraining nothing, and `?q=` would have searched gibberish.
     *
     *  Nullable only for the window between `drizzle/0103` and
     *  `scripts/encrypt-backfill.ts`; the unique index below is partial so
     *  that an un-backfilled row does not collide with every other one. */
    licenceNumberBidx: varchar('licence_number_bidx', { length: 64 }),
    /** The last day the licence is inside its term. Not nullable: a driver
     *  whose expiry nobody recorded is a driver nobody can warn (MM-02 reads
     *  this date, and it cannot warn about a date that was never written). */
    licenceExpiresOn: date('licence_expires_on').notNull(),
    /** The residence permit, when the driver holds one. Independent of the
     *  licence — the two expire on different days, and MM-02 tracks them as
     *  separate kinds. */
    /** Sealed at rest (OC-02). `text` for the same reason as
     *  `licence_number`; the contract still caps what may be entered at 40. */
    iqamaNumber: text('iqama_number'),
    iqamaExpiresOn: date('iqama_expires_on'),
    /** The vehicle this driver is assigned to. A soft link, like
     *  `tyre_sets.vehicle_id`: the id points at a row the caller can see, and
     *  the server fills the label and the plate from it, so the roster and the
     *  vehicle register cannot disagree about who is on which car. */
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }),
    vehiclePlate: varchar('vehicle_plate', { length: 16 }),
    phone: varchar('phone', { length: 32 }),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({
    byOrg: index('drivers_org_idx').on(t.orgId, t.branchId),
    /** One licence per tenant: the same card cannot sit on two drivers.
     *  Enforced on the blind index, because the sealed column cannot carry it
     *  (see `licenceNumberBidx`). Partial, so rows still awaiting the backfill
     *  are exempt rather than all equal to each other.
     *
     *  **The name is load-bearing.** `uniqueViolationField` in `app.ts` reads
     *  the middle segment of `<table>_org_<column>_idx` to tell a form which
     *  control collided, so naming this after the index's own column would put
     *  `licenceBidx` — a field no form is bound to and no caller has heard of —
     *  into a user-facing 409. It is named for the thing it actually makes
     *  unique, which is also the contract's field name. */
    licencePerOrg: uniqueIndex('drivers_org_licence_number_idx')
      .on(t.orgId, t.licenceNumberBidx)
      .where(sql`${t.licenceNumberBidx} is not null and ${t.deletedAt} is null`),
    byVehicle: index('drivers_vehicle_idx').on(t.orgId, t.vehicleId),
  }),
)

/** MM-02: a registration, an insurance or a periodic inspection, with the date
 *  it runs out. One current document per vehicle per kind; a superseded one is
 *  soft-deleted, not replaced. Created by migration 0103; declared here so the
 *  schema parity check sees what the database holds. */
export const vehicleDocuments = pgTable(
  'vehicle_documents',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    /** `registration` · `insurance` · `periodic_inspection` ·
     *  `driving_licence` · `iqama` (CHECK in 0103). */
    kind: varchar('kind', { length: 32 }).notNull(),
    reference: varchar('reference', { length: 80 }),
    issueDate: date('issue_date'),
    expiryDate: date('expiry_date').notNull(),
    notes: text('notes'),
  },
  (t) => ({
    liveKind: uniqueIndex('vehicle_documents_live_kind_idx')
      .on(t.orgId, t.vehicleId, t.kind)
      .where(sql`${t.deletedAt} is null`),
    byExpiry: index('vehicle_documents_expiry_idx').on(t.orgId, t.expiryDate),
    byOrg: index('vehicle_documents_org_idx').on(t.orgId, t.branchId),
  }),
)

/** MM-02: a tenant's own expiry lead times. No row means the contract
 *  defaults; the absence of a row is a real answer. Migration 0103.
 *
 *  **A null `leadTimes` means "never configured".** 0103 gave the column a
 *  NOT NULL default of `{60,30,7}`, which made a tenant that chose those
 *  three days and a tenant that chose nothing the same row. 0108 made the
 *  column nullable so the absence of a choice is a value of its own; the
 *  defaults live in the contract and are never copied into a row. */
export const documentExpirySettings = pgTable(
  'document_expiry_settings',
  {
    ...tenant,
    /** The tenant's own lead times, largest first. Null when it has never
     *  configured any, in which case the contract's defaults apply. */
    leadTimes: integer('lead_times').array(),
    /** The day this tenant was last swept. The daily job reads it to know
     *  which tenants still need a sweep today. */
    lastSweptOn: date('last_swept_on'),
  },
  (t) => ({
    onePerOrg: uniqueIndex('document_expiry_settings_org_idx')
      .on(t.orgId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** MM-02: what the daily expiry job raised — one row per subject per document
 *  per lead time. The unique index is the fires-once guarantee, and it is
 *  deliberately not partial on `deleted_at`: an acknowledged, archived alert
 *  must still block a re-raise for the same document at the same lead time.
 *  Migration 0103. */
export const expiryAlerts = pgTable(
  'expiry_alerts',
  {
    ...tenant,
    /** `vehicle` · `driver` (CHECK in 0103). */
    subjectKind: varchar('subject_kind', { length: 16 }).notNull(),
    subjectId: varchar('subject_id', { length: ULID_LENGTH }).notNull(),
    subjectLabel: varchar('subject_label', { length: 200 }).notNull(),
    documentId: varchar('document_id', { length: ULID_LENGTH }).notNull(),
    kind: varchar('kind', { length: 32 }).notNull(),
    expiryDate: date('expiry_date').notNull(),
    thresholdDays: integer('threshold_days').notNull(),
    daysLeftAtFire: integer('days_left_at_fire').notNull(),
    /** `info` · `warning` · `critical` (CHECK in 0103). */
    severity: varchar('severity', { length: 16 }).notNull(),
    notificationId: varchar('notification_id', { length: ULID_LENGTH }),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
  },
  (t) => ({
    firesOnce: uniqueIndex('expiry_alerts_once_idx').on(
      t.orgId,
      t.subjectKind,
      t.subjectId,
      t.kind,
      t.expiryDate,
      t.thresholdDays,
    ),
    outstanding: index('expiry_alerts_outstanding_idx')
      .on(t.orgId, t.expiryDate)
      .where(sql`${t.acknowledgedAt} is null`),
    byOrg: index('expiry_alerts_org_idx').on(t.orgId, t.branchId),
  }),
)

/** GV-02 (N01, N03): the paper a workshop holds about a car and about the
 *  person who drives it — registration, insurance, periodic inspection for the
 *  vehicle; driving licence and iqama for the driver.
 *
 *  One table for both halves, because the **verification question is the same
 *  question**: is this document genuine and current, who says so, when, and
 *  against which reference number. A second table would answer it twice and
 *  drift.
 *
 *  The subject is a vehicle or a driver, never both and never neither — a CHECK
 *  enforces that, so a document cannot float unattached or be counted for two
 *  records at once. A driver subject points at the `customers` row: the person
 *  record this system keeps today. It carries no licence fields of its own; the
 *  driver's own record is a separate task's work (MM-01), and the open question
 *  is recorded in `docs/gov-access/vehicle-driver-documents.md`.
 *
 *  The verification columns are the hook an official check plugs into:
 *
 *  - `verification_status` — `unverified` · `verified` · `failed`. Three
 *    states and no fourth, because "nobody has checked this" must never read
 *    as a pass.
 *  - `verification_source` — `manual` · `gov_api`, null while unverified.
 *    `gov_api` is a value no code path writes today: no government access is
 *    configured.
 *  - `verification_note` — why the checker decided. Required by the contract
 *    for a check, and kept on the row so a reader of the record sees the
 *    reason without joining the audit trail.
 *
 *  A second CHECK holds the four together: a `verified` or `failed` document
 *  must name a source and a time, and an `unverified` one must not. That is
 *  what makes a fabricated "verified" impossible to write by accident. */
export const vehicleDriverDocuments = pgTable(
  'vehicle_driver_documents',
  {
    ...tenant,
    /** `vehicle` · `driver` — which of the two subject columns below is set. */
    subject: varchar('subject', { length: 16 }).notNull(),
    /** A `vehicles.id` when `subject` is `vehicle`, otherwise the driver's own
     *  record id. Deliberately not a foreign key: the driver side has no
     *  table of its own yet (MM-01), and a constraint to a table that does not
     *  exist cannot be written. The route resolves the subject inside the
     *  caller's RLS context, so an id from another tenant is a 404. */
    subjectId: varchar('subject_id', { length: ULID_LENGTH }).notNull(),
    /** `registration` · `insurance` · `inspection` · `driving_licence` ·
     *  `iqama`. Which half a type belongs to is enforced by the route and by
     *  the CHECK below. */
    documentType: varchar('document_type', { length: 24 }).notNull(),
    /** The number printed on the document, as read off the paper — **sealed at
     *  rest** (OC-02, `drizzle/0103`). Free text: the formats differ by
     *  authority, and a schema that guessed one would refuse a real number.
     *  The contract still caps an entered value at 80 characters.
     *
     *  Sealed for every document type, not only `iqama` and `driving_licence`
     *  where the value is literally a national identifier. A column that were
     *  ciphertext for two of its five types would need every reader to know
     *  which, and an insurance policy number is not worth that ambiguity. */
    referenceNumber: text('reference_number'),
    issuedOn: date('issued_on'),
    expiresOn: date('expires_on'),
    /** `unverified` · `verified` · `failed`. */
    verificationStatus: varchar('verification_status', { length: 16 }).notNull().default('unverified'),
    /** `manual` · `gov_api`; null until a check happens. */
    verificationSource: varchar('verification_source', { length: 24 }),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    verifiedBy: varchar('verified_by', { length: ULID_LENGTH }),
    verificationNote: text('verification_note'),
    notes: text('notes'),
  },
  (t) => ({
    bySubject: index('vehicle_driver_documents_subject_idx').on(t.orgId, t.subject, t.subjectId),
    byStatus: index('vehicle_driver_documents_status_idx').on(t.orgId, t.verificationStatus),
    /** One document of a type per subject. A withdrawn document keeps its
     *  slot — bringing it back is a restore, not a second row with the same
     *  type and a different answer. */
    typePerSubject: uniqueIndex('vehicle_driver_documents_type_per_subject_idx').on(
      t.orgId,
      t.subject,
      t.subjectId,
      t.documentType,
    ),
  }),
)

/** A kind of service that comes round on a km and/or day interval (MM-03,
 *  0133). `vehicleType` null means the template applies to every vehicle. */
export const maintenanceTemplates = pgTable(
  'maintenance_templates',
  {
    ...tenant,
    name: varchar('name', { length: 120 }).notNull(),
    vehicleType: varchar('vehicle_type', { length: 16 }),
    intervalKm: integer('interval_km'),
    intervalDays: integer('interval_days'),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({
    byOrg: index('maintenance_templates_org_idx').on(t.orgId, t.branchId),
  }),
)

/** A template attached to one vehicle, with the last service it has seen
 *  (MM-03, 0133). `remindedStatus` is the rung last reminded for the current
 *  cycle (`due` · `overdue`); recording a service clears it. */
export const vehicleMaintenanceSchedules = pgTable(
  'vehicle_maintenance_schedules',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => vehicles.id, { onDelete: 'restrict' }),
    templateId: varchar('template_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => maintenanceTemplates.id, { onDelete: 'restrict' }),
    lastServiceKm: integer('last_service_km'),
    lastServiceAt: date('last_service_at'),
    snoozedUntil: date('snoozed_until'),
    remindedStatus: varchar('reminded_status', { length: 16 }),
    remindedAt: timestamp('reminded_at', { withTimezone: true }),
  },
  (t) => ({
    livePerTemplate: uniqueIndex('vehicle_maintenance_schedules_live_idx')
      .on(t.orgId, t.vehicleId, t.templateId)
      .where(sql`${t.deletedAt} is null`),
    byVehicle: index('vehicle_maintenance_schedules_vehicle_idx').on(t.orgId, t.vehicleId),
  }),
)

export const services = pgTable('services', {
  ...tenant,
  icon: varchar('icon', { length: 64 }).notNull(),
  label: varchar('label', { length: 120 }).notNull(),
})

/* ------------------------------------------------------------ workshop core */

export const jobCards = pgTable(
  'job_cards',
  {
    ...tenant,
    /** The human code the board shows, e.g. `A3F8B2C1`. */
    code: varchar('code', { length: 32 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    /** The label's parts (0052): brand, series, model and model year, so a
     *  report groups by brand or year without parsing `vehicle_label`. Null on
     *  a card opened before they were recorded, or by a caller that only had
     *  the label (the appointment hand-off). Year and odometer are bounded by
     *  CHECKs in 0052. */
    vehicleBrand: varchar('vehicle_brand', { length: 60 }),
    vehicleSeries: varchar('vehicle_series', { length: 80 }),
    vehicleModel: varchar('vehicle_model', { length: 60 }),
    vehicleYear: integer('vehicle_year'),
    /** The odometer at check-in, whole kilometres. Distinct from the vehicle
     *  record's `mileage_km`, which is the car's latest known reading. */
    odometerKm: integer('odometer_km'),
    service: varchar('service', { length: 32 }).notNull(),
    status: varchar('status', { length: 24 }).notNull().default('pending'),
    stage: varchar('stage', { length: 24 }).notNull().default('checkin'),
    priority: varchar('priority', { length: 16 }).notNull().default('medium'),
    /** The `own`/`assigned` data scope keys off this column. */
    assignedTechId: varchar('assigned_tech_id', { length: ULID_LENGTH }),
    complaint: text('complaint'),
    qcPassedBy: varchar('qc_passed_by', { length: ULID_LENGTH }),
    /** The appointment this job card was opened from, when it came from one
     *  (DF-007). A partial unique index makes one appointment produce at most
     *  one live job card. Null for a car that arrived at the counter. */
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }),
    /** The instant the booking behind this card was due to start, applied in
     *  the organization's own time zone when the card was opened from it
     *  (0120). Null for a car that arrived at the counter.
     *
     *  It lives on the card, rather than being read back from `appointments`,
     *  because the late-arrival rule must not depend on whether the reader's
     *  row scope can see the booking — `appointments` carries `r_own`, so a
     *  technician sees the card and not the slot. See 0120. */
    bookedStartAt: timestamp('booked_start_at', { withTimezone: true }),
    /** The service bay the car is in (BLK-013 wave 2 · pack AC). Set through
     *  `PUT /jobs/:id/bay`, never the generic PATCH. A bay's occupancy is read
     *  from this column on a job in a live stage — see `service_bays`. */
    bayId: varchar('bay_id', { length: ULID_LENGTH }),
    /* ── CC-02: expected duration, and the comeback link ──────────────────
     *
     * `expectedMinutes` is how long the work was expected to take, set by
     * whoever assigned the job (`POST /jobs/:id/assign`). It is the numerator
     * of the efficiency KPI, whose denominator is CC-01's net timer minutes —
     * which is why the figure could not exist before 0094. Null on a card
     * assigned before the garage started setting durations, and the KPI is
     * withheld for that technician rather than reported as 0.
     *
     * `expectedSource` records where the number came from (`manual`,
     * `standard` from a canned job's standard time, `suggested` from the
     * garage's own median net time). Two identical integers mean different
     * things, and only this column tells them apart when the efficiency
     * figure is later disputed. CHECKs in 0118 keep the three expected_*
     * columns from disagreeing: a minute count with no source, or a source
     * with no minute count, is refused by the database.
     *
     * `redoesJobCardId` is the comeback link — this job card redoes that one.
     * It is what the rework and quality KPIs count, and it points at
     * `job_cards` itself (FK in 0118, never itself per a CHECK). A comeback
     * counts against the technician of the *original* job, which is the only
     * attribution that answers "did the work hold?". */
    expectedMinutes: integer('expected_minutes'),
    expectedSource: varchar('expected_source', { length: 16 }),
    expectedSetBy: varchar('expected_set_by', { length: ULID_LENGTH }),
    expectedSetAt: timestamp('expected_set_at', { withTimezone: true }),
    redoesJobCardId: varchar('redoes_job_card_id', { length: ULID_LENGTH }),
    /** CC-08: the live finish estimate, kept by the job-timer routes
     *  (`notifications/service-moves.ts`). Null when it cannot be stated. */
    etaAt: timestamp('eta_at', { withTimezone: true }),
    /** CC-08: true while every live timer on the job is paused. */
    etaPaused: boolean('eta_paused').notNull().default(false),
    /* ── Job core C1 (`drizzle/0171`): who pays for this job ──────────────
     * `retail` is the customer at the counter; `fleet` and `insurance` name
     * the partner who pays (a CHECK keeps the two in step). Set through
     * `PUT /jobs/:id/payer`. `awaitingFleetConfirmation` is true while a fleet
     * payer has a sent version it has not decided. */
    payerType: varchar('payer_type', { length: 16 }).notNull().default('retail'),
    payerPartnerId: varchar('payer_partner_id', { length: ULID_LENGTH }),
    awaitingFleetConfirmation: boolean('awaiting_fleet_confirmation').notNull().default(false),
  },
  (t) => ({
    codePerOrg: uniqueIndex('job_cards_org_code_idx').on(t.orgId, t.code),
    /* 0171: composite FK target for the job-core tables. */
    orgScopedId: uniqueIndex('job_cards_org_id_key').on(t.orgId, t.id),
    payerPartner: foreignKey({
      name: 'job_cards_payer_partner_fk',
      columns: [t.orgId, t.payerPartnerId],
      foreignColumns: [partners.orgId, partners.id],
    }).onDelete('restrict'),
    byOrg: index('job_cards_org_idx').on(t.orgId, t.branchId, t.status),
    byTech: index('job_cards_tech_idx').on(t.orgId, t.assignedTechId),
    byAppointment: index('job_cards_appointment_idx').on(t.orgId, t.appointmentId),
    /** The rework KPI reads comebacks by the job they redo, so the lookup is
     *  by the target and not by the comeback. Partial: almost no job card is a
     *  comeback. */
    byRedoes: index('job_cards_redoes_idx')
      .on(t.orgId, t.redoesJobCardId)
      .where(sql`${t.redoesJobCardId} is not null`),
    /* ADR-009 Tier 2 (`drizzle/0138`): whose car is on the ramp — both links
     *  same-tenant by construction. */
    customer: foreignKey({
      name: 'job_cards_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    vehicle: foreignKey({
      name: 'job_cards_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
  }),
)

export const appointments = pgTable(
  'appointments',
  {
    ...tenant,
    scheduledDate: date('scheduled_date').notNull(),
    timeLabel: varchar('time_label', { length: 16 }).notNull(),
    /** Minutes past midnight — the machine value the bay-overlap check uses. */
    startMinute: integer('start_minute').notNull(),
    durationMins: integer('duration_mins').notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    /** `vehicle_label`'s parts (0052), copied onto the job card the
     *  appointment opens — see `jobCards.vehicleBrand`. */
    vehicleBrand: varchar('vehicle_brand', { length: 60 }),
    vehicleSeries: varchar('vehicle_series', { length: 80 }),
    vehicleModel: varchar('vehicle_model', { length: 60 }),
    vehicleYear: integer('vehicle_year'),
    /** Taken at booking when the customer has it; not unique here — the
     *  vehicle record is where a VIN is one per tenant. */
    vin: varchar('vin', { length: 17 }),
    plate: varchar('plate', { length: 16 }).notNull(),
    serviceLabel: varchar('service_label', { length: 80 }).notNull(),
    bay: varchar('bay', { length: 32 }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }),
    technicianName: varchar('technician_name', { length: 200 }),
    status: varchar('status', { length: 16 }).notNull().default('awaiting'),
    /** The series this booking is one date of, or null for a one-off (0088). */
    seriesId: varchar('series_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byDate: index('appointments_date_idx').on(t.orgId, t.branchId, t.scheduledDate),
    byBay: index('appointments_bay_idx').on(t.orgId, t.scheduledDate, t.bay),
    /** The series' own bookings, for a series detail and for "this date of the
     *  series" lookups. */
    bySeries: index('appointments_series_idx').on(t.orgId, t.seriesId),
  }),
)

/** A booking that repeats — the monthly service contract, the weekly courtesy
 *  check. The row is the plan, not the bookings: every occurrence is a real
 *  `appointments` row carrying `seriesId`, so the bay rule, the board, the
 *  reminders and the job-card hand-off apply to a recurring booking exactly as
 *  they do to a one-off. Materialising is what makes that true — a series that
 *  only computed its dates on demand would be a second kind of booking with its
 *  own rules and its own holes.
 *
 *  `endDate` is the last date the series may book, inclusive, and is always
 *  present: a series that ran "until it is stopped" is one whose bookings pile
 *  up unseen. `status` is `active` or `ended` — `ended` after its end date
 *  passes or when a counter stops it early, and never reopened, because the
 *  bookings a series already made are history either way. */
export const appointmentSeries = pgTable(
  'appointment_series',
  {
    ...tenant,
    /** `weekly` · `monthly` — see `recurrenceDates` in the contract. */
    frequency: varchar('frequency', { length: 16 }).notNull(),
    /** The booking the plan repeats: the same fields an appointment carries,
     *  copied here so a skipped or rebooked date can be recreated from the
     *  plan rather than from whichever occurrence was last edited. */
    scheduledDate: date('scheduled_date').notNull(),
    timeLabel: varchar('time_label', { length: 16 }).notNull(),
    startMinute: integer('start_minute').notNull(),
    durationMins: integer('duration_mins').notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    vehicleBrand: varchar('vehicle_brand', { length: 60 }),
    vehicleSeries: varchar('vehicle_series', { length: 80 }),
    vehicleModel: varchar('vehicle_model', { length: 60 }),
    vehicleYear: integer('vehicle_year'),
    vin: varchar('vin', { length: 17 }),
    plate: varchar('plate', { length: 16 }).notNull(),
    serviceLabel: varchar('service_label', { length: 80 }).notNull(),
    bay: varchar('bay', { length: 32 }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }),
    technicianName: varchar('technician_name', { length: 200 }),
    /** The last date the series may book, inclusive (0088). */
    endDate: date('end_date').notNull(),
    /** `active` · `ended`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    /** The booking every other occurrence was made from, so a counter can open
     *  the plan itself. */
    firstAppointmentId: varchar('first_appointment_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byOrg: index('appointment_series_org_idx').on(t.orgId, t.status, t.startMinute),
    byEnd: index('appointment_series_end_idx').on(t.orgId, t.endDate),
  }),
)

/** One date of a series that was not booked, and why.
 *
 *  Read by the board to explain a gap, and read by the materialiser so a date
 *  that was skipped is not booked again if the series is ever extended. A
 *  booking that was called off is an `appointments` row in `cancelled` *and* a
 *  row here: the row is what keeps the date out of a re-materialisation, the
 *  appointment is what the counter reads on the board. */
export const appointmentSeriesExceptions = pgTable(
  'appointment_series_exceptions',
  {
    ...tenant,
    seriesId: varchar('series_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => appointmentSeries.id, { onDelete: 'restrict' }),
    /** The date passed, inclusive of both ends of the series' range. */
    occurrenceDate: date('occurrence_date').notNull(),
    /** `skipped` · `cancelled` — see `recurrenceException`. */
    status: varchar('status', { length: 16 }).notNull(),
    /** The booking that was called off, for a `cancelled` row. */
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }),
    reason: text('reason'),
  },
  (t) => ({
    /** One row per date per series: a date cannot be both skipped and
     *  cancelled, and re-marking it updates rather than accumulates. */
    datePerSeries: uniqueIndex('appointment_series_exceptions_idx').on(
      t.orgId,
      t.seriesId,
      t.occurrenceDate,
    ),
    bySeries: index('appointment_series_exceptions_series_idx').on(t.orgId, t.seriesId),
  }),
)

export const estimates = pgTable(
  'estimates',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    /** The discount code this estimate carries, when the discount came from
     *  one (MM-11). Null for a discount typed by hand. `discount_halalas`
     *  stays the field the totals are computed from either way: a promotion
     *  changes who decided the number, not how the arithmetic reads it. */
    discountCodeId: varchar('discount_code_id', { length: ULID_LENGTH }),
    totalHalalas: money('total_halalas').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    validUntil: timestamp('valid_until', { withTimezone: true }),
    /** Segregation of duties: the submitter may not also approve. */
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    /** The customer's OTP e-signature, persisted on the record rather than only
     *  in the audit trail (DF-007). This is the customer saying yes; the shop's
     *  own authorisation against the approval ceiling stays in `status` /
     *  `approvedBy`, so a code from a phone can never stand in for it. */
    customerSignedAt: timestamp('customer_signed_at', { withTimezone: true }),
    customerSignatureChannel: varchar('customer_signature_channel', { length: 16 }),
    customerSignatureChallengeId: varchar('customer_signature_challenge_id', {
      length: ULID_LENGTH,
    }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('estimates_org_code_idx').on(t.orgId, t.code),
    byOrg: index('estimates_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `invoices.estimate_id`, `estimate_lines` and `declined_jobs`. */
    orgScopedId: uniqueIndex('estimates_org_id_key').on(t.orgId, t.id),
  }),
)

/** One version of an estimate (job core C1, `drizzle/0171`): v1 is the
 *  estimate as first sent, a later non-supplementary version is a revision
 *  that supersedes it, and a `supplementary` version is extra work found during
 *  repair — always a new payer decision, whatever the amount. `backfilled`
 *  marks the v1 rows 0171 wrote for estimates that predate job core.
 *  `estimates.version` is unrelated: it is the optimistic lock. */
export const estimateVersions = pgTable(
  'estimate_versions',
  {
    ...tenant,
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    versionNo: integer('version_no').notNull(),
    supplementary: boolean('supplementary').notNull().default(false),
    status: varchar('status', { length: 20 }).notNull().default('draft'),
    note: text('note'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    backfilled: boolean('backfilled').notNull().default(false),
  },
  (t) => ({
    orgScopedId: uniqueIndex('estimate_versions_org_id_key').on(t.orgId, t.id),
    estimateScopedId: uniqueIndex('estimate_versions_estimate_id_key').on(t.orgId, t.estimateId, t.id),
    versionNo: uniqueIndex('estimate_versions_no_idx').on(t.orgId, t.estimateId, t.versionNo),
    byJob: index('estimate_versions_job_idx').on(t.orgId, t.jobCardId),
    estimate: foreignKey({
      name: 'estimate_versions_estimate_fk',
      columns: [t.orgId, t.estimateId],
      foreignColumns: [estimates.orgId, estimates.id],
    }).onDelete('restrict'),
    jobCard: foreignKey({
      name: 'estimate_versions_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
  }),
)

export const estimateLines = pgTable(
  'estimate_lines',
  {
    ...tenant,
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    sort: integer('sort').notNull().default(0),
    /* ── Job core C1 (`drizzle/0171`) ──────────────────────────────────────
     * The version the line belongs to (null on a line the legacy estimate
     * route wrote), its type (`part | labour | paint`; null on a legacy line,
     * read as `kind`), and the payer's decision. `approvedHalalas` is set
     * exactly when the decision is `adjusted`; a reason is required for
     * `adjusted` and `rejected`. Rework is never billable. */
    versionId: varchar('version_id', { length: ULID_LENGTH }),
    lineType: varchar('line_type', { length: 16 }),
    payerDecision: varchar('payer_decision', { length: 12 }).notNull().default('pending'),
    approvedHalalas: money('approved_halalas'),
    decisionReason: text('decision_reason'),
    isRework: boolean('is_rework').notNull().default(false),
    recommendNextVisit: boolean('recommend_next_visit').notNull().default(false),
    photoCount: integer('photo_count').notNull().default(0),
  },
  (t) => ({
    byEstimate: index('estimate_lines_estimate_idx').on(t.orgId, t.estimateId),
    byVersion: index('estimate_lines_version_idx').on(t.orgId, t.versionId),
    orgScopedId: uniqueIndex('estimate_lines_org_id_key').on(t.orgId, t.id),
    versionRef: foreignKey({
      name: 'estimate_lines_version_fk',
      columns: [t.orgId, t.estimateId, t.versionId],
      foreignColumns: [estimateVersions.orgId, estimateVersions.estimateId, estimateVersions.id],
    }).onDelete('restrict'),
    /* ADR-009 Tier 1 (`drizzle/0137`): the approved total is the sum of these
     *  lines; an orphan line is money in no document. */
    estimate: foreignKey({
      name: 'estimate_lines_estimate_fk',
      columns: [t.orgId, t.estimateId],
      foreignColumns: [estimates.orgId, estimates.id],
    }).onDelete('restrict'),
  }),
)

/** Who decided which lines of a version, when, and through which channel
 *  (job core C1, `drizzle/0171`; HANDOFF §4 rule 8). Append-only by trigger. */
export const estimateApprovals = pgTable(
  'estimate_approvals',
  {
    ...tenant,
    versionId: varchar('version_id', { length: ULID_LENGTH }).notNull(),
    lineIds: jsonb('line_ids').$type<string[]>().notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
    channel: varchar('channel', { length: 8 }).notNull(),
    note: text('note'),
  },
  (t) => ({
    byVersion: index('estimate_approvals_version_idx').on(t.orgId, t.versionId, t.at),
    versionRef: foreignKey({
      name: 'estimate_approvals_version_fk',
      columns: [t.orgId, t.versionId],
      foreignColumns: [estimateVersions.orgId, estimateVersions.id],
    }).onDelete('restrict'),
    user: foreignKey({
      name: 'estimate_approvals_user_fk',
      columns: [t.orgId, t.userId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
  }),
)

/** One QC attempt on a job card (job core C2, `drizzle/0171`): six fixed
 *  items in `qc_round_items`; `passed` only at six out of six. */
export const qcRounds = pgTable(
  'qc_rounds',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    roundNo: integer('round_no').notNull(),
    passed: boolean('passed').notNull(),
    recordedBy: varchar('recorded_by', { length: ULID_LENGTH }).notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    orgScopedId: uniqueIndex('qc_rounds_org_id_key').on(t.orgId, t.id),
    roundNo: uniqueIndex('qc_rounds_job_round_idx').on(t.orgId, t.jobCardId, t.roundNo),
    jobCard: foreignKey({
      name: 'qc_rounds_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    recorder: foreignKey({
      name: 'qc_rounds_recorded_by_fk',
      columns: [t.orgId, t.recordedBy],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
  }),
)

/** One item's result in a QC round. The key is one of the six (CHECK). */
export const qcRoundItems = pgTable(
  'qc_round_items',
  {
    ...tenant,
    roundId: varchar('round_id', { length: ULID_LENGTH }).notNull(),
    itemKey: varchar('item_key', { length: 32 }).notNull(),
    pass: boolean('pass').notNull(),
    reason: text('reason'),
  },
  (t) => ({
    itemKey: uniqueIndex('qc_round_items_key_idx').on(t.orgId, t.roundId, t.itemKey),
    round: foreignKey({
      name: 'qc_round_items_round_fk',
      columns: [t.orgId, t.roundId],
      foreignColumns: [qcRounds.orgId, qcRounds.id],
    }).onDelete('restrict'),
  }),
)

/** Declined Job Tracking & Follow-Up (Sprint 1, P0). A row per estimate line —
 *  or per whole estimate when the customer declines the job outright — a
 *  customer said no to. Deliberately its own table rather than a status on
 *  `estimate_lines`: a decline starts a sales follow-up lifecycle (contacted,
 *  reconsidering, expired…) that has nothing to do with the estimate's own
 *  document lifecycle, and recording it separately means an estimate's money
 *  totals are never at risk of a follow-up-workflow bug. `estimateLineId` is
 *  null when the whole estimate was declined rather than one line of it. */
export const declinedJobs = pgTable(
  'declined_jobs',
  {
    ...tenant,
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    estimateLineId: varchar('estimate_line_id', { length: ULID_LENGTH }),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    advisorId: varchar('advisor_id', { length: ULID_LENGTH }),
    description: varchar('description', { length: 300 }).notNull(),
    reasonCategory: varchar('reason_category', { length: 32 }).notNull().default('other'),
    reasonNotes: text('reason_notes'),
    /** OK is never stored here — a declined job is by definition not OK; the
     *  scale mirrors the DVHC severity ladder so a report can line the two up. */
    safetySeverity: varchar('safety_severity', { length: 16 }).notNull().default('monitor'),
    valueHalalas: money('value_halalas').notNull().default(0),
    status: varchar('status', { length: 24 }).notNull().default('declined'),
    followUpDate: date('follow_up_date'),
    followUpNotes: text('follow_up_notes'),
    declinedAt: timestamp('declined_at', { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('declined_jobs_org_idx').on(t.orgId, t.branchId, t.status),
    byEstimate: index('declined_jobs_estimate_idx').on(t.orgId, t.estimateId),
    /* One active tracking row per line — re-declining an already-tracked line
     * is a follow-up update, not a second record. Partial so a resolved line
     * can be declined again on a future visit, and a whole-estimate decline
     * (`estimate_line_id` null) is never constrained by this index. */
    oncePerLine: uniqueIndex('declined_jobs_line_once_idx')
      .on(t.orgId, t.estimateLineId)
      .where(sql`${t.estimateLineId} is not null and ${t.status} = 'declined' and ${t.deletedAt} is null`),
    /* ADR-009 Tier 1 (`drizzle/0137`): the declined value is taken from the
     *  estimate the customer said no to. */
    estimate: foreignKey({
      name: 'declined_jobs_estimate_fk',
      columns: [t.orgId, t.estimateId],
      foreignColumns: [estimates.orgId, estimates.id],
    }).onDelete('restrict'),
  }),
)

/** Digital Vehicle Health Check — inspection findings (Sprint 2, P0). One row
 *  per checklist point on one job card; see `packages/contract/src/entities/inspection.ts`
 *  for why `internalNote` and `customerNote` are kept apart. */
export const inspectionFindings = pgTable(
  'inspection_findings',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    category: varchar('category', { length: 64 }).notNull(),
    categoryAr: varchar('category_ar', { length: 64 }),
    item: varchar('item', { length: 120 }).notNull(),
    itemAr: varchar('item_ar', { length: 120 }),
    /** The DVHC ladder: ok, monitor, attention, urgent, unsafe. */
    severity: varchar('severity', { length: 16 }).notNull().default('ok'),
    internalNote: text('internal_note'),
    customerNote: text('customer_note'),
    /** The estimate line this finding was priced onto, once one exists. */
    estimateLineId: varchar('estimate_line_id', { length: ULID_LENGTH }),
    recordedBy: varchar('recorded_by', { length: ULID_LENGTH }),
    /** GL-06 review flow — `INSPECTION_FINDING_REVIEW_TRANSITIONS` in the
     *  contract. Each stage stamps its own actor and time; the CHECKs in
     *  `drizzle/0137_inspection_finding_review.sql` refuse a state whose
     *  earlier stamps are missing, and RLS shows a customer only the
     *  advisor-released states. */
    reviewStatus: varchar('review_status', { length: 24 }).notNull().default('recorded'),
    checkRequestedBy: varchar('check_requested_by', { length: ULID_LENGTH }),
    checkRequestedAt: timestamp('check_requested_at', { withTimezone: true }),
    checkRequestNote: text('check_request_note'),
    supervisorDecidedBy: varchar('supervisor_decided_by', { length: ULID_LENGTH }),
    supervisorDecidedAt: timestamp('supervisor_decided_at', { withTimezone: true }),
    supervisorNote: text('supervisor_note'),
    advisorReleasedBy: varchar('advisor_released_by', { length: ULID_LENGTH }),
    advisorReleasedAt: timestamp('advisor_released_at', { withTimezone: true }),
    /** The advisor's price for the work, as put on the estimate line. */
    customerPriceHalalas: money('customer_price_halalas'),
    /** Null when the answer came through the public approval link, which has
     *  no signed-in user; `customerDecisionSource` says which path it was. */
    customerDecidedBy: varchar('customer_decided_by', { length: ULID_LENGTH }),
    customerDecidedAt: timestamp('customer_decided_at', { withTimezone: true }),
    customerDecisionSource: varchar('customer_decision_source', { length: 16 }),
  },
  (t) => ({
    byJob: index('inspection_findings_job_idx').on(t.orgId, t.jobCardId),
    /* The supervisor and advisor queues filter on the stage. */
    byReview: index('inspection_findings_review_idx').on(t.orgId, t.reviewStatus),
    byEstimateLine: index('inspection_findings_estimate_line_idx').on(t.orgId, t.estimateLineId),
  }),
)

/** Photo/video evidence attached to an inspection finding. The bytes live on
 *  disk (`server/src/storage/media.ts`); `storageKey` is the only pointer to
 *  them a row carries — it is never returned to a client, which instead reads
 *  `GET /inspection-media/:id/file`. */
export const inspectionMedia = pgTable(
  'inspection_media',
  {
    ...tenant,
    findingId: varchar('finding_id', { length: ULID_LENGTH }).notNull(),
    /** Denormalised from the finding so RLS and queries never need the join
     *  just to know which job card a piece of evidence belongs to. */
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    kind: varchar('kind', { length: 8 }).notNull(),
    stage: varchar('stage', { length: 8 }).notNull().default('before'),
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    /** Arrow/box/text overlays, in the media's own 0–1 fractional coordinates. */
    annotations: jsonb('annotations').notNull().default(sql`'[]'::jsonb`),
    uploadedBy: varchar('uploaded_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byFinding: index('inspection_media_finding_idx').on(t.orgId, t.findingId),
    byJob: index('inspection_media_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** Customer sign-off at delivery (Sprint 2, P0). One row per job card — the
 *  signature image lives on disk (`server/src/storage/media.ts`), `storageKey`
 *  is the only pointer to it a row carries, and it is served only through
 *  `GET /delivery-signoffs/:id/signature`. */
export const deliverySignoffs = pgTable(
  'delivery_signoffs',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /** Denormalised from the job card at creation time, not trusted from the
     *  request — the person signing on the shared device is a customer, not
     *  the staff principal making the call. */
    signedByName: varchar('signed_by_name', { length: 200 }).notNull(),
    agreedAt: timestamp('agreed_at', { withTimezone: true }).notNull(),
    /** `customerNotified`/`keysReturned`/`documentsReady`/`invoiceAttached`/
     *  `cleaned`/`qualityCheck` — filled in once the advisor has walked it. */
    checklist: jsonb('checklist').notNull().default(sql`'{}'::jsonb`),
    odometerOut: integer('odometer_out'),
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
  },
  (t) => ({
    byJob: index('delivery_signoffs_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** A gate pass — the one-time permission for a vehicle to leave the yard
 *  (MM-09).
 *
 *  The delivery sign-off says the customer took the keys; this says when the
 *  car actually crossed the gate. The advisor issues a pass at the delivery
 *  desk, the customer shows the code, and the guard's scan marks the vehicle
 *  out — which spends the pass. `status` therefore only ever moves
 *  `issued → used`, and the route that moves it is the only route that can.
 *
 *  `code` is stored in the clear, unlike `approval_links.token_hash`: a pass
 *  has to be re-readable at the desk (the customer lost their phone, the
 *  printer jammed), and the code is not a secret the customer must not have —
 *  it is the thing they show the guard. The single-use guarantee comes from
 *  the status transition, not from the code's secrecy. */
export const gatePasses = pgTable(
  'gate_passes',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /** What the customer shows and the guard scans. */
    code: varchar('code', { length: 64 }).notNull(),
    /** `issued` — printed, not yet spent. `used` — the vehicle has left. */
    status: varchar('status', { length: 16 }).notNull().default('issued'),
    /** When the pass stops being spendable. */
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** When the vehicle left the yard — null until the pass is spent. */
    usedAt: timestamp('used_at', { withTimezone: true }),
    /** The guard who let the vehicle out. */
    usedBy: varchar('used_by', { length: ULID_LENGTH }),
    /** Denormalised from the job card at issue time, so the guard's list names
     *  the vehicle and its customer without a join per row. */
    vehicleLabel: varchar('vehicle_label', { length: 200 }),
    customerName: varchar('customer_name', { length: 200 }),
    jobCardCode: varchar('job_card_code', { length: 64 }),
  },
  (t) => ({
    byJob: index('gate_passes_job_idx').on(t.orgId, t.jobCardId),
    byCode: uniqueIndex('gate_passes_code_idx').on(t.orgId, t.code),
  }),
)

/** A job waiting on parts, or on an approval no other row holds (CC-10).
 *
 *  Recorded, not derived: no table ties a job card to the parts it needs — a
 *  purchase order names a supplier, not a job — so the supervisor says so, with
 *  the person chasing it. A job waiting on its own `sent` estimate is derived by
 *  `GET /workshop/blocked-work` and never stored here. One open hold per job
 *  per reason (`job_holds_open_idx`); releasing one stamps `releasedAt`. */
export const jobHolds = pgTable(
  'job_holds',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => jobCards.id, { onDelete: 'restrict' }),
    /** `parts` · `approval`. */
    reason: varchar('reason', { length: 16 }).notNull(),
    note: varchar('note', { length: 500 }),
    /** The staff user chasing it. */
    ownerUserId: varchar('owner_user_id', { length: ULID_LENGTH }),
    raisedAt: timestamp('raised_at', { withTimezone: true }).notNull().defaultNow(),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    releasedBy: varchar('released_by', { length: ULID_LENGTH }),
    releaseNote: varchar('release_note', { length: 500 }),
  },
  (t) => ({
    openPerReason: uniqueIndex('job_holds_open_idx')
      .on(t.orgId, t.jobCardId, t.reason)
      .where(sql`${t.releasedAt} is null and ${t.deletedAt} is null`),
    byJob: index('job_holds_job_idx').on(t.orgId, t.jobCardId),
    byOrg: index('job_holds_org_idx').on(t.orgId, t.branchId),
  }),
)

/** Which approved lines of work are done (workshop flow phase 4,
 *  `drizzle/0143`). One live row per estimate line; undo soft-deletes it, so
 *  who marked it done and when survives. The repair → qc gate (D-216) counts
 *  the approved lines with no live row here. */
export const jobLineProgress = pgTable(
  'job_line_progress',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => jobCards.id, { onDelete: 'restrict' }),
    estimateLineId: varchar('estimate_line_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => estimateLines.id, { onDelete: 'restrict' }),
    doneAt: timestamp('done_at', { withTimezone: true }).notNull().defaultNow(),
    doneBy: varchar('done_by', { length: ULID_LENGTH }).notNull(),
    note: varchar('note', { length: 500 }),
  },
  (t) => ({
    livePerLine: uniqueIndex('job_line_progress_live_idx')
      .on(t.orgId, t.estimateLineId)
      .where(sql`${t.deletedAt} is null`),
    byJob: index('job_line_progress_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** The reception counter's waiting order (CC-10): a walk-in, or an arrival for
 *  a booking. `ticketNumber` counts per branch per Riyadh day and is what the
 *  counter calls out and the waiting-room board shows — never the name. A
 *  booking arrives once (`reception_queue_entries_appointment_idx`). */
export const receptionQueueEntries = pgTable(
  'reception_queue_entries',
  {
    ...tenant,
    /** Not null here: a queue is one counter's. */
    branchId: varchar('branch_id', { length: ULID_LENGTH }).notNull(),
    serviceDate: date('service_date').notNull(),
    ticketNumber: integer('ticket_number').notNull(),
    /** `walk_in` · `appointment`. */
    source: varchar('source', { length: 16 }).notNull(),
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }).references(() => appointments.id, {
      onDelete: 'restrict',
    }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    phone: varchar('phone', { length: 32 }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }),
    plate: varchar('plate', { length: 16 }),
    reason: varchar('reason', { length: 500 }),
    /** `waiting` · `called` · `served` · `left` — `RECEPTION_QUEUE_TRANSITIONS`. */
    status: varchar('status', { length: 16 }).notNull().default('waiting'),
    arrivedAt: timestamp('arrived_at', { withTimezone: true }).notNull().defaultNow(),
    calledAt: timestamp('called_at', { withTimezone: true }),
    servedAt: timestamp('served_at', { withTimezone: true }),
    leftAt: timestamp('left_at', { withTimezone: true }),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).references(() => jobCards.id, {
      onDelete: 'restrict',
    }),
  },
  (t) => ({
    ticketPerDay: uniqueIndex('reception_queue_entries_ticket_idx').on(
      t.orgId,
      t.branchId,
      t.serviceDate,
      t.ticketNumber,
    ),
    onePerAppointment: uniqueIndex('reception_queue_entries_appointment_idx')
      .on(t.orgId, t.appointmentId)
      .where(sql`${t.appointmentId} is not null and ${t.deletedAt} is null`),
    byDay: index('reception_queue_entries_day_idx').on(t.orgId, t.branchId, t.serviceDate, t.status),
  }),
)

/** A waiting-room board link for one branch (CC-10). Only the SHA-256 of the
 *  token is stored, like `approvalLinks.tokenHash`; `revokedAt` is the control
 *  (a board has no expiry — one that goes dark at midnight is the failure a
 *  waiting room notices first). */
export const waitingRoomDisplays = pgTable(
  'waiting_room_displays',
  {
    ...tenant,
    branchId: varchar('branch_id', { length: ULID_LENGTH }).notNull(),
    label: varchar('label', { length: 80 }).notNull(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokedBy: varchar('revoked_by', { length: ULID_LENGTH }),
    revokeReason: varchar('revoke_reason', { length: 500 }),
  },
  (t) => ({
    byToken: uniqueIndex('waiting_room_displays_token_idx').on(t.tokenHash),
    byOrg: index('waiting_room_displays_org_idx').on(t.orgId, t.branchId),
  }),
)

/** Canned Jobs — predefined, priced service packages (build-order item 5).
 *  `priceHalalas`/`lineCount` are stored, computed at write time from `lines`
 *  the same way `estimates.subtotalHalalas` is computed from `estimate_lines`
 *  — never derived from a join at read time. */
export const cannedJobs = pgTable(
  'canned_jobs',
  {
    ...tenant,
    name: varchar('name', { length: 160 }).notNull(),
    nameAr: varchar('name_ar', { length: 160 }),
    category: varchar('category', { length: 64 }),
    description: text('description'),
    active: boolean('active').notNull().default(true),
    priceHalalas: money('price_halalas').notNull().default(0),
    lineCount: integer('line_count').notNull().default(0),
    /** Shown in the customer app's marketplace (BLK-013, `drizzle/0045`).
     *  Defaults to hidden; `r_self` lets a customer read only visible, active
     *  packages. */
    customerVisible: boolean('customer_visible').notNull().default(false),
    /* ── CC-02: the standard job time ─────────────────────────────────────
     *
     * `service` is which job-card service this package is the garage's
     * standard bundle for, and `standardMinutes` is the standard job time a
     * job card's expected duration prefills from. Both null on a package that
     * makes no such claim, which is most of them — this catalog is a priced
     * bundle first.
     *
     * The service is needed because `canned_jobs` carries no link to a job
     * card: `category` is free text an advisor types, and a prefill cannot be
     * resolved from it. 0118 adds a partial unique index so at most one
     * canned job per organization states the standard time for a given
     * service, which is what lets `GET /jobs/:id/expected-duration` return one
     * number instead of choosing between two. */
    service: varchar('service', { length: 32 }),
    standardMinutes: integer('standard_minutes'),
  },
  (t) => ({
    byOrg: index('canned_jobs_org_idx').on(t.orgId, t.branchId, t.active),
    /** One standard job time per service per organization. Partial on both
     *  columns: a package may tag a service without claiming to be the
     *  standard for it. */
    standardPerService: uniqueIndex('canned_jobs_standard_service_idx')
      .on(t.orgId, t.service)
      .where(sql`${t.service} is not null and ${t.standardMinutes} is not null and ${t.deletedAt} is null`),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `canned_job_lines`. */
    orgScopedId: uniqueIndex('canned_jobs_org_id_key').on(t.orgId, t.id),
  }),
)

/** One line of a canned job's bundle — the same shape `estimate_lines`
 *  carries, copied verbatim into an estimate when the package is applied
 *  (never referenced live, so a later catalog price change cannot silently
 *  move an estimate someone already priced from it). */
export const cannedJobLines = pgTable(
  'canned_job_lines',
  {
    ...tenant,
    cannedJobId: varchar('canned_job_id', { length: ULID_LENGTH }).notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({
    byCannedJob: index('canned_job_lines_job_idx').on(t.orgId, t.cannedJobId),
    /* ADR-009 Tier 1 (`drizzle/0137`): a template's lines price every job
     *  opened from it. */
    cannedJob: foreignKey({
      name: 'canned_job_lines_canned_job_fk',
      columns: [t.orgId, t.cannedJobId],
      foreignColumns: [cannedJobs.orgId, cannedJobs.id],
    }).onDelete('restrict'),
  }),
)

export const invoices = pgTable(
  'invoices',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    /** The approved estimate this invoice was raised from (DF-007). A partial
     *  unique index makes one estimate produce at most one live invoice. Null
     *  for an invoice with no estimate behind it — a parts sale, a fee. */
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    dueDate: date('due_date').notNull(),
    status: varchar('status', { length: 20 }).notNull().default('draft'),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    /** The discount code this invoice carries, when the discount came from one
     *  (MM-11) — including an invoice raised from an estimate that carried one.
     *
     *  This is provenance only. **It is not part of the ZATCA document**: the
     *  signed XML carries `discount_halalas` as a document-level
     *  `cac:AllowanceCharge` with VAT computed on the net, and the hash and QR
     *  are taken over that document. Whether the discount arrived from a
     *  promotion or from a number typed into the form changes nothing the
     *  authority sees, which is exactly why the two are stored separately. */
    discountCodeId: varchar('discount_code_id', { length: ULID_LENGTH }),
    totalHalalas: money('total_halalas').notNull().default(0),
    /** Sum of cleared payments — maintained by the payment route, never by a
     *  client-supplied figure. */
    paidHalalas: money('paid_halalas').notNull().default(0),
    /** Σ issued credit-note totals (`drizzle/0032`), and the part of that
     *  which reduced the receivable rather than becoming refundable. Both are
     *  maintained by `POST /credit-notes/:id/issue` only. The balance is
     *  `total − paid − creditApplied`; the database holds
     *  `paid + creditApplied ≤ total` and `creditApplied ≤ credited ≤ total`. */
    creditedHalalas: money('credited_halalas').notNull().default(0),
    creditAppliedHalalas: money('credit_applied_halalas').notNull().default(0),
    /* ZATCA phase-2 fields (`DATA_MODEL.md` §INVOICES). */
    sellerVatNumber: varchar('seller_vat_number', { length: 20 }),
    buyerVatNumber: varchar('buyer_vat_number', { length: 20 }),
    qrCode: text('qr_code'),
    hashPrev: varchar('hash_prev', { length: 64 }),
    hashSelf: varchar('hash_self', { length: 64 }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    notes: text('notes'),
    /* ZATCA Phase 2 (`drizzle/0047`). `hashScheme` says which recipe derives
     * `hashSelf`: 'v1' (the pre-Phase-2 pipe hash, hex) or 'zatca' (the
     * canonical-XML invoice hash, base64). `icv` is the document's position
     * in the org's INV-CHAIN. A signed document carries its XML, UUID and
     * authority status together (CHECK `*_zatca_signed`). */
    hashScheme: varchar('hash_scheme', { length: 8 }),
    icv: bigint('icv', { mode: 'number' }),
    zatcaStatus: varchar('zatca_status', { length: 20 }),
    zatcaProfile: varchar('zatca_profile', { length: 10 }),
    zatcaUuid: varchar('zatca_uuid', { length: 36 }),
    signedXml: text('signed_xml'),
    /** The authority's cleared document (standard profile), as returned. */
    clearedXml: text('cleared_xml'),
    zatcaMessages: jsonb('zatca_messages'),
    zatcaSettledAt: timestamp('zatca_settled_at', { withTimezone: true }),
    /** The buyer's postal address (a standard B2B document requires it). */
    buyerAddress: jsonb('buyer_address').$type<{
      street: string
      buildingNumber: string
      district: string
      city: string
      postalCode: string
      country?: string
      additionalNumber?: string | null
    } | null>(),
    /** Billing core (`drizzle/0173`): `b2b` (standard, cleared) · `b2c`
     *  (simplified, reported). Null on a draft not yet given one; set when it
     *  is issued. A b2b invoice carries the buyer's VAT number (CHECKed). */
    invoiceKind: varchar('invoice_kind', { length: 3 }),
    /** The ZATCA-rejected invoice this one re-issues (voided, never edited). */
    resubmitsInvoiceId: varchar('resubmits_invoice_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('invoices_org_code_idx').on(t.orgId, t.code),
    icvPerOrg: uniqueIndex('invoices_org_icv_idx').on(t.orgId, t.icv).where(sql`${t.icv} is not null`),
    zatcaUuidPerOrg: uniqueIndex('invoices_org_zatca_uuid_idx')
      .on(t.orgId, t.zatcaUuid)
      .where(sql`${t.zatcaUuid} is not null`),
    byOrg: index('invoices_org_idx').on(t.orgId, t.branchId, t.status),
    byEstimate: index('invoices_estimate_idx').on(t.orgId, t.estimateId),
    /* V5-SEG: a segment's "invoiced for…" criterion walks a customer's invoices. */
    byCustomer: index('invoices_customer_idx').on(t.orgId, t.customerId).where(sql`${t.deletedAt} is null`),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for `invoice_lines`
     *  and `payments`. */
    orgScopedId: uniqueIndex('invoices_org_id_key').on(t.orgId, t.id),
    /* Tier 1: the approved estimate is the invoice's authority to charge. */
    estimate: foreignKey({
      name: 'invoices_estimate_fk',
      columns: [t.orgId, t.estimateId],
      foreignColumns: [estimates.orgId, estimates.id],
    }).onDelete('restrict'),
  }),
)

/** The `/invoices/summary` totals, kept as invoices change (DEF-012,
 *  `drizzle/0129`): one row per (org, branch, status) over live invoices,
 *  written only by statement triggers on `invoices` — the application role
 *  holds no INSERT, UPDATE or DELETE on it. It carries the same `p_tenant`
 *  and `r_branch` policies as `invoices`, so summing the rows a principal can
 *  see equals aggregating the invoices it can see, for every scope but
 *  `self`. The migration header records why this is a trigger-maintained
 *  rollup and not a cache. */
export const invoiceSummaryRollup = pgTable(
  'invoice_summary_rollup',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: varchar('branch_id', { length: ULID_LENGTH }),
    status: varchar('status', { length: 20 }).notNull(),
    invoiceCount: bigint('invoice_count', { mode: 'number' }).notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    paidHalalas: money('paid_halalas').notNull().default(0),
    creditedHalalas: money('credited_halalas').notNull().default(0),
    creditAppliedHalalas: money('credit_applied_halalas').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    key: unique('invoice_summary_rollup_key').on(t.orgId, t.branchId, t.status).nullsNotDistinct(),
  }),
)

export const invoiceLines = pgTable(
  'invoice_lines',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    /** Net unit price. VAT is computed at the invoice level, never per line. */
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    sort: integer('sort').notNull().default(0),
    /** The canned job a line was copied from (CC-07). Null for a hand-typed
     *  line; commission rules keyed on a canned job read it. */
    cannedJobId: varchar('canned_job_id', { length: ULID_LENGTH }),
    /** F1-06: this line's tax (`account_taxes`); NULL = the organization's
     *  default sale tax. */
    taxId: varchar('tax_id', { length: ULID_LENGTH }),
    /** F1-06: an income account overriding the role of the line's `kind`. */
    incomeAccountId: varchar('income_account_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byInvoice: index('invoice_lines_invoice_idx').on(t.orgId, t.invoiceId),
    /* Finance F1-06 (`drizzle/0152`): the lines that name a tax, for the delete rule. */
    byTax: index('invoice_lines_tax_idx').on(t.orgId, t.taxId).where(sql`tax_id IS NOT NULL`),
    byCannedJob: index('invoice_lines_canned_job_idx').on(t.orgId, t.cannedJobId),
    /* ADR-009 Tier 1 (`drizzle/0137`): an invoice's total is the sum of its
     *  lines; an orphan line is money in no document. */
    invoice: foreignKey({
      name: 'invoice_lines_invoice_fk',
      columns: [t.orgId, t.invoiceId],
      foreignColumns: [invoices.orgId, invoices.id],
    }).onDelete('restrict'),
    taxRef: foreignKey({
      name: 'invoice_lines_tax_fk',
      columns: [t.orgId, t.taxId],
      foreignColumns: [accountTaxes.orgId, accountTaxes.id],
    }).onDelete('restrict'),
    incomeAccountRef: foreignKey({
      name: 'invoice_lines_income_account_fk',
      columns: [t.orgId, t.incomeAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

export const payments = pgTable(
  'payments',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }),
    paidOn: date('paid_on').notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    methodAr: varchar('method_ar', { length: 60 }),
    reference: varchar('reference', { length: 64 }),
    amountHalalas: money('amount_halalas').notNull(),
    note: text('note'),
    /** Who paid (`drizzle/0173`), for a payment that pays many invoices
     *  through `payment_allocations`. Null for a counter payment. */
    partnerId: varchar('partner_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('payments_org_id_key').on(t.orgId, t.id),
    byInvoice: index('payments_invoice_idx').on(t.orgId, t.invoiceId),
    /* ADR-009 Tier 1 (`drizzle/0137`): a payment against no invoice cannot be
     *  reconciled. Nullable (an unallocated payment), so MATCH SIMPLE skips
     *  the check only where `invoice_id` itself is null. */
    invoice: foreignKey({
      name: 'payments_invoice_fk',
      columns: [t.orgId, t.invoiceId],
      foreignColumns: [invoices.orgId, invoices.id],
    }).onDelete('restrict'),
  }),
)

// ── Workshop Flow · finance ──
/** The branch's end-of-day cash-up (`drizzle/0146`). One row per branch per
 *  business day. The expected figures are summed from `payments` by the route
 *  inside the transaction that writes the row, never sent by a client; the
 *  variance is `counted − expected` and the only signed money here. `closed`
 *  is final (the route refuses a second close with 409). */
export const dailyCloses = pgTable(
  'daily_closes',
  {
    ...tenant,
    /** Not null here: a till is one branch's. */
    branchId: varchar('branch_id', { length: ULID_LENGTH }).notNull(),
    businessDate: date('business_date').notNull(),
    openedBy: varchar('opened_by', { length: ULID_LENGTH }),
    closedBy: varchar('closed_by', { length: ULID_LENGTH }),
    expectedCashHalalas: money('expected_cash_halalas').notNull().default(0),
    countedCashHalalas: money('counted_cash_halalas'),
    varianceHalalas: money('variance_halalas'),
    cardTotalHalalas: money('card_total_halalas').notNull().default(0),
    transferTotalHalalas: money('transfer_total_halalas').notNull().default(0),
    invoiceCount: integer('invoice_count').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('open'),
    note: varchar('note', { length: 500 }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => ({
    perBranchDay: uniqueIndex('daily_closes_branch_day_idx').on(t.orgId, t.branchId, t.businessDate),
  }),
)

export const receipts = pgTable(
  'receipts',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    receiptDate: date('receipt_date').notNull(),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    invoiceCode: varchar('invoice_code', { length: 32 }),
    method: varchar('method', { length: 40 }).notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('receipts_org_code_idx').on(t.orgId, t.code),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `bank_statements.matched_receipt_id`. */
    orgScopedId: uniqueIndex('receipts_org_id_key').on(t.orgId, t.id),
  }),
)

/** Credit notes (`drizzle/0032`, S3-T4): the only way an issued invoice is
 *  reduced. Served by `routes/invoices.ts`, not the generic registry. The
 *  amounts are computed by the server from the original invoice's lines and
 *  header (`computeCreditNoteTotals`) and re-computed under the invoice lock
 *  at issue. `appliedToReceivableHalalas + refundableHalalas = totalHalalas`
 *  once issued. The ZATCA fields (type 381, billing reference, reason code and
 *  text) are stored for Batch 6; `hashPrev`/`hashSelf` are reserved, NULL. */
export const creditNotes = pgTable(
  'credit_notes',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    /** Exactly one of the invoice or the debit note the note corrects
     *  (`drizzle/0051`): a debit-note reversal never touches the invoice. */
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).references(() => invoices.id, { onDelete: 'restrict' }),
    /** ZATCA BG-3: the original invoice's number and issue date. */
    invoiceCode: varchar('invoice_code', { length: 32 }),
    invoiceIssuedAt: timestamp('invoice_issued_at', { withTimezone: true }),
    debitNoteId: varchar('debit_note_id', { length: ULID_LENGTH }),
    /** ZATCA BG-3 for a debit-note reversal: the debit note's number and date. */
    debitNoteCode: varchar('debit_note_code', { length: 32 }),
    debitNoteIssuedAt: timestamp('debit_note_issued_at', { withTimezone: true }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    /** ZATCA KSA-10, as a code and as mandatory text. */
    reasonCode: varchar('reason_code', { length: 32 }).notNull(),
    reason: text('reason').notNull(),
    zatcaTypeCode: smallint('zatca_type_code').notNull().default(381),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    appliedToReceivableHalalas: money('applied_to_receivable_halalas').notNull().default(0),
    refundableHalalas: money('refundable_halalas').notNull().default(0),
    refundedHalalas: money('refunded_halalas').notNull().default(0),
    sellerVatNumber: varchar('seller_vat_number', { length: 20 }),
    buyerVatNumber: varchar('buyer_vat_number', { length: 20 }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    issuedBy: varchar('issued_by', { length: ULID_LENGTH }),
    hashPrev: varchar('hash_prev', { length: 64 }),
    hashSelf: varchar('hash_self', { length: 64 }),
    notes: text('notes'),
    /** The Phase-2 QR (tags 1–9), set when the note is signed. */
    qrCode: text('qr_code'),
    /* ZATCA Phase 2 (`drizzle/0047`). `hashScheme` says which recipe derives
     * `hashSelf`: 'v1' (the pre-Phase-2 pipe hash, hex) or 'zatca' (the
     * canonical-XML invoice hash, base64). `icv` is the document's position
     * in the org's INV-CHAIN. A signed document carries its XML, UUID and
     * authority status together (CHECK `*_zatca_signed`). */
    hashScheme: varchar('hash_scheme', { length: 8 }),
    icv: bigint('icv', { mode: 'number' }),
    zatcaStatus: varchar('zatca_status', { length: 20 }),
    zatcaProfile: varchar('zatca_profile', { length: 10 }),
    zatcaUuid: varchar('zatca_uuid', { length: 36 }),
    signedXml: text('signed_xml'),
    /** The authority's cleared document (standard profile), as returned. */
    clearedXml: text('cleared_xml'),
    zatcaMessages: jsonb('zatca_messages'),
    zatcaSettledAt: timestamp('zatca_settled_at', { withTimezone: true }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('credit_notes_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('credit_notes_org_code_idx').on(t.orgId, t.code),
    icvPerOrg: uniqueIndex('credit_notes_org_icv_idx').on(t.orgId, t.icv).where(sql`${t.icv} is not null`),
    zatcaUuidPerOrg: uniqueIndex('credit_notes_org_zatca_uuid_idx')
      .on(t.orgId, t.zatcaUuid)
      .where(sql`${t.zatcaUuid} is not null`),
    byInvoice: index('credit_notes_invoice_idx').on(t.orgId, t.invoiceId),
    byDebitNote: index('credit_notes_debit_note_idx').on(t.orgId, t.debitNoteId).where(sql`${t.debitNoteId} is not null`),
    /* Composite, so a reversal can only name a debit note of its own org. */
    debitNote: foreignKey({
      name: 'credit_notes_debit_note_fk',
      columns: [t.orgId, t.debitNoteId],
      foreignColumns: [debitNotes.orgId, debitNotes.id],
    }).onDelete('restrict'),
  }),
)

export const creditNoteLines = pgTable(
  'credit_note_lines',
  {
    ...tenant,
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => creditNotes.id, { onDelete: 'restrict' }),
    /** Exactly one of an invoice line or a debit-note line (`drizzle/0051`). */
    invoiceLineId: varchar('invoice_line_id', { length: ULID_LENGTH }).references(() => invoiceLines.id, {
      onDelete: 'restrict',
    }),
    debitNoteLineId: varchar('debit_note_line_id', { length: ULID_LENGTH }),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    sort: integer('sort').notNull().default(0),
    /** F1-06: this line's tax (`account_taxes`); NULL = the organization's
     *  default sale tax. */
    taxId: varchar('tax_id', { length: ULID_LENGTH }),
    /** F1-06: an income account overriding the role of the line's `kind`. */
    incomeAccountId: varchar('income_account_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byNote: index('credit_note_lines_note_idx').on(t.orgId, t.creditNoteId),
    byTax: index('credit_note_lines_tax_idx').on(t.orgId, t.taxId).where(sql`tax_id IS NOT NULL`),
    byInvoiceLine: index('credit_note_lines_invoice_line_idx').on(t.orgId, t.invoiceLineId),
    oncePerNote: uniqueIndex('credit_note_lines_once_per_note_idx')
      .on(t.creditNoteId, t.invoiceLineId)
      .where(sql`${t.deletedAt} is null`),
    oncePerDebitLine: uniqueIndex('credit_note_lines_once_per_debit_line_idx')
      .on(t.creditNoteId, t.debitNoteLineId)
      .where(sql`${t.deletedAt} is null and ${t.debitNoteLineId} is not null`),
    byDebitNoteLine: index('credit_note_lines_debit_line_idx')
      .on(t.orgId, t.debitNoteLineId)
      .where(sql`${t.debitNoteLineId} is not null`),
    debitNoteLine: foreignKey({
      name: 'credit_note_lines_debit_note_line_fk',
      columns: [t.orgId, t.debitNoteLineId],
      foreignColumns: [debitNoteLines.orgId, debitNoteLines.id],
    }).onDelete('restrict'),
    taxRef: foreignKey({
      name: 'credit_note_lines_tax_fk',
      columns: [t.orgId, t.taxId],
      foreignColumns: [accountTaxes.orgId, accountTaxes.id],
    }).onDelete('restrict'),
    incomeAccountRef: foreignKey({
      name: 'credit_note_lines_income_account_fk',
      columns: [t.orgId, t.incomeAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

export const creditNoteRefunds = pgTable(
  'credit_note_refunds',
  {
    ...tenant,
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => creditNotes.id, { onDelete: 'restrict' }),
    /** Exactly one: the invoice or the debit note whose collected money this
     *  pays back (`drizzle/0051`). */
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }),
    debitNoteId: varchar('debit_note_id', { length: ULID_LENGTH }),
    paidOn: date('paid_on').notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    reference: varchar('reference', { length: 64 }),
    amountHalalas: money('amount_halalas').notNull(),
    note: text('note'),
  },
  (t) => ({
    byNote: index('credit_note_refunds_note_idx').on(t.orgId, t.creditNoteId),
    debitNote: foreignKey({
      name: 'credit_note_refunds_debit_note_fk',
      columns: [t.orgId, t.debitNoteId],
      foreignColumns: [debitNotes.orgId, debitNotes.id],
    }).onDelete('restrict'),
  }),
)

/* ------------------------------------------------------ debit notes (0049) */

/** A debit note (ZATCA 383): additional charges on an issued invoice, as its
 *  own receivable. See `packages/contract/src/entities/debitNote.ts`. */
export const debitNotes = pgTable(
  'debit_notes',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => invoices.id, { onDelete: 'restrict' }),
    /** ZATCA BG-3: the original invoice's number and issue date. */
    invoiceCode: varchar('invoice_code', { length: 32 }).notNull(),
    invoiceIssuedAt: timestamp('invoice_issued_at', { withTimezone: true }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    /** ZATCA KSA-10, as a code and as mandatory text. */
    reasonCode: varchar('reason_code', { length: 32 }).notNull(),
    reason: text('reason').notNull(),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    paidHalalas: money('paid_halalas').notNull().default(0),
    /** Σ issued reversal credit notes, and the part of that which reduced
     *  the receivable (`drizzle/0051`). Balance = total − paid − creditApplied. */
    creditedHalalas: money('credited_halalas').notNull().default(0),
    creditAppliedHalalas: money('credit_applied_halalas').notNull().default(0),
    sellerVatNumber: varchar('seller_vat_number', { length: 20 }),
    buyerVatNumber: varchar('buyer_vat_number', { length: 20 }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    issuedBy: varchar('issued_by', { length: ULID_LENGTH }),
    notes: text('notes'),
    qrCode: text('qr_code'),
    hashPrev: varchar('hash_prev', { length: 64 }),
    hashSelf: varchar('hash_self', { length: 64 }),
    hashScheme: varchar('hash_scheme', { length: 8 }),
    icv: bigint('icv', { mode: 'number' }),
    zatcaStatus: varchar('zatca_status', { length: 20 }),
    zatcaProfile: varchar('zatca_profile', { length: 10 }),
    zatcaUuid: varchar('zatca_uuid', { length: 36 }),
    signedXml: text('signed_xml'),
    clearedXml: text('cleared_xml'),
    zatcaMessages: jsonb('zatca_messages'),
    zatcaSettledAt: timestamp('zatca_settled_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('debit_notes_org_code_idx').on(t.orgId, t.code),
    byInvoice: index('debit_notes_invoice_idx').on(t.orgId, t.invoiceId),
    icvPerOrg: uniqueIndex('debit_notes_org_icv_idx').on(t.orgId, t.icv).where(sql`${t.icv} is not null`),
    zatcaUuidPerOrg: uniqueIndex('debit_notes_org_zatca_uuid_idx')
      .on(t.orgId, t.zatcaUuid)
      .where(sql`${t.zatcaUuid} is not null`),
    /** The target of the composite (org_id, id) foreign keys (`drizzle/0051`). */
    orgAndId: uniqueIndex('debit_notes_org_id_id_idx').on(t.orgId, t.id),
  }),
)

export const debitNoteLines = pgTable(
  'debit_note_lines',
  {
    ...tenant,
    debitNoteId: varchar('debit_note_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => debitNotes.id, { onDelete: 'restrict' }),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    sort: integer('sort').notNull().default(0),
    /** F1-06: this line's tax (`account_taxes`); NULL = the organization's
     *  default sale tax. */
    taxId: varchar('tax_id', { length: ULID_LENGTH }),
    /** F1-06: an income account overriding the role of the line's `kind`. */
    incomeAccountId: varchar('income_account_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byNote: index('debit_note_lines_note_idx').on(t.orgId, t.debitNoteId),
    byTax: index('debit_note_lines_tax_idx').on(t.orgId, t.taxId).where(sql`tax_id IS NOT NULL`),
    orgAndId: uniqueIndex('debit_note_lines_org_id_id_idx').on(t.orgId, t.id),
    taxRef: foreignKey({
      name: 'debit_note_lines_tax_fk',
      columns: [t.orgId, t.taxId],
      foreignColumns: [accountTaxes.orgId, accountTaxes.id],
    }).onDelete('restrict'),
    incomeAccountRef: foreignKey({
      name: 'debit_note_lines_income_account_fk',
      columns: [t.orgId, t.incomeAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

export const debitNotePayments = pgTable(
  'debit_note_payments',
  {
    ...tenant,
    debitNoteId: varchar('debit_note_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => debitNotes.id, { onDelete: 'restrict' }),
    paidOn: date('paid_on').notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    reference: varchar('reference', { length: 64 }),
    amountHalalas: money('amount_halalas').notNull(),
    note: text('note'),
  },
  (t) => ({ byNote: index('debit_note_payments_note_idx').on(t.orgId, t.debitNoteId) }),
)

/* --------------------------------------------------------- parts & purchase */

export const parts = pgTable(
  'parts',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    sku: varchar('sku', { length: 64 }).notNull(),
    priceHalalas: money('price_halalas').notNull().default(0),
    /** Redacted from roles that may not see margin (`FIELD_RULES`). */
    costHalalas: money('cost_halalas'),
    onHand: integer('on_hand').notNull().default(0),
    reserved: integer('reserved').notNull().default(0),
    reorderLevel: integer('reorder_level').notNull().default(0),
    backorderable: boolean('backorderable').notNull().default(false),
    /** Which `warehouse_zones` bay this part is put away in (BLK-004), by
     *  zone code rather than id — the code is what is painted on the floor and
     *  what a screen joins on, and a composite FK `(org_id, zone_code)` →
     *  `warehouse_zones (org_id, code)` keeps the reference honest without a
     *  join through a surrogate key (`drizzle/0025_warehouse_zones.sql`).
     *  Null means "not put away yet", which `InternalWarehouse.tsx` reports as
     *  unassigned stock rather than hiding it. This column is what makes a
     *  zone's item count and utilisation *derived* rather than a number
     *  someone typed onto the zone. */
    zoneCode: varchar('zone_code', { length: 16 }),
    /** Shown in the customer app's marketplace (BLK-013, `drizzle/0045`).
     *  Defaults to hidden; `r_self` lets a customer read only visible rows. */
    customerVisible: boolean('customer_visible').notNull().default(false),
  },
  (t) => ({
    skuPerOrg: uniqueIndex('parts_org_sku_idx').on(t.orgId, t.sku),
    byOrg: index('parts_org_idx').on(t.orgId, t.branchId),
    byZone: index('parts_org_zone_idx').on(t.orgId, t.zoneCode),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `inventory_movements.part_id`. */
    orgScopedId: uniqueIndex('parts_org_id_key').on(t.orgId, t.id),
  }),
)

export const inventoryMovements = pgTable(
  'inventory_movements',
  {
    ...tenant,
    partId: varchar('part_id', { length: ULID_LENGTH }).notNull(),
    type: varchar('type', { length: 16 }).notNull(),
    qty: integer('qty').notNull(),
    /** Signed effect on hand, so the ledger reconstructs on-hand by summation. */
    delta: integer('delta').notNull(),
    ref: varchar('ref', { length: 64 }),
    reason: text('reason'),
    toBranchId: varchar('to_branch_id', { length: ULID_LENGTH }),
    /** Shared by the debit and credit rows of one transfer, so the pairing is
     *  provable from the ledger (F-017). Null on every other movement. */
    transferId: varchar('transfer_id', { length: ULID_LENGTH }),
    /** Which branch's shelf this row moved (`part_branch_stock`, 0137): a
     *  transfer's debit names the source and its credit the destination.
     *  `branch_id` stays the branch of the account that booked it. Null before
     *  0137, and on a movement of unallocated stock only. */
    stockBranchId: varchar('stock_branch_id', { length: ULID_LENGTH }).references(() => branches.id, {
      onDelete: 'restrict',
    }),
  },
  (t) => ({
    byPart: index('inventory_movements_part_idx').on(t.orgId, t.partId),
    /* ADR-009 Tier 1 (`drizzle/0137`): stock on hand is the sum of
     *  movements; a movement naming no part breaks the reconstruction. */
    part: foreignKey({
      name: 'inventory_movements_part_fk',
      columns: [t.orgId, t.partId],
      foreignColumns: [parts.orgId, parts.id],
    }).onDelete('restrict'),
  }),
)

/** How much of a part each branch's shelf holds (2030-XBS, 0137).
 *
 *  `parts.on_hand` stays the organization's total; these rows split it, and
 *  what they do not account for is unallocated. Written only by the
 *  `part_branch_stock_apply()` function under the part's row lock — the
 *  application role holds SELECT and nothing else (`scripts/migrate.ts`). No
 *  `r_branch` policy: every branch of the organization may read every
 *  branch's quantities, which is what makes the cross-branch view possible. */
export const partBranchStock = pgTable(
  'part_branch_stock',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    partId: varchar('part_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => parts.id, { onDelete: 'restrict' }),
    branchId: varchar('branch_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    onHand: integer('on_hand').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ name: 'part_branch_stock_pk', columns: [t.orgId, t.partId, t.branchId] }),
    byBranch: index('part_branch_stock_branch_idx').on(t.orgId, t.branchId),
  }),
)

/** A tenant-owned vendor directory. The parts network carried only free-text
 *  supplier names; a purchase order references a supplier row by id (F-022). */
export const suppliers = pgTable(
  'suppliers',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    contactName: varchar('contact_name', { length: 200 }),
    contactPhone: varchar('contact_phone', { length: 32 }),
    contactEmail: varchar('contact_email', { length: 254 }),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('suppliers_org_code_idx').on(t.orgId, t.code),
    byOrg: index('suppliers_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `parts_network_members.supplier_id` (composite since 0137). */
    orgScopedId: uniqueIndex('suppliers_org_id_key').on(t.orgId, t.id),
  }),
)

/** A request to buy, raised into a purchase order once approved (F-022). The
 *  estimated total is summed from the lines by the server, never sent. */
export const requisitions = pgTable(
  'requisitions',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    requesterName: varchar('requester_name', { length: 200 }).notNull(),
    department: varchar('department', { length: 160 }),
    priority: varchar('priority', { length: 16 }).notNull().default('normal'),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    neededBy: date('needed_by'),
    estimatedTotalHalalas: money('estimated_total_halalas').notNull().default(0),
    notes: text('notes'),
    /** Segregation of duties: the submitter may not also approve. */
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('requisitions_org_code_idx').on(t.orgId, t.code),
    byOrg: index('requisitions_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `requisition_lines.requisition_id`. */
    orgScopedId: uniqueIndex('requisitions_org_id_key').on(t.orgId, t.id),
  }),
)

export const requisitionLines = pgTable(
  'requisition_lines',
  {
    ...tenant,
    requisitionId: varchar('requisition_id', { length: ULID_LENGTH }).notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    qty: integer('qty').notNull(),
    estUnitPriceHalalas: money('est_unit_price_halalas').notNull(),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({
    byReq: index('requisition_lines_req_idx').on(t.orgId, t.requisitionId),
    /* ADR-009 Tier 1 (`drizzle/0137`): committed spend — the estimated total
     *  is summed from these lines by the server. */
    requisition: foreignKey({
      name: 'requisition_lines_requisition_fk',
      columns: [t.orgId, t.requisitionId],
      foreignColumns: [requisitions.orgId, requisitions.id],
    }).onDelete('restrict'),
  }),
)

export const purchaseOrders = pgTable(
  'purchase_orders',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    /** Points at a `suppliers` row when one is chosen; the name is always
     *  carried for display, denormalised like `estimates.customerName`. */
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    supplierName: varchar('supplier_name', { length: 200 }).notNull(),
    /** The approved requisition this order was raised from, when any. */
    requisitionId: varchar('requisition_id', { length: ULID_LENGTH }),
    status: varchar('status', { length: 24 }).notNull().default('draft'),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    notes: text('notes'),
    orderedAt: timestamp('ordered_at', { withTimezone: true }),
    expectedAt: timestamp('expected_at', { withTimezone: true }),
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    /** When the last outstanding line was met (BLK-013 wave 2, pack AB).
     *  Written by the receiving route from that transition, never accepted as
     *  input; null until the order has fully arrived. The lead-time report
     *  reads `ordered_at → received_at`. */
    receivedAt: timestamp('received_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('purchase_orders_org_code_idx').on(t.orgId, t.code),
    byOrg: index('purchase_orders_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `purchase_order_lines.purchase_order_id`. */
    orgScopedId: uniqueIndex('purchase_orders_org_id_key').on(t.orgId, t.id),
  }),
)

export const purchaseOrderLines = pgTable(
  'purchase_order_lines',
  {
    ...tenant,
    purchaseOrderId: varchar('purchase_order_id', { length: ULID_LENGTH }).notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    qty: integer('qty').notNull(),
    /** Running total of quantity received, updated by the receiving route under
     *  the invariant `received ≤ ordered` (§5b). */
    receivedQty: integer('received_qty').notNull().default(0),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    sort: integer('sort').notNull().default(0),
  },
  (t) => ({
    byPo: index('po_lines_po_idx').on(t.orgId, t.purchaseOrderId),
    /* `drizzle/0172`: composite FK target for the parts flow. */
    orgScopedId: uniqueIndex('purchase_order_lines_org_id_key').on(t.orgId, t.id),
    /* ADR-009 Tier 1 (`drizzle/0137`): committed spend — an order's lines
     *  are what was promised. */
    purchaseOrder: foreignKey({
      name: 'purchase_order_lines_po_fk',
      columns: [t.orgId, t.purchaseOrderId],
      foreignColumns: [purchaseOrders.orgId, purchaseOrders.id],
    }).onDelete('restrict'),
  }),
)

/** Auto-reorder rules (BLK-013 wave 2, pack AB). One live rule per part: the
 *  recorded point at which available stock is low enough to reorder, the
 *  quantity to ask for, and an optional preferred supplier. The evaluation
 *  turns a due rule into a **draft** row in `requisitions` — never a parallel
 *  requisition model, never submitted, approved or ordered. `pausedAt` is
 *  derived from the `active` ⇄ `paused` transition; the two `last*` columns
 *  are written by the evaluation only. See `drizzle/0068_reorder_rules.sql`. */
export const reorderRules = pgTable(
  'reorder_rules',
  {
    ...tenant,
    partId: varchar('part_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => parts.id, { onDelete: 'restrict' }),
    reorderPoint: integer('reorder_point').notNull(),
    reorderQty: integer('reorder_qty').notNull(),
    preferredSupplierId: varchar('preferred_supplier_id', { length: ULID_LENGTH }).references(
      () => suppliers.id,
      { onDelete: 'set null' },
    ),
    /** `active` · `paused`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    pausedAt: timestamp('paused_at', { withTimezone: true }),
    lastTriggeredAt: timestamp('last_triggered_at', { withTimezone: true }),
    lastRequisitionId: varchar('last_requisition_id', { length: ULID_LENGTH }).references(
      () => requisitions.id,
      { onDelete: 'set null' },
    ),
    notes: text('notes'),
  },
  (t) => ({
    livePerPart: uniqueIndex('reorder_rules_org_part_live_idx')
      .on(t.orgId, t.partId)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('reorder_rules_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/* ------------------------------------------------------------------- people */

export const technicians = pgTable(
  'technicians',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    specialty: varchar('specialty', { length: 160 }),
    activeJobs: integer('active_jobs').notNull().default(0),
    rating: doublePrecision('rating'),
    userId: varchar('user_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byOrg: index('technicians_org_idx').on(t.orgId, t.branchId),
    /* ADR-009 Tier 2 (`drizzle/0138`): the `own`/`assigned` data scope keys
     *  off this column, so the link must be same-tenant by construction. */
    user: foreignKey({
      name: 'technicians_user_fk',
      columns: [t.orgId, t.userId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
  }),
)

export const departments = pgTable('departments', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  head: varchar('head', { length: 200 }),
  headcount: integer('headcount').notNull().default(0),
  costCenter: varchar('cost_center', { length: 40 }),
  branchLabel: varchar('branch_label', { length: 160 }),
  icon: varchar('icon', { length: 64 }),
})

/* ---------------------------------------------------------------------- CRM */

export const leads = pgTable(
  'leads',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    company: varchar('company', { length: 200 }),
    valueHalalas: money('value_halalas').notNull().default(0),
    source: varchar('source', { length: 64 }),
    stage: varchar('stage', { length: 32 }).notNull().default('new'),
    leadDate: date('lead_date'),
    score: integer('score'),
    /** Set once the lead is converted (F-027). Its presence makes the convert
     *  action idempotent: a replay returns this opportunity rather than
     *  creating a second one. */
    convertedOpportunityId: varchar('converted_opportunity_id', { length: ULID_LENGTH }),
  },
  (t) => ({ byStage: index('leads_stage_idx').on(t.orgId, t.stage) }),
)

export const opportunities = pgTable('opportunities', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  company: varchar('company', { length: 200 }),
  valueHalalas: money('value_halalas').notNull().default(0),
  stage: varchar('stage', { length: 32 }).notNull(),
  probabilityPct: integer('probability_pct'),
  closeDate: date('close_date'),
  ownerName: varchar('owner_name', { length: 200 }),
})

export const campaigns = pgTable('campaigns', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  type: varchar('type', { length: 24 }).notNull(),
  status: varchar('status', { length: 24 }).notNull(),
  startDate: date('start_date'),
  endDate: date('end_date'),
  reach: integer('reach').notNull().default(0),
  opens: integer('opens').notNull().default(0),
  clicks: integer('clicks').notNull().default(0),
  conversions: integer('conversions').notNull().default(0),
  budgetHalalas: money('budget_halalas').notNull().default(0),
  spentHalalas: money('spent_halalas').notNull().default(0),
  /** When `POST /crm/campaigns/:id/send` last dispatched this campaign to its
   *  provider, and whether that dispatch came from the mock transport. Neither
   *  column claims a recipient was reached — this deployment resolves no
   *  audience for a campaign, so a dispatch confirms the provider accepted the
   *  request, nothing about delivery. */
  lastDispatchedAt: timestamp('last_dispatched_at', { withTimezone: true }),
  lastDispatchMock: boolean('last_dispatch_mock'),
})

export const segments = pgTable('segments', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  /** A snapshot of how many customers matched at `countedAt`. Legacy rows hold
   *  a number somebody typed, with no `countedAt`. */
  memberCount: integer('member_count').notNull().default(0),
  /** Legacy free text. New segments leave it null and carry `criteria`. */
  rules: text('rules'),
  lastUpdatedLabel: varchar('last_updated_label', { length: 64 }),
  /* ── V5-SEG (`drizzle/0130_customer_segments.sql`) ── */
  /** The structured filter (`segmentCriteria` in the contract), validated on
   *  every write. Null on a legacy segment. */
  criteria: jsonb('criteria'),
  /** When `memberCount` was last computed from the data. */
  countedAt: timestamp('counted_at', { withTimezone: true }),
})

export const crmTasks = pgTable('crm_tasks', {
  ...tenant,
  title: varchar('title', { length: 300 }).notNull(),
  assignedTo: varchar('assigned_to', { length: 200 }),
  dueDate: date('due_date'),
  priority: varchar('priority', { length: 16 }).notNull().default('medium'),
  status: varchar('status', { length: 16 }).notNull().default('todo'),
  type: varchar('type', { length: 24 }),
})

/** Public marketing intake (F-025). A raw, unauthenticated web submission —
 *  it carries a contact channel and a message and has earned no score or
 *  pipeline stage, which is why it is its own table rather than a row in the
 *  qualified `leads` pipeline. Every submission lands in one configured org
 *  (`PUBLIC_LEAD_ORG_ID`); the caller never chooses tenancy. */
export const publicLeads = pgTable(
  'public_leads',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    email: varchar('email', { length: 254 }),
    phone: varchar('phone', { length: 32 }),
    company: varchar('company', { length: 200 }),
    message: text('message'),
    source: varchar('source', { length: 64 }),
    /** Intake triage status; a later tranche promotes an accepted one into the
     *  CRM `leads` pipeline. */
    status: varchar('status', { length: 16 }).notNull().default('new'),
  },
  (t) => ({ byOrg: index('public_leads_org_idx').on(t.orgId, t.status) }),
)

/** Customer feedback (F-027). A rating and optional comment against a job card
 *  / customer, tenant-scoped like everything else. */
export const customerFeedback = pgTable(
  'customer_feedback',
  {
    ...tenant,
    rating: integer('rating').notNull(),
    comment: text('comment'),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }),
    /** Who captured the rating (`drizzle/0074`): `staff` — the CRM capture
     *  form through the generic `/customer-feedback` writer, which may record
     *  several against one job — or `portal`, the customer's own review from
     *  `POST /portal/customer/reviews`, which is one per job. Server-set only:
     *  `feedbackCreate` has no such key, so a client cannot claim either. */
    source: varchar('source', { length: 16 }).notNull().default('staff'),
  },
  (t) => ({
    byOrg: index('customer_feedback_org_idx').on(t.orgId, t.branchId),
    /** One live portal review per job, enforced where concurrent submissions
     *  cannot both pass a check-then-insert. Scoped to `portal` because staff
     *  capture is not bound by that rule. */
    portalReviewPerJob: uniqueIndex('customer_feedback_portal_job_idx')
      .on(t.jobCardId)
      .where(sql`${t.source} = 'portal' and ${t.jobCardId} is not null and ${t.deletedAt} is null`),
  }),
)

/* --------------------------------------------------------------- accounting */

export const chartOfAccounts = pgTable(
  'chart_of_accounts',
  {
    ...tenant,
    code: varchar('code', { length: 24 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    /** The five-class view (`Assets` … `Expense`), derived from `accountType`
     *  by the `chart_of_accounts_sync_class()` trigger (`drizzle/0147`) on
     *  every write — what the posting sign rule and the statements read. */
    type: varchar('type', { length: 40 }).notNull(),
    balanceHalalas: money('balance_halalas').notNull().default(0),
    childrenCount: integer('children_count').notNull().default(0),
    parentId: varchar('parent_id', { length: ULID_LENGTH }),
    /* ── finance F1-01: Odoo `account.account` fields (`drizzle/0147`) ── */
    nameAr: varchar('name_ar', { length: 200 }),
    /** Odoo's technical account type, one of `ACCOUNT_TYPES` in the contract
     *  (CHECKed). A raw insert that names only `type` gets its class's default
     *  from the trigger. */
    accountType: varchar('account_type', { length: 32 }).notNull(),
    reconcile: boolean('reconcile').notNull().default(false),
    currency: varchar('currency', { length: 3 }),
    /** Archived: kept for its history, refused by `postJournalEntry`. */
    deprecated: boolean('deprecated').notNull().default(false),
    note: text('note'),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
    /** Same-org reference to `account_groups.id`; no foreign key, like `parentId`. */
    groupId: varchar('group_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('coa_org_code_idx').on(t.orgId, t.code),
    byGroup: index('coa_org_group_idx').on(t.orgId, t.groupId),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `journal_lines.account_id`. */
    orgScopedId: uniqueIndex('chart_of_accounts_org_id_key').on(t.orgId, t.id),
  }),
)

/** Odoo's `account.group` (finance F1-01, `drizzle/0147`): a named range of
 *  account codes by prefix, nested by `parentId`. Org-level like the chart
 *  (`account_groups_org_level` CHECKs `branch_id IS NULL`). Nothing is ever
 *  posted to a group; the chart screen rolls account balances up into it. */
export const accountGroups = pgTable(
  'account_groups',
  {
    ...tenant,
    codePrefixStart: varchar('code_prefix_start', { length: 24 }).notNull(),
    codePrefixEnd: varchar('code_prefix_end', { length: 24 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    parentId: varchar('parent_id', { length: ULID_LENGTH }),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    rangePerOrg: uniqueIndex('account_groups_org_range_idx')
      .on(t.orgId, t.codePrefixStart, t.codePrefixEnd)
      .where(sql`${t.deletedAt} is null`),
    byParent: index('account_groups_org_parent_idx').on(t.orgId, t.parentId),
  }),
)

/* ── finance F1-03: journals, default accounts, sequences (`drizzle/0149`) ── */

/** Odoo's `account.journal`. Every posting is made in one, and its entries are
 *  numbered from the journal's own gapless sequence per year
 *  (`journalSequences`). A cash journal is a branch's cash box and may carry
 *  `branchId`; every other type is the organization's
 *  (`account_journals_branch_only_cash` CHECK, SQL only). The account columns
 *  are same-org references to the chart. */
export const accountJournals = pgTable(
  'account_journals',
  {
    ...tenant,
    code: varchar('code', { length: 8 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    /** `sale` · `purchase` · `bank` · `cash` · `general` (CHECKed). */
    type: varchar('type', { length: 16 }).notNull(),
    defaultAccountId: varchar('default_account_id', { length: ULID_LENGTH }),
    suspenseAccountId: varchar('suspense_account_id', { length: ULID_LENGTH }),
    profitAccountId: varchar('profit_account_id', { length: ULID_LENGTH }),
    lossAccountId: varchar('loss_account_id', { length: ULID_LENGTH }),
    active: boolean('active').notNull().default(true),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('account_journals_org_code_idx')
      .on(t.orgId, t.code)
      .where(sql`${t.deletedAt} is null`),
    orgScopedId: uniqueIndex('account_journals_org_id_key').on(t.orgId, t.id),
    byType: index('account_journals_org_type_branch_idx').on(t.orgId, t.type, t.branchId),
    defaultAccount: foreignKey({
      name: 'account_journals_default_account_fk',
      columns: [t.orgId, t.defaultAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    suspenseAccount: foreignKey({
      name: 'account_journals_suspense_account_fk',
      columns: [t.orgId, t.suspenseAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    profitAccount: foreignKey({
      name: 'account_journals_profit_account_fk',
      columns: [t.orgId, t.profitAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    lossAccount: foreignKey({
      name: 'account_journals_loss_account_fk',
      columns: [t.orgId, t.lossAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

/** The organization's default accounts, by the role the posting rules give
 *  them (`ACCOUNT_ROLES` in the contract; `resolveAccounts` reads it). One row
 *  per organization, org-level (`company_accounting_settings_org_level`
 *  CHECK). A NULL role is unmapped and a posting that needs it is refused —
 *  never posted to a literal code. `fiscalLockDate` is read from F2-07. */
export const companyAccountingSettings = pgTable(
  'company_accounting_settings',
  {
    ...tenant,
    receivableIndividualAccountId: varchar('receivable_individual_account_id', { length: ULID_LENGTH }),
    receivableCorporateAccountId: varchar('receivable_corporate_account_id', { length: ULID_LENGTH }),
    payableAccountId: varchar('payable_account_id', { length: ULID_LENGTH }),
    incomeLabourAccountId: varchar('income_labour_account_id', { length: ULID_LENGTH }),
    incomePartsAccountId: varchar('income_parts_account_id', { length: ULID_LENGTH }),
    expenseAccountId: varchar('expense_account_id', { length: ULID_LENGTH }),
    discountAllowedAccountId: varchar('discount_allowed_account_id', { length: ULID_LENGTH }),
    suspenseAccountId: varchar('suspense_account_id', { length: ULID_LENGTH }),
    outstandingReceiptsAccountId: varchar('outstanding_receipts_account_id', { length: ULID_LENGTH }),
    outstandingPaymentsAccountId: varchar('outstanding_payments_account_id', { length: ULID_LENGTH }),
    cashDifferenceAccountId: varchar('cash_difference_account_id', { length: ULID_LENGTH }),
    exchangeDifferenceAccountId: varchar('exchange_difference_account_id', { length: ULID_LENGTH }),
    outputVatAccountId: varchar('output_vat_account_id', { length: ULID_LENGTH }),
    inputVatAccountId: varchar('input_vat_account_id', { length: ULID_LENGTH }),
    customerRefundsAccountId: varchar('customer_refunds_account_id', { length: ULID_LENGTH }),
    goodsReceivedNotBilledAccountId: varchar('goods_received_not_billed_account_id', { length: ULID_LENGTH }),
    inventoryAccountId: varchar('inventory_account_id', { length: ULID_LENGTH }),
    insuranceClaimsReceivableAccountId: varchar('insurance_claims_receivable_account_id', { length: ULID_LENGTH }),
    insuranceSettlementsHeldAccountId: varchar('insurance_settlements_held_account_id', { length: ULID_LENGTH }),
    salariesPayableAccountId: varchar('salaries_payable_account_id', { length: ULID_LENGTH }),
    payrollDeductionsAccountId: varchar('payroll_deductions_account_id', { length: ULID_LENGTH }),
    salariesExpenseAccountId: varchar('salaries_expense_account_id', { length: ULID_LENGTH }),
    cashAccountId: varchar('cash_account_id', { length: ULID_LENGTH }),
    bankAccountId: varchar('bank_account_id', { length: ULID_LENGTH }),
    madaClearingAccountId: varchar('mada_clearing_account_id', { length: ULID_LENGTH }),
    fiscalLockDate: date('fiscal_lock_date'),
  },
  (t) => ({
    onePerOrg: uniqueIndex('company_accounting_settings_org_idx').on(t.orgId),
    receivableIndividualAccount: foreignKey({
      name: 'cas_receivable_individual_account_fk',
      columns: [t.orgId, t.receivableIndividualAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    receivableCorporateAccount: foreignKey({
      name: 'cas_receivable_corporate_account_fk',
      columns: [t.orgId, t.receivableCorporateAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    payableAccount: foreignKey({
      name: 'cas_payable_account_fk',
      columns: [t.orgId, t.payableAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    incomeLabourAccount: foreignKey({
      name: 'cas_income_labour_account_fk',
      columns: [t.orgId, t.incomeLabourAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    incomePartsAccount: foreignKey({
      name: 'cas_income_parts_account_fk',
      columns: [t.orgId, t.incomePartsAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    expenseAccount: foreignKey({
      name: 'cas_expense_account_fk',
      columns: [t.orgId, t.expenseAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    discountAllowedAccount: foreignKey({
      name: 'cas_discount_allowed_account_fk',
      columns: [t.orgId, t.discountAllowedAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    suspenseAccount: foreignKey({
      name: 'cas_suspense_account_fk',
      columns: [t.orgId, t.suspenseAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    outstandingReceiptsAccount: foreignKey({
      name: 'cas_outstanding_receipts_account_fk',
      columns: [t.orgId, t.outstandingReceiptsAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    outstandingPaymentsAccount: foreignKey({
      name: 'cas_outstanding_payments_account_fk',
      columns: [t.orgId, t.outstandingPaymentsAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    cashDifferenceAccount: foreignKey({
      name: 'cas_cash_difference_account_fk',
      columns: [t.orgId, t.cashDifferenceAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    exchangeDifferenceAccount: foreignKey({
      name: 'cas_exchange_difference_account_fk',
      columns: [t.orgId, t.exchangeDifferenceAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    outputVatAccount: foreignKey({
      name: 'cas_output_vat_account_fk',
      columns: [t.orgId, t.outputVatAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    inputVatAccount: foreignKey({
      name: 'cas_input_vat_account_fk',
      columns: [t.orgId, t.inputVatAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    customerRefundsAccount: foreignKey({
      name: 'cas_customer_refunds_account_fk',
      columns: [t.orgId, t.customerRefundsAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    goodsReceivedNotBilledAccount: foreignKey({
      name: 'cas_goods_received_not_billed_account_fk',
      columns: [t.orgId, t.goodsReceivedNotBilledAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    inventoryAccount: foreignKey({
      name: 'cas_inventory_account_fk',
      columns: [t.orgId, t.inventoryAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    insuranceClaimsReceivableAccount: foreignKey({
      name: 'cas_insurance_claims_receivable_account_fk',
      columns: [t.orgId, t.insuranceClaimsReceivableAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    insuranceSettlementsHeldAccount: foreignKey({
      name: 'cas_insurance_settlements_held_account_fk',
      columns: [t.orgId, t.insuranceSettlementsHeldAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    salariesPayableAccount: foreignKey({
      name: 'cas_salaries_payable_account_fk',
      columns: [t.orgId, t.salariesPayableAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    payrollDeductionsAccount: foreignKey({
      name: 'cas_payroll_deductions_account_fk',
      columns: [t.orgId, t.payrollDeductionsAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    salariesExpenseAccount: foreignKey({
      name: 'cas_salaries_expense_account_fk',
      columns: [t.orgId, t.salariesExpenseAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    cashAccount: foreignKey({
      name: 'cas_cash_account_fk',
      columns: [t.orgId, t.cashAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    bankAccount: foreignKey({
      name: 'cas_bank_account_fk',
      columns: [t.orgId, t.bankAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    madaClearingAccount: foreignKey({
      name: 'cas_mada_clearing_account_fk',
      columns: [t.orgId, t.madaClearingAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

/** The next number of a journal's entries in one year. Advanced only by
 *  `nextJournalSequenceCode` inside the posting's transaction, so a rolled-back
 *  posting returns its number. RLS is org-only, like `documentSequences`. */
export const journalSequences = pgTable(
  'journal_sequences',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    journalId: varchar('journal_id', { length: ULID_LENGTH }).notNull(),
    year: integer('year').notNull(),
    nextNumber: integer('next_number').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ name: 'journal_sequences_pk', columns: [t.orgId, t.journalId, t.year] }),
    journal: foreignKey({
      name: 'journal_sequences_journal_fk',
      columns: [t.orgId, t.journalId],
      foreignColumns: [accountJournals.orgId, accountJournals.id],
    }).onDelete('restrict'),
  }),
)
/* ── end F1-03 ── */

/** One accounting month, and whether the ledger may still move inside it
 *  (`drizzle/0157`).
 *
 *  A row exists only once someone has acted on that month: there is no
 *  pre-seeded calendar, because a month nobody has closed is open, and storing
 *  twelve rows a year to say so would mean every organization carries a table
 *  of facts that are all the default. `GET /accounting/periods` therefore
 *  presents a month with no row as `open`, and `readPeriodStatus` in
 *  `accounting/periods.ts` is the one place that reads the absence that way.
 *
 *  `postJournalEntry` refuses an entry dated into a locked period. That is one
 *  lock, not Odoo's two: a second "advisors may still post" date answers a
 *  question the permission matrix already answers, and two dates that disagree
 *  are a support call.
 *
 *  Organization-owned, so `branch_id` is null — a period is closed for the
 *  books, and the books are not a branch's. */
export const fiscalPeriods = pgTable(
  'fiscal_periods',
  {
    ...tenant,
    /** `YYYY-MM`. */
    period: varchar('period', { length: 7 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('open'),
    note: text('note'),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    lockedBy: varchar('locked_by', { length: ULID_LENGTH }),
    /** Why the period was reopened, and by whom. Kept on the row rather than
     *  only in `audit_log` because "this month was reopened on 3 March" is the
     *  first thing an auditor asks about a figure that moved after a filing,
     *  and it should be answerable without a log query. */
    reopenedAt: timestamp('reopened_at', { withTimezone: true }),
    reopenedBy: varchar('reopened_by', { length: ULID_LENGTH }),
    reopenReason: text('reopen_reason'),
  },
  (t) => ({
    periodPerOrg: uniqueIndex('fiscal_periods_org_period_idx').on(t.orgId, t.period),
    byStatus: index('fiscal_periods_status_idx').on(t.orgId, t.status, t.period),
  }),
)

/** The general-ledger entry header.
 *
 *  A posted entry is append-only in the database (OC-01, `drizzle/0106`):
 *  triggers refuse UPDATE, DELETE and TRUNCATE once `status` is `'posted'`, on
 *  this table and on `journal_lines`. A correction is a new, reversing entry —
 *  which is already the only correction `accounting/credit-effects.ts` makes.
 *  A draft entry is ordinary editable data; `journal_lines_balanced`
 *  (`drizzle/0031`) is the rule that governs it. */
export const journalEntries = pgTable(
  'journal_entries',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    entryDate: date('entry_date').notNull(),
    ref: varchar('ref', { length: 64 }),
    narration: text('narration'),
    debitHalalas: money('debit_halalas').notNull().default(0),
    creditHalalas: money('credit_halalas').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    /** What produced this entry — `invoice`, `payment`, `goods_receipt` — and
     *  the id of that document. Together they make a posting traceable back to
     *  the business event, and make a double-post detectable. */
    source: varchar('source', { length: 32 }),
    sourceId: varchar('source_id', { length: ULID_LENGTH }),
    /** The journal the entry was posted in (finance F1-03, `drizzle/0149`).
     *  NULL for entries posted before journals existed: they keep their
     *  `JE-YYYY-NNNN` code and are shown as "Legacy JE". */
    journalId: varchar('journal_id', { length: ULID_LENGTH }),
    /** Odoo `account.move.move_type` (finance F1-04, `drizzle/0150`): `entry`
     *  for a plain journal entry, `out_invoice` / `out_refund` for sales
     *  documents, `in_invoice` / `in_refund` for purchases. Written once by
     *  `postJournalEntry`; history keeps the default `entry`. */
    moveType: varchar('move_type', { length: 16 }).notNull().default('entry'),
    /** The counterparty: a `partners` id from finance F1-05 on. Entries posted
     *  under F1-04 hold the `customers` id (sales) or the `suppliers` id
     *  (purchases) — 0106 forbids rewriting them — and readers resolve those
     *  through `partners.customer_id` / `supplier_id`. No foreign key for that
     *  reason. NULL where the posting has no stable counterparty. */
    partnerId: varchar('partner_id', { length: ULID_LENGTH }),
    /** Odoo's `state` (`draft` / `posted` / `cancel`), derived from `status` by
     *  the `journal_entries_state_sync` trigger. NULL on rows older than 0150. */
    state: varchar('state', { length: 8 }),
    invoiceDate: date('invoice_date'),
    invoiceDateDue: date('invoice_date_due'),
    /** Set on the *reversal* entry, naming the entry it reverses; never on the original. */
    reversedEntryId: varchar('reversed_entry_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byPartner: index('journal_entries_org_partner_idx').on(t.orgId, t.partnerId),
    reversed: foreignKey({
      name: 'journal_entries_reversed_fk',
      columns: [t.orgId, t.reversedEntryId],
      foreignColumns: [t.orgId, t.id],
    }).onDelete('restrict'),
    codePerOrg: uniqueIndex('journal_org_code_idx').on(t.orgId, t.code),
    byJournal: index('journal_entries_org_journal_date_idx').on(t.orgId, t.journalId, t.entryDate),
    journal: foreignKey({
      name: 'journal_entries_journal_fk',
      columns: [t.orgId, t.journalId],
      foreignColumns: [accountJournals.orgId, accountJournals.id],
    }).onDelete('restrict'),
    bySource: index('journal_entries_source_idx').on(t.orgId, t.source, t.sourceId),
    /* ── a6-defects/DEF-009 ── */
    /** One posting per business event (DEF-009, drizzle/0048). The database
     *  half of `alreadyPosted`/`postOnce`, with the same predicate: manual
     *  entries (no source) and soft-deleted entries are outside it. */
    oncePerSource: uniqueIndex('journal_entries_source_uniq')
      .on(t.orgId, t.source, t.sourceId)
      .where(sql`${t.source} is not null and ${t.deletedAt} is null`),
    /* ── end ── */
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `journal_lines.journal_entry_id`. */
    orgScopedId: uniqueIndex('journal_entries_org_id_key').on(t.orgId, t.id),
    /* ── MVP-27: a tenant opens its books exactly once ── */
    /* `drizzle/0139`: the opening entry has no document behind it, so 0048's
     * `(org_id, source, source_id)` rule cannot make it unique — each request
     * would bring a fresh `source_id`. This is the rule that makes it one. */
    oneOpeningBalancePerTenant: uniqueIndex('journal_entries_opening_balance_uniq')
      .on(t.orgId)
      .where(sql`${t.source} = 'opening_balance' and ${t.deletedAt} is null`),
    /* ── end MVP-27 ── */
  }),
)

/** The lines that make a journal entry double-entry (DF-001, DF-003).
 *
 *  `journal_entries` carries only a header total, so before this table an
 *  "entry" could not name the accounts it moved and `checkJournalBalanced` —
 *  which takes lines and requires at least two — had nothing to be called
 *  with. Every posting route writes a header and its lines together, in one
 *  transaction, after the rule has passed.
 *
 *  `accountCode` sits beside `accountId` on purpose: the code is what a person
 *  reads on a trial balance and what the posting rules are written against, and
 *  it stays legible on the row if the account is later renamed.
 *
 *  Two database-level rules apply, neither of them modelled here because
 *  drizzle-kit does not model triggers: the lines of one entry must balance
 *  (`journal_lines_balanced`, `drizzle/0031`, checked at COMMIT), and the lines
 *  of a *posted* entry cannot be changed, deleted or truncated at all (OC-01,
 *  `drizzle/0106`).
 */
export const journalLines = pgTable(
  'journal_lines',
  {
    ...tenant,
    journalEntryId: varchar('journal_entry_id', { length: ULID_LENGTH }).notNull(),
    accountId: varchar('account_id', { length: ULID_LENGTH }).notNull(),
    accountCode: varchar('account_code', { length: 24 }).notNull(),
    debitHalalas: money('debit_halalas').notNull().default(0),
    creditHalalas: money('credit_halalas').notNull().default(0),
    narration: text('narration'),
    sort: integer('sort').notNull().default(0),
    /* ── finance F1-04 (`drizzle/0150`): Odoo `account.move.line`. Written at
     *  insert by `postJournalEntry`, never updated; the mutable residual and
     *  matching state is `journal_line_reconcile_state`. ── */
    /** A `partners` id from F1-05 on; a customer / supplier id on lines
     *  posted under F1-04 (see `journalEntries.partnerId`). */
    partnerId: varchar('partner_id', { length: ULID_LENGTH }),
    /** The line's label (data, not translated). */
    name: varchar('name', { length: 200 }),
    dateMaturity: date('date_maturity'),
    /** The tax this line belongs to (`account_taxes`, finance F1-06). */
    taxId: varchar('tax_id', { length: ULID_LENGTH }),
    taxBaseLineId: varchar('tax_base_line_id', { length: ULID_LENGTH }),
    analyticDistribution: jsonb('analytic_distribution'),
    partId: varchar('part_id', { length: ULID_LENGTH }),
    lineQuantity: numeric('quantity', { precision: 14, scale: 3, mode: 'number' }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('journal_lines_org_id_key').on(t.orgId, t.id),
    byEntry: index('journal_lines_entry_idx').on(t.orgId, t.journalEntryId),
    byAccount: index('journal_lines_account_idx').on(t.orgId, t.accountId),
    byTax: index('journal_lines_tax_idx').on(t.orgId, t.taxId).where(sql`tax_id IS NOT NULL`),
    /* ADR-009 Tier 1 (`drizzle/0137`): a ledger line outside its entry, or
     *  against no account, unbalances the books. */
    entry: foreignKey({
      name: 'journal_lines_entry_fk',
      columns: [t.orgId, t.journalEntryId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
    account: foreignKey({
      name: 'journal_lines_account_fk',
      columns: [t.orgId, t.accountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    tax: foreignKey({
      name: 'journal_lines_tax_fk',
      columns: [t.orgId, t.taxId],
      foreignColumns: [accountTaxes.orgId, accountTaxes.id],
    }).onDelete('restrict'),
  }),
)

/** The mutable twin of a frozen invoice / refund entry (finance F1-04,
 *  `drizzle/0150`): Odoo keeps `payment_state` and `amount_residual` on the
 *  move; here they live beside it because a posted `journal_entries` row
 *  refuses UPDATE (`drizzle/0106`). Created by `postJournalEntry` for every
 *  entry whose `move_type` is not `entry`; F1-07's matching updates it. No
 *  `tenant` spread: it has no id, soft-delete or version of its own. */
export const journalEntryPaymentState = pgTable(
  'journal_entry_payment_state',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    /** Copied from the entry so `r_branch` behaves as on `journal_entries`. */
    branchId: varchar('branch_id', { length: ULID_LENGTH }),
    journalEntryId: varchar('journal_entry_id', { length: ULID_LENGTH }).primaryKey(),
    paymentState: varchar('payment_state', { length: 12 }).notNull().default('not_paid'),
    amountResidualHalalas: money('amount_residual_halalas').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byState: index('journal_entry_payment_state_org_state_idx').on(t.orgId, t.paymentState),
    entry: foreignKey({
      name: 'journal_entry_payment_state_entry_fk',
      columns: [t.orgId, t.journalEntryId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
  }),
)

/** The mutable twin of a frozen journal line on a reconcilable account
 *  (finance F1-04, `drizzle/0150`): Odoo's `amount_residual` and
 *  `matching_number`. Created by `postJournalEntry` with residual = debit −
 *  credit; F1-07's matching engine is the only writer after that. */
export const journalLineReconcileState = pgTable(
  'journal_line_reconcile_state',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    branchId: varchar('branch_id', { length: ULID_LENGTH }),
    journalLineId: varchar('journal_line_id', { length: ULID_LENGTH }).primaryKey(),
    amountResidualHalalas: money('amount_residual_halalas').notNull(),
    matchingNumber: varchar('matching_number', { length: 16 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byMatching: index('journal_line_reconcile_state_org_matching_idx').on(t.orgId, t.matchingNumber),
    line: foreignKey({
      name: 'journal_line_reconcile_state_line_fk',
      columns: [t.orgId, t.journalLineId],
      foreignColumns: [journalLines.orgId, journalLines.id],
    }).onDelete('restrict'),
  }),
)

/* ── finance F1-05: partners and payment terms (`drizzle/0151`) ── */

/** Odoo's `account.payment.term`. Org-level (`payment_terms_org_level` CHECK,
 *  SQL only). `lines` is the contract's `paymentTermLines`: an array of
 *  `{ valueType, valueHalalas?, percent?, days, endOfMonth }` with exactly one
 *  balance line; `computeDueDate` reads it. */
export const paymentTerms = pgTable(
  'payment_terms',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    lines: jsonb('lines').notNull(),
    active: boolean('active').notNull().default(true),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    namePerOrg: uniqueIndex('payment_terms_org_name_idx')
      .on(t.orgId, t.name)
      .where(sql`${t.deletedAt} is null`),
    orgScopedId: uniqueIndex('payment_terms_org_id_key').on(t.orgId, t.id),
  }),
)

/** Odoo's `res.partner`: the one counterparty table. Org-level
 *  (`partners_org_level` CHECK, SQL only). Every customer and supplier has
 *  exactly one partner (`customerId` / `supplierId`), created and kept in step
 *  by the `partners_sync_from_customer` / `_supplier` triggers; the partner
 *  owns the accounting fields neither table has. Archived with `active`,
 *  never deleted. */
export const partners = pgTable(
  'partners',
  {
    ...tenant,
    /** `customer` · `vendor` · `both` (CHECKed). */
    kind: varchar('kind', { length: 16 }).notNull(),
    isCompany: boolean('is_company').notNull().default(false),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    ref: varchar('ref', { length: 32 }),
    active: boolean('active').notNull().default(true),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    /* B2: identification — stored identifiers, validated by shape only. */
    vatNumber: varchar('vat_number', { length: 15 }),
    crNumber: varchar('cr_number', { length: 10 }),
    email: varchar('email', { length: 254 }),
    phone: varchar('phone', { length: 32 }),
    website: varchar('website', { length: 254 }),
    /** `ar` · `en` (CHECKed). */
    lang: varchar('lang', { length: 2 }),
    /* The Saudi National Address. */
    buildingNumber: varchar('building_number', { length: 4 }),
    street: varchar('street', { length: 200 }),
    streetAr: varchar('street_ar', { length: 200 }),
    district: varchar('district', { length: 200 }),
    districtAr: varchar('district_ar', { length: 200 }),
    city: varchar('city', { length: 200 }),
    cityAr: varchar('city_ar', { length: 200 }),
    postalCode: varchar('postal_code', { length: 5 }),
    additionalNumber: varchar('additional_number', { length: 4 }),
    unitNumber: varchar('unit_number', { length: 16 }),
    shortAddress: varchar('short_address', { length: 8 }),
    /* B3: customer accounting. */
    /** `individual` · `corporate` · `insurer` · `fleet` (CHECKed): which
     *  receivable role a new invoice posts to. */
    customerKind: varchar('customer_kind', { length: 16 }).notNull().default('individual'),
    receivableAccountId: varchar('receivable_account_id', { length: ULID_LENGTH }),
    creditLimitHalalas: money('credit_limit_halalas'),
    paymentTermId: varchar('payment_term_id', { length: ULID_LENGTH }),
    /* B4: vendor accounting. */
    payableAccountId: varchar('payable_account_id', { length: ULID_LENGTH }),
    supplierPaymentTermId: varchar('supplier_payment_term_id', { length: ULID_LENGTH }),
    bankName: varchar('bank_name', { length: 200 }),
    iban: varchar('iban', { length: 24 }),
    customerRank: integer('customer_rank').notNull().default(0),
    supplierRank: integer('supplier_rank').notNull().default(0),
    /** Billing core (`drizzle/0173`): a payer on hold, and why. */
    onHold: boolean('on_hold').notNull().default(false),
    onHoldReason: varchar('on_hold_reason', { length: 500 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('partners_org_id_key').on(t.orgId, t.id),
    customerPerOrg: uniqueIndex('partners_org_customer_idx')
      .on(t.orgId, t.customerId)
      .where(sql`${t.customerId} is not null`),
    supplierPerOrg: uniqueIndex('partners_org_supplier_idx')
      .on(t.orgId, t.supplierId)
      .where(sql`${t.supplierId} is not null`),
    refPerOrg: uniqueIndex('partners_org_ref_idx')
      .on(t.orgId, t.ref)
      .where(sql`${t.ref} is not null and ${t.deletedAt} is null`),
    byKind: index('partners_org_kind_idx').on(t.orgId, t.kind),
    byVat: index('partners_org_vat_idx').on(t.orgId, t.vatNumber),
    customer: foreignKey({
      name: 'partners_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    supplier: foreignKey({
      name: 'partners_supplier_fk',
      columns: [t.orgId, t.supplierId],
      foreignColumns: [suppliers.orgId, suppliers.id],
    }).onDelete('restrict'),
    receivableAccount: foreignKey({
      name: 'partners_receivable_account_fk',
      columns: [t.orgId, t.receivableAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    payableAccount: foreignKey({
      name: 'partners_payable_account_fk',
      columns: [t.orgId, t.payableAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    paymentTerm: foreignKey({
      name: 'partners_payment_term_fk',
      columns: [t.orgId, t.paymentTermId],
      foreignColumns: [paymentTerms.orgId, paymentTerms.id],
    }).onDelete('restrict'),
    supplierPaymentTerm: foreignKey({
      name: 'partners_supplier_payment_term_fk',
      columns: [t.orgId, t.supplierPaymentTermId],
      foreignColumns: [paymentTerms.orgId, paymentTerms.id],
    }).onDelete('restrict'),
  }),
)

/** One fiscal year an organization has closed, and the entry that closed it
 *  (`drizzle/0158`) — finance F2-08.
 *
 *  The close entry debits each revenue account by its movement over the year,
 *  credits each expense account by its, and carries the net to
 *  `3100 Retained Earnings`, so the year's result leaves the P&L accounts and
 *  sits in equity. It is posted through `postJournalEntry` like everything
 *  else; `source = 'year_end_close'` and `source_id` = this row's id.
 *
 *  Two of these columns are the reason the table exists rather than the close
 *  being re-derived from its entry: `basis`/`period_from`/`period_to` record
 *  the twelve months the close was computed over, which stop being derivable
 *  the moment `finance.fiscalYearStartMonth` (D-001) is changed, and
 *  `retained_earnings_after_halalas` records where retained earnings stood
 *  immediately after the close, which the next posting to `3100` moves. The
 *  migration header carries the full argument.
 *
 *  One row per (org, fiscal_year), by unique index — that is the one-close-
 *  per-year rule, because a close's `source_id` is this row's id and two
 *  attempts would carry two different ids. Organization-owned, so `branch_id`
 *  is null: a year is closed for the books. */
export const yearEndCloses = pgTable(
  'year_end_closes',
  {
    ...tenant,
    /** The calendar year the fiscal year *starts* in — what `?year=` means on
     *  every finance report. */
    fiscalYear: integer('fiscal_year').notNull(),
    /** `fiscal` when the organization had set `finance.fiscalYearStartMonth`
     *  at the time of the close, `calendar` when it had not. */
    basis: varchar('basis', { length: 16 }).notNull(),
    periodFrom: date('period_from').notNull(),
    periodTo: date('period_to').notNull(),
    /** The year's trading as the close computed it. Signed on purpose: a year
     *  whose credit notes exceed its sales has a negative revenue movement. */
    revenueHalalas: money('revenue_halalas').notNull(),
    expenseHalalas: money('expense_halalas').notNull(),
    netIncomeHalalas: money('net_income_halalas').notNull(),
    retainedEarningsCode: varchar('retained_earnings_code', { length: 24 }).notNull(),
    /** Retained earnings immediately after this close. Signed: accumulated
     *  losses are a real position, not an error. */
    retainedEarningsAfterHalalas: money('retained_earnings_after_halalas').notNull(),
    journalEntryId: varchar('journal_entry_id', { length: ULID_LENGTH }).notNull(),
    closedAt: timestamp('closed_at', { withTimezone: true }).notNull().defaultNow(),
    closedBy: varchar('closed_by', { length: ULID_LENGTH }).notNull(),
    note: text('note'),
  },
  (t) => ({
    yearPerOrg: uniqueIndex('year_end_closes_org_year_idx').on(t.orgId, t.fiscalYear),
    byOrg: index('year_end_closes_org_idx').on(t.orgId, t.fiscalYear),
    byEntry: index('year_end_closes_entry_idx').on(t.orgId, t.journalEntryId),
    /** ADR-009 Tier 1: a close names an entry in its own organization, and
     *  that entry cannot be deleted while the close points at it. */
    entry: foreignKey({
      name: 'year_end_closes_journal_entry_fk',
      columns: [t.orgId, t.journalEntryId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
  }),
)

/** A fleet manager's decision on an estimate over the fleet's auto-approval
 *  limit (`drizzle/0163`). Append-only in spirit: one FINAL decision
 *  (`approved` | `declined`) per estimate, enforced by a partial unique index,
 *  and any number of `question` rows. It never moves `estimates.status`. */
export const fleetEstimateDecisions = pgTable(
  'fleet_estimate_decisions',
  {
    ...tenant,
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    decision: varchar('decision', { length: 12 }).notNull(),
    note: text('note'),
    /** The estimate total when the decision was made, so the budget arithmetic
     *  is stable if the estimate is later revised. */
    totalHalalas: money('total_halalas').notNull(),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }).notNull(),
    decidedAt: timestamp('decided_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    finalPerEstimate: uniqueIndex('fleet_estimate_decisions_final_idx')
      .on(t.orgId, t.estimateId)
      .where(sql`decision in ('approved','declined')`),
    byFleet: index('fleet_estimate_decisions_fleet_idx').on(t.orgId, t.fleetId, t.decidedAt),
    fleet: foreignKey({
      name: 'fleet_estimate_decisions_fleet_fk',
      columns: [t.orgId, t.fleetId],
      foreignColumns: [fleets.orgId, fleets.id],
    }).onDelete('restrict'),
    estimate: foreignKey({
      name: 'fleet_estimate_decisions_estimate_fk',
      columns: [t.orgId, t.estimateId],
      foreignColumns: [estimates.orgId, estimates.id],
    }).onDelete('restrict'),
  }),
)

/** A planned amount for one account over one period (BLK-013 wave 2, pack AA,
 *  `drizzle/0067_budgets.sql`). Only the plan is stored: the actual it is
 *  compared against is derived from posted `journal_lines` on the same account
 *  and period, every time it is read.
 *
 *  `status` walks `BUDGET_TRANSITIONS` in `@salis/contract` (draft → submitted
 *  → approved → closed, with submitted → draft to return one), enforced by
 *  `routes/budgets.ts`. `submittedAt`/`approvedAt`/`closedAt` and the matching
 *  `*By` columns are written by the transition, never accepted from a client.
 *  Organization-owned, so `branch_id` is null. */
export const budgets = pgTable(
  'budgets',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    accountId: varchar('account_id', { length: ULID_LENGTH }).notNull(),
    accountCode: varchar('account_code', { length: 24 }).notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    notes: text('notes'),
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    closedBy: varchar('closed_by', { length: ULID_LENGTH }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('budgets_org_code_idx').on(t.orgId, t.code),
    accountPeriod: uniqueIndex('budgets_org_account_period_idx').on(
      t.orgId,
      t.accountCode,
      t.periodStart,
      t.periodEnd,
    ),
  }),
)

/** Sales targets (V5-10) — a revenue goal per organization per period. Only
 *  the goal is stored; the achievement it is compared against is derived from
 *  non-draft invoices over the same period whenever it is read
 *  (`routes/sales-targets.ts`), the same plan-vs-actual discipline as
 *  `budgets`. Organization-owned, so `branch_id` is null. */
export const salesTargets = pgTable(
  'sales_targets',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    targetHalalas: money('target_halalas').notNull(),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('sales_targets_org_code_idx').on(t.orgId, t.code),
    orgPeriod: uniqueIndex('sales_targets_org_period_idx').on(
      t.orgId,
      t.periodStart,
      t.periodEnd,
    ),
  }),
)

export const expenses = pgTable(
  'expenses',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    expenseDate: date('expense_date').notNull(),
    category: varchar('category', { length: 120 }),
    vendor: varchar('vendor', { length: 200 }),
    amountHalalas: money('amount_halalas').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
  },
  (t) => ({ codePerOrg: uniqueIndex('expenses_org_code_idx').on(t.orgId, t.code) }),
)

/** Bank statement lines (F-028). The *bank* side of a reconciliation — one row
 *  per line on an imported statement — so BankReconciliation has something to
 *  match the recorded receipts against. `direction` is 'credit' (money into the
 *  account) or 'debit' (money out); `matched` and the match columns record a
 *  line reconciled to a book entry. Money is integer halalas like everything
 *  else. Read-only through the generic router; the `match` action is the only
 *  write. */
export const bankStatements = pgTable(
  'bank_statements',
  {
    ...tenant,
    statementDate: date('statement_date').notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    reference: varchar('reference', { length: 64 }),
    bankAccount: varchar('bank_account', { length: 120 }),
    amountHalalas: money('amount_halalas').notNull().default(0),
    /** 'credit' = deposit into the account, 'debit' = withdrawal. */
    direction: varchar('direction', { length: 8 }).notNull(),
    matched: boolean('matched').notNull().default(false),
    /** The book entry this line was reconciled to, once matched. At most one
     *  of the three is non-null (`bank_statements_one_book_side_check`,
     *  `drizzle/0159`), and which one it is *is* the match kind — there is no
     *  `match_kind` column, because a second source of truth for one fact
     *  invites a row whose kind and reference disagree. All three null on a
     *  matched line is legal and means "real, in our books nowhere, ticked
     *  off": a bank fee nobody has posted. */
    matchedReceiptId: varchar('matched_receipt_id', { length: ULID_LENGTH }),
    /** A payment on account through the Register Payment wizard — named for
     *  `account_payments` rather than `payments`, which holds the payments
     *  behind a receipt (`drizzle/0159`). */
    matchedAccountPaymentId: varchar('matched_account_payment_id', { length: ULID_LENGTH }),
    /** A direct posting: a bank fee, a standing order, a correction. */
    matchedJournalEntryId: varchar('matched_journal_entry_id', { length: ULID_LENGTH }),
    matchedAt: timestamp('matched_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('bank_statements_org_idx').on(t.orgId, t.matched),
    /* ADR-009 Tier 1 (`drizzle/0137`): a statement line matched to a receipt
     *  that does not exist is a reconciliation of nothing. */
    receipt: foreignKey({
      name: 'bank_statements_receipt_fk',
      columns: [t.orgId, t.matchedReceiptId],
      foreignColumns: [receipts.orgId, receipts.id],
    }).onDelete('restrict'),
    /* The other two book sides (`drizzle/0159`), with the same tenant-scoped
     * composite discipline: a match names a row in its own organization, and
     * that row cannot be deleted while a reconciliation points at it. */
    accountPayment: foreignKey({
      name: 'bank_statements_account_payment_fk',
      columns: [t.orgId, t.matchedAccountPaymentId],
      foreignColumns: [accountPayments.orgId, accountPayments.id],
    }).onDelete('restrict'),
    journalEntry: foreignKey({
      name: 'bank_statements_journal_entry_fk',
      columns: [t.orgId, t.matchedJournalEntryId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
    byAccountPayment: index('bank_statements_account_payment_idx').on(t.orgId, t.matchedAccountPaymentId),
    byJournalEntry: index('bank_statements_journal_entry_idx').on(t.orgId, t.matchedJournalEntryId),
  }),
)

/** Saved report definitions (F-028). Lets CustomReports persist a report — its
 *  name, the source it runs over, and the filter/column selection as JSON — so
 *  a user can rebuild it later. Scoped to the tenant by RLS; `ownerName` records
 *  who saved it. Writable through the generic router. */
export const savedReports = pgTable(
  'saved_reports',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    /** Which ledger source the report runs over (e.g. `invoices`, `journal`). */
    source: varchar('source', { length: 64 }),
    ownerName: varchar('owner_name', { length: 200 }),
    /** The filter/column selection the builder produced. */
    definition: jsonb('definition').notNull().default({}),
  },
  (t) => ({ byOrg: index('saved_reports_org_idx').on(t.orgId, t.createdBy) }),
)

/* ------------------------------------------------------- financial products */

/** Insurance policies — the cover a customer holds on a vehicle. Money is
 *  integer halalas (premium, coverage). Read-only through the generic router;
 *  gated on `accounting` (there is no dedicated `insurance` module in the RBAC
 *  matrix — see registry.ts). */
export const insurancePolicies = pgTable(
  'insurance_policies',
  {
    ...tenant,
    policyNumber: varchar('policy_number', { length: 40 }).notNull(),
    insurer: varchar('insurer', { length: 160 }).notNull(),
    /** The policyholder. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    holderName: varchar('holder_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    /** `comprehensive` · `third_party` · `own_damage`. */
    type: varchar('type', { length: 24 }).notNull().default('comprehensive'),
    premiumHalalas: money('premium_halalas').notNull().default(0),
    coverageHalalas: money('coverage_halalas').notNull().default(0),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('active'),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('insurance_policies_org_number_idx').on(t.orgId, t.policyNumber),
    byOrg: index('insurance_policies_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `insurance_claims.policy_id`. */
    orgScopedId: uniqueIndex('insurance_policies_org_id_key').on(t.orgId, t.id),
  }),
)

/** Insurance claims — a request against a policy, which may relate to a repair.
 *  Read-only through the generic router; the lifecycle (submit, approve, reject,
 *  pay) is the bespoke router in `routes/insurance-claims.ts`, with approval
 *  gated on the ceiling and segregation of duties like the estimate. */
export const insuranceClaims = pgTable(
  'insurance_claims',
  {
    ...tenant,
    claimNumber: varchar('claim_number', { length: 40 }).notNull(),
    policyId: varchar('policy_id', { length: ULID_LENGTH }),
    policyNumber: varchar('policy_number', { length: 40 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    /** Null when the claim relates to no workshop job. */
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    amountClaimedHalalas: money('amount_claimed_halalas').notNull().default(0),
    /** Null until the claim is approved. */
    amountApprovedHalalas: money('amount_approved_halalas'),
    status: varchar('status', { length: 16 }).notNull().default('submitted'),
    incidentDate: date('incident_date').notNull(),
    description: text('description').notNull(),
    /** Segregation of duties: the submitter may not also approve. */
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    /* ── NS7 case fields ── */
    incidentId: varchar('incident_id', { length: ULID_LENGTH }),
    /** `collision` · `theft` · `vandalism` · `fire` · `flood` · `glass` ·
     *  `animal` · `debris` · `breakdown` · `property_damage` · `other`. */
    incidentType: varchar('incident_type', { length: 32 }).notNull().default('collision'),
    /** `own_fault` · `no_fault` · `shared` · `disputed` · `unknown`. */
    faultStatus: varchar('fault_status', { length: 24 }).notNull().default('unknown'),
    /** `policyholder` · `third_party` · `representative` · `beneficiary`. */
    claimantType: varchar('claimant_type', { length: 24 }).notNull().default('policyholder'),
    /** `manual` · `najm` · `moroor` · `insurer` · `garage`. */
    reportSource: varchar('report_source', { length: 24 }).notNull().default('manual'),
    reportReference: varchar('report_reference', { length: 80 }),
    /** `confirmed` · `pending` · `disputed` · `not_applicable`. */
    liabilityStatus: varchar('liability_status', { length: 24 }).notNull().default('unknown'),
    /** `pending` · `covered` · `partial` · `denied` · `review_required`. */
    coverageStatus: varchar('coverage_status', { length: 24 }).notNull().default('pending'),
    totalLossFlag: boolean('total_loss_flag').notNull().default(false),
    customerContributionHalalas: money('customer_contribution_halalas').notNull().default(0),
    nextAction: varchar('next_action', { length: 240 }),
    nextUpdateDue: timestamp('next_update_due', { withTimezone: true }),
    closureNotes: text('closure_notes'),
    /* ── Insurance payer flow C6 (`drizzle/0180`) ── */
    /** The insurer partner who pays and whose assessor decides. */
    payerPartnerId: varchar('payer_partner_id', { length: ULID_LENGTH }),
    najmNumber: varchar('najm_number', { length: 40 }),
    liabilityPct: integer('liability_pct'),
    /** `comprehensive` · `third_party` (the contract's `insurancePolicyType`). */
    coverageType: varchar('coverage_type', { length: 24 }),
    noteToAssessor: text('note_to_assessor'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    /** `draft` · `awaiting_review` · `awaiting_surveyor` ·
     *  `revision_requested` · `authorized` · `rejected` (CHECKed). */
    reviewState: varchar('review_state', { length: 24 }).notNull().default('draft'),
    /** The estimate version under the insurer's review. */
    reviewVersionId: varchar('review_version_id', { length: ULID_LENGTH }),
    conditions: text('conditions'),
    authorizationId: varchar('authorization_id', { length: ULID_LENGTH }),
    deductiblePaidAt: timestamp('deductible_paid_at', { withTimezone: true }),
    deductiblePaymentId: varchar('deductible_payment_id', { length: ULID_LENGTH }),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('insurance_claims_org_number_idx').on(t.orgId, t.claimNumber),
    byPolicy: index('insurance_claims_policy_idx').on(t.orgId, t.policyId),
    byOrg: index('insurance_claims_org_idx').on(t.orgId, t.branchId, t.status),
    byIncident: index('insurance_claims_incident_idx').on(t.orgId, t.incidentId),
    /* ADR-009 Tier 1 (`drizzle/0137`): a claim with no contract behind it is
     *  money owed by nobody. */
    policy: foreignKey({
      name: 'insurance_claims_policy_fk',
      columns: [t.orgId, t.policyId],
      foreignColumns: [insurancePolicies.orgId, insurancePolicies.id],
    }).onDelete('restrict'),
  }),
)

/** Auto-loan contracts — a financed principal at a rate over a term. The
 *  monthly instalment is a real amortised figure the server computes at
 *  origination (`rules/loans.ts`), stored as integer halalas. Read-only through
 *  the generic router; gated on `accounting`. */
export const loanContracts = pgTable(
  'loan_contracts',
  {
    ...tenant,
    contractNumber: varchar('contract_number', { length: 40 }).notNull(),
    /** The borrower. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    borrowerName: varchar('borrower_name', { length: 200 }).notNull(),
    principalHalalas: money('principal_halalas').notNull().default(0),
    /** Annual interest rate in basis points (600 = 6.00%). */
    rateBps: integer('rate_bps').notNull().default(0),
    termMonths: integer('term_months').notNull(),
    startDate: date('start_date').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    /** Amortised at origination — never a placeholder. */
    monthlyInstalmentHalalas: money('monthly_instalment_halalas').notNull().default(0),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('loan_contracts_org_number_idx').on(t.orgId, t.contractNumber),
    byOrg: index('loan_contracts_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `loan_repayments.loan_contract_id`. */
    orgScopedId: uniqueIndex('loan_contracts_org_id_key').on(t.orgId, t.id),
  }),
)

/** Loan repayments — the month-by-month schedule a contract's instalment
 *  implies. Money is integer halalas; the amounts sum to principal + interest
 *  across the schedule. Read-only through the generic router. */
export const loanRepayments = pgTable(
  'loan_repayments',
  {
    ...tenant,
    loanContractId: varchar('loan_contract_id', { length: ULID_LENGTH }).notNull(),
    contractNumber: varchar('contract_number', { length: 40 }).notNull(),
    /** 1-based instalment number within the contract. */
    sequence: integer('sequence').notNull(),
    dueDate: date('due_date').notNull(),
    amountDueHalalas: money('amount_due_halalas').notNull().default(0),
    amountPaidHalalas: money('amount_paid_halalas').notNull().default(0),
    paidDate: date('paid_date'),
    status: varchar('status', { length: 16 }).notNull().default('due'),
  },
  (t) => ({
    byContract: index('loan_repayments_contract_idx').on(t.orgId, t.loanContractId, t.sequence),
    /* ADR-009 Tier 1 (`drizzle/0137`): a repayment with no contract behind
     *  it. */
    contract: foreignKey({
      name: 'loan_repayments_contract_fk',
      columns: [t.orgId, t.loanContractId],
      foreignColumns: [loanContracts.orgId, loanContracts.id],
    }).onDelete('restrict'),
  }),
)

/** Equipment warranties — cover on the shop's own tools and fixed assets
 *  (a lift, a scanner, a paint booth), not a customer's vehicle. Writable
 *  through the generic router — `accounting:c/e/d` — same as `suppliers`:
 *  a flat directory with one lifecycle move (`active` → `claimed`), not a
 *  document with lines. `claimedAt` is server-derived from the status
 *  transition (`writers.ts`), the same discipline `declined_jobs.resolvedAt`
 *  uses, so a claim date can never be typed in rather than recorded when it
 *  actually happened. */
export const equipmentWarranties = pgTable(
  'equipment_warranties',
  {
    ...tenant,
    warrantyNumber: varchar('warranty_number', { length: 32 }).notNull(),
    itemName: varchar('item_name', { length: 200 }).notNull(),
    provider: varchar('provider', { length: 200 }).notNull(),
    /** `full` · `limited` · `extended`. */
    coverage: varchar('coverage', { length: 24 }).notNull().default('full'),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    /** `active` · `claimed` · `expired`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    claimedAt: timestamp('claimed_at', { withTimezone: true }),
    claimNotes: text('claim_notes'),
    notes: text('notes'),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('equipment_warranties_org_number_idx').on(t.orgId, t.warrantyNumber),
    byOrg: index('equipment_warranties_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Warehouse zones (BLK-004) — the physical bays stock is put away in, and
 *  the collection `InternalWarehouse.tsx` reads instead of the hardcoded
 *  `ZONES` array whose capacity, utilisation and item counts were all
 *  invented.
 *
 *  What this table records is only what is a property of the *zone*: its
 *  code, name, what it is for and how much it can hold. It deliberately
 *  carries **no** item count and **no** utilisation percentage — those are
 *  facts about stock, derived by counting the `parts` rows whose `zone_code`
 *  points here, so they cannot drift from the inventory they describe.
 *  `capacity_units` is the one recorded number, and correctly so: nothing in
 *  the stock ledger knows how big a bay is.
 *
 *  Writable through the generic router — `inventory:c/e/d`, the same module
 *  the parts it holds are under. `maintenance_since` is server-derived from
 *  the status transition (`writers.ts`), the discipline
 *  `equipment_warranties.claimed_at` uses, so it records when a bay actually
 *  went out of service rather than a date someone typed. */
export const warehouseZones = pgTable(
  'warehouse_zones',
  {
    ...tenant,
    /** `A1` — the code painted on the floor, and what `parts.zone_code`
     *  references. */
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    nameAr: varchar('name_ar', { length: 120 }),
    /** `storage` · `receiving` · `shipping` · `cold` · `hazmat`. */
    kind: varchar('kind', { length: 16 }).notNull().default('storage'),
    /** How many stock units the bay holds. Recorded, not derived — and zero
     *  means "not measured", which the screen renders as no percentage rather
     *  than dividing by it. */
    capacityUnits: integer('capacity_units').notNull().default(0),
    /** `active` · `maintenance` · `closed`. Never `full`: fullness is derived
     *  from the stock actually in the zone against `capacity_units`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    maintenanceSince: timestamp('maintenance_since', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('warehouse_zones_org_code_idx').on(t.orgId, t.code),
    byOrg: index('warehouse_zones_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Organization configuration (BLK-013 wave 2, `drizzle/0066_org_decisions.sql`).
 *  One row per configured key; a key with no row is *unconfigured* and the
 *  screens that need it say so rather than applying a default. The keys, their
 *  types and the open decision each one records are declared once, in
 *  `@salis/contract`'s `ORG_DECISIONS`; `value` is validated against that on
 *  every write by `routes/org-decisions.ts`. */
export const orgDecisions = pgTable(
  'org_decisions',
  {
    ...tenant,
    key: varchar('key', { length: 64 }).notNull(),
    value: jsonb('value').notNull(),
  },
  (t) => ({
    keyPerOrg: uniqueIndex('org_decisions_org_key_idx').on(t.orgId, t.key),
  }),
)

/** Notifications (BLK-004) — a per-tenant feed of job, appointment, invoice
 *  and stock alerts a staff member can view, mark read and dismiss.
 *  `NotificationCenter.tsx` rendered an honest GAP state because this
 *  collection did not exist; this is it. Writable through the generic
 *  router — same shape as `equipment_warranties`: a flat directory with no
 *  lines, no derived money and one lifecycle move (unread -> read).
 *  `readAt` is never accepted as raw input, only derived server-side from a
 *  `read` boolean on the write (`writers.ts`), the same discipline
 *  `equipment_warranties.claimedAt` uses — so a read timestamp always
 *  reflects when the row was actually marked read, and clears if it is ever
 *  marked unread again. */
export const notifications = pgTable(
  'notifications',
  {
    ...tenant,
    /** `job` · `appointment` · `invoice` · `stock` · `system`. */
    category: varchar('category', { length: 16 }).notNull().default('system'),
    /** `info` · `warning` · `critical`. */
    severity: varchar('severity', { length: 16 }).notNull().default('info'),
    title: varchar('title', { length: 200 }).notNull(),
    message: text('message').notNull(),
    /** A loose reference to the source record (a job code, an invoice
     *  number, a part SKU) — not a foreign key, since a notification can
     *  point at any table in the system. Null when there is nothing to
     *  link to. */
    link: varchar('link', { length: 300 }),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('notifications_org_idx').on(t.orgId, t.branchId, t.readAt),
    byCreated: index('notifications_org_created_idx').on(t.orgId, t.createdAt),
  }),
)

/** Dashboard Widgets (BLK-004). `DashboardWidgets.tsx` showed nine
 *  hand-picked widgets with a hardcoded `enabled` flag and `position` —
 *  neither read from anywhere, so every org saw the same fabricated layout.
 *  The widget catalog itself (name, description, icon, size, category) is
 *  static product content, the same way the workshop service picker's
 *  categories are — there is no per-org invention to make there. What was
 *  actually missing was a place to record which widgets *this* org has
 *  turned off and in what order, so this is that: one row per
 *  (org, widget key) an org has customized, `enabled`/`position` writable
 *  through the generic router. A widget with no row here shows the
 *  catalog's own default (enabled, catalog order) — an honest "not
 *  customized yet" default, not a fabricated stored value. */
export const dashboardWidgetPrefs = pgTable(
  'dashboard_widget_prefs',
  {
    ...tenant,
    /** The catalog key (`revenue-overview`, `active-jobs`, …), not a
     *  foreign key — the catalog itself lives in the app, not the database. */
    widgetKey: varchar('widget_key', { length: 64 }).notNull(),
    enabled: boolean('enabled').notNull().default(true),
    position: integer('position').notNull().default(0),
  },
  (t) => ({
    orgWidgetUnique: uniqueIndex('dashboard_widget_prefs_org_widget_idx').on(t.orgId, t.widgetKey),
  }),
)

/* ------------------------------------------------------- push notifications */

/** Device tokens (MB2) — the push address of one user's phone.
 *
 *  **Own-scope, for every role.** `drizzle/0071` narrows both tables below to
 *  `user_id = app_user()` with no platform or owner exception: a push token is
 *  a way to put text on one person's lock screen, and nobody else needs to
 *  read it. The dispatcher (`src/notify/notify.ts`) reads a recipient's tokens
 *  *as that recipient*, never with a wider principal.
 *
 *  The token is stored as given because it is what the provider needs to
 *  deliver; it is an address, not a credential — sending to it still takes the
 *  server's FCM/APNs key. It is never echoed in a response. */
export const deviceTokens = pgTable(
  'device_tokens',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    /** `ios` · `android`. */
    platform: varchar('platform', { length: 16 }).notNull(),
    /** `apns` · `fcm` — derived from the platform, never accepted. */
    provider: varchar('provider', { length: 16 }).notNull(),
    token: text('token').notNull(),
    /** `ar` · `en` — which template the payload is written in. */
    locale: varchar('locale', { length: 8 }).notNull().default('ar'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    /** One row per device per tenant — a handed-over phone is claimed by its
     *  new user, not duplicated (`drizzle/0071`, `r_user`). */
    orgToken: uniqueIndex('device_tokens_org_token_idx').on(t.orgId, t.token),
    byUser: index('device_tokens_user_idx').on(t.orgId, t.userId),
  }),
)

/** Push preference per user per notification category (MB2). A category with
 *  no row pushes; a row with `push = false` is the opt-out. The inbox row is
 *  written regardless — this governs the push only. Own-scope, as above. */
export const notificationPreferences = pgTable(
  'notification_preferences',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    category: varchar('category', { length: 16 }).notNull(),
    push: boolean('push').notNull().default(true),
  },
  (t) => ({
    userCategory: uniqueIndex('notification_preferences_user_category_idx').on(t.orgId, t.userId, t.category),
  }),
)

/* ---------------------------------------------------- parts supply network */

/** Parts Network (BLK-004) — a garage-to-garage / garage-to-dealer parts
 *  supply network: who this workshop trades parts with, what it asked the
 *  network for, what came back, and what an accepted quotation became.
 *
 *  **Nothing here crosses the tenant boundary.** Every row below carries
 *  `org_id` and is visible only to that organization, under the same policy
 *  set `declined_jobs` / `equipment_warranties` / `notifications` carry. What
 *  is modelled is each tenant's *own record of its network activity* — the
 *  counterparty is a row in this tenant's own member directory, never a
 *  foreign `org_id`. `drizzle/0024_parts_network.sql` states at length why
 *  real cross-org sharing is out of scope rather than faked by widening
 *  `p_tenant`.
 *
 *  Gated on the `network` module, which already expresses parts-network
 *  authority: `procurement`/`owner` hold the full set, `parts` holds `vced`,
 *  `supplier` holds `vce`, and `technician` holds nothing — so a technician
 *  can neither request nor order through the network. No grant was widened
 *  for this feature. */
export const partsNetworkMembers = pgTable(
  'parts_network_members',
  {
    ...tenant,
    /** `NWM-0001`, assigned sequentially per tenant by `writers.ts`. */
    code: varchar('code', { length: 32 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    /** `garage` · `dealer` · `store` · `supplier`. */
    kind: varchar('kind', { length: 16 }).notNull().default('garage'),
    city: varchar('city', { length: 120 }),
    contactName: varchar('contact_name', { length: 200 }),
    contactPhone: varchar('contact_phone', { length: 32 }),
    contactEmail: varchar('contact_email', { length: 254 }),
    /** Reuse over invention: when a network member is also one of this
     *  workshop's own vendors it points at that `suppliers` row rather than
     *  duplicating the vendor concept. Null for a member that is only a
     *  trading peer (another garage) and not a vendor of record. The link is
     *  a composite, tenant-scoped key (`drizzle/0137` converted 0024's
     *  single-column key, which accepted a foreign tenant's id). */
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    /** `active` · `pending` · `suspended`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    /** Tenths, so a 4.6 rating is 46 — integer arithmetic, the same reason
     *  money is halalas. Null when this workshop has not rated the member. */
    ratingTenths: integer('rating_tenths'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('parts_network_members_org_code_idx').on(t.orgId, t.code),
    byOrg: index('parts_network_members_org_idx').on(t.orgId, t.branchId, t.status),
    /* Composite since `drizzle/0137`: same-tenant by construction. RESTRICT,
     *  not 0024's SET NULL — a composite SET NULL would null `org_id` too. */
    supplier: foreignKey({
      name: 'parts_network_members_supplier_fk',
      columns: [t.orgId, t.supplierId],
      foreignColumns: [suppliers.orgId, suppliers.id],
    }).onDelete('restrict'),
  }),
)

/** A part request. `direction` is what makes the single-tenant model honest:
 *  `outgoing` is one this workshop broadcast to the network, `incoming` is one
 *  it recorded as having been sent to it by a member. Both are this tenant's
 *  own rows. */
export const partsNetworkRequests = pgTable(
  'parts_network_requests',
  {
    ...tenant,
    /** `NRQ-0001`, assigned sequentially per tenant by `writers.ts`. */
    code: varchar('code', { length: 32 }).notNull(),
    /** `outgoing` (we asked the network) · `incoming` (a member asked us). */
    direction: varchar('direction', { length: 16 }).notNull().default('outgoing'),
    /** The counterparty, when there is one: who sent an `incoming` request, or
     *  the single member an `outgoing` one was aimed at. Null for a broadcast. */
    memberId: varchar('member_id', { length: ULID_LENGTH }),
    /** Carried for display alongside `memberId`, denormalised the same way
     *  `purchase_orders.supplier_name` is. */
    memberName: varchar('member_name', { length: 200 }),
    /** This workshop's own `parts.sku` when the request is sourcing a part it
     *  stocks — a loose reference, not an FK, because the network trades parts
     *  this workshop may never have carried. */
    partSku: varchar('part_sku', { length: 64 }),
    partName: varchar('part_name', { length: 200 }).notNull(),
    /** The manufacturer's part number, which is what the network matches on. */
    partNumber: varchar('part_number', { length: 64 }),
    qty: integer('qty').notNull().default(1),
    /** `low` · `normal` · `high` · `urgent`. */
    urgency: varchar('urgency', { length: 16 }).notNull().default('normal'),
    /** The vehicle the part is for, as the request form shows it. */
    vehicleInfo: varchar('vehicle_info', { length: 200 }),
    /** The job card this request is sourcing for, by its code. */
    jobCode: varchar('job_code', { length: 32 }),
    neededBy: date('needed_by'),
    /** `open` → `quoted` → `ordered` → `closed`, or `cancelled`. */
    status: varchar('status', { length: 16 }).notNull().default('open'),
    /** Maintained by the server as quotations arrive, never posted. */
    quotationCount: integer('quotation_count').notNull().default(0),
    quotedAt: timestamp('quoted_at', { withTimezone: true }),
    orderedAt: timestamp('ordered_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('parts_network_requests_org_code_idx').on(t.orgId, t.code),
    byOrg: index('parts_network_requests_org_idx').on(t.orgId, t.branchId, t.direction, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `parts_network_quotations` and `parts_network_orders`. */
    orgScopedId: uniqueIndex('parts_network_requests_org_id_key').on(t.orgId, t.id),
  }),
)

/** An offer against a request. Accepting one is the domain's single real
 *  invariant — the accepted quotation's siblings must be rejected, the request
 *  must move to `ordered`, and the order must be created, all atomically — so
 *  that transition has a bespoke router
 *  (`POST /parts-network/quotations/:id/accept`) rather than riding a generic
 *  `PATCH`. Everything else here is an ordinary column write. */
export const partsNetworkQuotations = pgTable(
  'parts_network_quotations',
  {
    ...tenant,
    /** `NQT-0001`, assigned sequentially per tenant by `writers.ts`. */
    code: varchar('code', { length: 32 }).notNull(),
    requestId: varchar('request_id', { length: ULID_LENGTH }).notNull(),
    memberId: varchar('member_id', { length: ULID_LENGTH }),
    memberName: varchar('member_name', { length: 200 }).notNull(),
    /** Since `drizzle/0155` a quotation prices its request's part lines in
     *  `parts_network_quotation_lines`. These two header columns are the
     *  summary of its first priced line (lowest request `line_no`): its unit
     *  price, and `qtyAvailable` summed across every priced line. Written by
     *  the server from the lines, never posted alongside them. */
    unitPriceHalalas: money('unit_price_halalas').notNull().default(0),
    qtyAvailable: integer('qty_available').notNull().default(0),
    /** The quote's total, `partsNetworkQuotationCoverage` over its lines:
     *  Σ min(requested qty, qty available) × unit price. Computed by the server
     *  whenever the lines are written (`drizzle/0155`), never posted. */
    totalHalalas: money('total_halalas').notNull().default(0),
    leadTimeDays: integer('lead_time_days'),
    /** `new` · `used` · `oem` · `aftermarket`. */
    condition: varchar('condition', { length: 16 }).notNull().default('new'),
    warrantyMonths: integer('warranty_months'),
    /** `pending` → `accepted` | `rejected` | `withdrawn`. */
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    rejectedAt: timestamp('rejected_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('parts_network_quotations_org_code_idx').on(t.orgId, t.code),
    byRequest: index('parts_network_quotations_request_idx').on(t.orgId, t.requestId, t.status),
    /* Composite since `drizzle/0137` (converted from 0024's single-column
     *  key): an offer belongs to one of this organization's requests. */
    orgScopedId: uniqueIndex('parts_network_quotations_org_id_key').on(t.orgId, t.id),
    request: foreignKey({
      name: 'parts_network_quotations_request_fk',
      columns: [t.orgId, t.requestId],
      foreignColumns: [partsNetworkRequests.orgId, partsNetworkRequests.id],
    }).onDelete('restrict'),
  }),
)

/** An accepted quotation, become an order. `direction` mirrors the request's:
 *  `outbound` is one this workshop placed with a member, `inbound` is one it is
 *  fulfilling for a member. "Incoming" on the screen is a *filtered read* over
 *  this table (outbound and in transit), not a table of its own — there is no
 *  fact an extra table would carry that `direction` plus `status` does not. */
export const partsNetworkOrders = pgTable(
  'parts_network_orders',
  {
    ...tenant,
    /** `NOR-0001`, assigned sequentially per tenant by `writers.ts`. */
    code: varchar('code', { length: 32 }).notNull(),
    requestId: varchar('request_id', { length: ULID_LENGTH }),
    quotationId: varchar('quotation_id', { length: ULID_LENGTH }),
    memberId: varchar('member_id', { length: ULID_LENGTH }),
    memberName: varchar('member_name', { length: 200 }).notNull(),
    /** `outbound` (we buy) · `inbound` (we fulfil). */
    direction: varchar('direction', { length: 16 }).notNull().default('outbound'),
    partName: varchar('part_name', { length: 200 }).notNull(),
    qty: integer('qty').notNull().default(1),
    unitPriceHalalas: money('unit_price_halalas').notNull().default(0),
    /** Σ of the order lines' totals (`drizzle/0155`), computed by the server,
     *  never posted. A single-line order's total is `qty × unitPriceHalalas`.
     *  `partName`, `qty` and `unitPriceHalalas` above are the summary of the
     *  lines: the first line's part and price, and the quantity summed. */
    totalHalalas: money('total_halalas').notNull().default(0),
    /** `placed` → `shipped` → `received`, or `cancelled`. */
    status: varchar('status', { length: 24 }).notNull().default('placed'),
    trackingRef: varchar('tracking_ref', { length: 64 }),
    expectedAt: date('expected_at'),
    shippedAt: timestamp('shipped_at', { withTimezone: true }),
    receivedAt: timestamp('received_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('parts_network_orders_org_code_idx').on(t.orgId, t.code),
    byOrg: index('parts_network_orders_org_idx').on(t.orgId, t.branchId, t.direction, t.status),
    /* `drizzle/0155`: the composite FK target `parts_network_order_lines`
     *  needs, as `parts_network_requests_org_id_key` is for quotations. */
    orgScopedId: uniqueIndex('parts_network_orders_org_id_key').on(t.orgId, t.id),
    /* ADR-009 Tier 1 (`drizzle/0137`): an order's price comes from the
     *  accepted quotation, and it belongs to its request. */
    quotation: foreignKey({
      name: 'parts_network_orders_quotation_fk',
      columns: [t.orgId, t.quotationId],
      foreignColumns: [partsNetworkQuotations.orgId, partsNetworkQuotations.id],
    }).onDelete('restrict'),
    request: foreignKey({
      name: 'parts_network_orders_request_fk',
      columns: [t.orgId, t.requestId],
      foreignColumns: [partsNetworkRequests.orgId, partsNetworkRequests.id],
    }).onDelete('restrict'),
  }),
)

/** The part lines of a network request (`drizzle/0155`). A request asks for
 *  1..N parts; the request row's `partSku`, `partName`, `partNumber` are line
 *  1's, and its `qty` is the sum across lines, kept by the writer so every
 *  reader of the header (the supplier portal, the procurement task lists) still
 *  reads a true summary. Lines change only while no quotation has arrived:
 *  after that they are what the quotations priced. */
export const partsNetworkRequestLines = pgTable(
  'parts_network_request_lines',
  {
    ...tenant,
    requestId: varchar('request_id', { length: ULID_LENGTH }).notNull(),
    /** 1-based position on the request, as the form listed the parts. */
    lineNo: integer('line_no').notNull(),
    /** This workshop's own `parts.sku`, a loose reference as on the header. */
    partSku: varchar('part_sku', { length: 64 }),
    partName: varchar('part_name', { length: 200 }).notNull(),
    partNumber: varchar('part_number', { length: 64 }),
    qty: integer('qty').notNull(),
    notes: text('notes'),
  },
  (t) => ({
    byRequest: index('parts_network_request_lines_request_idx').on(t.orgId, t.requestId, t.lineNo),
    lineNoPerRequest: uniqueIndex('parts_network_request_lines_request_line_no_idx').on(t.requestId, t.lineNo),
    /* Composite FK target for the quotation and order lines. */
    orgScopedId: uniqueIndex('parts_network_request_lines_org_id_key').on(t.orgId, t.id),
    request: foreignKey({
      name: 'parts_network_request_lines_request_fk',
      columns: [t.orgId, t.requestId],
      foreignColumns: [partsNetworkRequests.orgId, partsNetworkRequests.id],
    }).onDelete('restrict'),
  }),
)

/** One request line as a quotation prices it (`drizzle/0155`). A quotation
 *  may leave out lines its member cannot supply, but prices at least one, and
 *  never the same line twice. There is no counter-offer: a price is the
 *  member's, entered once and editable only while the quote is pending. */
export const partsNetworkQuotationLines = pgTable(
  'parts_network_quotation_lines',
  {
    ...tenant,
    quotationId: varchar('quotation_id', { length: ULID_LENGTH }).notNull(),
    requestLineId: varchar('request_line_id', { length: ULID_LENGTH }).notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    qtyAvailable: integer('qty_available').notNull().default(0),
  },
  (t) => ({
    byQuotation: index('parts_network_quotation_lines_quotation_idx').on(t.orgId, t.quotationId),
    byRequestLine: index('parts_network_quotation_lines_request_line_idx').on(t.orgId, t.requestLineId),
    onePricePerLine: uniqueIndex('parts_network_quotation_lines_quotation_line_idx').on(
      t.quotationId,
      t.requestLineId,
    ),
    quotation: foreignKey({
      name: 'parts_network_quotation_lines_quotation_fk',
      columns: [t.orgId, t.quotationId],
      foreignColumns: [partsNetworkQuotations.orgId, partsNetworkQuotations.id],
    }).onDelete('restrict'),
    requestLine: foreignKey({
      name: 'parts_network_quotation_lines_request_line_fk',
      columns: [t.orgId, t.requestLineId],
      foreignColumns: [partsNetworkRequestLines.orgId, partsNetworkRequestLines.id],
    }).onDelete('restrict'),
  }),
)

/** What an order bought, line by line (`drizzle/0155`). Raised from the
 *  accepted quotation's lines by the accept route, or one line for an order
 *  agreed directly. `requestLineId` is null for that direct order, which
 *  answers no request. `totalHalalas` is `qty × unitPriceHalalas`, computed by
 *  the server. */
export const partsNetworkOrderLines = pgTable(
  'parts_network_order_lines',
  {
    ...tenant,
    orderId: varchar('order_id', { length: ULID_LENGTH }).notNull(),
    requestLineId: varchar('request_line_id', { length: ULID_LENGTH }),
    lineNo: integer('line_no').notNull(),
    partName: varchar('part_name', { length: 200 }).notNull(),
    qty: integer('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    totalHalalas: money('total_halalas').notNull(),
  },
  (t) => ({
    byOrder: index('parts_network_order_lines_order_idx').on(t.orgId, t.orderId, t.lineNo),
    byRequestLine: index('parts_network_order_lines_request_line_idx').on(t.orgId, t.requestLineId),
    order: foreignKey({
      name: 'parts_network_order_lines_order_fk',
      columns: [t.orgId, t.orderId],
      foreignColumns: [partsNetworkOrders.orgId, partsNetworkOrders.id],
    }).onDelete('restrict'),
    requestLine: foreignKey({
      name: 'parts_network_order_lines_request_line_fk',
      columns: [t.orgId, t.requestLineId],
      foreignColumns: [partsNetworkRequestLines.orgId, partsNetworkRequestLines.id],
    }).onDelete('restrict'),
  }),
)

/* ------------------------------------------------------------------- HR */

/** Employees — a member of staff who belongs to a department (the existing
 *  `departments` collection) and a branch. **Salary is sensitive**: the
 *  `Employee salary` field rule hides `salaryHalalas` from the roles it names,
 *  and the server nulls it on the way out (`GLOBAL_REDACTIONS`). Money is integer
 *  halalas. Gated on `hr`. */
export const employees = pgTable(
  'employees',
  {
    ...tenant,
    employeeNumber: varchar('employee_number', { length: 40 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    title: varchar('title', { length: 160 }),
    departmentId: varchar('department_id', { length: ULID_LENGTH }),
    hireDate: date('hire_date'),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    salaryHalalas: money('salary_halalas').notNull().default(0),
    /** The login this employee signs in with, if any (BLK-013 pack U,
     *  `drizzle/0040`). What lets a performance review refuse self-review and
     *  lets an employee read their own reviews. Nullable — most employees have
     *  no login — unique per org when set, and a composite FK to
     *  `users (org_id, id)` so a link is same-tenant by construction. */
    userId: varchar('user_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('employees_org_number_idx').on(t.orgId, t.employeeNumber),
    /* BLK-013 pack U: one employee per login per org (`drizzle/0040`). */
    oneEmployeePerUser: uniqueIndex('employees_org_user_idx')
      .on(t.orgId, t.userId)
      .where(sql`${t.userId} is not null and ${t.deletedAt} is null`),
    /* `id` is already the primary key, so this adds no uniqueness. It exists to
     * be a legal foreign-key *target*: `training_enrolments` references
     * `(org_id, id)` rather than `(id)` alone (BLK-004,
     * `drizzle/0026_training_lms.sql`), which makes that reference same-tenant
     * by construction — `org_id` is part of the key, so no row can point at
     * another organization's employee whatever a writer does. Postgres accepts
     * only a constraint as an FK target, which is why this is declared here and
     * created as `ALTER TABLE ... ADD CONSTRAINT` in the migration. */
    orgScopedId: uniqueIndex('employees_org_id_key').on(t.orgId, t.id),
    byOrg: index('employees_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Payroll runs — one calendar month. The totals (gross, allowances,
 *  deductions, net) are the column sums of the run's lines, computed by the
 *  server and **frozen when the run is posted**. A posted run cannot be reopened
 *  or edited (§5b invariant); the transition is the bespoke `/payroll/runs/:id/
 *  post` route. Money is integer halalas. Gated on `hr`. */
export const payrollRuns = pgTable(
  'payroll_runs',
  {
    ...tenant,
    /** `YYYY-MM`. */
    period: varchar('period', { length: 7 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    grossHalalas: money('gross_halalas').notNull().default(0),
    allowancesHalalas: money('allowances_halalas').notNull().default(0),
    deductionsHalalas: money('deductions_halalas').notNull().default(0),
    netHalalas: money('net_halalas').notNull().default(0),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    postedBy: varchar('posted_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    periodPerOrg: uniqueIndex('payroll_runs_org_period_idx').on(t.orgId, t.period),
    byOrg: index('payroll_runs_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `payroll_lines.payroll_run_id`. */
    orgScopedId: uniqueIndex('payroll_runs_org_id_key').on(t.orgId, t.id),
  }),
)

/** Payroll lines — one employee's pay within a run. The net is computed by the
 *  server as `gross + allowances − deductions`, never sent by the client. Money
 *  is integer halalas; the run's totals are these summed. Gated on `hr`. */
export const payrollLines = pgTable(
  'payroll_lines',
  {
    ...tenant,
    payrollRunId: varchar('payroll_run_id', { length: ULID_LENGTH }).notNull(),
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    grossHalalas: money('gross_halalas').notNull().default(0),
    allowancesHalalas: money('allowances_halalas').notNull().default(0),
    deductionsHalalas: money('deductions_halalas').notNull().default(0),
    netHalalas: money('net_halalas').notNull().default(0),
  },
  (t) => ({
    byRun: index('payroll_lines_run_idx').on(t.orgId, t.payrollRunId),
    /* ADR-009 Tier 1 (`drizzle/0137`): a posted run's totals are frozen from
     *  these lines, and each pays one of this organization's employees. */
    run: foreignKey({
      name: 'payroll_lines_run_fk',
      columns: [t.orgId, t.payrollRunId],
      foreignColumns: [payrollRuns.orgId, payrollRuns.id],
    }).onDelete('restrict'),
    employee: foreignKey({
      name: 'payroll_lines_employee_fk',
      columns: [t.orgId, t.employeeId],
      foreignColumns: [employees.orgId, employees.id],
    }).onDelete('restrict'),
  }),
)

/** Timesheets — a day's clock-in/out or worked minutes for one employee. Worked
 *  minutes are stored as an integer, so no fractional-hour float. Gated on
 *  `hr`. */
export const timesheets = pgTable(
  'timesheets',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    workDate: date('work_date').notNull(),
    clockIn: varchar('clock_in', { length: 5 }),
    clockOut: varchar('clock_out', { length: 5 }),
    minutes: integer('minutes').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('submitted'),
  },
  (t) => ({
    byEmployee: index('timesheets_employee_idx').on(t.orgId, t.employeeId, t.workDate),
    /* ADR-009 Tier 2 (`drizzle/0138`): whose hours a row records. */
    employee: foreignKey({
      name: 'timesheets_employee_fk',
      columns: [t.orgId, t.employeeId],
      foreignColumns: [employees.orgId, employees.id],
    }).onDelete('restrict'),
  }),
)

/** Each portal person's self-editable contact preferences (0032): the one
 *  row a customer, technician or supplier login may change about how the
 *  workshop reaches them. Narrowed to `user_id = app_user()` under every
 *  portal scope by `r_self` / `r_own` / `r_external`. A customer's phone is not
 *  here — it lives on their `customers` row, which is the number the workshop
 *  actually calls — so `phone` is used by the other portal personas, whose
 *  records carry no phone of their own. */
export const portalContactPrefs = pgTable(
  'portal_contact_prefs',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    phone: varchar('phone', { length: 32 }),
    /** `ar` · `en`, or null for "not stated". */
    preferredLanguage: varchar('preferred_language', { length: 2 }),
    notifySms: boolean('notify_sms').notNull().default(false),
    notifyEmail: boolean('notify_email').notNull().default(false),
    notifyWhatsapp: boolean('notify_whatsapp').notNull().default(false),
  },
  (t) => ({
    userPerOrg: uniqueIndex('portal_contact_prefs_org_user_idx').on(t.orgId, t.userId),
  }),
)

/** A customer <-> workshop message thread (0032), optionally about one of the
 *  customer's reviews (`customer_feedback`) or job cards. `customer_id` is
 *  stamped from the principal on a customer's message and from the review or
 *  job on a staff reply — never read from a request body — and `r_self`
 *  narrows every read and write to `customer_id = app_customer()`. */
export const portalMessages = pgTable(
  'portal_messages',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    feedbackId: varchar('feedback_id', { length: ULID_LENGTH }),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    /** `customer` · `staff`. */
    authorKind: varchar('author_kind', { length: 16 }).notNull(),
    authorUserId: varchar('author_user_id', { length: ULID_LENGTH }).notNull(),
    authorName: varchar('author_name', { length: 200 }).notNull(),
    body: text('body').notNull(),
  },
  (t) => ({
    byCustomer: index('portal_messages_customer_idx').on(t.orgId, t.customerId, t.createdAt),
    byFeedback: index('portal_messages_feedback_idx').on(t.orgId, t.feedbackId),
  }),
)

/** Leave requests — a range of days an employee asks off. The approval (approve
 *  / reject) is the bespoke router, gated on the `hr` `a` grant and audited; the
 *  approver is recorded for segregation of duties. Gated on `hr`. */
export const leaveRequests = pgTable(
  'leave_requests',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    type: varchar('type', { length: 24 }).notNull().default('annual'),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    days: integer('days').notNull().default(1),
    status: varchar('status', { length: 16 }).notNull().default('submitted'),
    reason: text('reason'),
    approverId: varchar('approver_id', { length: ULID_LENGTH }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => ({
    byEmployee: index('leave_requests_employee_idx').on(t.orgId, t.employeeId, t.status),
    /* ADR-009 Tier 2 (`drizzle/0138`): whose leave this is, and who decided
     *  it — the approver link is what makes the duties separable. */
    employee: foreignKey({
      name: 'leave_requests_employee_fk',
      columns: [t.orgId, t.employeeId],
      foreignColumns: [employees.orgId, employees.id],
    }).onDelete('restrict'),
    approver: foreignKey({
      name: 'leave_requests_approver_fk',
      columns: [t.orgId, t.approverId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
  }),
)

/** Training courses (BLK-004) — the staff course catalogue `TrainingLMS.tsx`
 *  rendered as a hardcoded eight-row array in which every `enrolled` head count
 *  and every `completion` percentage was invented, and from which it then
 *  computed its KPIs.
 *
 *  This table records only what is a property of the *course*: code, title,
 *  subject, how long it takes to sit, and where it is in its publish/archive
 *  lifecycle. It carries **no head count and no completion percentage** — both
 *  are aggregates over `training_enrolments`, so a column here would be a
 *  second, drifting answer to a question the roster already answers, and would
 *  be wrong the moment anyone enrolled or finished.
 *
 *  `duration_minutes` is the one recorded number, and correctly so: nothing in
 *  the roster knows how long a course takes. Zero means "not stated", which the
 *  screen renders as a dash rather than `0 hrs`. `published_at`/`archived_at`
 *  are derived from the status transition in `writers.ts`, never posted.
 *  Gated on `hr`. */
export const trainingCourses = pgTable(
  'training_courses',
  {
    ...tenant,
    /** `TRN-0001` — the catalogue code, and what `training_enrolments`
     *  references. */
    code: varchar('code', { length: 16 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    titleAr: varchar('title_ar', { length: 200 }),
    /** `safety` · `technical` · `customer_service` · `compliance`. */
    category: varchar('category', { length: 24 }).notNull().default('safety'),
    durationMinutes: integer('duration_minutes').notNull().default(0),
    /** `draft` · `active` · `archived` — the course's own lifecycle, and
     *  nothing about how full or how complete it is. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('training_courses_org_code_idx').on(t.orgId, t.code),
    byOrg: index('training_courses_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Training enrolments (BLK-004) — one row per (employee, course). This is the
 *  table that makes a course's head count and completion rate *derived*: the
 *  count is the enrolments naming a course, and the completion is how many of
 *  them reached `completed`. Neither number is stored anywhere, so neither can
 *  drift from the roster it describes.
 *
 *  Both references are composite in `drizzle/0026_training_lms.sql` —
 *  `(org_id, course_code)` → `training_courses (org_id, code)` and
 *  `(org_id, employee_id)` → `employees (org_id, id)` — so each is same-tenant
 *  by construction rather than by a writer remembering to check.
 *  `employee_name` is read from the referenced employee at enrolment, the
 *  denormalised shape `timesheets`/`leave_requests` already carry.
 *  `completed_at` is derived from the status transition and cleared when the
 *  enrolment moves back out of `completed`. `withdrawn` is a state rather than
 *  a deletion, and is excluded from both the head count and the completion
 *  denominator. Gated on `hr`. */
export const trainingEnrolments = pgTable(
  'training_enrolments',
  {
    ...tenant,
    courseCode: varchar('course_code', { length: 16 }).notNull(),
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    /** `enrolled` · `in_progress` · `completed` · `withdrawn`. */
    status: varchar('status', { length: 16 }).notNull().default('enrolled'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    /* One live enrolment per employee per course: a head count derived from the
     * roster is only trustworthy if the roster cannot hold the same person
     * twice. Partial, so a soft-deleted enrolment does not block a new one. */
    oncePerEmployee: uniqueIndex('training_enrolments_org_course_employee_idx')
      .on(t.orgId, t.courseCode, t.employeeId)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('training_enrolments_org_idx').on(t.orgId, t.branchId, t.status),
    byEmployee: index('training_enrolments_employee_idx').on(t.orgId, t.employeeId),
  }),
)

/* ---------------------------------------- compliance registers (pack AF) */

/** Compliance obligations (BLK-013 wave 2) — the register behind Compliance
 *  Management: a duty, who imposes it, who owns it, and when it falls due.
 *  `overdue` is not a column and not a status: it is derived on read from
 *  `due_date`, so it cannot be set or go stale. `met_at` comes from the
 *  transition into `met` (`COMPLIANCE_OBLIGATION_TRANSITIONS`), never from the
 *  request. Gated on `compliance`. */
export const complianceObligations = pgTable(
  'compliance_obligations',
  {
    ...tenant,
    /** `CMP-0001`, counted within the tenant. */
    code: varchar('code', { length: 16 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    regulator: varchar('regulator', { length: 120 }).notNull(),
    reference: varchar('reference', { length: 120 }),
    category: varchar('category', { length: 24 }).notNull().default('other'),
    ownerName: varchar('owner_name', { length: 200 }),
    dueDate: date('due_date'),
    /** `open` · `in_progress` · `met` · `waived`. */
    status: varchar('status', { length: 16 }).notNull().default('open'),
    metAt: timestamp('met_at', { withTimezone: true }),
    evidenceNote: text('evidence_note'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('compliance_obligations_org_code_idx').on(t.orgId, t.code),
    byOrg: index('compliance_obligations_org_idx').on(t.orgId, t.branchId, t.status, t.dueDate),
  }),
)

/** Nonconformities and their corrective actions (CAPA) — ISO Quality
 *  Management's register. `raised_by_name` is the signed-in user's, and
 *  `verified_at`/`verified_by`/`closed_at` come from the transitions in
 *  `NONCONFORMITY_TRANSITIONS`, never from the request. `job_card_id` is
 *  resolved server-side from the job code a person types, so a link always
 *  names one of this tenant's job cards. Gated on `quality`. */
export const qualityNonconformities = pgTable(
  'quality_nonconformities',
  {
    ...tenant,
    /** `NCR-0001`. */
    code: varchar('code', { length: 16 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    description: text('description'),
    severity: varchar('severity', { length: 16 }).notNull().default('minor'),
    source: varchar('source', { length: 24 }).notNull().default('other'),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    jobCardCode: varchar('job_card_code', { length: 32 }),
    rootCause: text('root_cause'),
    correctiveAction: text('corrective_action'),
    actionDueDate: date('action_due_date'),
    /** `raised` · `investigating` · `action` · `verified` · `closed`. */
    status: varchar('status', { length: 16 }).notNull().default('raised'),
    raisedByName: varchar('raised_by_name', { length: 200 }),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    verifiedBy: varchar('verified_by', { length: ULID_LENGTH }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('quality_nonconformities_org_code_idx').on(t.orgId, t.code),
    byOrg: index('quality_nonconformities_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Waste consignments — Environmental Compliance's register: what went, how
 *  much of it in which unit, who took it and under which manifest. Quantities
 *  are whole numbers of a named unit and are only ever summed within the same
 *  unit. `cost_halalas` is money. `confirmed_at` comes from the transition into
 *  `confirmed`, which the writer only allows once a manifest reference is
 *  recorded. Gated on `compliance`. */
export const wasteDisposals = pgTable(
  'waste_disposals',
  {
    ...tenant,
    /** `WST-0001`. */
    code: varchar('code', { length: 16 }).notNull(),
    wasteType: varchar('waste_type', { length: 24 }).notNull(),
    quantity: integer('quantity').notNull(),
    /** `litre` · `kg` · `piece`. */
    unit: varchar('unit', { length: 8 }).notNull(),
    method: varchar('method', { length: 16 }).notNull(),
    carrierName: varchar('carrier_name', { length: 200 }).notNull(),
    carrierLicence: varchar('carrier_licence', { length: 120 }),
    manifestRef: varchar('manifest_ref', { length: 120 }),
    collectedOn: date('collected_on'),
    costHalalas: money('cost_halalas').notNull().default(0),
    /** `pending_collection` · `collected` · `confirmed` · `cancelled`. */
    status: varchar('status', { length: 24 }).notNull().default('pending_collection'),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('waste_disposals_org_code_idx').on(t.orgId, t.code),
    byOrg: index('waste_disposals_org_idx').on(t.orgId, t.branchId, t.status, t.collectedOn),
  }),
)

/** Workplace safety incidents — Safety Incidents' log. Branch-scoped by
 *  `r_branch`: a row takes the reporter's branch from the access token, and a
 *  branch manager sees only their own branch's incidents. `occurred_at` is
 *  recorded (a report is often filed after the fact); `reported_by_name` and
 *  `closed_at` are derived. Gated on `safety`. */
export const safetyIncidents = pgTable(
  'safety_incidents',
  {
    ...tenant,
    /** `INC-0001`. */
    code: varchar('code', { length: 16 }).notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    location: varchar('location', { length: 200 }),
    /** `near_miss` · `minor` · `serious` · `critical`. */
    severity: varchar('severity', { length: 16 }).notNull(),
    injury: boolean('injury').notNull().default(false),
    description: text('description').notNull(),
    immediateAction: text('immediate_action'),
    rootCause: text('root_cause'),
    correctiveActions: text('corrective_actions'),
    /** `reported` · `investigating` · `actions` · `closed`. */
    status: varchar('status', { length: 16 }).notNull().default('reported'),
    reportedByName: varchar('reported_by_name', { length: 200 }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('safety_incidents_org_code_idx').on(t.orgId, t.code),
    byOrg: index('safety_incidents_org_idx').on(t.orgId, t.branchId, t.status, t.occurredAt),
  }),
)

/** Equipment that must be calibrated — Equipment Calibration's register.
 *  `interval_days` is a recorded property of the tool, entered by a person;
 *  null means nobody has recorded one, and the tool's next due date is then
 *  reported as unknown rather than assumed. There is no next-due, last-
 *  calibrated or overdue column: all three are derived from
 *  `calibration_records` on read. Gated on `quality`. */
export const calibrationEquipment = pgTable(
  'calibration_equipment',
  {
    ...tenant,
    /** The asset tag, or `EQP-0001` when none is given. */
    code: varchar('code', { length: 32 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    category: varchar('category', { length: 32 }).notNull().default('other'),
    serialNumber: varchar('serial_number', { length: 120 }),
    manufacturer: varchar('manufacturer', { length: 120 }),
    location: varchar('location', { length: 200 }),
    intervalDays: integer('interval_days'),
    /** `active` · `out_of_service` · `retired`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('calibration_equipment_org_code_idx').on(t.orgId, t.code),
    byOrg: index('calibration_equipment_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** One calibration of one tool on one day. The tool reference is composite in
 *  `drizzle/0033` — `(org_id, equipment_id)` → `calibration_equipment
 *  (org_id, id)` — so it is same-tenant by construction. `equipment_code` is
 *  read from the tool, never posted. Gated on `quality`. */
export const calibrationRecords = pgTable(
  'calibration_records',
  {
    ...tenant,
    equipmentId: varchar('equipment_id', { length: ULID_LENGTH }).notNull(),
    equipmentCode: varchar('equipment_code', { length: 32 }).notNull(),
    calibratedOn: date('calibrated_on').notNull(),
    performedBy: varchar('performed_by', { length: 200 }).notNull(),
    certificateRef: varchar('certificate_ref', { length: 120 }),
    /** `pass` · `adjusted` · `fail`. */
    result: varchar('result', { length: 16 }).notNull(),
    notes: text('notes'),
  },
  (t) => ({
    byEquipment: index('calibration_records_equipment_idx').on(t.orgId, t.equipmentId, t.calibratedOn),
  }),
)

/** Contracts — Contract Management's register, for every agreement that is not
 *  already an entity of its own (fleet service contracts live on `fleets`,
 *  loans on `loan_contracts`, insurance on `insurance_policies`).
 *  `value_halalas` is money. The counterparty is a real customer or supplier
 *  row when it is one, and its name is read from that row. `expiring` and
 *  `lapsed` are derived on read from `end_date` and the contract's own
 *  `notice_days`; `activated_at`/`ended_at` from the transitions. Gated on
 *  `accounting`. */
export const contracts = pgTable(
  'contracts',
  {
    ...tenant,
    /** `CTR-0001`. */
    code: varchar('code', { length: 16 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    /** `customer` · `supplier` · `other`. */
    counterpartyType: varchar('counterparty_type', { length: 16 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    counterpartyName: varchar('counterparty_name', { length: 200 }).notNull(),
    contractType: varchar('contract_type', { length: 24 }).notNull(),
    startDate: date('start_date').notNull(),
    endDate: date('end_date'),
    valueHalalas: money('value_halalas').notNull().default(0),
    autoRenew: boolean('auto_renew').notNull().default(false),
    noticeDays: integer('notice_days'),
    renewalTerms: text('renewal_terms'),
    /** `draft` · `active` · `expired` · `terminated`. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('contracts_org_code_idx').on(t.orgId, t.code),
    byOrg: index('contracts_org_idx').on(t.orgId, t.branchId, t.status, t.endDate),
  }),
)

/* -------------------------------------------------- diagnostics & knowledge */

export const obdDevices = pgTable('obd_devices', {
  ...tenant,
  code: varchar('code', { length: 32 }).notNull(),
  bay: varchar('bay', { length: 32 }),
  vehicleLabel: varchar('vehicle_label', { length: 160 }),
  plate: varchar('plate', { length: 16 }),
  status: varchar('status', { length: 24 }).notNull(),
  vin: varchar('vin', { length: 40 }),
  rpm: integer('rpm'),
  coolant: integer('coolant'),
  voltage: doublePrecision('voltage'),
  load: integer('load'),
  dtcCount: integer('dtc_count').notNull().default(0),
})

/** Per-device DTC readings (F-029). The device↔dtc link a re-scan or a
 *  clear-codes command records: which trouble codes a specific OBD device read,
 *  when, and whether the reading was a mock rather than a live scan. Real
 *  persisted data — the *command* is the external part, but the reading it
 *  produced is booked here so a diagnostic report can show a device's history
 *  even while the live bridge is an EXTERNAL_DEPENDENCY. */
export const obdDtcReadings = pgTable(
  'obd_dtc_readings',
  {
    ...tenant,
    deviceId: varchar('device_id', { length: ULID_LENGTH }).notNull(),
    deviceCode: varchar('device_code', { length: 32 }),
    dtcCode: varchar('dtc_code', { length: 16 }).notNull(),
    description: varchar('description', { length: 300 }),
    severity: varchar('severity', { length: 16 }),
    /** `rescan` · `clear` · `manual` — how the reading arrived. */
    source: varchar('source', { length: 16 }).notNull(),
    cleared: boolean('cleared').notNull().default(false),
    readAt: timestamp('read_at', { withTimezone: true }).notNull().defaultNow(),
    /** True when the reading came from the mock bridge, never a live device. */
    mock: boolean('mock').notNull().default(false),
  },
  (t) => ({ byDevice: index('obd_dtc_readings_device_idx').on(t.orgId, t.deviceId) }),
)

export const dtcCodes = pgTable('dtc_codes', {
  ...tenant,
  code: varchar('code', { length: 16 }).notNull(),
  description: varchar('description', { length: 300 }).notNull(),
  descriptionAr: varchar('description_ar', { length: 300 }),
  severity: varchar('severity', { length: 16 }).notNull(),
  system: varchar('system', { length: 64 }),
  freezeFrame: boolean('freeze_frame').notNull().default(false),
})

export const oemTools = pgTable('oem_tools', {
  ...tenant,
  brand: varchar('brand', { length: 120 }).notNull(),
  tool: varchar('tool', { length: 120 }).notNull(),
  status: varchar('status', { length: 24 }).notNull(),
  vehicleCount: integer('vehicle_count').notNull().default(0),
  protocol: varchar('protocol', { length: 120 }),
  licence: varchar('licence', { length: 64 }),
  expiresOn: date('expires_on'),
  /** The design shows an em-dash where a tool has no licence expiry. Keeping
   *  the label beside the date means "no expiry" renders as the product wrote
   *  it rather than as an empty cell. */
  expiresLabel: varchar('expires_label', { length: 32 }),
  /* ── BLK-013 wave 2 · pack AD ── OEM Software Subscriptions: the tool's
   * commercial terms (drizzle/0043). All nullable — null is "not recorded",
   * never zero. `expiresOn` above doubles as the renewal date. */
  seats: integer('seats'),
  seatsInUse: integer('seats_in_use'),
  annualCostHalalas: money('annual_cost_halalas'),
  subscriptionStatus: varchar('subscription_status', { length: 16 }),
})

/** An integration this organization could be, or is, connected to (V5-03,
 *  drizzle/0106).
 *
 *  One row per provider per tenant, and one status model for all of them:
 *  `not_connected` · `needs_credentials` · `sandbox` · `live`, computed only
 *  by `integrationStatusFor` in the contract and held to that by the table's
 *  `integrations_live_needs_health_check` CHECK — neither `sandbox` nor
 *  `live` is writable without a credential set on record and a health check
 *  that passed in that mode.
 *
 *  `credentialsSealed` is AES-256-GCM ciphertext from `security/secretbox.ts`
 *  and never leaves the server: no presenter returns it, and the route reads
 *  it back only to list which declared field names are on record. */
export const integrations = pgTable(
  'integrations',
  {
    ...tenant,
    name: varchar('name', { length: 160 }).notNull(),
    nameAr: varchar('name_ar', { length: 160 }),
    category: varchar('category', { length: 64 }),
    icon: varchar('icon', { length: 64 }),
    status: varchar('status', { length: 24 }).notNull(),
    detail: text('detail'),
    detailAr: text('detail_ar'),
    /** The catalog key (`INTEGRATION_CATALOG`). Nullable: a row carrying a key
     *  the catalog does not list is served by the `integrations` collection as
     *  before and is not shown by the Center. */
    providerKey: varchar('provider_key', { length: 64 }),
    credentialsSealed: text('credentials_sealed'),
    /** SHA-256 of the sealed set's field names and values — what a screen
     *  compares to notice a credential changed, without seeing one. */
    credentialsDigest: varchar('credentials_digest', { length: 64 }),
    credentialsUpdatedAt: timestamp('credentials_updated_at', { withTimezone: true }),
    /** The field NAMES the sealed set holds. Names are not secrets, and the
     *  list read needs them to say what is missing without decrypting. */
    credentialKeys: jsonb('credential_keys').$type<string[]>(),
    /** The last health check. Null until one has been run — which is why a
     *  fresh credential set is `needs_credentials` and not `sandbox`. */
    healthOk: boolean('health_ok'),
    healthMode: varchar('health_mode', { length: 16 }),
    healthCheckedAt: timestamp('health_checked_at', { withTimezone: true }),
    healthDetail: text('health_detail'),
    healthDetailAr: text('health_detail_ar'),
    /** The workshop's request that this integration sync. A request, not a
     *  promise: an integration that is not live syncs nothing. */
    syncEnabled: boolean('sync_enabled').notNull().default(false),
    lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
    lastSyncOutcome: varchar('last_sync_outcome', { length: 16 }),
  },
  (t) => ({
    /** One row per provider per tenant: a second would give one integration
     *  two statuses, which is what this task removes. */
    byProvider: uniqueIndex('integrations_org_provider_idx')
      .on(t.orgId, t.providerKey)
      .where(sql`${t.providerKey} IS NOT NULL AND ${t.deletedAt} IS NULL`),
  }),
)

/** The audit trail behind an integration's status (V5-03, drizzle/0106).
 *
 *  Append-only. One row per act — a credential saved or cleared, a health
 *  check, a sync toggled or run — with the status before and after, so a
 *  status that reads `live` can be traced to the check that said so. It
 *  carries no credential value and no provider response body: an outcome and
 *  a reason in both languages. */
export const integrationEvents = pgTable(
  'integration_events',
  {
    ...tenant,
    providerKey: varchar('provider_key', { length: 64 }).notNull(),
    /** `credentials_saved` · `credentials_cleared` · `health_check` ·
     *  `sync_enabled` · `sync_disabled` · `sync_run`. */
    kind: varchar('kind', { length: 24 }).notNull(),
    /** `ok` · `refused` · `failed`. `refused` is the common one: an
     *  integration with no adapter refuses, and the refusal is recorded. */
    outcome: varchar('outcome', { length: 16 }).notNull(),
    statusBefore: varchar('status_before', { length: 24 }),
    statusAfter: varchar('status_after', { length: 24 }).notNull(),
    detail: text('detail').notNull(),
    detailAr: text('detail_ar').notNull(),
    /** Who did it. Null for a scheduled run. */
    actorId: varchar('actor_id', { length: ULID_LENGTH }),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byOrg: index('integration_events_org_idx').on(t.orgId, t.branchId),
    byProvider: index('integration_events_provider_idx').on(t.orgId, t.providerKey, t.occurredAt),
  }),
)

/** The parts-catalogue lookup log (TecDoc, `drizzle/0156`).
 *
 *  One row per question a workshop asked the catalogue — a search by article,
 *  OE or trade number, or the articles for one of its vehicles — with how many
 *  articles came back and from which transport. `mock` is on the row because
 *  the only transport this build ships is the mock, and a log that could not
 *  say so would read like a catalogue had been consulted.
 *
 *  `articles` is a bounded cache of the answer: the requirements ask for
 *  responses to be cached to spare the subscription, so a repeated question
 *  within `expires_at` is served from here. The row outlives the cache; a
 *  purge nulls `articles` and `expires_at` and keeps the record of the ask.
 *  No credential and no provider error body is ever stored here. */
export const partsCatalogLookups = pgTable(
  'parts_catalog_lookups',
  {
    ...tenant,
    /** `tecdoc` — the Integration Center's catalog key. */
    providerKey: varchar('provider_key', { length: 64 }).notNull(),
    /** `search` · `vehicle_applicability` (CHECK). */
    kind: varchar('kind', { length: 32 }).notNull(),
    /** `article_number` · `oe_number` · `trade_number` · `text`; null for a
     *  vehicle question with no narrowing text. */
    searchType: varchar('search_type', { length: 24 }),
    query: varchar('query', { length: 160 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    resultCount: integer('result_count').notNull().default(0),
    /** `mock` · `live` (CHECK). */
    source: varchar('source', { length: 16 }).notNull(),
    mock: boolean('mock').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    articles: jsonb('articles').$type<unknown[]>(),
    requestedBy: varchar('requested_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byOrg: index('parts_catalog_lookups_org_idx').on(t.orgId, t.branchId, t.fetchedAt),
    byVehicle: index('parts_catalog_lookups_vehicle_idx').on(t.orgId, t.vehicleId),
    /* ADR-009: a lookup about a vehicle names one of this organization's. */
    vehicle: foreignKey({
      name: 'parts_catalog_lookups_vehicle_fk',
      columns: [t.orgId, t.vehicleId],
      foreignColumns: [vehicles.orgId, vehicles.id],
    }).onDelete('restrict'),
  }),
)

/** Catalogue references on a stock part (TecDoc, `drizzle/0156`).
 *
 *  A brand's article number and the OE numbers it replaces, recorded against
 *  one of the workshop's own `parts` rows. A parts clerk types these in today
 *  (`source = 'manual'`); a catalogue answer saves them tomorrow (`catalog`,
 *  with the provider's `article_id`). Either way they are the workshop's data
 *  and need no subscription to read or write. The normalised article number
 *  is what the partial unique index compares, so "34 11 6 794 300" and
 *  "34116794300" cannot both be live on one part; the typed form is kept for
 *  display. */
export const partCatalogReferences = pgTable(
  'part_catalog_references',
  {
    ...tenant,
    partId: varchar('part_id', { length: ULID_LENGTH }).notNull(),
    providerKey: varchar('provider_key', { length: 64 }).notNull(),
    /** `manual` · `catalog` (CHECK). */
    source: varchar('source', { length: 16 }).notNull(),
    brandName: varchar('brand_name', { length: 120 }).notNull(),
    articleNumber: varchar('article_number', { length: 80 }).notNull(),
    /** `normalizePartNumber(article_number)` — upper-cased, separators removed. */
    articleNumberNormalized: varchar('article_number_normalized', { length: 80 }).notNull(),
    oeNumbers: jsonb('oe_numbers').$type<string[]>().notNull().default([]),
    /** The catalogue's own id for the article, when the reference came from
     *  one. Null for a typed-in reference. */
    articleId: varchar('article_id', { length: 64 }),
    note: varchar('note', { length: 500 }),
  },
  (t) => ({
    byPart: index('part_catalog_references_part_idx').on(t.orgId, t.partId),
    liveUnique: uniqueIndex('part_catalog_references_live_idx')
      .on(t.orgId, t.partId, t.articleNumberNormalized)
      .where(sql`${t.deletedAt} IS NULL`),
    /* ADR-009: a reference belongs to one of this organization's parts. */
    part: foreignKey({
      name: 'part_catalog_references_part_fk',
      columns: [t.orgId, t.partId],
      foreignColumns: [parts.orgId, parts.id],
    }).onDelete('restrict'),
  }),
)

export const kbProcedures = pgTable('kb_procedures', {
  ...tenant,
  code: varchar('code', { length: 32 }).notNull(),
  title: varchar('title', { length: 300 }).notNull(),
  titleAr: varchar('title_ar', { length: 300 }),
  category: varchar('category', { length: 64 }),
  make: varchar('make', { length: 160 }),
  mins: integer('mins'),
  torque: text('torque'),
  torqueAr: text('torque_ar'),
  steps: integer('steps'),
  views: integer('views'),
  tsb: boolean('tsb').notNull().default(false),
  media: varchar('media', { length: 64 }),
})

export const approvalLines = pgTable('approval_lines', {
  ...tenant,
  seq: integer('seq').notNull(),
  item: varchar('item', { length: 300 }).notNull(),
  itemAr: varchar('item_ar', { length: 300 }),
  qty: doublePrecision('qty').notNull().default(1),
  unitPriceHalalas: money('unit_price_halalas').notNull().default(0),
  kind: varchar('kind', { length: 16 }),
  urgency: varchar('urgency', { length: 16 }),
  note: text('note'),
  noteAr: text('note_ar'),
})

export const diagStages = pgTable('diag_stages', {
  ...tenant,
  stageKey: varchar('stage_key', { length: 40 }).notNull(),
  role: varchar('role', { length: 32 }),
  label: varchar('label', { length: 160 }).notNull(),
  labelAr: varchar('label_ar', { length: 160 }),
  ownerName: varchar('owner_name', { length: 200 }),
  ownerNameAr: varchar('owner_name_ar', { length: 200 }),
  atLabel: varchar('at_label', { length: 64 }),
  action: varchar('action', { length: 160 }),
  actionAr: varchar('action_ar', { length: 160 }),
  adds: text('adds'),
  addsAr: text('adds_ar'),
})

export const diagFindings = pgTable('diag_findings', {
  ...tenant,
  dtc: varchar('dtc', { length: 16 }),
  finding: varchar('finding', { length: 300 }).notNull(),
  findingAr: varchar('finding_ar', { length: 300 }),
  system: varchar('system', { length: 64 }),
  systemAr: varchar('system_ar', { length: 64 }),
  severity: varchar('severity', { length: 16 }),
  evidence: varchar('evidence', { length: 32 }),
})

export const diagParts = pgTable('diag_parts', {
  ...tenant,
  partSku: varchar('part_sku', { length: 64 }).notNull(),
  description: varchar('description', { length: 300 }).notNull(),
  descriptionAr: varchar('description_ar', { length: 300 }),
  qty: doublePrecision('qty').notNull().default(1),
  priceHalalas: money('price_halalas').notNull().default(0),
  stock: varchar('stock', { length: 16 }),
  eta: varchar('eta', { length: 32 }),
})

export const diagLabour = pgTable('diag_labour', {
  ...tenant,
  task: varchar('task', { length: 300 }).notNull(),
  taskAr: varchar('task_ar', { length: 300 }),
  hours: doublePrecision('hours').notNull().default(0),
  rateHalalas: money('rate_halalas').notNull().default(0),
})

export const diagCopies = pgTable('diag_copies', {
  ...tenant,
  recipient: varchar('recipient', { length: 120 }).notNull(),
  recipientAr: varchar('recipient_ar', { length: 120 }),
  icon: varchar('icon', { length: 64 }),
  atLabel: varchar('at_label', { length: 64 }),
  state: varchar('state', { length: 24 }),
})

/* ---------------------------------------------------------------- AI tables */

export const aiAgents = pgTable('ai_agents', {
  ...tenant,
  name: varchar('name', { length: 160 }).notNull(),
  role: varchar('role', { length: 120 }),
  model: varchar('model', { length: 120 }),
  status: varchar('status', { length: 24 }).notNull(),
  tasks: integer('tasks').notNull().default(0),
  successRateLabel: varchar('success_rate_label', { length: 16 }),
  icon: varchar('icon', { length: 64 }),
})

export const conversations = pgTable('conversations', {
  ...tenant,
  title: varchar('title', { length: 300 }).notNull(),
  userName: varchar('user_name', { length: 200 }),
  messageCount: integer('message_count').notNull().default(0),
  conversationDate: date('conversation_date'),
  tokensLabel: varchar('tokens_label', { length: 24 }),
})

/* ------------------------------------------ AI platform (batch 8, 0041) ----
 *
 * `drizzle/0041_ai_platform.sql` is the source of truth for the policies;
 * these definitions only type the columns. See `docs/AI_GOVERNANCE.md`. */

/** Per-org AI switch. Default OFF; enabling requires the PDPL consent columns
 *  (a CHECK refuses `enabled` without them). */
export const aiOrgSettings = pgTable('ai_org_settings', {
  ...tenant,
  enabled: boolean('enabled').notNull().default(false),
  pdplOptIn: boolean('pdpl_opt_in').notNull().default(false),
  consentBy: varchar('consent_by', { length: ULID_LENGTH }),
  consentAt: timestamp('consent_at', { withTimezone: true }),
  subProcessor: varchar('sub_processor', { length: 120 }),
  subProcessorRegion: varchar('sub_processor_region', { length: 64 }),
  model: varchar('model', { length: 64 }).notNull(),
  monthlyTokenBudget: integer('monthly_token_budget').notNull().default(200000),
  /** The automation engine's org kill switch. Default OFF. */
  automationEnabled: boolean('automation_enabled').notNull().default(false),
  /** Org-wide model usage for the Riyadh month named by `tokensPeriod`
   *  (`YYYY-MM`). Counted on this branch-less row, not summed from
   *  branch-narrowed `ai_outputs`, so every branch sees the org's spend. */
  tokensPeriod: varchar('tokens_period', { length: 7 }),
  tokensUsed: bigint('tokens_used', { mode: 'number' }).notNull().default(0),
}, (t) => ({
  orgUnique: uniqueIndex('ai_org_settings_org_idx').on(t.orgId),
}))

/** Org-authored prompt templates. Immutable: an edit is a new version row. */
export const aiPromptTemplates = pgTable('ai_prompt_templates', {
  ...tenant,
  templateKey: varchar('template_key', { length: 64 }).notNull(),
  locale: varchar('locale', { length: 2 }).notNull(),
  templateVersion: integer('template_version').notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  body: text('body').notNull(),
}, (t) => ({
  versionUnique: uniqueIndex('ai_prompt_templates_org_key_locale_version_idx').on(t.orgId, t.templateKey, t.locale, t.templateVersion),
}))

export const aiThreads = pgTable('ai_threads', {
  ...tenant,
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  locale: varchar('locale', { length: 2 }).notNull().default('en'),
}, (t) => ({
  byUser: index('ai_threads_user_idx').on(t.orgId, t.userId, t.updatedAt),
}))

export const aiMessages = pgTable('ai_messages', {
  ...tenant,
  threadId: varchar('thread_id', { length: ULID_LENGTH }).notNull(),
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  role: varchar('role', { length: 16 }).notNull(),
  content: text('content').notNull(),
  outputId: varchar('output_id', { length: ULID_LENGTH }),
}, (t) => ({
  byThread: index('ai_messages_thread_idx').on(t.orgId, t.threadId, t.createdAt),
}))

/** Every model output. Append-only at the policy level. */
export const aiOutputs = pgTable('ai_outputs', {
  ...tenant,
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  surface: varchar('surface', { length: 24 }).notNull(),
  subjectRef: varchar('subject_ref', { length: 64 }),
  templateId: varchar('template_id', { length: 96 }).notNull(),
  model: varchar('model', { length: 64 }).notNull(),
  locale: varchar('locale', { length: 2 }).notNull(),
  content: text('content').notNull(),
  stopReason: varchar('stop_reason', { length: 24 }),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  aiGenerated: boolean('ai_generated').notNull().default(true),
}, (t) => ({
  byCreated: index('ai_outputs_org_created_idx').on(t.orgId, t.createdAt),
}))

/** A write the assistant drafted and a human has not yet decided on. */
export const aiPendingActions = pgTable('ai_pending_actions', {
  ...tenant,
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  threadId: varchar('thread_id', { length: ULID_LENGTH }).notNull(),
  tool: varchar('tool', { length: 64 }).notNull(),
  method: varchar('method', { length: 8 }).notNull(),
  path: varchar('path', { length: 300 }).notNull(),
  body: jsonb('body').notNull(),
  summary: text('summary').notNull(),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  resultStatus: integer('result_status'),
  resultRef: varchar('result_ref', { length: 64 }),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
}, (t) => ({
  byThread: index('ai_pending_actions_thread_idx').on(t.orgId, t.threadId),
}))

export const automationRules = pgTable('automation_rules', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  event: varchar('event', { length: 48 }).notNull(),
  conditions: jsonb('conditions').notNull().default(sql`'[]'::jsonb`),
  action: varchar('action', { length: 16 }).notNull(),
  actionParams: jsonb('action_params').notNull().default(sql`'{}'::jsonb`),
  enabled: boolean('enabled').notNull().default(false),
}, (t) => ({
  byEvent: index('automation_rules_event_idx').on(t.orgId, t.event, t.enabled),
}))

export const automationRuns = pgTable('automation_runs', {
  ...tenant,
  ruleId: varchar('rule_id', { length: ULID_LENGTH }).notNull(),
  event: varchar('event', { length: 48 }).notNull(),
  subjectRef: varchar('subject_ref', { length: 64 }),
  action: varchar('action', { length: 16 }).notNull(),
  outcome: varchar('outcome', { length: 16 }).notNull(),
  detail: text('detail'),
}, (t) => ({
  byCreated: index('automation_runs_org_created_idx').on(t.orgId, t.createdAt),
}))

/** An advisory damage draft. Never an estimate; never money totals. */
export const damageAssessments = pgTable('damage_assessments', {
  ...tenant,
  jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
  vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
  observations: jsonb('observations').notNull(),
  draft: jsonb('draft').notNull(),
  labourMinutes: integer('labour_minutes').notNull().default(0),
  status: varchar('status', { length: 16 }).notNull().default('advisory'),
}, (t) => ({
  byJob: index('damage_assessments_job_idx').on(t.orgId, t.jobCardId),
}))

/* --------------------------------------------- platform control plane (new) */

/** The organization's business registration — its legal identity (V5-01, 0103).
 *
 *  0000 created this as a pre-workspace intake form and nothing ever read it.
 *  0103 keeps those columns and makes the table the **registration record**:
 *  one live row per organization (`garage_applications_org_key`), holding what
 *  the organization submitted about itself.
 *
 *  **Claim here, record on `organizations`.** `legalName`, `crNumber` and
 *  `vatNumber` on this row are what was *submitted*; `organizations.name`,
 *  `.crNumber` and `.vatNumber` are what the product acts on — the invoice
 *  path reads them and refuses to issue without the VAT number. The route
 *  copies a claim across only when an operator verifies the state that covers
 *  it (`legal_registration` for the CR number, `tax` for the VAT number) — the
 *  trading name is never touched, because `organizations.name` is what the
 *  business trades under and verifying a registration must not rename a
 *  tenant. So
 *  the direction of travel is one way and "which is authoritative" has an
 *  answer.
 *
 *  `orgId` is nullable for the pre-workspace rows 0000 allowed; a registration
 *  submitted from a workspace always carries one, and 0103's CHECK requires
 *  such a row to name its entity type and the moment it was submitted. */
export const garageApplications = pgTable('garage_applications', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  /** The workspace this registration belongs to. Null for a pre-workspace
   *  intake row, which the RLS policy keeps visible to the platform only. */
  orgId: varchar('org_id', { length: ULID_LENGTH }).references(
    (): AnyPgColumn => organizations.id,
    { onDelete: 'restrict' },
  ),
  /** Which industry form was answered (`ORGANIZATION_KINDS`). */
  kind: varchar('kind', { length: 16 }).notNull().default('garage'),
  /** The name on the commercial registration, which is not always the name the
   *  business trades under (`organizations.name`). Both are kept. */
  legalName: varchar('legal_name', { length: 200 }).notNull(),
  legalNameAr: varchar('legal_name_ar', { length: 200 }),
  legalEntityType: varchar('legal_entity_type', { length: 32 }),
  crNumber: varchar('cr_number', { length: 20 }),
  /** How the CR stands as the organization reported it
   *  (`REGISTRATION_STANDINGS`). Null is "it did not say", which is a
   *  different fact from `expired`. */
  crStanding: varchar('cr_standing', { length: 16 }),
  crIssuedOn: date('cr_issued_on'),
  crExpiresOn: date('cr_expires_on'),
  /** Whether VAT applies at all — separate from the number, because "not
   *  registered" and "registered but unrecorded" are different states and only
   *  the second blocks invoicing. */
  vatRequired: boolean('vat_required').notNull().default(false),
  vatNumber: varchar('vat_number', { length: 20 }),
  contactName: varchar('contact_name', { length: 200 }).notNull(),
  phone: varchar('phone', { length: 32 }).notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  city: varchar('city', { length: 120 }),
  /* The registered national address, in its parts (see `branches`). */
  addrBuildingNumber: varchar('addr_building_number', { length: 4 }),
  addrStreet: varchar('addr_street', { length: 120 }),
  addrSecondaryNumber: varchar('addr_secondary_number', { length: 4 }),
  addrDistrict: varchar('addr_district', { length: 120 }),
  addrPostalCode: varchar('addr_postal_code', { length: 5 }),
  addrShortAddress: varchar('addr_short_address', { length: 8 }),
  planRequested: varchar('plan_requested', { length: 40 }),
  /** Which version of the industry form was answered, and the answers
   *  themselves. JSON rather than columns because a form a platform operator
   *  can add a row for cannot also be a migration;
   *  `validateRegistrationAnswers` checks them against the definition. */
  formVersion: integer('form_version').notNull().default(1),
  answers: jsonb('answers').$type<Record<string, unknown>>().notNull().default({}),
  notes: text('notes'),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  reviewedBy: varchar('reviewed_by', { length: ULID_LENGTH }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  rejectionReason: text('rejection_reason'),
  submittedAt: timestamp('submitted_at', { withTimezone: true }),
  submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  version: integer('version').notNull().default(1),
})

/* ── V5-01: the registration's children, and the six verification states ── */

/** What the organization declares it does (0103).
 *
 *  One row per activity: an organization has several, and a JSON list cannot
 *  be joined, counted or constrained. `activityCode` is a key of
 *  `BUSINESS_ACTIVITIES` in the contract — unconstrained text in the database
 *  on purpose, because a CHECK naming today's codes would refuse tomorrow's,
 *  and the route refuses a code the catalogue does not list. */
export const organizationActivities = pgTable(
  'organization_activities',
  {
    ...tenant,
    applicationId: varchar('application_id', { length: ULID_LENGTH }).notNull(),
    activityCode: varchar('activity_code', { length: 48 }).notNull(),
  },
  (t) => ({
    byOrg: index('organization_activities_org_idx').on(t.orgId, t.applicationId),
    onePerRegistration: uniqueIndex('organization_activities_key')
      .on(t.applicationId, t.activityCode)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** A licence the organization holds, as it reported it (0103).
 *
 *  Recording a licence is not a claim that anybody checked it: that is the
 *  `industry_licence` verification state's business, and a person decides it.
 *  `evidenceRef` is how the copy on file is found. */
export const organizationLicences = pgTable(
  'organization_licences',
  {
    ...tenant,
    applicationId: varchar('application_id', { length: ULID_LENGTH }).notNull(),
    authority: varchar('authority', { length: 160 }).notNull(),
    licenceType: varchar('licence_type', { length: 120 }).notNull(),
    number: varchar('number', { length: 60 }).notNull(),
    issuedOn: date('issued_on'),
    expiresOn: date('expires_on'),
    standing: varchar('standing', { length: 16 }),
    evidenceRef: varchar('evidence_ref', { length: 300 }),
    /** The activity it is held for, when it is held for one. A licence nobody
     *  can tie to an activity cannot unblock one. */
    activityCode: varchar('activity_code', { length: 48 }),
  },
  (t) => ({
    byOrg: index('organization_licences_org_idx').on(t.orgId, t.applicationId),
    byExpiry: index('organization_licences_expiry_idx').on(t.orgId, t.expiresOn),
  }),
)

/** The person authorized to act for the organization (0103).
 *
 *  `adminPermissions` is what the organization says they may administer —
 *  permission module ids. Recording it does **not** grant it: a grant is a
 *  `users` row and a role, kept apart so the two can be compared rather than
 *  conflated. `identityNumber` is personal data, stored because the operator
 *  deciding `representative` has to match it to the document; the API returns
 *  only its last four characters. */
export const organizationRepresentatives = pgTable(
  'organization_representatives',
  {
    ...tenant,
    applicationId: varchar('application_id', { length: ULID_LENGTH }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    identityType: varchar('identity_type', { length: 16 }).notNull(),
    identityNumber: varchar('identity_number', { length: 40 }).notNull(),
    position: varchar('position', { length: 120 }).notNull(),
    authorization: varchar('authorization', { length: 32 }).notNull(),
    authorizationRef: varchar('authorization_ref', { length: 300 }),
    authorizationExpiresOn: date('authorization_expires_on'),
    phone: varchar('phone', { length: 32 }).notNull(),
    email: varchar('email', { length: 254 }),
    adminPermissions: jsonb('admin_permissions').$type<string[]>().notNull().default([]),
  },
  (t) => ({
    byOrg: index('organization_representatives_org_idx').on(t.orgId, t.applicationId),
    onePerRegistration: uniqueIndex('organization_representatives_key')
      .on(t.applicationId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** One of the six verification states on a registration (0103).
 *
 *  Six rows, not one status column with six values: verifying a VAT number
 *  says nothing about whether an industry licence is genuine, and a single
 *  status would make a tenant with a sound CR and a lapsed licence
 *  unrepresentable. Each row moves through `LIFECYCLES.verificationState` on
 *  its own.
 *
 *  A tenant may create its rows at `pending` (that is what submitting does)
 *  and may never decide one: 0103's `organization_verification_platform_only`
 *  trigger refuses every other write outside the platform scope, the way
 *  0036's trigger refuses a tenant moving its own `organizations.status`. */
export const organizationVerificationStates = pgTable(
  'organization_verification_states',
  {
    ...tenant,
    applicationId: varchar('application_id', { length: ULID_LENGTH }).notNull(),
    /** `VERIFICATION_STATES` — one of the six. */
    state: varchar('state', { length: 24 }).notNull(),
    /** `VERIFICATION_STATUSES`. `pending` is "nobody has looked yet", which is
     *  where every state starts and is not a judgement. */
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    reason: text('reason'),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    /** The decider's name at the moment of the decision: a user who later
     *  leaves must not take the record of their decision with them. */
    decidedByName: varchar('decided_by_name', { length: 200 }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    /** `manual` — a person decided. `gov_api` is reserved for the adapter
     *  GV-04 will add and is never written today. */
    source: varchar('source', { length: 16 }),
  },
  (t) => ({
    byOrg: index('organization_verification_states_org_idx').on(t.orgId, t.applicationId),
    queue: index('organization_verification_states_queue_idx').on(t.state, t.status),
    onePerState: uniqueIndex('organization_verification_states_key')
      .on(t.applicationId, t.state)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** The industry registration forms, as configuration (0103).
 *
 *  Platform-owned like `plans` and `saasPlans`: no tenant columns, readable by
 *  every internal scope because a screen has to render the form it is asked to
 *  fill in, writable only under the platform scope.
 *
 *  **Adding an industry is a row here.** Nothing in the server or the screen
 *  enumerates the four seeded by 0103: the screen renders whatever sections it
 *  is handed and the server validates the answers against the same definition,
 *  so the two cannot disagree about what the form asked. */
export const registrationFormDefinitions = pgTable(
  'registration_form_definitions',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    kind: varchar('kind', { length: 16 }).notNull(),
    version: integer('version').notNull().default(1),
    title: varchar('title', { length: 160 }).notNull(),
    /** `RegistrationFormSection[]`, validated by the contract on the way in
     *  and on the way out. */
    sections: jsonb('sections').$type<unknown[]>().notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    /* One active definition per kind; a new version supersedes the old one by
     * deactivating it, so a registration that recorded `formVersion` can still
     * be read against the form it answered. */
    activeKind: uniqueIndex('registration_form_definitions_active_kind_key')
      .on(t.kind)
      .where(sql`${t.isActive} = true`),
    kindVersion: uniqueIndex('registration_form_definitions_version_key').on(t.kind, t.version),
  }),
)
/* ── end V5-01 ── */

export const supplierApplications = pgTable('supplier_applications', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  company: varchar('company', { length: 200 }).notNull(),
  crNumber: varchar('cr_number', { length: 20 }),
  vatNumber: varchar('vat_number', { length: 20 }),
  contactName: varchar('contact_name', { length: 200 }).notNull(),
  phone: varchar('phone', { length: 32 }).notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  categories: jsonb('categories').$type<string[]>().notNull().default([]),
  regions: jsonb('regions').$type<string[]>().notNull().default([]),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  reviewedBy: varchar('reviewed_by', { length: ULID_LENGTH }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const subscriptionRequests = pgTable('subscription_requests', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  orgId: varchar('org_id', { length: ULID_LENGTH })
    .notNull()
    .references(() => organizations.id),
  fromPlan: varchar('from_plan', { length: 40 }).notNull(),
  toPlan: varchar('to_plan', { length: 40 }).notNull(),
  direction: varchar('direction', { length: 16 }).notNull(),
  reason: text('reason'),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  requestedBy: varchar('requested_by', { length: ULID_LENGTH }),
  reviewedBy: varchar('reviewed_by', { length: ULID_LENGTH }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  effectiveAt: timestamp('effective_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

/** The plan catalogue (0088) — a platform product, so no tenant columns.
 *
 *  Ships empty. `maxUsers`, `maxBranches` and `monthlyPriceHalalas` are
 *  nullable and NULL means *unknown*, not unlimited and not free: what a plan
 *  costs and how many seats it carries are product facts, and neither the
 *  migration nor this file invents them. `scripts/seed.ts` inserts the two
 *  codes the seed's own organizations already use.
 *
 *  `code` is what `organizations.plan` stores, unique among rows that are not
 *  soft-deleted. Reads are open to every internal scope, because the
 *  subscription screen has to name the plan its org is on; writes are
 *  platform-only, and the customer-portal and supplier scopes read nothing. */
/** Per-tenant feature toggles (0089) — one row per (organization, key).
 *
 *  Nothing reads this yet. It is the store a toggle needs, not the gate:
 *  wiring a key into the sidebar or a route handler is a change to that
 *  sidebar and that handler.
 *
 *  `enabled` has no default on purpose. A row always states its value, so an
 *  absent row means *not configured* rather than on or off, and a reader falls
 *  through to the behaviour the feature already has. A `DEFAULT true` would
 *  make a missing row silently grant the feature, which is backwards for a
 *  column whose job is to withhold one.
 *
 *  `featureKey` is unconstrained text by design: the six headline keys
 *  (`aiChatbot`, `predictiveMaintenance`, `partsMarketplace`, `videoEstimates`,
 *  `barcodeScanner`, `customerPortal`) are not the whole set — workflow,
 *  payment-gateway and integration preferences live here too — so a CHECK
 *  naming six would refuse the seventh. 0089 does check that the key is
 *  trimmed and non-empty, since it is looked up by exact string.
 *
 *  `source` is `plan` (the org's `saasPlans` row implies it) or `override`
 *  (set for this organization specifically), so a resolver can tell an
 *  inherited default from a deliberate exception.
 *
 *  `branchId` stays null: a flag belongs to the organization, and the standard
 *  `r_branch` policy admits a null branch, so a branch-scoped principal can
 *  still read what their garage has. */
export const featureFlags = pgTable(
  'feature_flags',
  {
    ...tenant,
    featureKey: varchar('feature_key', { length: 64 }).notNull(),
    enabled: boolean('enabled').notNull(),
    source: varchar('source', { length: 16 }).notNull(),
    /** Per-feature settings, e.g. which external catalogues a marketplace
     *  lookup should query. Null when the key needs none. */
    config: jsonb('config').$type<Record<string, unknown> | null>(),
  },
  (t) => ({
    keyPerOrg: uniqueIndex('feature_flags_org_key_idx')
      .on(t.orgId, t.featureKey)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('feature_flags_org_idx').on(t.orgId, t.branchId),
  }),
)

export const saasPlans = pgTable(
    'saas_plans',
    {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    code: varchar('code', { length: 40 }).notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    nameAr: varchar('name_ar', { length: 120 }),
    description: text('description'),
    descriptionAr: text('description_ar'),
    /** Seats included. NULL = not stated; 0088's CHECK refuses a zero. */
    maxUsers: integer('max_users'),
    maxBranches: integer('max_branches'),
    /** Minor units, like every other money column here. NULL = unpriced. */
    monthlyPriceHalalas: money('monthly_price_halalas'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    version: integer('version').notNull().default(1),
  },
  (t) => ({
    /* Active plan codes are unique; a retired plan's code can be reissued. */
    codeActive: uniqueIndex('saas_plans_code_key')
      .on(t.code)
      .where(sql`${t.deletedAt} is null`),
  }),
)

export const supportTickets = pgTable('support_tickets', {
  ...tenant,
  subject: varchar('subject', { length: 300 }).notNull(),
  body: text('body'),
  priority: varchar('priority', { length: 16 }).notNull().default('low'),
  status: varchar('status', { length: 16 }).notNull().default('open'),
  assignedTo: varchar('assigned_to', { length: ULID_LENGTH }),
  thread: jsonb('thread').$type<unknown[]>().notNull().default([]),
})

export const systemHealth = pgTable('system_health', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  ts: timestamp('ts', { withTimezone: true }).notNull().defaultNow(),
  uptimePct: doublePrecision('uptime_pct'),
  queueDepth: integer('queue_depth'),
  errorRatePct: doublePrecision('error_rate_pct'),
  dbSizeGb: doublePrecision('db_size_gb'),
  activeSessions: integer('active_sessions'),
  notes: text('notes'),
})

export const otpChallenges = pgTable(
  'otp_challenges',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    channel: varchar('channel', { length: 8 }).notNull(),
    destination: varchar('destination', { length: 254 }).notNull(),
    /** Hashed. A plaintext OTP column is a credential at rest. */
    codeHash: text('code_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    attempts: integer('attempts').notNull().default(0),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    /** What a bound challenge proves, and about which record (0034, DEF-004).
     *  Both NULL for login, reset and invite rows; both set, and only set, on
     *  `channel = 'approval'` rows — two CHECKs hold that. Not in the
     *  application role's column UPDATE grant, so a binding cannot be moved. */
    purpose: varchar('purpose', { length: 32 }),
    subjectId: varchar('subject_id', { length: ULID_LENGTH }),
  },
  (t) => ({ byDestination: index('otp_destination_idx').on(t.destination, t.createdAt) }),
)

/* ------------------------------------------- external integrations (H.5) */

/** A card payment taken through a gateway (`integrations/payments.ts`), from
 *  the moment a checkout is opened until it is captured, failed or refunded.
 *
 *  The row exists *before* any money moves so that a webhook or a browser
 *  callback always has something to reconcile against, and so a capture is an
 *  idempotent state transition on a locked row rather than an insert that a
 *  retried webhook could repeat. `payment_id` is the `payments` row the capture
 *  produced — the same row a counter payment produces, posted to the ledger by
 *  the same function. */
export const gatewayPayments = pgTable(
  'gateway_payments',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    /** `moyasar` · `mock`. */
    provider: varchar('provider', { length: 24 }).notNull(),
    /** `hosted` (the gateway's own payment page) · `token` (a card tokenised in
     *  the browser by the gateway's JS; the number never reaches this API). */
    mode: varchar('mode', { length: 16 }).notNull(),
    /** The gateway's id for the checkout it opened — a Moyasar invoice id for
     *  `hosted`, a Moyasar payment id for `token`. */
    providerRef: varchar('provider_ref', { length: 80 }),
    /** The gateway's id for the settled payment. Refunds target this. */
    providerPaymentId: varchar('provider_payment_id', { length: 80 }),
    amountHalalas: money('amount_halalas').notNull(),
    currency: varchar('currency', { length: 3 }).notNull(),
    /** `initiated` · `paid` · `failed` · `partially_refunded` · `refunded`. */
    status: varchar('status', { length: 20 }).notNull().default('initiated'),
    refundedHalalas: money('refunded_halalas').notNull().default(0),
    redirectUrl: text('redirect_url'),
    paymentId: varchar('payment_id', { length: ULID_LENGTH }),
    capturedAt: timestamp('captured_at', { withTimezone: true }),
    failureReason: text('failure_reason'),
    mock: boolean('mock').notNull().default(false),
  },
  (t) => ({
    byInvoice: index('gateway_payments_invoice_idx').on(t.orgId, t.invoiceId),
    byRef: uniqueIndex('gateway_payments_provider_ref_idx').on(t.provider, t.providerRef),
  }),
)

/** A refund of a gateway card payment against an issued credit note
 *  (`POST /credit-notes/:id/card-refund`). The row is written `processing`
 *  *before* the gateway is called, so a crash between the two leaves a row
 *  that says a refund may be in flight — never one that says it did or did not
 *  happen. `refunded` once the gateway confirms; `credit_note_refund_id` once
 *  the credit-note refund is recorded and posted. `failed` means the gateway
 *  refused, nothing left the account, and the same key may retry. */
export const gatewayRefunds = pgTable(
  'gateway_refunds',
  {
    ...tenant,
    gatewayPaymentId: varchar('gateway_payment_id', { length: ULID_LENGTH }).notNull(),
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH }).notNull(),
    /** The request's `Idempotency-Key`: one gateway refund per key. */
    idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    /** `processing` · `refunded` · `failed`. */
    status: varchar('status', { length: 16 }).notNull().default('processing'),
    providerRefundRef: varchar('provider_refund_ref', { length: 80 }),
    creditNoteRefundId: varchar('credit_note_refund_id', { length: ULID_LENGTH }),
    failureReason: text('failure_reason'),
    mock: boolean('mock').notNull().default(false),
  },
  (t) => ({
    perKey: uniqueIndex('gateway_refunds_org_key_idx').on(t.orgId, t.idempotencyKey),
    byPayment: index('gateway_refunds_payment_idx').on(t.orgId, t.gatewayPaymentId),
    byNote: index('gateway_refunds_note_idx').on(t.orgId, t.creditNoteId),
  }),
)

/** Every provider webhook delivery this API accepted, keyed by the provider's
 *  own event id. The unique index is the idempotency: a redelivered event
 *  collides and is acknowledged without being processed twice.
 *
 *  Not tenant-owned. A webhook arrives before anything knows which tenant it
 *  belongs to; the handler resolves that from the verified payload and does
 *  the tenant work under `withTenant`. Nothing here is business data. */
export const webhookEvents = pgTable(
  'webhook_events',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    provider: varchar('provider', { length: 24 }).notNull(),
    eventId: varchar('event_id', { length: 160 }).notNull(),
    eventType: varchar('event_type', { length: 60 }).notNull(),
    /** `processed` · `ignored` · `failed`. */
    outcome: varchar('outcome', { length: 16 }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ unique: uniqueIndex('webhook_events_provider_event_idx').on(t.provider, t.eventId) }),
)

/** One outbound SMS / WhatsApp / email, from reservation to delivery report.
 *
 *  Doubles as the per-number rate limiter: the count of rows for a recipient
 *  in the last hour is the budget check. The number itself is not stored —
 *  `recipient_hash` is a SHA-256 of the normalised address, enough to count
 *  and to match a delivery report, and `recipient_masked` is what a human
 *  reading the table sees.
 *
 *  Not tenant-owned, like `otp_challenges`: a sign-in code goes out before
 *  there is a tenant, so the table carries no tenant column at all. A
 *  campaign's messages are attributed through `campaign_id`, which is only
 *  ever read after the campaign itself was resolved under RLS.
 *
 *  **That last sentence is an invariant this table cannot enforce.** With no
 *  org_id there is no policy to fall back on, and `scripts/migrate.ts` grants
 *  the application role blanket SELECT, so a query keyed on `campaign_id`,
 *  `recipient_masked` or `purpose` that has *not* already resolved the campaign
 *  under RLS reads every tenant's rows and the database will not object. The
 *  campaign lookup is the fence — see `GET /crm/campaigns/:id/deliveries` in
 *  `routes/messaging.ts`, which does it in that order on purpose. Note also
 *  that a campaign row's tenant *is* known when the row is written
 *  (`integrations/messaging.ts` passes the caller's `campaignId`), so the
 *  "before there is a tenant" reasoning above covers the sign-in and receipt
 *  rows, not these. */
export const messageDeliveries = pgTable(
  'message_deliveries',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    /** `sms` · `whatsapp` · `email`. */
    channel: varchar('channel', { length: 12 }).notNull(),
    /** `otp` · `approval` · `campaign` · `invite` · `reset` · `receipt`. */
    purpose: varchar('purpose', { length: 24 }).notNull(),
    recipientHash: varchar('recipient_hash', { length: 64 }).notNull(),
    recipientMasked: varchar('recipient_masked', { length: 64 }).notNull(),
    provider: varchar('provider', { length: 24 }).notNull(),
    providerMessageId: varchar('provider_message_id', { length: 120 }),
    /** `queued` · `sent` · `delivered` · `failed`. */
    status: varchar('status', { length: 16 }).notNull().default('queued'),
    campaignId: varchar('campaign_id', { length: ULID_LENGTH }),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  },
  (t) => ({
    byRecipient: index('message_deliveries_recipient_idx').on(t.recipientHash, t.createdAt),
    byProviderId: uniqueIndex('message_deliveries_provider_msg_idx').on(t.provider, t.providerMessageId),
  }),
)

/** A user's TOTP enrolment and recovery codes. The shared secret is sealed
 *  (`security/secretbox.ts`) because the server must read it back to compute
 *  a code; the recovery codes are only ever compared, so they are hashed. */
export const userMfa = pgTable(
  'user_mfa',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    totpSecretSealed: text('totp_secret_sealed'),
    /** Null while an enrolment is pending its first code. 2FA is enforced at
     *  sign-in only once this is set. */
    totpConfirmedAt: timestamp('totp_confirmed_at', { withTimezone: true }),
    /** The last 30-second step a code was accepted for; a code for this step
     *  or an earlier one is refused, so an observed code cannot be replayed. */
    lastUsedStep: bigint('last_used_step', { mode: 'number' }),
    recoveryCodeHashes: jsonb('recovery_code_hashes').$type<string[]>().notNull().default([]),
  },
  (t) => ({ perUser: uniqueIndex('user_mfa_org_user_idx').on(t.orgId, t.userId) }),
)

/** Registered passkeys / security keys (WebAuthn). */
export const webauthnCredentials = pgTable(
  'webauthn_credentials',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    /** base64url, as the authenticator reports it. Globally unique: one
     *  authenticator credential belongs to one account. */
    credentialId: text('credential_id').notNull(),
    /** base64url COSE public key. */
    publicKey: text('public_key').notNull(),
    counter: bigint('counter', { mode: 'number' }).notNull().default(0),
    transports: jsonb('transports').$type<string[]>().notNull().default([]),
    deviceType: varchar('device_type', { length: 16 }),
    backedUp: boolean('backed_up').notNull().default(false),
    name: varchar('name', { length: 80 }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  },
  (t) => ({
    byCredential: uniqueIndex('webauthn_credentials_credential_idx').on(t.credentialId),
    byUser: index('webauthn_credentials_user_idx').on(t.orgId, t.userId),
  }),
)

/** Short-lived, single-use challenges for flows that start before a session
 *  exists — a WebAuthn ceremony, an OIDC authorization request. Auth plane
 *  only (`auth/context.ts`), like `otp_challenges`; not tenant-owned. */
export const authChallenges = pgTable(
  'auth_challenges',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    /** `webauthn_register` · `webauthn_login` · `sso`. */
    purpose: varchar('purpose', { length: 24 }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }),
    /** The WebAuthn challenge, or a SHA-256 of the OIDC `state`. */
    challenge: text('challenge').notNull(),
    /** Flow data: for SSO the organization the state was issued for (fixed
     *  server-side at start), the nonce and the PKCE verifier; for a WebAuthn
     *  registration the organization of the registering user. */
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ byChallenge: index('auth_challenges_challenge_idx').on(t.purpose, t.challenge) }),
)

/** An organization's own OIDC identity provider — one per organization. The
 *  client secret is sealed. `allowed_domains`, when non-empty, is an extra
 *  gate on the verified email's domain. */
export const orgIdentityProviders = pgTable(
  'org_identity_providers',
  {
    ...tenant,
    issuer: varchar('issuer', { length: 300 }).notNull(),
    clientId: varchar('client_id', { length: 200 }).notNull(),
    clientSecretSealed: text('client_secret_sealed'),
    allowedDomains: jsonb('allowed_domains').$type<string[]>().notNull().default([]),
    scopes: varchar('scopes', { length: 200 }).notNull().default('openid email profile'),
    enabled: boolean('enabled').notNull().default(true),
  },
  (t) => ({ perOrg: uniqueIndex('org_identity_providers_org_idx').on(t.orgId) }),
)

/** A user's link to an external identity (`issuer` + `sub`). After the first
 *  SSO sign-in matches a user by verified email, later ones match by this. */
export const userIdentities = pgTable(
  'user_identities',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    issuer: varchar('issuer', { length: 300 }).notNull(),
    subject: varchar('subject', { length: 255 }).notNull(),
  },
  (t) => ({ bySubject: uniqueIndex('user_identities_org_subject_idx').on(t.orgId, t.issuer, t.subject) }),
)

/** Failed sign-in counters shared by every API instance (migration 0033).
 *
 *  Pre-tenant by nature, so no `org_id`; FORCE RLS with a platform-scope-only
 *  policy confines every read and write to the auth plane
 *  (`src/auth/context.ts`). `kind` is
 *  `account` (keyed on the normalised email string, never the user id, so a
 *  lockout does not enumerate accounts) or `ip`. `subject_hash` is
 *  `sha256(kind:value)` — no raw address at rest. See `LoginThrottle` in
 *  `src/auth/service.ts`. */
export const loginThrottle = pgTable(
  'login_throttle',
  {
    kind: varchar('kind', { length: 8 }).notNull(),
    subjectHash: varchar('subject_hash', { length: 64 }).notNull(),
    failures: integer('failures').notNull().default(0),
    windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull().defaultNow(),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.kind, t.subjectHash] }),
    byUpdated: index('login_throttle_updated_idx').on(t.updatedAt),
  }),
)

/* ---------------------------------------------------------------- approval */

/** One per customer-approval session.
 *
 *  The customer reaches the approval page through a single-use link — a URL
 *  that contains an opaque, hashed bearer token. The link is bound at issuance
 *  to a specific estimate `version` so a re-issued revision cannot be approved
 *  on a stale token; it expires (24h default); and it dies the moment a `/sign`
 *  call consumes it. Subsequent reads of a used token are 410, not "still
 *  good".
 *
 *  Like `otp_challenges`, the plaintext token is never written: only its SHA-256
 *  digest. The plaintext is returned once at issuance, lives in the customer's
 *  SMS/email, and is gone. */
export const approvalLinks = pgTable(
  'approval_links',
  {
    ...tenant,
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    /** The estimate `version` locked at issue time. The public route refuses a
     *  sign against an estimate whose `version` has moved past this — the
     *  advisor must re-issue. */
    estimateVersion: integer('estimate_version').notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    /** SHA-256 of the opaque token. The plaintext lives only in the issuance
     *  response and the customer's inbox. */
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** Null until a `/sign` call succeeds. Stamped with the action that closed
     *  the link — `approve`, `reject`, `request_changes`. */
    usedAt: timestamp('used_at', { withTimezone: true }),
    consumedByAction: varchar('consumed_by_action', { length: 24 }),
    /** Most recent reminder SMS sent (24h link, 8h cadence, capped at 2). */
    lastReminderAt: timestamp('last_reminder_at', { withTimezone: true }),
    reminderCount: integer('reminder_count').notNull().default(0),
    /** The OTP challenge that proved the link belonged to the customer. Bound
     *  here so a `/sign` cannot reuse a challenge issued against a different
     *  estimate. */
    signatureChallengeId: varchar('signature_challenge_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    tokenPerOrg: uniqueIndex('approval_links_token_idx').on(t.orgId, t.tokenHash),
    byEstimate: index('approval_links_estimate_idx').on(t.orgId, t.estimateId, t.usedAt),
    /** Partial index — the reminder worker only scans active rows. */
    activeByExpiresAt: index('approval_links_active_idx')
      .on(t.expiresAt)
      .where(sql`used_at IS NULL`),
  }),
)

/** The evidence a customer-side approval leaves behind. Append-only; the
 *  trigger from 0011 applies so it cannot be edited after capture.
 *
 *  Both the drawn SVG path and the typed full-name surface use the same row —
 *  one of `signatureSvgPath` / `fullName` is set, `signatureShape` says which.
 *  The audit log carries a digest of the path and the originating IP/user-agent;
 *  the row itself holds the artifact for replay. */
export const approvalEvidence = pgTable(
  'approval_evidence',
  {
    ...tenant,
    approvalLinkId: varchar('approval_link_id', { length: ULID_LENGTH }).notNull(),
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    estimateVersion: integer('estimate_version').notNull(),
    /** `'drawn'` — `signatureSvgPath` carries the path. `'typed'` —
     *  `fullName` carries the customer's name and `consent: true` was ticked. */
    signatureShape: varchar('signature_shape', { length: 16 }).notNull(),
    signatureSvgPath: text('signature_svg_path'),
    fullName: varchar('full_name', { length: 200 }),
    /** `'approve'` · `'reject'` · `'request_changes'`. */
    action: varchar('action', { length: 24 }).notNull(),
    acceptedLineIds: jsonb('accepted_line_ids').$type<string[] | null>(),
    reason: text('reason'),
    ip: varchar('ip', { length: 64 }),
    userAgent: text('user_agent'),
    /** Idempotency: the OTP challenge that authorised the sign. */
    challengeId: varchar('challenge_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byLink: index('approval_evidence_link_idx').on(t.orgId, t.approvalLinkId),
    byEstimate: index('approval_evidence_estimate_idx').on(t.orgId, t.estimateId),
  }),
)

/* ------------------------------------------------------- audit & idempotency */

/** Append-only. A trigger refuses UPDATE and DELETE, so an application user
 *  cannot edit history even holding the application role. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    orgId: varchar('org_id', { length: ULID_LENGTH }),
    branchId: varchar('branch_id', { length: ULID_LENGTH }),
    actorId: varchar('actor_id', { length: ULID_LENGTH }),
    actorRole: varchar('actor_role', { length: 32 }),
    action: varchar('action', { length: 40 }).notNull(),
    entity: varchar('entity', { length: 64 }).notNull(),
    entityId: varchar('entity_id', { length: 64 }),
    before: jsonb('before'),
    after: jsonb('after'),
    reason: text('reason'),
    /** `api` · `seed` · `job` · `import` — how the change arrived. */
    source: varchar('source', { length: 24 }).notNull().default('api'),
    requestId: varchar('request_id', { length: 64 }),
    ip: varchar('ip', { length: 64 }),
    userAgent: text('user_agent'),
    /** The operator who actually performed the act, when it was performed
     *  while impersonating (OC-07). Null otherwise — which is every row
     *  written outside an impersonation, so `impersonator_id IS NOT NULL` is
     *  exactly the set of acts support took wearing somebody else's identity.
     *
     *  `actorId` keeps its meaning: the identity the act was attributed to.
     *  Both halves are needed, and overwriting either would lose a question
     *  the log is asked — "what did this user's account do" and "what did this
     *  operator do" are not the same review. */
    impersonatorId: varchar('impersonator_id', { length: ULID_LENGTH }),
    impersonatorRole: varchar('impersonator_role', { length: 32 }),
    /** The `impersonation_sessions` row, so a reviewer goes from one audited
     *  act to the reason the whole session was authorised under. Not a foreign
     *  key: `audit_log` references nothing by design — a log whose insert can
     *  fail on another table's state is a log that stops recording. */
    impersonationId: varchar('impersonation_id', { length: ULID_LENGTH }),
    ts: timestamp('ts', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byEntity: index('audit_entity_idx').on(t.orgId, t.entity, t.entityId),
    byTs: index('audit_ts_idx').on(t.orgId, t.ts),
    /* OC-07: "everything support did while acting as somebody". Partial, so it
     * costs nothing on the ordinary rows. */
    byImpersonator: index('audit_impersonator_idx')
      .on(t.impersonatorId, t.ts)
      .where(sql`impersonator_id IS NOT NULL`),
  }),
)

/** A replayed `Idempotency-Key` returns the stored response and creates no
 *  second business effect. */
export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    orgId: varchar('org_id', { length: ULID_LENGTH }).notNull(),
    key: varchar('key', { length: 128 }).notNull(),
    endpoint: varchar('endpoint', { length: 160 }).notNull(),
    /** Digest of the request body: the same key with a different body is a bug
     *  on the caller's side, and is refused rather than silently replayed. */
    requestHash: varchar('request_hash', { length: 64 }).notNull(),
    responseStatus: integer('response_status').notNull(),
    responseBody: jsonb('response_body'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    unique: uniqueIndex('idempotency_org_key_idx').on(t.orgId, t.key, t.endpoint),
  }),
)

/** Per-organization document numbering and the invoice hash-chain head
 *  (`drizzle/0029_document_sequences.sql`, `src/db/document-sequences.ts`).
 *
 *  One row per (org, document type, period): `last_value` is the last number
 *  handed out, advanced by an upsert in the same transaction as the document
 *  insert so the row lock serializes concurrent allocators. `period` is the
 *  UTC year for the yearly formats (INV/RCP/JE) and 0 for the ones that never
 *  reset. The `INV-CHAIN` row carries `chain_hash`, the org's last issued
 *  invoice hash.
 *
 *  Deliberately not a universal-column tenant table — no id, no `branch_id`,
 *  no version, no soft delete, not in `TENANT_TABLES`, not in the registry. It
 *  is a counter, and it is org-wide on purpose: RLS here is org isolation plus
 *  the self-scope deny, with no branch narrowing, because a branch-narrowed
 *  count was what made two branches issue the same code. Triggers refuse a
 *  decrement, a cleared chain head, and any delete. Not money: a plain
 *  `bigint`, not the halala helper. */
export const documentSequences = pgTable(
  'document_sequences',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    docType: varchar('doc_type', { length: 16 }).notNull(),
    period: integer('period').notNull(),
    lastValue: bigint('last_value', { mode: 'number' }).notNull(),
    chainHash: varchar('chain_hash', { length: 64 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ name: 'document_sequences_pk', columns: [t.orgId, t.docType, t.period] }),
  }),
)

/* ------------------------------------------------------------- ZATCA (0047) */

/** An EGS unit — the solution instance ZATCA issued a CSID to. One live unit
 *  per org. The private key and the CSID secrets are stored only as sealed
 *  ciphertext (`src/zatca/keys.ts`); never select them into a response. */
export const zatcaEgsUnits = pgTable(
  'zatca_egs_units',
  {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  orgId: varchar('org_id', { length: ULID_LENGTH })
    .notNull()
    .references(() => organizations.id, { onDelete: 'restrict' }),
  status: varchar('status', { length: 20 }).notNull(),
  environment: varchar('environment', { length: 12 }).notNull(),
  commonName: varchar('common_name', { length: 200 }).notNull(),
  egsSerial: varchar('egs_serial', { length: 200 }).notNull(),
  invoiceType: varchar('invoice_type', { length: 4 }).notNull(),
  sellerName: varchar('seller_name', { length: 200 }).notNull(),
  vatNumber: varchar('vat_number', { length: 15 }).notNull(),
  crNumber: varchar('cr_number', { length: 20 }).notNull(),
  street: varchar('street', { length: 200 }).notNull(),
  buildingNumber: varchar('building_number', { length: 4 }).notNull(),
  district: varchar('district', { length: 120 }).notNull(),
  city: varchar('city', { length: 120 }).notNull(),
  postalCode: varchar('postal_code', { length: 5 }).notNull(),
  additionalNumber: varchar('additional_number', { length: 4 }),
  privateKeySealed: text('private_key_sealed').notNull(),
  csr: text('csr').notNull(),
  complianceRequestId: varchar('compliance_request_id', { length: 64 }),
  complianceToken: text('compliance_token'),
  complianceSecretSealed: text('compliance_secret_sealed'),
  complianceChecks: jsonb('compliance_checks'),
  productionToken: text('production_token'),
  productionSecretSealed: text('production_secret_sealed'),
  certificate: text('certificate'),
  certificateExpiresAt: timestamp('certificate_expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: varchar('created_by', { length: ULID_LENGTH }),
  updatedBy: varchar('updated_by', { length: ULID_LENGTH }),
  version: integer('version').notNull().default(1),
  },
  (t) => ({
    oneLive: uniqueIndex('zatca_egs_units_one_live_idx').on(t.orgId).where(sql`${t.status} <> 'revoked'`),
  }),
)

/** The durable clearance/reporting queue: one row per signed document. */
export const zatcaSubmissions = pgTable(
  'zatca_submissions',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    documentType: varchar('document_type', { length: 12 }).notNull(),
    documentId: varchar('document_id', { length: ULID_LENGTH }).notNull(),
    /** The unit that signed the document; it is submitted under that CSID. */
    egsUnitId: varchar('egs_unit_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => zatcaEgsUnits.id, { onDelete: 'restrict' }),
    mode: varchar('mode', { length: 10 }).notNull(),
    status: varchar('status', { length: 10 }).notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).notNull().defaultNow(),
    deadlineAt: timestamp('deadline_at', { withTimezone: true }).notNull(),
    lastHttpStatus: integer('last_http_status'),
    lastError: text('last_error'),
    response: jsonb('response'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byDocument: uniqueIndex('zatca_submissions_document_idx').on(t.orgId, t.documentType, t.documentId),
    due: index('zatca_submissions_due_idx').on(t.orgId, t.nextAttemptAt).where(sql`${t.status} = 'pending'`),
    recent: index('zatca_submissions_recent_idx').on(t.orgId, t.createdAt),
  }),
)

/* ------------------------------------------------------------------ relations */

export const organizationRelations = relations(organizations, ({ many }) => ({
  branches: many(branches),
  users: many(users),
}))

export const invoiceRelations = relations(invoices, ({ many }) => ({
  lines: many(invoiceLines),
  payments: many(payments),
}))

export const estimateRelations = relations(estimates, ({ many }) => ({
  lines: many(estimateLines),
  approvalLinks: many(approvalLinks),
}))

export const approvalLinkRelations = relations(approvalLinks, ({ many }) => ({
  evidence: many(approvalEvidence),
}))

export const approvalEvidenceRelations = relations(approvalEvidence, ({ one }) => ({
  link: one(approvalLinks, {
    fields: [approvalEvidence.approvalLinkId],
    references: [approvalLinks.id],
  }),
}))

export const requisitionRelations = relations(requisitions, ({ many }) => ({
  lines: many(requisitionLines),
}))

export const purchaseOrderRelations = relations(purchaseOrders, ({ many }) => ({
  lines: many(purchaseOrderLines),
}))

export const customerRelations = relations(customers, ({ many }) => ({
  vehicles: many(vehicles),
}))

/** Every tenant-owned table, in the order RLS is applied to them. Kept beside
 *  the definitions so a new table cannot be added without deciding whether it
 *  is tenant-owned — the migration that applies RLS reads this list. */
export const TENANT_TABLES = [
  'branches',
  'users',
  'user_sessions',
  'fleets',
  'customers',
  'vehicles',
  'services',
  'job_cards',
  'appointments',
  'estimates',
  'estimate_lines',
  'invoices',
  'invoice_lines',
  'payments',
  'receipts',
  'credit_notes',
  'credit_note_lines',
  'credit_note_refunds',
  'parts',
  'inventory_movements',
  'suppliers',
  'requisitions',
  'requisition_lines',
  'purchase_orders',
  'purchase_order_lines',
  'technicians',
  'departments',
  'leads',
  'opportunities',
  'campaigns',
  'segments',
  'crm_tasks',
  'public_leads',
  'customer_feedback',
  'chart_of_accounts',
  'account_groups',
  'journal_entries',
  'expenses',
  'bank_statements',
  'saved_reports',
  'insurance_policies',
  'insurance_claims',
  'loan_contracts',
  'loan_repayments',
  'obd_devices',
  'obd_dtc_readings',
  'dtc_codes',
  'oem_tools',
  'integrations',
  'kb_procedures',
  'approval_lines',
  'diag_stages',
  'diag_findings',
  'diag_parts',
  'diag_labour',
  'diag_copies',
  'ai_agents',
  'conversations',
  'support_tickets',
  /* ── BLK-013 pack S: accounts payable & refunds ── */
  'supplier_bills',
  'supplier_bill_payments',
  /* ── end pack S ── */
  'ai_org_settings',
  'ai_prompt_templates',
  'ai_threads',
  'ai_messages',
  'ai_outputs',
  'ai_pending_actions',
  'automation_rules',
  'automation_runs',
  'damage_assessments',
  /* ── NS7 insurance cases ── */
  'insurance_incidents',
  'insurance_incident_parties',
  'insurance_case_events',
  'insurance_repair_authorizations',
  'insurance_claim_supplements',
  'insurance_providers',
  /* ── repair authorization workspace ── */
  'repair_cases',
  'repair_case_lines',
  'repair_case_photos',
  'repair_case_decisions',
  /* ── OC-04: per-tenant feature flags ── */
  'tenant_feature_flags',
] as const

/** Tables whose rows narrow further under the `own` / `assigned` / `self`
 *  scopes, and the column that decides ownership. */
export const OWNED_TABLES: Readonly<Record<string, string>> = {
  job_cards: 'assigned_tech_id',
  appointments: 'technician_id',
  crm_tasks: 'created_by',
  user_sessions: 'user_id',
}

// ── BLK-013 wave 2 · pack AH1 ──

/** Saved payment methods (customer app wallet) — the payment provider's opaque
 *  token reference only. No PAN, CVV, expiry or cardholder name has a column;
 *  `drizzle/0045_customer_app.sql` CHECKs every free-text column against a 12+
 *  digit run. `brand`/`last4` are as the tokeniser reported them. Readable only
 *  under the `self` scope (`r_holder_only`): staff never see a token reference. */
export const paymentTokens = pgTable(
  'payment_tokens',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    provider: varchar('provider', { length: 40 }).notNull(),
    tokenRef: varchar('token_ref', { length: 200 }).notNull(),
    brand: varchar('brand', { length: 24 }),
    last4: varchar('last4', { length: 4 }),
    label: varchar('label', { length: 60 }),
    /** `active` · `removed`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    /** True when the reference came from the mock tokeniser. */
    mock: boolean('mock').notNull().default(false),
    removedAt: timestamp('removed_at', { withTimezone: true }),
  },
  (t) => ({
    refPerOrg: uniqueIndex('payment_tokens_org_ref_idx').on(t.orgId, t.provider, t.tokenRef),
    byCustomer: index('payment_tokens_customer_idx').on(t.orgId, t.customerId, t.status),
  }),
)

/** The customer's in-app inbox — separate from the staff `notifications` feed
 *  (see `drizzle/0045_customer_app.sql` for why). `r_self` narrows a customer
 *  to their own rows. Push is not implemented; the seam is
 *  `src/notifications/customer-inbox.ts`. */
export const customerNotifications = pgTable(
  'customer_notifications',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    /** `service` · `estimate` · `invoice` · `appointment` · `message`. */
    category: varchar('category', { length: 16 }).notNull().default('message'),
    title: varchar('title', { length: 200 }).notNull(),
    body: text('body').notNull(),
    link: varchar('link', { length: 300 }),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => ({
    inbox: index('customer_notifications_inbox_idx').on(t.orgId, t.customerId, t.readAt, t.createdAt),
  }),
)

/** What a customer may be told, and how (MM-08). One row per customer ×
 * channel × event; the row is the preference, and its absence means the
 * event's default — which is on for everything except marketing.
 *
 *  **Marketing cannot be enabled here without a consent grant.** The
 *  `customer_notification_preferences_guard` trigger in
 *  `drizzle/0088_customer_notification_preferences.sql` refuses any INSERT or
 *  UPDATE that makes a marketing row `enabled` unless the newest
 *  `marketing_consent_records` row for that customer and channel is a grant, so
 *  the opt-in and its evidence are written in one transaction and neither can
 *  exist alone. `r_self` narrows a customer to their own rows. */
export const customerNotificationPreferences = pgTable(
  'customer_notification_preferences',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    /** `email` · `sms` · `whatsapp`. */
    channel: varchar('channel', { length: 16 }).notNull(),
    /** `service` · `estimate` · `invoice` · `appointment` · `message` ·
     *  `marketing` — the customer inbox's categories plus marketing. */
    event: varchar('event', { length: 24 }).notNull(),
    enabled: boolean('enabled').notNull(),
  },
  (t) => ({
    scope: uniqueIndex('customer_notification_preferences_scope_idx').on(
      t.orgId,
      t.customerId,
      t.channel,
      t.event,
    ),
    byChannelEvent: index('customer_notification_preferences_org_idx').on(t.orgId, t.channel, t.event, t.enabled),
  }),
)

/** Every marketing-consent decision a customer has made, and the PDPL evidence
 *  for it (MM-08). Append-only in the database — statement-level triggers refuse
 *  UPDATE, DELETE and TRUNCATE — because a consent that can be edited evidences
 *  nothing. `policyVersion` is the notice wording the decision was taken
 *  against, and `locale` the language it was read in, so a record answers
 *  "consent to which text, in which language", not only "consent, at some
 *  point". `r_self` narrows a customer to their own history. */
export const marketingConsentRecords = pgTable(
  'marketing_consent_records',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    /** `email` · `sms` · `whatsapp`. */
    channel: varchar('channel', { length: 16 }).notNull(),
    /** `granted` · `withdrawn`. */
    decision: varchar('decision', { length: 16 }).notNull(),
    policyVersion: varchar('policy_version', { length: 16 }).notNull(),
    /** `ar` · `en`. */
    locale: varchar('locale', { length: 8 }).notNull(),
    /** `portal_toggle` — where the decision was taken. */
    source: varchar('source', { length: 24 }).notNull().default('portal_toggle'),
  },
  (t) => ({
    latest: index('marketing_consent_records_latest_idx').on(t.orgId, t.customerId, t.channel, t.createdAt),
  }),
)

/** Restore-drill results (`docs/BACKUP_RESTORE.md` §4 step 9). Append-only:
 *  statement-level triggers refuse UPDATE, DELETE and TRUNCATE. */
export const backupDrillResults = pgTable(
  'backup_drill_results',
  {
    ...tenant,
    drilledAt: timestamp('drilled_at', { withTimezone: true }).notNull(),
    performedBy: varchar('performed_by', { length: ULID_LENGTH }).notNull(),
    performedByName: varchar('performed_by_name', { length: 200 }),
    backupLabel: varchar('backup_label', { length: 120 }).notNull(),
    restoreTarget: varchar('restore_target', { length: 200 }).notNull(),
    durationSeconds: integer('duration_seconds').notNull(),
    rowsVerified: bigint('rows_verified', { mode: 'number' }).notNull(),
    /** `pass` · `fail`. */
    outcome: varchar('outcome', { length: 8 }).notNull(),
    notes: text('notes'),
  },
  (t) => ({
    byOrg: index('backup_drill_results_org_idx').on(t.orgId, t.drilledAt),
  }),
)

// ── BLK-013 wave 2 · pack AG ──
/* CRM / loyalty (`drizzle/0044_crm_loyalty.sql`). The migration carries the
 * CHECK constraints, the ledger guard trigger and the append-only triggers;
 * these definitions are the typed view of the same tables. */

/** One row per organization: how many halalas of paid spend earn one point.
 *  An org with no row has no program configured, and earning refuses. */
export const loyaltySettings = pgTable(
  'loyalty_settings',
  {
    ...tenant,
    earnHalalasPerPoint: money('earn_halalas_per_point').notNull(),
  },
  (t) => ({ orgUnique: uniqueIndex('loyalty_settings_org_idx').on(t.orgId) }),
)

/** Tiers by lifetime points earned; a customer holds the highest tier whose
 *  threshold they meet. */
export const loyaltyTiers = pgTable(
  'loyalty_tiers',
  {
    ...tenant,
    name: varchar('name', { length: 64 }).notNull(),
    minLifetimePoints: integer('min_lifetime_points').notNull(),
  },
  (t) => ({ thresholdUnique: uniqueIndex('loyalty_tiers_org_threshold_idx').on(t.orgId, t.minLifetimePoints) }),
)

/** The points ledger. **Append-only in the database** — UPDATE, DELETE and
 *  TRUNCATE are refused by statement triggers, and the app role holds neither
 *  grant. A balance is `SUM(points)` and is stored nowhere. `kind`:
 *  `earn` (> 0, from a paid invoice or a referral reward), `redeem` (< 0),
 *  `reversal` (negates exactly one earlier entry, at most once), `adjust`
 *  (staff correction, either sign). The insert guard locks the customer and
 *  refuses any entry that would leave the balance below zero. */
export const loyaltyEntries = pgTable(
  'loyalty_entries',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    kind: varchar('kind', { length: 16 }).notNull(),
    points: integer('points').notNull(),
    /** `invoice` · `referral` · `staff`. */
    source: varchar('source', { length: 16 }).notNull(),
    /** The paid spend an invoice earn was computed from; null otherwise. */
    spendHalalas: money('spend_halalas'),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }),
    reversesEntryId: varchar('reverses_entry_id', { length: ULID_LENGTH }),
    note: text('note'),
  },
  (t) => ({
    byCustomer: index('loyalty_entries_customer_idx').on(t.orgId, t.customerId, t.createdAt),
  }),
)

export const referralCodes = pgTable(
  'referral_codes',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    code: varchar('code', { length: 16 }).notNull(),
  },
  (t) => ({ codePerOrg: uniqueIndex('referral_codes_org_code_idx').on(t.orgId, t.code) }),
)

/** Who referred whom. `rewarded` ⇔ `rewardEntryId` names the loyalty ledger
 *  entry that paid the reward. */
export const referrals = pgTable(
  'referrals',
  {
    ...tenant,
    referralCodeId: varchar('referral_code_id', { length: ULID_LENGTH }).notNull(),
    referrerCustomerId: varchar('referrer_customer_id', { length: ULID_LENGTH }).notNull(),
    referredCustomerId: varchar('referred_customer_id', { length: ULID_LENGTH }).notNull(),
    /** `pending` · `rewarded` · `cancelled`. */
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    rewardEntryId: varchar('reward_entry_id', { length: ULID_LENGTH }),
    rewardedAt: timestamp('rewarded_at', { withTimezone: true }),
  },
  (t) => ({ byStatus: index('referrals_org_status_idx').on(t.orgId, t.status) }),
)

export const marketingAutomationRules = pgTable(
  'marketing_automation_rules',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    /** `service_due` · `after_visit` · `birthday` · `inactive_days`. */
    trigger: varchar('trigger', { length: 24 }).notNull(),
    /** The trigger's one parameter; null only for `birthday`. */
    triggerDays: integer('trigger_days'),
    channel: varchar('channel', { length: 16 }).notNull(),
    template: text('template').notNull(),
    enabled: boolean('enabled').notNull().default(true),
  },
  (t) => ({ byOrg: index('marketing_automation_rules_org_idx').on(t.orgId, t.enabled) }),
)

/** What one run of a rule did. Append-only. No status claims a delivery. */
export const marketingAutomationRuns = pgTable(
  'marketing_automation_runs',
  {
    ...tenant,
    ruleId: varchar('rule_id', { length: ULID_LENGTH }).notNull(),
    status: varchar('status', { length: 24 }).notNull(),
    matched: integer('matched').notNull(),
    dispatched: integer('dispatched').notNull(),
    mock: boolean('mock').notNull().default(false),
    detail: text('detail'),
  },
  (t) => ({ byRule: index('marketing_automation_runs_rule_idx').on(t.orgId, t.ruleId, t.createdAt) }),
)

/** A reminder for one real appointment. `sendAt` is when it falls due; no
 *  scheduler exists, so staff send it and `status` is what the transport
 *  answered — never `delivered`. */
export const appointmentReminders = pgTable(
  'appointment_reminders',
  {
    ...tenant,
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    channel: varchar('channel', { length: 16 }).notNull(),
    offsetMinutes: integer('offset_minutes').notNull(),
    sendAt: timestamp('send_at', { withTimezone: true }).notNull(),
    /** `queued` · `sent_mock` · `accepted` · `refused_unconfigured` · `failed`. */
    status: varchar('status', { length: 24 }).notNull().default('queued'),
    attempts: integer('attempts').notNull().default(0),
    lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }),
    mock: boolean('mock'),
    detail: text('detail'),
  },
  (t) => ({ byStatus: index('appointment_reminders_org_status_idx').on(t.orgId, t.status, t.sendAt) }),
)

export const chatThreads = pgTable(
  'chat_threads',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    subject: varchar('subject', { length: 200 }).notNull(),
    /** `open` · `closed`. */
    status: varchar('status', { length: 16 }).notNull().default('open'),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }),
  },
  (t) => ({ byOrg: index('chat_threads_org_idx').on(t.orgId, t.status, t.lastMessageAt) }),
)

/** One chat message. Append-only; the author is the authenticated principal
 *  that posted it and the timestamp is the server's. */
export const chatMessages = pgTable(
  'chat_messages',
  {
    ...tenant,
    threadId: varchar('thread_id', { length: ULID_LENGTH }).notNull(),
    authorUserId: varchar('author_user_id', { length: ULID_LENGTH }).notNull(),
    authorName: varchar('author_name', { length: 200 }).notNull(),
    authorRole: varchar('author_role', { length: 24 }).notNull(),
    body: text('body').notNull(),
  },
  (t) => ({ byThread: index('chat_messages_thread_idx').on(t.orgId, t.threadId, t.createdAt) }),
)

// ── BLK-013 wave 2 · pack AD ──
/* Workshop ops B (drizzle/0043_workshop_ops_b.sql). Every table below is
 * tenant-owned under FORCE'd RLS with `p_tenant`, `r_branch` and a flat
 * `r_self` deny — no customer-portal screen reads any of them. */

/** VIN Decoder — one row per decode a user ran. `vin` is the normalised input
 *  and may be structurally invalid, which is exactly what an invalid decode
 *  records. `vehicleId`/`savedAt` are set together when the VIN is written onto
 *  a vehicle (`POST /vin/decodes/:id/save-to-vehicle`). */
export const vinDecodes = pgTable(
  'vin_decodes',
  {
    ...tenant,
    vin: varchar('vin', { length: 40 }).notNull(),
    wmi: varchar('wmi', { length: 3 }).notNull(),
    valid: boolean('valid').notNull(),
    matched: boolean('matched').notNull(),
    manufacturer: varchar('manufacturer', { length: 120 }),
    make: varchar('make', { length: 60 }),
    country: varchar('country', { length: 80 }),
    modelYear: integer('model_year'),
    /** `valid` · `invalid` · `not_applicable` (CHECK). */
    checkDigit: varchar('check_digit', { length: 16 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    savedAt: timestamp('saved_at', { withTimezone: true }),
    decodedBy: varchar('decoded_by', { length: ULID_LENGTH }),
  },
  (t) => ({ byOrg: index('vin_decodes_org_idx').on(t.orgId, t.branchId, t.createdAt) }),
)

/** Towing — partner tow operators. */
export const towProviders = pgTable(
  'tow_providers',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    phone: varchar('phone', { length: 24 }),
    /** `active` · `inactive` (CHECK). */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({ byOrg: index('tow_providers_org_idx').on(t.orgId, t.branchId, t.status) }),
)

/** Towing — a provider's trucks. Plate unique per tenant among live rows. */
export const towTrucks = pgTable(
  'tow_trucks',
  {
    ...tenant,
    providerId: varchar('provider_id', { length: ULID_LENGTH }).notNull(),
    plate: varchar('plate', { length: 16 }).notNull(),
    /** `flatbed` · `wheel_lift` · `heavy_duty` (CHECK). */
    kind: varchar('kind', { length: 16 }).notNull().default('flatbed'),
    /** `available` · `busy` · `out_of_service` (CHECK). */
    status: varchar('status', { length: 16 }).notNull().default('available'),
    driverName: varchar('driver_name', { length: 200 }),
  },
  (t) => ({
    byProvider: index('tow_trucks_provider_idx').on(t.orgId, t.providerId),
    platePerOrg: uniqueIndex('tow_trucks_org_plate_idx')
      .on(t.orgId, t.plate)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** Towing — a recovery job from a pickup to a drop location. Coordinates are
 *  integer micro-degrees, paired or absent (CHECK). The status timestamps are
 *  stamped by `WRITERS.towRequests` on the transition that sets them. */
export const towRequests = pgTable(
  'tow_requests',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }),
    contactName: varchar('contact_name', { length: 200 }),
    contactPhone: varchar('contact_phone', { length: 24 }),
    pickupLocation: varchar('pickup_location', { length: 300 }).notNull(),
    pickupLatMicro: integer('pickup_lat_micro'),
    pickupLngMicro: integer('pickup_lng_micro'),
    dropLocation: varchar('drop_location', { length: 300 }).notNull(),
    dropLatMicro: integer('drop_lat_micro'),
    dropLngMicro: integer('drop_lng_micro'),
    /** `requested` → `dispatched` → `en_route` → `arrived` → `towing` →
     *  `delivered`, or `cancelled` before towing starts (CHECK). */
    status: varchar('status', { length: 16 }).notNull().default('requested'),
    providerId: varchar('provider_id', { length: ULID_LENGTH }),
    truckId: varchar('truck_id', { length: ULID_LENGTH }),
    feeHalalas: money('fee_halalas'),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
    etaAt: timestamp('eta_at', { withTimezone: true }),
    dispatchedAt: timestamp('dispatched_at', { withTimezone: true }),
    arrivedAt: timestamp('arrived_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('tow_requests_org_code_idx').on(t.orgId, t.code),
    byOrg: index('tow_requests_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Video Estimates — a walkthrough clip on an estimate. The bytes live in the
 *  A1 media store; `storageKey` is never returned to a client, which reads
 *  `GET /estimate-videos/:id/file` instead. */
export const estimateVideos = pgTable(
  'estimate_videos',
  {
    ...tenant,
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    caption: varchar('caption', { length: 300 }),
    uploadedBy: varchar('uploaded_by', { length: ULID_LENGTH }),
  },
  (t) => ({ byEstimate: index('estimate_videos_estimate_idx').on(t.orgId, t.estimateId) }),
)

// ── BLK-013 wave 2 · pack AH2 ──
/* Admin remainder: templates, documents, franchise units, workshop tools and
 * their checkout log, and the sales playbook. `drizzle/0046_admin_remainder.sql`
 * carries the constraints and policies; each table is tenant-owned under the
 * usual FORCE'd `p_tenant` / `r_branch` / `r_self`-deny set. */

/** Document and message templates (Templates screen). Org-owned — written with
 *  `branch_id` null so every branch reads the same wording. Placeholders are
 *  checked against the per-kind allowlist in `@salis/contract` on every write. */
export const documentTemplates = pgTable(
  'document_templates',
  {
    ...tenant,
    name: varchar('name', { length: 120 }).notNull(),
    /** `estimate` · `invoice` · `job-card` · `sms` · `whatsapp` · `email`. */
    kind: varchar('kind', { length: 16 }).notNull(),
    /** `ar` · `en`. */
    locale: varchar('locale', { length: 2 }).notNull(),
    /** Email only. */
    subject: varchar('subject', { length: 200 }),
    body: text('body').notNull(),
    /** `draft` · `active` · `archived`. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
  },
  (t) => ({
    namePerKind: uniqueIndex('document_templates_org_kind_locale_name_idx')
      .on(t.orgId, t.kind, t.locale, t.name)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('document_templates_org_idx').on(t.orgId, t.kind, t.status),
  }),
)

/** Uploaded documents (Document Management). The bytes live on disk through
 *  `storage/documents.ts`; this row is the metadata and the only way to them.
 *  `storage_key` is never presented to a client. */
export const documents = pgTable(
  'documents',
  {
    ...tenant,
    title: varchar('title', { length: 200 }).notNull(),
    category: varchar('category', { length: 24 }).notNull().default('other'),
    /** Optional link to the record the document is about. Both or neither. */
    entityType: varchar('entity_type', { length: 16 }),
    entityId: varchar('entity_id', { length: ULID_LENGTH }),
    fileName: varchar('file_name', { length: 255 }).notNull(),
    /** The type the file's own signature proved, not the upload's label. */
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    sha256: varchar('sha256', { length: 64 }).notNull(),
    storageKey: varchar('storage_key', { length: 200 }).notNull(),
    uploadedBy: varchar('uploaded_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byOrg: index('documents_org_idx').on(t.orgId, t.branchId, t.category),
    byEntity: index('documents_entity_idx').on(t.orgId, t.entityType, t.entityId),
  }),
)

// ── V5-02 · brand identity and the branded document archive ──
/* `drizzle/0122_brand_profiles.sql` carries the CHECKs, the append-only
 * triggers on the archive and the policies. The profile is org-owned (written
 * with a null branch); a branch's printable details are their own table. */

/** One brand per organization. Tenant colours here are for documents only —
 *  the app UI keeps the SALIS blue and orange tokens. */
export const brandProfiles = pgTable(
  'brand_profiles',
  {
    ...tenant,
    nameAr: varchar('name_ar', { length: 200 }).notNull(),
    nameEn: varchar('name_en', { length: 200 }).notNull(),
    taglineAr: varchar('tagline_ar', { length: 200 }),
    taglineEn: varchar('tagline_en', { length: 200 }),
    primaryColour: varchar('primary_colour', { length: 7 }).notNull(),
    accentColour: varchar('accent_colour', { length: 7 }).notNull(),
    textColour: varchar('text_colour', { length: 7 }).notNull(),
    fontFamily: varchar('font_family', { length: 8 }).notNull().default('sans'),
    baseFontPt: integer('base_font_pt').notNull().default(10),
    paper: varchar('paper', { length: 2 }).notNull().default('a4'),
    headerAlign: varchar('header_align', { length: 6 }).notNull().default('start'),
    /** Soft links to `documents` rows (PNG / JPEG / WebP, at most 1 MB). */
    logoDocumentId: varchar('logo_document_id', { length: ULID_LENGTH }),
    stampDocumentId: varchar('stamp_document_id', { length: ULID_LENGTH }),
    signatureDocumentId: varchar('signature_document_id', { length: ULID_LENGTH }),
    letterheadDocumentId: varchar('letterhead_document_id', { length: ULID_LENGTH }),
    signatoryNameAr: varchar('signatory_name_ar', { length: 120 }),
    signatoryNameEn: varchar('signatory_name_en', { length: 120 }),
    signatoryTitleAr: varchar('signatory_title_ar', { length: 120 }),
    signatoryTitleEn: varchar('signatory_title_en', { length: 120 }),
    footerNoteAr: varchar('footer_note_ar', { length: 400 }),
    footerNoteEn: varchar('footer_note_en', { length: 400 }),
    /** Per-kind placement of the optional blocks. Never a locked block. */
    layouts: jsonb('layouts').notNull().default(sql`'{}'::jsonb`),
  },
  (t) => ({
    onePerOrg: uniqueIndex('brand_profiles_org_idx').on(t.orgId).where(sql`${t.deletedAt} is null`),
  }),
)

/** The address, phone, e-mail and hours the optional branch-details block
 *  prints for one branch (`branch_id` is that branch, never null). */
export const brandBranchDetails = pgTable(
  'brand_branch_details',
  {
    ...tenant,
    branchId: varchar('branch_id', { length: ULID_LENGTH }).notNull(),
    addressAr: varchar('address_ar', { length: 300 }),
    addressEn: varchar('address_en', { length: 300 }),
    phone: varchar('phone', { length: 32 }),
    email: varchar('email', { length: 254 }),
    hoursAr: varchar('hours_ar', { length: 200 }),
    hoursEn: varchar('hours_en', { length: 200 }),
  },
  (t) => ({
    onePerBranch: uniqueIndex('brand_branch_details_branch_idx')
      .on(t.orgId, t.branchId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** The archive: the finished document as it was drawn, with its hash and the
 *  brand version used. Append-only — the database refuses UPDATE, DELETE and
 *  TRUNCATE. */
export const brandedDocuments = pgTable(
  'branded_documents',
  {
    ...tenant,
    kind: varchar('kind', { length: 8 }).notNull(),
    locale: varchar('locale', { length: 2 }).notNull(),
    recordId: varchar('record_id', { length: ULID_LENGTH }).notNull(),
    recordCode: varchar('record_code', { length: 32 }).notNull(),
    templateId: varchar('template_id', { length: ULID_LENGTH }),
    title: varchar('title', { length: 200 }).notNull(),
    html: text('html').notNull(),
    sha256: varchar('sha256', { length: 64 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    brandVersion: integer('brand_version'),
  },
  (t) => ({
    byRecord: index('branded_documents_record_idx').on(t.orgId, t.kind, t.recordId, t.createdAt),
  }),
)

/** Franchise units (Franchise Management). `branch_id` is the franchised
 *  branch itself — never null here — so `r_branch` narrows a branch manager to
 *  their own unit, and the royalty base is that branch's own invoices. */
export const franchiseUnits = pgTable(
  'franchise_units',
  {
    ...tenant,
    /** The franchised branch itself, so NOT NULL here unlike the universal
     *  column (0046 declares it so; schema-parity holds the two together). */
    branchId: varchar('branch_id', { length: ULID_LENGTH }).notNull(),
    /** `FRN-0001`, assigned per tenant by `writers.ts`. */
    code: varchar('code', { length: 16 }).notNull(),
    franchiseeName: varchar('franchisee_name', { length: 200 }).notNull(),
    franchiseeContact: varchar('franchisee_contact', { length: 200 }),
    agreementStart: date('agreement_start').notNull(),
    agreementEnd: date('agreement_end'),
    /** Basis points: 500 = 5.00%. */
    royaltyRateBps: integer('royalty_rate_bps').notNull().default(0),
    feeHalalas: money('fee_halalas').notNull().default(0),
    /** `prospect` · `active` · `suspended` · `terminated`. */
    status: varchar('status', { length: 16 }).notNull().default('prospect'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('franchise_units_org_code_idx').on(t.orgId, t.code),
    oncePerBranch: uniqueIndex('franchise_units_org_branch_idx')
      .on(t.orgId, t.branchId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** Workshop tools & equipment (Tools). Warranty cover is a link to
 *  `equipment_warranties`, not a copy of it. `checked_out` is reached only
 *  through the checkout route, which also appends to the log below. */
export const workshopTools = pgTable(
  'workshop_tools',
  {
    ...tenant,
    /** `TL-0001`, assigned per tenant by `writers.ts`. */
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    category: varchar('category', { length: 16 }).notNull().default('other'),
    serialNumber: varchar('serial_number', { length: 80 }),
    /** Bay or cabinet, as painted on the floor. */
    location: varchar('location', { length: 80 }),
    /** The technician the tool is issued to permanently (their own box), if
     *  any — distinct from who has it checked out right now. */
    assignedTechnicianId: varchar('assigned_technician_id', { length: ULID_LENGTH }),
    assignedTechnicianName: varchar('assigned_technician_name', { length: 200 }),
    /** Null when the tool is not a calibrated instrument. */
    calibrationDue: date('calibration_due'),
    /** How often the tool is serviced, in days. Null means it is not on a
     *  service schedule — a different fact from "due in the future"
     *  (GL-10, `drizzle/0117`). */
    maintenanceIntervalDays: integer('maintenance_interval_days'),
    /** The last service recorded by `POST /workshop-tools/:id/service`. */
    lastServicedOn: date('last_serviced_on'),
    /** When the next service is due. Written by the service route from the
     *  interval, or set outright when a calibration house books the visit, so
     *  it is stored rather than always derived. */
    maintenanceDue: date('maintenance_due'),
    /** The date the current holder promised the tool back. Null while the tool
     *  is in, and null for an open-ended loan — which is never late
     *  (`rules/tools.ts`). Set and cleared only by checkout / return. */
    expectedReturnOn: date('expected_return_on'),
    warrantyId: varchar('warranty_id', { length: ULID_LENGTH }),
    /** `available` · `checked_out` · `maintenance` · `retired`. */
    status: varchar('status', { length: 16 }).notNull().default('available'),
    /** Who holds it now; set and cleared only by checkout / return. */
    holderTechnicianId: varchar('holder_technician_id', { length: ULID_LENGTH }),
    holderTechnicianName: varchar('holder_technician_name', { length: 200 }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('workshop_tools_org_code_idx').on(t.orgId, t.code),
    byOrg: index('workshop_tools_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** The checkout log — append-only. A trigger refuses UPDATE, DELETE and
 *  TRUNCATE, the same footing `audit_log` stands on: who had a tool when is a
 *  history, and a history that can be edited is not one. */
export const workshopToolCheckouts = pgTable(
  'workshop_tool_checkouts',
  {
    ...tenant,
    toolId: varchar('tool_id', { length: ULID_LENGTH }).notNull(),
    toolCode: varchar('tool_code', { length: 16 }).notNull(),
    /** `checkout` · `return`. */
    action: varchar('action', { length: 16 }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }),
    technicianName: varchar('technician_name', { length: 200 }),
    /** On a `checkout` row: the date promised back, as it was promised at the
     *  time. On a `return` row: the date that had been promised, so the log
     *  says on its own whether the return was late (GL-10). */
    expectedReturnOn: date('expected_return_on'),
    /** The approved request this checkout fulfilled, when there was one. */
    requestId: varchar('request_id', { length: ULID_LENGTH }),
    note: varchar('note', { length: 500 }),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byTool: index('workshop_tool_checkouts_tool_idx').on(t.orgId, t.toolId, t.recordedAt),
  }),
)

/** The request-and-approve step before a checkout (GL-10).
 *
 *  A technician who cannot be handed a tool at the counter asks for it; whoever
 *  runs the crib approves or refuses. The row is the decision's record: who
 *  asked, for what, until when, who decided and what they said.
 *
 *  `status` moves `pending → approved → fulfilled`, or `pending → rejected`,
 *  or `pending → cancelled`, and only through the request routes — the
 *  collection is read-only for a generic write, the same footing the checkout
 *  log stands on. A checkout that fulfils the request stamps `checkoutId`, so
 *  the request and the log row point at each other. */
export const workshopToolRequests = pgTable(
  'workshop_tool_requests',
  {
    ...tenant,
    toolId: varchar('tool_id', { length: ULID_LENGTH }).notNull(),
    toolCode: varchar('tool_code', { length: 16 }).notNull(),
    toolName: varchar('tool_name', { length: 200 }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    technicianName: varchar('technician_name', { length: 200 }).notNull(),
    /** When the technician needs it from; null means "as soon as possible". */
    neededFrom: date('needed_from'),
    /** Required: asking for a tool is promising a date it comes back, and that
     *  promise is what the late-return list is built on. */
    expectedReturnOn: date('expected_return_on').notNull(),
    reason: varchar('reason', { length: 500 }),
    /** `pending` · `approved` · `rejected` · `cancelled` · `fulfilled`. */
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    decisionNote: varchar('decision_note', { length: 500 }),
    /** The `workshop_tool_checkouts` row that fulfilled it. */
    checkoutId: varchar('checkout_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byTool: index('workshop_tool_requests_tool_idx').on(t.orgId, t.toolId, t.status),
    queue: index('workshop_tool_requests_queue_idx').on(t.orgId, t.status, t.expectedReturnOn),
  }),
)

/** Sales playbook entries (Sales Guide). Org-owned (`branch_id` null). No win
 *  rate or conversion column: nothing records which advice closed which sale. */
export const salesPlaybookEntries = pgTable(
  'sales_playbook_entries',
  {
    ...tenant,
    title: varchar('title', { length: 200 }).notNull(),
    category: varchar('category', { length: 16 }).notNull().default('other'),
    body: text('body').notNull(),
    locale: varchar('locale', { length: 2 }).notNull(),
    position: integer('position').notNull().default(0),
    published: boolean('published').notNull().default(false),
    publishedAt: timestamp('published_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('sales_playbook_entries_org_idx').on(t.orgId, t.locale, t.position),
  }),
)

// ── BLK-013 wave 2 · pack AC ──
/* Workshop operations A — bays, workshop photos, checklists, walkarounds,
 * tyres, storage and loaner cars. Migration: `drizzle/0042_workshop_ops_a.sql`,
 * which carries the CHECK constraints, partial unique indexes and RLS policies
 * these definitions cannot express. Money is `bigint` halalas; every timestamp
 * is `timestamptz`. */

/** A service bay. Records only what is a property of the bay — its code, what
 *  it is for, and whether it is in service. Occupancy is derived from the live
 *  job card whose `bay_id` names it (`job_cards_live_bay_idx` makes that at
 *  most one), so there is no `occupied` column to drift. */
export const serviceBays = pgTable(
  'service_bays',
  {
    ...tenant,
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    nameAr: varchar('name_ar', { length: 120 }),
    kind: varchar('kind', { length: 16 }).notNull().default('general'),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    blockedReason: varchar('blocked_reason', { length: 300 }),
    /** Written from the status transition in `writers.ts`, never accepted. */
    blockedSince: timestamp('blocked_since', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('service_bays_org_code_idx').on(t.orgId, t.code),
    byOrg: index('service_bays_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Walkaround, QC and part photos (`part_new` / `part_old`, GL-07). The bytes live in the A1 media store
 *  (`storage/media.ts`); `storageKey` is never sent to a client, which reads
 *  `GET /workshop-photos/:id/file` instead. */
export const workshopPhotos = pgTable(
  'workshop_photos',
  {
    ...tenant,
    purpose: varchar('purpose', { length: 16 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    walkaroundId: varchar('walkaround_id', { length: ULID_LENGTH }),
    /** The part line a `part_new` / `part_old` photo evidences (GL-07,
     *  `drizzle/0136`). Such a photo also carries `jobCardId`, so it stays
     *  with the job card in the vehicle's history. Null for QC and walkaround
     *  photos; 0136's parent CHECK holds the pairing. */
    partWarrantyId: varchar('part_warranty_id', { length: ULID_LENGTH }),
    caption: varchar('caption', { length: 200 }),
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    uploadedBy: varchar('uploaded_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byJob: index('workshop_photos_job_idx').on(t.orgId, t.jobCardId),
    byWalkaround: index('workshop_photos_walkaround_idx').on(t.orgId, t.walkaroundId),
    byPartWarranty: index('workshop_photos_part_warranty_idx').on(t.orgId, t.partWarrantyId),
  }),
)

/** Customer part warranties (GL-07, `drizzle/0136`) — one row per part fitted
 *  to a customer's car on a job card: the part number as invoiced, the
 *  invoice line it was billed on, its manufacture date, the warranty window
 *  and, optionally on the same record, the labour warranty on the fitting.
 *  Not `equipment_warranties`, which is cover on the shop's own tools.
 *
 *  `pending` until the line is closed to `fitted` by
 *  `POST /part-warranties/:id/close`, which refuses a line without its new-
 *  and old-part photos when the garage has switched the photo rule on
 *  (`PART_WARRANTY_PHOTOS_FLAG`). Dates are calendar dates; `warrantyEnd` is
 *  inclusive. The job card's vehicle, label and customer are copied in at
 *  creation, so the vehicle's history reads the cover without a join. */
export const customerPartWarranties = pgTable(
  'customer_part_warranties',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    jobCardCode: varchar('job_card_code', { length: 32 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    invoiceLineId: varchar('invoice_line_id', { length: ULID_LENGTH }),
    partId: varchar('part_id', { length: ULID_LENGTH }),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    partNumber: varchar('part_number', { length: 64 }).notNull(),
    partName: varchar('part_name', { length: 300 }).notNull(),
    serialNumber: varchar('serial_number', { length: 80 }),
    manufactureDate: date('manufacture_date'),
    warrantyStart: date('warranty_start').notNull(),
    warrantyEnd: date('warranty_end').notNull(),
    labourWarrantyEnd: date('labour_warranty_end'),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    fittedAt: timestamp('fitted_at', { withTimezone: true }),
    fittedBy: varchar('fitted_by', { length: ULID_LENGTH }),
    notes: text('notes'),
  },
  (t) => ({
    byVehicle: index('customer_part_warranties_vehicle_idx').on(t.orgId, t.vehicleId, t.warrantyEnd),
    byJob: index('customer_part_warranties_job_idx').on(t.orgId, t.jobCardId),
    byOrg: index('customer_part_warranties_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** A claim against the part's supplier or its manufacturer (GL-07). Its own
 *  lifecycle (`PART_WARRANTY_CLAIM_TRANSITIONS`), moved only by
 *  `POST /part-warranty-claims/:id/transition`. `recoveredHalalas` is not
 *  capped at `claimedHalalas`: a supplier that also pays the labour it caused
 *  recovers more than the part was claimed at. */
export const partWarrantyClaims = pgTable(
  'part_warranty_claims',
  {
    ...tenant,
    claimNumber: varchar('claim_number', { length: 32 }).notNull(),
    partWarrantyId: varchar('part_warranty_id', { length: ULID_LENGTH }).notNull(),
    claimAgainst: varchar('claim_against', { length: 16 }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    oemName: varchar('oem_name', { length: 200 }),
    reason: text('reason').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    claimedHalalas: money('claimed_halalas').notNull().default(0),
    recoveredHalalas: money('recovered_halalas'),
    settlementKind: varchar('settlement_kind', { length: 16 }),
    externalReference: varchar('external_reference', { length: 80 }),
    decisionNotes: text('decision_notes'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    settledAt: timestamp('settled_at', { withTimezone: true }),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('part_warranty_claims_org_number_idx').on(t.orgId, t.claimNumber),
    byWarranty: index('part_warranty_claims_warranty_idx').on(t.orgId, t.partWarrantyId),
    byOrg: index('part_warranty_claims_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** A reusable checklist: its points, in order. `itemCount` is stored at write
 *  time from `items`, the way `canned_jobs.line_count` is. */
export const checklistTemplates = pgTable(
  'checklist_templates',
  {
    ...tenant,
    name: varchar('name', { length: 160 }).notNull(),
    nameAr: varchar('name_ar', { length: 160 }),
    items: jsonb('items').notNull().default(sql`'[]'::jsonb`),
    itemCount: integer('item_count').notNull().default(0),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({ byOrg: index('checklist_templates_org_idx').on(t.orgId, t.branchId, t.active) }),
)

/** One checklist walked on one vehicle or job card. The template's points are
 *  copied in (`items`) so a later template edit never rewrites a checklist
 *  already walked; the tallies are stored at write time from the answers. */
export const vehicleChecklists = pgTable(
  'vehicle_checklists',
  {
    ...tenant,
    templateId: varchar('template_id', { length: ULID_LENGTH }).notNull(),
    templateName: varchar('template_name', { length: 160 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    items: jsonb('items').notNull().default(sql`'[]'::jsonb`),
    answers: jsonb('answers').notNull().default(sql`'[]'::jsonb`),
    status: varchar('status', { length: 16 }).notNull().default('in_progress'),
    passCount: integer('pass_count').notNull().default(0),
    failCount: integer('fail_count').notNull().default(0),
    naCount: integer('na_count').notNull().default(0),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    completedBy: varchar('completed_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byOrg: index('vehicle_checklists_org_idx').on(t.orgId, t.branchId, t.status),
    byJob: index('vehicle_checklists_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** A walkaround: the car's condition at handover, with damage marks and — in
 *  `workshop_photos` — the photos that evidence them. */
export const vehicleWalkarounds = pgTable(
  'vehicle_walkarounds',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    kind: varchar('kind', { length: 16 }).notNull().default('checkin'),
    odometerKm: integer('odometer_km'),
    fuelEighths: integer('fuel_eighths'),
    damage: jsonb('damage').notNull().default(sql`'[]'::jsonb`),
    damageCount: integer('damage_count').notNull().default(0),
    notes: text('notes'),
    recordedBy: varchar('recorded_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byOrg: index('vehicle_walkarounds_org_idx').on(t.orgId, t.branchId, t.createdAt),
    byJob: index('vehicle_walkarounds_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** Odometer history and rollback check (CC-04). One row per reading captured at
 *  the three existing points (`checkin`, `walkaround`, `delivery`). The
 *  vehicle's `mileageKm` mirrors the latest accepted reading. A reading lower
 *  than the highest earlier one is `flagged` and carries the supervisor
 *  override that let it through. */
export const odometerReadings = pgTable(
  'odometer_readings',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    source: varchar('source', { length: 16 }).notNull(),
    km: integer('km').notNull(),
    recordedBy: varchar('recorded_by', { length: ULID_LENGTH }).notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
    flagged: boolean('flagged').notNull().default(false),
    overrideBy: varchar('override_by', { length: ULID_LENGTH }),
    overrideReason: text('override_reason'),
    overrideAt: timestamp('override_at', { withTimezone: true }),
  },
  (t) => ({
    byVehicle: index('odometer_readings_vehicle_idx').on(t.orgId, t.vehicleId, t.recordedAt),
    byJob: index('odometer_readings_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** Service reminders (kilometre-based) — what a vehicle will need next, due at
 *  a mileage (`dueKm`, evaluated at the odometer capture) or on a date
 *  (`dueDate`, evaluated when the reminder list is read — this deployment has
 *  no scheduler), whichever arrives first. `createdFrom` + `sourceId` trace a
 *  reminder back to the job or invoice that suggested it. */
export const serviceReminders = pgTable(
  'service_reminders',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    serviceType: varchar('service_type', { length: 80 }).notNull(),
    dueKm: integer('due_km'),
    dueDate: date('due_date'),
    createdFrom: varchar('created_from', { length: 16 }).notNull().default('manual'),
    sourceId: varchar('source_id', { length: ULID_LENGTH }),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    notes: text('notes'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
  },
  (t) => ({
    byVehicle: index('service_reminders_vehicle_idx').on(t.orgId, t.vehicleId, t.status),
    byStatus: index('service_reminders_status_idx').on(t.orgId, t.status, t.dueDate),
  }),
)

/** A set of tyres belonging to one vehicle (summer set, winter set…). */
export const tyreSets = pgTable(
  'tyre_sets',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    label: varchar('label', { length: 80 }).notNull(),
    season: varchar('season', { length: 16 }).notNull().default('all_season'),
    status: varchar('status', { length: 16 }).notNull().default('fitted'),
    notes: text('notes'),
  },
  (t) => ({ byVehicle: index('tyre_sets_vehicle_idx').on(t.orgId, t.vehicleId) }),
)

/** One tyre of a set. `latestTreadTenthsMm` / `lastMeasuredAt` are the latest
 *  row of `tyre_measurements`, written in the same transaction that appends it
 *  — the ledger is the fact, these are its current reading. */
export const tyres = pgTable(
  'tyres',
  {
    ...tenant,
    tyreSetId: varchar('tyre_set_id', { length: ULID_LENGTH }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    position: varchar('position', { length: 8 }).notNull(),
    brand: varchar('brand', { length: 60 }).notNull(),
    size: varchar('size', { length: 24 }).notNull(),
    dotCode: varchar('dot_code', { length: 4 }),
    latestTreadTenthsMm: integer('latest_tread_tenths_mm'),
    lastMeasuredAt: timestamp('last_measured_at', { withTimezone: true }),
  },
  (t) => ({ bySet: index('tyres_set_idx').on(t.orgId, t.tyreSetId) }),
)

/** Tread measurements — append-only. A trigger refuses UPDATE and DELETE, the
 *  audit log's discipline: a depth once recorded is history. */
export const tyreMeasurements = pgTable(
  'tyre_measurements',
  {
    ...tenant,
    tyreId: varchar('tyre_id', { length: ULID_LENGTH }).notNull(),
    tyreSetId: varchar('tyre_set_id', { length: ULID_LENGTH }).notNull(),
    treadTenthsMm: integer('tread_tenths_mm').notNull(),
    pressureKpa: integer('pressure_kpa'),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    note: varchar('note', { length: 300 }),
    measuredAt: timestamp('measured_at', { withTimezone: true }).notNull().defaultNow(),
    measuredBy: varchar('measured_by', { length: ULID_LENGTH }),
  },
  (t) => ({ byTyre: index('tyre_measurements_tyre_idx').on(t.orgId, t.tyreId, t.measuredAt) }),
)

/** A storage place — a parking slot or a tyre rack. Occupancy is derived from
 *  the un-released `stored_items` row naming it. */
export const storageSlots = pgTable(
  'storage_slots',
  {
    ...tenant,
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    kind: varchar('kind', { length: 16 }).notNull().default('mixed'),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    dailyRateHalalas: money('daily_rate_halalas').notNull().default(0),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('storage_slots_org_code_idx').on(t.orgId, t.code),
    byOrg: index('storage_slots_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** One stay in storage. `feeHalalas` is computed at release from the days and
 *  the rate copied at check-in (`storageFeeHalalas`) — it is a recorded
 *  charge, not an invoice. */
export const storedItems = pgTable(
  'stored_items',
  {
    ...tenant,
    slotId: varchar('slot_id', { length: ULID_LENGTH }).notNull(),
    kind: varchar('kind', { length: 16 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    tyreSetId: varchar('tyre_set_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    label: varchar('label', { length: 200 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('stored'),
    checkedInAt: timestamp('checked_in_at', { withTimezone: true }).notNull().defaultNow(),
    checkedOutAt: timestamp('checked_out_at', { withTimezone: true }),
    dailyRateHalalas: money('daily_rate_halalas').notNull().default(0),
    feeHalalas: money('fee_halalas'),
    notes: text('notes'),
  },
  (t) => ({
    bySlot: index('stored_items_slot_idx').on(t.orgId, t.slotId, t.status),
  }),
)

/** A courtesy car. `status` is the car's own state; whether it is on loan is
 *  derived from its open agreement. Mileage and fuel are what the last return
 *  recorded. */
export const loanerVehicles = pgTable(
  'loaner_vehicles',
  {
    ...tenant,
    plate: varchar('plate', { length: 16 }).notNull(),
    makeModel: varchar('make_model', { length: 160 }).notNull(),
    vin: varchar('vin', { length: 17 }),
    status: varchar('status', { length: 16 }).notNull().default('available'),
    mileageKm: integer('mileage_km').notNull().default(0),
    fuelEighths: integer('fuel_eighths').notNull().default(8),
    notes: text('notes'),
  },
  (t) => ({
    platePerOrg: uniqueIndex('loaner_vehicles_org_plate_idx').on(t.orgId, t.plate),
  }),
)

/** A loan: one car, one customer, out and back. `loaner_agreements_one_out_idx`
 *  (partial unique, in the migration) is what makes a car impossible to hand
 *  out twice at once, whatever two counters do concurrently. */
export const loanerAgreements = pgTable(
  'loaner_agreements',
  {
    ...tenant,
    loanerId: varchar('loaner_id', { length: ULID_LENGTH }).notNull(),
    loanerLabel: varchar('loaner_label', { length: 200 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    status: varchar('status', { length: 16 }).notNull().default('out'),
    outAt: timestamp('out_at', { withTimezone: true }).notNull().defaultNow(),
    dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
    returnedAt: timestamp('returned_at', { withTimezone: true }),
    outMileageKm: integer('out_mileage_km').notNull(),
    inMileageKm: integer('in_mileage_km'),
    outFuelEighths: integer('out_fuel_eighths').notNull(),
    inFuelEighths: integer('in_fuel_eighths'),
    notes: text('notes'),
    issuedBy: varchar('issued_by', { length: ULID_LENGTH }),
    returnedBy: varchar('returned_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byLoaner: index('loaner_agreements_loaner_idx').on(t.orgId, t.loanerId, t.status),
  }),
)

/* ── MM-04: fuel log ── */
/** What a vehicle was put in, and when (MM-04, `drizzle/0088_fuel_logs.sql`).
 *
 *  A receipt, not a computed record: litres, the price per litre, the odometer
 *  and the station are what the pump said. `total_halalas` is the one derived
 *  column — price per litre times litres, in integer halalas, computed once at
 *  write time (`fuelTotalHalalas` in `@salis/contract`) so no two readers can
 *  disagree about what the fill cost, and so a later correction to the price
 *  does not silently rewrite what was paid.
 *
 *  `litres` and `tank_capacity` are `numeric(12,3)`: the same three decimals as
 *  every line quantity (`0030`), because the capacity rule compares the two and
 *  a float comparison of `60.000` against `60.001` is not one anybody can trust.
 *
 *  **No unique key on (vehicle, date).** One car refuelled twice is two facts,
 *  so there is nothing to make unique there; re-importing the same file twice
 *  therefore duplicates rows, which is why `POST /fuel-logs/import` reports how
 *  many rows it wrote and is a dry-run-first operation rather than an upsert.
 *  A true idempotency key needs a receipt number, and no fuel pump in this
 *  product has been asked for one.
 *
 *  Written only by `routes/fuel-logs.ts` (the import and the single create),
 *  read through the generic router as `fuelLogs`. */
export const fuelLogs = pgTable(
  'fuel_logs',
  {
    ...tenant,
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => vehicles.id, { onDelete: 'restrict' }),
    /** Copied from the vehicle at write time, the way `tyre_sets` and
     *  `loaner_agreements` copy their label: a fuel receipt is still readable
     *  when the plate is re-registered. */
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    litres: quantity('litres').notNull(),
    /** Halalas **per litre** — `235` is SAR 2.35. Not an amount: see
     *  `totalHalalas` for the money. */
    priceHalalasPerLitre: money('price_halalas_per_litre').notNull(),
    totalHalalas: money('total_halalas').notNull(),
    odometerKm: integer('odometer_km'),
    /** The driver, as every other employee reference in this schema keeps it:
     *  the id when there is an employee record, the typed name always. */
    driverId: varchar('driver_id', { length: ULID_LENGTH }),
    driverName: varchar('driver_name', { length: 200 }),
    station: varchar('station', { length: 200 }).notNull(),
    filledAt: timestamp('filled_at', { withTimezone: true }).notNull().defaultNow(),
    notes: text('notes'),
  },
  (t) => ({
    byOrg: index('fuel_logs_org_idx').on(t.orgId, t.branchId),
    /* Reconciliation reads one vehicle's fills in time order. */
    byVehicle: index('fuel_logs_vehicle_filled_idx').on(t.orgId, t.vehicleId, t.filledAt),
  }),
)
/* ── end MM-04 ── */

/* ── BLK-013 pack P: settings ── */
/** Organization and branch settings (drizzle/0035_org_settings.sql). One
 *  org-level row (`branchId` null) and at most one live override per branch —
 *  both enforced by partial unique indexes declared in the SQL only, because
 *  they are partial on `deleted_at`. Every value column is nullable: null on
 *  the org row is "not configured", null on a branch row is "inherit". The
 *  legal-entity fields (invoice text, locale, display prefixes) are org-only,
 *  held to that by `org_settings_org_only_fields_chk`. No VAT rate (deployment
 *  configuration, `routes/organization.ts`) and no status column (no
 *  lifecycle). Written only by `routes/org-settings.ts`, never the generic
 *  router — see that file's header for why. */
export const orgSettings = pgTable('org_settings', {
  ...tenant,
  contactPhone: varchar('contact_phone', { length: 24 }),
  businessHours: jsonb('business_hours').$type<
    { day: number; closed: boolean; opensAt: string | null; closesAt: string | null }[] | null
  >(),
  notifyEmail: boolean('notify_email'),
  notifySms: boolean('notify_sms'),
  invoiceTerms: text('invoice_terms'),
  invoiceTermsAr: text('invoice_terms_ar'),
  invoiceFooter: text('invoice_footer'),
  invoiceFooterAr: text('invoice_footer_ar'),
  defaultLanguage: varchar('default_language', { length: 2 }),
  timezone: varchar('timezone', { length: 64 }),
  calendar: varchar('calendar', { length: 20 }),
  /** Display labels only — never read by `document_sequences` or any code. */
  displayPrefixes: jsonb('display_prefixes').$type<Record<string, string> | null>(),
  /** CC-04: how far a reading may fall below the vehicle's peak before it is
   *  a rollback. Null is "not configured" (read as zero). Org-only. */
  odometerRollbackToleranceKm: integer('odometer_rollback_tolerance_km'),
})
/* ── end pack P ── */
/* ── BLK-013 pack R: call center ── */

/** Call logs (BLK-013 pack R) — the calls a call-center agent has handled, as
 *  the agent records them. Read and written by the Agent Console
 *  (`CallCenter.tsx`) and listed by `CallCenterLogs.tsx`; `drizzle/0037` is the
 *  migration, and its header is the long form of this comment.
 *
 *  A record an agent logs, not a telephony feed: there is no queue, no active
 *  call, no recording and no wait/handle time here, because nothing in this
 *  system is connected to a PBX that could measure them, and a column somebody
 *  typed them into would be a fabricated KPI.
 *
 *  Server-owned, never input: `code` (CALL-YYYY-NNNN from
 *  `nextDocumentCode`), `agentId`/`agentName` (the principal),
 *  `durationSeconds` (ended − started), every `*Name`/`*Label`/`jobCode`
 *  snapshot (read from the linked row), and `resolvedAt`/`resolvedBy` (from the
 *  transition). Fixed at creation: `direction`, `phone`, `startedAt`, the agent.
 *
 *  `status` is the lifecycle (`logged` → `follow_up_required` → `resolved`,
 *  guarded by `checkTransition('callLog', …)`); `disposition` is the telephony
 *  result (answered, voicemail, …) and has no lifecycle. The link columns are
 *  same-org by the writer's RLS-scoped lookup — see the migration for why not
 *  by composite foreign key. Gated on `callcenter`. */
export const callLogs = pgTable(
  'call_logs',
  {
    ...tenant,
    code: varchar('code', { length: 24 }).notNull(),
    /** `inbound` · `outbound`. */
    direction: varchar('direction', { length: 8 }).notNull(),
    phone: varchar('phone', { length: 32 }).notNull(),
    /** `answered` · `no_answer` · `voicemail` · `busy` · `wrong_number` · `other`. */
    disposition: varchar('disposition', { length: 16 }).notNull().default('answered'),
    /** `logged` · `follow_up_required` · `resolved`. */
    status: varchar('status', { length: 24 }).notNull().default('logged'),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 200 }),
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }),
    appointmentLabel: varchar('appointment_label', { length: 64 }),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    jobCode: varchar('job_code', { length: 32 }),
    agentId: varchar('agent_id', { length: ULID_LENGTH }).notNull(),
    agentName: varchar('agent_name', { length: 200 }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    /** Null when no end time was logged — an unknown duration, not zero. */
    durationSeconds: integer('duration_seconds'),
    notes: text('notes'),
    /** A calendar date, not an instant: "call them back on Tuesday". */
    followUpDue: date('follow_up_due'),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    resolvedBy: varchar('resolved_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('call_logs_org_code_idx').on(t.orgId, t.code),
    byOrg: index('call_logs_org_idx').on(t.orgId, t.branchId, t.status),
    followUps: index('call_logs_follow_up_idx')
      .on(t.orgId, t.status, t.followUpDue)
      .where(sql`${t.deletedAt} is null`),
    byStarted: index('call_logs_started_idx').on(t.orgId, t.startedAt),
    byCustomer: index('call_logs_customer_idx').on(t.orgId, t.customerId),
    byAgent: index('call_logs_agent_idx').on(t.orgId, t.agentId),
  }),
)

/* ── end pack R ── */
/* ── BLK-013 pack S: accounts payable & refunds ── */

/** A supplier's tax invoice, recorded as a payable (`drizzle/0038`).
 *
 *  Draft, then posted (the ledger hears about it), then paid in one or more
 *  payments — or voided, with a reason, while nothing has been paid. Every
 *  move is a named action in `routes/payables.ts`; the collection is read-only
 *  on the generic router, because a generic PATCH or DELETE would move the
 *  status (or remove the row) without the posting that goes with it.
 *
 *  `accrualClearedHalalas` is the part of the net that the linked purchase
 *  order's goods receipts had already credited to 2000 Accounts Payable: the
 *  posting credits payables only for VAT + (net − cleared), so a PO-linked
 *  bill never books the same goods into payables twice. The duplicate-bill
 *  control is the expression index in the migration (`lower(supplier_bill_
 *  number)` per supplier among live non-void bills); drizzle cannot declare an
 *  expression column in `.on(...)` portably, so it lives in SQL only. */
export const supplierBills = pgTable(
  'supplier_bills',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => suppliers.id, { onDelete: 'restrict' }),
    supplierName: varchar('supplier_name', { length: 200 }).notNull(),
    supplierVatNumber: varchar('supplier_vat_number', { length: 20 }),
    supplierBillNumber: varchar('supplier_bill_number', { length: 64 }).notNull(),
    /** The supplier tax invoice's date: the input-VAT tax point. */
    billDate: date('bill_date').notNull(),
    dueDate: date('due_date').notNull(),
    purchaseOrderId: varchar('purchase_order_id', { length: ULID_LENGTH }).references(
      () => purchaseOrders.id,
      { onDelete: 'restrict' },
    ),
    purchaseOrderCode: varchar('purchase_order_code', { length: 32 }),
    expenseAccountCode: varchar('expense_account_code', { length: 16 }).notNull().default('6000'),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    netHalalas: money('net_halalas').notNull().default(0),
    vatHalalas: money('vat_halalas').notNull().default(0),
    grossHalalas: money('gross_halalas').notNull().default(0),
    paidHalalas: money('paid_halalas').notNull().default(0),
    accrualClearedHalalas: money('accrual_cleared_halalas').notNull().default(0),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    postedBy: varchar('posted_by', { length: ULID_LENGTH }),
    voidedAt: timestamp('voided_at', { withTimezone: true }),
    voidedBy: varchar('voided_by', { length: ULID_LENGTH }),
    voidReason: text('void_reason'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('supplier_bills_org_code_idx').on(t.orgId, t.code),
    byOrg: index('supplier_bills_org_idx').on(t.orgId, t.branchId, t.status),
    openByDue: index('supplier_bills_open_due_idx')
      .on(t.orgId, t.dueDate)
      .where(sql`${t.status} in ('posted', 'partially_paid') and ${t.deletedAt} is null`),
    byPurchaseOrder: index('supplier_bills_po_idx').on(t.orgId, t.purchaseOrderId),
    /* `drizzle/0172`: composite FK target for `supplier_invoice_lines`. */
    orgScopedId: uniqueIndex('supplier_bills_org_id_key').on(t.orgId, t.id),
  }),
)

/** Money out against one supplier bill. Posted Dr 2000 / Cr 1000 with this
 *  row's id as the journal source. */
export const supplierBillPayments = pgTable(
  'supplier_bill_payments',
  {
    ...tenant,
    supplierBillId: varchar('supplier_bill_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => supplierBills.id, { onDelete: 'restrict' }),
    paidOn: date('paid_on').notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    reference: varchar('reference', { length: 64 }),
    amountHalalas: money('amount_halalas').notNull(),
    note: text('note'),
  },
  (t) => ({ byBill: index('supplier_bill_payments_bill_idx').on(t.orgId, t.supplierBillId) }),
)
/* ── end pack S ── */
/* ── BLK-013 pack T: time & attendance ── */

/** The raw punch ledger behind the technician Time Clock / Attendance screens
 *  (`drizzle/0039_time_clock.sql`, which carries the long-form reasoning).
 *
 *  Deliberately NOT `timesheets`: that table is HR's approved, per-day record —
 *  `employee_id` (no link from employees to technicians or users exists),
 *  'HH:MM' strings on a `work_date`, a PATCH-editable approval lifecycle, and
 *  an `hr` gate with no own-scope policy. A punch needs a server timestamp, an
 *  open state, breaks, shifts across midnight and an own-scope read.
 *
 *  Every time here comes from the database's `now()` (`routes/time-clock.ts`),
 *  never from a request body; only an audited manager correction writes
 *  another value, and it keeps the first-recorded times in `original*`.
 *
 *  `(org_id, technician_id)` references `technicians (org_id, id)` through the
 *  `technicians_org_id_key` unique constraint that lives in the migration only
 *  — the existing `technicians` pgTable above is not edited for it. `userId`
 *  is the punching principal and the own-scope anchor (`r_own`); it carries no
 *  foreign key because it is the verified token's subject. */
export const timeClockEntries = pgTable(
  'time_clock_entries',
  {
    ...tenant,
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    /** Read from the technician row at clock-in, never posted. */
    technicianName: varchar('technician_name', { length: 200 }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    /** The clock-in's local date in the policy time zone; a shift crossing
     *  midnight counts on the day it started. Recomputed on correction. */
    workDate: date('work_date').notNull(),
    clockInAt: timestamp('clock_in_at', { withTimezone: true }).notNull(),
    clockOutAt: timestamp('clock_out_at', { withTimezone: true }),
    /** Non-null exactly while `status = 'on_break'` (a CHECK pins it). */
    breakStartedAt: timestamp('break_started_at', { withTimezone: true }),
    breakMinutes: integer('break_minutes').notNull().default(0),
    /** Null while the shift is open; computed at clock-out and on correction. */
    workedMinutes: integer('worked_minutes'),
    status: varchar('status', { length: 16 }).notNull().default('open'),
    note: text('note'),
    correctedAt: timestamp('corrected_at', { withTimezone: true }),
    correctedBy: varchar('corrected_by', { length: ULID_LENGTH }),
    correctionReason: text('correction_reason'),
    correctionCount: integer('correction_count').notNull().default(0),
    /** Captured on the FIRST correction only, so the punch as originally
     *  recorded survives any number of later corrections. */
    originalClockInAt: timestamp('original_clock_in_at', { withTimezone: true }),
    originalClockOutAt: timestamp('original_clock_out_at', { withTimezone: true }),
    /* ── CC-05: location and biometric evidence, recorded at punch time only ── */
    latMicro: integer('lat_micro'),
    lngMicro: integer('lng_micro'),
    accuracyM: integer('accuracy_m'),
    locationStatus: varchar('location_status', { length: 16 }),
    outsideReason: text('outside_reason'),
    biometricVerified: boolean('biometric_verified'),
    /** The verified authenticator's credential id (base64url). No biometric
     *  data is ever stored. */
    biometricCredentialId: text('biometric_credential_id'),
    /** The clock-out punch's own evidence, so a shift's two GPS-stamped
     *  boundaries are each recorded at their own instant. */
    clockOutLatMicro: integer('clock_out_lat_micro'),
    clockOutLngMicro: integer('clock_out_lng_micro'),
    clockOutAccuracyM: integer('clock_out_accuracy_m'),
    clockOutLocationStatus: varchar('clock_out_location_status', { length: 16 }),
    clockOutOutsideReason: text('clock_out_outside_reason'),
    clockOutBiometricVerified: boolean('clock_out_biometric_verified'),
    clockOutBiometricCredentialId: text('clock_out_biometric_credential_id'),
    approvalStatus: varchar('approval_status', { length: 16 }).notNull().default('none'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvalReason: text('approval_reason'),
    /* ── end CC-05 ── */
  },
  (t) => ({
    /* The "one open shift per technician" rule, enforced by the index so two
     * simultaneous clock-ins cannot both win. */
    oneOpen: uniqueIndex('time_clock_entries_one_open_idx')
      .on(t.orgId, t.technicianId)
      .where(sql`${t.status} in ('open','on_break') and ${t.deletedAt} is null`),
    byOrg: index('time_clock_entries_org_idx').on(t.orgId, t.branchId, t.workDate),
    byTech: index('time_clock_entries_tech_idx').on(t.orgId, t.technicianId, t.clockInAt),
    byUser: index('time_clock_entries_user_idx').on(t.orgId, t.userId),
  }),
)

/** The org's attendance policy: every business number the attendance summary
 *  uses. No row means `TIME_CLOCK_POLICY_DEFAULTS` (packages/contract) apply
 *  and the API reports `configured: false`. Lateness and overtime stay
 *  uncomputed until `shiftStartMinute` / `standardDayMinutes` are set — no
 *  labour-law figure is hardcoded. Org-level only (`branch_id IS NULL` CHECK). */
export const timeClockPolicies = pgTable(
  'time_clock_policies',
  {
    ...tenant,
    timeZone: varchar('time_zone', { length: 64 }).notNull().default('Asia/Riyadh'),
    /** 0 = Sunday … 6 = Saturday. */
    weekStartsOn: smallint('week_starts_on').notNull().default(0),
    shiftStartMinute: integer('shift_start_minute'),
    lateGraceMinutes: integer('late_grace_minutes').notNull().default(0),
    standardDayMinutes: integer('standard_day_minutes'),
    paidBreaks: boolean('paid_breaks').notNull().default(false),
    /** An open shift older than this is flagged "needs correction" — never
     *  auto-closed, which would invent a clock-out time. */
    maxShiftMinutes: integer('max_shift_minutes').notNull().default(960),
  },
  (t) => ({
    perOrg: uniqueIndex('time_clock_policies_org_idx').on(t.orgId).where(sql`${t.deletedAt} is null`),
  }),
)

/** The fields a technician maintains about themselves — a phone and an
 *  emergency contact, nothing else. The whitelist in
 *  `technicianProfileSelfUpdate` is the security boundary; name, specialty and
 *  rating stay on `technicians`. Same migration-only FK to technicians. */
export const technicianProfiles = pgTable(
  'technician_profiles',
  {
    ...tenant,
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    phone: varchar('phone', { length: 32 }),
    emergencyContactName: varchar('emergency_contact_name', { length: 200 }),
    emergencyContactPhone: varchar('emergency_contact_phone', { length: 32 }),
  },
  (t) => ({
    perTech: uniqueIndex('technician_profiles_org_technician_idx')
      .on(t.orgId, t.technicianId)
      .where(sql`${t.deletedAt} is null`),
    byUser: index('technician_profiles_user_idx').on(t.orgId, t.userId),
  }),
)

/* ── end pack T ── */
/* ── BLK-013 pack U: staff scheduling & reviews ── */

/** One shift on the roster (`drizzle/0040_staff_scheduling_reviews.sql`).
 *
 *  `workDate` plus `startMinute`/`endMinute`, minutes from that day's midnight;
 *  an overnight shift carries `endMinute` past 1440 (at most 24 hours after its
 *  start). Two shifts for one employee may touch but never overlap — the writer
 *  checks it under the caller's RLS and names the clash, and the migration's
 *  `EXCLUDE USING gist` constraint (`staff_schedules_no_overlap`) holds it across
 *  branches the caller cannot see.
 *
 *  Lives only in SQL, deliberately: the exclusion constraint, the CHECKs
 *  (`branch_required`, `start_in_day`, `end_after_start`, `published_at`), the
 *  two generated `starts_at`/`ends_at` columns the exclusion ranges over (never
 *  written, so never declared here — an insert through Drizzle leaves them to
 *  the database), and the `r_published` policy that hides draft shifts from the
 *  `own`/`assigned` scopes. `branchId` is required and set by the writer from
 *  the employee's branch. Gated on `technicians`. */
export const staffSchedules = pgTable(
  'staff_schedules',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    workDate: date('work_date').notNull(),
    startMinute: integer('start_minute').notNull(),
    endMinute: integer('end_minute').notNull(),
    roleLabel: varchar('role_label', { length: 80 }),
    bay: varchar('bay', { length: 32 }),
    published: boolean('published').notNull().default(false),
    /** Derived from `published` by the writer; the CHECK keeps them in step. */
    publishedAt: timestamp('published_at', { withTimezone: true }),
    publishedBy: varchar('published_by', { length: ULID_LENGTH }),
    notes: text('notes'),
  },
  (t) => ({
    byDay: index('staff_schedules_org_day_idx').on(t.orgId, t.branchId, t.workDate),
    byEmployee: index('staff_schedules_employee_idx').on(t.orgId, t.employeeId, t.workDate),
  }),
)

/** What a performance review rates — organisation configuration, not a list in
 *  the source. `code` is the jsonb key a rating is stored under
 *  (`^[A-Z][A-Z0-9_]{0,23}$`, a CHECK in SQL). Retired with `active = false`
 *  rather than deleted, which is why the code index is not partial. Org-wide:
 *  the writer stores `branchId` NULL. Gated on `hr`. */
export const performanceCriteria = pgTable(
  'performance_criteria',
  {
    ...tenant,
    code: varchar('code', { length: 24 }).notNull(),
    label: varchar('label', { length: 120 }).notNull(),
    labelAr: varchar('label_ar', { length: 120 }),
    description: text('description'),
    sort: integer('sort').notNull().default(0),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({
    codePerOrg: uniqueIndex('performance_criteria_org_code_idx').on(t.orgId, t.code),
  }),
)

/** One review of one employee for one period.
 *
 *  `ratings` is `{criterionCode: 1..5}`; the SQL function
 *  `performance_ratings_valid` backs a CHECK that every value is an integer from
 *  1 to 5. `status` is draft → submitted → acknowledged, moved only by the two
 *  actions in `routes/performance-reviews.ts`. `employeeUserId` copies the
 *  employee's login and is what the self-review CHECK and the
 *  `r_subject_draft` policy (nobody reads a draft about themselves) compare;
 *  the `employees_user_link_to_reviews` trigger (drizzle/0040) re-copies it
 *  onto open reviews whenever `employees.user_id` changes.
 *  Both the CHECKs and that policy live only in SQL. Gated on `performance`. */
export const performanceReviews = pgTable(
  'performance_reviews',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    employeeUserId: varchar('employee_user_id', { length: ULID_LENGTH }),
    reviewerId: varchar('reviewer_id', { length: ULID_LENGTH }).notNull(),
    reviewerName: varchar('reviewer_name', { length: 200 }).notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    ratings: jsonb('ratings').$type<Record<string, number>>().notNull().default({}),
    comments: text('comments'),
    employeeComment: text('employee_comment'),
    /** `draft` · `submitted` · `acknowledged`. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
  },
  (t) => ({
    oncePerPeriod: uniqueIndex('performance_reviews_once_per_period_idx')
      .on(t.orgId, t.employeeId, t.periodStart, t.periodEnd)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('performance_reviews_org_idx').on(t.orgId, t.branchId, t.status),
    bySubject: index('performance_reviews_subject_idx').on(t.orgId, t.employeeUserId),
  }),
)

/* ── end pack U ── */

/* NS3-NS6 (drizzle/0055-0058) built the BLK-013 wave-2 screens a second way,
 * as hand-entered collection rows; wave 2 (derived from the ledger and the
 * operational records) was kept and NS retired (drizzle/0064). Their tables
 * remain in the database, unused, and are deliberately not modelled here. */

/* ── NS7 insurance cases ── */

export const insuranceIncidents = pgTable(
  'insurance_incidents',
  {
    ...tenant,
    incidentNumber: varchar('incident_number', { length: 40 }).notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    location: varchar('location', { length: 300 }),
    city: varchar('city', { length: 120 }),
    description: text('description').notNull(),
    /** `collision` · `theft` · `vandalism` · `fire` · `flood` · `glass` ·
     *  `animal` · `debris` · `breakdown` · `property_damage` · `other`. */
    incidentType: varchar('incident_type', { length: 32 }).notNull().default('collision'),
    /** `own_fault` · `no_fault` · `shared` · `disputed` · `unknown`. */
    faultStatus: varchar('fault_status', { length: 24 }).notNull().default('unknown'),
    /** `manual` · `najm` · `moroor` · `insurer` · `garage`. */
    reportSource: varchar('report_source', { length: 24 }).notNull().default('manual'),
    reportReference: varchar('report_reference', { length: 80 }),
    reportDate: varchar('report_date', { length: 40 }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    notes: text('notes'),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('insurance_incidents_org_number_idx').on(t.orgId, t.incidentNumber),
    byOrg: index('insurance_incidents_org_idx').on(t.orgId, t.branchId, t.occurredAt),
  }),
)

export const insuranceIncidentParties = pgTable(
  'insurance_incident_parties',
  {
    ...tenant,
    incidentId: varchar('incident_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => insuranceIncidents.id, { onDelete: 'restrict' }),
    /** `insured_vehicle` · `other_vehicle` · `claimant` · `driver` ·
     *  `witness` · `beneficiary`. */
    partyRole: varchar('party_role', { length: 24 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }),
    driverName: varchar('driver_name', { length: 200 }),
    driverLicense: varchar('driver_license', { length: 40 }),
    claimantName: varchar('claimant_name', { length: 200 }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    insurerName: varchar('insurer_name', { length: 160 }),
    policyNumber: varchar('policy_number', { length: 40 }),
    notes: text('notes'),
  },
  (t) => ({
    byIncident: index('insurance_incident_parties_incident_idx').on(t.orgId, t.incidentId),
  }),
)

export const insuranceCaseEvents = pgTable(
  'insurance_case_events',
  {
    ...tenant,
    claimId: varchar('claim_id', { length: ULID_LENGTH }),
    incidentId: varchar('incident_id', { length: ULID_LENGTH }),
    eventType: varchar('event_type', { length: 40 }).notNull(),
    summary: text('summary').notNull(),
    actorRole: varchar('actor_role', { length: 40 }),
    actorLabel: varchar('actor_label', { length: 120 }),
    /** `system` · `staff` · `customer` · `insurer` · `external`. */
    source: varchar('source', { length: 24 }).notNull().default('system'),
    externalRef: varchar('external_ref', { length: 120 }),
    /** JSON payload for structured evidence; null when the summary suffices. */
    data: text('data'),
  },
  (t) => ({
    byClaim: index('insurance_case_events_claim_idx').on(t.orgId, t.claimId, t.createdAt),
    byIncident: index('insurance_case_events_incident_idx').on(t.orgId, t.incidentId, t.createdAt),
  }),
)

export const insuranceRepairAuthorizations = pgTable(
  'insurance_repair_authorizations',
  {
    ...tenant,
    authorizationNumber: varchar('authorization_number', { length: 40 }).notNull(),
    claimId: varchar('claim_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => insuranceClaims.id, { onDelete: 'restrict' }),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    authorizedRepairer: varchar('authorized_repairer', { length: 200 }),
    scopeSummary: text('scope_summary').notNull(),
    authorizedHalalas: money('authorized_halalas').notNull().default(0),
    customerContributionHalalas: money('customer_contribution_halalas').notNull().default(0),
    /** `authorized` · `revoked` · `exhausted` · `expired` · `superseded`. */
    status: varchar('status', { length: 24 }).notNull().default('authorized'),
    authorizedAt: timestamp('authorized_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    /** `insurer` · `manual` · `partner_api`. */
    source: varchar('source', { length: 24 }).notNull().default('insurer'),
    externalRef: varchar('external_ref', { length: 120 }),
    notes: text('notes'),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('insurance_repair_auth_org_number_idx').on(t.orgId, t.authorizationNumber),
    byClaim: index('insurance_repair_auth_claim_idx').on(t.orgId, t.claimId),
  }),
)

export const insuranceClaimSupplements = pgTable(
  'insurance_claim_supplements',
  {
    ...tenant,
    supplementNumber: varchar('supplement_number', { length: 40 }).notNull(),
    claimId: varchar('claim_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => insuranceClaims.id, { onDelete: 'restrict' }),
    authorizationId: varchar('authorization_id', { length: ULID_LENGTH }),
    description: text('description').notNull(),
    amountHalalas: money('amount_halalas').notNull().default(0),
    /** `submitted` · `approved` · `rejected` · `withdrawn`. */
    status: varchar('status', { length: 24 }).notNull().default('submitted'),
    /** `approved` · `rejected` · `partial` · null while pending. */
    insurerResponse: varchar('insurer_response', { length: 24 }),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    respondedBy: varchar('responded_by', { length: ULID_LENGTH }),
    responseNotes: text('response_notes'),
    /** JSON array of evidence references (upload ids, report numbers). */
    evidenceRefs: text('evidence_refs'),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('insurance_claim_suppl_org_number_idx').on(t.orgId, t.supplementNumber),
    byClaim: index('insurance_claim_suppl_claim_idx').on(t.orgId, t.claimId),
  }),
)

export const insuranceProviders = pgTable(
  'insurance_providers',
  {
    ...tenant,
    code: varchar('code', { length: 60 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    /** `insurer` · `broker` · `najm` · `taqdeer` · `moroor` · `elm_ertah` ·
     *  `mojaz` · `payment` · `parts` · `towing` · `rental` · `financier` ·
     *  `dispute_committee` · `other`. */
    category: varchar('category', { length: 40 }).notNull(),
    /** `MANUAL` · `HANDOFF` · `API`. */
    deliveryMode: varchar('delivery_mode', { length: 16 }).notNull().default('MANUAL'),
    /** `UNVERIFIED` · `BLOCKED` · `SANDBOX` · `LIVE`. LIVE requires
     *  successful authorised evidence. */
    readiness: varchar('readiness', { length: 16 }).notNull().default('UNVERIFIED'),
    /** JSON array of capability strings the provider is contracted for. */
    capabilities: text('capabilities').notNull(),
    officialUrl: varchar('official_url', { length: 400 }),
    evidenceDate: varchar('evidence_date', { length: 40 }),
    eligibility: text('eligibility'),
    documentation: text('documentation'),
    fees: text('fees'),
    dataPermissions: text('data_permissions'),
    sandbox: text('sandbox'),
    owner: varchar('owner', { length: 120 }),
    activationBlocker: text('activation_blocker'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('insurance_providers_org_code_idx').on(t.orgId, t.code),
  }),
)

/* ── end NS7 ── */

/* ── Repair authorization workspace ──
 *
 *  The garage's side of an insurer-funded repair, stage by stage (contract:
 *  `entities/repair-case.ts`). Where the NS7 tables model the adjuster's
 *  ledger, these model the bodyshop's file: references captured at intake,
 *  identity and PDPL consent verified before anything is shared, the estimate
 *  (lines + photos) with its revision counter, the insurer's decisions, and a
 *  settlement that reads the linked invoices' ZATCA state before it will
 *  close. Only the ID's last four digits are stored, ever. All four tables are
 *  read-only through the generic router; every write is a named action on
 *  `routes/repair-cases.ts`. */

export const repairCases = pgTable(
  'repair_cases',
  {
    ...tenant,
    /** `RAC-0001` — the human case number (`nextDocumentCode`). */
    caseNumber: varchar('case_number', { length: 40 }).notNull(),
    /** `intake` · `verify` · `evidence` · `review` · `repair` · `completion`
     *  · `settlement` · `closed`. */
    stage: varchar('stage', { length: 16 }).notNull().default('intake'),
    /** `completed` · `rejected` · null while open. */
    outcome: varchar('outcome', { length: 16 }),
    insurerName: varchar('insurer_name', { length: 160 }).notNull(),
    insurerNameAr: varchar('insurer_name_ar', { length: 160 }),
    insurerProviderId: varchar('insurer_provider_id', { length: ULID_LENGTH }),
    policyNo: varchar('policy_no', { length: 24 }).notNull(),
    claimRef: varchar('claim_ref', { length: 24 }).notNull(),
    najmRef: varchar('najm_ref', { length: 16 }),
    lossDate: date('loss_date').notNull(),
    vehicleMake: varchar('vehicle_make', { length: 80 }).notNull(),
    vehicleYear: integer('vehicle_year').notNull(),
    vehiclePlate: varchar('vehicle_plate', { length: 16 }).notNull(),
    vehicleVin: varchar('vehicle_vin', { length: 17 }).notNull(),
    /** What the policy schedule says, stored beside what the vehicle says so
     *  the verify stage shows a match or a mismatch instead of trusting either. */
    policyVin: varchar('policy_vin', { length: 17 }).notNull(),
    policyPlate: varchar('policy_plate', { length: 16 }).notNull(),
    holderName: varchar('holder_name', { length: 200 }).notNull(),
    /** Last four digits only — the full number is never accepted (PDPL). */
    holderIdLast4: varchar('holder_id_last4', { length: 4 }).notNull(),
    holderPhone: varchar('holder_phone', { length: 24 }).notNull(),
    deductibleHalalas: money('deductible_halalas').notNull().default(0),
    estimateRev: integer('estimate_rev').notNull().default(1),
    /** The insurer's amendment (or the supplement note) the current revision
     *  answers; cleared on resubmission. */
    amendmentNote: text('amendment_note'),
    holderVerifiedAt: timestamp('holder_verified_at', { withTimezone: true }),
    otpChallengeId: varchar('otp_challenge_id', { length: ULID_LENGTH }),
    otpVerifiedAt: timestamp('otp_verified_at', { withTimezone: true }),
    consentShareAt: timestamp('consent_share_at', { withTimezone: true }),
    consentShareBy: varchar('consent_share_by', { length: 200 }),
    consentUseAt: timestamp('consent_use_at', { withTimezone: true }),
    consentUseBy: varchar('consent_use_by', { length: 200 }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    /** The segregation-of-duties pair: whoever submitted the estimate may not
     *  record the insurer's decision on it. */
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedHalalas: money('approved_halalas'),
    authorizationNo: varchar('authorization_no', { length: 40 }),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    repairStartedAt: timestamp('repair_started_at', { withTimezone: true }),
    partsInvoiceRef: varchar('parts_invoice_ref', { length: 120 }),
    signoffAt: timestamp('signoff_at', { withTimezone: true }),
    signoffBy: varchar('signoff_by', { length: 200 }),
    /** The verified bound challenge the sign-off was confirmed against —
     *  like the estimate signature, the fact lives on the record (DF-007). */
    signoffChallengeId: varchar('signoff_challenge_id', { length: ULID_LENGTH }),
    insurerInvoiceId: varchar('insurer_invoice_id', { length: ULID_LENGTH }),
    customerInvoiceId: varchar('customer_invoice_id', { length: ULID_LENGTH }),
    insurerPaidAt: timestamp('insurer_paid_at', { withTimezone: true }),
    deductiblePaidAt: timestamp('deductible_paid_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    claimId: varchar('claim_id', { length: ULID_LENGTH }),
    policyId: varchar('policy_id', { length: ULID_LENGTH }),
    incidentId: varchar('incident_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('repair_cases_org_number_idx').on(t.orgId, t.caseNumber),
    /** One *open* case per insurer claim reference: a second intake with the
     *  same reference from the same insurer is a duplicate, but two insurers
     *  may legitimately coin the same CLM number, and a closed file does not
     *  block a genuinely new claim that reuses one. */
    openClaimRefPerOrg: uniqueIndex('repair_cases_org_claim_ref_open_idx')
      .on(t.orgId, t.insurerName, t.claimRef)
      .where(sql`${t.closedAt} is null and ${t.deletedAt} is null`),
    byOrg: index('repair_cases_org_idx').on(t.orgId, t.branchId, t.stage),
    /** A settlement document settles one case: without these, one cleared
     *  insurer invoice could satisfy the ZATCA close gate on every open case
     *  at once. The route refuses first; these hold under concurrency. */
    insurerInvoiceOnce: uniqueIndex('repair_cases_insurer_invoice_idx')
      .on(t.insurerInvoiceId)
      .where(sql`${t.insurerInvoiceId} is not null and ${t.deletedAt} is null`),
    customerInvoiceOnce: uniqueIndex('repair_cases_customer_invoice_idx')
      .on(t.customerInvoiceId)
      .where(sql`${t.customerInvoiceId} is not null and ${t.deletedAt} is null`),
  }),
)

export const repairCaseLines = pgTable(
  'repair_case_lines',
  {
    ...tenant,
    caseId: varchar('case_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => repairCases.id, { onDelete: 'restrict' }),
    lineNo: integer('line_no').notNull(),
    description: varchar('description', { length: 200 }).notNull(),
    /** `part` · `labour` · `paint`. */
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitHalalas: money('unit_halalas').notNull().default(0),
    /** Computed on write by the server's integer money rules; stored so the
     *  submitted revision's figures are the figures the insurer decided on. */
    amountHalalas: money('amount_halalas').notNull().default(0),
  },
  (t) => ({ byCase: index('repair_case_lines_case_idx').on(t.orgId, t.caseId) }),
)

export const repairCasePhotos = pgTable(
  'repair_case_photos',
  {
    ...tenant,
    caseId: varchar('case_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => repairCases.id, { onDelete: 'restrict' }),
    /** `damage` (before work) · `after` (completion evidence). */
    phase: varchar('phase', { length: 16 }).notNull(),
    caption: varchar('caption', { length: 200 }),
    /** Bytes live in the A1 media store; served only through
     *  `GET /repair-case-photos/:id/file`. */
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    uploadedBy: varchar('uploaded_by', { length: ULID_LENGTH }),
  },
  (t) => ({ byCase: index('repair_case_photos_case_idx').on(t.orgId, t.caseId, t.phase) }),
)

export const repairCaseDecisions = pgTable(
  'repair_case_decisions',
  {
    ...tenant,
    caseId: varchar('case_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => repairCases.id, { onDelete: 'restrict' }),
    /** `approve` · `amend` · `reject` · `supplement`. */
    decisionType: varchar('decision_type', { length: 16 }).notNull(),
    amountHalalas: money('amount_halalas'),
    authorizationNo: varchar('authorization_no', { length: 40 }),
    note: text('note'),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    /** Which estimate revision the decision answered. */
    rev: integer('rev').notNull().default(1),
  },
  (t) => ({ byCase: index('repair_case_decisions_case_idx').on(t.orgId, t.caseId, t.createdAt) }),
)

/* ── end repair authorization workspace ── */

/* ── RBAC matrix (admin) ──
 *
 *  Editable PERMS cells: one row per (org, module, role). Authorization reads
 *  the effective matrix — static `PERMS` with this org's active rows overlaid —
 *  resolved once per request by the auth hook (`security/permission-matrix.ts`).
 *  Empty table ⇒ pure static `PERMS`. Soft-deleted rows do not authorize.
 *
 *  Written by `routes/rbac-matrix.ts` (static-gated editor; every write
 *  invalidates that org's matrix cache).
 *
 *  One cell per (org, module, role) is enforced by a partial unique index
 *  rather than a composite primary key: `...tenant` already supplies the `id`
 *  primary key that every other table here uses, and a second PRIMARY KEY on
 *  the same table is invalid in PostgreSQL. Partial on `deleted_at is null`
 *  so a soft-deleted cell does not block re-creating it — the same shape as
 *  `users_org_email_idx` and the other tenant-scoped uniques above. */
/** The tenant's access policy — one row per organization.
 *
 *  Two switches, both defaulting to the behaviour that shipped, so an existing
 *  deployment changes nothing by migrating. `access_model` decides how much
 *  authority `user_access_grants` carries; `branch_confinement` decides
 *  whether a role whose scope is `all` is narrowed to its own branch at the
 *  database. See `packages/contract/src/entities/user-access.ts` for what each
 *  value means — this table stores the choice, it does not define it. */
export const orgAccessPolicy = pgTable(
  'org_access_policy',
  {
    ...tenant,
    accessModel: varchar('access_model', { length: 16 }).notNull().default('role'),
    branchConfinement: varchar('branch_confinement', { length: 16 }).notNull().default('off'),
    /** OC-06. The switch for `admin_ip_allowlist`, on the row that already
     *  holds one-per-organization access configuration rather than in a table
     *  of its own for one boolean. Off by default and off for every existing
     *  row, so an upgrade changes nobody's sign-in: a tenant types its ranges
     *  in first and turns the list on when it is ready. */
    adminIpAllowlistEnabled: boolean('admin_ip_allowlist_enabled').notNull().default(false),
    updatedBy: varchar('updated_by', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    onePerOrg: uniqueIndex('org_access_policy_org_idx')
      .on(t.orgId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** Per-user access grants — the "what may *this person* do" axis.
 *
 *  Inert while the org's `access_model` is `role`: the rows are stored and
 *  editable, and the resolver ignores them. That is deliberate, so a tenant can
 *  prepare a full set of assignments and switch models once, rather than
 *  switching first and locking people out while the grants are typed in.
 *
 *  An empty `actions` is a value, not an absence: under `role_user` it revokes
 *  a module the role grants. A missing row means nothing was said. */
export const userAccessGrants = pgTable(
  'user_access_grants',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    module: varchar('module', { length: 32 }).notNull(),
    actions: varchar('actions', { length: 6 }).notNull().default(''),
    reason: text('reason'),
    updatedBy: varchar('updated_by', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    cellPerUser: uniqueIndex('user_access_grants_org_user_module_idx')
      .on(t.orgId, t.userId, t.module)
      .where(sql`${t.deletedAt} is null`),
    byUser: index('user_access_grants_user_idx').on(t.orgId, t.userId),
  }),
)

/* ── OC-06: the administrator IP allowlist ── */

/** One allowed network per row. Inert until
 *  `org_access_policy.admin_ip_allowlist_enabled` is true.
 *
 *  `cidr`, not `varchar`: the column refuses anything that is not a network,
 *  stores it masked (`10.0.0.5/8` is kept as `10.0.0.0/8`), and lets the match
 *  be `$ip::inet <<= cidr` — PostgreSQL's own containment, rather than address
 *  arithmetic written twice and agreeing by luck. It also makes the two
 *  families behave: an IPv4 address is never contained in an IPv6 range, which
 *  is the correct answer and not one a string comparison would have reached.
 *
 *  Organization-owned, like the policy row it hangs off: `branch_id` is always
 *  null, so a branch-scoped administrator reads the same list the owner does.
 *  Nobody signs in "to a branch". */
export const adminIpAllowlist = pgTable(
  'admin_ip_allowlist',
  {
    ...tenant,
    cidr: cidr('cidr').notNull(),
    label: varchar('label', { length: 120 }),
    updatedBy: varchar('updated_by', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    oncePerOrg: uniqueIndex('admin_ip_allowlist_org_cidr_idx')
      .on(t.orgId, t.cidr)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/* ── end OC-06 ── */

export const rbacMatrix = pgTable(
  'rbac_matrix',
  {
    ...tenant,
    module: varchar('module', { length: 32 }).notNull(),
    role: varchar('role', { length: 32 }).notNull(),
    actions: varchar('actions', { length: 6 }).notNull().default(''),
    /** Who last edited this cell, for audit. */
    updatedBy: varchar('updated_by', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    cellPerOrg: uniqueIndex('rbac_matrix_org_module_role_idx')
      .on(t.orgId, t.module, t.role)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/* ── end RBAC matrix ── */

// ── BLK-013 wave 2 · pack AH1: no-backend screens ──

/** Emerging Technologies — blockchain history, drone inspection, quantum pricing,
 *  and other innovation modules tracked from concept to fully integrated. */
export const emergingTechnologies = pgTable('emerging_technologies', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  nameAr: varchar('name_ar', { length: 200 }),
  category: varchar('category', { length: 64 }),
  status: varchar('status', { length: 32 }).notNull().default('concept'),
  recordCount: integer('record_count').notNull().default(0),
  integrationStatus: varchar('integration_status', { length: 32 }).notNull().default('planning'),
}, (t) => ({ byOrg: index('emerging_technologies_org_idx').on(t.orgId, t.branchId) }))

/** NextGen Technologies — neural diagnostics, metaverse showroom, drone fleet,
 *  quantum encryption, and other pipeline innovations. */
export const nextGenTechnologies = pgTable('next_gen_technologies', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  nameAr: varchar('name_ar', { length: 200 }),
  category: varchar('category', { length: 64 }),
  status: varchar('status', { length: 32 }).notNull().default('concept'),
  recordCount: integer('record_count').notNull().default(0),
  integrationStatus: varchar('integration_status', { length: 32 }).notNull().default('planning'),
}, (t) => ({ byOrg: index('next_gen_technologies_org_idx').on(t.orgId, t.branchId) }))

/** Quality Control — final inspection process before vehicle delivery.
 *  One row per job card at QC stage, recording pass/fail and inspector. */
export const qualityControl = pgTable('quality_control', {
  ...tenant,
  jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
  status: varchar('status', { length: 32 }).notNull().default('pending'),
  passed: boolean('passed').notNull().default(false),
  inspectedBy: varchar('inspected_by', { length: ULID_LENGTH }),
  inspectedAt: timestamp('inspected_at', { withTimezone: true }),
  notes: text('notes'),
  /** What this attempt checked, as recorded: `[{ key, label, passed, note }]`
   *  (workshop flow phase 5, `drizzle/0144`). */
  checklist: jsonb('checklist').notNull().default(sql`'[]'::jsonb`),
  /** `pass` · `return`; null on rows from before 0144. */
  result: varchar('result', { length: 16 }),
}, (t) => ({ byOrg: index('quality_control_org_idx').on(t.orgId, t.branchId) }))

/** Workflow Builder — visual workflow designer definitions.
 *  One row per workflow (Job Card Lifecycle, Invoice Approval, etc.). */
export const workflowBuilder = pgTable('workflow_builder', {
  ...tenant,
  title: varchar('title', { length: 200 }).notNull(),
  nameAr: varchar('name_ar', { length: 200 }),
  description: text('description'),
  /** Schemaless by design (0083), and still so after 0124 gave one shape a
   *  runner: the canvas may hold designs this server does not execute. The
   *  contract's `workflowSteps` describes the shape that runs, and
   *  `workflow/runner.ts` refuses the others by name rather than part-running
   *  them. */
  steps: jsonb('steps').notNull().default(sql`'[]'::jsonb`),
  status: varchar('status', { length: 32 }).notNull().default('draft'),
  /** What this definition runs against (`workflowSubjectKind`), or null for a
   *  stored drawing that never starts a run — which is every row written
   *  before 0124. At most one `active` definition per kind per organization
   *  (0124's partial unique index). */
  appliesTo: varchar('applies_to', { length: 32 }),
  /** Incremented by the runner when a run starts (0124). Before that nothing
   *  could run, so a 0 meant "nothing can"; now it means "not yet run". */
  runCount: integer('run_count').notNull().default(0),
}, (t) => ({ byOrg: index('workflow_builder_org_idx').on(t.orgId, t.branchId) }))

/** One subject walking one definition's steps in order (V5-09, `drizzle/0124`).
 *
 *  `stepsSnapshot` is the chain as it stood when the run started. Editing or
 *  archiving the definition afterwards must not rewrite what a half-decided
 *  run is walking, nor what a settled one says happened — without the
 *  snapshot, inserting a step mid-run would silently un-approve a requisition
 *  that had already cleared the chain.
 *
 *  `amountHalalas` is likewise the subject's amount as it stood at the start:
 *  it is what each step's approval ceiling is checked against, so the figure
 *  that authority was judged on has to be the figure the record keeps.
 *
 *  `currentStep` indexes `stepsSnapshot` while the run is `running`, and
 *  equals `stepCount` once every step has been decided. */
export const workflowRuns = pgTable('workflow_runs', {
  ...tenant,
  workflowId: varchar('workflow_id', { length: ULID_LENGTH }).notNull(),
  subjectKind: varchar('subject_kind', { length: 32 }).notNull(),
  subjectId: varchar('subject_id', { length: ULID_LENGTH }).notNull(),
  /** The subject's human code (`REQ-0007`), copied so a run reads as a record
   *  without a join to a table the reader may not be able to see. */
  subjectReference: varchar('subject_reference', { length: 64 }).notNull(),
  stepsSnapshot: jsonb('steps_snapshot').notNull(),
  stepCount: integer('step_count').notNull(),
  currentStep: integer('current_step').notNull().default(0),
  status: varchar('status', { length: 16 }).notNull().default('running'),
  amountHalalas: money('amount_halalas').notNull(),
  startedBy: varchar('started_by', { length: ULID_LENGTH }),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  /** Set with, and only with, a settled `status` (0124's CHECK). */
  settledAt: timestamp('settled_at', { withTimezone: true }),
}, (t) => ({
  byOrg: index('workflow_runs_org_idx').on(t.orgId, t.branchId, t.status),
  bySubject: index('workflow_runs_subject_idx').on(t.orgId, t.subjectKind, t.subjectId),
}))

/** One row per step of a run, all written when the run starts, so the whole
 *  chain — decided and not yet decided — is visible from the first moment. A
 *  decision fills in `decision`, `decidedBy` and `decidedAt`; it never inserts
 *  or removes a row, so the record of what the chain was cannot drift from the
 *  record of what was decided. `skipped` is what the steps after a rejection
 *  become: decided by the run ending rather than by a person, so they carry a
 *  time and no decider. */
export const workflowRunSteps = pgTable('workflow_run_steps', {
  ...tenant,
  runId: varchar('run_id', { length: ULID_LENGTH }).notNull(),
  stepIndex: integer('step_index').notNull(),
  stepKey: varchar('step_key', { length: 40 }).notNull(),
  stepTitle: varchar('step_title', { length: 200 }).notNull(),
  approverRole: varchar('approver_role', { length: 32 }).notNull(),
  decision: varchar('decision', { length: 16 }).notNull().default('pending'),
  decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
  reason: text('reason'),
}, (t) => ({
  byRunIndex: uniqueIndex('workflow_run_steps_run_index_idx').on(t.runId, t.stepIndex),
  byOrg: index('workflow_run_steps_org_idx').on(t.orgId, t.branchId),
}))

/** Workflow Builder canvas documents (D-26, MVP-14/BLK-013).
 *
 *  Distinct from `workflow_builder` on purpose. That table holds the runnable
 *  approval chains the runner walks (`steps` pinned by `workflowSteps`, one
 *  `active` per subject kind, not deletable because runs reference them).
 *  This one is the screen's save-anything store: `definition` is whatever the
 *  canvas drew, stored and returned exactly as sent — the survives-reload
 *  contract `tests/workflow-definitions.test.ts` pins. Nothing executes a row
 *  of this table, so it is freely deletable and its `status` is a label
 *  (`Draft`/`Active`/`Archived`), not a lifecycle the runner reads. */
export const workflowDefinitions = pgTable('workflow_definitions', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  description: text('description'),
  status: varchar('status', { length: 16 }).notNull().default('Draft'),
  definition: jsonb('definition').notNull().default({}),
}, (t) => ({ byOrg: index('workflow_definitions_org_idx').on(t.orgId, t.branchId) }))

/* ── end pack AH1 ── */

/* ── CC-07: technician and advisor commissions ── */

/** A commission rule. `scope` says which invoices qualify (`role` = every
 *  issued invoice, `service` = the invoice's job card service, `canned_job` =
 *  the invoice line's canned-job provenance); `earnerRole` says who earns
 *  (technician or advisor), and `employeeId` may pin a specific employee.
 *  `type`/`rateBps`/`fixedHalalas` decide the amount; `base` decides what it is
 *  a percentage of; `trigger` is the invoice state the garage chose. Gated on
 *  `hr`; written by `routes/commissions.ts`. */
export const commissionRules = pgTable(
  'commission_rules',
  {
    ...tenant,
    name: varchar('name', { length: 160 }).notNull(),
    earnerRole: varchar('earner_role', { length: 16 }).notNull(),
    scope: varchar('scope', { length: 16 }).notNull(),
    service: varchar('service', { length: 32 }),
    cannedJobId: varchar('canned_job_id', { length: ULID_LENGTH }),
    employeeId: varchar('employee_id', { length: ULID_LENGTH }),
    type: varchar('type', { length: 16 }).notNull(),
    /** Basis points for a percentage rule (`1000` = 10 %). */
    rateBps: integer('rate_bps'),
    fixedHalalas: money('fixed_halalas'),
    base: varchar('base', { length: 16 }).notNull(),
    trigger: varchar('trigger', { length: 16 }).notNull().default('paid'),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({
    byOrg: index('commission_rules_org_idx').on(t.orgId, t.active),
    byCannedJob: index('commission_rules_canned_job_idx').on(t.orgId, t.cannedJobId),
    byEmployee: index('commission_rules_employee_idx').on(t.orgId, t.employeeId),
  }),
)

/** A derived commission line. Accruals are positive, reversals negative
 *  (`status: 'reversed'`, with `creditNoteId` and `reversesLineId` set). One
 *  live accrual per (invoice, rule, trigger) is held by a partial unique index
 *  in SQL. Server-derived, read-only through the generic router. */
export const commissionLines = pgTable(
  'commission_lines',
  {
    ...tenant,
    commissionRuleId: varchar('commission_rule_id', { length: ULID_LENGTH }).notNull(),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH }),
    reversesLineId: varchar('reverses_line_id', { length: ULID_LENGTH }),
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    period: varchar('period', { length: 7 }).notNull(),
    baseKind: varchar('base_kind', { length: 16 }).notNull(),
    baseAmountHalalas: money('base_amount_halalas').notNull(),
    type: varchar('type', { length: 16 }).notNull(),
    rateBps: integer('rate_bps'),
    fixedHalalas: money('fixed_halalas'),
    amountHalalas: money('amount_halalas').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('accrued'),
    trigger: varchar('trigger', { length: 16 }).notNull(),
    earnedAt: timestamp('earned_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byInvoice: index('commission_lines_invoice_idx').on(t.orgId, t.invoiceId),
    byEmployeePeriod: index('commission_lines_employee_period_idx').on(t.orgId, t.employeeId, t.period),
    byRule: index('commission_lines_rule_idx').on(t.orgId, t.commissionRuleId),
    onceAccrued: uniqueIndex('commission_lines_once_accrued_idx')
      .on(t.invoiceId, t.commissionRuleId, t.trigger)
      .where(sql`${t.status} = 'accrued' and ${t.deletedAt} is null`),
  }),
)

/* ── end CC-07 ── */

/* ── CC-01: per-job timer with pause reasons ── */

/** One technician's timer on one assigned job card. `running` and `paused` are
 *  the live states (the partial unique index allows one live timer per
 *  technician); `stopped` has an `ended_at`. `net_minutes` is clocked minus
 *  approved/automatic pauses, computed at stop and recomputed when a pending
 *  pause is later approved or rejected. `user_id` is the punching principal
 *  and the own-scope anchor, same discipline as `time_clock_entries`. */
export const jobTimeEntries = pgTable(
  'job_time_entries',
  {
    ...tenant,
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    technicianName: varchar('technician_name', { length: 200 }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /** Denormalised from the job card at start, never posted. */
    jobCode: varchar('job_code', { length: 32 }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    status: varchar('status', { length: 16 }).notNull().default('running'),
    pausedMinutes: integer('paused_minutes').notNull().default(0),
    netMinutes: integer('net_minutes'),
  },
  (t) => ({
    oneLive: uniqueIndex('job_time_entries_one_live_idx')
      .on(t.orgId, t.technicianId)
      .where(sql`${t.status} in ('running','paused') and ${t.deletedAt} is null`),
    byOrg: index('job_time_entries_org_idx').on(t.orgId, t.branchId, t.startedAt),
    byTech: index('job_time_entries_tech_idx').on(t.orgId, t.technicianId, t.startedAt),
    byJob: index('job_time_entries_job_idx').on(t.orgId, t.jobCardId),
    byUser: index('job_time_entries_user_idx').on(t.orgId, t.userId),
  }),
)

/** One pause of a job timer. `auto`/`approved` count as pause time; `pending`
 *  awaits a supervisor; `rejected` counts as working time. The reason's code
 *  and both labels are echoed at pause time so a decision and a report read
 *  without a join even if the catalog row is later edited or retired. */
export const jobPauses = pgTable(
  'job_pauses',
  {
    ...tenant,
    jobTimeEntryId: varchar('job_time_entry_id', { length: ULID_LENGTH }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    reasonId: varchar('reason_id', { length: ULID_LENGTH }),
    reasonCode: varchar('reason_code', { length: 64 }).notNull(),
    reasonLabelEn: varchar('reason_label_en', { length: 200 }).notNull(),
    reasonLabelAr: varchar('reason_label_ar', { length: 200 }).notNull(),
    note: text('note'),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    minutes: integer('minutes'),
    approvalRequestedAt: timestamp('approval_requested_at', { withTimezone: true }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    rejectedBy: varchar('rejected_by', { length: ULID_LENGTH }),
    rejectedAt: timestamp('rejected_at', { withTimezone: true }),
    rejectionNote: text('rejection_note'),
  },
  (t) => ({
    byEntry: index('job_pauses_entry_idx').on(t.orgId, t.jobTimeEntryId),
    pending: index('job_pauses_pending_idx')
      .on(t.orgId, t.status)
      .where(sql`${t.status} = 'pending' and ${t.deletedAt} is null`),
    byUser: index('job_pauses_user_idx').on(t.orgId, t.userId),
  }),
)

/** The org's pause-reason catalog. No rows means
 *  `JOB_PAUSE_REASON_DEFAULTS` (packages/contract) apply. Org-level only
 *  (`branch_id IS NULL`), like `time_clock_policies`. */
export const jobPauseReasons = pgTable(
  'job_pause_reasons',
  {
    ...tenant,
    code: varchar('code', { length: 64 }).notNull(),
    labelEn: varchar('label_en', { length: 200 }).notNull(),
    labelAr: varchar('label_ar', { length: 200 }).notNull(),
    needsApproval: boolean('needs_approval').notNull().default(false),
    requiresNote: boolean('requires_note').notNull().default(false),
    sort: integer('sort').notNull().default(0),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({
    perOrg: uniqueIndex('job_pause_reasons_org_code_idx')
      .on(t.orgId, t.code)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** Per-garage job-timer settings. No row means the defaults apply
 *  (`require_open_shift = true`). Org-level only (`branch_id IS NULL`). */
export const jobTimerSettings = pgTable(
  'job_timer_settings',
  {
    ...tenant,
    requireOpenShift: boolean('require_open_shift').notNull().default(true),
  },
  (t) => ({
    perOrg: uniqueIndex('job_timer_settings_org_idx').on(t.orgId).where(sql`${t.deletedAt} is null`),
  }),
)

/* ── end CC-01 ── */

/* ── MM-11 · Promotions and discount codes (N32) ── */

/** One discount code an organization runs.
 *
 *  Org-level, never per branch (`branch_id IS NULL`): a promotion is advertised
 *  across the whole company and a customer who uses it at one branch must not
 *  find it unknown at another, which is what a branch-scoped code would mean.
 *
 *  **`redeemed_count` is a counter the insert guard owns.** It is not a figure
 *  a route writes and not one a report recomputes: `drizzle/0097`'s guard
 *  trigger takes the row lock, refuses a redemption past `max_redemptions`, and
 *  only then increments — so two advisors applying the last remaining use of a
 *  code at the same instant cannot both win, whichever order they reach the
 *  database in. The CHECK constraint below restates the cap as a declared
 *  invariant, so even a write that skipped the trigger cannot leave the counter
 *  above the cap.
 *
 *  `max_redemptions` null is unlimited; `max_per_customer` null is unlimited
 *  for one customer. Both are real limits only when set — a very large number
 *  standing in for "unlimited" would silently become a limit the day somebody
 *  raised it. */
export const discountCodes = pgTable(
  'discount_codes',
  {
    ...tenant,
    /** Normalized on the way in: trimmed, upper-cased, spaces and dashes
     *  stripped. Unique per organization. */
    code: varchar('code', { length: 24 }).notNull(),
    label: varchar('label', { length: 200 }).notNull(),
    labelAr: varchar('label_ar', { length: 200 }),
    /** `percent` · `fixed`. */
    kind: varchar('kind', { length: 16 }).notNull(),
    /** Basis points when `kind` is `percent` (1500 = 15 %), halalas when it is
     *  `fixed`. */
    value: integer('value').notNull(),
    /** The most one document may be discounted by this code, whatever the value
     *  works out to. Null = no ceiling. */
    maxDiscountHalalas: money('max_discount_halalas'),
    /** The subtotal a document must reach before this code applies. Null = any. */
    minSubtotalHalalas: money('min_subtotal_halalas'),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    /** Total redemptions across the organization. Null = unlimited. */
    maxRedemptions: integer('max_redemptions'),
    /** Redemptions one customer may hold. Null = unlimited. */
    maxPerCustomer: integer('max_per_customer'),
    /** Live redemptions, counted by the insert guard. */
    redeemedCount: integer('redeemed_count').notNull().default(0),
    /** `active` · `paused`. Pausing stops new redemptions and changes nothing
     *  about what the code already did. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('discount_codes_org_code_idx')
      .on(t.orgId, t.code)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('discount_codes_org_idx').on(t.orgId, t.status),
  }),
)

/** One use of a discount code, against the document that carries it.
 *
 *  The table exists so "how many times was this used" stays answerable after
 *  the code is taken back off a document: releasing stamps `released_at`
 *  rather than deleting the row, so the history of an offer survives a
 *  mistyped code at the counter.
 *
 *  Exactly one of `estimate_id` / `invoice_id` is set — the CHECK in
 *  `drizzle/0097` says so, and the two partial unique indexes below say that a
 *  document carries at most one live code. The counter on `discount_codes` is
 *  what the cap is checked against, so these indexes are about correctness of
 *  the document, not about the cap.
 *
 *  `discount_halalas` is stored, not recomputed: a percentage re-evaluated
 *  against a later subtotal would rewrite what the customer was actually
 *  charged. */
export const discountCodeRedemptions = pgTable(
  'discount_code_redemptions',
  {
    ...tenant,
    discountCodeId: varchar('discount_code_id', { length: ULID_LENGTH }).notNull(),
    /** Null for a walk-in: no per-customer cap can count a customer who does not
     *  exist, and the total cap still applies. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }),
    discountHalalas: money('discount_halalas').notNull(),
    redeemedAt: timestamp('redeemed_at', { withTimezone: true }).notNull().defaultNow(),
    /** Set when the code is taken back off its document. A live redemption is
     *  one with no `released_at`, and only live ones count against a cap. */
    releasedAt: timestamp('released_at', { withTimezone: true }),
    releasedBy: varchar('released_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byCode: index('discount_code_redemptions_code_idx').on(t.orgId, t.discountCodeId),
    /* The per-customer cap is counted through this index on every apply. */
    byCustomer: index('discount_code_redemptions_customer_idx').on(
      t.orgId,
      t.discountCodeId,
      t.customerId,
    ),
    oncePerEstimate: uniqueIndex('discount_code_redemptions_estimate_once_idx')
      .on(t.orgId, t.estimateId)
      .where(sql`${t.estimateId} is not null and ${t.releasedAt} is null`),
    oncePerInvoice: uniqueIndex('discount_code_redemptions_invoice_once_idx')
      .on(t.orgId, t.invoiceId)
      .where(sql`${t.invoiceId} is not null and ${t.releasedAt} is null`),
  }),
)

/* ── end MM-11 ── */

/* ── CC-08: customer notification on every job move ── */

/** One customer-visible move on one job, recorded once (CC-08).
 *
 *  **The unique index is the "one notification per event" guarantee.**
 *  `(org_id, job_card_id, event, source_ref)` is unique, and `source_ref` names
 *  what caused the move (a pause id, the job itself for "started"), so a
 *  retried request or a second server cannot file the same move twice and a
 *  customer is never told a move twice. The inbox row (the in-app/push
 *  boundary) is filed in the same transaction as this row.
 *
 *  `external_outcome` is the honest result of the one SMS/WhatsApp attempt:
 *  `sent_mock` / `accepted` (a transport accepted it — never a delivery),
 *  `unavailable` (provider not configured), `opted_out`, `no_channel`
 *  (customer chose neither), `no_phone`, `failed`. Null until attempted. */
export const jobServiceMoves = pgTable(
  'job_service_moves',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    event: varchar('event', { length: 24 }).notNull(),
    sourceRef: varchar('source_ref', { length: 64 }).notNull(),
    notificationId: varchar('notification_id', { length: ULID_LENGTH }),
    externalChannel: varchar('external_channel', { length: 16 }),
    externalOutcome: varchar('external_outcome', { length: 16 }),
  },
  (t) => ({
    oncePerMove: uniqueIndex('job_service_moves_once_idx').on(t.orgId, t.jobCardId, t.event, t.sourceRef),
    byJob: index('job_service_moves_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/* ── end CC-08 ── */

/* ── GL-05 · Technician part requests ── */

/** A technician's request for more parts on a job (`drizzle/0135`).
 *
 *  `requested → approved | declined`, then `approved → issued`. The approver
 *  holds a role the organization lists under D-096 and is never the
 *  requester (`job_part_requests_independent_chk`); the storekeeper issues the
 *  part through the inventory ledger, and `movement_id` is the
 *  `inventory_movements` row that issue wrote. No price column: a technician
 *  reads this table, and what a part costs is not theirs to see. */
export const jobPartRequests = pgTable(
  'job_part_requests',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /** Denormalised from the job card at request time, never from the body. */
    jobCode: varchar('job_code', { length: 32 }).notNull(),
    vehicleLabel: varchar('vehicle_label', { length: 200 }),
    technicianName: varchar('technician_name', { length: 200 }).notNull(),
    requestedBy: varchar('requested_by', { length: ULID_LENGTH }).notNull(),
    description: varchar('description', { length: 200 }).notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    qty: integer('qty').notNull(),
    reason: varchar('reason', { length: 500 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('requested'),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decisionNote: varchar('decision_note', { length: 500 }),
    issuedBy: varchar('issued_by', { length: ULID_LENGTH }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    issuedPartId: varchar('issued_part_id', { length: ULID_LENGTH }),
    issuedPartSku: varchar('issued_part_sku', { length: 64 }),
    movementId: varchar('movement_id', { length: ULID_LENGTH }),
    /* ── C4 spare parts flow (`drizzle/0172`). Set exactly when the line
     *  belongs to a `parts_requests` row; still no price column — the sale
     *  price and the pick live in `parts_line_prices`. ── */
    partsRequestId: varchar('parts_request_id', { length: ULID_LENGTH }),
    partId: varchar('part_id', { length: ULID_LENGTH }),
    onHandAtRequest: integer('on_hand_at_request'),
    flowState: varchar('flow_state', { length: 24 }),
    /** Units held on the shelf for this line (`parts.reserved`). */
    reservedQty: integer('reserved_qty').notNull().default(0),
    purchaseOrderLineId: varchar('purchase_order_line_id', { length: ULID_LENGTH }),
    issueSource: varchar('issue_source', { length: 24 }),
    issuedToTechnicianId: varchar('issued_to_technician_id', { length: ULID_LENGTH }),
    /** The estimate line the approved part was written to (`drizzle/0174`):
     *  purchase and issue wait for that line's payer decision. */
    estimateLineId: varchar('estimate_line_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('job_part_requests_org_id_key').on(t.orgId, t.id),
    byEstimateLine: index('job_part_requests_estimate_line_idx').on(t.orgId, t.estimateLineId),
    byPartsRequest: index('job_part_requests_parts_request_idx').on(t.orgId, t.partsRequestId),
    byCode: uniqueIndex('job_part_requests_org_code_idx').on(t.orgId, t.code),
    byJob: index('job_part_requests_job_idx').on(t.orgId, t.jobCardId),
    byRequester: index('job_part_requests_requester_idx').on(t.orgId, t.requestedBy),
    open: index('job_part_requests_open_idx')
      .on(t.orgId, t.status)
      .where(sql`${t.status} in ('requested','approved') and ${t.deletedAt} is null`),
  }),
)

/* ── end GL-05 ── */

/* ── CC-03: the technician accepts, rejects or asks for a change (W9 · N20) ── */

/** One offer of one job card to one technician (`drizzle/0116`).
 *
 *  **Assigning is an offer, not a fact.** `POST /jobs/:id/assign` still writes
 *  `job_cards.assigned_tech_id` — the board, the `assigned` data scope and the
 *  technician's own job list all key off that column and none of them change —
 *  and it now also files a row here in `offered`. The technician answers it:
 *  `accepted`, `rejected`, or `change_requested` with what needs to change.
 *
 *  **Why a table and not two columns on `job_cards`.** The answer carries a
 *  reason, the assigner carries a reply, and both are the history of the job:
 *  "offered to Khalid, who could not take it because the lift was down, then
 *  offered to Omar" is three facts about three different moments. Columns on
 *  the card would hold only the latest, and the one before it is exactly what
 *  a supervisor asking "why is this car still here" needs.
 *
 *  **The live offer.** A partial unique index over `(org_id, job_card_id)`
 *  where `superseded_at IS NULL` makes exactly one offer current per job, so a
 *  reassignment cannot leave two offers racing to be answered. Reassigning
 *  stamps `superseded_at` on the outgoing offer rather than deleting it.
 *
 *  **A rejected job returns to the unassigned pool.** The respond route clears
 *  `job_cards.assigned_tech_id` in the same transaction as the rejection, so
 *  the pool is never a derived view that can disagree with the offer.
 *
 *  `user_id` is the technician's linked login, copied at offer time, and is
 *  what `r_own` in 0116 narrows the own/assigned scopes by — a technician sees
 *  the offers made to them and no one else's. It is nullable because
 *  `technicians.user_id` is: a technician with no login cannot be the one to
 *  answer, and the route says so instead of inventing an answer. */
export const jobAssignmentOffers = pgTable(
  'job_assignment_offers',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    /** The job's human code, copied so a notification and a list read without
     *  a join — the same snapshot `job_time_entries` keeps. */
    jobCode: varchar('job_code', { length: 32 }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }).notNull(),
    technicianName: varchar('technician_name', { length: 200 }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }),
    /** `offered` · `accepted` · `rejected` · `change_requested`, moved only
     *  through `JOB_ASSIGNMENT_STATUS_TRANSITIONS`. */
    status: varchar('status', { length: 24 }).notNull().default('offered'),
    /** The technician's reason. Required by a CHECK for `rejected` and
     *  `change_requested`; null while the offer is unanswered. */
    reason: text('reason'),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    /** The assigner's reply to a change request. Writing it re-offers the job,
     *  so `status` goes back to `offered` with the reply kept here. */
    answer: text('answer'),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
    /** The user who made the offer — the one notified of the answer. */
    offeredBy: varchar('offered_by', { length: ULID_LENGTH }).notNull(),
    /** Set when a later offer replaces this one. Null is the live offer. */
    supersededAt: timestamp('superseded_at', { withTimezone: true }),
  },
  (t) => ({
    live: uniqueIndex('job_assignment_offers_live_idx')
      .on(t.orgId, t.jobCardId)
      .where(sql`${t.supersededAt} is null and ${t.deletedAt} is null`),
    byJob: index('job_assignment_offers_job_idx').on(t.orgId, t.jobCardId),
    byTech: index('job_assignment_offers_tech_idx').on(t.orgId, t.technicianId, t.status),
    byUser: index('job_assignment_offers_user_idx').on(t.orgId, t.userId),
    byOrg: index('job_assignment_offers_org_idx').on(t.orgId, t.branchId),
  }),
)

/* ── end CC-03 ── */
/* ── V5-04: data retention ─────────────────────────────────────────────────── */

/** One retention policy per (tenant, data class) — V5-04.
 *
 *  The class vocabulary is the contract's `DATA_CLASSES`, and the classes the
 *  law requires us to keep carry `exempt: true` there. A policy on an exempt
 *  class is refused by the route and skipped by the job, and the CHECK below
 *  refuses it in the database too, naming the four classes in the one place
 *  SQL can see them. Three layers for one rule, because the failure this
 *  prevents — a tenant quietly erasing a statutory record — is not one anybody
 *  can put back.
 *
 *  **No period ships.** `retention_months` is nullable with no default, and a
 *  policy acts only when it is set, `enabled` is true, *and* someone has
 *  recorded that counsel confirmed it. The three are independent on purpose:
 *  the cost of this job running when it should not is data nobody can get
 *  back. `RETENTION_COUNSEL_NOTICE` is the wording both the API and the screen
 *  put beside every period. */
export const retentionPolicies = pgTable(
  'retention_policies',
  {
    ...tenant,
    /** A `DataClassId`. Not an enum column: the taxonomy is the contract's,
     *  and a class added there must not need a migration to be usable. The
     *  CHECK below pins only the exempt ones, which is the half that matters. */
    dataClass: varchar('data_class', { length: 48 }).notNull(),
    /** Months, counted from the class's own date. Null = no period set. */
    retentionMonths: integer('retention_months'),
    /** `anonymise` · `archive`. */
    action: varchar('action', { length: 16 }).notNull().default('anonymise'),
    enabled: boolean('enabled').notNull().default(false),
    /** When someone recorded that counsel confirmed this period, and who. Null
     *  until they do, and the job does not act while it is null. */
    counselConfirmedAt: timestamp('counsel_confirmed_at', { withTimezone: true }),
    counselConfirmedBy: varchar('counsel_confirmed_by', { length: ULID_LENGTH }),
    /** What counsel said. Required by the contract when confirming: a
     *  confirmation with no reference cannot be relied on later. */
    counselNote: text('counsel_note'),
  },
  (t) => ({
    /** One policy per class per tenant, so a class cannot carry two periods. */
    classPerOrg: uniqueIndex('retention_policies_org_class_idx').on(t.orgId, t.dataClass),
  }),
)

/** One row per retention run per tenant — what the job did, and when.
 *
 *  The admin screen's "last run" reads the newest of these. A run is recorded
 *  whether or not it changed anything: "the job ran last night and nothing was
 *  due" and "the job has not run" are different facts, and an administrator
 *  deciding whether retention is working needs to tell them apart. */
export const retentionRuns = pgTable(
  'retention_runs',
  {
    ...tenant,
    /** `schedule` · `manual`. */
    trigger: varchar('trigger', { length: 16 }).notNull(),
    /** `completed` · `failed`. `completed` with a non-zero `classes_failed` is
     *  the normal partial case: one class's failure does not stop the others,
     *  and the per-class error is on the item row. */
    status: varchar('status', { length: 16 }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    rowsAnonymised: integer('rows_anonymised').notNull().default(0),
    rowsArchived: integer('rows_archived').notNull().default(0),
    classesActed: integer('classes_acted').notNull().default(0),
    classesSkipped: integer('classes_skipped').notNull().default(0),
    classesFailed: integer('classes_failed').notNull().default(0),
  },
  (t) => ({
    /** The screen reads the newest run for the tenant. */
    recent: index('retention_runs_org_started_idx').on(t.orgId, t.startedAt),
  }),
)

/** What a run decided about one class. One row per class per run, including
 *  the classes it passed over — with the reason, because a run that reported
 *  "0 rows" without saying why is indistinguishable from a job that is
 *  quietly broken. */
export const retentionRunItems = pgTable(
  'retention_run_items',
  {
    ...tenant,
    runId: varchar('run_id', { length: ULID_LENGTH }).notNull(),
    dataClass: varchar('data_class', { length: 48 }).notNull(),
    /** Null when the class was skipped — there was no action to take. */
    action: varchar('action', { length: 16 }),
    rowsAffected: integer('rows_affected').notNull().default(0),
    /** A `RetentionSkipReason`, or null when the class was acted on. Exactly
     *  one of `skip_reason` and "acted" is true, which the CHECK pins. */
    skipReason: varchar('skip_reason', { length: 32 }),
    /** The driver's message when this class failed. */
    error: text('error'),
  },
  (t) => ({
    byRun: index('retention_run_items_run_idx').on(t.orgId, t.runId),
    /** One item per class per run: a replayed write cannot double-report. */
    classPerRun: uniqueIndex('retention_run_items_run_class_idx').on(t.orgId, t.runId, t.dataClass),
  }),
)

/** Every row the job has already handled — the ledger that makes the job
 *  idempotent, and the archive, in one table.
 *
 *  **Idempotency lives here, not in the job's control flow.** Each eraser's
 *  candidate query excludes rows that already have an entry, and the unique
 *  index below means a concurrent or replayed run inserts nothing rather than
 *  anonymising twice. A second pass over the same data is therefore a no-op
 *  in the database's own terms, which is what `tests/retention.test.ts` proves
 *  by running the job twice and comparing.
 *
 *  **It is also the archive.** For `archive`, `snapshot` holds the whole
 *  source row as it was before anonymisation — that is what makes `archive`
 *  honestly different from `anonymise` rather than a second word for it. For
 *  `anonymise`, the snapshot is null by design: the point of anonymising is
 *  that the details are gone, so keeping a copy beside it would undo the act.
 *  The CHECK pins that correspondence, so the table cannot drift into holding
 *  a copy of data a tenant believes was anonymised.
 *
 *  Append-only, like `audit_log` and `marketing_consent_records`: the grants
 *  in `scripts/migrate.ts` withhold UPDATE and DELETE from the application
 *  role, because a ledger that can be edited is not evidence that anything
 *  was erased. */
export const retentionErasures = pgTable(
  'retention_erasures',
  {
    ...tenant,
    dataClass: varchar('data_class', { length: 48 }).notNull(),
    /** The table the handled row lives in — one of the class's own `tables`. */
    sourceTable: varchar('source_table', { length: 64 }).notNull(),
    sourceId: varchar('source_id', { length: ULID_LENGTH }).notNull(),
    /** `anonymise` · `archive`. */
    action: varchar('action', { length: 16 }).notNull(),
    /** Which feature did it — `retention_run` or `erasure_request` (0105).
     *
     *  Both write here, and that is the point: the ledger is what makes the
     *  two **idempotent with respect to each other**. A row the retention job
     *  already anonymised is not erased a second time by a data-subject
     *  request, and the request's response can honestly say it was already
     *  gone rather than claiming to have just erased it. */
    erasedBy: varchar('erased_by', { length: 16 }).notNull().default('retention_run'),
    /** The retention run that did it. Null when `erased_by` is
     *  `erasure_request`. Kept so the admin screen can show a run's work, and
     *  so a row's handling can be traced to the policy in force then. */
    runId: varchar('run_id', { length: ULID_LENGTH }),
    /** The erasure request that did it (OC-03). Null for a retention run. */
    requestId: varchar('request_id', { length: ULID_LENGTH }),
    erasedAt: timestamp('erased_at', { withTimezone: true }).notNull().defaultNow(),
    /** The pre-anonymisation row, for `archive` only. Null for `anonymise`. */
    snapshot: jsonb('snapshot'),
  },
  (t) => ({
    /** The idempotency guarantee. See the header. */
    oncePerRow: uniqueIndex('retention_erasures_once_idx').on(
      t.orgId,
      t.dataClass,
      t.sourceTable,
      t.sourceId,
    ),
    byRun: index('retention_erasures_run_idx').on(t.orgId, t.runId),
    byRequest: index('retention_erasures_request_idx').on(t.orgId, t.requestId),
  }),
)

/* ── end V5-04 ── */

/* ── OC-03: consent and data-subject erasure ───────────────────────────────── */

/** A data subject's erasure request — OC-03.
 *
 *  The request-based half of the same erasure retention does on a clock. Both
 *  act through the `DataClassEraser` port over the same `DATA_CLASSES`
 *  taxonomy, and both record what they did in `retention_erasures`; what
 *  differs is the trigger (a person, not a date) and the two things a person
 *  brings with them that a schedule does not:
 *
 *  **1. An identity to establish.** Erasing on an unverified request is how a
 *  system is talked into deleting someone else's data, so a request cannot be
 *  executed until `identity_verified_at` is set. The check runs through the
 *  `IdentityVerifier` port (`gov/ports/identity-verifier.ts`, register row
 *  G-01). Only the `manual` adapter exists — a staff member looks at the
 *  person's document and records what they saw — and asking for the official
 *  one answers 503 `GovAccessNotConfigured`, because no government access is
 *  configured. No code path here marks an identity verified without a source
 *  behind it.
 *
 *  **2. A response to give.** A request over an exempt class cannot simply be
 *  skipped the way the nightly job skips it: the person is owed an answer
 *  naming the obligation. Each class's outcome is recorded on
 *  `erasure_request_items`, including the classes that were refused and why,
 *  so the response is assembled from what actually happened rather than
 *  written by hand afterwards.
 *
 *  **Nothing here decides a legal question.** Whether retaining a record
 *  under a statutory obligation is a sufficient answer to a data subject, and
 *  what must be said when it is, is for counsel —
 *  `docs/gov-access/identity-verification.md` records it as open. */
export const erasureRequests = pgTable(
  'erasure_requests',
  {
    ...tenant,
    /** The `customers` row the request is about. Resolved by staff when the
     *  request is logged: a request names a person, and a person is a customer
     *  record here. Null until they resolve it, so a request can be logged the
     *  moment it arrives rather than held until someone finds the record. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    /** The name and contact the requester gave, as they gave them — what was
     *  received, not what was matched. Kept distinct from the customer row on
     *  purpose: "the person who wrote in" and "the record we think they are"
     *  are different facts, and conflating them is how the wrong record gets
     *  erased. */
    requesterName: varchar('requester_name', { length: 200 }).notNull(),
    requesterContact: varchar('requester_contact', { length: 254 }).notNull(),
    /** How it arrived: `portal` · `email` · `phone` · `in_person` · `letter`. */
    channel: varchar('channel', { length: 16 }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    /** `received` · `identity_pending` · `identity_verified` · `completed` ·
     *  `refused`. The lifecycle is in the contract
     *  (`ERASURE_REQUEST_STATUS_TRANSITIONS`); the CHECK pins the vocabulary. */
    status: varchar('status', { length: 24 }).notNull().default('received'),
    /** What the requester asked for, in their words. */
    requestNote: text('request_note'),
    /** The identity check. `verification_source` is an `IdentityVerifier` id —
     *  `manual` today; `gov_api` is reserved and no code path writes it. */
    identityVerifiedAt: timestamp('identity_verified_at', { withTimezone: true }),
    identityVerifiedBy: varchar('identity_verified_by', { length: ULID_LENGTH }),
    identityVerificationSource: varchar('identity_verification_source', { length: 16 }),
    /** How the identity was established. Required by the contract and by the
     *  CHECK: an unexplained "verified" on a request that then erases somebody's
     *  data is the one audit trail that must never be empty. */
    identityVerificationNote: text('identity_verification_note'),
    /** When the erasure ran, and who pressed it. */
    completedAt: timestamp('completed_at', { withTimezone: true }),
    completedBy: varchar('completed_by', { length: ULID_LENGTH }),
    /** Why the request was refused, when it was. Required with the status. */
    refusedAt: timestamp('refused_at', { withTimezone: true }),
    refusedBy: varchar('refused_by', { length: ULID_LENGTH }),
    refusalReason: text('refusal_reason'),
  },
  (t) => ({
    byOrg: index('erasure_requests_org_idx').on(t.orgId, t.status, t.receivedAt),
    bySubject: index('erasure_requests_customer_idx').on(t.orgId, t.customerId),
  }),
)

/** What the request did about one data class, and why — OC-03.
 *
 *  One row per class per request, including the classes nothing happened to,
 *  for the reason `retention_run_items` carries its skips: a response that
 *  listed only what was erased would leave the person unable to tell "we hold
 *  nothing of this kind about you" from "we are keeping it and not saying so".
 *
 *  `outcome` is the honest vocabulary:
 *
 *  - `erased` — rows were anonymised or archived; `rows_affected` says how many.
 *  - `nothing_held` — the class holds no row for this subject.
 *  - `already_erased` — the rows were already in `retention_erasures`, from the
 *    retention job or an earlier request. Not the same as `erased`: this
 *    request did not do it, and the response should not claim it did.
 *  - `retained_by_law` — the class is exempt. `reason` carries the obligation
 *    from the taxonomy, which is what the person is owed.
 *  - `not_linkable` — the class holds no link to a data subject, so its rows
 *    cannot be attributed to this person. `leads` is the case: see
 *    `DataClassEraser.subjectColumn`.
 *  - `failed` — the eraser raised; `reason` carries the message. */
export const erasureRequestItems = pgTable(
  'erasure_request_items',
  {
    ...tenant,
    requestId: varchar('request_id', { length: ULID_LENGTH }).notNull(),
    dataClass: varchar('data_class', { length: 48 }).notNull(),
    outcome: varchar('outcome', { length: 24 }).notNull(),
    rowsAffected: integer('rows_affected').notNull().default(0),
    /** Required for `retained_by_law`, `not_linkable` and `failed` — the three
     *  outcomes that owe the person or the reviewer an explanation. */
    reason: text('reason'),
  },
  (t) => ({
    byRequest: index('erasure_request_items_request_idx').on(t.orgId, t.requestId),
    /** One item per class per request: a replayed write cannot double-report. */
    classPerRequest: uniqueIndex('erasure_request_items_request_class_idx').on(
      t.orgId,
      t.requestId,
      t.dataClass,
    ),
  }),
)

/* ── end OC-03: the erasure-request half, from V5-04/#152 ── */

/* ───────────────────────────────── OC-03 (N50): PDPL consent and requests ──
 *
 * `drizzle/0103_pdpl_consent_and_requests.sql` is the source of truth for the
 * policies, the CHECKs and the append-only triggers; these definitions only
 * type the columns. The field-by-field erasure plan is
 * `docs/pdpl-erasure-plan.md`. */

/** The consent register's own store — for purposes that have no other one.
 *
 *  **Two purposes are deliberately absent.** `ai_processing` lives in
 *  `aiOrgSettings.pdplOptIn` / `consentAt` / `consentBy` (0041) and `marketing`
 *  lives in `marketingConsentRecords` (0091); the register endpoint reads both
 *  from there, and a CHECK on this table refuses either purpose so the product
 *  cannot end up with two answers to "did they consent". What this table holds
 *  is `attendance_location`: 0093 captures a coordinate on a punch and shows
 *  the branch's PDPL notice, and nothing until now recorded the employee's
 *  answer to it.
 *
 *  Append-only, like `marketingConsentRecords`: a withdrawal is a new row
 *  carrying `withdrawnAt`, never an edit of the grant, so the newest row for a
 *  subject × purpose × channel is the whole answer. `subjectId` points at
 *  `organizations`, `customers` or `users` by `subjectKind`, so it carries no
 *  foreign key — the writer resolves the subject under RLS first. */
export const consentRecords = pgTable(
  'consent_records',
  {
    ...tenant,
    /** `organization` · `customer` · `employee`. */
    subjectKind: varchar('subject_kind', { length: 16 }).notNull(),
    subjectId: varchar('subject_id', { length: ULID_LENGTH }).notNull(),
    /** `attendance_location` — the purposes stored here. */
    purpose: varchar('purpose', { length: 32 }).notNull(),
    /** `platform` · `email` · `sms` · `whatsapp`. */
    channel: varchar('channel', { length: 16 }).notNull().default('platform'),
    /** The notice wording the decision was taken against. */
    textVersion: varchar('text_version', { length: 16 }).notNull(),
    /** Exactly one of these two is set (`consent_records_decision_check`). */
    grantedAt: timestamp('granted_at', { withTimezone: true }),
    withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
    /** `ai_settings` · `portal_toggle` · `attendance_notice` · `staff_recorded`. */
    source: varchar('source', { length: 24 }).notNull(),
    /** Where an off-system decision came from. Required for `staff_recorded`,
     *  which has no other evidence. */
    note: text('note'),
  },
  (t) => ({
    latest: index('consent_records_latest_idx').on(
      t.orgId,
      t.subjectKind,
      t.subjectId,
      t.purpose,
      t.channel,
      t.createdAt,
    ),
    byOrg: index('consent_records_org_idx').on(t.orgId, t.purpose, t.createdAt),
  }),
)

/** The per-tenant response period, and nothing else.
 *
 *  `responseDays` is **nullable with no default on purpose**: a PDPL response
 *  period is a question for counsel in the tenant's jurisdiction, and a default
 *  here would be this product asserting a deadline it has no authority to
 *  assert. Unset means no request of this tenant's carries a due date at all. */
export const pdplRequestSettings = pgTable(
  'pdpl_request_settings',
  {
    ...tenant,
    responseDays: integer('response_days'),
  },
  (t) => ({
    orgUnique: uniqueIndex('pdpl_request_settings_org_idx').on(t.orgId),
  }),
)

/** A data subject's access, correction or erasure request.
 *
 *  `dueOn` and `responseDaysApplied` are both set or both null
 *  (`data_subject_requests_due_on_requires_period_check`), so a reader can
 *  always reconstruct how a due date was arrived at and can never be shown one
 *  the product invented.
 *
 *  `type` is `access | correction`. Erasure is V5-04 / #152's
 *  `erasure_requests`, and is deliberately not a second record here. */
export const dataSubjectRequests = pgTable(
  'data_subject_requests',
  {
    ...tenant,
    /** `organization` · `customer` · `employee`. */
    subjectKind: varchar('subject_kind', { length: 16 }).notNull(),
    subjectId: varchar('subject_id', { length: ULID_LENGTH }).notNull(),
    /** `access` · `correction`. Erasure lives in `erasureRequests`. */
    type: varchar('type', { length: 16 }).notNull(),
    /** `received` · `verifying` · `in_progress` · `completed` · `refused`
     *  · `withdrawn` (`DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS`). */
    status: varchar('status', { length: 16 }).notNull().default('received'),
    detail: text('detail').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    dueOn: date('due_on'),
    responseDaysApplied: integer('response_days_applied'),
    handledBy: varchar('handled_by', { length: ULID_LENGTH }),
    outcomeNote: text('outcome_note'),
  },
  (t) => ({
    queue: index('data_subject_requests_queue_idx').on(t.orgId, t.status, t.dueOn),
    bySubject: index('data_subject_requests_subject_idx').on(
      t.orgId,
      t.subjectKind,
      t.subjectId,
      t.createdAt,
    ),
    /** One open request of a kind per subject: a double click is not two asks,
     *  and two open erasures would race each other through the anonymiser. */
    oneOpen: uniqueIndex('data_subject_requests_one_open_idx')
      .on(t.orgId, t.subjectKind, t.subjectId, t.type)
      .where(sql`${t.status} in ('received','verifying','in_progress') and ${t.deletedAt} is null`),
  }),
)

/* ── end OC-03 ── */

/** Odoo's `account.tax` (finance F1-06, `drizzle/0152`): org-level
 *  (`account_taxes_org_level` CHECK, SQL only). `amountBps` is basis points for
 *  a `percent` tax and halalas for a `fixed` one. `treatment` is the stored
 *  e-invoice category (standard / zero_rated / exempt / out_of_scope). Archived
 *  with `active`; deletable only while no line names it. */
export const accountTaxes = pgTable(
  'account_taxes',
  {
    ...tenant,
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    /** `sale` · `purchase` · `none` (CHECKed). */
    typeTaxUse: varchar('type_tax_use', { length: 16 }).notNull(),
    /** `percent` · `fixed` (CHECKed). */
    amountType: varchar('amount_type', { length: 16 }).notNull().default('percent'),
    amountBps: bigint('amount_bps', { mode: 'number' }).notNull(),
    treatment: varchar('treatment', { length: 16 }).notNull(),
    accountId: varchar('account_id', { length: ULID_LENGTH }),
    refundAccountId: varchar('refund_account_id', { length: ULID_LENGTH }),
    priceInclude: boolean('price_include').notNull().default(false),
    sequence: integer('sequence').notNull().default(0),
    active: boolean('active').notNull().default(true),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('account_taxes_org_code_idx')
      .on(t.orgId, t.code)
      .where(sql`${t.deletedAt} is null`),
    byUse: index('account_taxes_org_use_idx').on(t.orgId, t.typeTaxUse),
    orgScopedId: uniqueIndex('account_taxes_org_id_key').on(t.orgId, t.id),
    account: foreignKey({
      name: 'account_taxes_account_fk',
      columns: [t.orgId, t.accountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    refundAccount: foreignKey({
      name: 'account_taxes_refund_account_fk',
      columns: [t.orgId, t.refundAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

/** The boxes of the VAT return a tax reports into (Odoo's tax tags,
 *  simplified). Org-level. Read-only through the API. */
export const taxGrids = pgTable(
  'tax_grids',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    /** `base` · `tax` (CHECKed). */
    kind: varchar('kind', { length: 8 }).notNull(),
    /** `-1` or `1` (CHECKed). */
    sign: smallint('sign').notNull().default(1),
  },
  (t) => ({
    codePerOrg: uniqueIndex('tax_grids_org_code_idx')
      .on(t.orgId, t.code)
      .where(sql`${t.deletedAt} is null`),
    orgScopedId: uniqueIndex('tax_grids_org_id_key').on(t.orgId, t.id),
  }),
)

/** Which grid a tax reports into on an invoice or a refund, as a base or as
 *  a tax amount (Odoo's repartition lines, simplified). Org-level. */
export const accountTaxGrids = pgTable(
  'account_tax_grids',
  {
    ...tenant,
    taxId: varchar('tax_id', { length: ULID_LENGTH }).notNull(),
    gridId: varchar('grid_id', { length: ULID_LENGTH }).notNull(),
    /** `invoice` · `refund` (CHECKed). */
    appliesTo: varchar('applies_to', { length: 8 }).notNull(),
    /** `base` · `tax` (CHECKed). */
    kind: varchar('kind', { length: 8 }).notNull(),
  },
  (t) => ({
    unique: uniqueIndex('account_tax_grids_unique_idx').on(t.orgId, t.taxId, t.gridId, t.appliesTo, t.kind),
    byGrid: index('account_tax_grids_grid_idx').on(t.orgId, t.gridId),
    tax: foreignKey({
      name: 'account_tax_grids_tax_fk',
      columns: [t.orgId, t.taxId],
      foreignColumns: [accountTaxes.orgId, accountTaxes.id],
    }).onDelete('restrict'),
    grid: foreignKey({
      name: 'account_tax_grids_grid_fk',
      columns: [t.orgId, t.gridId],
      foreignColumns: [taxGrids.orgId, taxGrids.id],
    }).onDelete('restrict'),
  }),
)

/* ── finance F1-07: payments and matching (`drizzle/0153`) ── */

/** Odoo's `account.payment.method.line`: how money of one method moves through
 *  one journal in one direction. `paymentAccountId` NULL means the outstanding
 *  account of the direction (`outstandingReceipts` / `outstandingPayments`);
 *  the cash lines name the journal's own account. A line with a branch wins
 *  over the organization's for the same journal, method and direction
 *  (`r_branch` as on `journal_entries`). CHECKs on `payment_type` and
 *  `method_code` are SQL only. */
export const paymentMethodLines = pgTable(
  'payment_method_lines',
  {
    ...tenant,
    journalId: varchar('journal_id', { length: ULID_LENGTH }).notNull(),
    /** The contract's `PAYMENT_METHOD_CODES` (CHECKed). */
    methodCode: varchar('method_code', { length: 32 }).notNull(),
    /** `inbound` · `outbound` (CHECKed). */
    paymentType: varchar('payment_type', { length: 16 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    paymentAccountId: varchar('payment_account_id', { length: ULID_LENGTH }),
    sequence: integer('sequence').notNull().default(10),
    active: boolean('active').notNull().default(true),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('payment_method_lines_org_id_key').on(t.orgId, t.id),
    orgLevelUnique: uniqueIndex('payment_method_lines_org_level_unique_idx')
      .on(t.orgId, t.journalId, t.methodCode, t.paymentType)
      .where(sql`${t.deletedAt} is null and ${t.branchId} is null`),
    branchUnique: uniqueIndex('payment_method_lines_branch_unique_idx')
      .on(t.orgId, t.journalId, t.methodCode, t.paymentType, t.branchId)
      .where(sql`${t.deletedAt} is null and ${t.branchId} is not null`),
    byMethod: index('payment_method_lines_org_method_idx').on(t.orgId, t.methodCode, t.paymentType),
    journal: foreignKey({
      name: 'payment_method_lines_journal_fk',
      columns: [t.orgId, t.journalId],
      foreignColumns: [accountJournals.orgId, accountJournals.id],
    }).onDelete('restrict'),
    paymentAccount: foreignKey({
      name: 'payment_method_lines_payment_account_fk',
      columns: [t.orgId, t.paymentAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

/** Odoo's `account.payment`. Written by the Register Payment wizard and by
 *  every counter route that moves money (`source` / `source_id` name the
 *  legacy row it mirrors, convention only). `moveId` is its own entry;
 *  `reversalMoveId` the entry that reversed it on cancel. The payment's money
 *  never changes after it is written: a mistake is cancelled (reversed) and
 *  registered again. CHECKs on the enums and `amount_halalas > 0` are SQL only. */
export const accountPayments = pgTable(
  'account_payments',
  {
    ...tenant,
    /** `inbound` · `outbound` (CHECKed). */
    paymentType: varchar('payment_type', { length: 16 }).notNull(),
    /** `customer` · `supplier` (CHECKed). */
    partnerType: varchar('partner_type', { length: 16 }).notNull(),
    /** Nullable as in Odoo: a walk-in invoice has no customer, so no partner. */
    partnerId: varchar('partner_id', { length: ULID_LENGTH }),
    journalId: varchar('journal_id', { length: ULID_LENGTH }).notNull(),
    paymentMethodLineId: varchar('payment_method_line_id', { length: ULID_LENGTH }),
    amountHalalas: money('amount_halalas').notNull(),
    paymentDate: date('payment_date').notNull(),
    memo: text('memo'),
    reference: varchar('reference', { length: 64 }),
    /** `draft` · `in_process` · `paid` · `canceled` · `rejected` (CHECKed). */
    state: varchar('state', { length: 16 }).notNull().default('in_process'),
    moveId: varchar('move_id', { length: ULID_LENGTH }),
    reversalMoveId: varchar('reversal_move_id', { length: ULID_LENGTH }),
    source: varchar('source', { length: 32 }),
    sourceId: varchar('source_id', { length: ULID_LENGTH }),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('account_payments_org_id_key').on(t.orgId, t.id),
    byPartner: index('account_payments_org_partner_idx').on(t.orgId, t.partnerId),
    byJournal: index('account_payments_org_journal_idx').on(t.orgId, t.journalId),
    byState: index('account_payments_org_state_idx').on(t.orgId, t.state),
    byDate: index('account_payments_org_date_idx').on(t.orgId, t.paymentDate),
    byMove: index('account_payments_org_move_idx').on(t.orgId, t.moveId),
    bySource: index('account_payments_org_source_idx').on(t.orgId, t.source, t.sourceId),
    partner: foreignKey({
      name: 'account_payments_partner_fk',
      columns: [t.orgId, t.partnerId],
      foreignColumns: [partners.orgId, partners.id],
    }).onDelete('restrict'),
    journal: foreignKey({
      name: 'account_payments_journal_fk',
      columns: [t.orgId, t.journalId],
      foreignColumns: [accountJournals.orgId, accountJournals.id],
    }).onDelete('restrict'),
    methodLine: foreignKey({
      name: 'account_payments_method_line_fk',
      columns: [t.orgId, t.paymentMethodLineId],
      foreignColumns: [paymentMethodLines.orgId, paymentMethodLines.id],
    }).onDelete('restrict'),
    move: foreignKey({
      name: 'account_payments_move_fk',
      columns: [t.orgId, t.moveId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
    reversalMove: foreignKey({
      name: 'account_payments_reversal_move_fk',
      columns: [t.orgId, t.reversalMoveId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
  }),
)

/** Odoo's `account.partial.reconcile`: `amountHalalas` of a debit line matched
 *  against the same amount of a credit line. `fullReconcileNumber` is the
 *  group's matching number once every line of it has nothing left open (Odoo's
 *  `account.full.reconcile`). Written and deleted only by
 *  `accounting/reconcile.ts`. CHECKs (`amount_halalas > 0`, two distinct
 *  lines) are SQL only. */
export const journalLinePartialReconciles = pgTable(
  'journal_line_partial_reconciles',
  {
    ...tenant,
    debitLineId: varchar('debit_line_id', { length: ULID_LENGTH }).notNull(),
    creditLineId: varchar('credit_line_id', { length: ULID_LENGTH }).notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    fullReconcileNumber: varchar('full_reconcile_number', { length: 16 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('journal_line_partial_reconciles_org_id_key').on(t.orgId, t.id),
    byDebit: index('journal_line_partial_reconciles_debit_idx').on(t.orgId, t.debitLineId),
    byCredit: index('journal_line_partial_reconciles_credit_idx').on(t.orgId, t.creditLineId),
    byFull: index('journal_line_partial_reconciles_full_idx').on(t.orgId, t.fullReconcileNumber),
    debitLine: foreignKey({
      name: 'journal_line_partial_reconciles_debit_line_fk',
      columns: [t.orgId, t.debitLineId],
      foreignColumns: [journalLines.orgId, journalLines.id],
    }).onDelete('restrict'),
    creditLine: foreignKey({
      name: 'journal_line_partial_reconciles_credit_line_fk',
      columns: [t.orgId, t.creditLineId],
      foreignColumns: [journalLines.orgId, journalLines.id],
    }).onDelete('restrict'),
  }),
)

/* ── finance F1-08: Odoo external ids (`drizzle/0154`) ── */

/** Odoo's `ir.model.data` for the Odoo import: which record of ours an Odoo
 *  export row (its `id` column) made, so a second run of the same file updates
 *  rows and never duplicates them. Org-level (`odoo_external_ids_org_level`
 *  CHECK, SQL only, as are the `model`, `salis_table` and model↔table CHECKs).
 *  `salisId` is polymorphic — one of four tables, named by `salisTable` — so it
 *  has no foreign key; the same id is also written to the record's own
 *  `odoo_external_id` column. */
export const odooExternalIds = pgTable(
  'odoo_external_ids',
  {
    ...tenant,
    /** The Odoo model: `account.account` · `account.group` · `res.partner` ·
     *  `account.payment.term`. */
    model: varchar('model', { length: 32 }).notNull(),
    odooXmlId: varchar('odoo_xml_id', { length: 128 }).notNull(),
    /** `chart_of_accounts` · `account_groups` · `partners` · `payment_terms`. */
    salisTable: varchar('salis_table', { length: 32 }).notNull(),
    salisId: varchar('salis_id', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    xmlIdPerOrg: uniqueIndex('odoo_external_ids_org_xml_idx')
      .on(t.orgId, t.model, t.odooXmlId)
      .where(sql`${t.deletedAt} is null`),
    recordPerOrg: uniqueIndex('odoo_external_ids_org_record_idx')
      .on(t.orgId, t.salisTable, t.salisId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/* ── C4: spare parts flow (`drizzle/0172`, HANDOFF §7, P1–P3) ── */

/** A parts request (PR-YYYY-NNNN) for one job card; its lines are
 *  `job_part_requests` rows. Sent means priced at sale prices, valid to the end
 *  of the branch's local day. CHECKs are SQL only. */
export const partsRequests = pgTable(
  'parts_requests',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    jobCode: varchar('job_code', { length: 32 }).notNull(),
    vehicleLabel: varchar('vehicle_label', { length: 200 }),
    reason: varchar('reason', { length: 500 }).notNull(),
    requestedBy: varchar('requested_by', { length: ULID_LENGTH }).notNull(),
    status: varchar('status', { length: 24 }).notNull().default('open'),
    markupBps: integer('markup_bps'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    sentBy: varchar('sent_by', { length: ULID_LENGTH }),
    priceValidUntil: timestamp('price_valid_until', { withTimezone: true }),
    keepOldParts: boolean('keep_old_parts').notNull().default(false),
    /** Parts for rework (`drizzle/0174`): never billed, no supplement. */
    rework: boolean('rework').notNull().default(false),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    subtotalHalalas: money('subtotal_halalas'),
    vatHalalas: money('vat_halalas'),
    totalHalalas: money('total_halalas'),
  },
  (t) => ({
    orgScopedId: uniqueIndex('parts_requests_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('parts_requests_org_code_idx').on(t.orgId, t.code),
    byJob: index('parts_requests_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** A flow line's sale price and the storekeeper's pick. Staff only. */
export const partsLinePrices = pgTable(
  'parts_line_prices',
  {
    ...tenant,
    partsRequestId: varchar('parts_request_id', { length: ULID_LENGTH }).notNull(),
    jobPartRequestId: varchar('job_part_request_id', { length: ULID_LENGTH }).notNull(),
    /** `stock` · `supplier`. */
    source: varchar('source', { length: 16 }).notNull(),
    saleUnitHalalas: money('sale_unit_halalas'),
    chosenQuoteId: varchar('chosen_quote_id', { length: ULID_LENGTH }),
    chosenBy: varchar('chosen_by', { length: ULID_LENGTH }),
    chosenAt: timestamp('chosen_at', { withTimezone: true }),
  },
  (t) => ({
    perLine: uniqueIndex('parts_line_prices_line_idx').on(t.orgId, t.jobPartRequestId),
    byRequest: index('parts_line_prices_request_idx').on(t.orgId, t.partsRequestId),
  }),
)

/** One RFQ (RFQ-YYYY-NNNN) per non-stock request line. */
export const rfqs = pgTable(
  'rfqs',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    partsRequestId: varchar('parts_request_id', { length: ULID_LENGTH }).notNull(),
    jobPartRequestId: varchar('job_part_request_id', { length: ULID_LENGTH }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('open'),
  },
  (t) => ({
    orgScopedId: uniqueIndex('rfqs_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('rfqs_org_code_idx').on(t.orgId, t.code),
    perLine: uniqueIndex('rfqs_line_idx').on(t.orgId, t.jobPartRequestId).where(sql`${t.deletedAt} is null`),
  }),
)

export const rfqSuppliers = pgTable(
  'rfq_suppliers',
  {
    ...tenant,
    rfqId: varchar('rfq_id', { length: ULID_LENGTH }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    pair: uniqueIndex('rfq_suppliers_pair_idx').on(t.orgId, t.rfqId, t.supplierId),
  }),
)

/** A supplier's quote on an RFQ: what one unit costs us. Never customer-facing. */
export const supplierQuotes = pgTable(
  'supplier_quotes',
  {
    ...tenant,
    rfqId: varchar('rfq_id', { length: ULID_LENGTH }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }).notNull(),
    /** `oem` · `aftermarket`. */
    partKind: varchar('part_kind', { length: 16 }).notNull(),
    unitCostHalalas: money('unit_cost_halalas').notNull(),
    etaDays: integer('eta_days').notNull(),
    note: varchar('note', { length: 500 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('supplier_quotes_org_id_key').on(t.orgId, t.id),
    onePerSupplier: uniqueIndex('supplier_quotes_one_per_supplier_idx')
      .on(t.orgId, t.rfqId, t.supplierId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** The customer's decision on a parts request. Append-only (SQL trigger). */
export const partsCustomerApprovals = pgTable(
  'parts_customer_approvals',
  {
    ...tenant,
    partsRequestId: varchar('parts_request_id', { length: ULID_LENGTH }).notNull(),
    /** `approved` · `rejected`. */
    decision: varchar('decision', { length: 16 }).notNull(),
    approvedLineIds: jsonb('approved_line_ids').$type<string[]>().notNull(),
    declinedLineIds: jsonb('declined_line_ids').$type<string[]>().notNull(),
    keepOldParts: boolean('keep_old_parts').notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    /** `portal` · `app`. */
    channel: varchar('channel', { length: 8 }).notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
    subtotalHalalas: money('subtotal_halalas').notNull(),
    vatHalalas: money('vat_halalas').notNull(),
    totalHalalas: money('total_halalas').notNull(),
    note: varchar('note', { length: 500 }),
  },
  (t) => ({
    byRequest: index('parts_customer_approvals_request_idx').on(t.orgId, t.partsRequestId, t.at),
  }),
)

/** A goods receipt (GRN-YYYY-NNNN), written by
 *  `POST /procurement/purchase-orders/:id/receive`. Its id is the ledger
 *  posting's `source_id`. */
export const goodsReceipts = pgTable(
  'goods_receipts',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    purchaseOrderId: varchar('purchase_order_id', { length: ULID_LENGTH }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    receivedBy: varchar('received_by', { length: ULID_LENGTH }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    photoRefs: jsonb('photo_refs').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    note: text('note'),
  },
  (t) => ({
    orgScopedId: uniqueIndex('goods_receipts_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('goods_receipts_org_code_idx').on(t.orgId, t.code),
    byPo: index('goods_receipts_po_idx').on(t.orgId, t.purchaseOrderId),
  }),
)

/** One received PO line: `accepted = received − damaged` (SQL CHECK). */
export const goodsReceiptLines = pgTable(
  'goods_receipt_lines',
  {
    ...tenant,
    goodsReceiptId: varchar('goods_receipt_id', { length: ULID_LENGTH }).notNull(),
    purchaseOrderLineId: varchar('purchase_order_line_id', { length: ULID_LENGTH }).notNull(),
    jobPartRequestId: varchar('job_part_request_id', { length: ULID_LENGTH }),
    partId: varchar('part_id', { length: ULID_LENGTH }),
    receivedQty: integer('received_qty').notNull(),
    damagedQty: integer('damaged_qty').notNull().default(0),
    acceptedQty: integer('accepted_qty').notNull(),
    binLocation: varchar('bin_location', { length: 32 }),
    unitCostHalalas: money('unit_cost_halalas').notNull(),
  },
  (t) => ({
    orgScopedId: uniqueIndex('goods_receipt_lines_org_id_key').on(t.orgId, t.id),
    byReceipt: index('goods_receipt_lines_receipt_idx').on(t.orgId, t.goodsReceiptId),
    byPoLine: index('goods_receipt_lines_po_line_idx').on(t.orgId, t.purchaseOrderLineId),
  }),
)

/** The supplier invoice's lines against a `supplier_bills` row, written once
 *  and never edited (SQL trigger). */
export const supplierInvoiceLines = pgTable(
  'supplier_invoice_lines',
  {
    ...tenant,
    supplierBillId: varchar('supplier_bill_id', { length: ULID_LENGTH }).notNull(),
    purchaseOrderLineId: varchar('purchase_order_line_id', { length: ULID_LENGTH }).notNull(),
    qty: integer('qty').notNull(),
    unitHalalas: money('unit_halalas').notNull(),
  },
  (t) => ({
    pair: uniqueIndex('supplier_invoice_lines_pair_idx').on(t.orgId, t.supplierBillId, t.purchaseOrderLineId),
  }),
)

/** Parts going back to a supplier (RTN-YYYY-NNNN): damaged on arrival (a GRN
 *  line) or issued and unused (a request line). */
export const supplierReturns = pgTable(
  'supplier_returns',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    reason: varchar('reason', { length: 24 }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    goodsReceiptLineId: varchar('goods_receipt_line_id', { length: ULID_LENGTH }),
    jobPartRequestId: varchar('job_part_request_id', { length: ULID_LENGTH }),
    qty: integer('qty').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('requested'),
    note: varchar('note', { length: 500 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('supplier_returns_org_id_key').on(t.orgId, t.id),
    codePerOrg: uniqueIndex('supplier_returns_org_code_idx').on(t.orgId, t.code),
  }),
)

/** The credit note a supplier return is expected to bring. Expected, not
 *  booked: the supplier's own credit note is the document. */
export const supplierCreditNotesExpected = pgTable(
  'supplier_credit_notes_expected',
  {
    ...tenant,
    supplierReturnId: varchar('supplier_return_id', { length: ULID_LENGTH }).notNull(),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    amountHalalas: money('amount_halalas').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('expected'),
  },
  (t) => ({
    perReturn: uniqueIndex('supplier_credit_notes_expected_return_idx').on(t.orgId, t.supplierReturnId),
  }),
)

// ── Billing core (C3, drizzle/0173) ──
/** Payment → many invoices. Append-only; the database refuses an allocation
 *  past the payment's amount. Every single-invoice payment has one (`direct`). */
export const paymentAllocations = pgTable(
  'payment_allocations',
  {
    ...tenant,
    paymentId: varchar('payment_id', { length: ULID_LENGTH }).notNull(),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    /** `oldest_first` · `explicit` · `direct` (CHECKed). */
    mode: varchar('mode', { length: 16 }).notNull(),
  },
  (t) => ({
    orgScopedId: uniqueIndex('payment_allocations_org_id_key').on(t.orgId, t.id),
    byPayment: index('payment_allocations_payment_idx').on(t.orgId, t.paymentId),
    byInvoice: index('payment_allocations_invoice_idx').on(t.orgId, t.invoiceId),
  }),
)

/** A payer's query of an invoice (statement disputes; a disputed short pay). */
export const invoiceDisputes = pgTable(
  'invoice_disputes',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    reasonCode: varchar('reason_code', { length: 32 }).notNull(),
    note: varchar('note', { length: 2000 }).notNull(),
    amountHalalas: money('amount_halalas'),
    /** `open` · `resolved` (CHECKed); resolved is final. */
    status: varchar('status', { length: 16 }).notNull().default('open'),
    /** `credit_note` · `no_change`. */
    outcome: varchar('outcome', { length: 16 }),
    resolutionNote: varchar('resolution_note', { length: 2000 }),
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    resolvedBy: varchar('resolved_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('invoice_disputes_org_id_key').on(t.orgId, t.id),
    byInvoice: index('invoice_disputes_invoice_idx').on(t.orgId, t.invoiceId),
  }),
)

/** A payer paid less than the invoice. Append-only. */
export const shortPays = pgTable(
  'short_pays',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    receivedHalalas: money('received_halalas').notNull(),
    shortfallHalalas: money('shortfall_halalas').notNull(),
    reason: varchar('reason', { length: 500 }).notNull(),
    /** `accept` · `dispute` (CHECKed). */
    resolution: varchar('resolution', { length: 8 }).notNull(),
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH }),
    disputeId: varchar('dispute_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('short_pays_org_id_key').on(t.orgId, t.id),
    byInvoice: index('short_pays_invoice_idx').on(t.orgId, t.invoiceId),
  }),
)

/* ── Fleet payer flow C5 (`drizzle/0176`–`0179`) ─────────────────────────── */

/** A fleet's request to service one of its vehicles (F1), REQ-YYYY-NNNN.
 *  Cancellable until the vehicle is checked in. */
export const fleetServiceRequests = pgTable(
  'fleet_service_requests',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }).notNull(),
    serviceType: varchar('service_type', { length: 16 }).notNull(),
    complaint: text('complaint').notNull(),
    preferredDate: date('preferred_date').notNull(),
    poNumber: varchar('po_number', { length: 40 }),
    driverName: varchar('driver_name', { length: 120 }).notNull(),
    /** `requested` · `checked_in` · `cancelled` (CHECKed, forward only). */
    status: varchar('status', { length: 16 }).notNull().default('requested'),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelReason: varchar('cancel_reason', { length: 500 }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('fleet_service_requests_org_code_idx').on(t.orgId, t.code),
    byFleet: index('fleet_service_requests_fleet_idx').on(t.orgId, t.fleetId, t.status),
  }),
)

/** The fleet facts of one job card (G1): the check-in record and, for a
 *  plate that arrived with no request, the fleet's walk-in answer. */
export const fleetJobDetails = pgTable(
  'fleet_job_details',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    serviceRequestId: varchar('service_request_id', { length: ULID_LENGTH }),
    poNumber: varchar('po_number', { length: 40 }),
    odometerKm: integer('odometer_km').notNull(),
    fuelLevel: varchar('fuel_level', { length: 16 }).notNull(),
    dropOffDriverName: varchar('drop_off_driver_name', { length: 120 }).notNull(),
    dropOffDriverIdLast4: varchar('drop_off_driver_id_last4', { length: 4 }).notNull(),
    vin: varchar('vin', { length: 17 }),
    /** `[{ slot, mediaId }]`, all six slots. */
    photos: jsonb('photos').notNull().default([]),
    /** `awaiting_fleet_confirmation` · `confirmed` · `declined`; null when the
     *  car came on a request. */
    walkInStatus: varchar('walk_in_status', { length: 32 }),
    walkInDecidedBy: varchar('walk_in_decided_by', { length: ULID_LENGTH }),
    walkInDecidedAt: timestamp('walk_in_decided_at', { withTimezone: true }),
    walkInNote: varchar('walk_in_note', { length: 1000 }),
  },
  (t) => ({
    onePerJob: uniqueIndex('fleet_job_details_job_idx').on(t.orgId, t.jobCardId),
    byFleet: index('fleet_job_details_fleet_idx').on(t.orgId, t.fleetId),
  }),
)

/** Reception asks finance to release a blocked fleet vehicle once (G4/X1),
 *  RLO-YYYY-NNNN. Status moves forward only: pending → approved | declined,
 *  approved → used (by the gate pass it unblocks). Never deleted. */
export const fleetReleaseOverrides = pgTable(
  'fleet_release_overrides',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    invoiceTotalHalalas: money('invoice_total_halalas').notNull(),
    overLimitHalalas: money('over_limit_halalas').notNull(),
    overdueDays: integer('overdue_days'),
    onHold: boolean('on_hold').notNull(),
    reason: varchar('reason', { length: 1000 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    requestedBy: varchar('requested_by', { length: ULID_LENGTH }).notNull(),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decisionNote: varchar('decision_note', { length: 1000 }),
    usedAt: timestamp('used_at', { withTimezone: true }),
    gatePassId: varchar('gate_pass_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('fleet_release_overrides_org_code_idx').on(t.orgId, t.code),
    byJob: index('fleet_release_overrides_job_idx').on(t.orgId, t.jobCardId, t.status),
  }),
)

/** Every collector check at the desk (#15). Append-only. */
export const fleetPickupChecks = pgTable(
  'fleet_pickup_checks',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    collectorName: varchar('collector_name', { length: 120 }).notNull(),
    collectorIdLast4: varchar('collector_id_last4', { length: 4 }).notNull(),
    codeMatches: boolean('code_matches').notNull(),
    differentDriver: boolean('different_driver').notNull(),
  },
  (t) => ({
    byJob: index('fleet_pickup_checks_job_idx').on(t.orgId, t.jobCardId),
  }),
)

/** What the fleet was told, and when — the "fleet notified" record (a wrong
 *  pickup code, a walk-in awaiting confirmation, a supplement reminder).
 *  Append-only; the portal reads it. */
export const fleetEvents = pgTable(
  'fleet_events',
  {
    ...tenant,
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    /** `walk_in_arrived` · `pickup_code_wrong` · `supplement_reminder` ·
     *  `released` · `statement_issued` (CHECKed). */
    kind: varchar('kind', { length: 40 }).notNull(),
    messageEn: text('message_en').notNull(),
    messageAr: text('message_ar').notNull(),
  },
  (t) => ({
    byFleet: index('fleet_events_fleet_idx').on(t.orgId, t.fleetId, t.createdAt),
  }),
)

/** A fleet's monthly statement (F3), STM-YYYY-NNNN: the figures as issued.
 *  Append-only; one per fleet and month. */
export const fleetStatements = pgTable(
  'fleet_statements',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    partnerId: varchar('partner_id', { length: ULID_LENGTH }).notNull(),
    month: varchar('month', { length: 7 }).notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
    dueDate: date('due_date').notNull(),
    openingHalalas: money('opening_halalas').notNull(),
    invoicedCount: integer('invoiced_count').notNull(),
    invoicedHalalas: money('invoiced_halalas').notNull(),
    creditCount: integer('credit_count').notNull(),
    creditHalalas: money('credit_halalas').notNull(),
    paymentsHalalas: money('payments_halalas').notNull(),
    balanceDueHalalas: money('balance_due_halalas').notNull(),
    /** The invoices the statement lists, as issued. */
    invoiceIds: jsonb('invoice_ids').notNull().default([]),
  },
  (t) => ({
    codePerOrg: uniqueIndex('fleet_statements_org_code_idx').on(t.orgId, t.code),
    onePerMonth: uniqueIndex('fleet_statements_fleet_month_idx').on(t.orgId, t.fleetId, t.month),
  }),
)

/** The fleet says it paid (F3); finance allocates it against the bank or
 *  rejects it (X1). Status moves forward only. */
export const fleetPaymentNotices = pgTable(
  'fleet_payment_notices',
  {
    ...tenant,
    fleetId: varchar('fleet_id', { length: ULID_LENGTH }).notNull(),
    statementId: varchar('statement_id', { length: ULID_LENGTH }).notNull(),
    amountMode: varchar('amount_mode', { length: 16 }).notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    method: varchar('method', { length: 16 }).notNull(),
    reference: varchar('reference', { length: 60 }).notNull(),
    receiptMediaId: varchar('receipt_media_id', { length: ULID_LENGTH }),
    status: varchar('status', { length: 16 }).notNull().default('submitted'),
    paymentId: varchar('payment_id', { length: ULID_LENGTH }),
    rejectionReason: varchar('rejection_reason', { length: 500 }),
    handledBy: varchar('handled_by', { length: ULID_LENGTH }),
    handledAt: timestamp('handled_at', { withTimezone: true }),
  },
  (t) => ({
    byFleet: index('fleet_payment_notices_fleet_idx').on(t.orgId, t.fleetId, t.status),
  }),
)

/* ── Insurance payer flow C6 (`drizzle/0180`) ───────────────────────────── */

/** Every insurer decision on a claim (I2): who, which action, the totals it
 *  stood for. Append-only. */
export const insuranceClaimDecisions = pgTable(
  'insurance_claim_decisions',
  {
    ...tenant,
    claimId: varchar('claim_id', { length: ULID_LENGTH }).notNull(),
    versionId: varchar('version_id', { length: ULID_LENGTH }).notNull(),
    /** `approve` · `reject` · `request_surveyor` (CHECKed). */
    action: varchar('action', { length: 24 }).notNull(),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }).notNull(),
    reason: varchar('reason', { length: 1000 }),
    conditions: text('conditions'),
    approvedTotalHalalas: money('approved_total_halalas').notNull(),
    insurerPaysHalalas: money('insurer_pays_halalas').notNull(),
    deductibleHalalas: money('deductible_halalas').notNull(),
    authorizationId: varchar('authorization_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byClaim: index('insurance_claim_decisions_claim_idx').on(t.orgId, t.claimId),
  }),
)

/** An insurer remittance advice (I3), RMT-YYYY-NNNN, recorded as one billing
 *  payment and allocated through billing. Append-only. */
export const insuranceRemittances = pgTable(
  'insurance_remittances',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    insurerPartnerId: varchar('insurer_partner_id', { length: ULID_LENGTH }).notNull(),
    receivedOn: date('received_on').notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    reference: varchar('reference', { length: 60 }).notNull(),
    paymentId: varchar('payment_id', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    codePerOrg: uniqueIndex('insurance_remittances_org_code_idx').on(t.orgId, t.code),
    byInsurer: index('insurance_remittances_insurer_idx').on(t.orgId, t.insurerPartnerId),
  }),
)
