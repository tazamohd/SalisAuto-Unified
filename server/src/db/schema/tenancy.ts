/** Tenancy: plans, per-tenant feature flags, branches, users and their
 *  preferences, departments, settings, recorded org decisions, and the RLS
 *  registers of tenant-owned and owner-narrowed tables. */
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { customers } from './customers-vehicles'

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
     *  assessor's binding (`drizzle/0237`, `app_payer_partner()`). Null for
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

export const departments = pgTable('departments', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  head: varchar('head', { length: 200 }),
  headcount: integer('headcount').notNull().default(0),
  costCenter: varchar('cost_center', { length: 40 }),
  branchLabel: varchar('branch_label', { length: 160 }),
  icon: varchar('icon', { length: 64 }),
})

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
  'appointment_services',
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
  'shift_templates', 'rotation_patterns', 'rotation_pattern_days', 'rotation_assignments',
] as const

/** Tables whose rows narrow further under the `own` / `assigned` / `self`
 *  scopes, and the column that decides ownership. */
export const OWNED_TABLES: Readonly<Record<string, string>> = {
  job_cards: 'assigned_tech_id',
  appointments: 'technician_id',
  crm_tasks: 'created_by',
  user_sessions: 'user_id',
}

/* ── BLK-013 pack P: settings ── */
/** Organization and branch settings (drizzle/0035_org_settings.sql). One
 *  org-level row (`branchId` null) and at most one live override per branch —
 *  both enforced by the partial unique indexes modelled below. Every value
 *  column is nullable: null on the org row is "not configured", null on a
 *  branch row is "inherit". The legal-entity fields (invoice text, locale,
 *  display prefixes), the odometer rollback tolerance and the technician
 *  efficiency target are org-only, held to that by
 *  `org_settings_org_only_fields_chk` (0035, extended by 0175 and 0215). No
 *  VAT rate (deployment configuration, `routes/organization.ts`) and no
 *  status column (no lifecycle). Written only by `routes/org-settings.ts`,
 *  never the generic router — see that file's header for why. */
export const orgSettings = pgTable(
  'org_settings',
  {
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
    /** The efficiency a technician is expected to reach, in whole percent.
     *  Null is "no target set". Org-only. */
    technicianEfficiencyTargetPct: integer('technician_efficiency_target_pct'),
  },
  (t) => ({
    /* One live org row per organization, and one live override per branch —
     * the two partial unique indexes 0035 created. They were declared in the
     * SQL only, because they are partial on `deleted_at` and on
     * `branch_id`, and a schema that did not model them could not say so.
     * A generated `drizzle-kit` migration would have dropped them: the
     * snapshot is the only record of what the database holds, and it did not
     * know about them. Modelled here now, so the schema and the database
     * agree and the next `generate` has nothing to write. */
    orgDefault: uniqueIndex('org_settings_single_default_idx')
      .on(t.orgId)
      .where(sql`${t.branchId} is null and ${t.deletedAt} is null`),
    branchOverride: uniqueIndex('org_settings_branch_override_idx')
      .on(t.orgId, t.branchId)
      .where(sql`${t.branchId} is not null and ${t.deletedAt} is null`),
    efficiencyTarget: check(
      'org_settings_efficiency_target_chk',
      sql`${t.technicianEfficiencyTargetPct} is null or ${t.technicianEfficiencyTargetPct} between 1 and 200`,
    ),
  }),
)
/* ── end pack P ── */
