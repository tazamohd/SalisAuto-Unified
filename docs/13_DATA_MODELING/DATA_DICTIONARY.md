<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/data.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/db/schema/
       - server/drizzle/*.sql
-->

# Data dictionary

**Status:** GENERATED · **Source of truth:** `server/src/db/schema/` · **Sources as of:** 2026-12-30

Every column of every table, 6210 in total.

## `organizations`

Organizations sit above tenancy — a row *is* the tenant.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `slug` | varchar(80) | NOT NULL | — | — | — |
| `cr_number` | varchar(20) | nullable | — | — | — |
| `vat_number` | varchar(20) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | 'garage' | — |
| `plan` | varchar(40) | NOT NULL | — | 'starter' | — |
| `status` | varchar(20) | NOT NULL | — | 'active' | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `status_reason` | text | nullable | — | — | — |
| `status_changed_at` | timestamptz | nullable | — | — | — |
| `status_changed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `saas_plan_id` | varchar(ULID_LENGTH) | nullable | FK → saasPlans | — | — |

## `saas_plans`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `code` | varchar(40) | NOT NULL | — | — | — |
| `name` | varchar(120) | NOT NULL | — | — | — |
| `name_ar` | varchar(120) | nullable | — | — | — |
| `description` | text | nullable | — | — | — |
| `description_ar` | text | nullable | — | — | — |
| `max_users` | integer | nullable | — | — | — |
| `max_branches` | integer | nullable | — | — | — |
| `monthly_price_halalas` | bigint | nullable | — | — | money — integer halalas |
| `sort_order` | integer | NOT NULL | — | 0 | — |
| `is_active` | boolean | NOT NULL | — | true | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `saas_plans_code_key` | yes | code |

## `plans`

The plan catalogue (OC-04). One row per plan the platform sells; the code is what `organizations.plan` has always carried, so a tenant's plan string becomes a reference to a row here rather than free text. **Names and limits are editable placeholders.** The seeded values carry no pricing decision — they are what the code needs to run (a resolvable code, a numeric ceiling for `checkLimit`) and nothing more; real packaging is a business decision that will edit these rows in place, not a schema change. Platform-owned, not tenant-owned: no `org_id`, no RLS — the catalogue is the same for every tenant, is not secret, and only platform operators write it (through the database; no plan CRUD route exists).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `code` | varchar(40) | NOT NULL | — | — | — |
| `name` | varchar(120) | NOT NULL | — | — | — |
| `limits` | jsonb | nullable | — | — | — |
| `is_active` | boolean | NOT NULL | — | true | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |

## `tenant_feature_flags`

One feature flag for one tenant (OC-04). A row with `source: 'plan'` is the default the org's plan grants — replaced wholesale whenever the org's plan is assigned. A row with `source: 'override'` is a platform operator's per-tenant decision and wins over the plan default. No row means off. Rows are configuration, not business history: re-assigning a plan replaces the plan-source rows and lifting an override deletes the override row — the audit log is what remembers every change.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `key` | varchar(80) | NOT NULL | — | — | — |
| `enabled` | boolean | NOT NULL | — | — | — |
| `source` | varchar(16) | NOT NULL | — | 'plan' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `tenant_feature_flags_org_idx` | no | orgId, key |

## `branches`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `city` | varchar(120) | nullable | — | — | — |
| `is_main` | boolean | NOT NULL | — | false | — |
| `address` | varchar(300) | nullable | — | — | — |
| `phone` | varchar(32) | nullable | — | — | — |
| `lat_micro` | integer | nullable | — | — | — |
| `lng_micro` | integer | nullable | — | — | — |
| `geofence_lat_micro` | integer | nullable | — | — | — |
| `geofence_lng_micro` | integer | nullable | — | — | — |
| `geofence_radius_m` | integer | nullable | — | — | — |
| `require_location` | boolean | NOT NULL | — | false | — |
| `require_biometric` | boolean | NOT NULL | — | false | — |
| `pdpl_notice_ar` | text | nullable | — | — | — |
| `pdpl_notice_en` | text | nullable | — | — | — |
| `addr_building_number` | varchar(4) | nullable | — | — | — |
| `addr_street` | varchar(120) | nullable | — | — | — |
| `addr_secondary_number` | varchar(4) | nullable | — | — | — |
| `addr_district` | varchar(120) | nullable | — | — | — |
| `addr_postal_code` | varchar(5) | nullable | — | — | — |
| `addr_short_address` | varchar(8) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `branches_org_idx` | no | orgId |

## `users`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `email` | varchar(254) | NOT NULL | — | — | — |
| `phone` | varchar(32) | nullable | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `role` | varchar(32) | NOT NULL | — | — | — |
| `acting_role` | varchar(32) | nullable | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `payer_partner_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `password_hash` | text | nullable | — | — | — |
| `must_change_password` | boolean | NOT NULL | — | false | — |
| `status` | varchar(20) | NOT NULL | — | 'active' | — |
| `last_login_at` | timestamptz | nullable | — | — | — |
| `expires_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `users_org_email_idx` | yes | orgId, email |
| `users_org_phone_idx` | yes | orgId, phone |
| `users_customer_idx` | no | orgId, customerId |
| `users_supplier_idx` | no | orgId, supplierId |
| `users_org_id_key` | yes | orgId, id |
| `users_expires_idx` | no | orgId, expiresAt |

## `user_prefs`

Each login's interface preferences (0168, F-226): the language and theme the account chose, stored server-side so they follow it across devices. Null is "not stated on the server" — the client keeps its local resolution, which is also what an anonymous or offline session sees. The row is its user's own under every scope: `r_self` in 0168 narrows to `user_id = app_user()` unconditionally, so even a manager reaches only their own row here. Name and email stay on `users` — this table repeats neither, so there is one owner of each fact.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `language` | varchar(2) | nullable | — | — | — |
| `theme` | varchar(8) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `user_prefs_org_user_idx` | yes | orgId, userId |

## `departments`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `head` | varchar(200) | nullable | — | — | — |
| `headcount` | integer | NOT NULL | — | 0 | — |
| `cost_center` | varchar(40) | nullable | — | — | — |
| `branch_label` | varchar(160) | nullable | — | — | presentation string from the design bundle |
| `icon` | varchar(64) | nullable | — | — | — |

## `org_decisions`

Organization configuration (BLK-013 wave 2, `drizzle/0066_org_decisions.sql`). One row per configured key; a key with no row is *unconfigured* and the screens that need it say so rather than applying a default. The keys, their types and the open decision each one records are declared once, in `@salis/contract`'s `ORG_DECISIONS`; `value` is validated against that on every write by `routes/org-decisions.ts`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `key` | varchar(64) | NOT NULL | — | — | — |
| `value` | jsonb | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `org_decisions_org_key_idx` | yes | orgId, key |

## `dashboard_widget_prefs`

Dashboard Widgets (BLK-004). `DashboardWidgets.tsx` showed nine hand-picked widgets with a hardcoded `enabled` flag and `position` — neither read from anywhere, so every org saw the same fabricated layout. The widget catalog itself (name, description, icon, size, category) is static product content, the same way the workshop service picker's categories are — there is no per-org invention to make there. What was actually missing was a place to record which widgets *this* org has turned off and in what order, so this is that: one row per (org, widget key) an org has customized, `enabled`/`position` writable through the generic router. A widget with no row here shows the catalog's own default (enabled, catalog order) — an honest "not customized yet" default, not a fabricated stored value.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `widget_key` | varchar(64) | NOT NULL | — | — | — |
| `enabled` | boolean | NOT NULL | — | true | — |
| `position` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `dashboard_widget_prefs_org_widget_idx` | yes | orgId, widgetKey |

## `org_settings`

Organization and branch settings (drizzle/0035_org_settings.sql). One org-level row (`branchId` null) and at most one live override per branch — both enforced by the partial unique indexes modelled below. Every value column is nullable: null on the org row is "not configured", null on a branch row is "inherit". The legal-entity fields (invoice text, locale, display prefixes), the odometer rollback tolerance and the technician efficiency target are org-only, held to that by `org_settings_org_only_fields_chk` (0035, extended by 0175 and 0215). No VAT rate (deployment configuration, `routes/organization.ts`) and no status column (no lifecycle). Written only by `routes/org-settings.ts`, never the generic router — see that file's header for why.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `contact_phone` | varchar(24) | nullable | — | — | — |
| `business_hours` | jsonb | nullable | — | — | — |
| `notify_email` | boolean | nullable | — | — | — |
| `notify_sms` | boolean | nullable | — | — | — |
| `invoice_terms` | text | nullable | — | — | — |
| `invoice_terms_ar` | text | nullable | — | — | — |
| `invoice_footer` | text | nullable | — | — | — |
| `invoice_footer_ar` | text | nullable | — | — | — |
| `default_language` | varchar(2) | nullable | — | — | — |
| `timezone` | varchar(64) | nullable | — | — | — |
| `calendar` | varchar(20) | nullable | — | — | — |
| `display_prefixes` | jsonb | nullable | — | — | — |
| `odometer_rollback_tolerance_km` | integer | nullable | — | — | — |
| `technician_efficiency_target_pct` | integer | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `org_settings_single_default_idx` | yes | orgId |
| `org_settings_branch_override_idx` | yes | orgId, branchId |

## `user_sessions`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `refresh_token_hash` | text | NOT NULL | — | — | — |
| `family_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `user_agent` | text | nullable | — | — | — |
| `ip` | varchar(64) | nullable | — | — | — |
| `expires_at` | timestamptz | NOT NULL | — | — | — |
| `revoked_at` | timestamptz | nullable | — | — | — |
| `replaced_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `user_sessions_user_idx` | no | orgId, userId |

## `impersonation_sessions`

One impersonation: platform support acting as a named tenant user (`drizzle/0112`). **The row is the authority, not the token.** The access token an impersonated session carries names this row and repeats its deadline, so an ordinary request can refuse an expired impersonation with no read at all — but this is what a refresh re-reads and what ending one writes to. A self-contained token cannot be taken back; a row can, which is what makes one-click end mean anything. `user_sessions` beside it is built on the same reasoning. **`orgId` is the subject's organization**, not the operator's: the record is about one of that tenant's users, and it is where the audit rows the session produces are filed (`audit/target.ts`). `actorOrgId` is kept beside it because where the operator came from is a different fact. **Who can read it.** The platform scope and the subject themselves, and nobody else — not the subject's own owner. See the policies in 0112: the operator's identity is not disclosed to a tenant's auditors (the rule pack Q settled for `audit/platform.ts`), and it *is* disclosed to the one person it is about, which is what the banner renders. **Who can end it.** Those two and nobody else. A tenant administrator who cuts an account off cannot close its impersonation record — an UPDATE with RETURNING needs a SELECT policy for the rows it reports, and granting the tenant one would undo the non-disclosure above. The record is corrected by the operator's own feed instead, which sweeps a row whose subject has been cut off and marks it `revoked`; the access stops on the next request regardless, through the per-request checks in `app.ts`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `actor_user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `actor_org_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `actor_role` | varchar(32) | NOT NULL | — | — | — |
| `actor_email` | varchar(254) | NOT NULL | — | — | — |
| `actor_name` | varchar(200) | NOT NULL | — | — | — |
| `subject_user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `subject_role` | varchar(32) | NOT NULL | — | — | — |
| `reason` | text | NOT NULL | — | — | — |
| `family_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `started_at` | timestamptz | NOT NULL | — | now() | — |
| `expires_at` | timestamptz | NOT NULL | — | — | — |
| `ended_at` | timestamptz | nullable | — | — | — |
| `ended_reason` | varchar(16) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `impersonation_sessions_org_idx` | no | orgId, branchId |
| `impersonation_sessions_live_idx` | no | subjectUserId, expiresAt |
| `impersonation_sessions_actor_idx` | no | actorUserId, startedAt |
| `impersonation_sessions_one_live_idx` | yes | subjectUserId |
| `impersonation_sessions_family_idx` | yes | familyId |

## `user_login_devices`

The devices an account has signed in from, one row per device per user. What a "device" is here: the SHA-256 of a long-lived id this server set in the `salis_did` cookie, together with the browser and platform family read off the user agent (`auth/devices.ts`). Neither half is stored — the fingerprint is a digest, and the label is the family (`Chrome on Android`), not the agent string. A sign-in whose fingerprint is not already here is a new device: the account holder is emailed and an audit row is written (OC-05/T22). It never refuses a sign-in; it only says one happened. Deliberately not `user_sessions`: a session is one sign-in and is revoked, rotated and expired, so "have I seen this device before" cannot be asked of it — a revoked session would make a familiar laptop look new. And deliberately not `device_tokens`, which is a push address a phone registers and a phone that never enables notifications has none. The cookie is a correlator, not a credential: holding it proves nothing and authorizes nothing. Clearing it makes the next sign-in look new, which is the safe direction for this feature to fail in — an alert too many, never one too few. The `user_id` foreign key is ON DELETE RESTRICT, the rule 0077 settled (`drizzle/0183`, release gate RB-11; 0111 created it as cascade). Users are soft-deleted, and `POST /auth/delete-account` deletes these rows explicitly before anonymising the account, so a hard delete of a `users` row must remove the user's devices first.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `fingerprint` | varchar(64) | NOT NULL | — | — | — |
| `label` | varchar(120) | NOT NULL | — | — | — |
| `last_ip` | varchar(64) | nullable | — | — | — |
| `first_seen_at` | timestamptz | NOT NULL | — | now() | — |
| `last_seen_at` | timestamptz | NOT NULL | — | now() | — |
| `login_count` | integer | NOT NULL | — | 1 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `user_login_devices_user_fingerprint_idx` | yes | orgId, userId, fingerprint |
| `user_login_devices_user_idx` | no | orgId, userId |

## `otp_challenges`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `channel` | varchar(8) | NOT NULL | — | — | — |
| `destination` | varchar(254) | NOT NULL | — | — | — |
| `code_hash` | text | NOT NULL | — | — | — |
| `expires_at` | timestamptz | NOT NULL | — | — | — |
| `attempts` | integer | NOT NULL | — | 0 | — |
| `verified_at` | timestamptz | nullable | — | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `purpose` | varchar(32) | nullable | — | — | — |
| `subject_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `otp_destination_idx` | no | destination, createdAt |

## `user_mfa`

A user's TOTP enrolment and recovery codes. The shared secret is sealed (`security/secretbox.ts`) because the server must read it back to compute a code; the recovery codes are only ever compared, so they are hashed.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `totp_secret_sealed` | text | nullable | — | — | — |
| `totp_confirmed_at` | timestamptz | nullable | — | — | — |
| `last_used_step` | bigint | nullable | — | — | — |
| `recovery_code_hashes` | jsonb | NOT NULL | — | [] | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `user_mfa_org_user_idx` | yes | orgId, userId |

## `webauthn_credentials`

Registered passkeys / security keys (WebAuthn).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `credential_id` | text | NOT NULL | ref (no constraint) | — | — |
| `public_key` | text | NOT NULL | — | — | — |
| `counter` | bigint | NOT NULL | — | 0 | — |
| `transports` | jsonb | NOT NULL | — | [] | — |
| `device_type` | varchar(16) | nullable | — | — | — |
| `backed_up` | boolean | NOT NULL | — | false | — |
| `name` | varchar(80) | nullable | — | — | — |
| `last_used_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `webauthn_credentials_credential_idx` | yes | credentialId |
| `webauthn_credentials_user_idx` | no | orgId, userId |

## `customer_pins`

A customer's PIN (0187) — an alternative to a texted code for signing an estimate while signed in, and for signing in on a device that has already completed a code. One live row per account. The PIN is argon2id-hashed with the password primitive (`auth/password.ts`); five wrong tries lock it for fifteen minutes. Setting or changing it always needs a fresh code.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `pin_hash` | text | NOT NULL | — | — | — |
| `failed_attempts` | integer | NOT NULL | — | 0 | — |
| `locked_until` | timestamptz | nullable | — | — | — |
| `lock_count` | integer | NOT NULL | — | 0 | — |
| `locked_attempts` | integer | NOT NULL | — | 0 | — |
| `reset_required` | boolean | NOT NULL | — | false | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `customer_pins_user_idx` | yes | userId |

## `customer_pin_devices`

A device trusted for PIN sign-in (0187). Issued only to a device that has just answered a texted code; the token is 256 random bits, shown once and stored as its SHA-256. Revoked when the PIN changes or is removed.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `token_hash` | varchar(64) | NOT NULL | — | — | — |
| `expires_at` | timestamptz | NOT NULL | — | — | — |
| `last_used_at` | timestamptz | nullable | — | — | — |
| `revoked_at` | timestamptz | nullable | — | — | — |
| `label` | varchar(80) | NOT NULL | — | 'Unknown device' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `customer_pin_devices_token_idx` | yes | tokenHash |
| `customer_pin_devices_user_idx` | no | orgId, userId |

## `auth_challenges`

Short-lived, single-use challenges for flows that start before a session exists — a WebAuthn ceremony, an OIDC authorization request. Auth plane only (`auth/context.ts`), like `otp_challenges`; not tenant-owned.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `purpose` | varchar(24) | NOT NULL | — | — | — |
| `user_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `challenge` | text | NOT NULL | — | — | — |
| `payload` | jsonb | nullable | — | — | — |
| `expires_at` | timestamptz | NOT NULL | — | — | — |
| `used_at` | timestamptz | nullable | — | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `auth_challenges_challenge_idx` | no | purpose, challenge |

## `org_identity_providers`

An organization's own OIDC identity provider — one per organization. The client secret is sealed. `allowed_domains`, when non-empty, is an extra gate on the verified email's domain.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `issuer` | varchar(300) | NOT NULL | — | — | — |
| `client_id` | varchar(200) | NOT NULL | ref (no constraint) | — | — |
| `client_secret_sealed` | text | nullable | — | — | — |
| `allowed_domains` | jsonb | NOT NULL | — | [] | — |
| `scopes` | varchar(200) | NOT NULL | — | 'openid email profile' | — |
| `enabled` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `org_identity_providers_org_idx` | yes | orgId |

## `user_identities`

A user's link to an external identity (`issuer` + `sub`). After the first SSO sign-in matches a user by verified email, later ones match by this.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `issuer` | varchar(300) | NOT NULL | — | — | — |
| `subject` | varchar(255) | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `user_identities_org_subject_idx` | yes | orgId, issuer, subject |

## `login_throttle`

Failed sign-in counters shared by every API instance (migration 0033). Pre-tenant by nature, so no `org_id`; FORCE RLS with a platform-scope-only policy confines every read and write to the auth plane (`src/auth/context.ts`). `kind` is `account` (keyed on the normalised email string, never the user id, so a lockout does not enumerate accounts) or `ip`. `subject_hash` is `sha256(kind:value)` — no raw address at rest. See `LoginThrottle` in `src/auth/service.ts`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `kind` | varchar(8) | NOT NULL | — | — | — |
| `subject_hash` | varchar(64) | NOT NULL | — | — | — |
| `failures` | integer | NOT NULL | — | 0 | — |
| `window_started_at` | timestamptz | NOT NULL | — | now() | — |
| `locked_until` | timestamptz | nullable | — | — | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `login_throttle_updated_idx` | no | updatedAt |

## `org_access_policy`

The tenant's access policy — one row per organization. Two switches, both defaulting to the behaviour that shipped, so an existing deployment changes nothing by migrating. `access_model` decides how much authority `user_access_grants` carries; `branch_confinement` decides whether a role whose scope is `all` is narrowed to its own branch at the database. See `packages/contract/src/entities/user-access.ts` for what each value means — this table stores the choice, it does not define it.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `access_model` | varchar(16) | NOT NULL | — | 'role' | — |
| `branch_confinement` | varchar(16) | NOT NULL | — | 'off' | — |
| `admin_ip_allowlist_enabled` | boolean | NOT NULL | — | false | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `org_access_policy_org_idx` | yes | orgId |

## `user_access_grants`

Per-user access grants — the "what may *this person* do" axis. Inert while the org's `access_model` is `role`: the rows are stored and editable, and the resolver ignores them. That is deliberate, so a tenant can prepare a full set of assignments and switch models once, rather than switching first and locking people out while the grants are typed in. An empty `actions` is a value, not an absence: under `role_user` it revokes a module the role grants. A missing row means nothing was said.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `module` | varchar(32) | NOT NULL | — | — | — |
| `actions` | varchar(6) | NOT NULL | — | '' | — |
| `reason` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `user_access_grants_org_user_module_idx` | yes | orgId, userId, module |
| `user_access_grants_user_idx` | no | orgId, userId |

## `admin_ip_allowlist`

One allowed network per row. Inert until `org_access_policy.admin_ip_allowlist_enabled` is true. `cidr`, not `varchar`: the column refuses anything that is not a network, stores it masked (`10.0.0.5/8` is kept as `10.0.0.0/8`), and lets the match be `$ip::inet <<= cidr` — PostgreSQL's own containment, rather than address arithmetic written twice and agreeing by luck. It also makes the two families behave: an IPv4 address is never contained in an IPv6 range, which is the correct answer and not one a string comparison would have reached. Organization-owned, like the policy row it hangs off: `branch_id` is always null, so a branch-scoped administrator reads the same list the owner does. Nobody signs in "to a branch".

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `cidr` | cidr | NOT NULL | — | — | — |
| `label` | varchar(120) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `admin_ip_allowlist_org_cidr_idx` | yes | orgId, cidr |

## `rbac_matrix`

One organization's override of a shipped `PERMS` cell. It applies to every branch, so `branch_id` is always NULL here: 0195 enforces that with `rbac_matrix_org_level_check`, because `r_branch` would hide a stamped row from the other branches and hand them the default back.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `module` | varchar(32) | NOT NULL | — | — | — |
| `role` | varchar(32) | NOT NULL | — | — | — |
| `actions` | varchar(6) | NOT NULL | — | '' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `rbac_matrix_org_module_role_idx` | yes | orgId, module, role |

## `fleets`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `vehicle_count` | integer | NOT NULL | — | 0 | — |
| `active_count` | integer | NOT NULL | — | 0 | — |
| `contract_status` | varchar(32) | NOT NULL | — | 'active' | — |
| `contract_type` | varchar(32) | nullable | — | — | — |
| `contract_value_halalas` | bigint | nullable | — | — | money — integer halalas |
| `contract_start_date` | date | nullable | — | — | — |
| `contract_end_date` | date | nullable | — | — | — |
| `renewal_date` | date | nullable | — | — | — |
| `contact_name` | varchar(200) | nullable | — | — | — |
| `contact_phone` | varchar(32) | nullable | — | — | — |
| `contact_email` | varchar(254) | nullable | — | — | — |
| `monthly_budget_halalas` | bigint | nullable | — | — | money — integer halalas |
| `auto_approval_limit_halalas` | bigint | nullable | — | — | money — integer halalas |
| `partner_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `auto_approval_enabled` | boolean | NOT NULL | — | false | — |
| `auto_approval_set_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `po_required` | boolean | NOT NULL | — | false | — |
| `release_mode` | varchar(16) | NOT NULL | — | 'on_account' | — |
| `pickup_code_hash` | text | nullable | — | — | — |
| `pickup_code_rotated_at` | timestamptz | nullable | — | — | — |
| `terms_updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `terms_updated_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleets_org_idx` | no | orgId |
| `fleets_org_id_key` | yes | orgId, id |

## `fleet_contract_versions`

One proposed revision of a fleet contract, and the history of them. Append-only in the strict sense (0160 installs statement-level UPDATE, DELETE and TRUNCATE refusals on this table and the three below): a version is written once and never edited. Re-pricing a contract, moving its end date or changing a downtime target is a **new version**, so the record of what was offered, when, and who approved it cannot be rewritten after the fact — the same rule `audit_log` follows, for the same reason. There is no `status` column. A version's state is derived from the decision beside it: no decision row is a draft, one decision is approved or rejected. Storing the verdict in the version row would mean updating it, and an immutable row cannot carry the one field that is expected to arrive later.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `fleet_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `version_no` | integer | NOT NULL | — | — | — |
| `contract_type` | varchar(32) | nullable | — | — | — |
| `contract_value_halalas` | bigint | nullable | — | — | money — integer halalas |
| `contract_start_date` | date | nullable | — | — | — |
| `contract_end_date` | date | nullable | — | — | — |
| `renewal_date` | date | nullable | — | — | — |
| `summary` | text | nullable | — | — | — |
| `proposed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_contract_versions_fleet_no_idx` | yes | orgId, fleetId, versionNo |
| `fleet_contract_versions_fleet_idx` | no | orgId, fleetId, versionNo |
| `fleet_contract_versions_org_id_key` | yes | orgId, id |

## `fleet_contract_version_tiers`

One band of a version's price list. Bands are half-open (`from_units` inclusive, `to_units` exclusive) so a volume list tiles without double-charging the boundary; a null `to_units` is the open-ended top band.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `version_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `code` | varchar(40) | NOT NULL | — | — | — |
| `label` | varchar(120) | NOT NULL | — | — | — |
| `basis` | varchar(24) | NOT NULL | — | — | — |
| `unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `from_units` | integer | nullable | — | — | — |
| `to_units` | integer | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |
| `position` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_contract_version_tiers_version_idx` | no | orgId, versionId, position |
| `fleet_contract_version_tiers_version_code_idx` | yes | orgId, versionId, code |

## `fleet_sla_targets`

The service promise a version carries: the longest a vehicle of this fleet may sit in a bay for one class of repair, in whole hours. The class is the contract's word — a job card records a service and a priority, neither of which is a repair class, so nothing maps a job onto one.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `version_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `repair_class` | varchar(16) | NOT NULL | — | — | — |
| `max_downtime_hours` | integer | NOT NULL | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_sla_targets_version_class_idx` | yes | orgId, versionId, repairClass |
| `fleet_sla_targets_version_idx` | no | orgId, versionId |

## `fleet_contract_version_decisions`

An approval decision on a version. Append-only like the version itself: the decision is part of the contract's record, and one version takes at most one decision — a version already decided is not re-decidable, because a second verdict on the same terms would be two answers to one question.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `version_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `fleet_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `decision` | varchar(16) | NOT NULL | — | — | — |
| `reason` | text | nullable | — | — | — |
| `decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `decided_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_contract_version_decisions_version_idx` | yes | orgId, versionId |
| `fleet_contract_version_decisions_fleet_idx` | no | orgId, fleetId, decidedAt |

## `drivers`

MM-01 (N03): the driver master record. A person who drives one of the workshop's vehicles: who they are, the driving licence they hold and the day it runs out, and the vehicle they are assigned to. **This table holds no credential, and may never grow one.** A driver is not an account: there is no password, no email, no token and no sign-in state here. A member of staff who also drives has a row in `users` — which does hold credentials — and a row here; the two are separate records that happen to describe the same person, and joining them would give a roster entry a way into the system. The licence number is the number as printed on the card. Recording it is not a claim that the card is genuine: checking it against the authority is a separate concern with its own boundary (`docs/gov-access/REGISTER.md`, G-01 and G-03) and is not performed here.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `licence_number` | text | NOT NULL | — | — | — |
| `licence_number_bidx` | varchar(64) | nullable | — | — | — |
| `licence_expires_on` | date | NOT NULL | — | — | — |
| `iqama_number` | text | nullable | — | — | — |
| `iqama_expires_on` | date | nullable | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | nullable | — | — | presentation string from the design bundle |
| `vehicle_plate` | varchar(16) | nullable | — | — | — |
| `phone` | varchar(32) | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `drivers_org_idx` | no | orgId, branchId |
| `drivers_org_licence_number_idx` | yes | orgId, licenceNumberBidx |
| `drivers_vehicle_idx` | no | orgId, vehicleId |

## `vehicle_driver_documents`

GV-02 (N01, N03): the paper a workshop holds about a car and about the person who drives it — registration, insurance, periodic inspection for the vehicle; driving licence and iqama for the driver. One table for both halves, because the **verification question is the same question**: is this document genuine and current, who says so, when, and against which reference number. A second table would answer it twice and drift. The subject is a vehicle or a driver, never both and never neither — a CHECK enforces that, so a document cannot float unattached or be counted for two records at once. A driver subject points at the `customers` row: the person record this system keeps today. It carries no licence fields of its own; the driver's own record is a separate task's work (MM-01), and the open question is recorded in `docs/gov-access/vehicle-driver-documents.md`. The verification columns are the hook an official check plugs into: - `verification_status` — `unverified` · `verified` · `failed`. Three states and no fourth, because "nobody has checked this" must never read as a pass. - `verification_source` — `manual` · `gov_api`, null while unverified. `gov_api` is a value no code path writes today: no government access is configured. - `verification_note` — why the checker decided. Required by the contract for a check, and kept on the row so a reader of the record sees the reason without joining the audit trail. A second CHECK holds the four together: a `verified` or `failed` document must name a source and a time, and an `unverified` one must not. That is what makes a fabricated "verified" impossible to write by accident.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `subject` | varchar(16) | NOT NULL | — | — | — |
| `subject_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `document_type` | varchar(24) | NOT NULL | — | — | — |
| `reference_number` | text | nullable | — | — | — |
| `issued_on` | date | nullable | — | — | — |
| `expires_on` | date | nullable | — | — | — |
| `verification_status` | varchar(16) | NOT NULL | — | 'unverified' | — |
| `verification_source` | varchar(24) | nullable | — | — | — |
| `verified_at` | timestamptz | nullable | — | — | — |
| `verified_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `verification_note` | text | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `vehicle_driver_documents_subject_idx` | no | orgId, subject, subjectId |
| `vehicle_driver_documents_status_idx` | no | orgId, verificationStatus |
| `vehicle_driver_documents_type_per_subject_idx` | yes | orgId, subject, subjectId, documentType |

## `maintenance_templates`

A kind of service that comes round on a km and/or day interval (MM-03, 0133). `vehicleType` null means the template applies to every vehicle.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(120) | NOT NULL | — | — | — |
| `vehicle_type` | varchar(16) | nullable | — | — | — |
| `interval_km` | integer | nullable | — | — | — |
| `interval_days` | integer | nullable | — | — | — |
| `active` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `maintenance_templates_org_id_key` | yes | orgId, id |
| `maintenance_templates_org_idx` | no | orgId, branchId |

## `vehicle_maintenance_schedules`

A template attached to one vehicle, with the last service it has seen (MM-03, 0133). `remindedStatus` is the rung last reminded for the current cycle (`due` · `overdue`); recording a service clears it.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `vehicle_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `template_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `last_service_km` | integer | nullable | — | — | — |
| `last_service_at` | date | nullable | — | — | — |
| `snoozed_until` | date | nullable | — | — | — |
| `reminded_status` | varchar(16) | nullable | — | — | — |
| `reminded_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `vehicle_maintenance_schedules_live_idx` | yes | orgId, vehicleId, templateId |
| `vehicle_maintenance_schedules_vehicle_idx` | no | orgId, vehicleId |

## `fleet_estimate_decisions`

A fleet manager's decision on an estimate over the fleet's auto-approval limit (`drizzle/0163`). Append-only in spirit: one FINAL decision (`approved` | `declined`) per estimate, enforced by a partial unique index, and any number of `question` rows. It never moves `estimates.status`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `fleet_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `estimate_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `decision` | varchar(12) | NOT NULL | — | — | — |
| `note` | text | nullable | — | — | — |
| `total_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `decided_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `decided_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_estimate_decisions_final_idx` | yes | orgId, estimateId |
| `fleet_estimate_decisions_fleet_idx` | no | orgId, fleetId, decidedAt |

## `fuel_logs`

What a vehicle was put in, and when (MM-04, `drizzle/0088_fuel_logs.sql`). A receipt, not a computed record: litres, the price per litre, the odometer and the station are what the pump said. `total_halalas` is the one derived column — price per litre times litres, in integer halalas, computed once at write time (`fuelTotalHalalas` in `@salis/contract`) so no two readers can disagree about what the fill cost, and so a later correction to the price does not silently rewrite what was paid. `litres` and `tank_capacity` are `numeric(12,3)`: the same three decimals as every line quantity (`0030`), because the capacity rule compares the two and a float comparison of `60.000` against `60.001` is not one anybody can trust. **No unique key on (vehicle, date).** One car refuelled twice is two facts, so there is nothing to make unique there; re-importing the same file twice therefore duplicates rows, which is why `POST /fuel-logs/import` reports how many rows it wrote and is a dry-run-first operation rather than an upsert. A true idempotency key needs a receipt number, and no fuel pump in this product has been asked for one. Written only by `routes/fuel-logs.ts` (the import and the single create), read through the generic router as `fuelLogs`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `vehicle_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `litres` | numeric | NOT NULL | — | — | — |
| `price_halalas_per_litre` | bigint | NOT NULL | — | — | — |
| `total_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `odometer_km` | integer | nullable | — | — | — |
| `driver_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `driver_name` | varchar(200) | nullable | — | — | — |
| `station` | varchar(200) | NOT NULL | — | — | — |
| `filled_at` | timestamptz | NOT NULL | — | now() | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fuel_logs_org_idx` | no | orgId, branchId |
| `fuel_logs_vehicle_filled_idx` | no | orgId, vehicleId, filledAt |

## `fleet_service_requests`

A fleet's request to service one of its vehicles (F1), REQ-YYYY-NNNN. Cancellable until the vehicle is checked in.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `fleet_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `service_type` | varchar(16) | NOT NULL | — | — | — |
| `complaint` | text | NOT NULL | — | — | — |
| `preferred_date` | date | NOT NULL | — | — | — |
| `po_number` | varchar(40) | nullable | — | — | — |
| `driver_name` | varchar(120) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'requested' | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `cancelled_at` | timestamptz | nullable | — | — | — |
| `cancel_reason` | varchar(500) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_service_requests_org_code_idx` | yes | orgId, code |
| `fleet_service_requests_fleet_idx` | no | orgId, fleetId, status |

## `fleet_job_details`

The fleet facts of one job card (G1): the check-in record and, for a plate that arrived with no request, the fleet's walk-in answer.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `fleet_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `service_request_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `po_number` | varchar(40) | nullable | — | — | — |
| `odometer_km` | integer | NOT NULL | — | — | — |
| `fuel_level` | varchar(16) | NOT NULL | — | — | — |
| `drop_off_driver_name` | varchar(120) | NOT NULL | — | — | — |
| `drop_off_driver_id_last4` | varchar(4) | NOT NULL | — | — | — |
| `vin` | varchar(17) | nullable | — | — | — |
| `photos` | jsonb | NOT NULL | — | [] | — |
| `walk_in_status` | varchar(32) | nullable | — | — | — |
| `walk_in_decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `walk_in_decided_at` | timestamptz | nullable | — | — | — |
| `walk_in_note` | varchar(1000) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_job_details_job_idx` | yes | orgId, jobCardId |
| `fleet_job_details_fleet_idx` | no | orgId, fleetId |

## `fleet_release_overrides`

Reception asks finance to release a blocked fleet vehicle once (G4/X1), RLO-YYYY-NNNN. Status moves forward only: pending → approved | declined, approved → used (by the gate pass it unblocks). Never deleted.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `fleet_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `invoice_total_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `over_limit_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `overdue_days` | integer | nullable | — | — | — |
| `on_hold` | boolean | NOT NULL | — | — | — |
| `reason` | varchar(1000) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `requested_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `requested_at` | timestamptz | NOT NULL | — | now() | — |
| `decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `decided_at` | timestamptz | nullable | — | — | — |
| `decision_note` | varchar(1000) | nullable | — | — | — |
| `used_at` | timestamptz | nullable | — | — | — |
| `gate_pass_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_release_overrides_org_code_idx` | yes | orgId, code |
| `fleet_release_overrides_job_idx` | no | orgId, jobCardId, status |

## `fleet_pickup_checks`

Every collector check at the desk (#15). Append-only.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `fleet_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `collector_name` | varchar(120) | NOT NULL | — | — | — |
| `collector_id_last4` | varchar(4) | NOT NULL | — | — | — |
| `code_matches` | boolean | NOT NULL | — | — | — |
| `different_driver` | boolean | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_pickup_checks_job_idx` | no | orgId, jobCardId |

## `fleet_events`

What the fleet was told, and when — the "fleet notified" record (a wrong pickup code, a walk-in awaiting confirmation, a supplement reminder). Append-only; the portal reads it.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `fleet_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `kind` | varchar(40) | NOT NULL | — | — | — |
| `message_en` | text | NOT NULL | — | — | — |
| `message_ar` | text | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_events_fleet_idx` | no | orgId, fleetId, createdAt |

## `fleet_statements`

A fleet's monthly statement (F3), STM-YYYY-NNNN: the figures as issued. Append-only; one per fleet and month.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `fleet_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `partner_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `month` | varchar(7) | NOT NULL | — | — | — |
| `period_start` | date | NOT NULL | — | — | — |
| `period_end` | date | NOT NULL | — | — | — |
| `issued_at` | timestamptz | NOT NULL | — | now() | — |
| `due_date` | date | NOT NULL | — | — | — |
| `opening_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `invoiced_count` | integer | NOT NULL | — | — | — |
| `invoiced_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `credit_count` | integer | NOT NULL | — | — | — |
| `credit_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `payments_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `balance_due_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `invoice_ids` | jsonb | NOT NULL | — | [] | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_statements_org_code_idx` | yes | orgId, code |
| `fleet_statements_fleet_month_idx` | yes | orgId, fleetId, month |

## `fleet_payment_notices`

The fleet says it paid (F3); finance allocates it against the bank or rejects it (X1). Status moves forward only.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `fleet_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `statement_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `amount_mode` | varchar(16) | NOT NULL | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `method` | varchar(16) | NOT NULL | — | — | — |
| `reference` | varchar(60) | NOT NULL | — | — | — |
| `receipt_media_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `status` | varchar(16) | NOT NULL | — | 'submitted' | — |
| `payment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `rejection_reason` | varchar(500) | nullable | — | — | — |
| `handled_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `handled_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fleet_payment_notices_fleet_idx` | no | orgId, fleetId, status |

## `customers`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `phone` | varchar(32) | NOT NULL | — | — | — |
| `email` | varchar(254) | nullable | — | — | — |
| `type` | varchar(16) | NOT NULL | — | 'individual' | — |
| `fleet_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `fleet_portal_manager` | boolean | NOT NULL | — | false | — |
| `vehicle_count` | integer | NOT NULL | — | 0 | — |
| `total_spent_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `last_visit_at` | timestamptz | nullable | — | — | — |
| `last_visit_label` | varchar(64) | nullable | — | — | presentation string from the design bundle |
| `notes` | text | nullable | — | — | — |
| `phone_key` | varchar(64) | nullable | — | — | — |
| `duplicate_of_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `customers_org_idx` | no | orgId, branchId |
| `customers_org_phone_idx` | yes | orgId, phoneKey |
| `customers_org_id_key` | yes | orgId, id |

## `customer_notes`

Notes staff write about a customer (0220). Add-only, and never shown to the customer: RLS gives `self` and `external` no row. `branchId` stays null; a note is visible to whoever may read its customer.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `author_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `body` | text | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `customer_notes_customer_idx` | no | orgId, customerId, createdAt |

## `vehicles`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `plate` | varchar(16) | NOT NULL | — | — | — |
| `make_model` | varchar(160) | NOT NULL | — | — | — |
| `vehicle_brand` | varchar(60) | nullable | — | — | — |
| `vehicle_series` | varchar(80) | nullable | — | — | — |
| `vehicle_model` | varchar(60) | nullable | — | — | — |
| `vehicle_year` | integer | nullable | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `owner_name` | varchar(200) | nullable | — | — | — |
| `vin` | varchar(17) | nullable | — | — | — |
| `mileage_km` | integer | NOT NULL | — | 0 | — |
| `tank_capacity_litres` | numeric | nullable | — | — | — |
| `last_service_at` | timestamptz | nullable | — | — | — |
| `last_service_label` | varchar(64) | nullable | — | — | presentation string from the design bundle |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `vehicle_type` | varchar(16) | nullable | — | — | — |
| `engine` | varchar(60) | nullable | — | — | — |
| `gearbox` | varchar(40) | nullable | — | — | — |
| `colour` | varchar(40) | nullable | — | — | — |
| `fuel` | varchar(40) | nullable | — | — | — |
| `engine_oil` | varchar(40) | nullable | — | — | — |
| `tyre_size` | varchar(24) | nullable | — | — | — |
| `plate_key` | varchar(32) | nullable | — | — | — |
| `duplicate_of_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `vehicles_org_idx` | no | orgId, branchId |
| `vehicles_org_plate_idx` | yes | orgId, plateKey |
| `vehicles_org_vin_idx` | yes | orgId, vin |
| `vehicles_org_id_key` | yes | orgId, id |

## `vehicle_parties`

Vehicle party roles (V5-05). Who a vehicle's people and organizations are, by the role each one holds, so owner, operator, driver and payer are independent of one another: the driver need not be the owner, and the owner need not be the party billed. The directory link `vehicles.customer_id` / `owner_name` stays the owner of record and is migrated to a `legal_owner` row here (0109); the other roles are additive. A party is either a `customers` row or an `organizations` row, named by `party_type` + `party_id`; `party_name` is the denormalised label kept for display the way `vehicles.owner_name` is. One party may hold several roles at once (owner, employee of a company, beneficiary), and one role may be held by several parties — except an exact (role, party) pairing, which 0109's partial unique index admits only once while active, so adding the same role to the same party twice is a no-op rather than a duplicate. `active` plus the `start_date`/`end_date` window say whether a role is current; a role that ended keeps its row for history. `role`, `party_type` and the date order are bounded by CHECKs in 0109.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `vehicle_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `role` | varchar(24) | NOT NULL | — | — | — |
| `party_type` | varchar(16) | NOT NULL | — | — | — |
| `party_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `party_name` | varchar(200) | nullable | — | — | — |
| `start_date` | date | nullable | — | — | — |
| `end_date` | date | nullable | — | — | — |
| `active` | boolean | NOT NULL | — | true | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `vehicle_parties_org_idx` | no | orgId, branchId |
| `vehicle_parties_vehicle_idx` | no | orgId, vehicleId, role |
| `vehicle_parties_pairing_idx` | yes | orgId, vehicleId, role, partyId |

## `vehicle_history_shares`

Brief 4: shareable vehicle service history. One row per link an owner mints for a vehicle. The plaintext token is never stored — `token_hash` (SHA-256 hex) is the only trace of it, and it crosses the API boundary exactly once, in the create response. The scope switches are columns, so the public read is a pure function of this row; `expires_at` and `revoked_at` are the two kill switches every public read checks, and both read as a 404 outside the window. RLS mirrors `approval_links` (0072): `p_tenant` admits `external` for the cross-tenant hash lookup, `r_branch` bypasses it, `r_self` narrows a customer portal through `vehicles`, and `r_external` admits only the two named server-side principals (0131).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `vehicle_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `token_hash` | varchar(64) | NOT NULL | — | — | — |
| `include_prices` | boolean | NOT NULL | — | false | — |
| `include_garage_identity` | boolean | NOT NULL | — | false | — |
| `expires_at` | timestamptz | NOT NULL | — | — | — |
| `revoked_at` | timestamptz | nullable | — | — | — |
| `revoked_reason` | text | nullable | — | — | — |
| `access_count` | integer | NOT NULL | — | 0 | — |
| `last_accessed_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `vehicle_history_shares_token_idx` | yes | orgId, tokenHash |
| `vehicle_history_shares_hash_idx` | no | tokenHash |
| `vehicle_history_shares_vehicle_idx` | no | orgId, vehicleId, createdAt |
| `vehicle_history_shares_live_idx` | no | orgId, expiresAt |

## `vehicle_documents`

MM-02: a registration, an insurance or a periodic inspection, with the date it runs out. One current document per vehicle per kind; a superseded one is soft-deleted, not replaced. Created by migration 0103; declared here so the schema parity check sees what the database holds.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `vehicle_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `kind` | varchar(32) | NOT NULL | — | — | — |
| `reference` | varchar(80) | nullable | — | — | — |
| `issue_date` | date | nullable | — | — | — |
| `expiry_date` | date | NOT NULL | — | — | — |
| `notes` | text | nullable | — | — | — |
| `last_reminded_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `vehicle_documents_live_kind_idx` | yes | orgId, vehicleId, kind |
| `vehicle_documents_expiry_idx` | no | orgId, expiryDate |
| `vehicle_documents_org_idx` | no | orgId, branchId |

## `document_expiry_settings`

MM-02: a tenant's own expiry lead times. No row means the contract defaults; the absence of a row is a real answer. Migration 0103. **A null `leadTimes` means "never configured".** 0103 gave the column a NOT NULL default of `{60,30,7}`, which made a tenant that chose those three days and a tenant that chose nothing the same row. 0108 made the column nullable so the absence of a choice is a value of its own; the defaults live in the contract and are never copied into a row.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `lead_times` | integer | nullable | — | — | — |
| `last_swept_on` | date | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `document_expiry_settings_org_idx` | yes | orgId |

## `expiry_alerts`

MM-02: what the daily expiry job raised — one row per subject per document per lead time. The unique index is the fires-once guarantee, and it is deliberately not partial on `deleted_at`: an acknowledged, archived alert must still block a re-raise for the same document at the same lead time. Migration 0103.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `subject_kind` | varchar(16) | NOT NULL | — | — | — |
| `subject_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `subject_label` | varchar(200) | NOT NULL | — | — | presentation string from the design bundle |
| `document_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `kind` | varchar(32) | NOT NULL | — | — | — |
| `expiry_date` | date | NOT NULL | — | — | — |
| `threshold_days` | integer | NOT NULL | — | — | — |
| `days_left_at_fire` | integer | NOT NULL | — | — | — |
| `severity` | varchar(16) | NOT NULL | — | — | — |
| `notification_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `acknowledged_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `expiry_alerts_once_idx` | yes | orgId, subjectKind, subjectId, kind, expiryDate, thresholdDays |
| `expiry_alerts_outstanding_idx` | no | orgId, expiryDate |
| `expiry_alerts_org_idx` | no | orgId, branchId |

## `vin_decodes`

VIN Decoder — one row per decode a user ran. `vin` is the normalised input and may be structurally invalid, which is exactly what an invalid decode records. `vehicleId`/`savedAt` are set together when the VIN is written onto a vehicle (`POST /vin/decodes/:id/save-to-vehicle`).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `vin` | varchar(40) | NOT NULL | — | — | — |
| `wmi` | varchar(3) | NOT NULL | — | — | — |
| `valid` | boolean | NOT NULL | — | — | — |
| `matched` | boolean | NOT NULL | — | — | — |
| `manufacturer` | varchar(120) | nullable | — | — | — |
| `make` | varchar(60) | nullable | — | — | — |
| `country` | varchar(80) | nullable | — | — | — |
| `model_year` | integer | nullable | — | — | — |
| `check_digit` | varchar(16) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `saved_at` | timestamptz | nullable | — | — | — |
| `decoded_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `vin_decodes_org_idx` | no | orgId, branchId, createdAt |

## `odometer_readings`

Odometer history and rollback check (CC-04). One row per reading captured at the three existing points (`checkin`, `walkaround`, `delivery`). The vehicle's `mileageKm` mirrors the latest accepted reading. A reading lower than the highest earlier one is `flagged` and carries the supervisor override that let it through.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `vehicle_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `source` | varchar(16) | NOT NULL | — | — | — |
| `km` | integer | NOT NULL | — | — | — |
| `recorded_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `recorded_at` | timestamptz | NOT NULL | — | now() | — |
| `flagged` | boolean | NOT NULL | — | false | — |
| `override_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `override_reason` | text | nullable | — | — | — |
| `override_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `odometer_readings_vehicle_idx` | no | orgId, vehicleId, recordedAt |
| `odometer_readings_job_idx` | no | orgId, jobCardId |

## `service_reminders`

Service reminders (kilometre-based) — what a vehicle will need next, due at a mileage (`dueKm`, evaluated at the odometer capture) or on a date (`dueDate`, evaluated when the reminder list is read — this deployment has no scheduler), whichever arrives first. `createdFrom` + `sourceId` trace a reminder back to the job, invoice or declined line that suggested it.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `vehicle_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `service_type` | varchar(80) | NOT NULL | — | — | — |
| `due_km` | integer | nullable | — | — | — |
| `due_date` | date | nullable | — | — | — |
| `created_from` | varchar(16) | NOT NULL | — | 'manual' | — |
| `source_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `notes` | text | nullable | — | — | — |
| `sent_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `service_reminders_vehicle_idx` | no | orgId, vehicleId, status |
| `service_reminders_status_idx` | no | orgId, status, dueDate |

## `tyre_sets`

A set of tyres belonging to one vehicle (summer set, winter set…).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `vehicle_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `label` | varchar(80) | NOT NULL | — | — | — |
| `season` | varchar(16) | NOT NULL | — | 'all_season' | — |
| `status` | varchar(16) | NOT NULL | — | 'fitted' | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `tyre_sets_org_id_key` | yes | orgId, id |
| `tyre_sets_vehicle_idx` | no | orgId, vehicleId |

## `tyres`

One tyre of a set. `latestTreadTenthsMm` / `lastMeasuredAt` are the latest row of `tyre_measurements`, written in the same transaction that appends it — the ledger is the fact, these are its current reading.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `tyre_set_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `position` | varchar(8) | NOT NULL | — | — | — |
| `brand` | varchar(60) | NOT NULL | — | — | — |
| `size` | varchar(24) | NOT NULL | — | — | — |
| `dot_code` | varchar(4) | nullable | — | — | — |
| `latest_tread_tenths_mm` | integer | nullable | — | — | — |
| `last_measured_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `tyres_org_id_key` | yes | orgId, id |
| `tyres_set_idx` | no | orgId, tyreSetId |

## `tyre_measurements`

Tread measurements — append-only. A trigger refuses UPDATE and DELETE, the audit log's discipline: a depth once recorded is history.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `tyre_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `tyre_set_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `tread_tenths_mm` | integer | NOT NULL | — | — | — |
| `pressure_kpa` | integer | nullable | — | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `note` | varchar(300) | nullable | — | — | — |
| `measured_at` | timestamptz | NOT NULL | — | now() | — |
| `measured_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `tyre_measurements_tyre_idx` | no | orgId, tyreId, measuredAt |

## `services`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `icon` | varchar(64) | NOT NULL | — | — | — |
| `label` | varchar(120) | NOT NULL | — | — | — |
| `label_ar` | varchar(120) | nullable | — | — | — |
| `duration_mins` | integer | nullable | — | — | — |
| `price_halalas` | bigint | nullable | — | — | money — integer halalas |

| Index | Unique | Columns |
| --- | --- | --- |
| `services_org_id_key` | yes | orgId, id |

## `job_cards`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `vehicle_brand` | varchar(60) | nullable | — | — | — |
| `vehicle_series` | varchar(80) | nullable | — | — | — |
| `vehicle_model` | varchar(60) | nullable | — | — | — |
| `vehicle_year` | integer | nullable | — | — | — |
| `odometer_km` | integer | nullable | — | — | — |
| `service` | varchar(32) | NOT NULL | — | — | — |
| `status` | varchar(24) | NOT NULL | — | 'pending' | — |
| `stage` | varchar(24) | NOT NULL | — | 'checkin' | — |
| `priority` | varchar(16) | NOT NULL | — | 'medium' | — |
| `assigned_tech_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `complaint` | text | nullable | — | — | — |
| `fuel_eighths` | integer | nullable | — | — | — |
| `belongings` | text | nullable | — | — | — |
| `addons_accepted` | text | nullable | — | — | — |
| `reported_issues` | text | nullable | — | — | — |
| `promised_at` | timestamptz | nullable | — | — | — |
| `qc_passed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `appointment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `booked_start_at` | timestamptz | nullable | — | — | — |
| `bay_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `expected_minutes` | integer | nullable | — | — | — |
| `expected_source` | varchar(16) | nullable | — | — | — |
| `expected_set_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `expected_set_at` | timestamptz | nullable | — | — | — |
| `redoes_job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `eta_at` | timestamptz | nullable | — | — | — |
| `eta_paused` | boolean | NOT NULL | — | false | — |
| `stage_entered_at` | timestamptz | NOT NULL | — | now() | — |
| `stage_escalated_at` | timestamptz | nullable | — | — | — |
| `payer_type` | varchar(16) | NOT NULL | — | 'retail' | — |
| `payer_partner_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `awaiting_fleet_confirmation` | boolean | NOT NULL | — | false | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_cards_org_id_key` | yes | orgId, id |
| `job_cards_org_code_idx` | yes | orgId, code |
| `job_cards_org_idx` | no | orgId, branchId, status |
| `job_cards_tech_idx` | no | orgId, assignedTechId |
| `job_cards_appointment_idx` | no | orgId, appointmentId |
| `job_cards_customer_visit_idx` | no | orgId, customerId, createdAt |
| `job_cards_stage_clock_idx` | no | orgId, stageEnteredAt |
| `job_cards_redoes_idx` | no | orgId, redoesJobCardId |

## `declined_jobs`

Declined Job Tracking & Follow-Up (Sprint 1, P0). A row per estimate line — or per whole estimate when the customer declines the job outright — a customer said no to. Deliberately its own table rather than a status on `estimate_lines`: a decline starts a sales follow-up lifecycle (contacted, reconsidering, expired…) that has nothing to do with the estimate's own document lifecycle, and recording it separately means an estimate's money totals are never at risk of a follow-up-workflow bug. `estimateLineId` is null when the whole estimate was declined rather than one line of it.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `estimate_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `estimate_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `advisor_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `reason_category` | varchar(32) | NOT NULL | — | 'other' | — |
| `reason_notes` | text | nullable | — | — | — |
| `safety_severity` | varchar(16) | NOT NULL | — | 'monitor' | — |
| `value_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `status` | varchar(24) | NOT NULL | — | 'declined' | — |
| `follow_up_date` | date | nullable | — | — | — |
| `follow_up_notes` | text | nullable | — | — | — |
| `declined_at` | timestamptz | NOT NULL | — | now() | — |
| `resolved_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `declined_jobs_org_idx` | no | orgId, branchId, status |
| `declined_jobs_estimate_idx` | no | orgId, estimateId |
| `declined_jobs_line_once_idx` | yes | orgId, estimateLineId |

## `inspection_findings`

Digital Vehicle Health Check — inspection findings (Sprint 2, P0). One row per checklist point on one job card; see `packages/contract/src/entities/inspection.ts` for why `internalNote` and `customerNote` are kept apart.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `category` | varchar(64) | NOT NULL | — | — | — |
| `category_ar` | varchar(64) | nullable | — | — | — |
| `item` | varchar(120) | NOT NULL | — | — | — |
| `item_ar` | varchar(120) | nullable | — | — | — |
| `severity` | varchar(16) | NOT NULL | — | 'ok' | — |
| `internal_note` | text | nullable | — | — | — |
| `customer_note` | text | nullable | — | — | — |
| `estimate_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `recorded_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `review_status` | varchar(24) | NOT NULL | — | 'recorded' | — |
| `check_requested_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `check_requested_at` | timestamptz | nullable | — | — | — |
| `check_request_note` | text | nullable | — | — | — |
| `supervisor_decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `supervisor_decided_at` | timestamptz | nullable | — | — | — |
| `supervisor_note` | text | nullable | — | — | — |
| `advisor_released_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `advisor_released_at` | timestamptz | nullable | — | — | — |
| `customer_price_halalas` | bigint | nullable | — | — | money — integer halalas |
| `customer_decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `customer_decided_at` | timestamptz | nullable | — | — | — |
| `customer_decision_source` | varchar(16) | nullable | — | — | — |
| `measurements` | jsonb | NOT NULL | — | sql`'[]'::jsonb` | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `inspection_findings_job_idx` | no | orgId, jobCardId |
| `inspection_findings_review_idx` | no | orgId, reviewStatus |
| `inspection_findings_estimate_line_idx` | no | orgId, estimateLineId |

## `inspection_media`

Photo/video evidence attached to an inspection finding. The bytes live on disk (`server/src/storage/media.ts`); `storageKey` is the only pointer to them a row carries — it is never returned to a client, which instead reads `GET /inspection-media/:id/file`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `finding_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `kind` | varchar(8) | NOT NULL | — | — | — |
| `stage` | varchar(8) | NOT NULL | — | 'before' | — |
| `storage_key` | varchar(255) | NOT NULL | — | — | — |
| `mime_type` | varchar(100) | NOT NULL | — | — | — |
| `size_bytes` | integer | NOT NULL | — | — | — |
| `annotations` | jsonb | NOT NULL | — | sql`'[]'::jsonb` | — |
| `uploaded_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `inspection_media_finding_idx` | no | orgId, findingId |
| `inspection_media_job_idx` | no | orgId, jobCardId |

## `arrival_signoffs`

The customer's signature on the car's condition at arrival (0199). One live row per job card, written with the check-in transition and never changed: `condition` is what the card said when it was signed. `signatureSvgPath` is null only once the customer's personal data has been erased.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `signed_by_name` | varchar(200) | NOT NULL | — | — | — |
| `signature_svg_path` | text | nullable | — | — | — |
| `agreed_at` | timestamptz | NOT NULL | — | — | — |
| `condition` | jsonb | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `arrival_signoffs_job_idx` | yes | orgId, jobCardId |

## `delivery_signoffs`

Customer sign-off at delivery (Sprint 2, P0). One row per job card — the signature image lives on disk (`server/src/storage/media.ts`), `storageKey` is the only pointer to it a row carries, and it is served only through `GET /delivery-signoffs/:id/signature`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `signed_by_name` | varchar(200) | NOT NULL | — | — | — |
| `agreed_at` | timestamptz | NOT NULL | — | — | — |
| `checklist` | jsonb | NOT NULL | — | sql`'{}'::jsonb` | — |
| `odometer_out` | integer | nullable | — | — | — |
| `storage_key` | varchar(255) | nullable | — | — | — |
| `signature_purge_key` | varchar(255) | nullable | — | — | — |
| `signature_archive_key` | varchar(255) | nullable | — | — | — |
| `mime_type` | varchar(100) | NOT NULL | — | — | — |
| `size_bytes` | integer | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `delivery_signoffs_job_idx` | no | orgId, jobCardId |
| `delivery_signoffs_purge_idx` | no | orgId |

## `gate_passes`

A gate pass — the one-time permission for a vehicle to leave the yard (MM-09). The delivery sign-off says the customer took the keys; this says when the car actually crossed the gate. The advisor issues a pass at the delivery desk, the customer shows the code, and the guard's scan marks the vehicle out — which spends the pass. `status` therefore only ever moves `issued → used`, and the route that moves it is the only route that can. `code` is stored in the clear, unlike `approval_links.token_hash`: a pass has to be re-readable at the desk (the customer lost their phone, the printer jammed), and the code is not a secret the customer must not have — it is the thing they show the guard. The single-use guarantee comes from the status transition, not from the code's secrecy.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `code` | varchar(64) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'issued' | — |
| `expires_at` | timestamptz | NOT NULL | — | — | — |
| `used_at` | timestamptz | nullable | — | — | — |
| `used_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `vehicle_label` | varchar(200) | nullable | — | — | presentation string from the design bundle |
| `customer_name` | varchar(200) | nullable | — | — | — |
| `job_card_code` | varchar(64) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `gate_passes_job_idx` | no | orgId, jobCardId |
| `gate_passes_code_idx` | yes | orgId, code |

## `job_holds`

A job waiting on parts, or on an approval no other row holds (CC-10). Recorded, not derived: no table ties a job card to the parts it needs — a purchase order names a supplier, not a job — so the supervisor says so, with the person chasing it. A job waiting on its own `sent` estimate is derived by `GET /workshop/blocked-work` and never stored here. One open hold per job per reason (`job_holds_open_idx`); releasing one stamps `releasedAt`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `reason` | varchar(16) | NOT NULL | — | — | — |
| `note` | varchar(500) | nullable | — | — | — |
| `owner_user_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `raised_at` | timestamptz | NOT NULL | — | now() | — |
| `released_at` | timestamptz | nullable | — | — | — |
| `released_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `release_note` | varchar(500) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_holds_open_idx` | yes | orgId, jobCardId, reason |
| `job_holds_job_idx` | no | orgId, jobCardId |
| `job_holds_org_idx` | no | orgId, branchId |

## `job_line_progress`

Which approved lines of work are done (workshop flow phase 4, `drizzle/0143`). One live row per estimate line; undo soft-deletes it, so who marked it done and when survives. The repair → qc gate (D-216) counts the approved lines with no live row here.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `estimate_line_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `done_at` | timestamptz | NOT NULL | — | now() | — |
| `done_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `note` | varchar(500) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_line_progress_live_idx` | yes | orgId, estimateLineId |
| `job_line_progress_job_idx` | no | orgId, jobCardId |

## `job_card_notes`

Notes staff write on a job card, at any stage (0201). Add-only, and never shown to a customer: RLS gives `self` and `external` no row.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `author_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `body` | text | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_card_notes_job_idx` | no | orgId, jobCardId, createdAt |

## `canned_jobs`

Canned Jobs — predefined, priced service packages (build-order item 5). `priceHalalas`/`lineCount` are stored, computed at write time from `lines` the same way `estimates.subtotalHalalas` is computed from `estimate_lines` — never derived from a join at read time.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(160) | NOT NULL | — | — | — |
| `name_ar` | varchar(160) | nullable | — | — | — |
| `category` | varchar(64) | nullable | — | — | — |
| `description` | text | nullable | — | — | — |
| `active` | boolean | NOT NULL | — | true | — |
| `price_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `line_count` | integer | NOT NULL | — | 0 | — |
| `customer_visible` | boolean | NOT NULL | — | false | — |
| `service` | varchar(32) | nullable | — | — | — |
| `standard_minutes` | integer | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `canned_jobs_org_idx` | no | orgId, branchId, active |
| `canned_jobs_standard_service_idx` | yes | orgId, service |
| `canned_jobs_org_id_key` | yes | orgId, id |

## `canned_job_lines`

One line of a canned job's bundle — the same shape `estimate_lines` carries, copied verbatim into an estimate when the package is applied (never referenced live, so a later catalog price change cannot silently move an estimate someone already priced from it).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `canned_job_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `description_ar` | varchar(300) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `qty` | numeric | NOT NULL | — | — | — |
| `unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `part_sku` | varchar(64) | nullable | — | — | — |
| `sort` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `canned_job_lines_job_idx` | no | orgId, cannedJobId |

## `quality_control`

Quality Control — final inspection process before vehicle delivery. One row per job card at QC stage, recording pass/fail and inspector.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `status` | varchar(32) | NOT NULL | — | 'pending' | — |
| `passed` | boolean | NOT NULL | — | false | — |
| `inspected_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `inspected_at` | timestamptz | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |
| `checklist` | jsonb | NOT NULL | — | sql`'[]'::jsonb` | — |
| `result` | varchar(16) | nullable | — | — | — |
| `road_test_m` | integer | nullable | — | — | — |
| `odometer_after_km` | integer | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `quality_control_org_idx` | no | orgId, branchId |

## `job_service_moves`

One customer-visible move on one job, recorded once (CC-08). **The unique index is the "one notification per event" guarantee.** `(org_id, job_card_id, event, source_ref)` is unique, and `source_ref` names what caused the move (a pause id, the job itself for "started"), so a retried request or a second server cannot file the same move twice and a customer is never told a move twice. The inbox row (the in-app/push boundary) is filed in the same transaction as this row. `external_outcome` is the honest result of the one SMS/WhatsApp attempt: `sent_mock` / `accepted` (a transport accepted it — never a delivery), `unavailable` (provider not configured), `opted_out`, `no_channel` (customer chose neither), `no_phone`, `failed`. Null until attempted.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `event` | varchar(24) | NOT NULL | — | — | — |
| `source_ref` | varchar(64) | NOT NULL | — | — | — |
| `notification_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `external_channel` | varchar(16) | nullable | — | — | — |
| `external_outcome` | varchar(16) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_service_moves_once_idx` | yes | orgId, jobCardId, event, sourceRef |
| `job_service_moves_job_idx` | no | orgId, jobCardId |

## `job_part_requests`

A technician's request for more parts on a job (`drizzle/0135`). `requested → approved | declined`, then `approved → issued`. The approver holds a role the organization lists under D-096 and is never the requester (`job_part_requests_independent_chk`); the storekeeper issues the part through the inventory ledger, and `movement_id` is the `inventory_movements` row that issue wrote. No price column: a technician reads this table, and what a part costs is not theirs to see.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_code` | varchar(32) | NOT NULL | — | — | — |
| `vehicle_label` | varchar(200) | nullable | — | — | presentation string from the design bundle |
| `technician_name` | varchar(200) | NOT NULL | — | — | — |
| `requested_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `description` | varchar(200) | NOT NULL | — | — | — |
| `part_sku` | varchar(64) | nullable | — | — | — |
| `part_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `qty` | integer | NOT NULL | — | — | — |
| `reason` | varchar(500) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'requested' | — |
| `decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `decided_at` | timestamptz | nullable | — | — | — |
| `decision_note` | varchar(500) | nullable | — | — | — |
| `issued_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `issued_at` | timestamptz | nullable | — | — | — |
| `issued_part_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `issued_part_sku` | varchar(64) | nullable | — | — | — |
| `movement_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `parts_request_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `on_hand_at_request` | integer | nullable | — | — | — |
| `flow_state` | varchar(24) | nullable | — | — | — |
| `reserved_qty` | integer | NOT NULL | — | 0 | — |
| `purchase_order_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `issue_source` | varchar(24) | nullable | — | — | — |
| `issued_to_technician_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `estimate_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_part_requests_part_idx` | no | orgId, partId |
| `job_part_requests_org_id_key` | yes | orgId, id |
| `job_part_requests_estimate_line_idx` | no | orgId, estimateLineId |
| `job_part_requests_parts_request_idx` | no | orgId, partsRequestId |
| `job_part_requests_org_code_idx` | yes | orgId, code |
| `job_part_requests_job_idx` | no | orgId, jobCardId |
| `job_part_requests_requester_idx` | no | orgId, requestedBy |
| `job_part_requests_open_idx` | no | orgId, status |

## `job_assignment_offers`

One offer of one job card to one technician (`drizzle/0116`). **Assigning is an offer, not a fact.** `POST /jobs/:id/assign` still writes `job_cards.assigned_tech_id` — the board, the `assigned` data scope and the technician's own job list all key off that column and none of them change — and it now also files a row here in `offered`. The technician answers it: `accepted`, `rejected`, or `change_requested` with what needs to change. **Why a table and not two columns on `job_cards`.** The answer carries a reason, the assigner carries a reply, and both are the history of the job: "offered to Khalid, who could not take it because the lift was down, then offered to Omar" is three facts about three different moments. Columns on the card would hold only the latest, and the one before it is exactly what a supervisor asking "why is this car still here" needs. **The live offer.** A partial unique index over `(org_id, job_card_id)` where `superseded_at IS NULL` makes exactly one offer current per job, so a reassignment cannot leave two offers racing to be answered. Reassigning stamps `superseded_at` on the outgoing offer rather than deleting it. **A rejected job returns to the unassigned pool.** The respond route clears `job_cards.assigned_tech_id` in the same transaction as the rejection, so the pool is never a derived view that can disagree with the offer. `user_id` is the technician's linked login, copied at offer time, and is what `r_own` in 0116 narrows the own/assigned scopes by — a technician sees the offers made to them and no one else's. It is nullable because `technicians.user_id` is: a technician with no login cannot be the one to answer, and the route says so instead of inventing an answer.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_code` | varchar(32) | NOT NULL | — | — | — |
| `technician_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `technician_name` | varchar(200) | NOT NULL | — | — | — |
| `user_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `status` | varchar(24) | NOT NULL | — | 'offered' | — |
| `reason` | text | nullable | — | — | — |
| `responded_at` | timestamptz | nullable | — | — | — |
| `answer` | text | nullable | — | — | — |
| `answered_at` | timestamptz | nullable | — | — | — |
| `offered_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `superseded_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_assignment_offers_live_idx` | yes | orgId, jobCardId |
| `job_assignment_offers_job_idx` | no | orgId, jobCardId |
| `job_assignment_offers_tech_idx` | no | orgId, technicianId, status |
| `job_assignment_offers_user_idx` | no | orgId, userId |
| `job_assignment_offers_org_idx` | no | orgId, branchId |

## `reception_queue_entries`

The reception counter's waiting order (CC-10): a walk-in, or an arrival for a booking. `ticketNumber` counts per branch per Riyadh day and is what the counter calls out and the waiting-room board shows — never the name. A booking arrives once (`reception_queue_entries_appointment_idx`).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `service_date` | date | NOT NULL | — | — | — |
| `ticket_number` | integer | NOT NULL | — | — | — |
| `source` | varchar(16) | NOT NULL | — | — | — |
| `appointment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | NOT NULL | — | — | — |
| `phone` | varchar(32) | nullable | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | nullable | — | — | presentation string from the design bundle |
| `plate` | varchar(16) | nullable | — | — | — |
| `reason` | varchar(500) | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'waiting' | — |
| `arrived_at` | timestamptz | NOT NULL | — | now() | — |
| `called_at` | timestamptz | nullable | — | — | — |
| `served_at` | timestamptz | nullable | — | — | — |
| `left_at` | timestamptz | nullable | — | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `reception_queue_entries_ticket_idx` | yes | orgId, branchId, serviceDate, ticketNumber |
| `reception_queue_entries_appointment_idx` | yes | orgId, appointmentId |
| `reception_queue_entries_day_idx` | no | orgId, branchId, serviceDate, status |

## `waiting_room_displays`

A waiting-room board link for one branch (CC-10). Only the SHA-256 of the token is stored, like `approvalLinks.tokenHash`; `revokedAt` is the control (a board has no expiry — one that goes dark at midnight is the failure a waiting room notices first).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `label` | varchar(80) | NOT NULL | — | — | — |
| `token_hash` | varchar(64) | NOT NULL | — | — | — |
| `revoked_at` | timestamptz | nullable | — | — | — |
| `revoked_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `revoke_reason` | varchar(500) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `waiting_room_displays_token_idx` | yes | tokenHash |
| `waiting_room_displays_org_idx` | no | orgId, branchId |

## `workshop_tools`

Workshop tools & equipment (Tools). Warranty cover is a link to `equipment_warranties`, not a copy of it. `checked_out` is reached only through the checkout route, which also appends to the log below.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `category` | varchar(16) | NOT NULL | — | 'other' | — |
| `serial_number` | varchar(80) | nullable | — | — | — |
| `location` | varchar(80) | nullable | — | — | — |
| `assigned_technician_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `assigned_technician_name` | varchar(200) | nullable | — | — | — |
| `calibration_due` | date | nullable | — | — | — |
| `maintenance_interval_days` | integer | nullable | — | — | — |
| `last_serviced_on` | date | nullable | — | — | — |
| `maintenance_due` | date | nullable | — | — | — |
| `expected_return_on` | date | nullable | — | — | — |
| `warranty_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `status` | varchar(16) | NOT NULL | — | 'available' | — |
| `holder_technician_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `holder_technician_name` | varchar(200) | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `workshop_tools_org_code_idx` | yes | orgId, code |
| `workshop_tools_org_idx` | no | orgId, branchId, status |

## `workshop_tool_checkouts`

The checkout log — append-only. A trigger refuses UPDATE, DELETE and TRUNCATE, the same footing `audit_log` stands on: who had a tool when is a history, and a history that can be edited is not one.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `tool_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `tool_code` | varchar(16) | NOT NULL | — | — | — |
| `action` | varchar(16) | NOT NULL | — | — | — |
| `technician_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `technician_name` | varchar(200) | nullable | — | — | — |
| `expected_return_on` | date | nullable | — | — | — |
| `request_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `note` | varchar(500) | nullable | — | — | — |
| `recorded_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `workshop_tool_checkouts_tool_idx` | no | orgId, toolId, recordedAt |

## `workshop_tool_requests`

The request-and-approve step before a checkout (GL-10). A technician who cannot be handed a tool at the counter asks for it; whoever runs the crib approves or refuses. The row is the decision's record: who asked, for what, until when, who decided and what they said. `status` moves `pending → approved → fulfilled`, or `pending → rejected`, or `pending → cancelled`, and only through the request routes — the collection is read-only for a generic write, the same footing the checkout log stands on. A checkout that fulfils the request stamps `checkoutId`, so the request and the log row point at each other.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `tool_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `tool_code` | varchar(16) | NOT NULL | — | — | — |
| `tool_name` | varchar(200) | NOT NULL | — | — | — |
| `technician_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `technician_name` | varchar(200) | NOT NULL | — | — | — |
| `needed_from` | date | nullable | — | — | — |
| `expected_return_on` | date | NOT NULL | — | — | — |
| `reason` | varchar(500) | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `decided_at` | timestamptz | nullable | — | — | — |
| `decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `decision_note` | varchar(500) | nullable | — | — | — |
| `checkout_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `workshop_tool_requests_tool_idx` | no | orgId, toolId, status |
| `workshop_tool_requests_queue_idx` | no | orgId, status, expectedReturnOn |

## `service_bays`

A service bay. Records only what is a property of the bay — its code, what it is for, and whether it is in service. Occupancy is derived from the live job card whose `bay_id` names it (`job_cards_live_bay_idx` makes that at most one), so there is no `occupied` column to drift.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `name` | varchar(120) | NOT NULL | — | — | — |
| `name_ar` | varchar(120) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | 'general' | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `blocked_reason` | varchar(300) | nullable | — | — | — |
| `blocked_since` | timestamptz | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `service_bays_org_id_key` | yes | orgId, id |
| `service_bays_org_code_idx` | yes | orgId, code |
| `service_bays_org_idx` | no | orgId, branchId, status |

## `workshop_photos`

Walkaround, QC and part photos (`part_new` / `part_old`, GL-07). The bytes live in the A1 media store (`storage/media.ts`); `storageKey` is never sent to a client, which reads `GET /workshop-photos/:id/file` instead.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `purpose` | varchar(16) | NOT NULL | — | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `walkaround_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `part_warranty_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_checklist_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `checklist_item_key` | varchar(40) | nullable | — | — | — |
| `caption` | varchar(200) | nullable | — | — | — |
| `storage_key` | varchar(255) | NOT NULL | — | — | — |
| `mime_type` | varchar(100) | NOT NULL | — | — | — |
| `size_bytes` | integer | NOT NULL | — | — | — |
| `uploaded_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `workshop_photos_job_idx` | no | orgId, jobCardId |
| `workshop_photos_walkaround_idx` | no | orgId, walkaroundId |
| `workshop_photos_part_warranty_idx` | no | orgId, partWarrantyId |
| `workshop_photos_checklist_idx` | no | orgId, vehicleChecklistId |

## `checklist_templates`

A reusable checklist: its points, in order. `itemCount` is stored at write time from `items`, the way `canned_jobs.line_count` is.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(160) | NOT NULL | — | — | — |
| `name_ar` | varchar(160) | nullable | — | — | — |
| `items` | jsonb | NOT NULL | — | sql`'[]'::jsonb` | — |
| `item_count` | integer | NOT NULL | — | 0 | — |
| `active` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `checklist_templates_org_id_key` | yes | orgId, id |
| `checklist_templates_org_idx` | no | orgId, branchId, active |

## `vehicle_checklists`

One checklist walked on one vehicle or job card. The template's points are copied in (`items`) so a later template edit never rewrites a checklist already walked; the tallies are stored at write time from the answers.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `template_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `template_name` | varchar(160) | NOT NULL | — | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `items` | jsonb | NOT NULL | — | sql`'[]'::jsonb` | — |
| `answers` | jsonb | NOT NULL | — | sql`'[]'::jsonb` | — |
| `status` | varchar(16) | NOT NULL | — | 'in_progress' | — |
| `pass_count` | integer | NOT NULL | — | 0 | — |
| `attention_count` | integer | NOT NULL | — | 0 | — |
| `fail_count` | integer | NOT NULL | — | 0 | — |
| `na_count` | integer | NOT NULL | — | 0 | — |
| `completed_at` | timestamptz | nullable | — | — | — |
| `completed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `vehicle_checklists_org_id_key` | yes | orgId, id |
| `vehicle_checklists_org_idx` | no | orgId, branchId, status |
| `vehicle_checklists_job_idx` | no | orgId, jobCardId |

## `vehicle_walkarounds`

A walkaround: the car's condition at handover, with damage marks and — in `workshop_photos` — the photos that evidence them.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `kind` | varchar(16) | NOT NULL | — | 'checkin' | — |
| `odometer_km` | integer | nullable | — | — | — |
| `fuel_eighths` | integer | nullable | — | — | — |
| `damage` | jsonb | NOT NULL | — | sql`'[]'::jsonb` | — |
| `damage_count` | integer | NOT NULL | — | 0 | — |
| `notes` | text | nullable | — | — | — |
| `recorded_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `vehicle_walkarounds_org_id_key` | yes | orgId, id |
| `vehicle_walkarounds_org_idx` | no | orgId, branchId, createdAt |
| `vehicle_walkarounds_job_idx` | no | orgId, jobCardId |

## `storage_slots`

A storage place — a parking slot or a tyre rack. Occupancy is derived from the un-released `stored_items` row naming it.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `name` | varchar(120) | NOT NULL | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | 'mixed' | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `daily_rate_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `storage_slots_org_id_key` | yes | orgId, id |
| `storage_slots_org_code_idx` | yes | orgId, code |
| `storage_slots_org_idx` | no | orgId, branchId, status |

## `stored_items`

One stay in storage. `feeHalalas` is computed at release from the days and the rate copied at check-in (`storageFeeHalalas`) — it is a recorded charge, not an invoice.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `slot_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `tyre_set_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `label` | varchar(200) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'stored' | — |
| `checked_in_at` | timestamptz | NOT NULL | — | now() | — |
| `checked_out_at` | timestamptz | nullable | — | — | — |
| `daily_rate_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `fee_halalas` | bigint | nullable | — | — | money — integer halalas |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `stored_items_slot_idx` | no | orgId, slotId, status |

## `loaner_vehicles`

A courtesy car. `status` is the car's own state; whether it is on loan is derived from its open agreement. Mileage and fuel are what the last return recorded.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `plate` | varchar(16) | NOT NULL | — | — | — |
| `make_model` | varchar(160) | NOT NULL | — | — | — |
| `vin` | varchar(17) | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'available' | — |
| `mileage_km` | integer | NOT NULL | — | 0 | — |
| `fuel_eighths` | integer | NOT NULL | — | 8 | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `loaner_vehicles_org_id_key` | yes | orgId, id |
| `loaner_vehicles_org_plate_idx` | yes | orgId, plate |

## `loaner_agreements`

A loan: one car, one customer, out and back. `loaner_agreements_one_out_idx` (partial unique, in the migration) is what makes a car impossible to hand out twice at once, whatever two counters do concurrently.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `loaner_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `loaner_label` | varchar(200) | NOT NULL | — | — | presentation string from the design bundle |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | NOT NULL | — | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `status` | varchar(16) | NOT NULL | — | 'out' | — |
| `out_at` | timestamptz | NOT NULL | — | now() | — |
| `due_at` | timestamptz | NOT NULL | — | — | — |
| `returned_at` | timestamptz | nullable | — | — | — |
| `out_mileage_km` | integer | NOT NULL | — | — | — |
| `in_mileage_km` | integer | nullable | — | — | — |
| `out_fuel_eighths` | integer | NOT NULL | — | — | — |
| `in_fuel_eighths` | integer | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |
| `issued_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `returned_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `loaner_agreements_loaner_idx` | no | orgId, loanerId, status |

## `job_time_entries`

One technician's timer on one assigned job card. `running` and `paused` are the live states (the partial unique index allows one live timer per technician); `stopped` has an `ended_at`. `net_minutes` is clocked minus approved/automatic pauses, computed at stop and recomputed when a pending pause is later approved or rejected. `user_id` is the punching principal and the own-scope anchor, same discipline as `time_clock_entries`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `technician_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `technician_name` | varchar(200) | NOT NULL | — | — | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_code` | varchar(32) | NOT NULL | — | — | — |
| `started_at` | timestamptz | NOT NULL | — | — | — |
| `ended_at` | timestamptz | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'running' | — |
| `paused_minutes` | integer | NOT NULL | — | 0 | — |
| `net_minutes` | integer | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_time_entries_org_id_key` | yes | orgId, id |
| `job_time_entries_one_live_idx` | yes | orgId, technicianId |
| `job_time_entries_org_idx` | no | orgId, branchId, startedAt |
| `job_time_entries_tech_idx` | no | orgId, technicianId, startedAt |
| `job_time_entries_job_idx` | no | orgId, jobCardId |
| `job_time_entries_user_idx` | no | orgId, userId |

## `job_pauses`

One pause of a job timer. `auto`/`approved` count as pause time; `pending` awaits a supervisor; `rejected` counts as working time. The reason's code and both labels are echoed at pause time so a decision and a report read without a join even if the catalog row is later edited or retired.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_time_entry_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `technician_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `reason_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `reason_code` | varchar(64) | NOT NULL | — | — | — |
| `reason_label_en` | varchar(200) | NOT NULL | — | — | — |
| `reason_label_ar` | varchar(200) | NOT NULL | — | — | — |
| `note` | text | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `started_at` | timestamptz | NOT NULL | — | — | — |
| `ended_at` | timestamptz | nullable | — | — | — |
| `minutes` | integer | nullable | — | — | — |
| `approval_requested_at` | timestamptz | nullable | — | — | — |
| `approved_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_at` | timestamptz | nullable | — | — | — |
| `rejected_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `rejected_at` | timestamptz | nullable | — | — | — |
| `rejection_note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_pauses_entry_idx` | no | orgId, jobTimeEntryId |
| `job_pauses_pending_idx` | no | orgId, status |
| `job_pauses_user_idx` | no | orgId, userId |

## `job_pause_reasons`

The org's pause-reason catalog. No rows means `JOB_PAUSE_REASON_DEFAULTS` (packages/contract) apply. Org-level only (`branch_id IS NULL`), like `time_clock_policies`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(64) | NOT NULL | — | — | — |
| `label_en` | varchar(200) | NOT NULL | — | — | — |
| `label_ar` | varchar(200) | NOT NULL | — | — | — |
| `needs_approval` | boolean | NOT NULL | — | false | — |
| `requires_note` | boolean | NOT NULL | — | false | — |
| `sort` | integer | NOT NULL | — | 0 | — |
| `active` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_pause_reasons_org_code_idx` | yes | orgId, code |

## `job_timer_settings`

Per-garage job-timer settings. No row means the defaults apply (`require_open_shift = true`). Org-level only (`branch_id IS NULL`).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `require_open_shift` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_timer_settings_org_idx` | yes | orgId |

## `appointments`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `scheduled_date` | date | NOT NULL | — | — | — |
| `time_label` | varchar(16) | NOT NULL | — | — | presentation string from the design bundle |
| `start_minute` | integer | NOT NULL | — | — | — |
| `duration_mins` | integer | NOT NULL | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `vehicle_brand` | varchar(60) | nullable | — | — | — |
| `vehicle_series` | varchar(80) | nullable | — | — | — |
| `vehicle_model` | varchar(60) | nullable | — | — | — |
| `vehicle_year` | integer | nullable | — | — | — |
| `vin` | varchar(17) | nullable | — | — | — |
| `plate` | varchar(16) | NOT NULL | — | — | — |
| `service_label` | varchar(240) | NOT NULL | — | — | presentation string from the design bundle |
| `bay` | varchar(120) | NOT NULL | — | — | — |
| `bay_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `technician_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `technician_name` | varchar(200) | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'awaiting' | — |
| `series_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `number` | varchar(24) | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `appointments_org_id_key` | yes | orgId, id |
| `appointments_org_number_idx` | yes | orgId, number |
| `appointments_date_idx` | no | orgId, branchId, scheduledDate |
| `appointments_bay_idx` | no | orgId, scheduledDate, bay |
| `appointments_bay_id_idx` | no | orgId, bayId |
| `appointments_series_idx` | no | orgId, seriesId |

## `appointment_services`

The services on a booking, in the order they were picked (0204), each with its name, time and price as they stood then: repricing a service later does not change what a customer was told. `appointments.service_label` stays the one line the calendar, the reminders and the job card read.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `appointment_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `service_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `position` | integer | NOT NULL | — | — | — |
| `label` | varchar(120) | NOT NULL | — | — | — |
| `label_ar` | varchar(120) | nullable | — | — | — |
| `duration_mins` | integer | nullable | — | — | — |
| `price_halalas` | bigint | nullable | — | — | money — integer halalas |

| Index | Unique | Columns |
| --- | --- | --- |
| `appointment_services_once_idx` | yes | orgId, appointmentId, serviceId |
| `appointment_services_service_idx` | no | orgId, serviceId |

## `appointment_series`

A booking that repeats — the monthly service contract, the weekly courtesy check. The row is the plan, not the bookings: every occurrence is a real `appointments` row carrying `seriesId`, so the bay rule, the board, the reminders and the job-card hand-off apply to a recurring booking exactly as they do to a one-off. Materialising is what makes that true — a series that only computed its dates on demand would be a second kind of booking with its own rules and its own holes. `endDate` is the last date the series may book, inclusive, and is always present: a series that ran "until it is stopped" is one whose bookings pile up unseen. `status` is `active` or `ended` — `ended` after its end date passes or when a counter stops it early, and never reopened, because the bookings a series already made are history either way.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `frequency` | varchar(16) | NOT NULL | — | — | — |
| `scheduled_date` | date | NOT NULL | — | — | — |
| `time_label` | varchar(16) | NOT NULL | — | — | presentation string from the design bundle |
| `start_minute` | integer | NOT NULL | — | — | — |
| `duration_mins` | integer | NOT NULL | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `vehicle_brand` | varchar(60) | nullable | — | — | — |
| `vehicle_series` | varchar(80) | nullable | — | — | — |
| `vehicle_model` | varchar(60) | nullable | — | — | — |
| `vehicle_year` | integer | nullable | — | — | — |
| `vin` | varchar(17) | nullable | — | — | — |
| `plate` | varchar(16) | NOT NULL | — | — | — |
| `service_label` | varchar(240) | NOT NULL | — | — | presentation string from the design bundle |
| `bay` | varchar(120) | NOT NULL | — | — | — |
| `technician_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `technician_name` | varchar(200) | nullable | — | — | — |
| `end_date` | date | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `first_appointment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `appointment_series_org_id_key` | yes | orgId, id |
| `appointment_series_org_idx` | no | orgId, status, startMinute |
| `appointment_series_end_idx` | no | orgId, endDate |

## `appointment_series_exceptions`

One date of a series that was not booked, and why. Read by the board to explain a gap, and read by the materialiser so a date that was skipped is not booked again if the series is ever extended. A booking that was called off is an `appointments` row in `cancelled` *and* a row here: the row is what keeps the date out of a re-materialisation, the appointment is what the counter reads on the board.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `series_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `occurrence_date` | date | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | — | — |
| `appointment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `reason` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `appointment_series_exceptions_idx` | yes | orgId, seriesId, occurrenceDate |
| `appointment_series_exceptions_series_idx` | no | orgId, seriesId |

## `appointment_reminders`

A reminder for one real appointment. `sendAt` is when it falls due; no scheduler exists, so staff send it and `status` is what the transport answered — never `delivered`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `appointment_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `channel` | varchar(16) | NOT NULL | — | — | — |
| `offset_minutes` | integer | NOT NULL | — | — | — |
| `send_at` | timestamptz | NOT NULL | — | — | — |
| `status` | varchar(24) | NOT NULL | — | 'queued' | — |
| `attempts` | integer | NOT NULL | — | 0 | — |
| `last_attempt_at` | timestamptz | nullable | — | — | — |
| `mock` | boolean | nullable | — | — | — |
| `detail` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `appointment_reminders_org_status_idx` | no | orgId, status, sendAt |

## `estimates`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `subtotal_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `tax_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `discount_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `discount_code_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `valid_until` | timestamptz | nullable | — | — | — |
| `submitted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_at` | timestamptz | nullable | — | — | — |
| `customer_signed_at` | timestamptz | nullable | — | — | — |
| `customer_signature_channel` | varchar(16) | nullable | — | — | — |
| `customer_signature_challenge_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_signed_by_user_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_signature_note` | varchar(500) | nullable | — | — | — |
| `customer_signature_method` | varchar(16) | nullable | — | — | — |
| `customer_signed_by_name` | varchar(200) | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `estimates_org_code_idx` | yes | orgId, code |
| `estimates_org_idx` | no | orgId, branchId, status |
| `estimates_org_id_key` | yes | orgId, id |

## `estimate_lines`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `estimate_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `description_ar` | varchar(300) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `qty` | numeric | NOT NULL | — | — | — |
| `unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `part_sku` | varchar(64) | nullable | — | — | — |
| `sort` | integer | NOT NULL | — | 0 | — |
| `version_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `line_type` | varchar(16) | nullable | — | — | — |
| `payer_decision` | varchar(12) | NOT NULL | — | 'pending' | — |
| `approved_halalas` | bigint | nullable | — | — | money — integer halalas |
| `decision_reason` | text | nullable | — | — | — |
| `is_rework` | boolean | NOT NULL | — | false | — |
| `recommend_next_visit` | boolean | NOT NULL | — | false | — |
| `photo_count` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `estimate_lines_org_id_key` | yes | orgId, id |
| `estimate_lines_estimate_idx` | no | orgId, estimateId |
| `estimate_lines_version_idx` | no | orgId, versionId |

## `approval_lines`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `seq` | integer | NOT NULL | — | — | — |
| `item` | varchar(300) | NOT NULL | — | — | — |
| `item_ar` | varchar(300) | nullable | — | — | — |
| `qty` | double precision | NOT NULL | — | 1 | — |
| `unit_price_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `kind` | varchar(16) | nullable | — | — | — |
| `urgency` | varchar(16) | nullable | — | — | — |
| `note` | text | nullable | — | — | — |
| `note_ar` | text | nullable | — | — | — |

## `approval_links`

One per customer-approval session. The customer reaches the approval page through a single-use link — a URL that contains an opaque, hashed bearer token. The link is bound at issuance to a specific estimate `version` so a re-issued revision cannot be approved on a stale token; it expires (24h default); and it dies the moment a `/sign` call consumes it. Subsequent reads of a used token are 410, not "still good". Like `otp_challenges`, the plaintext token is never written: only its SHA-256 digest. The plaintext is returned once at issuance, lives in the customer's SMS/email, and is gone.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `estimate_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `estimate_version` | integer | NOT NULL | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `token_hash` | varchar(64) | NOT NULL | — | — | — |
| `expires_at` | timestamptz | NOT NULL | — | — | — |
| `used_at` | timestamptz | nullable | — | — | — |
| `consumed_by_action` | varchar(24) | nullable | — | — | — |
| `last_reminder_at` | timestamptz | nullable | — | — | — |
| `reminder_count` | integer | NOT NULL | — | 0 | — |
| `signature_challenge_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `approval_links_token_idx` | yes | orgId, tokenHash |
| `approval_links_estimate_idx` | no | orgId, estimateId, usedAt |
| `approval_links_active_idx` | no | expiresAt |

## `approval_evidence`

The evidence a customer-side approval leaves behind. Append-only; the trigger from 0011 applies so it cannot be edited after capture. Both the drawn SVG path and the typed full-name surface use the same row — one of `signatureSvgPath` / `fullName` is set, `signatureShape` says which. The audit log carries a digest of the path and the originating IP/user-agent; the row itself holds the artifact for replay. `approvalLinkId` names the one-time link the customer signed through, or is NULL when they signed while signed in — at the counter or in the portal, with no link (0175). Such a row still carries `challengeId`: the one-time code that proved the phone stands in for the token.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `approval_link_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `estimate_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `estimate_version` | integer | NOT NULL | — | — | — |
| `signature_shape` | varchar(16) | NOT NULL | — | — | — |
| `signature_svg_path` | text | nullable | — | — | — |
| `full_name` | varchar(200) | nullable | — | — | — |
| `action` | varchar(24) | NOT NULL | — | — | — |
| `accepted_line_ids` | jsonb | nullable | — | — | — |
| `reason` | text | nullable | — | — | — |
| `ip` | varchar(64) | nullable | — | — | — |
| `user_agent` | text | nullable | — | — | — |
| `challenge_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `approval_evidence_link_idx` | no | orgId, approvalLinkId |
| `approval_evidence_estimate_idx` | no | orgId, estimateId |

## `estimate_videos`

Video Estimates — a walkthrough clip on an estimate. The bytes live in the A1 media store; `storageKey` is never returned to a client, which reads `GET /estimate-videos/:id/file` instead.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `estimate_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `storage_key` | varchar(255) | NOT NULL | — | — | — |
| `mime_type` | varchar(100) | NOT NULL | — | — | — |
| `size_bytes` | integer | NOT NULL | — | — | — |
| `caption` | varchar(300) | nullable | — | — | — |
| `uploaded_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `estimate_videos_estimate_idx` | no | orgId, estimateId |

## `estimate_versions`

One version of an estimate (job core C1, `drizzle/0228`): v1 is the estimate as first sent, a later non-supplementary version is a revision that supersedes it, and a `supplementary` version is extra work found during repair — always a new payer decision, whatever the amount. `backfilled` marks the v1 rows 0228 wrote for estimates that predate job core. `estimates.version` is unrelated: it is the optimistic lock.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `estimate_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `version_no` | integer | NOT NULL | — | — | — |
| `supplementary` | boolean | NOT NULL | — | false | — |
| `status` | varchar(20) | NOT NULL | — | 'draft' | — |
| `note` | text | nullable | — | — | — |
| `sent_at` | timestamptz | nullable | — | — | — |
| `decided_at` | timestamptz | nullable | — | — | — |
| `backfilled` | boolean | NOT NULL | — | false | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `estimate_versions_org_id_key` | yes | orgId, id |
| `estimate_versions_estimate_id_key` | yes | orgId, estimateId, id |
| `estimate_versions_no_idx` | yes | orgId, estimateId, versionNo |
| `estimate_versions_job_idx` | no | orgId, jobCardId |

## `estimate_approvals`

Who decided which lines of a version, when, and through which channel (job core C1, `drizzle/0228`; HANDOFF §4 rule 8). Append-only by trigger.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `version_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `line_ids` | jsonb | NOT NULL | — | — | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `at` | timestamptz | NOT NULL | — | now() | — |
| `channel` | varchar(8) | NOT NULL | — | — | — |
| `note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `estimate_approvals_version_idx` | no | orgId, versionId, at |

## `qc_rounds`

One QC attempt on a job card (job core C2, `drizzle/0228`): six fixed items in `qc_round_items`; `passed` only at six out of six.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `round_no` | integer | NOT NULL | — | — | — |
| `passed` | boolean | NOT NULL | — | — | — |
| `recorded_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `recorded_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `qc_rounds_org_id_key` | yes | orgId, id |
| `qc_rounds_job_round_idx` | yes | orgId, jobCardId, roundNo |

## `qc_round_items`

One item's result in a QC round. The key is one of the six (CHECK).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `round_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `item_key` | varchar(32) | NOT NULL | — | — | — |
| `pass` | boolean | NOT NULL | — | — | — |
| `reason` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `qc_round_items_key_idx` | yes | orgId, roundId, itemKey |

## `invoices`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | NOT NULL | — | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `estimate_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `job_card_duplicate_of` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `job_card_share` | varchar(20) | nullable | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `due_date` | date | NOT NULL | — | — | — |
| `status` | varchar(20) | NOT NULL | — | 'draft' | — |
| `subtotal_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `tax_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `discount_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `discount_code_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `paid_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `credited_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `credit_applied_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `seller_vat_number` | varchar(20) | nullable | — | — | — |
| `buyer_vat_number` | varchar(20) | nullable | — | — | — |
| `qr_code` | text | nullable | — | — | — |
| `hash_prev` | varchar(64) | nullable | — | — | — |
| `hash_self` | varchar(64) | nullable | — | — | — |
| `issued_at` | timestamptz | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |
| `hash_scheme` | varchar(8) | nullable | — | — | — |
| `icv` | bigint | nullable | — | — | — |
| `zatca_status` | varchar(20) | nullable | — | — | — |
| `zatca_profile` | varchar(10) | nullable | — | — | — |
| `zatca_uuid` | varchar(36) | nullable | — | — | — |
| `signed_xml` | text | nullable | — | — | — |
| `cleared_xml` | text | nullable | — | — | — |
| `zatca_messages` | jsonb | nullable | — | — | — |
| `zatca_settled_at` | timestamptz | nullable | — | — | — |
| `buyer_address` | jsonb | nullable | — | — | — |
| `invoice_kind` | varchar(3) | nullable | — | — | — |
| `resubmits_invoice_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `invoices_org_code_idx` | yes | orgId, code |
| `invoices_org_icv_idx` | yes | orgId, icv |
| `invoices_org_zatca_uuid_idx` | yes | orgId, zatcaUuid |
| `invoices_org_idx` | no | orgId, branchId, status |
| `invoices_estimate_idx` | no | orgId, estimateId |
| `invoices_estimate_once_idx` | yes | orgId, estimateId |
| `invoices_org_job_card_id_idx` | yes | orgId, jobCardId |
| `invoices_org_job_card_share_idx` | yes | orgId, jobCardId, jobCardShare |
| `invoices_customer_idx` | no | orgId, customerId |
| `invoices_org_id_key` | yes | orgId, id |

## `invoice_summary_rollup`

The `/invoices/summary` totals, kept as invoices change (DEF-012, `drizzle/0129`): one row per (org, branch, status) over live invoices, written only by statement triggers on `invoices` — the application role holds no INSERT, UPDATE or DELETE on it. It carries the same `p_tenant` and `r_branch` policies as `invoices`, so summing the rows a principal can see equals aggregating the invoices it can see, for every scope but `self`. The migration header records why this is a trigger-maintained rollup and not a cache.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `status` | varchar(20) | NOT NULL | — | — | — |
| `invoice_count` | bigint | NOT NULL | — | 0 | — |
| `total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `subtotal_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `tax_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `discount_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `paid_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `credited_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `credit_applied_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |

## `invoice_lines`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `invoice_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `description_ar` | varchar(300) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `qty` | numeric | NOT NULL | — | — | — |
| `unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `part_sku` | varchar(64) | nullable | — | — | — |
| `sort` | integer | NOT NULL | — | 0 | — |
| `canned_job_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `tax_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `income_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `invoice_lines_invoice_idx` | no | orgId, invoiceId |
| `invoice_lines_org_id_key` | yes | orgId, id |
| `invoice_lines_tax_idx` | no | orgId, taxId |
| `invoice_lines_canned_job_idx` | no | orgId, cannedJobId |

## `credit_notes`

Credit notes (`drizzle/0032`, S3-T4): the only way an issued invoice is reduced. Served by `routes/invoices.ts`, not the generic registry. The amounts are computed by the server from the original invoice's lines and header (`computeCreditNoteTotals`) and re-computed under the invoice lock at issue. `appliedToReceivableHalalas + refundableHalalas = totalHalalas` once issued. The ZATCA fields (type 381, billing reference, reason code and text) are stored for Batch 6; `hashPrev`/`hashSelf` are reserved, NULL.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `invoice_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `invoice_code` | varchar(32) | nullable | — | — | — |
| `invoice_issued_at` | timestamptz | nullable | — | — | — |
| `debit_note_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `debit_note_code` | varchar(32) | nullable | — | — | — |
| `debit_note_issued_at` | timestamptz | nullable | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `reason_code` | varchar(32) | NOT NULL | — | — | — |
| `reason` | text | NOT NULL | — | — | — |
| `zatca_type_code` | smallint | NOT NULL | — | 381 | — |
| `subtotal_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `discount_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `tax_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `applied_to_receivable_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `refundable_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `refunded_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `seller_vat_number` | varchar(20) | nullable | — | — | — |
| `buyer_vat_number` | varchar(20) | nullable | — | — | — |
| `issued_at` | timestamptz | nullable | — | — | — |
| `issued_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `hash_prev` | varchar(64) | nullable | — | — | — |
| `hash_self` | varchar(64) | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |
| `qr_code` | text | nullable | — | — | — |
| `hash_scheme` | varchar(8) | nullable | — | — | — |
| `icv` | bigint | nullable | — | — | — |
| `zatca_status` | varchar(20) | nullable | — | — | — |
| `zatca_profile` | varchar(10) | nullable | — | — | — |
| `zatca_uuid` | varchar(36) | nullable | — | — | — |
| `signed_xml` | text | nullable | — | — | — |
| `cleared_xml` | text | nullable | — | — | — |
| `zatca_messages` | jsonb | nullable | — | — | — |
| `zatca_settled_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `credit_notes_org_code_idx` | yes | orgId, code |
| `credit_notes_org_icv_idx` | yes | orgId, icv |
| `credit_notes_org_zatca_uuid_idx` | yes | orgId, zatcaUuid |
| `credit_notes_invoice_idx` | no | orgId, invoiceId |
| `credit_notes_org_id_key` | yes | orgId, id |
| `credit_notes_debit_note_idx` | no | orgId, debitNoteId |

## `credit_note_lines`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `credit_note_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `invoice_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `debit_note_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `description_ar` | varchar(300) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `qty` | numeric | NOT NULL | — | — | — |
| `unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `sort` | integer | NOT NULL | — | 0 | — |
| `tax_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `income_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `credit_note_lines_note_idx` | no | orgId, creditNoteId |
| `credit_note_lines_tax_idx` | no | orgId, taxId |
| `credit_note_lines_invoice_line_idx` | no | orgId, invoiceLineId |
| `credit_note_lines_once_per_note_idx` | yes | creditNoteId, invoiceLineId |
| `credit_note_lines_once_per_debit_line_idx` | yes | creditNoteId, debitNoteLineId |
| `credit_note_lines_debit_line_idx` | no | orgId, debitNoteLineId |

## `credit_note_refunds`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `credit_note_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `invoice_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `debit_note_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `paid_on` | date | NOT NULL | — | — | — |
| `method` | varchar(40) | NOT NULL | — | — | — |
| `reference` | varchar(64) | nullable | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `credit_note_refunds_note_idx` | no | orgId, creditNoteId |

## `debit_notes`

A debit note (ZATCA 383): additional charges on an issued invoice, as its own receivable. See `packages/contract/src/entities/debitNote.ts`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `invoice_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `invoice_code` | varchar(32) | NOT NULL | — | — | — |
| `invoice_issued_at` | timestamptz | NOT NULL | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `reason_code` | varchar(32) | NOT NULL | — | — | — |
| `reason` | text | NOT NULL | — | — | — |
| `subtotal_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `discount_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `tax_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `paid_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `credited_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `credit_applied_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `seller_vat_number` | varchar(20) | nullable | — | — | — |
| `buyer_vat_number` | varchar(20) | nullable | — | — | — |
| `issued_at` | timestamptz | nullable | — | — | — |
| `issued_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |
| `qr_code` | text | nullable | — | — | — |
| `hash_prev` | varchar(64) | nullable | — | — | — |
| `hash_self` | varchar(64) | nullable | — | — | — |
| `hash_scheme` | varchar(8) | nullable | — | — | — |
| `icv` | bigint | nullable | — | — | — |
| `zatca_status` | varchar(20) | nullable | — | — | — |
| `zatca_profile` | varchar(10) | nullable | — | — | — |
| `zatca_uuid` | varchar(36) | nullable | — | — | — |
| `signed_xml` | text | nullable | — | — | — |
| `cleared_xml` | text | nullable | — | — | — |
| `zatca_messages` | jsonb | nullable | — | — | — |
| `zatca_settled_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `debit_notes_org_code_idx` | yes | orgId, code |
| `debit_notes_invoice_idx` | no | orgId, invoiceId |
| `debit_notes_org_icv_idx` | yes | orgId, icv |
| `debit_notes_org_zatca_uuid_idx` | yes | orgId, zatcaUuid |
| `debit_notes_org_id_id_idx` | yes | orgId, id |

## `debit_note_lines`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `debit_note_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `description_ar` | varchar(300) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `qty` | numeric | NOT NULL | — | — | — |
| `unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `part_sku` | varchar(64) | nullable | — | — | — |
| `sort` | integer | NOT NULL | — | 0 | — |
| `tax_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `income_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `debit_note_lines_note_idx` | no | orgId, debitNoteId |
| `debit_note_lines_tax_idx` | no | orgId, taxId |
| `debit_note_lines_org_id_id_idx` | yes | orgId, id |

## `debit_note_payments`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `debit_note_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `paid_on` | date | NOT NULL | — | — | — |
| `method` | varchar(40) | NOT NULL | — | — | — |
| `reference` | varchar(64) | nullable | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `debit_note_payments_note_idx` | no | orgId, debitNoteId |

## `document_sequences`

Per-organization document numbering and the invoice hash-chain head (`drizzle/0029_document_sequences.sql`, `src/db/document-sequences.ts`). One row per (org, document type, period): `last_value` is the last number handed out, advanced by an upsert in the same transaction as the document insert so the row lock serializes concurrent allocators. `period` is the UTC year for the yearly formats (INV/RCP/JE) and 0 for the ones that never reset. The `INV-CHAIN` row carries `chain_hash`, the org's last issued invoice hash. Deliberately not a universal-column tenant table — no id, no `branch_id`, no version, no soft delete, not in `TENANT_TABLES`, not in the registry. It is a counter, and it is org-wide on purpose: RLS here is org isolation plus the self-scope deny, with no branch narrowing, because a branch-narrowed count was what made two branches issue the same code. Triggers refuse a decrement, a cleared chain head, and any delete. Not money: a plain `bigint`, not the halala helper.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `doc_type` | varchar(16) | NOT NULL | — | — | — |
| `period` | integer | NOT NULL | — | — | — |
| `last_value` | bigint | NOT NULL | — | — | — |
| `chain_hash` | varchar(64) | nullable | — | — | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |

## `zatca_egs_units`

An EGS unit — the solution instance ZATCA issued a CSID to. One live unit per org. The private key and the CSID secrets are stored only as sealed ciphertext (`src/zatca/keys.ts`); never select them into a response.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `status` | varchar(20) | NOT NULL | — | — | — |
| `environment` | varchar(12) | NOT NULL | — | — | — |
| `common_name` | varchar(200) | NOT NULL | — | — | — |
| `egs_serial` | varchar(200) | NOT NULL | — | — | — |
| `invoice_type` | varchar(4) | NOT NULL | — | — | — |
| `seller_name` | varchar(200) | NOT NULL | — | — | — |
| `vat_number` | varchar(15) | NOT NULL | — | — | — |
| `cr_number` | varchar(20) | NOT NULL | — | — | — |
| `street` | varchar(200) | NOT NULL | — | — | — |
| `building_number` | varchar(4) | NOT NULL | — | — | — |
| `district` | varchar(120) | NOT NULL | — | — | — |
| `city` | varchar(120) | NOT NULL | — | — | — |
| `postal_code` | varchar(5) | NOT NULL | — | — | — |
| `additional_number` | varchar(4) | nullable | — | — | — |
| `private_key_sealed` | text | NOT NULL | — | — | — |
| `csr` | text | NOT NULL | — | — | — |
| `compliance_request_id` | varchar(64) | nullable | ref (no constraint) | — | — |
| `compliance_token` | text | nullable | — | — | — |
| `compliance_secret_sealed` | text | nullable | — | — | — |
| `compliance_checks` | jsonb | nullable | — | — | — |
| `production_token` | text | nullable | — | — | — |
| `production_secret_sealed` | text | nullable | — | — | — |
| `certificate` | text | nullable | — | — | — |
| `certificate_expires_at` | timestamptz | nullable | — | — | — |
| `certificate_warned_at` | timestamptz | nullable | — | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `zatca_egs_units_org_id_key` | yes | orgId, id |
| `zatca_egs_units_one_live_idx` | yes | orgId |

## `zatca_submissions`

The durable clearance/reporting queue: one row per signed document.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `document_type` | varchar(12) | NOT NULL | — | — | — |
| `document_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `egs_unit_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `mode` | varchar(10) | NOT NULL | — | — | — |
| `status` | varchar(10) | NOT NULL | — | 'pending' | — |
| `attempts` | integer | NOT NULL | — | 0 | — |
| `next_attempt_at` | timestamptz | NOT NULL | — | now() | — |
| `deadline_at` | timestamptz | NOT NULL | — | — | — |
| `deadline_warned_at` | timestamptz | nullable | — | — | — |
| `overdue_warned_at` | timestamptz | nullable | — | — | — |
| `last_http_status` | integer | nullable | — | — | — |
| `last_error` | text | nullable | — | — | — |
| `response` | jsonb | nullable | — | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `zatca_submissions_document_idx` | yes | orgId, documentType, documentId |
| `zatca_submissions_due_idx` | no | orgId, nextAttemptAt |
| `zatca_submissions_recent_idx` | no | orgId, createdAt |

## `payment_allocations`

Payment → many invoices. Append-only; the database refuses an allocation past the payment's amount. Every single-invoice payment has one (`direct`).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `payment_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `invoice_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `mode` | varchar(16) | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `payment_allocations_org_id_key` | yes | orgId, id |
| `payment_allocations_payment_idx` | no | orgId, paymentId |
| `payment_allocations_invoice_idx` | no | orgId, invoiceId |

## `invoice_disputes`

A payer's query of an invoice (statement disputes; a disputed short pay).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `invoice_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `reason_code` | varchar(32) | NOT NULL | — | — | — |
| `note` | varchar(2000) | NOT NULL | — | — | — |
| `amount_halalas` | bigint | nullable | — | — | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'open' | — |
| `outcome` | varchar(16) | nullable | — | — | — |
| `resolution_note` | varchar(2000) | nullable | — | — | — |
| `credit_note_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `resolved_at` | timestamptz | nullable | — | — | — |
| `resolved_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `invoice_disputes_org_id_key` | yes | orgId, id |
| `invoice_disputes_invoice_idx` | no | orgId, invoiceId |

## `short_pays`

A payer paid less than the invoice. Append-only.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `invoice_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `received_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `shortfall_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `reason` | varchar(500) | NOT NULL | — | — | — |
| `resolution` | varchar(8) | NOT NULL | — | — | — |
| `credit_note_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `dispute_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `short_pays_org_id_key` | yes | orgId, id |
| `short_pays_invoice_idx` | no | orgId, invoiceId |

## `payments`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `invoice_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `paid_on` | date | NOT NULL | — | — | — |
| `method` | varchar(40) | NOT NULL | — | — | — |
| `method_ar` | varchar(60) | nullable | — | — | — |
| `reference` | varchar(64) | nullable | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `note` | text | nullable | — | — | — |
| `partner_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `payments_org_id_key` | yes | orgId, id |
| `payments_invoice_idx` | no | orgId, invoiceId |

## `daily_closes`

The branch's end-of-day cash-up (`drizzle/0146`). One row per branch per business day. The expected figures are summed from `payments` by the route inside the transaction that writes the row, never sent by a client; the variance is `counted − expected` and the only signed money here. `closed` is final (the route refuses a second close with 409).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `business_date` | date | NOT NULL | — | — | — |
| `opened_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `closed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `expected_cash_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `counted_cash_halalas` | bigint | nullable | — | — | money — integer halalas |
| `variance_halalas` | bigint | nullable | — | — | money — integer halalas |
| `card_total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `transfer_total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `invoice_count` | integer | NOT NULL | — | 0 | — |
| `status` | varchar(16) | NOT NULL | — | 'open' | — |
| `note` | varchar(500) | nullable | — | — | — |
| `closed_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `daily_closes_branch_day_idx` | yes | orgId, branchId, businessDate |

## `receipts`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `receipt_date` | date | NOT NULL | — | — | — |
| `customer_name` | varchar(200) | NOT NULL | — | — | — |
| `invoice_code` | varchar(32) | nullable | — | — | — |
| `method` | varchar(40) | NOT NULL | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `receipts_org_code_idx` | yes | orgId, code |
| `receipts_org_id_key` | yes | orgId, id |

## `card_accounts`

One of a workshop's Moyasar accounts (`drizzle/0219`). `id` is what `gateway_payments.account_ref` names, and is in its notification address. A closed account takes no new payment and keeps its keys, so money already taken on it can still be read and refunded.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(80) | NOT NULL | — | — | — |
| `credentials_sealed` | text | nullable | — | — | — |
| `credentials_digest` | varchar(64) | nullable | — | — | — |
| `credentials_updated_at` | timestamptz | nullable | — | — | — |
| `secret_digest` | varchar(64) | nullable | — | — | — |
| `payments_enabled` | boolean | NOT NULL | — | false | — |
| `checked_digest` | varchar(64) | nullable | — | — | — |
| `health_ok` | boolean | nullable | — | — | — |
| `health_mode` | varchar(8) | nullable | — | — | — |
| `health_checked_at` | timestamptz | nullable | — | — | — |
| `health_detail` | text | nullable | — | — | — |
| `health_detail_ar` | text | nullable | — | — | — |
| `webhook_code` | varchar(12) | nullable | — | — | — |
| `webhook_code_at` | timestamptz | nullable | — | — | — |
| `webhook_received_at` | timestamptz | nullable | — | — | — |
| `closed_at` | timestamptz | nullable | — | — | — |
| `closed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `card_accounts_org_name_idx` | yes | orgId, name |
| `card_accounts_org_secret_idx` | yes | orgId, secretDigest |

## `branch_card_accounts`

The account a branch's card payments go to (`drizzle/0219`). One row per branch, `branch_id` being the branch itself; no account, no card payment.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `card_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `branch_card_accounts_branch_idx` | yes | orgId, branchId |
| `branch_card_accounts_account_idx` | no | orgId, cardAccountId |

## `gateway_payments`

A card payment taken through a gateway (`integrations/payments.ts`), from the moment a checkout is opened until it is captured, failed or refunded. The row exists *before* any money moves so that a webhook or a browser callback always has something to reconcile against, and so a capture is an idempotent state transition on a locked row rather than an insert that a retried webhook could repeat. `payment_id` is the `payments` row the capture produced — the same row a counter payment produces, posted to the ledger by the same function.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `invoice_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `account_ref` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `provider` | varchar(24) | NOT NULL | — | — | — |
| `mode` | varchar(16) | NOT NULL | — | — | — |
| `provider_ref` | varchar(80) | nullable | — | — | — |
| `provider_payment_id` | varchar(80) | nullable | ref (no constraint) | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `currency` | varchar(3) | NOT NULL | — | — | — |
| `status` | varchar(20) | NOT NULL | — | 'initiated' | — |
| `refunded_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `redirect_url` | text | nullable | — | — | — |
| `payment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `captured_at` | timestamptz | nullable | — | — | — |
| `failure_reason` | text | nullable | — | — | — |
| `mock` | boolean | NOT NULL | — | false | — |
| `captured_halalas` | bigint | nullable | — | — | money — integer halalas |
| `receipt_code` | varchar(32) | nullable | — | — | — |
| `confirmed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `checked_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `gateway_payments_one_open_idx` | yes | orgId, invoiceId |
| `gateway_payments_invoice_idx` | no | orgId, invoiceId |
| `gateway_payments_provider_ref_idx` | yes | provider, providerRef |
| `gateway_payments_account_idx` | no | orgId, accountRef |

## `gateway_refunds`

A refund of a gateway card payment against an issued credit note (`POST /credit-notes/:id/card-refund`). The row is written `processing` *before* the gateway is called, so a crash between the two leaves a row that says a refund may be in flight — never one that says it did or did not happen. `refunded` once the gateway confirms; `credit_note_refund_id` once the credit-note refund is recorded and posted. `failed` means the gateway refused, nothing left the account, and the same key may retry.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `gateway_payment_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `credit_note_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `idempotency_key` | varchar(128) | NOT NULL | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'processing' | — |
| `provider_refund_ref` | varchar(80) | nullable | — | — | — |
| `credit_note_refund_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `failure_reason` | text | nullable | — | — | — |
| `mock` | boolean | NOT NULL | — | false | — |
| `sent_at` | timestamptz | nullable | — | — | — |
| `checked_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `gateway_refunds_org_key_idx` | yes | orgId, idempotencyKey |
| `gateway_refunds_payment_idx` | no | orgId, gatewayPaymentId |
| `gateway_refunds_note_idx` | no | orgId, creditNoteId |

## `webhook_events`

Every provider webhook delivery this API accepted, keyed by the provider's own event id. The unique index is the idempotency: a redelivered event collides and is acknowledged without being processed twice. Not tenant-owned. A webhook arrives before anything knows which tenant it belongs to; the handler resolves that from the verified payload and does the tenant work under `withTenant`. Nothing here is business data.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `provider` | varchar(24) | NOT NULL | — | — | — |
| `event_id` | varchar(160) | NOT NULL | ref (no constraint) | — | — |
| `event_type` | varchar(60) | NOT NULL | — | — | — |
| `outcome` | varchar(16) | NOT NULL | — | — | — |
| `received_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `webhook_events_provider_event_idx` | yes | provider, eventId |

## `payment_tokens`

Saved payment methods (customer app wallet) — the payment provider's opaque token reference only. No PAN, CVV, expiry or cardholder name has a column; `drizzle/0045_customer_app.sql` CHECKs every free-text column against a 12+ digit run. `brand`/`last4` are as the tokeniser reported them. Readable only under the `self` scope (`r_holder_only`): staff never see a token reference.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `provider` | varchar(40) | NOT NULL | — | — | — |
| `token_ref` | varchar(200) | NOT NULL | — | — | — |
| `brand` | varchar(24) | nullable | — | — | — |
| `last4` | varchar(4) | nullable | — | — | — |
| `label` | varchar(60) | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `mock` | boolean | NOT NULL | — | false | — |
| `removed_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `payment_tokens_org_ref_idx` | yes | orgId, provider, tokenRef |
| `payment_tokens_customer_idx` | no | orgId, customerId, status |

## `chart_of_accounts`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(24) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `type` | varchar(40) | NOT NULL | — | — | — |
| `balance_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `children_count` | integer | NOT NULL | — | 0 | — |
| `parent_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `account_type` | varchar(32) | NOT NULL | — | — | — |
| `reconcile` | boolean | NOT NULL | — | false | — |
| `currency` | varchar(3) | nullable | — | — | — |
| `deprecated` | boolean | NOT NULL | — | false | — |
| `note` | text | nullable | — | — | — |
| `odoo_external_id` | varchar(128) | nullable | ref (no constraint) | — | — |
| `group_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `coa_org_code_idx` | yes | orgId, code |
| `coa_org_group_idx` | no | orgId, groupId |
| `chart_of_accounts_org_id_key` | yes | orgId, id |

## `account_groups`

Odoo's `account.group` (finance F1-01, `drizzle/0147`): a named range of account codes by prefix, nested by `parentId`. Org-level like the chart (`account_groups_org_level` CHECKs `branch_id IS NULL`). Nothing is ever posted to a group; the chart screen rolls account balances up into it.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code_prefix_start` | varchar(24) | NOT NULL | — | — | — |
| `code_prefix_end` | varchar(24) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `parent_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `odoo_external_id` | varchar(128) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `account_groups_org_range_idx` | yes | orgId, codePrefixStart, codePrefixEnd |
| `account_groups_org_parent_idx` | no | orgId, parentId |

## `account_journals`

Odoo's `account.journal`. Every posting is made in one, and its entries are numbered from the journal's own gapless sequence per year (`journalSequences`). A cash journal is a branch's cash box and may carry `branchId`; every other type is the organization's (`account_journals_branch_only_cash` CHECK, SQL only). The account columns are same-org references to the chart.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(8) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `type` | varchar(16) | NOT NULL | — | — | — |
| `default_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `suspense_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `profit_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `loss_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `active` | boolean | NOT NULL | — | true | — |
| `odoo_external_id` | varchar(128) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `account_journals_org_code_idx` | yes | orgId, code |
| `account_journals_org_id_key` | yes | orgId, id |
| `account_journals_org_type_branch_idx` | no | orgId, type, branchId |

## `company_accounting_settings`

The organization's default accounts, by the role the posting rules give them (`ACCOUNT_ROLES` in the contract; `resolveAccounts` reads it). One row per organization, org-level (`company_accounting_settings_org_level` CHECK). A NULL role is unmapped and a posting that needs it is refused — never posted to a literal code. `fiscalLockDate` is read from F2-07.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `receivable_individual_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `receivable_corporate_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `payable_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `income_labour_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `income_parts_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `expense_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `discount_allowed_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `suspense_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `outstanding_receipts_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `outstanding_payments_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `cash_difference_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `exchange_difference_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `output_vat_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `input_vat_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_refunds_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `goods_received_not_billed_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `inventory_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `insurance_claims_receivable_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `insurance_settlements_held_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `salaries_payable_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `payroll_deductions_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `salaries_expense_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `cash_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `bank_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `mada_clearing_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `fiscal_lock_date` | date | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `company_accounting_settings_org_idx` | yes | orgId |

## `journal_sequences`

The next number of a journal's entries in one year. Advanced only by `nextJournalSequenceCode` inside the posting's transaction, so a rolled-back posting returns its number. RLS is org-only, like `documentSequences`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `journal_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `year` | integer | NOT NULL | — | — | — |
| `next_number` | integer | NOT NULL | — | 1 | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |

## `fiscal_periods`

One accounting month, and whether the ledger may still move inside it (`drizzle/0157`). A row exists only once someone has acted on that month: there is no pre-seeded calendar, because a month nobody has closed is open, and storing twelve rows a year to say so would mean every organization carries a table of facts that are all the default. `GET /accounting/periods` therefore presents a month with no row as `open`, and `readPeriodStatus` in `accounting/periods.ts` is the one place that reads the absence that way. `postJournalEntry` refuses an entry dated into a locked period. That is one lock, not Odoo's two: a second "advisors may still post" date answers a question the permission matrix already answers, and two dates that disagree are a support call. Organization-owned, so `branch_id` is null — a period is closed for the books, and the books are not a branch's.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `period` | varchar(7) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'open' | — |
| `note` | text | nullable | — | — | — |
| `locked_at` | timestamptz | nullable | — | — | — |
| `locked_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `reopened_at` | timestamptz | nullable | — | — | — |
| `reopened_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `reopen_reason` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `fiscal_periods_org_period_idx` | yes | orgId, period |
| `fiscal_periods_status_idx` | no | orgId, status, period |

## `journal_entries`

The general-ledger entry header. A posted entry is append-only in the database (OC-01, `drizzle/0106`): triggers refuse UPDATE, DELETE and TRUNCATE once `status` is `'posted'`, on this table and on `journal_lines`. A correction is a new, reversing entry — which is already the only correction `accounting/credit-effects.ts` makes. A draft entry is ordinary editable data; `journal_lines_balanced` (`drizzle/0031`) is the rule that governs it.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `entry_date` | date | NOT NULL | — | — | — |
| `ref` | varchar(64) | nullable | — | — | — |
| `narration` | text | nullable | — | — | — |
| `debit_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `credit_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `source` | varchar(32) | nullable | — | — | — |
| `source_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `journal_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `move_type` | varchar(16) | NOT NULL | — | 'entry' | — |
| `partner_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `state` | varchar(8) | nullable | — | — | — |
| `invoice_date` | date | nullable | — | — | — |
| `invoice_date_due` | date | nullable | — | — | — |
| `reversed_entry_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `journal_entries_org_partner_idx` | no | orgId, partnerId |
| `journal_org_code_idx` | yes | orgId, code |
| `journal_entries_org_journal_date_idx` | no | orgId, journalId, entryDate |
| `journal_entries_source_idx` | no | orgId, source, sourceId |
| `journal_entries_source_uniq` | yes | orgId, source, sourceId |
| `journal_entries_org_id_key` | yes | orgId, id |
| `journal_entries_opening_balance_uniq` | yes | orgId |

## `journal_lines`

The lines that make a journal entry double-entry (DF-001, DF-003). `journal_entries` carries only a header total, so before this table an "entry" could not name the accounts it moved and `checkJournalBalanced` — which takes lines and requires at least two — had nothing to be called with. Every posting route writes a header and its lines together, in one transaction, after the rule has passed. `accountCode` sits beside `accountId` on purpose: the code is what a person reads on a trial balance and what the posting rules are written against, and it stays legible on the row if the account is later renamed. Two database-level rules apply, neither of them modelled here because drizzle-kit does not model triggers: the lines of one entry must balance (`journal_lines_balanced`, `drizzle/0031`, checked at COMMIT), and the lines of a *posted* entry cannot be changed, deleted or truncated at all (OC-01, `drizzle/0106`).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `journal_entry_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `account_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `account_code` | varchar(24) | NOT NULL | — | — | — |
| `debit_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `credit_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `narration` | text | nullable | — | — | — |
| `sort` | integer | NOT NULL | — | 0 | — |
| `partner_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `name` | varchar(200) | nullable | — | — | — |
| `date_maturity` | date | nullable | — | — | — |
| `tax_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `tax_base_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `analytic_distribution` | jsonb | nullable | — | — | — |
| `part_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `quantity` | numeric | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `journal_lines_org_id_key` | yes | orgId, id |
| `journal_lines_entry_idx` | no | orgId, journalEntryId |
| `journal_lines_account_idx` | no | orgId, accountId |
| `journal_lines_tax_idx` | no | orgId, taxId |

## `journal_entry_payment_state`

The mutable twin of a frozen invoice / refund entry (finance F1-04, `drizzle/0150`): Odoo keeps `payment_state` and `amount_residual` on the move; here they live beside it because a posted `journal_entries` row refuses UPDATE (`drizzle/0106`). Created by `postJournalEntry` for every entry whose `move_type` is not `entry`; F1-07's matching updates it. No `tenant` spread: it has no id, soft-delete or version of its own.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `journal_entry_id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `payment_state` | varchar(12) | NOT NULL | — | 'not_paid' | — |
| `amount_residual_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `journal_entry_payment_state_org_state_idx` | no | orgId, paymentState |

## `journal_line_reconcile_state`

The mutable twin of a frozen journal line on a reconcilable account (finance F1-04, `drizzle/0150`): Odoo's `amount_residual` and `matching_number`. Created by `postJournalEntry` with residual = debit − credit; F1-07's matching engine is the only writer after that.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `journal_line_id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `amount_residual_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `matching_number` | varchar(16) | nullable | — | — | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `journal_line_reconcile_state_org_matching_idx` | no | orgId, matchingNumber |

## `payment_terms`

Odoo's `account.payment.term`. Org-level (`payment_terms_org_level` CHECK, SQL only). `lines` is the contract's `paymentTermLines`: an array of `{ valueType, valueHalalas?, percent?, days, endOfMonth }` with exactly one balance line; `computeDueDate` reads it.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `lines` | jsonb | NOT NULL | — | — | — |
| `active` | boolean | NOT NULL | — | true | — |
| `odoo_external_id` | varchar(128) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `payment_terms_org_name_idx` | yes | orgId, name |
| `payment_terms_org_id_key` | yes | orgId, id |

## `partners`

Odoo's `res.partner`: the one counterparty table. Org-level (`partners_org_level` CHECK, SQL only). Every customer and supplier has exactly one partner (`customerId` / `supplierId`), created and kept in step by the `partners_sync_from_customer` / `_supplier` triggers; the partner owns the accounting fields neither table has. Archived with `active`, never deleted.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `is_company` | boolean | NOT NULL | — | false | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `ref` | varchar(32) | nullable | — | — | — |
| `active` | boolean | NOT NULL | — | true | — |
| `odoo_external_id` | varchar(128) | nullable | ref (no constraint) | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vat_number` | varchar(15) | nullable | — | — | — |
| `cr_number` | varchar(10) | nullable | — | — | — |
| `email` | varchar(254) | nullable | — | — | — |
| `phone` | varchar(32) | nullable | — | — | — |
| `website` | varchar(254) | nullable | — | — | — |
| `lang` | varchar(2) | nullable | — | — | — |
| `building_number` | varchar(4) | nullable | — | — | — |
| `street` | varchar(200) | nullable | — | — | — |
| `street_ar` | varchar(200) | nullable | — | — | — |
| `district` | varchar(200) | nullable | — | — | — |
| `district_ar` | varchar(200) | nullable | — | — | — |
| `city` | varchar(200) | nullable | — | — | — |
| `city_ar` | varchar(200) | nullable | — | — | — |
| `postal_code` | varchar(5) | nullable | — | — | — |
| `additional_number` | varchar(4) | nullable | — | — | — |
| `unit_number` | varchar(16) | nullable | — | — | — |
| `short_address` | varchar(8) | nullable | — | — | — |
| `customer_kind` | varchar(16) | NOT NULL | — | 'individual' | — |
| `receivable_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `credit_limit_halalas` | bigint | nullable | — | — | money — integer halalas |
| `payment_term_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `payable_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `supplier_payment_term_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `bank_name` | varchar(200) | nullable | — | — | — |
| `iban` | varchar(24) | nullable | — | — | — |
| `customer_rank` | integer | NOT NULL | — | 0 | — |
| `supplier_rank` | integer | NOT NULL | — | 0 | — |
| `on_hold` | boolean | NOT NULL | — | false | — |
| `on_hold_reason` | varchar(500) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `partners_org_id_key` | yes | orgId, id |
| `partners_org_customer_idx` | yes | orgId, customerId |
| `partners_org_supplier_idx` | yes | orgId, supplierId |
| `partners_org_ref_idx` | yes | orgId, ref |
| `partners_org_kind_idx` | no | orgId, kind |
| `partners_org_vat_idx` | no | orgId, vatNumber |

## `year_end_closes`

One fiscal year an organization has closed, and the entry that closed it (`drizzle/0158`) — finance F2-08. The close entry debits each revenue account by its movement over the year, credits each expense account by its, and carries the net to `3100 Retained Earnings`, so the year's result leaves the P&L accounts and sits in equity. It is posted through `postJournalEntry` like everything else; `source = 'year_end_close'` and `source_id` = this row's id. Two of these columns are the reason the table exists rather than the close being re-derived from its entry: `basis`/`period_from`/`period_to` record the twelve months the close was computed over, which stop being derivable the moment `finance.fiscalYearStartMonth` (D-001) is changed, and `retained_earnings_after_halalas` records where retained earnings stood immediately after the close, which the next posting to `3100` moves. The migration header carries the full argument. One row per (org, fiscal_year), by unique index — that is the one-close- per-year rule, because a close's `source_id` is this row's id and two attempts would carry two different ids. Organization-owned, so `branch_id` is null: a year is closed for the books.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `fiscal_year` | integer | NOT NULL | — | — | — |
| `basis` | varchar(16) | NOT NULL | — | — | — |
| `period_from` | date | NOT NULL | — | — | — |
| `period_to` | date | NOT NULL | — | — | — |
| `revenue_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `expense_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `net_income_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `retained_earnings_code` | varchar(24) | NOT NULL | — | — | — |
| `retained_earnings_after_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `journal_entry_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `closed_at` | timestamptz | NOT NULL | — | now() | — |
| `closed_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `year_end_closes_org_year_idx` | yes | orgId, fiscalYear |
| `year_end_closes_org_idx` | no | orgId, fiscalYear |
| `year_end_closes_entry_idx` | no | orgId, journalEntryId |

## `account_taxes`

Odoo's `account.tax` (finance F1-06, `drizzle/0152`): org-level (`account_taxes_org_level` CHECK, SQL only). `amountBps` is basis points for a `percent` tax and halalas for a `fixed` one. `treatment` is the stored e-invoice category (standard / zero_rated / exempt / out_of_scope). Archived with `active`; deletable only while no line names it.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `type_tax_use` | varchar(16) | NOT NULL | — | — | — |
| `amount_type` | varchar(16) | NOT NULL | — | 'percent' | — |
| `amount_bps` | bigint | NOT NULL | — | — | — |
| `treatment` | varchar(16) | NOT NULL | — | — | — |
| `account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `refund_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `price_include` | boolean | NOT NULL | — | false | — |
| `sequence` | integer | NOT NULL | — | 0 | — |
| `active` | boolean | NOT NULL | — | true | — |
| `odoo_external_id` | varchar(128) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `account_taxes_org_code_idx` | yes | orgId, code |
| `account_taxes_org_use_idx` | no | orgId, typeTaxUse |
| `account_taxes_org_id_key` | yes | orgId, id |

## `tax_grids`

The boxes of the VAT return a tax reports into (Odoo's tax tags, simplified). Org-level. Read-only through the API.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `kind` | varchar(8) | NOT NULL | — | — | — |
| `sign` | smallint | NOT NULL | — | 1 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `tax_grids_org_code_idx` | yes | orgId, code |
| `tax_grids_org_id_key` | yes | orgId, id |

## `account_tax_grids`

Which grid a tax reports into on an invoice or a refund, as a base or as a tax amount (Odoo's repartition lines, simplified). Org-level.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `tax_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `grid_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `applies_to` | varchar(8) | NOT NULL | — | — | — |
| `kind` | varchar(8) | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `account_tax_grids_unique_idx` | yes | orgId, taxId, gridId, appliesTo, kind |
| `account_tax_grids_grid_idx` | no | orgId, gridId |

## `payment_method_lines`

Odoo's `account.payment.method.line`: how money of one method moves through one journal in one direction. `paymentAccountId` NULL means the outstanding account of the direction (`outstandingReceipts` / `outstandingPayments`); the cash lines name the journal's own account. A line with a branch wins over the organization's for the same journal, method and direction (`r_branch` as on `journal_entries`). CHECKs on `payment_type` and `method_code` are SQL only.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `journal_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `method_code` | varchar(32) | NOT NULL | — | — | — |
| `payment_type` | varchar(16) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `payment_account_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `sequence` | integer | NOT NULL | — | 10 | — |
| `active` | boolean | NOT NULL | — | true | — |
| `odoo_external_id` | varchar(128) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `payment_method_lines_org_id_key` | yes | orgId, id |
| `payment_method_lines_org_level_unique_idx` | yes | orgId, journalId, methodCode, paymentType |
| `payment_method_lines_branch_unique_idx` | yes | orgId, journalId, methodCode, paymentType, branchId |
| `payment_method_lines_org_method_idx` | no | orgId, methodCode, paymentType |

## `account_payments`

Odoo's `account.payment`. Written by the Register Payment wizard and by every counter route that moves money (`source` / `source_id` name the legacy row it mirrors, convention only). `moveId` is its own entry; `reversalMoveId` the entry that reversed it on cancel. The payment's money never changes after it is written: a mistake is cancelled (reversed) and registered again. CHECKs on the enums and `amount_halalas > 0` are SQL only.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `payment_type` | varchar(16) | NOT NULL | — | — | — |
| `partner_type` | varchar(16) | NOT NULL | — | — | — |
| `partner_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `journal_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `payment_method_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `payment_date` | date | NOT NULL | — | — | — |
| `memo` | text | nullable | — | — | — |
| `reference` | varchar(64) | nullable | — | — | — |
| `state` | varchar(16) | NOT NULL | — | 'in_process' | — |
| `move_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `reversal_move_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `source` | varchar(32) | nullable | — | — | — |
| `source_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `odoo_external_id` | varchar(128) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `account_payments_org_id_key` | yes | orgId, id |
| `account_payments_org_partner_idx` | no | orgId, partnerId |
| `account_payments_org_journal_idx` | no | orgId, journalId |
| `account_payments_org_state_idx` | no | orgId, state |
| `account_payments_org_date_idx` | no | orgId, paymentDate |
| `account_payments_org_move_idx` | no | orgId, moveId |
| `account_payments_org_source_idx` | no | orgId, source, sourceId |

## `journal_line_partial_reconciles`

Odoo's `account.partial.reconcile`: `amountHalalas` of a debit line matched against the same amount of a credit line. `fullReconcileNumber` is the group's matching number once every line of it has nothing left open (Odoo's `account.full.reconcile`). Written and deleted only by `accounting/reconcile.ts`. CHECKs (`amount_halalas > 0`, two distinct lines) are SQL only.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `debit_line_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `credit_line_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `full_reconcile_number` | varchar(16) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `journal_line_partial_reconciles_org_id_key` | yes | orgId, id |
| `journal_line_partial_reconciles_debit_idx` | no | orgId, debitLineId |
| `journal_line_partial_reconciles_credit_idx` | no | orgId, creditLineId |
| `journal_line_partial_reconciles_full_idx` | no | orgId, fullReconcileNumber |

## `odoo_external_ids`

Odoo's `ir.model.data` for the Odoo import: which record of ours an Odoo export row (its `id` column) made, so a second run of the same file updates rows and never duplicates them. Org-level (`odoo_external_ids_org_level` CHECK, SQL only, as are the `model`, `salis_table` and model↔table CHECKs). `salisId` is polymorphic — one of four tables, named by `salisTable` — so it has no foreign key; the same id is also written to the record's own `odoo_external_id` column.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `model` | varchar(32) | NOT NULL | — | — | — |
| `odoo_xml_id` | varchar(128) | NOT NULL | ref (no constraint) | — | — |
| `salis_table` | varchar(32) | NOT NULL | — | — | — |
| `salis_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `odoo_external_ids_org_xml_idx` | yes | orgId, model, odooXmlId |
| `odoo_external_ids_org_record_idx` | yes | orgId, salisTable, salisId |

## `budgets`

A planned amount for one account over one period (BLK-013 wave 2, pack AA, `drizzle/0067_budgets.sql`). Only the plan is stored: the actual it is compared against is derived from posted `journal_lines` on the same account and period, every time it is read. `status` walks `BUDGET_TRANSITIONS` in `@salis/contract` (draft → submitted → approved → closed, with submitted → draft to return one), enforced by `routes/budgets.ts`. `submittedAt`/`approvedAt`/`closedAt` and the matching `*By` columns are written by the transition, never accepted from a client. Organization-owned, so `branch_id` is null.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `account_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `account_code` | varchar(24) | NOT NULL | — | — | — |
| `period_start` | date | NOT NULL | — | — | — |
| `period_end` | date | NOT NULL | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `notes` | text | nullable | — | — | — |
| `submitted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `submitted_at` | timestamptz | nullable | — | — | — |
| `approved_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_at` | timestamptz | nullable | — | — | — |
| `closed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `closed_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `budgets_org_code_idx` | yes | orgId, code |
| `budgets_org_account_period_idx` | yes | orgId, accountCode, periodStart, periodEnd |

## `expenses`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `expense_date` | date | NOT NULL | — | — | — |
| `category` | varchar(120) | nullable | — | — | — |
| `vendor` | varchar(200) | nullable | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `expenses_org_code_idx` | yes | orgId, code |

## `bank_statements`

Bank statement lines (F-028). The *bank* side of a reconciliation — one row per line on an imported statement — so BankReconciliation has something to match the recorded receipts against. `direction` is 'credit' (money into the account) or 'debit' (money out); `matched` and the match columns record a line reconciled to a book entry. Money is integer halalas like everything else. Read-only through the generic router; the `match` action is the only write.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `statement_date` | date | NOT NULL | — | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `reference` | varchar(64) | nullable | — | — | — |
| `bank_account` | varchar(120) | nullable | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `direction` | varchar(8) | NOT NULL | — | — | — |
| `matched` | boolean | NOT NULL | — | false | — |
| `matched_receipt_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `matched_account_payment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `matched_journal_entry_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `matched_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `bank_statements_org_idx` | no | orgId, matched |
| `bank_statements_account_payment_idx` | no | orgId, matchedAccountPaymentId |
| `bank_statements_journal_entry_idx` | no | orgId, matchedJournalEntryId |

## `saved_reports`

Saved report definitions (F-028). Lets CustomReports persist a report — its name, the source it runs over, and the filter/column selection as JSON — so a user can rebuild it later. Scoped to the tenant by RLS; `ownerName` records who saved it. Writable through the generic router.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `source` | varchar(64) | nullable | — | — | — |
| `owner_name` | varchar(200) | nullable | — | — | — |
| `definition` | jsonb | NOT NULL | — | {} | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `saved_reports_org_idx` | no | orgId, createdBy |

## `loan_contracts`

Auto-loan contracts — a financed principal at a rate over a term. The monthly instalment is a real amortised figure the server computes at origination (`rules/loans.ts`), stored as integer halalas. Read-only through the generic router; gated on `accounting`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `contract_number` | varchar(40) | NOT NULL | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `borrower_name` | varchar(200) | NOT NULL | — | — | — |
| `principal_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `rate_bps` | integer | NOT NULL | — | 0 | — |
| `term_months` | integer | NOT NULL | — | — | — |
| `start_date` | date | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `monthly_instalment_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |

| Index | Unique | Columns |
| --- | --- | --- |
| `loan_contracts_org_number_idx` | yes | orgId, contractNumber |
| `loan_contracts_org_idx` | no | orgId, branchId, status |
| `loan_contracts_org_id_key` | yes | orgId, id |

## `loan_repayments`

Loan repayments — the month-by-month schedule a contract's instalment implies. Money is integer halalas; the amounts sum to principal + interest across the schedule. Read-only through the generic router.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `loan_contract_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `contract_number` | varchar(40) | NOT NULL | — | — | — |
| `sequence` | integer | NOT NULL | — | — | — |
| `due_date` | date | NOT NULL | — | — | — |
| `amount_due_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `amount_paid_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `paid_date` | date | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'due' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `loan_repayments_contract_idx` | no | orgId, loanContractId, sequence |

## `equipment_warranties`

Equipment warranties — cover on the shop's own tools and fixed assets (a lift, a scanner, a paint booth), not a customer's vehicle. Writable through the generic router — `accounting:c/e/d` — same as `suppliers`: a flat directory with one lifecycle move (`active` → `claimed`), not a document with lines. `claimedAt` is server-derived from the status transition (`writers.ts`), the same discipline `declined_jobs.resolvedAt` uses, so a claim date can never be typed in rather than recorded when it actually happened.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `warranty_number` | varchar(32) | NOT NULL | — | — | — |
| `item_name` | varchar(200) | NOT NULL | — | — | — |
| `provider` | varchar(200) | NOT NULL | — | — | — |
| `coverage` | varchar(24) | NOT NULL | — | 'full' | — |
| `start_date` | date | NOT NULL | — | — | — |
| `end_date` | date | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `claimed_at` | timestamptz | nullable | — | — | — |
| `claim_notes` | text | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `equipment_warranties_org_number_idx` | yes | orgId, warrantyNumber |
| `equipment_warranties_org_idx` | no | orgId, branchId, status |

## `contracts`

Contracts — Contract Management's register, for every agreement that is not already an entity of its own (fleet service contracts live on `fleets`, loans on `loan_contracts`, insurance on `insurance_policies`). `value_halalas` is money. The counterparty is a real customer or supplier row when it is one, and its name is read from that row. `expiring` and `lapsed` are derived on read from `end_date` and the contract's own `notice_days`; `activated_at`/`ended_at` from the transitions. Gated on `accounting`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `counterparty_type` | varchar(16) | NOT NULL | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `counterparty_name` | varchar(200) | NOT NULL | — | — | — |
| `contract_type` | varchar(24) | NOT NULL | — | — | — |
| `start_date` | date | NOT NULL | — | — | — |
| `end_date` | date | nullable | — | — | — |
| `value_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `auto_renew` | boolean | NOT NULL | — | false | — |
| `notice_days` | integer | nullable | — | — | — |
| `renewal_terms` | text | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `activated_at` | timestamptz | nullable | — | — | — |
| `ended_at` | timestamptz | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `contracts_org_code_idx` | yes | orgId, code |
| `contracts_org_idx` | no | orgId, branchId, status, endDate |

## `bank_accounts`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `account` | varchar(120) | NOT NULL | — | — | — |
| `opening_balance_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `opening_as_of` | date | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `bank_accounts_org_account_idx` | yes | orgId, account |

## `parts`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `sku` | varchar(64) | NOT NULL | — | — | — |
| `price_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `cost_halalas` | bigint | nullable | — | — | money — integer halalas |
| `on_hand` | integer | NOT NULL | — | 0 | — |
| `reserved` | integer | NOT NULL | — | 0 | — |
| `reorder_level` | integer | NOT NULL | — | 0 | — |
| `backorderable` | boolean | NOT NULL | — | false | — |
| `zone_code` | varchar(16) | nullable | — | — | — |
| `customer_visible` | boolean | NOT NULL | — | false | — |
| `sku_key` | varchar(64) | nullable | — | — | — |
| `duplicate_of_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_org_sku_idx` | yes | orgId, skuKey |
| `parts_org_idx` | no | orgId, branchId |
| `parts_org_zone_idx` | no | orgId, zoneCode |
| `parts_org_id_key` | yes | orgId, id |

## `inventory_movements`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `part_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `type` | varchar(16) | NOT NULL | — | — | — |
| `qty` | integer | NOT NULL | — | — | — |
| `delta` | integer | NOT NULL | — | — | — |
| `ref` | varchar(64) | nullable | — | — | — |
| `reason` | text | nullable | — | — | — |
| `to_branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `transfer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `stock_branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `inventory_movements_part_idx` | no | orgId, partId |

## `part_branch_stock`

How much of a part each branch's shelf holds (2030-XBS, 0137). `parts.on_hand` stays the organization's total; these rows split it, and what they do not account for is unallocated. Written only by the `part_branch_stock_apply()` function under the part's row lock — the application role holds SELECT and nothing else (`scripts/migrate.ts`). No `r_branch` policy: every branch of the organization may read every branch's quantities, which is what makes the cross-branch view possible.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `part_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `branch_id` | varchar(ULID_LENGTH) | NOT NULL | FK → branches | — | — |
| `on_hand` | integer | NOT NULL | — | 0 | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `part_branch_stock_branch_idx` | no | orgId, branchId |

## `reorder_rules`

Auto-reorder rules (BLK-013 wave 2, pack AB). One live rule per part: the recorded point at which available stock is low enough to reorder, the quantity to ask for, and an optional preferred supplier. The evaluation turns a due rule into a **draft** row in `requisitions` — never a parallel requisition model, never submitted, approved or ordered. `pausedAt` is derived from the `active` ⇄ `paused` transition; the two `last*` columns are written by the evaluation only. See `drizzle/0068_reorder_rules.sql`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `part_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `reorder_point` | integer | NOT NULL | — | — | — |
| `reorder_qty` | integer | NOT NULL | — | — | — |
| `preferred_supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `paused_at` | timestamptz | nullable | — | — | — |
| `last_triggered_at` | timestamptz | nullable | — | — | — |
| `last_requisition_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `reorder_rules_org_part_live_idx` | yes | orgId, partId |
| `reorder_rules_org_idx` | no | orgId, branchId, status |

## `warehouse_zones`

Warehouse zones (BLK-004) — the physical bays stock is put away in, and the collection `InternalWarehouse.tsx` reads instead of the hardcoded `ZONES` array whose capacity, utilisation and item counts were all invented. What this table records is only what is a property of the *zone*: its code, name, what it is for and how much it can hold. It deliberately carries **no** item count and **no** utilisation percentage — those are facts about stock, derived by counting the `parts` rows whose `zone_code` points here, so they cannot drift from the inventory they describe. `capacity_units` is the one recorded number, and correctly so: nothing in the stock ledger knows how big a bay is. Writable through the generic router — `inventory:c/e/d`, the same module the parts it holds are under. `maintenance_since` is server-derived from the status transition (`writers.ts`), the discipline `equipment_warranties.claimed_at` uses, so it records when a bay actually went out of service rather than a date someone typed.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `name` | varchar(120) | NOT NULL | — | — | — |
| `name_ar` | varchar(120) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | 'storage' | — |
| `capacity_units` | integer | NOT NULL | — | 0 | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `maintenance_since` | timestamptz | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `warehouse_zones_org_code_idx` | yes | orgId, code |
| `warehouse_zones_org_idx` | no | orgId, branchId, status |

## `parts_catalog_lookups`

The parts-catalogue lookup log (TecDoc, `drizzle/0156`). One row per question a workshop asked the catalogue — a search by article, OE or trade number, or the articles for one of its vehicles — with how many articles came back and from which transport. `mock` is on the row because the only transport this build ships is the mock, and a log that could not say so would read like a catalogue had been consulted. `articles` is a bounded cache of the answer: the requirements ask for responses to be cached to spare the subscription, so a repeated question within `expires_at` is served from here. The row outlives the cache; a purge nulls `articles` and `expires_at` and keeps the record of the ask. No credential and no provider error body is ever stored here.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `provider_key` | varchar(64) | NOT NULL | — | — | — |
| `kind` | varchar(32) | NOT NULL | — | — | — |
| `search_type` | varchar(24) | nullable | — | — | — |
| `query` | varchar(160) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `result_count` | integer | NOT NULL | — | 0 | — |
| `source` | varchar(16) | NOT NULL | — | — | — |
| `mock` | boolean | NOT NULL | — | — | — |
| `fetched_at` | timestamptz | NOT NULL | — | now() | — |
| `expires_at` | timestamptz | nullable | — | — | — |
| `articles` | jsonb | nullable | — | — | — |
| `requested_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_catalog_lookups_org_idx` | no | orgId, branchId, fetchedAt |
| `parts_catalog_lookups_vehicle_idx` | no | orgId, vehicleId |

## `part_catalog_references`

Catalogue references on a stock part (TecDoc, `drizzle/0156`). A brand's article number and the OE numbers it replaces, recorded against one of the workshop's own `parts` rows. A parts clerk types these in today (`source = 'manual'`); a catalogue answer saves them tomorrow (`catalog`, with the provider's `article_id`). Either way they are the workshop's data and need no subscription to read or write. The normalised article number is what the partial unique index compares, so "34 11 6 794 300" and "34116794300" cannot both be live on one part; the typed form is kept for display.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `part_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `provider_key` | varchar(64) | NOT NULL | — | — | — |
| `source` | varchar(16) | NOT NULL | — | — | — |
| `brand_name` | varchar(120) | NOT NULL | — | — | — |
| `article_number` | varchar(80) | NOT NULL | — | — | — |
| `article_number_normalized` | varchar(80) | NOT NULL | — | — | — |
| `oe_numbers` | jsonb | NOT NULL | — | [] | — |
| `article_id` | varchar(64) | nullable | ref (no constraint) | — | — |
| `note` | varchar(500) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `part_catalog_references_part_idx` | no | orgId, partId |
| `part_catalog_references_live_idx` | yes | orgId, partId, articleNumberNormalized |

## `customer_part_warranties`

Customer part warranties (GL-07, `drizzle/0136`) — one row per part fitted to a customer's car on a job card: the part number as invoiced, the invoice line it was billed on, its manufacture date, the warranty window and, optionally on the same record, the labour warranty on the fitting. Not `equipment_warranties`, which is cover on the shop's own tools. `pending` until the line is closed to `fitted` by `POST /part-warranties/:id/close`, which refuses a line without its new- and old-part photos when the garage has switched the photo rule on (`PART_WARRANTY_PHOTOS_FLAG`). Dates are calendar dates; `warrantyEnd` is inclusive. The job card's vehicle, label and customer are copied in at creation, so the vehicle's history reads the cover without a join.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_card_code` | varchar(32) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `invoice_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `part_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `part_number` | varchar(64) | NOT NULL | — | — | — |
| `part_name` | varchar(300) | NOT NULL | — | — | — |
| `serial_number` | varchar(80) | nullable | — | — | — |
| `manufacture_date` | date | nullable | — | — | — |
| `warranty_start` | date | NOT NULL | — | — | — |
| `warranty_end` | date | NOT NULL | — | — | — |
| `labour_warranty_end` | date | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `fitted_at` | timestamptz | nullable | — | — | — |
| `fitted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `customer_part_warranties_vehicle_idx` | no | orgId, vehicleId, warrantyEnd |
| `customer_part_warranties_job_idx` | no | orgId, jobCardId |
| `customer_part_warranties_org_idx` | no | orgId, branchId, status |
| `customer_part_warranties_org_id_key` | yes | orgId, id |

## `part_warranty_claims`

A claim against the part's supplier or its manufacturer (GL-07). Its own lifecycle (`PART_WARRANTY_CLAIM_TRANSITIONS`), moved only by `POST /part-warranty-claims/:id/transition`. `recoveredHalalas` is not capped at `claimedHalalas`: a supplier that also pays the labour it caused recovers more than the part was claimed at.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `claim_number` | varchar(32) | NOT NULL | — | — | — |
| `part_warranty_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `claim_against` | varchar(16) | NOT NULL | — | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `oem_name` | varchar(200) | nullable | — | — | — |
| `reason` | text | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `claimed_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `recovered_halalas` | bigint | nullable | — | — | money — integer halalas |
| `settlement_kind` | varchar(16) | nullable | — | — | — |
| `external_reference` | varchar(80) | nullable | — | — | — |
| `decision_notes` | text | nullable | — | — | — |
| `submitted_at` | timestamptz | nullable | — | — | — |
| `decided_at` | timestamptz | nullable | — | — | — |
| `settled_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `part_warranty_claims_org_number_idx` | yes | orgId, claimNumber |
| `part_warranty_claims_warranty_idx` | no | orgId, partWarrantyId |
| `part_warranty_claims_org_idx` | no | orgId, branchId, status |

## `suppliers`

A tenant-owned vendor directory. The parts network carried only free-text supplier names; a purchase order references a supplier row by id (F-022).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `contact_name` | varchar(200) | nullable | — | — | — |
| `contact_phone` | varchar(32) | nullable | — | — | — |
| `contact_email` | varchar(254) | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `suppliers_org_code_idx` | yes | orgId, code |
| `suppliers_org_idx` | no | orgId, branchId, status |
| `suppliers_org_id_key` | yes | orgId, id |

## `requisitions`

A request to buy, raised into a purchase order once approved (F-022). The estimated total is summed from the lines by the server, never sent.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `requester_name` | varchar(200) | NOT NULL | — | — | — |
| `department` | varchar(160) | nullable | — | — | — |
| `priority` | varchar(16) | NOT NULL | — | 'normal' | — |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `needed_by` | date | nullable | — | — | — |
| `estimated_total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `notes` | text | nullable | — | — | — |
| `submitted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `requisitions_org_code_idx` | yes | orgId, code |
| `requisitions_org_idx` | no | orgId, branchId, status |
| `requisitions_org_id_key` | yes | orgId, id |

## `requisition_lines`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `requisition_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `part_sku` | varchar(64) | nullable | — | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `description_ar` | varchar(300) | nullable | — | — | — |
| `qty` | integer | NOT NULL | — | — | — |
| `est_unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `sort` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `requisition_lines_req_idx` | no | orgId, requisitionId |

## `purchase_orders`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `supplier_name` | varchar(200) | NOT NULL | — | — | — |
| `requisition_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `status` | varchar(24) | NOT NULL | — | 'draft' | — |
| `subtotal_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `tax_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `notes` | text | nullable | — | — | — |
| `ordered_at` | timestamptz | nullable | — | — | — |
| `expected_at` | timestamptz | nullable | — | — | — |
| `submitted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_at` | timestamptz | nullable | — | — | — |
| `received_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `purchase_orders_org_code_idx` | yes | orgId, code |
| `purchase_orders_org_idx` | no | orgId, branchId, status |
| `purchase_orders_org_id_key` | yes | orgId, id |

## `purchase_order_lines`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `purchase_order_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `part_sku` | varchar(64) | nullable | — | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `description_ar` | varchar(300) | nullable | — | — | — |
| `qty` | integer | NOT NULL | — | — | — |
| `received_qty` | integer | NOT NULL | — | 0 | — |
| `unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `sort` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `po_lines_po_idx` | no | orgId, purchaseOrderId |
| `purchase_order_lines_org_id_key` | yes | orgId, id |

## `supplier_bills`

A supplier's tax invoice, recorded as a payable (`drizzle/0038`). Draft, then posted (the ledger hears about it), then paid in one or more payments — or voided, with a reason, while nothing has been paid. Every move is a named action in `routes/payables.ts`; the collection is read-only on the generic router, because a generic PATCH or DELETE would move the status (or remove the row) without the posting that goes with it. `accrualClearedHalalas` is the part of the net that the linked purchase order's goods receipts had already credited to 2000 Accounts Payable: the posting credits payables only for VAT + (net − cleared), so a PO-linked bill never books the same goods into payables twice. The duplicate-bill control is the expression index in the migration (`lower(supplier_bill_ number)` per supplier among live non-void bills); drizzle cannot declare an expression column in `.on(...)` portably, so it lives in SQL only.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `supplier_name` | varchar(200) | NOT NULL | — | — | — |
| `supplier_vat_number` | varchar(20) | nullable | — | — | — |
| `supplier_bill_number` | varchar(64) | NOT NULL | — | — | — |
| `bill_date` | date | NOT NULL | — | — | — |
| `due_date` | date | NOT NULL | — | — | — |
| `purchase_order_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `purchase_order_code` | varchar(32) | nullable | — | — | — |
| `expense_account_code` | varchar(16) | NOT NULL | — | '6000' | — |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `net_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `vat_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `gross_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `paid_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `accrual_cleared_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `posted_at` | timestamptz | nullable | — | — | — |
| `posted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `voided_at` | timestamptz | nullable | — | — | — |
| `voided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `void_reason` | text | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `supplier_bills_org_code_idx` | yes | orgId, code |
| `supplier_bills_org_idx` | no | orgId, branchId, status |
| `supplier_bills_org_id_key` | yes | orgId, id |
| `supplier_bills_open_due_idx` | no | orgId, dueDate |
| `supplier_bills_po_idx` | no | orgId, purchaseOrderId |

## `supplier_bill_payments`

Money out against one supplier bill. Posted Dr 2000 / Cr 1000 with this row's id as the journal source.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `supplier_bill_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `paid_on` | date | NOT NULL | — | — | — |
| `method` | varchar(40) | NOT NULL | — | — | — |
| `reference` | varchar(64) | nullable | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `supplier_bill_payments_bill_idx` | no | orgId, supplierBillId |

## `parts_requests`

A parts request (PR-YYYY-NNNN) for one job card; its lines are `job_part_requests` rows. Sent means priced at sale prices, valid to the end of the branch's local day. CHECKs are SQL only.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_code` | varchar(32) | NOT NULL | — | — | — |
| `vehicle_label` | varchar(200) | nullable | — | — | presentation string from the design bundle |
| `reason` | varchar(500) | NOT NULL | — | — | — |
| `requested_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `status` | varchar(24) | NOT NULL | — | 'open' | — |
| `markup_bps` | integer | nullable | — | — | — |
| `sent_at` | timestamptz | nullable | — | — | — |
| `sent_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `price_valid_until` | timestamptz | nullable | — | — | — |
| `keep_old_parts` | boolean | NOT NULL | — | false | — |
| `rework` | boolean | NOT NULL | — | false | — |
| `decided_at` | timestamptz | nullable | — | — | — |
| `decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `subtotal_halalas` | bigint | nullable | — | — | money — integer halalas |
| `vat_halalas` | bigint | nullable | — | — | money — integer halalas |
| `total_halalas` | bigint | nullable | — | — | money — integer halalas |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_requests_org_id_key` | yes | orgId, id |
| `parts_requests_org_code_idx` | yes | orgId, code |
| `parts_requests_job_idx` | no | orgId, jobCardId |

## `parts_line_prices`

A flow line's sale price and the storekeeper's pick. Staff only.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `parts_request_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_part_request_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `source` | varchar(16) | NOT NULL | — | — | — |
| `sale_unit_halalas` | bigint | nullable | — | — | money — integer halalas |
| `chosen_quote_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `chosen_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `chosen_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_line_prices_line_idx` | yes | orgId, jobPartRequestId |
| `parts_line_prices_request_idx` | no | orgId, partsRequestId |

## `rfqs`

One RFQ (RFQ-YYYY-NNNN) per non-stock request line.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `parts_request_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_part_request_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `status` | varchar(16) | NOT NULL | — | 'open' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `rfqs_org_id_key` | yes | orgId, id |
| `rfqs_org_code_idx` | yes | orgId, code |
| `rfqs_line_idx` | yes | orgId, jobPartRequestId |

## `rfq_suppliers`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `rfq_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `rfq_suppliers_pair_idx` | yes | orgId, rfqId, supplierId |

## `supplier_quotes`

A supplier's quote on an RFQ: what one unit costs us. Never customer-facing.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `rfq_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `part_kind` | varchar(16) | NOT NULL | — | — | — |
| `unit_cost_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `eta_days` | integer | NOT NULL | — | — | — |
| `note` | varchar(500) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `supplier_quotes_org_id_key` | yes | orgId, id |
| `supplier_quotes_one_per_supplier_idx` | yes | orgId, rfqId, supplierId |

## `parts_customer_approvals`

The customer's decision on a parts request. Append-only (SQL trigger).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `parts_request_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `decision` | varchar(16) | NOT NULL | — | — | — |
| `approved_line_ids` | jsonb | NOT NULL | — | — | — |
| `declined_line_ids` | jsonb | NOT NULL | — | — | — |
| `keep_old_parts` | boolean | NOT NULL | — | — | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `channel` | varchar(8) | NOT NULL | — | — | — |
| `at` | timestamptz | NOT NULL | — | now() | — |
| `subtotal_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `vat_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `total_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `note` | varchar(500) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_customer_approvals_request_idx` | no | orgId, partsRequestId, at |

## `goods_receipts`

A goods receipt (GRN-YYYY-NNNN), written by `POST /procurement/purchase-orders/:id/receive`. Its id is the ledger posting's `source_id`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `purchase_order_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `received_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `received_at` | timestamptz | NOT NULL | — | now() | — |
| `photo_refs` | jsonb | NOT NULL | — | sql`'[]'::jsonb` | — |
| `note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `goods_receipts_org_id_key` | yes | orgId, id |
| `goods_receipts_org_code_idx` | yes | orgId, code |
| `goods_receipts_po_idx` | no | orgId, purchaseOrderId |

## `goods_receipt_lines`

One received PO line: `accepted = received − damaged` (SQL CHECK).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `goods_receipt_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `purchase_order_line_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_part_request_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `part_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `received_qty` | integer | NOT NULL | — | — | — |
| `damaged_qty` | integer | NOT NULL | — | 0 | — |
| `accepted_qty` | integer | NOT NULL | — | — | — |
| `bin_location` | varchar(32) | nullable | — | — | — |
| `unit_cost_halalas` | bigint | NOT NULL | — | — | money — integer halalas |

| Index | Unique | Columns |
| --- | --- | --- |
| `goods_receipt_lines_org_id_key` | yes | orgId, id |
| `goods_receipt_lines_receipt_idx` | no | orgId, goodsReceiptId |
| `goods_receipt_lines_po_line_idx` | no | orgId, purchaseOrderLineId |

## `supplier_invoice_lines`

The supplier invoice's lines against a `supplier_bills` row, written once and never edited (SQL trigger).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `supplier_bill_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `purchase_order_line_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `qty` | integer | NOT NULL | — | — | — |
| `unit_halalas` | bigint | NOT NULL | — | — | money — integer halalas |

| Index | Unique | Columns |
| --- | --- | --- |
| `supplier_invoice_lines_pair_idx` | yes | orgId, supplierBillId, purchaseOrderLineId |

## `supplier_returns`

Parts going back to a supplier (RTN-YYYY-NNNN): damaged on arrival (a GRN line) or issued and unused (a request line).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `reason` | varchar(24) | NOT NULL | — | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `goods_receipt_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `job_part_request_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `qty` | integer | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'requested' | — |
| `note` | varchar(500) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `supplier_returns_org_id_key` | yes | orgId, id |
| `supplier_returns_org_code_idx` | yes | orgId, code |

## `supplier_credit_notes_expected`

The credit note a supplier return is expected to bring. Expected, not booked: the supplier's own credit note is the document.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `supplier_return_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'expected' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `supplier_credit_notes_expected_return_idx` | yes | orgId, supplierReturnId |

## `parts_network_members`

Parts Network (BLK-004) — a garage-to-garage / garage-to-dealer parts supply network: who this workshop trades parts with, what it asked the network for, what came back, and what an accepted quotation became. **Nothing here crosses the tenant boundary.** Every row below carries `org_id` and is visible only to that organization, under the same policy set `declined_jobs` / `equipment_warranties` / `notifications` carry. What is modelled is each tenant's *own record of its network activity* — the counterparty is a row in this tenant's own member directory, never a foreign `org_id`. `drizzle/0024_parts_network.sql` states at length why real cross-org sharing is out of scope rather than faked by widening `p_tenant`. Gated on the `network` module, which already expresses parts-network authority: `procurement`/`owner` hold the full set, `parts` holds `vced`, `supplier` holds `vce`, and `technician` holds nothing — so a technician can neither request nor order through the network. No grant was widened for this feature.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | 'garage' | — |
| `city` | varchar(120) | nullable | — | — | — |
| `contact_name` | varchar(200) | nullable | — | — | — |
| `contact_phone` | varchar(32) | nullable | — | — | — |
| `contact_email` | varchar(254) | nullable | — | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `rating_tenths` | integer | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_network_members_org_code_idx` | yes | orgId, code |
| `parts_network_members_org_idx` | no | orgId, branchId, status |

## `parts_network_requests`

A part request. `direction` is what makes the single-tenant model honest: `outgoing` is one this workshop broadcast to the network, `incoming` is one it recorded as having been sent to it by a member. Both are this tenant's own rows.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `direction` | varchar(16) | NOT NULL | — | 'outgoing' | — |
| `member_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `member_name` | varchar(200) | nullable | — | — | — |
| `part_sku` | varchar(64) | nullable | — | — | — |
| `part_name` | varchar(200) | NOT NULL | — | — | — |
| `part_number` | varchar(64) | nullable | — | — | — |
| `qty` | integer | NOT NULL | — | 1 | — |
| `urgency` | varchar(16) | NOT NULL | — | 'normal' | — |
| `vehicle_info` | varchar(200) | nullable | — | — | — |
| `job_code` | varchar(32) | nullable | — | — | — |
| `needed_by` | date | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'open' | — |
| `quotation_count` | integer | NOT NULL | — | 0 | — |
| `quoted_at` | timestamptz | nullable | — | — | — |
| `ordered_at` | timestamptz | nullable | — | — | — |
| `closed_at` | timestamptz | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_network_requests_org_code_idx` | yes | orgId, code |
| `parts_network_requests_org_idx` | no | orgId, branchId, direction, status |
| `parts_network_requests_org_id_key` | yes | orgId, id |

## `parts_network_quotations`

An offer against a request. Accepting one is the domain's single real invariant — the accepted quotation's siblings must be rejected, the request must move to `ordered`, and the order must be created, all atomically — so that transition has a bespoke router (`POST /parts-network/quotations/:id/accept`) rather than riding a generic `PATCH`. Everything else here is an ordinary column write.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `request_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `member_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `member_name` | varchar(200) | NOT NULL | — | — | — |
| `unit_price_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `qty_available` | integer | NOT NULL | — | 0 | — |
| `total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `lead_time_days` | integer | nullable | — | — | — |
| `condition` | varchar(16) | NOT NULL | — | 'new' | — |
| `warranty_months` | integer | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `accepted_at` | timestamptz | nullable | — | — | — |
| `rejected_at` | timestamptz | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_network_quotations_org_code_idx` | yes | orgId, code |
| `parts_network_quotations_request_idx` | no | orgId, requestId, status |
| `parts_network_quotations_org_id_key` | yes | orgId, id |

## `parts_network_orders`

An accepted quotation, become an order. `direction` mirrors the request's: `outbound` is one this workshop placed with a member, `inbound` is one it is fulfilling for a member. "Incoming" on the screen is a *filtered read* over this table (outbound and in transit), not a table of its own — there is no fact an extra table would carry that `direction` plus `status` does not.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `request_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `quotation_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `member_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `member_name` | varchar(200) | NOT NULL | — | — | — |
| `direction` | varchar(16) | NOT NULL | — | 'outbound' | — |
| `part_name` | varchar(200) | NOT NULL | — | — | — |
| `qty` | integer | NOT NULL | — | 1 | — |
| `unit_price_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `status` | varchar(24) | NOT NULL | — | 'placed' | — |
| `tracking_ref` | varchar(64) | nullable | — | — | — |
| `expected_at` | date | nullable | — | — | — |
| `shipped_at` | timestamptz | nullable | — | — | — |
| `received_at` | timestamptz | nullable | — | — | — |
| `cancelled_at` | timestamptz | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_network_orders_org_code_idx` | yes | orgId, code |
| `parts_network_orders_org_idx` | no | orgId, branchId, direction, status |
| `parts_network_orders_org_id_key` | yes | orgId, id |

## `parts_network_request_lines`

The part lines of a network request (`drizzle/0155`). A request asks for 1..N parts; the request row's `partSku`, `partName`, `partNumber` are line 1's, and its `qty` is the sum across lines, kept by the writer so every reader of the header (the supplier portal, the procurement task lists) still reads a true summary. Lines change only while no quotation has arrived: after that they are what the quotations priced.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `request_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `line_no` | integer | NOT NULL | — | — | — |
| `part_sku` | varchar(64) | nullable | — | — | — |
| `part_name` | varchar(200) | NOT NULL | — | — | — |
| `part_number` | varchar(64) | nullable | — | — | — |
| `qty` | integer | NOT NULL | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_network_request_lines_request_idx` | no | orgId, requestId, lineNo |
| `parts_network_request_lines_request_line_no_idx` | yes | requestId, lineNo |
| `parts_network_request_lines_org_id_key` | yes | orgId, id |

## `parts_network_quotation_lines`

One request line as a quotation prices it (`drizzle/0155`). A quotation may leave out lines its member cannot supply, but prices at least one, and never the same line twice. There is no counter-offer: a price is the member's, entered once and editable only while the quote is pending.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `quotation_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `request_line_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `qty_available` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_network_quotation_lines_quotation_idx` | no | orgId, quotationId |
| `parts_network_quotation_lines_request_line_idx` | no | orgId, requestLineId |
| `parts_network_quotation_lines_quotation_line_idx` | yes | quotationId, requestLineId |

## `parts_network_order_lines`

What an order bought, line by line (`drizzle/0155`). Raised from the accepted quotation's lines by the accept route, or one line for an order agreed directly. `requestLineId` is null for that direct order, which answers no request. `totalHalalas` is `qty × unitPriceHalalas`, computed by the server.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `order_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `request_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `line_no` | integer | NOT NULL | — | — | — |
| `part_name` | varchar(200) | NOT NULL | — | — | — |
| `qty` | integer | NOT NULL | — | — | — |
| `unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `total_halalas` | bigint | NOT NULL | — | — | money — integer halalas |

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_network_order_lines_order_idx` | no | orgId, orderId, lineNo |
| `parts_network_order_lines_request_line_idx` | no | orgId, requestLineId |

## `technicians`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `specialty` | varchar(160) | nullable | — | — | — |
| `active_jobs` | integer | NOT NULL | — | 0 | — |
| `rating` | double precision | nullable | — | — | — |
| `user_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `skills` | jsonb | NOT NULL | — | [] | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `technicians_org_idx` | no | orgId, branchId |

## `employees`

Employees — a member of staff who belongs to a department (the existing `departments` collection) and a branch. **Salary is sensitive**: the `Employee salary` field rule hides `salaryHalalas` from the roles it names, and the server nulls it on the way out (`GLOBAL_REDACTIONS`). Money is integer halalas. Gated on `hr`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `employee_number` | varchar(40) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `title` | varchar(160) | nullable | — | — | — |
| `department_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `hire_date` | date | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `salary_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `user_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `employees_org_number_idx` | yes | orgId, employeeNumber |
| `employees_org_user_idx` | yes | orgId, userId |
| `employees_org_id_key` | yes | orgId, id |
| `employees_org_idx` | no | orgId, branchId, status |

## `payroll_runs`

Payroll runs — one calendar month. The totals (gross, allowances, deductions, net) are the column sums of the run's lines, computed by the server and **frozen when the run is posted**. A posted run cannot be reopened or edited (§5b invariant); the transition is the bespoke `/payroll/runs/:id/ post` route. Money is integer halalas. Gated on `hr`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `period` | varchar(7) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `gross_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `allowances_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `deductions_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `net_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `posted_at` | timestamptz | nullable | — | — | — |
| `posted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `payroll_runs_org_period_idx` | yes | orgId, period |
| `payroll_runs_org_idx` | no | orgId, branchId, status |
| `payroll_runs_org_id_key` | yes | orgId, id |

## `payroll_lines`

Payroll lines — one employee's pay within a run. The net is computed by the server as `gross + allowances − deductions`, never sent by the client. Money is integer halalas; the run's totals are these summed. Gated on `hr`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `payroll_run_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `employee_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `employee_name` | varchar(200) | NOT NULL | — | — | — |
| `gross_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `allowances_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `deductions_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `net_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |

| Index | Unique | Columns |
| --- | --- | --- |
| `payroll_lines_run_idx` | no | orgId, payrollRunId |

## `timesheets`

Timesheets — a day's clock-in/out or worked minutes for one employee. Worked minutes are stored as an integer, so no fractional-hour float. Gated on `hr`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `employee_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `employee_name` | varchar(200) | NOT NULL | — | — | — |
| `work_date` | date | NOT NULL | — | — | — |
| `clock_in` | varchar(5) | nullable | — | — | — |
| `clock_out` | varchar(5) | nullable | — | — | — |
| `minutes` | integer | NOT NULL | — | 0 | — |
| `status` | varchar(16) | NOT NULL | — | 'submitted' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `timesheets_employee_idx` | no | orgId, employeeId, workDate |

## `leave_requests`

Leave requests — a range of days an employee asks off. The approval (approve / reject) is the bespoke router, gated on the `hr` `a` grant and audited; the approver is recorded for segregation of duties. Gated on `hr`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `employee_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `employee_name` | varchar(200) | NOT NULL | — | — | — |
| `type` | varchar(24) | NOT NULL | — | 'annual' | — |
| `start_date` | date | NOT NULL | — | — | — |
| `end_date` | date | NOT NULL | — | — | — |
| `days` | integer | NOT NULL | — | 1 | — |
| `status` | varchar(16) | NOT NULL | — | 'submitted' | — |
| `reason` | text | nullable | — | — | — |
| `approver_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `decided_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `leave_requests_employee_idx` | no | orgId, employeeId, status |

## `training_courses`

Training courses (BLK-004) — the staff course catalogue `TrainingLMS.tsx` rendered as a hardcoded eight-row array in which every `enrolled` head count and every `completion` percentage was invented, and from which it then computed its KPIs. This table records only what is a property of the *course*: code, title, subject, how long it takes to sit, and where it is in its publish/archive lifecycle. It carries **no head count and no completion percentage** — both are aggregates over `training_enrolments`, so a column here would be a second, drifting answer to a question the roster already answers, and would be wrong the moment anyone enrolled or finished. `duration_minutes` is the one recorded number, and correctly so: nothing in the roster knows how long a course takes. Zero means "not stated", which the screen renders as a dash rather than `0 hrs`. `published_at`/`archived_at` are derived from the status transition in `writers.ts`, never posted. Gated on `hr`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `title_ar` | varchar(200) | nullable | — | — | — |
| `category` | varchar(24) | NOT NULL | — | 'safety' | — |
| `duration_minutes` | integer | NOT NULL | — | 0 | — |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `published_at` | timestamptz | nullable | — | — | — |
| `archived_at` | timestamptz | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `training_courses_org_code_idx` | yes | orgId, code |
| `training_courses_org_idx` | no | orgId, branchId, status |

## `training_enrolments`

Training enrolments (BLK-004) — one row per (employee, course). This is the table that makes a course's head count and completion rate *derived*: the count is the enrolments naming a course, and the completion is how many of them reached `completed`. Neither number is stored anywhere, so neither can drift from the roster it describes. Both references are composite in `drizzle/0026_training_lms.sql` — `(org_id, course_code)` → `training_courses (org_id, code)` and `(org_id, employee_id)` → `employees (org_id, id)` — so each is same-tenant by construction rather than by a writer remembering to check. `employee_name` is read from the referenced employee at enrolment, the denormalised shape `timesheets`/`leave_requests` already carry. `completed_at` is derived from the status transition and cleared when the enrolment moves back out of `completed`. `withdrawn` is a state rather than a deletion, and is excluded from both the head count and the completion denominator. Gated on `hr`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `course_code` | varchar(16) | NOT NULL | — | — | — |
| `employee_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `employee_name` | varchar(200) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'enrolled' | — |
| `completed_at` | timestamptz | nullable | — | — | — |
| `session_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `attendance` | varchar(12) | NOT NULL | — | 'pending' | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `training_enrolments_session_idx` | no | orgId, sessionId |
| `training_enrolments_org_course_employee_idx` | yes | orgId, courseCode, employeeId |
| `training_enrolments_org_idx` | no | orgId, branchId, status |
| `training_enrolments_employee_idx` | no | orgId, employeeId |

## `time_clock_entries`

The raw punch ledger behind the technician Time Clock / Attendance screens (`drizzle/0039_time_clock.sql`, which carries the long-form reasoning). Deliberately NOT `timesheets`: that table is HR's approved, per-day record — `employee_id` (no link from employees to technicians or users exists), 'HH:MM' strings on a `work_date`, a PATCH-editable approval lifecycle, and an `hr` gate with no own-scope policy. A punch needs a server timestamp, an open state, breaks, shifts across midnight and an own-scope read. Every time here comes from the database's `now()` (`routes/time-clock.ts`), never from a request body; only an audited manager correction writes another value, and it keeps the first-recorded times in `original*`. `(org_id, technician_id)` references `technicians (org_id, id)` through the `technicians_org_id_key` unique constraint that lives in the migration only — the existing `technicians` pgTable above is not edited for it. `userId` is the punching principal and the own-scope anchor (`r_own`); it carries no foreign key because it is the verified token's subject.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `technician_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `technician_name` | varchar(200) | NOT NULL | — | — | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `work_date` | date | NOT NULL | — | — | — |
| `clock_in_at` | timestamptz | NOT NULL | — | — | — |
| `clock_out_at` | timestamptz | nullable | — | — | — |
| `break_started_at` | timestamptz | nullable | — | — | — |
| `break_minutes` | integer | NOT NULL | — | 0 | — |
| `worked_minutes` | integer | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'open' | — |
| `note` | text | nullable | — | — | — |
| `corrected_at` | timestamptz | nullable | — | — | — |
| `corrected_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `correction_reason` | text | nullable | — | — | — |
| `correction_count` | integer | NOT NULL | — | 0 | — |
| `original_clock_in_at` | timestamptz | nullable | — | — | — |
| `original_clock_out_at` | timestamptz | nullable | — | — | — |
| `lat_micro` | integer | nullable | — | — | — |
| `lng_micro` | integer | nullable | — | — | — |
| `accuracy_m` | integer | nullable | — | — | — |
| `location_status` | varchar(16) | nullable | — | — | — |
| `outside_reason` | text | nullable | — | — | — |
| `biometric_verified` | boolean | nullable | — | — | — |
| `biometric_credential_id` | text | nullable | ref (no constraint) | — | — |
| `clock_out_lat_micro` | integer | nullable | — | — | — |
| `clock_out_lng_micro` | integer | nullable | — | — | — |
| `clock_out_accuracy_m` | integer | nullable | — | — | — |
| `clock_out_location_status` | varchar(16) | nullable | — | — | — |
| `clock_out_outside_reason` | text | nullable | — | — | — |
| `clock_out_biometric_verified` | boolean | nullable | — | — | — |
| `clock_out_biometric_credential_id` | text | nullable | ref (no constraint) | — | — |
| `approval_status` | varchar(16) | NOT NULL | — | 'none' | — |
| `approved_at` | timestamptz | nullable | — | — | — |
| `approved_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approval_reason` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `time_clock_entries_one_open_idx` | yes | orgId, technicianId |
| `time_clock_entries_org_idx` | no | orgId, branchId, workDate |
| `time_clock_entries_tech_idx` | no | orgId, technicianId, clockInAt |
| `time_clock_entries_user_idx` | no | orgId, userId |

## `time_clock_policies`

The org's attendance policy: every business number the attendance summary uses. No row means `TIME_CLOCK_POLICY_DEFAULTS` (packages/contract) apply and the API reports `configured: false`. Lateness and overtime stay uncomputed until `shiftStartMinute` / `standardDayMinutes` are set — no labour-law figure is hardcoded. Org-level only (`branch_id IS NULL` CHECK).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `time_zone` | varchar(64) | NOT NULL | — | 'Asia/Riyadh' | — |
| `week_starts_on` | smallint | NOT NULL | — | 0 | — |
| `shift_start_minute` | integer | nullable | — | — | — |
| `late_grace_minutes` | integer | NOT NULL | — | 0 | — |
| `standard_day_minutes` | integer | nullable | — | — | — |
| `paid_breaks` | boolean | NOT NULL | — | false | — |
| `max_shift_minutes` | integer | NOT NULL | — | 960 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `time_clock_policies_org_idx` | yes | orgId |

## `technician_profiles`

The fields a technician maintains about themselves — a phone and an emergency contact, nothing else. The whitelist in `technicianProfileSelfUpdate` is the security boundary; name, specialty and rating stay on `technicians`. Same migration-only FK to technicians.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `technician_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `phone` | varchar(32) | nullable | — | — | — |
| `emergency_contact_name` | varchar(200) | nullable | — | — | — |
| `emergency_contact_phone` | varchar(32) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `technician_profiles_org_technician_idx` | yes | orgId, technicianId |
| `technician_profiles_user_idx` | no | orgId, userId |

## `staff_schedules`

One shift on the roster (`drizzle/0040_staff_scheduling_reviews.sql`). `workDate` plus `startMinute`/`endMinute`, minutes from that day's midnight; an overnight shift carries `endMinute` past 1440 (at most 24 hours after its start). Two shifts for one employee may touch but never overlap — the writer checks it under the caller's RLS and names the clash, and the migration's `EXCLUDE USING gist` constraint (`staff_schedules_no_overlap`) holds it across branches the caller cannot see. Lives only in SQL, deliberately: the exclusion constraint, the CHECKs (`branch_required`, `start_in_day`, `end_after_start`, `published_at`), the two generated `starts_at`/`ends_at` columns the exclusion ranges over (never written, so never declared here — an insert through Drizzle leaves them to the database), and the `r_published` policy that hides draft shifts from the `own`/`assigned` scopes. `branchId` is required and set by the writer from the employee's branch. Gated on `technicians`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `employee_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `employee_name` | varchar(200) | NOT NULL | — | — | — |
| `work_date` | date | NOT NULL | — | — | — |
| `start_minute` | integer | NOT NULL | — | — | — |
| `end_minute` | integer | NOT NULL | — | — | — |
| `role_label` | varchar(80) | nullable | — | — | presentation string from the design bundle |
| `bay` | varchar(32) | nullable | — | — | — |
| `published` | boolean | NOT NULL | — | false | — |
| `published_at` | timestamptz | nullable | — | — | — |
| `published_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |
| `source` | varchar(12) | NOT NULL | — | 'manual' | — |
| `rotation_assignment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `shift_template_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `rotation_date` | date | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `staff_schedules_org_day_idx` | no | orgId, branchId, workDate |
| `staff_schedules_employee_idx` | no | orgId, employeeId, workDate |
| `staff_schedules_rotation_draft_idx` | no | orgId, branchId, workDate |
| `staff_schedules_rotation_day_idx` | yes | orgId, rotationAssignmentId, rotationDate |

## `performance_criteria`

What a performance review rates — organisation configuration, not a list in the source. `code` is the jsonb key a rating is stored under (`^[A-Z][A-Z0-9_]{0,23}$`, a CHECK in SQL). Retired with `active = false` rather than deleted, which is why the code index is not partial. Org-wide: the writer stores `branchId` NULL. Gated on `hr`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(24) | NOT NULL | — | — | — |
| `label` | varchar(120) | NOT NULL | — | — | — |
| `label_ar` | varchar(120) | nullable | — | — | — |
| `description` | text | nullable | — | — | — |
| `sort` | integer | NOT NULL | — | 0 | — |
| `active` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `performance_criteria_org_code_idx` | yes | orgId, code |

## `performance_reviews`

One review of one employee for one period. `ratings` is `{criterionCode: 1..5}`; the SQL function `performance_ratings_valid` backs a CHECK that every value is an integer from 1 to 5. `status` is draft → submitted → acknowledged, moved only by the two actions in `routes/performance-reviews.ts`. `employeeUserId` copies the employee's login and is what the self-review CHECK and the `r_subject_draft` policy (nobody reads a draft about themselves) compare; the `employees_user_link_to_reviews` trigger (drizzle/0040) re-copies it onto open reviews whenever `employees.user_id` changes. Both the CHECKs and that policy live only in SQL. Gated on `performance`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `employee_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `employee_name` | varchar(200) | NOT NULL | — | — | — |
| `employee_user_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `reviewer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `reviewer_name` | varchar(200) | NOT NULL | — | — | — |
| `period_start` | date | NOT NULL | — | — | — |
| `period_end` | date | NOT NULL | — | — | — |
| `ratings` | jsonb | nullable | — | — | — |
| `comments` | text | nullable | — | — | — |
| `employee_comment` | text | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `submitted_at` | timestamptz | nullable | — | — | — |
| `submitted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `acknowledged_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `performance_reviews_once_per_period_idx` | yes | orgId, employeeId, periodStart, periodEnd |
| `performance_reviews_org_idx` | no | orgId, branchId, status |
| `performance_reviews_subject_idx` | no | orgId, employeeUserId |

## `commission_rules`

A commission rule. `scope` says which invoices qualify (`role` = every issued invoice, `service` = the invoice's job card service, `canned_job` = the invoice line's canned-job provenance); `earnerRole` says who earns (technician or advisor), and `employeeId` may pin a specific employee. `type`/`rateBps`/`fixedHalalas` decide the amount; `base` decides what it is a percentage of; `trigger` is the invoice state the garage chose. Gated on `hr`; written by `routes/commissions.ts`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(160) | NOT NULL | — | — | — |
| `earner_role` | varchar(16) | NOT NULL | — | — | — |
| `scope` | varchar(16) | NOT NULL | — | — | — |
| `service` | varchar(32) | nullable | — | — | — |
| `canned_job_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `employee_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `type` | varchar(16) | NOT NULL | — | — | — |
| `rate_bps` | integer | nullable | — | — | — |
| `fixed_halalas` | bigint | nullable | — | — | money — integer halalas |
| `base` | varchar(16) | NOT NULL | — | — | — |
| `trigger` | varchar(16) | NOT NULL | — | 'paid' | — |
| `active` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `commission_rules_org_idx` | no | orgId, active |
| `commission_rules_canned_job_idx` | no | orgId, cannedJobId |
| `commission_rules_employee_idx` | no | orgId, employeeId |
| `commission_rules_org_id_key` | yes | orgId, id |

## `commission_lines`

A derived commission line. Accruals are positive, reversals negative (`status: 'reversed'`, with `creditNoteId` and `reversesLineId` set). One live accrual per (invoice, rule, trigger) is held by a partial unique index in SQL. Server-derived, read-only through the generic router.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `commission_rule_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `invoice_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `credit_note_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `reverses_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `employee_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `employee_name` | varchar(200) | NOT NULL | — | — | — |
| `period` | varchar(7) | NOT NULL | — | — | — |
| `base_kind` | varchar(16) | NOT NULL | — | — | — |
| `base_amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `type` | varchar(16) | NOT NULL | — | — | — |
| `rate_bps` | integer | nullable | — | — | — |
| `fixed_halalas` | bigint | nullable | — | — | money — integer halalas |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'accrued' | — |
| `trigger` | varchar(16) | NOT NULL | — | — | — |
| `earned_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `commission_lines_invoice_idx` | no | orgId, invoiceId |
| `commission_lines_employee_period_idx` | no | orgId, employeeId, period |
| `commission_lines_rule_idx` | no | orgId, commissionRuleId |
| `commission_lines_org_id_key` | yes | orgId, id |
| `commission_lines_once_accrued_idx` | yes | invoiceId, commissionRuleId, trigger |

## `employee_cost_profiles`

One employee's cost profile: what the monthly cost and billing rate are worked out from, besides the basic salary (`employees.salaryHalalas`) and the lines below. One live row per employee. `annualLeaveDays` null means the Labour Law default (21 days, 30 after five completed years); the monthly figures are never stored, `computeCostBreakdown` in `@salis/contract/rules` works them out on read. The nationality, leave-days and markup CHECKs are SQL only. Gated on `hr`; RLS denies the own, self and external scopes outright.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `employee_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `nationality` | varchar(12) | NOT NULL | — | 'non_saudi' | — |
| `annual_leave_days` | smallint | nullable | — | — | — |
| `overhead_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `markup_basis_points` | integer | NOT NULL | — | 0 | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `employee_cost_profiles_org_employee_idx` | yes | orgId, employeeId |

## `employee_cost_lines`

The lines of an employee's cost breakdown: allowances, provisions, amortised benefits and government fees. A save replaces the whole set (the old rows are soft-deleted). `amountHalalas` is the monthly amount for `monthly`, the actual cost for `amortised` (spread over `periodMonths`), and 0 for the derived bases (`leave_provision`, `eos_provision`, `percent_of_wage`). The code, category, basis and shape CHECKs are SQL only. Gated on `hr`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `employee_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `code` | varchar(24) | NOT NULL | — | — | — |
| `label` | varchar(120) | NOT NULL | — | — | — |
| `label_ar` | varchar(120) | nullable | — | — | — |
| `category` | varchar(16) | NOT NULL | — | — | — |
| `basis` | varchar(20) | NOT NULL | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `period_months` | smallint | nullable | — | — | — |
| `rate_basis_points` | integer | nullable | — | — | — |
| `in_wage_base` | boolean | NOT NULL | — | false | — |
| `active` | boolean | NOT NULL | — | true | — |
| `sort` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `employee_cost_lines_org_employee_code_idx` | yes | orgId, employeeId, code |
| `employee_cost_lines_employee_idx` | no | orgId, employeeId, sort |

## `shift_templates`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `name` | varchar(120) | NOT NULL | — | — | — |
| `name_ar` | varchar(120) | nullable | — | — | — |
| `start_minute` | integer | NOT NULL | — | — | — |
| `end_minute` | integer | NOT NULL | — | — | — |
| `break_minutes` | integer | NOT NULL | — | 0 | — |
| `role_label` | varchar(80) | nullable | — | — | presentation string from the design bundle |
| `active` | boolean | NOT NULL | — | true | — |

## `rotation_patterns`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(120) | NOT NULL | — | — | — |
| `name_ar` | varchar(120) | nullable | — | — | — |
| `cycle_days` | integer | NOT NULL | — | — | — |
| `anchor_date` | date | NOT NULL | — | — | — |
| `active` | boolean | NOT NULL | — | true | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `rotation_patterns_branch_idx` | no | orgId, branchId, active |

## `rotation_pattern_days`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `pattern_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `day_index` | integer | NOT NULL | — | — | — |
| `shift_template_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `rotation_pattern_days_once_idx` | yes | orgId, patternId, dayIndex |

## `rotation_assignments`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `pattern_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `employee_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `offset_days` | integer | NOT NULL | — | 0 | — |
| `effective_from` | date | NOT NULL | — | — | — |
| `effective_to` | date | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `rotation_assignments_pattern_idx` | no | orgId, patternId |

## `certificate_types`

Organization-wide: `branch_id` is always NULL.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(24) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `issuing_body` | varchar(160) | nullable | — | — | — |
| `category` | varchar(16) | NOT NULL | — | 'other' | — |
| `validity_months` | integer | nullable | — | — | — |
| `reminder_days` | integer | NOT NULL | — | 30 | — |
| `requires_document` | boolean | NOT NULL | — | false | — |
| `issued_by_course_code` | varchar(16) | nullable | — | — | — |
| `active` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `certificate_types_org_code_idx` | yes | orgId, code |
| `certificate_types_org_course_idx` | yes | orgId, issuedByCourseCode |

## `employee_certificates`

One certificate an employee holds, as HR recorded it. `status` is `active` or `revoked`; whether it has expired is derived from `expiresOn`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `employee_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `employee_name` | varchar(200) | NOT NULL | — | — | — |
| `certificate_type_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `certificate_number` | varchar(60) | nullable | — | — | — |
| `issued_on` | date | NOT NULL | — | — | — |
| `expires_on` | date | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `revoked_at` | timestamptz | nullable | — | — | — |
| `revoked_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `revoke_reason` | text | nullable | — | — | — |
| `source` | varchar(12) | NOT NULL | — | 'manual' | — |
| `training_enrolment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `document_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `recorded_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `employee_certificates_employee_idx` | no | orgId, employeeId |
| `employee_certificates_expiry_idx` | no | orgId, expiresOn |
| `employee_certificates_org_enrolment_idx` | yes | orgId, trainingEnrolmentId |
| `employee_certificates_number_idx` | yes | orgId, certificateTypeId, certificateNumber |

## `training_sessions`

A dated sitting of a course. `branch_id` is the course's branch, NULL for an organization-wide course.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `course_code` | varchar(16) | NOT NULL | — | — | — |
| `starts_at` | timestamptz | NOT NULL | — | — | — |
| `ends_at` | timestamptz | NOT NULL | — | — | — |
| `location` | varchar(200) | NOT NULL | — | — | — |
| `trainer_name` | varchar(200) | NOT NULL | — | — | — |
| `capacity` | integer | nullable | — | — | — |
| `status` | varchar(12) | NOT NULL | — | 'scheduled' | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `training_sessions_org_idx` | no | orgId, startsAt |

## `leads`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `company` | varchar(200) | nullable | — | — | — |
| `value_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `source` | varchar(64) | nullable | — | — | — |
| `stage` | varchar(32) | NOT NULL | — | 'new' | — |
| `lead_date` | date | nullable | — | — | — |
| `score` | integer | nullable | — | — | — |
| `converted_opportunity_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `leads_stage_idx` | no | orgId, stage |

## `opportunities`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `company` | varchar(200) | nullable | — | — | — |
| `value_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `stage` | varchar(32) | NOT NULL | — | — | — |
| `probability_pct` | integer | nullable | — | — | — |
| `close_date` | date | nullable | — | — | — |
| `owner_name` | varchar(200) | nullable | — | — | — |

## `campaigns`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `type` | varchar(24) | NOT NULL | — | — | — |
| `status` | varchar(24) | NOT NULL | — | — | — |
| `start_date` | date | nullable | — | — | — |
| `end_date` | date | nullable | — | — | — |
| `reach` | integer | NOT NULL | — | 0 | — |
| `opens` | integer | NOT NULL | — | 0 | — |
| `clicks` | integer | NOT NULL | — | 0 | — |
| `conversions` | integer | NOT NULL | — | 0 | — |
| `budget_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `spent_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `last_dispatched_at` | timestamptz | nullable | — | — | — |
| `last_dispatch_mock` | boolean | nullable | — | — | — |
| `audience` | jsonb | nullable | — | — | — |
| `message` | text | nullable | — | — | — |
| `scheduled_at` | timestamptz | nullable | — | — | — |
| `failure` | varchar(24) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `campaigns_org_id_key` | yes | orgId, id |
| `campaigns_scheduled_idx` | no | orgId, scheduledAt |

## `campaign_messages`

One message of a campaign to one customer (0227): what lets a long send stop and go on without writing to anybody twice, and what a later booking is counted against. No number and no text are kept.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `campaign_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `automation` | varchar(24) | nullable | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `appointment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `channel` | varchar(16) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'waiting' | — |
| `mock` | boolean | NOT NULL | — | false | — |
| `sent_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `campaign_messages_once_idx` | yes | orgId, campaignId, customerId |
| `campaign_messages_booking_idx` | yes | orgId, appointmentId |
| `campaign_messages_customer_idx` | no | orgId, customerId, sentAt |
| `campaign_messages_waiting_idx` | no | orgId, id |

## `campaign_settings`

One row per organization (0227): the campaigns that send themselves, all off to begin with, and what the job needs to find its work. The only table the job may read across organizations.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `service_due_on` | boolean | NOT NULL | — | false | — |
| `booking_reminder_on` | boolean | NOT NULL | — | false | — |
| `win_back_on` | boolean | NOT NULL | — | false | — |
| `last_daily_on` | date | nullable | — | — | — |
| `next_send_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `campaign_settings_org_idx` | yes | orgId |

## `segments`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `member_count` | integer | NOT NULL | — | 0 | — |
| `rules` | text | nullable | — | — | — |
| `last_updated_label` | varchar(64) | nullable | — | — | presentation string from the design bundle |
| `criteria` | jsonb | nullable | — | — | — |
| `counted_at` | timestamptz | nullable | — | — | — |

## `crm_tasks`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `title` | varchar(300) | NOT NULL | — | — | — |
| `assigned_to` | varchar(200) | nullable | — | — | — |
| `due_date` | date | nullable | — | — | — |
| `priority` | varchar(16) | NOT NULL | — | 'medium' | — |
| `status` | varchar(16) | NOT NULL | — | 'todo' | — |
| `type` | varchar(24) | nullable | — | — | — |
| `feedback_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `crm_tasks_feedback_idx` | yes | orgId, feedbackId |

## `public_leads`

Public marketing intake (F-025). A raw, unauthenticated web submission — it carries a contact channel and a message and has earned no score or pipeline stage, which is why it is its own table rather than a row in the qualified `leads` pipeline. Every submission lands in one configured org (`PUBLIC_LEAD_ORG_ID`); the caller never chooses tenancy.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `email` | varchar(254) | nullable | — | — | — |
| `phone` | varchar(32) | nullable | — | — | — |
| `company` | varchar(200) | nullable | — | — | — |
| `message` | text | nullable | — | — | — |
| `source` | varchar(64) | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'new' | — |
| `consent_given` | boolean | NOT NULL | — | false | — |
| `consent_at` | timestamptz | nullable | — | — | — |
| `consent_policy` | varchar(64) | nullable | — | — | — |
| `promoted_lead_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `promoted_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `public_leads_org_idx` | no | orgId, status |
| `public_leads_promoted_lead_idx` | no | promotedLeadId |

## `customer_feedback`

Customer feedback (F-027). A rating and optional comment against a job card / customer, tenant-scoped like everything else.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `rating` | integer | NOT NULL | — | — | — |
| `comment` | text | nullable | — | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | nullable | — | — | — |
| `source` | varchar(16) | NOT NULL | — | 'staff' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `customer_feedback_org_id_key` | yes | orgId, id |
| `customer_feedback_org_idx` | no | orgId, branchId |
| `customer_feedback_portal_job_idx` | yes | jobCardId |

## `sales_targets`

Sales targets (V5-10) — a revenue goal per organization per period. Only the goal is stored; the achievement it is compared against is derived from non-draft invoices over the same period whenever it is read (`routes/sales-targets.ts`), the same plan-vs-actual discipline as `budgets`. Organization-owned, so `branch_id` is null.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `period_start` | date | NOT NULL | — | — | — |
| `period_end` | date | NOT NULL | — | — | — |
| `target_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `sales_targets_org_code_idx` | yes | orgId, code |
| `sales_targets_org_period_idx` | yes | orgId, periodStart, periodEnd |

## `sales_playbook_entries`

Sales playbook entries (Sales Guide). Org-owned (`branch_id` null). No win rate or conversion column: nothing records which advice closed which sale.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `category` | varchar(16) | NOT NULL | — | 'other' | — |
| `body` | text | NOT NULL | — | — | — |
| `locale` | varchar(2) | NOT NULL | — | — | — |
| `position` | integer | NOT NULL | — | 0 | — |
| `published` | boolean | NOT NULL | — | false | — |
| `published_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `sales_playbook_entries_org_idx` | no | orgId, locale, position |

## `call_logs`

Call logs (BLK-013 pack R) — the calls a call-center agent has handled, as the agent records them. Read and written by the Agent Console (`CallCenter.tsx`) and listed by `CallCenterLogs.tsx`; `drizzle/0037` is the migration, and its header is the long form of this comment. A record an agent logs, not a telephony feed: there is no queue, no active call, no recording and no wait/handle time here, because nothing in this system is connected to a PBX that could measure them, and a column somebody typed them into would be a fabricated KPI. Server-owned, never input: `code` (CALL-YYYY-NNNN from `nextDocumentCode`), `agentId`/`agentName` (the principal), `durationSeconds` (ended − started), every `*Name`/`*Label`/`jobCode` snapshot (read from the linked row), and `resolvedAt`/`resolvedBy` (from the transition). Fixed at creation: `direction`, `phone`, `startedAt`, the agent. `status` is the lifecycle (`logged` → `follow_up_required` → `resolved`, guarded by `checkTransition('callLog', …)`); `disposition` is the telephony result (answered, voicemail, …) and has no lifecycle. The link columns are same-org by the writer's RLS-scoped lookup — see the migration for why not by composite foreign key. Gated on `callcenter`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(24) | NOT NULL | — | — | — |
| `direction` | varchar(8) | NOT NULL | — | — | — |
| `phone` | varchar(32) | NOT NULL | — | — | — |
| `disposition` | varchar(16) | NOT NULL | — | 'answered' | — |
| `status` | varchar(24) | NOT NULL | — | 'logged' | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_name` | varchar(200) | nullable | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(200) | nullable | — | — | presentation string from the design bundle |
| `appointment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `appointment_label` | varchar(64) | nullable | — | — | presentation string from the design bundle |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `job_code` | varchar(32) | nullable | — | — | — |
| `agent_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `agent_name` | varchar(200) | NOT NULL | — | — | — |
| `started_at` | timestamptz | NOT NULL | — | — | — |
| `ended_at` | timestamptz | nullable | — | — | — |
| `duration_seconds` | integer | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |
| `follow_up_due` | date | nullable | — | — | — |
| `resolved_at` | timestamptz | nullable | — | — | — |
| `resolved_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `call_logs_org_code_idx` | yes | orgId, code |
| `call_logs_org_idx` | no | orgId, branchId, status |
| `call_logs_follow_up_idx` | no | orgId, status, followUpDue |
| `call_logs_started_idx` | no | orgId, startedAt |
| `call_logs_customer_idx` | no | orgId, customerId |
| `call_logs_agent_idx` | no | orgId, agentId |

## `marketing_consent_records`

Every marketing-consent decision a customer has made, and the PDPL evidence for it (MM-08). Append-only in the database — statement-level triggers refuse UPDATE, DELETE and TRUNCATE — because a consent that can be edited evidences nothing. `policyVersion` is the notice wording the decision was taken against, and `locale` the language it was read in, so a record answers "consent to which text, in which language", not only "consent, at some point". `r_self` narrows a customer to their own history.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `channel` | varchar(16) | NOT NULL | — | — | — |
| `decision` | varchar(16) | NOT NULL | — | — | — |
| `policy_version` | varchar(16) | NOT NULL | — | — | — |
| `locale` | varchar(8) | NOT NULL | — | — | — |
| `source` | varchar(24) | NOT NULL | — | 'portal_toggle' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `marketing_consent_records_latest_idx` | no | orgId, customerId, channel, createdAt |

## `loyalty_settings`

One row per organization: how many halalas of paid spend earn one point. An org with no row has no program configured, and earning refuses.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `earn_halalas_per_point` | bigint | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `loyalty_settings_org_idx` | yes | orgId |

## `loyalty_tiers`

Tiers by lifetime points earned; a customer holds the highest tier whose threshold they meet.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(64) | NOT NULL | — | — | — |
| `min_lifetime_points` | integer | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `loyalty_tiers_org_threshold_idx` | yes | orgId, minLifetimePoints |

## `loyalty_entries`

The points ledger. **Append-only in the database** — UPDATE, DELETE and TRUNCATE are refused by statement triggers, and the app role holds neither grant. A balance is `SUM(points)` and is stored nowhere. `kind`: `earn` (> 0, from a paid invoice or a referral reward), `redeem` (< 0), `reversal` (negates exactly one earlier entry, at most once), `adjust` (staff correction, either sign). The insert guard locks the customer and refuses any entry that would leave the balance below zero.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `points` | integer | NOT NULL | — | — | — |
| `source` | varchar(16) | NOT NULL | — | — | — |
| `spend_halalas` | bigint | nullable | — | — | money — integer halalas |
| `invoice_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `reverses_entry_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `loyalty_entries_customer_idx` | no | orgId, customerId, createdAt |
| `loyalty_entries_org_id_key` | yes | orgId, id |

## `referral_codes`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `code` | varchar(16) | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `referral_codes_org_id_key` | yes | orgId, id |
| `referral_codes_org_code_idx` | yes | orgId, code |

## `referrals`

Who referred whom. `rewarded` ⇔ `rewardEntryId` names the loyalty ledger entry that paid the reward.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `referral_code_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `referrer_customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `referred_customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `reward_entry_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `rewarded_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `referrals_org_status_idx` | no | orgId, status |

## `marketing_automation_rules`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `trigger` | varchar(24) | NOT NULL | — | — | — |
| `trigger_days` | integer | nullable | — | — | — |
| `channel` | varchar(16) | NOT NULL | — | — | — |
| `template` | text | NOT NULL | — | — | — |
| `enabled` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `marketing_automation_rules_org_id_key` | yes | orgId, id |
| `marketing_automation_rules_org_idx` | no | orgId, enabled |

## `marketing_automation_runs`

What one run of a rule did. Append-only. No status claims a delivery.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `rule_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `status` | varchar(24) | NOT NULL | — | — | — |
| `matched` | integer | NOT NULL | — | — | — |
| `dispatched` | integer | NOT NULL | — | — | — |
| `mock` | boolean | NOT NULL | — | false | — |
| `detail` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `marketing_automation_runs_rule_idx` | no | orgId, ruleId, createdAt |

## `discount_codes`

One discount code an organization runs. Org-level, never per branch (`branch_id IS NULL`): a promotion is advertised across the whole company and a customer who uses it at one branch must not find it unknown at another, which is what a branch-scoped code would mean. **`redeemed_count` is a counter the insert guard owns.** It is not a figure a route writes and not one a report recomputes: `drizzle/0097`'s guard trigger takes the row lock, refuses a redemption past `max_redemptions`, and only then increments — so two advisors applying the last remaining use of a code at the same instant cannot both win, whichever order they reach the database in. The CHECK constraint below restates the cap as a declared invariant, so even a write that skipped the trigger cannot leave the counter above the cap. `max_redemptions` null is unlimited; `max_per_customer` null is unlimited for one customer. Both are real limits only when set — a very large number standing in for "unlimited" would silently become a limit the day somebody raised it.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(24) | NOT NULL | — | — | — |
| `label` | varchar(200) | NOT NULL | — | — | — |
| `label_ar` | varchar(200) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `value` | integer | NOT NULL | — | — | — |
| `max_discount_halalas` | bigint | nullable | — | — | money — integer halalas |
| `min_subtotal_halalas` | bigint | nullable | — | — | money — integer halalas |
| `starts_at` | timestamptz | nullable | — | — | — |
| `ends_at` | timestamptz | nullable | — | — | — |
| `max_redemptions` | integer | nullable | — | — | — |
| `max_per_customer` | integer | nullable | — | — | — |
| `redeemed_count` | integer | NOT NULL | — | 0 | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `discount_codes_org_code_idx` | yes | orgId, code |
| `discount_codes_org_idx` | no | orgId, status |
| `discount_codes_org_id_key` | yes | orgId, id |

## `discount_code_redemptions`

One use of a discount code, against the document that carries it. The table exists so "how many times was this used" stays answerable after the code is taken back off a document: releasing stamps `released_at` rather than deleting the row, so the history of an offer survives a mistyped code at the counter. Exactly one of `estimate_id` / `invoice_id` is set — the CHECK in `drizzle/0097` says so, and the two partial unique indexes below say that a document carries at most one live code. The counter on `discount_codes` is what the cap is checked against, so these indexes are about correctness of the document, not about the cap. `discount_halalas` is stored, not recomputed: a percentage re-evaluated against a later subtotal would rewrite what the customer was actually charged.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `discount_code_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `estimate_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `invoice_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `discount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `redeemed_at` | timestamptz | NOT NULL | — | now() | — |
| `released_at` | timestamptz | nullable | — | — | — |
| `released_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `discount_code_redemptions_code_idx` | no | orgId, discountCodeId |
| `discount_code_redemptions_customer_idx` | no | orgId, discountCodeId, customerId |
| `discount_code_redemptions_estimate_once_idx` | yes | orgId, estimateId |
| `discount_code_redemptions_invoice_once_idx` | yes | orgId, invoiceId |

## `notifications`

Notifications (BLK-004) — a per-tenant feed of job, appointment, invoice and stock alerts a staff member can view, mark read and dismiss. `NotificationCenter.tsx` rendered an honest GAP state because this collection did not exist; this is it. Writable through the generic router — same shape as `equipment_warranties`: a flat directory with no lines, no derived money and one lifecycle move (unread -> read). `readAt` is never accepted as raw input, only derived server-side from a `read` boolean on the write (`writers.ts`), the same discipline `equipment_warranties.claimedAt` uses — so a read timestamp always reflects when the row was actually marked read, and clears if it is ever marked unread again.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `category` | varchar(16) | NOT NULL | — | 'system' | — |
| `severity` | varchar(16) | NOT NULL | — | 'info' | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `message` | text | NOT NULL | — | — | — |
| `link` | varchar(300) | nullable | — | — | — |
| `read_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `notifications_org_idx` | no | orgId, branchId, readAt |
| `notifications_org_created_idx` | no | orgId, createdAt |

## `device_tokens`

Device tokens (MB2) — the push address of one user's phone. **Own-scope, for every role.** `drizzle/0071` narrows both tables below to `user_id = app_user()` with no platform or owner exception: a push token is a way to put text on one person's lock screen, and nobody else needs to read it. The dispatcher (`src/notifications/notify.ts`) reads a recipient's tokens *as that recipient*, never with a wider principal. The token is stored as given because it is what the provider needs to deliver; it is an address, not a credential — sending to it still takes the server's FCM/APNs key. It is never echoed in a response.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `platform` | varchar(16) | NOT NULL | — | — | — |
| `provider` | varchar(16) | NOT NULL | — | — | — |
| `token` | text | NOT NULL | — | — | — |
| `locale` | varchar(8) | NOT NULL | — | 'ar' | — |
| `last_seen_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `device_tokens_org_token_idx` | yes | orgId, token |
| `device_tokens_user_idx` | no | orgId, userId |

## `notification_preferences`

Push preference per user per notification category (MB2). A category with no row pushes; a row with `push = false` is the opt-out. The inbox row is written regardless — this governs the push only. Own-scope, as above.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `category` | varchar(16) | NOT NULL | — | — | — |
| `push` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `notification_preferences_user_category_idx` | yes | orgId, userId, category |

## `portal_contact_prefs`

Each portal person's self-editable contact preferences (0032): the one row a customer, technician or supplier login may change about how the workshop reaches them. Narrowed to `user_id = app_user()` under every portal scope by `r_self` / `r_own` / `r_external`. A customer's phone is not here — it lives on their `customers` row, which is the number the workshop actually calls — so `phone` is used by the other portal personas, whose records carry no phone of their own.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `phone` | varchar(32) | nullable | — | — | — |
| `preferred_language` | varchar(2) | nullable | — | — | — |
| `notify_sms` | boolean | NOT NULL | — | false | — |
| `notify_email` | boolean | NOT NULL | — | false | — |
| `notify_whatsapp` | boolean | NOT NULL | — | false | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `portal_contact_prefs_org_user_idx` | yes | orgId, userId |

## `portal_messages`

A customer <-> workshop message thread (0032), optionally about one of the customer's reviews (`customer_feedback`) or job cards. `customer_id` is stamped from the principal on a customer's message and from the review or job on a staff reply — never read from a request body — and `r_self` narrows every read and write to `customer_id = app_customer()`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `feedback_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `author_kind` | varchar(16) | NOT NULL | — | — | — |
| `author_user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `author_name` | varchar(200) | NOT NULL | — | — | — |
| `body` | text | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `portal_messages_customer_idx` | no | orgId, customerId, createdAt |
| `portal_messages_feedback_idx` | no | orgId, feedbackId |

## `message_deliveries`

One outbound SMS / WhatsApp / email, from reservation to delivery report. Doubles as the per-number rate limiter: the count of rows for a recipient in the last hour is the budget check. The number itself is not stored — `recipient_hash` is a SHA-256 of the normalised address, enough to count and to match a delivery report, and `recipient_masked` is what a human reading the table sees. Not tenant-owned, like `otp_challenges`: a sign-in code goes out before there is a tenant, so the table carries no tenant column at all. A campaign's messages are attributed through `campaign_id`, which is only ever read after the campaign itself was resolved under RLS. **That last sentence is an invariant this table cannot enforce.** With no org_id there is no policy to fall back on, and `scripts/migrate.ts` grants the application role blanket SELECT, so a query keyed on `campaign_id`, `recipient_masked` or `purpose` that has *not* already resolved the campaign under RLS reads every tenant's rows and the database will not object. The campaign lookup is the fence — see `GET /crm/campaigns/:id/deliveries` in `routes/messaging.ts`, which does it in that order on purpose. Note also that a campaign row's tenant *is* known when the row is written (`integrations/messaging.ts` passes the caller's `campaignId`), so the "before there is a tenant" reasoning above covers the sign-in and receipt rows, not these.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `channel` | varchar(12) | NOT NULL | — | — | — |
| `purpose` | varchar(24) | NOT NULL | — | — | — |
| `recipient_hash` | varchar(64) | NOT NULL | — | — | — |
| `recipient_masked` | varchar(64) | NOT NULL | — | — | — |
| `provider` | varchar(24) | NOT NULL | — | — | — |
| `provider_message_id` | varchar(120) | nullable | ref (no constraint) | — | — |
| `status` | varchar(16) | NOT NULL | — | 'queued' | — |
| `campaign_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `error` | text | nullable | — | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `delivered_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `message_deliveries_recipient_idx` | no | recipientHash, createdAt |
| `message_deliveries_provider_msg_idx` | yes | provider, providerMessageId |

## `customer_notifications`

The customer's in-app inbox — separate from the staff `notifications` feed (see `drizzle/0045_customer_app.sql` for why). `r_self` narrows a customer to their own rows. Push is not implemented; the seam is `src/notifications/customer-inbox.ts`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `category` | varchar(16) | NOT NULL | — | 'message' | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `body` | text | NOT NULL | — | — | — |
| `link` | varchar(300) | nullable | — | — | — |
| `read_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `customer_notifications_inbox_idx` | no | orgId, customerId, readAt, createdAt |

## `customer_notification_preferences`

What a customer may be told, and how (MM-08). One row per customer × channel × event; the row is the preference, and its absence means the event's default — which is on for everything except marketing. **Marketing cannot be enabled here without a consent grant.** The `customer_notification_preferences_guard` trigger in `drizzle/0088_customer_notification_preferences.sql` refuses any INSERT or UPDATE that makes a marketing row `enabled` unless the newest `marketing_consent_records` row for that customer and channel is a grant, so the opt-in and its evidence are written in one transaction and neither can exist alone. `r_self` narrows a customer to their own rows.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `channel` | varchar(16) | NOT NULL | — | — | — |
| `event` | varchar(24) | NOT NULL | — | — | — |
| `enabled` | boolean | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `customer_notification_preferences_scope_idx` | yes | orgId, customerId, channel, event |
| `customer_notification_preferences_org_idx` | no | orgId, channel, event, enabled |

## `chat_threads`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `customer_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `subject` | varchar(200) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'open' | — |
| `last_message_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `chat_threads_org_id_key` | yes | orgId, id |
| `chat_threads_org_idx` | no | orgId, status, lastMessageAt |

## `chat_messages`

One chat message. Append-only; the author is the authenticated principal that posted it and the timestamp is the server's.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `thread_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `author_user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `author_name` | varchar(200) | NOT NULL | — | — | — |
| `author_role` | varchar(24) | NOT NULL | — | — | — |
| `body` | text | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `chat_messages_thread_idx` | no | orgId, threadId, createdAt |

## `insurance_policies`

Insurance policies — the cover a customer holds on a vehicle. Money is integer halalas (premium, coverage). Read-only through the generic router; gated on `accounting` (there is no dedicated `insurance` module in the RBAC matrix — see registry.ts).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `policy_number` | varchar(40) | NOT NULL | — | — | — |
| `insurer` | varchar(160) | NOT NULL | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `holder_name` | varchar(200) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `type` | varchar(24) | NOT NULL | — | 'comprehensive' | — |
| `premium_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `coverage_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `start_date` | date | NOT NULL | — | — | — |
| `end_date` | date | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `insurance_policies_org_number_idx` | yes | orgId, policyNumber |
| `insurance_policies_org_idx` | no | orgId, branchId, status |
| `insurance_policies_org_id_key` | yes | orgId, id |

## `insurance_claims`

Insurance claims — a request against a policy, which may relate to a repair. Read-only through the generic router; the lifecycle (submit, approve, reject, pay) is the bespoke router in `routes/insurance-claims.ts`, with approval gated on the ceiling and segregation of duties like the estimate.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `claim_number` | varchar(40) | NOT NULL | — | — | — |
| `policy_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `policy_number` | varchar(40) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | NOT NULL | — | — | presentation string from the design bundle |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `amount_claimed_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `amount_approved_halalas` | bigint | nullable | — | — | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'submitted' | — |
| `incident_date` | date | NOT NULL | — | — | — |
| `description` | text | NOT NULL | — | — | — |
| `submitted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_at` | timestamptz | nullable | — | — | — |
| `paid_at` | timestamptz | nullable | — | — | — |
| `incident_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `incident_type` | varchar(32) | NOT NULL | — | 'collision' | — |
| `fault_status` | varchar(24) | NOT NULL | — | 'unknown' | — |
| `claimant_type` | varchar(24) | NOT NULL | — | 'policyholder' | — |
| `report_source` | varchar(24) | NOT NULL | — | 'manual' | — |
| `report_reference` | varchar(80) | nullable | — | — | — |
| `liability_status` | varchar(24) | NOT NULL | — | 'unknown' | — |
| `coverage_status` | varchar(24) | NOT NULL | — | 'pending' | — |
| `total_loss_flag` | boolean | NOT NULL | — | false | — |
| `customer_contribution_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `next_action` | varchar(240) | nullable | — | — | — |
| `next_update_due` | timestamptz | nullable | — | — | — |
| `closure_notes` | text | nullable | — | — | — |
| `payer_partner_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `najm_number` | varchar(40) | nullable | — | — | — |
| `liability_pct` | integer | nullable | — | — | — |
| `coverage_type` | varchar(24) | nullable | — | — | — |
| `note_to_assessor` | text | nullable | — | — | — |
| `submitted_at` | timestamptz | nullable | — | — | — |
| `review_state` | varchar(24) | NOT NULL | — | 'draft' | — |
| `review_version_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `conditions` | text | nullable | — | — | — |
| `authorization_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `deductible_paid_at` | timestamptz | nullable | — | — | — |
| `deductible_payment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `decided_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `insurance_claims_org_number_idx` | yes | orgId, claimNumber |
| `insurance_claims_policy_idx` | no | orgId, policyId |
| `insurance_claims_org_idx` | no | orgId, branchId, status |
| `insurance_claims_incident_idx` | no | orgId, incidentId |
| `insurance_claims_job_card_idx` | yes | orgId, jobCardId |
| `insurance_claims_org_id_key` | yes | orgId, id |

## `damage_assessments`

An advisory damage draft. Never an estimate; never money totals.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `observations` | jsonb | NOT NULL | — | — | — |
| `draft` | jsonb | NOT NULL | — | — | — |
| `labour_minutes` | integer | NOT NULL | — | 0 | — |
| `status` | varchar(16) | NOT NULL | — | 'advisory' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `damage_assessments_job_idx` | no | orgId, jobCardId |

## `insurance_incidents`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `incident_number` | varchar(40) | NOT NULL | — | — | — |
| `occurred_at` | timestamptz | NOT NULL | — | — | — |
| `location` | varchar(300) | nullable | — | — | — |
| `city` | varchar(120) | nullable | — | — | — |
| `description` | text | NOT NULL | — | — | — |
| `incident_type` | varchar(32) | NOT NULL | — | 'collision' | — |
| `fault_status` | varchar(24) | NOT NULL | — | 'unknown' | — |
| `report_source` | varchar(24) | NOT NULL | — | 'manual' | — |
| `report_reference` | varchar(80) | nullable | — | — | — |
| `report_date` | varchar(40) | nullable | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `insurance_incidents_org_id_key` | yes | orgId, id |
| `insurance_incidents_org_number_idx` | yes | orgId, incidentNumber |
| `insurance_incidents_org_idx` | no | orgId, branchId, occurredAt |

## `insurance_incident_parties`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `incident_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `party_role` | varchar(24) | NOT NULL | — | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | nullable | — | — | presentation string from the design bundle |
| `driver_name` | varchar(200) | nullable | — | — | — |
| `driver_license` | varchar(40) | nullable | — | — | — |
| `claimant_name` | varchar(200) | nullable | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `insurer_name` | varchar(160) | nullable | — | — | — |
| `policy_number` | varchar(40) | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `insurance_incident_parties_incident_idx` | no | orgId, incidentId |

## `insurance_case_events`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `claim_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `incident_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `event_type` | varchar(40) | NOT NULL | — | — | — |
| `summary` | text | NOT NULL | — | — | — |
| `actor_role` | varchar(40) | nullable | — | — | — |
| `actor_label` | varchar(120) | nullable | — | — | presentation string from the design bundle |
| `source` | varchar(24) | NOT NULL | — | 'system' | — |
| `external_ref` | varchar(120) | nullable | — | — | — |
| `data` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `insurance_case_events_claim_idx` | no | orgId, claimId, createdAt |
| `insurance_case_events_incident_idx` | no | orgId, incidentId, createdAt |

## `insurance_repair_authorizations`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `authorization_number` | varchar(40) | NOT NULL | — | — | — |
| `claim_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `authorized_repairer` | varchar(200) | nullable | — | — | — |
| `scope_summary` | text | NOT NULL | — | — | — |
| `authorized_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `customer_contribution_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `status` | varchar(24) | NOT NULL | — | 'authorized' | — |
| `authorized_at` | timestamptz | NOT NULL | — | — | — |
| `expires_at` | timestamptz | nullable | — | — | — |
| `source` | varchar(24) | NOT NULL | — | 'insurer' | — |
| `external_ref` | varchar(120) | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `insurance_repair_auth_org_number_idx` | yes | orgId, authorizationNumber |
| `insurance_repair_auth_claim_idx` | no | orgId, claimId |

## `insurance_claim_supplements`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `supplement_number` | varchar(40) | NOT NULL | — | — | — |
| `claim_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `authorization_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `description` | text | NOT NULL | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `status` | varchar(24) | NOT NULL | — | 'submitted' | — |
| `insurer_response` | varchar(24) | nullable | — | — | — |
| `responded_at` | timestamptz | nullable | — | — | — |
| `responded_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `response_notes` | text | nullable | — | — | — |
| `evidence_refs` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `insurance_claim_suppl_org_number_idx` | yes | orgId, supplementNumber |
| `insurance_claim_suppl_claim_idx` | no | orgId, claimId |

## `insurance_providers`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(60) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `category` | varchar(40) | NOT NULL | — | — | — |
| `delivery_mode` | varchar(16) | NOT NULL | — | 'MANUAL' | — |
| `readiness` | varchar(16) | NOT NULL | — | 'UNVERIFIED' | — |
| `capabilities` | text | NOT NULL | — | — | — |
| `official_url` | varchar(400) | nullable | — | — | — |
| `evidence_date` | varchar(40) | nullable | — | — | — |
| `eligibility` | text | nullable | — | — | — |
| `documentation` | text | nullable | — | — | — |
| `fees` | text | nullable | — | — | — |
| `data_permissions` | text | nullable | — | — | — |
| `sandbox` | text | nullable | — | — | — |
| `owner` | varchar(120) | nullable | — | — | — |
| `activation_blocker` | text | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `insurance_providers_org_code_idx` | yes | orgId, code |

## `repair_cases`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `case_number` | varchar(40) | NOT NULL | — | — | — |
| `stage` | varchar(16) | NOT NULL | — | 'intake' | — |
| `outcome` | varchar(16) | nullable | — | — | — |
| `insurer_name` | varchar(160) | NOT NULL | — | — | — |
| `insurer_name_ar` | varchar(160) | nullable | — | — | — |
| `insurer_provider_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `policy_no` | varchar(24) | NOT NULL | — | — | — |
| `claim_ref` | varchar(24) | NOT NULL | — | — | — |
| `najm_ref` | varchar(16) | nullable | — | — | — |
| `loss_date` | date | NOT NULL | — | — | — |
| `vehicle_make` | varchar(80) | NOT NULL | — | — | — |
| `vehicle_year` | integer | NOT NULL | — | — | — |
| `vehicle_plate` | varchar(16) | NOT NULL | — | — | — |
| `vehicle_vin` | varchar(17) | NOT NULL | — | — | — |
| `policy_vin` | varchar(17) | NOT NULL | — | — | — |
| `policy_plate` | varchar(16) | NOT NULL | — | — | — |
| `holder_name` | varchar(200) | NOT NULL | — | — | — |
| `holder_id_last4` | varchar(4) | NOT NULL | — | — | — |
| `holder_phone` | varchar(24) | NOT NULL | — | — | — |
| `deductible_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `estimate_rev` | integer | NOT NULL | — | 1 | — |
| `amendment_note` | text | nullable | — | — | — |
| `holder_verified_at` | timestamptz | nullable | — | — | — |
| `otp_challenge_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `otp_verified_at` | timestamptz | nullable | — | — | — |
| `consent_share_at` | timestamptz | nullable | — | — | — |
| `consent_share_by` | varchar(200) | nullable | — | — | — |
| `consent_use_at` | timestamptz | nullable | — | — | — |
| `consent_use_by` | varchar(200) | nullable | — | — | — |
| `submitted_at` | timestamptz | nullable | — | — | — |
| `submitted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_halalas` | bigint | nullable | — | — | money — integer halalas |
| `authorization_no` | varchar(40) | nullable | — | — | — |
| `decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `repair_started_at` | timestamptz | nullable | — | — | — |
| `parts_invoice_ref` | varchar(120) | nullable | — | — | — |
| `signoff_at` | timestamptz | nullable | — | — | — |
| `signoff_by` | varchar(200) | nullable | — | — | — |
| `signoff_challenge_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `insurer_invoice_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_invoice_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `insurer_paid_at` | timestamptz | nullable | — | — | — |
| `deductible_paid_at` | timestamptz | nullable | — | — | — |
| `closed_at` | timestamptz | nullable | — | — | — |
| `claim_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `policy_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `incident_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `repair_cases_org_number_idx` | yes | orgId, caseNumber |
| `repair_cases_org_id_key` | yes | orgId, id |
| `repair_cases_org_claim_ref_open_idx` | yes | orgId, insurerName, claimRef |
| `repair_cases_org_idx` | no | orgId, branchId, stage |
| `repair_cases_insurer_invoice_idx` | yes | insurerInvoiceId |
| `repair_cases_customer_invoice_idx` | yes | customerInvoiceId |

## `repair_case_lines`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `case_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `line_no` | integer | NOT NULL | — | — | — |
| `description` | varchar(200) | NOT NULL | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `qty` | numeric | NOT NULL | — | — | — |
| `unit_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `amount_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |

| Index | Unique | Columns |
| --- | --- | --- |
| `repair_case_lines_case_idx` | no | orgId, caseId |

## `repair_case_photos`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `case_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `phase` | varchar(16) | NOT NULL | — | — | — |
| `caption` | varchar(200) | nullable | — | — | — |
| `storage_key` | varchar(255) | NOT NULL | — | — | — |
| `mime_type` | varchar(100) | NOT NULL | — | — | — |
| `size_bytes` | integer | NOT NULL | — | — | — |
| `uploaded_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `repair_case_photos_case_idx` | no | orgId, caseId, phase |

## `repair_case_decisions`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `case_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `decision_type` | varchar(16) | NOT NULL | — | — | — |
| `amount_halalas` | bigint | nullable | — | — | money — integer halalas |
| `authorization_no` | varchar(40) | nullable | — | — | — |
| `note` | text | nullable | — | — | — |
| `decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `rev` | integer | NOT NULL | — | 1 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `repair_case_decisions_case_idx` | no | orgId, caseId, createdAt |

## `insurance_claim_decisions`

Every insurer decision on a claim (I2): who, which action, the totals it stood for. Append-only.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `claim_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `version_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `action` | varchar(24) | NOT NULL | — | — | — |
| `decided_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `reason` | varchar(1000) | nullable | — | — | — |
| `conditions` | text | nullable | — | — | — |
| `approved_total_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `insurer_pays_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `deductible_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `authorization_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `insurance_claim_decisions_claim_idx` | no | orgId, claimId |

## `insurance_remittances`

An insurer remittance advice (I3), RMT-YYYY-NNNN, recorded as one billing payment and allocated through billing. Append-only.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `insurer_partner_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `received_on` | date | NOT NULL | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `reference` | varchar(60) | NOT NULL | — | — | — |
| `payment_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `insurance_remittances_org_code_idx` | yes | orgId, code |
| `insurance_remittances_insurer_idx` | no | orgId, insurerPartnerId |

## `tow_providers`

Towing — partner tow operators.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `phone` | varchar(24) | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `tow_providers_org_idx` | no | orgId, branchId, status |

## `tow_trucks`

Towing — a provider's trucks. Plate unique per tenant among live rows.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `provider_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `plate` | varchar(16) | NOT NULL | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | 'flatbed' | — |
| `status` | varchar(16) | NOT NULL | — | 'available' | — |
| `driver_name` | varchar(200) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `tow_trucks_provider_idx` | no | orgId, providerId |
| `tow_trucks_org_plate_idx` | yes | orgId, plate |

## `tow_requests`

Towing — a recovery job from a pickup to a drop location. Coordinates are integer micro-degrees, paired or absent (CHECK). The status timestamps are stamped by `WRITERS.towRequests` on the transition that sets them.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `vehicle_label` | varchar(160) | nullable | — | — | presentation string from the design bundle |
| `contact_name` | varchar(200) | nullable | — | — | — |
| `contact_phone` | varchar(24) | nullable | — | — | — |
| `pickup_location` | varchar(300) | NOT NULL | — | — | — |
| `pickup_lat_micro` | integer | nullable | — | — | — |
| `pickup_lng_micro` | integer | nullable | — | — | — |
| `drop_location` | varchar(300) | NOT NULL | — | — | — |
| `drop_lat_micro` | integer | nullable | — | — | — |
| `drop_lng_micro` | integer | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'requested' | — |
| `provider_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `truck_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `fee_halalas` | bigint | nullable | — | — | money — integer halalas |
| `requested_at` | timestamptz | NOT NULL | — | now() | — |
| `eta_at` | timestamptz | nullable | — | — | — |
| `dispatched_at` | timestamptz | nullable | — | — | — |
| `arrived_at` | timestamptz | nullable | — | — | — |
| `completed_at` | timestamptz | nullable | — | — | — |
| `cancelled_at` | timestamptz | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `tow_requests_org_code_idx` | yes | orgId, code |
| `tow_requests_org_idx` | no | orgId, branchId, status |

## `compliance_obligations`

Compliance obligations (BLK-013 wave 2) — the register behind Compliance Management: a duty, who imposes it, who owns it, and when it falls due. `overdue` is not a column and not a status: it is derived on read from `due_date`, so it cannot be set or go stale. `met_at` comes from the transition into `met` (`COMPLIANCE_OBLIGATION_TRANSITIONS`), never from the request. Gated on `compliance`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `regulator` | varchar(120) | NOT NULL | — | — | — |
| `reference` | varchar(120) | nullable | — | — | — |
| `category` | varchar(24) | NOT NULL | — | 'other' | — |
| `owner_name` | varchar(200) | nullable | — | — | — |
| `due_date` | date | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'open' | — |
| `met_at` | timestamptz | nullable | — | — | — |
| `evidence_note` | text | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `compliance_obligations_org_code_idx` | yes | orgId, code |
| `compliance_obligations_org_idx` | no | orgId, branchId, status, dueDate |

## `quality_nonconformities`

Nonconformities and their corrective actions (CAPA) — ISO Quality Management's register. `raised_by_name` is the signed-in user's, and `verified_at`/`verified_by`/`closed_at` come from the transitions in `NONCONFORMITY_TRANSITIONS`, never from the request. `job_card_id` is resolved server-side from the job code a person types, so a link always names one of this tenant's job cards. Gated on `quality`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `description` | text | nullable | — | — | — |
| `severity` | varchar(16) | NOT NULL | — | 'minor' | — |
| `source` | varchar(24) | NOT NULL | — | 'other' | — |
| `job_card_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `job_card_code` | varchar(32) | nullable | — | — | — |
| `root_cause` | text | nullable | — | — | — |
| `corrective_action` | text | nullable | — | — | — |
| `action_due_date` | date | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'raised' | — |
| `raised_by_name` | varchar(200) | nullable | — | — | — |
| `verified_at` | timestamptz | nullable | — | — | — |
| `verified_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `closed_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `quality_nonconformities_org_code_idx` | yes | orgId, code |
| `quality_nonconformities_org_idx` | no | orgId, branchId, status |

## `waste_disposals`

Waste consignments — Environmental Compliance's register: what went, how much of it in which unit, who took it and under which manifest. Quantities are whole numbers of a named unit and are only ever summed within the same unit. `cost_halalas` is money. `confirmed_at` comes from the transition into `confirmed`, which the writer only allows once a manifest reference is recorded. Gated on `compliance`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `waste_type` | varchar(24) | NOT NULL | — | — | — |
| `quantity` | integer | NOT NULL | — | — | — |
| `unit` | varchar(8) | NOT NULL | — | — | — |
| `method` | varchar(16) | NOT NULL | — | — | — |
| `carrier_name` | varchar(200) | NOT NULL | — | — | — |
| `carrier_licence` | varchar(120) | nullable | — | — | — |
| `manifest_ref` | varchar(120) | nullable | — | — | — |
| `collected_on` | date | nullable | — | — | — |
| `cost_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `status` | varchar(24) | NOT NULL | — | 'pending_collection' | — |
| `confirmed_at` | timestamptz | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `waste_disposals_org_code_idx` | yes | orgId, code |
| `waste_disposals_org_idx` | no | orgId, branchId, status, collectedOn |

## `safety_incidents`

Workplace safety incidents — Safety Incidents' log. Branch-scoped by `r_branch`: a row takes the reporter's branch from the access token, and a branch manager sees only their own branch's incidents. `occurred_at` is recorded (a report is often filed after the fact); `reported_by_name` and `closed_at` are derived. Gated on `safety`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `occurred_at` | timestamptz | NOT NULL | — | — | — |
| `location` | varchar(200) | nullable | — | — | — |
| `severity` | varchar(16) | NOT NULL | — | — | — |
| `injury` | boolean | NOT NULL | — | false | — |
| `description` | text | NOT NULL | — | — | — |
| `immediate_action` | text | nullable | — | — | — |
| `root_cause` | text | nullable | — | — | — |
| `corrective_actions` | text | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'reported' | — |
| `reported_by_name` | varchar(200) | nullable | — | — | — |
| `closed_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `safety_incidents_org_code_idx` | yes | orgId, code |
| `safety_incidents_org_idx` | no | orgId, branchId, status, occurredAt |

## `calibration_equipment`

Equipment that must be calibrated — Equipment Calibration's register. `interval_days` is a recorded property of the tool, entered by a person; null means nobody has recorded one, and the tool's next due date is then reported as unknown rather than assumed. There is no next-due, last- calibrated or overdue column: all three are derived from `calibration_records` on read. Gated on `quality`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `category` | varchar(32) | NOT NULL | — | 'other' | — |
| `serial_number` | varchar(120) | nullable | — | — | — |
| `manufacturer` | varchar(120) | nullable | — | — | — |
| `location` | varchar(200) | nullable | — | — | — |
| `interval_days` | integer | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `calibration_equipment_org_code_idx` | yes | orgId, code |
| `calibration_equipment_org_idx` | no | orgId, branchId, status |

## `calibration_records`

One calibration of one tool on one day. The tool reference is composite in `drizzle/0033` — `(org_id, equipment_id)` → `calibration_equipment (org_id, id)` — so it is same-tenant by construction. `equipment_code` is read from the tool, never posted. Gated on `quality`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `equipment_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `equipment_code` | varchar(32) | NOT NULL | — | — | — |
| `calibrated_on` | date | NOT NULL | — | — | — |
| `performed_by` | varchar(200) | NOT NULL | — | — | — |
| `certificate_ref` | varchar(120) | nullable | — | — | — |
| `result` | varchar(16) | NOT NULL | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `calibration_records_equipment_idx` | no | orgId, equipmentId, calibratedOn |

## `obd_devices`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `bay` | varchar(32) | nullable | — | — | — |
| `vehicle_label` | varchar(160) | nullable | — | — | presentation string from the design bundle |
| `plate` | varchar(16) | nullable | — | — | — |
| `status` | varchar(24) | NOT NULL | — | — | — |
| `vin` | varchar(40) | nullable | — | — | — |
| `rpm` | integer | nullable | — | — | — |
| `coolant` | integer | nullable | — | — | — |
| `voltage` | double precision | nullable | — | — | — |
| `load` | integer | nullable | — | — | — |
| `dtc_count` | integer | NOT NULL | — | 0 | — |

## `obd_dtc_readings`

Per-device DTC readings (F-029). The device↔dtc link a re-scan or a clear-codes command records: which trouble codes a specific OBD device read, when, and whether the reading was a mock rather than a live scan. Real persisted data — the *command* is the external part, but the reading it produced is booked here so a diagnostic report can show a device's history even while the live bridge is an EXTERNAL_DEPENDENCY.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `device_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `device_code` | varchar(32) | nullable | — | — | — |
| `dtc_code` | varchar(16) | NOT NULL | — | — | — |
| `description` | varchar(300) | nullable | — | — | — |
| `severity` | varchar(16) | nullable | — | — | — |
| `source` | varchar(16) | NOT NULL | — | — | — |
| `cleared` | boolean | NOT NULL | — | false | — |
| `read_at` | timestamptz | NOT NULL | — | now() | — |
| `mock` | boolean | NOT NULL | — | false | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `obd_dtc_readings_device_idx` | no | orgId, deviceId |

## `dtc_codes`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `description_ar` | varchar(300) | nullable | — | — | — |
| `severity` | varchar(16) | NOT NULL | — | — | — |
| `system` | varchar(64) | nullable | — | — | — |
| `freeze_frame` | boolean | NOT NULL | — | false | — |

## `oem_tools`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `brand` | varchar(120) | NOT NULL | — | — | — |
| `tool` | varchar(120) | NOT NULL | — | — | — |
| `status` | varchar(24) | NOT NULL | — | — | — |
| `vehicle_count` | integer | NOT NULL | — | 0 | — |
| `protocol` | varchar(120) | nullable | — | — | — |
| `licence` | varchar(64) | nullable | — | — | — |
| `expires_on` | date | nullable | — | — | — |
| `expires_label` | varchar(32) | nullable | — | — | presentation string from the design bundle |
| `seats` | integer | nullable | — | — | — |
| `seats_in_use` | integer | nullable | — | — | — |
| `annual_cost_halalas` | bigint | nullable | — | — | money — integer halalas |
| `subscription_status` | varchar(16) | nullable | — | — | — |

## `kb_procedures`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(32) | NOT NULL | — | — | — |
| `title` | varchar(300) | NOT NULL | — | — | — |
| `title_ar` | varchar(300) | nullable | — | — | — |
| `category` | varchar(64) | nullable | — | — | — |
| `make` | varchar(160) | nullable | — | — | — |
| `mins` | integer | nullable | — | — | — |
| `torque` | text | nullable | — | — | — |
| `torque_ar` | text | nullable | — | — | — |
| `steps` | integer | nullable | — | — | — |
| `views` | integer | nullable | — | — | — |
| `tsb` | boolean | NOT NULL | — | false | — |
| `media` | varchar(64) | nullable | — | — | — |
| `step_items` | jsonb | NOT NULL | — | [] | — |
| `warning` | text | nullable | — | — | — |
| `warning_ar` | text | nullable | — | — | — |
| `value_rows` | jsonb | NOT NULL | — | [] | — |
| `tools` | text | nullable | — | — | — |
| `tools_ar` | text | nullable | — | — | — |
| `part_number` | varchar(64) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `kb_procedures_org_id_id_idx` | yes | orgId, id |

## `job_guide_steps`

A step of a repair guide ticked on a job card (0214), in the words it had. `created_by` ticked it; taking it back sets `deleted_at`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `job_card_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `procedure_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `step_key` | varchar(26) | NOT NULL | — | — | — |
| `step_text` | text | NOT NULL | — | — | — |
| `step_text_ar` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_guide_steps_live_idx` | yes | orgId, jobCardId, procedureId, stepKey |
| `job_guide_steps_procedure_idx` | no | orgId, procedureId, createdAt |

## `diag_stages`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `stage_key` | varchar(40) | NOT NULL | — | — | — |
| `role` | varchar(32) | nullable | — | — | — |
| `label` | varchar(160) | NOT NULL | — | — | — |
| `label_ar` | varchar(160) | nullable | — | — | — |
| `owner_name` | varchar(200) | nullable | — | — | — |
| `owner_name_ar` | varchar(200) | nullable | — | — | — |
| `at_label` | varchar(64) | nullable | — | — | presentation string from the design bundle |
| `action` | varchar(160) | nullable | — | — | — |
| `action_ar` | varchar(160) | nullable | — | — | — |
| `adds` | text | nullable | — | — | — |
| `adds_ar` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `diag_stages_job_card_idx` | no | orgId, jobCardId |

## `diag_findings`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `dtc` | varchar(16) | nullable | — | — | — |
| `finding` | varchar(300) | NOT NULL | — | — | — |
| `finding_ar` | varchar(300) | nullable | — | — | — |
| `system` | varchar(64) | nullable | — | — | — |
| `system_ar` | varchar(64) | nullable | — | — | — |
| `severity` | varchar(16) | nullable | — | — | — |
| `evidence` | varchar(32) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `diag_findings_job_card_idx` | no | orgId, jobCardId |

## `diag_parts`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `part_sku` | varchar(64) | NOT NULL | — | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `description_ar` | varchar(300) | nullable | — | — | — |
| `qty` | double precision | NOT NULL | — | 1 | — |
| `price_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `stock` | varchar(16) | nullable | — | — | — |
| `eta` | varchar(32) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `diag_parts_job_card_idx` | no | orgId, jobCardId |

## `diag_labour`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `task` | varchar(300) | NOT NULL | — | — | — |
| `task_ar` | varchar(300) | nullable | — | — | — |
| `hours` | double precision | NOT NULL | — | 0 | — |
| `rate_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |

| Index | Unique | Columns |
| --- | --- | --- |
| `diag_labour_job_card_idx` | no | orgId, jobCardId |

## `diag_copies`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `recipient` | varchar(120) | NOT NULL | — | — | — |
| `recipient_ar` | varchar(120) | nullable | — | — | — |
| `icon` | varchar(64) | nullable | — | — | — |
| `at_label` | varchar(64) | nullable | — | — | presentation string from the design bundle |
| `state` | varchar(24) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `diag_copies_job_card_idx` | no | orgId, jobCardId |

## `ai_agents`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(160) | NOT NULL | — | — | — |
| `role` | varchar(120) | nullable | — | — | — |
| `model` | varchar(120) | nullable | — | — | — |
| `status` | varchar(24) | NOT NULL | — | — | — |
| `tasks` | integer | NOT NULL | — | 0 | — |
| `success_rate_label` | varchar(16) | nullable | — | — | presentation string from the design bundle |
| `icon` | varchar(64) | nullable | — | — | — |

## `conversations`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `title` | varchar(300) | NOT NULL | — | — | — |
| `user_name` | varchar(200) | nullable | — | — | — |
| `message_count` | integer | NOT NULL | — | 0 | — |
| `conversation_date` | date | nullable | — | — | — |
| `tokens_label` | varchar(24) | nullable | — | — | presentation string from the design bundle |

## `ai_org_settings`

Per-org AI switch. Default OFF; enabling requires the PDPL consent columns (a CHECK refuses `enabled` without them).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `enabled` | boolean | NOT NULL | — | false | — |
| `pdpl_opt_in` | boolean | NOT NULL | — | false | — |
| `consent_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `consent_at` | timestamptz | nullable | — | — | — |
| `sub_processor` | varchar(120) | nullable | — | — | — |
| `sub_processor_region` | varchar(64) | nullable | — | — | — |
| `model` | varchar(64) | NOT NULL | — | — | — |
| `monthly_token_budget` | integer | NOT NULL | — | 200000 | — |
| `automation_enabled` | boolean | NOT NULL | — | false | — |
| `tokens_period` | varchar(7) | nullable | — | — | — |
| `tokens_used` | bigint | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `ai_org_settings_org_idx` | yes | orgId |

## `ai_prompt_templates`

Org-authored prompt templates. Immutable: an edit is a new version row.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `template_key` | varchar(64) | NOT NULL | — | — | — |
| `locale` | varchar(2) | NOT NULL | — | — | — |
| `template_version` | integer | NOT NULL | — | — | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `body` | text | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `ai_prompt_templates_org_key_locale_version_idx` | yes | orgId, templateKey, locale, templateVersion |

## `ai_threads`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `locale` | varchar(2) | NOT NULL | — | 'en' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `ai_threads_user_idx` | no | orgId, userId, updatedAt |

## `ai_messages`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `thread_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `role` | varchar(16) | NOT NULL | — | — | — |
| `content` | text | NOT NULL | — | — | — |
| `output_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `ai_messages_thread_idx` | no | orgId, threadId, createdAt |

## `ai_outputs`

Every model output. Append-only at the policy level.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `surface` | varchar(24) | NOT NULL | — | — | — |
| `subject_ref` | varchar(64) | nullable | — | — | — |
| `template_id` | varchar(96) | NOT NULL | ref (no constraint) | — | — |
| `model` | varchar(64) | NOT NULL | — | — | — |
| `locale` | varchar(2) | NOT NULL | — | — | — |
| `content` | text | NOT NULL | — | — | — |
| `stop_reason` | varchar(24) | nullable | — | — | — |
| `input_tokens` | integer | NOT NULL | — | 0 | — |
| `output_tokens` | integer | NOT NULL | — | 0 | — |
| `ai_generated` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `ai_outputs_org_created_idx` | no | orgId, createdAt |

## `ai_pending_actions`

A write the assistant drafted and a human has not yet decided on.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `thread_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `tool` | varchar(64) | NOT NULL | — | — | — |
| `method` | varchar(8) | NOT NULL | — | — | — |
| `path` | varchar(300) | NOT NULL | — | — | — |
| `body` | jsonb | NOT NULL | — | — | — |
| `summary` | text | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `result_status` | integer | nullable | — | — | — |
| `result_ref` | varchar(64) | nullable | — | — | — |
| `decided_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `ai_pending_actions_thread_idx` | no | orgId, threadId |

## `automation_rules`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `event` | varchar(48) | NOT NULL | — | — | — |
| `conditions` | jsonb | NOT NULL | — | sql`'[]'::jsonb` | — |
| `action` | varchar(16) | NOT NULL | — | — | — |
| `action_params` | jsonb | NOT NULL | — | sql`'{}'::jsonb` | — |
| `enabled` | boolean | NOT NULL | — | false | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `automation_rules_event_idx` | no | orgId, event, enabled |

## `automation_events`

The automation outbox (0178): one durable row per triggering write, committed before the response that acknowledges the write, and drained by a recoverable worker. `claimedUntil` is the lease that lets two API replicas claim disjoint events and lets a crashed claim expire on its own.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `event` | varchar(48) | NOT NULL | — | — | — |
| `subject_id` | varchar(64) | NOT NULL | ref (no constraint) | — | — |
| `status` | varchar(12) | NOT NULL | — | 'pending' | — |
| `attempts` | integer | NOT NULL | — | 0 | — |
| `claimed_until` | timestamptz | nullable | — | — | — |
| `last_error` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `automation_events_due_idx` | no | status, createdAt |
| `automation_events_org_created_idx` | no | orgId, createdAt |

## `automation_runs`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `rule_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `event` | varchar(48) | NOT NULL | — | — | — |
| `subject_ref` | varchar(64) | nullable | — | — | — |
| `action` | varchar(16) | NOT NULL | — | — | — |
| `outcome` | varchar(16) | NOT NULL | — | — | — |
| `detail` | text | nullable | — | — | — |
| `event_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `automation_runs_org_created_idx` | no | orgId, createdAt |
| `automation_runs_event_rule_idx` | yes | eventId, ruleId |

## `workflow_builder`

Workflow Builder — visual workflow designer definitions. One row per workflow (Job Card Lifecycle, Invoice Approval, etc.).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `description` | text | nullable | — | — | — |
| `steps` | jsonb | NOT NULL | — | sql`'[]'::jsonb` | — |
| `status` | varchar(32) | NOT NULL | — | 'draft' | — |
| `applies_to` | varchar(32) | nullable | — | — | — |
| `run_count` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `workflow_builder_org_id_key` | yes | orgId, id |
| `workflow_builder_org_idx` | no | orgId, branchId |

## `workflow_runs`

One subject walking one definition's steps in order (V5-09, `drizzle/0124`). `stepsSnapshot` is the chain as it stood when the run started. Editing or archiving the definition afterwards must not rewrite what a half-decided run is walking, nor what a settled one says happened — without the snapshot, inserting a step mid-run would silently un-approve a requisition that had already cleared the chain. `amountHalalas` is likewise the subject's amount as it stood at the start: it is what each step's approval ceiling is checked against, so the figure that authority was judged on has to be the figure the record keeps. `currentStep` indexes `stepsSnapshot` while the run is `running`, and equals `stepCount` once every step has been decided.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `workflow_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `subject_kind` | varchar(32) | NOT NULL | — | — | — |
| `subject_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `subject_reference` | varchar(64) | NOT NULL | — | — | — |
| `steps_snapshot` | jsonb | NOT NULL | — | — | — |
| `step_count` | integer | NOT NULL | — | — | — |
| `current_step` | integer | NOT NULL | — | 0 | — |
| `status` | varchar(16) | NOT NULL | — | 'running' | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `started_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `started_at` | timestamptz | NOT NULL | — | now() | — |
| `settled_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `workflow_runs_org_id_key` | yes | orgId, id |
| `workflow_runs_org_idx` | no | orgId, branchId, status |
| `workflow_runs_subject_idx` | no | orgId, subjectKind, subjectId |

## `workflow_run_steps`

One row per step of a run, all written when the run starts, so the whole chain — decided and not yet decided — is visible from the first moment. A decision fills in `decision`, `decidedBy` and `decidedAt`; it never inserts or removes a row, so the record of what the chain was cannot drift from the record of what was decided. `skipped` is what the steps after a rejection become: decided by the run ending rather than by a person, so they carry a time and no decider.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `run_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `step_index` | integer | NOT NULL | — | — | — |
| `step_key` | varchar(40) | NOT NULL | — | — | — |
| `step_title` | varchar(200) | NOT NULL | — | — | — |
| `approver_role` | varchar(32) | NOT NULL | — | — | — |
| `decision` | varchar(16) | NOT NULL | — | 'pending' | — |
| `decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `decided_at` | timestamptz | nullable | — | — | — |
| `reason` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `workflow_run_steps_run_index_idx` | yes | runId, stepIndex |
| `workflow_run_steps_org_idx` | no | orgId, branchId |

## `workflow_definitions`

Workflow Builder canvas documents (D-26, MVP-14/BLK-013). Distinct from `workflow_builder` on purpose. That table holds the runnable approval chains the runner walks (`steps` pinned by `workflowSteps`, one `active` per subject kind, not deletable because runs reference them). This one is the screen's save-anything store: `definition` is whatever the canvas drew, stored and returned exactly as sent — the survives-reload contract `tests/workflow-definitions.test.ts` pins. Nothing executes a row of this table, so it is freely deletable and its `status` is a label (`Draft`/`Active`/`Archived`), not a lifecycle the runner reads.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `description` | text | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'Draft' | — |
| `definition` | jsonb | NOT NULL | — | {} | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `workflow_definitions_org_idx` | no | orgId, branchId |

## `document_templates`

Document and message templates (Templates screen). Org-owned — written with `branch_id` null so every branch reads the same wording. Placeholders are checked against the per-kind allowlist in `@salis/contract` on every write.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(120) | NOT NULL | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `locale` | varchar(2) | NOT NULL | — | — | — |
| `subject` | varchar(200) | nullable | — | — | — |
| `body` | text | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `document_templates_org_kind_locale_name_idx` | yes | orgId, kind, locale, name |
| `document_templates_org_idx` | no | orgId, kind, status |

## `documents`

Uploaded documents (Document Management). The bytes live on disk through `storage/documents.ts`; this row is the metadata and the only way to them. `storage_key` is never presented to a client.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `category` | varchar(24) | NOT NULL | — | 'other' | — |
| `entity_type` | varchar(16) | nullable | — | — | — |
| `entity_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `file_name` | varchar(255) | NOT NULL | — | — | — |
| `mime_type` | varchar(100) | NOT NULL | — | — | — |
| `size_bytes` | integer | NOT NULL | — | — | — |
| `sha256` | varchar(64) | NOT NULL | — | — | — |
| `storage_key` | varchar(200) | NOT NULL | — | — | — |
| `uploaded_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `documents_org_idx` | no | orgId, branchId, category |
| `documents_entity_idx` | no | orgId, entityType, entityId |

## `brand_profiles`

One brand per organization. Tenant colours here are for documents only — the app UI keeps the SALIS blue and orange tokens.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name_ar` | varchar(200) | NOT NULL | — | — | — |
| `name_en` | varchar(200) | NOT NULL | — | — | — |
| `tagline_ar` | varchar(200) | nullable | — | — | — |
| `tagline_en` | varchar(200) | nullable | — | — | — |
| `primary_colour` | varchar(7) | NOT NULL | — | — | — |
| `accent_colour` | varchar(7) | NOT NULL | — | — | — |
| `text_colour` | varchar(7) | NOT NULL | — | — | — |
| `font_family` | varchar(8) | NOT NULL | — | 'sans' | — |
| `base_font_pt` | integer | NOT NULL | — | 10 | — |
| `paper` | varchar(2) | NOT NULL | — | 'a4' | — |
| `header_align` | varchar(6) | NOT NULL | — | 'start' | — |
| `logo_document_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `stamp_document_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `signature_document_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `letterhead_document_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `signatory_name_ar` | varchar(120) | nullable | — | — | — |
| `signatory_name_en` | varchar(120) | nullable | — | — | — |
| `signatory_title_ar` | varchar(120) | nullable | — | — | — |
| `signatory_title_en` | varchar(120) | nullable | — | — | — |
| `footer_note_ar` | varchar(400) | nullable | — | — | — |
| `footer_note_en` | varchar(400) | nullable | — | — | — |
| `layouts` | jsonb | NOT NULL | — | sql`'{}'::jsonb` | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `brand_profiles_org_idx` | yes | orgId |

## `brand_branch_details`

The address, phone, e-mail and hours the optional branch-details block prints for one branch (`branch_id` is that branch, never null).

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `address_ar` | varchar(300) | nullable | — | — | — |
| `address_en` | varchar(300) | nullable | — | — | — |
| `phone` | varchar(32) | nullable | — | — | — |
| `email` | varchar(254) | nullable | — | — | — |
| `hours_ar` | varchar(200) | nullable | — | — | — |
| `hours_en` | varchar(200) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `brand_branch_details_branch_idx` | yes | orgId, branchId |

## `branded_documents`

The archive: the finished document as it was drawn, with its hash and the brand version used. Append-only — the database refuses UPDATE, DELETE and TRUNCATE.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `kind` | varchar(8) | NOT NULL | — | — | — |
| `locale` | varchar(2) | NOT NULL | — | — | — |
| `record_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `record_code` | varchar(32) | NOT NULL | — | — | — |
| `template_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `title` | varchar(200) | NOT NULL | — | — | — |
| `html` | text | NOT NULL | — | — | — |
| `sha256` | varchar(64) | NOT NULL | — | — | — |
| `size_bytes` | integer | NOT NULL | — | — | — |
| `brand_version` | integer | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `branded_documents_record_idx` | no | orgId, kind, recordId, createdAt |

## `franchise_units`

Franchise units (Franchise Management). `branch_id` is the franchised branch itself — never null here — so `r_branch` narrows a branch manager to their own unit, and the royalty base is that branch's own invoices.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `code` | varchar(16) | NOT NULL | — | — | — |
| `franchisee_name` | varchar(200) | NOT NULL | — | — | — |
| `franchisee_contact` | varchar(200) | nullable | — | — | — |
| `agreement_start` | date | NOT NULL | — | — | — |
| `agreement_end` | date | nullable | — | — | — |
| `royalty_rate_bps` | integer | NOT NULL | — | 0 | — |
| `fee_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'prospect' | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `franchise_units_org_code_idx` | yes | orgId, code |
| `franchise_units_org_branch_idx` | yes | orgId, branchId |

## `garage_applications`

The organization's business registration — its legal identity (V5-01, 0103). 0000 created this as a pre-workspace intake form and nothing ever read it. 0103 keeps those columns and makes the table the **registration record**: one live row per organization (`garage_applications_org_key`), holding what the organization submitted about itself. **Claim here, record on `organizations`.** `legalName`, `crNumber` and `vatNumber` on this row are what was *submitted*; `organizations.name`, `.crNumber` and `.vatNumber` are what the product acts on — the invoice path reads them and refuses to issue without the VAT number. The route copies a claim across only when an operator verifies the state that covers it (`legal_registration` for the CR number, `tax` for the VAT number) — the trading name is never touched, because `organizations.name` is what the business trades under and verifying a registration must not rename a tenant. So the direction of travel is one way and "which is authoritative" has an answer. `orgId` is nullable for the pre-workspace rows 0000 allowed; a registration submitted from a workspace always carries one, and 0103's CHECK requires such a row to name its entity type and the moment it was submitted.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | nullable | FK → organizations | — | — |
| `kind` | varchar(16) | NOT NULL | — | 'garage' | — |
| `legal_name` | varchar(200) | NOT NULL | — | — | — |
| `legal_name_ar` | varchar(200) | nullable | — | — | — |
| `legal_entity_type` | varchar(32) | nullable | — | — | — |
| `cr_number` | varchar(20) | nullable | — | — | — |
| `cr_standing` | varchar(16) | nullable | — | — | — |
| `cr_issued_on` | date | nullable | — | — | — |
| `cr_expires_on` | date | nullable | — | — | — |
| `vat_required` | boolean | NOT NULL | — | false | — |
| `vat_number` | varchar(20) | nullable | — | — | — |
| `contact_name` | varchar(200) | NOT NULL | — | — | — |
| `phone` | varchar(32) | NOT NULL | — | — | — |
| `email` | varchar(254) | NOT NULL | — | — | — |
| `city` | varchar(120) | nullable | — | — | — |
| `addr_building_number` | varchar(4) | nullable | — | — | — |
| `addr_street` | varchar(120) | nullable | — | — | — |
| `addr_secondary_number` | varchar(4) | nullable | — | — | — |
| `addr_district` | varchar(120) | nullable | — | — | — |
| `addr_postal_code` | varchar(5) | nullable | — | — | — |
| `addr_short_address` | varchar(8) | nullable | — | — | — |
| `plan_requested` | varchar(40) | nullable | — | — | — |
| `form_version` | integer | NOT NULL | — | 1 | — |
| `answers` | jsonb | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `cr_number_hold` | boolean | NOT NULL | — | false | — |
| `cr_dispute_state` | varchar(16) | nullable | — | — | — |
| `cr_dispute_opened_at` | timestamptz | nullable | — | — | — |
| `cr_released_at` | timestamptz | nullable | — | — | — |
| `cr_released_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `cr_release_reason` | text | nullable | — | — | — |
| `reviewed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `reviewed_at` | timestamptz | nullable | — | — | — |
| `rejection_reason` | text | nullable | — | — | — |
| `submitted_at` | timestamptz | nullable | — | — | — |
| `submitted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `garage_applications_org_id_key` | yes | orgId, id |
| `garage_applications_cr_number_hold_key` | yes | crNumber |

## `organization_activities`

What the organization declares it does (0103). One row per activity: an organization has several, and a JSON list cannot be joined, counted or constrained. `activityCode` is a key of `BUSINESS_ACTIVITIES` in the contract — unconstrained text in the database on purpose, because a CHECK naming today's codes would refuse tomorrow's, and the route refuses a code the catalogue does not list.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `application_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `activity_code` | varchar(48) | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `organization_activities_org_idx` | no | orgId, applicationId |
| `organization_activities_key` | yes | applicationId, activityCode |

## `organization_licences`

A licence the organization holds, as it reported it (0103). Recording a licence is not a claim that anybody checked it: that is the `industry_licence` verification state's business, and a person decides it. `evidenceRef` is how the copy on file is found.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `application_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `authority` | varchar(160) | NOT NULL | — | — | — |
| `licence_type` | varchar(120) | NOT NULL | — | — | — |
| `number` | varchar(60) | NOT NULL | — | — | — |
| `issued_on` | date | nullable | — | — | — |
| `expires_on` | date | nullable | — | — | — |
| `standing` | varchar(16) | nullable | — | — | — |
| `evidence_ref` | varchar(300) | nullable | — | — | — |
| `activity_code` | varchar(48) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `organization_licences_org_idx` | no | orgId, applicationId |
| `organization_licences_expiry_idx` | no | orgId, expiresOn |

## `organization_representatives`

The person authorized to act for the organization (0103). `adminPermissions` is what the organization says they may administer — permission module ids. Recording it does **not** grant it: a grant is a `users` row and a role, kept apart so the two can be compared rather than conflated. `identityNumber` is personal data, stored because the operator deciding `representative` has to match it to the document; the API returns only its last four characters.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `application_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `identity_type` | varchar(16) | NOT NULL | — | — | — |
| `identity_number` | varchar(40) | NOT NULL | — | — | — |
| `position` | varchar(120) | NOT NULL | — | — | — |
| `authorization` | varchar(32) | NOT NULL | — | — | — |
| `authorization_ref` | varchar(300) | nullable | — | — | — |
| `authorization_expires_on` | date | nullable | — | — | — |
| `phone` | varchar(32) | NOT NULL | — | — | — |
| `email` | varchar(254) | nullable | — | — | — |
| `admin_permissions` | jsonb | NOT NULL | — | [] | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `organization_representatives_org_idx` | no | orgId, applicationId |
| `organization_representatives_key` | yes | applicationId |

## `organization_verification_states`

One of the six verification states on a registration (0103). Six rows, not one status column with six values: verifying a VAT number says nothing about whether an industry licence is genuine, and a single status would make a tenant with a sound CR and a lapsed licence unrepresentable. Each row moves through `LIFECYCLES.verificationState` on its own. A tenant may create its rows at `pending` (that is what submitting does) and may never decide one: 0103's `organization_verification_platform_only` trigger refuses every other write outside the platform scope, the way 0036's trigger refuses a tenant moving its own `organizations.status`.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `application_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `state` | varchar(24) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `reason` | text | nullable | — | — | — |
| `decided_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `decided_by_name` | varchar(200) | nullable | — | — | — |
| `decided_at` | timestamptz | nullable | — | — | — |
| `source` | varchar(16) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `organization_verification_states_org_idx` | no | orgId, applicationId |
| `organization_verification_states_queue_idx` | no | state, status |
| `organization_verification_states_key` | yes | applicationId, state |

## `registration_form_definitions`

The industry registration forms, as configuration (0103). Platform-owned like `plans` and `saasPlans`: no tenant columns, readable by every internal scope because a screen has to render the form it is asked to fill in, writable only under the platform scope. **Adding an industry is a row here.** Nothing in the server or the screen enumerates the four seeded by 0103: the screen renders whatever sections it is handed and the server validates the answers against the same definition, so the two cannot disagree about what the form asked.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `title` | varchar(160) | NOT NULL | — | — | — |
| `sections` | jsonb | NOT NULL | — | — | — |
| `is_active` | boolean | NOT NULL | — | true | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `registration_form_definitions_active_kind_key` | yes | kind |
| `registration_form_definitions_version_key` | yes | kind, version |

## `supplier_applications`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `company` | varchar(200) | NOT NULL | — | — | — |
| `cr_number` | varchar(20) | nullable | — | — | — |
| `vat_number` | varchar(20) | nullable | — | — | — |
| `contact_name` | varchar(200) | NOT NULL | — | — | — |
| `phone` | varchar(32) | NOT NULL | — | — | — |
| `email` | varchar(254) | NOT NULL | — | — | — |
| `categories` | jsonb | NOT NULL | — | [] | — |
| `regions` | jsonb | NOT NULL | — | [] | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `reviewed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `reviewed_at` | timestamptz | nullable | — | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |

## `subscription_requests`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `from_plan` | varchar(40) | NOT NULL | — | — | — |
| `to_plan` | varchar(40) | NOT NULL | — | — | — |
| `direction` | varchar(16) | NOT NULL | — | — | — |
| `reason` | text | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `requested_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `reviewed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `reviewed_at` | timestamptz | nullable | — | — | — |
| `effective_at` | timestamptz | nullable | — | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |

## `integrations`

An integration this organization could be, or is, connected to (V5-03, drizzle/0106). One row per provider per tenant, and one status model for all of them: `not_connected` · `needs_credentials` · `sandbox` · `live`, computed only by `integrationStatusFor` in the contract and held to that by the table's `integrations_live_needs_health_check` CHECK — neither `sandbox` nor `live` is writable without a credential set on record and a health check that passed in that mode. `credentialsSealed` is AES-256-GCM ciphertext from `security/secretbox.ts` and never leaves the server: no presenter returns it, and the route reads it back only to list which declared field names are on record.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(160) | NOT NULL | — | — | — |
| `name_ar` | varchar(160) | nullable | — | — | — |
| `category` | varchar(64) | nullable | — | — | — |
| `icon` | varchar(64) | nullable | — | — | — |
| `status` | varchar(24) | NOT NULL | — | — | — |
| `detail` | text | nullable | — | — | — |
| `detail_ar` | text | nullable | — | — | — |
| `provider_key` | varchar(64) | nullable | — | — | — |
| `credentials_sealed` | text | nullable | — | — | — |
| `credentials_digest` | varchar(64) | nullable | — | — | — |
| `credentials_updated_at` | timestamptz | nullable | — | — | — |
| `credential_keys` | jsonb | nullable | — | — | — |
| `health_ok` | boolean | nullable | — | — | — |
| `health_mode` | varchar(16) | nullable | — | — | — |
| `health_checked_at` | timestamptz | nullable | — | — | — |
| `health_detail` | text | nullable | — | — | — |
| `health_detail_ar` | text | nullable | — | — | — |
| `sync_enabled` | boolean | NOT NULL | — | false | — |
| `last_sync_at` | timestamptz | nullable | — | — | — |
| `last_sync_outcome` | varchar(16) | nullable | — | — | — |
| `card_payments_enabled` | boolean | NOT NULL | — | false | — |
| `card_account_ref` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `card_checked_digest` | varchar(64) | nullable | — | — | — |
| `webhook_code` | varchar(12) | nullable | — | — | — |
| `webhook_code_at` | timestamptz | nullable | — | — | — |
| `webhook_received_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `integrations_org_provider_idx` | yes | orgId, providerKey |

## `integration_events`

The audit trail behind an integration's status (V5-03, drizzle/0106). Append-only. One row per act — a credential saved or cleared, a health check, a sync toggled or run — with the status before and after, so a status that reads `live` can be traced to the check that said so. It carries no credential value and no provider response body: an outcome and a reason in both languages.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `provider_key` | varchar(64) | NOT NULL | — | — | — |
| `kind` | varchar(24) | NOT NULL | — | — | — |
| `outcome` | varchar(16) | NOT NULL | — | — | — |
| `status_before` | varchar(24) | nullable | — | — | — |
| `status_after` | varchar(24) | NOT NULL | — | — | — |
| `detail` | text | NOT NULL | — | — | — |
| `detail_ar` | text | NOT NULL | — | — | — |
| `actor_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `occurred_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `integration_events_org_idx` | no | orgId, branchId |
| `integration_events_provider_idx` | no | orgId, providerKey, occurredAt |

## `feature_flags`

Per-tenant feature toggles (0089) — one row per (organization, key). Nothing reads this yet. It is the store a toggle needs, not the gate: wiring a key into the sidebar or a route handler is a change to that sidebar and that handler. `enabled` has no default on purpose. A row always states its value, so an absent row means *not configured* rather than on or off, and a reader falls through to the behaviour the feature already has. A `DEFAULT true` would make a missing row silently grant the feature, which is backwards for a column whose job is to withhold one. `featureKey` is unconstrained text by design: the six headline keys (`aiChatbot`, `predictiveMaintenance`, `partsMarketplace`, `videoEstimates`, `barcodeScanner`, `customerPortal`) are not the whole set — workflow, payment-gateway and integration preferences live here too — so a CHECK naming six would refuse the seventh. 0089 does check that the key is trimmed and non-empty, since it is looked up by exact string. `source` is `plan` (the org's `saasPlans` row implies it) or `override` (set for this organization specifically), so a resolver can tell an inherited default from a deliberate exception. `branchId` stays null: a flag belongs to the organization, and the standard `r_branch` policy admits a null branch, so a branch-scoped principal can still read what their garage has.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `feature_key` | varchar(64) | NOT NULL | — | — | — |
| `enabled` | boolean | NOT NULL | — | — | — |
| `source` | varchar(16) | NOT NULL | — | — | — |
| `config` | jsonb | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `feature_flags_org_key_idx` | yes | orgId, featureKey |
| `feature_flags_org_idx` | no | orgId, branchId |

## `support_tickets`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `subject` | varchar(300) | NOT NULL | — | — | — |
| `body` | text | nullable | — | — | — |
| `priority` | varchar(16) | NOT NULL | — | 'low' | — |
| `status` | varchar(16) | NOT NULL | — | 'open' | — |
| `assigned_to` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `thread` | jsonb | NOT NULL | — | [] | — |

## `system_health`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `ts` | timestamptz | NOT NULL | — | now() | — |
| `uptime_pct` | double precision | nullable | — | — | — |
| `queue_depth` | integer | nullable | — | — | — |
| `error_rate_pct` | double precision | nullable | — | — | — |
| `db_size_gb` | double precision | nullable | — | — | — |
| `active_sessions` | integer | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |

## `audit_log`

Append-only. A trigger refuses UPDATE and DELETE, so an application user cannot edit history even holding the application role.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `actor_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `actor_role` | varchar(32) | nullable | — | — | — |
| `action` | varchar(40) | NOT NULL | — | — | — |
| `entity` | varchar(64) | NOT NULL | — | — | — |
| `entity_id` | varchar(64) | nullable | ref (no constraint) | — | — |
| `before` | jsonb | nullable | — | — | — |
| `after` | jsonb | nullable | — | — | — |
| `reason` | text | nullable | — | — | — |
| `source` | varchar(24) | NOT NULL | — | 'api' | — |
| `request_id` | varchar(64) | nullable | ref (no constraint) | — | — |
| `ip` | varchar(64) | nullable | — | — | — |
| `user_agent` | text | nullable | — | — | — |
| `impersonator_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `impersonator_role` | varchar(32) | nullable | — | — | — |
| `impersonation_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `ts` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `audit_entity_idx` | no | orgId, entity, entityId |
| `audit_ts_idx` | no | orgId, ts |
| `audit_impersonator_idx` | no | impersonatorId, ts |

## `idempotency_keys`

A replayed `Idempotency-Key` returns the stored response and creates no second business effect.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `key` | varchar(128) | NOT NULL | — | — | — |
| `endpoint` | varchar(160) | NOT NULL | — | — | — |
| `request_hash` | varchar(64) | NOT NULL | — | — | — |
| `response_status` | integer | NOT NULL | — | — | — |
| `response_body` | jsonb | nullable | — | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `idempotency_org_key_idx` | yes | orgId, key, endpoint |

## `backup_drill_results`

Restore-drill results (`docs/BACKUP_RESTORE.md` §4 step 9). Append-only: statement-level triggers refuse UPDATE, DELETE and TRUNCATE.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `drilled_at` | timestamptz | NOT NULL | — | — | — |
| `performed_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |
| `performed_by_name` | varchar(200) | nullable | — | — | — |
| `backup_label` | varchar(120) | NOT NULL | — | — | presentation string from the design bundle |
| `restore_target` | varchar(200) | NOT NULL | — | — | — |
| `duration_seconds` | integer | NOT NULL | — | — | — |
| `rows_verified` | bigint | NOT NULL | — | — | — |
| `outcome` | varchar(8) | NOT NULL | — | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `backup_drill_results_org_idx` | no | orgId, drilledAt |

## `emerging_technologies`

Emerging Technologies — blockchain history, drone inspection, quantum pricing, and other innovation modules tracked from concept to fully integrated.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `category` | varchar(64) | nullable | — | — | — |
| `status` | varchar(32) | NOT NULL | — | 'concept' | — |
| `record_count` | integer | NOT NULL | — | 0 | — |
| `integration_status` | varchar(32) | NOT NULL | — | 'planning' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `emerging_technologies_org_idx` | no | orgId, branchId |

## `next_gen_technologies`

NextGen Technologies — neural diagnostics, metaverse showroom, drone fleet, quantum encryption, and other pipeline innovations.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `category` | varchar(64) | nullable | — | — | — |
| `status` | varchar(32) | NOT NULL | — | 'concept' | — |
| `record_count` | integer | NOT NULL | — | 0 | — |
| `integration_status` | varchar(32) | NOT NULL | — | 'planning' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `next_gen_technologies_org_idx` | no | orgId, branchId |

## `retention_policies`

One retention policy per (tenant, data class) — V5-04. The class vocabulary is the contract's `DATA_CLASSES`, and the classes the law requires us to keep carry `exempt: true` there. A policy on an exempt class is refused by the route and skipped by the job, and the CHECK below refuses it in the database too, naming the four classes in the one place SQL can see them. Three layers for one rule, because the failure this prevents — a tenant quietly erasing a statutory record — is not one anybody can put back. **No period ships.** `retention_months` is nullable with no default, and a policy acts only when it is set, `enabled` is true, *and* someone has recorded that counsel confirmed it. The three are independent on purpose: the cost of this job running when it should not is data nobody can get back. `RETENTION_COUNSEL_NOTICE` is the wording both the API and the screen put beside every period.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `data_class` | varchar(48) | NOT NULL | — | — | — |
| `retention_months` | integer | nullable | — | — | — |
| `action` | varchar(16) | NOT NULL | — | 'anonymise' | — |
| `enabled` | boolean | NOT NULL | — | false | — |
| `counsel_confirmed_at` | timestamptz | nullable | — | — | — |
| `counsel_confirmed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `counsel_note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `retention_policies_org_class_idx` | yes | orgId, dataClass |

## `retention_runs`

One row per retention run per tenant — what the job did, and when. The admin screen's "last run" reads the newest of these. A run is recorded whether or not it changed anything: "the job ran last night and nothing was due" and "the job has not run" are different facts, and an administrator deciding whether retention is working needs to tell them apart.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `trigger` | varchar(16) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | — | — |
| `started_at` | timestamptz | NOT NULL | — | now() | — |
| `finished_at` | timestamptz | nullable | — | — | — |
| `rows_anonymised` | integer | NOT NULL | — | 0 | — |
| `rows_archived` | integer | NOT NULL | — | 0 | — |
| `classes_acted` | integer | NOT NULL | — | 0 | — |
| `classes_skipped` | integer | NOT NULL | — | 0 | — |
| `classes_failed` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `retention_runs_org_started_idx` | no | orgId, startedAt |

## `retention_run_items`

What a run decided about one class. One row per class per run, including the classes it passed over — with the reason, because a run that reported "0 rows" without saying why is indistinguishable from a job that is quietly broken.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `run_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `data_class` | varchar(48) | NOT NULL | — | — | — |
| `action` | varchar(16) | nullable | — | — | — |
| `rows_affected` | integer | NOT NULL | — | 0 | — |
| `skip_reason` | varchar(32) | nullable | — | — | — |
| `error` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `retention_run_items_run_idx` | no | orgId, runId |
| `retention_run_items_run_class_idx` | yes | orgId, runId, dataClass |

## `retention_erasures`

Every row the job has already handled — the ledger that makes the job idempotent, and the archive, in one table. **Idempotency lives here, not in the job's control flow.** Each eraser's candidate query excludes rows that already have an entry, and the unique index below means a concurrent or replayed run inserts nothing rather than anonymising twice. A second pass over the same data is therefore a no-op in the database's own terms, which is what `tests/retention.test.ts` proves by running the job twice and comparing. **It is also the archive.** For `archive`, `snapshot` holds the whole source row as it was before anonymisation — that is what makes `archive` honestly different from `anonymise` rather than a second word for it. For `anonymise`, the snapshot is null by design: the point of anonymising is that the details are gone, so keeping a copy beside it would undo the act. The CHECK pins that correspondence, so the table cannot drift into holding a copy of data a tenant believes was anonymised. Append-only, like `audit_log` and `marketing_consent_records`: the grants in `scripts/migrate.ts` withhold UPDATE and DELETE from the application role, because a ledger that can be edited is not evidence that anything was erased.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `data_class` | varchar(48) | NOT NULL | — | — | — |
| `source_table` | varchar(64) | NOT NULL | — | — | — |
| `source_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `action` | varchar(16) | NOT NULL | — | — | — |
| `erased_by` | varchar(16) | NOT NULL | — | 'retention_run' | — |
| `run_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `request_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `erased_at` | timestamptz | NOT NULL | — | now() | — |
| `snapshot` | jsonb | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `retention_erasures_once_idx` | yes | orgId, dataClass, sourceTable, sourceId |
| `retention_erasures_run_idx` | no | orgId, runId |
| `retention_erasures_request_idx` | no | orgId, requestId |

## `erasure_requests`

A data subject's erasure request — OC-03. The request-based half of the same erasure retention does on a clock. Both act through the `DataClassEraser` port over the same `DATA_CLASSES` taxonomy, and both record what they did in `retention_erasures`; what differs is the trigger (a person, not a date) and the two things a person brings with them that a schedule does not: **1. An identity to establish.** Erasing on an unverified request is how a system is talked into deleting someone else's data, so a request cannot be executed until `identity_verified_at` is set. The check runs through the `IdentityVerifier` port (`gov/ports/identity-verifier.ts`, register row G-01). Only the `manual` adapter exists — a staff member looks at the person's document and records what they saw — and asking for the official one answers 503 `GovAccessNotConfigured`, because no government access is configured. No code path here marks an identity verified without a source behind it. **2. A response to give.** A request over an exempt class cannot simply be skipped the way the nightly job skips it: the person is owed an answer naming the obligation. Each class's outcome is recorded on `erasure_request_items`, including the classes that were refused and why, so the response is assembled from what actually happened rather than written by hand afterwards. **Nothing here decides a legal question.** Whether retaining a record under a statutory obligation is a sufficient answer to a data subject, and what must be said when it is, is for counsel — `docs/gov-access/identity-verification.md` records it as open.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `requester_name` | varchar(200) | NOT NULL | — | — | — |
| `requester_contact` | varchar(254) | NOT NULL | — | — | — |
| `channel` | varchar(16) | NOT NULL | — | — | — |
| `received_at` | timestamptz | NOT NULL | — | now() | — |
| `status` | varchar(24) | NOT NULL | — | 'received' | — |
| `request_note` | text | nullable | — | — | — |
| `identity_verified_at` | timestamptz | nullable | — | — | — |
| `identity_verified_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `identity_verification_source` | varchar(16) | nullable | — | — | — |
| `identity_verification_note` | text | nullable | — | — | — |
| `completed_at` | timestamptz | nullable | — | — | — |
| `completed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `refused_at` | timestamptz | nullable | — | — | — |
| `refused_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `refusal_reason` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `erasure_requests_org_idx` | no | orgId, status, receivedAt |
| `erasure_requests_customer_idx` | no | orgId, customerId |

## `erasure_request_items`

What the request did about one data class, and why — OC-03. One row per class per request, including the classes nothing happened to, for the reason `retention_run_items` carries its skips: a response that listed only what was erased would leave the person unable to tell "we hold nothing of this kind about you" from "we are keeping it and not saying so". `outcome` is the honest vocabulary: - `erased` — rows were anonymised or archived; `rows_affected` says how many. - `nothing_held` — the class holds no row for this subject. - `already_erased` — the rows were already in `retention_erasures`, from the retention job or an earlier request. Not the same as `erased`: this request did not do it, and the response should not claim it did. - `retained_by_law` — the class is exempt. `reason` carries the obligation from the taxonomy, which is what the person is owed. - `not_linkable` — the class holds no link to a data subject, so its rows cannot be attributed to this person. `leads` is the case: see `DataClassEraser.subjectColumn`. - `failed` — the eraser raised; `reason` carries the message.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `request_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `data_class` | varchar(48) | NOT NULL | — | — | — |
| `outcome` | varchar(24) | NOT NULL | — | — | — |
| `rows_affected` | integer | NOT NULL | — | 0 | — |
| `reason` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `erasure_request_items_request_idx` | no | orgId, requestId |
| `erasure_request_items_request_class_idx` | yes | orgId, requestId, dataClass |

## `consent_records`

The consent register's own store — for purposes that have no other one. **Two purposes are deliberately absent.** `ai_processing` lives in `aiOrgSettings.pdplOptIn` / `consentAt` / `consentBy` (0041) and `marketing` lives in `marketingConsentRecords` (0091); the register endpoint reads both from there, and a CHECK on this table refuses either purpose so the product cannot end up with two answers to "did they consent". What this table holds is `attendance_location`: 0093 captures a coordinate on a punch and shows the branch's PDPL notice, and nothing until now recorded the employee's answer to it. Append-only, like `marketingConsentRecords`: a withdrawal is a new row carrying `withdrawnAt`, never an edit of the grant, so the newest row for a subject × purpose × channel is the whole answer. `subjectId` points at `organizations`, `customers` or `users` by `subjectKind`, so it carries no foreign key — the writer resolves the subject under RLS first.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `subject_kind` | varchar(16) | NOT NULL | — | — | — |
| `subject_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `purpose` | varchar(32) | NOT NULL | — | — | — |
| `channel` | varchar(16) | NOT NULL | — | 'platform' | — |
| `text_version` | varchar(16) | NOT NULL | — | — | — |
| `granted_at` | timestamptz | nullable | — | — | — |
| `withdrawn_at` | timestamptz | nullable | — | — | — |
| `source` | varchar(24) | NOT NULL | — | — | — |
| `note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `consent_records_latest_idx` | no | orgId, subjectKind, subjectId, purpose, channel, createdAt |
| `consent_records_org_idx` | no | orgId, purpose, createdAt |

## `pdpl_request_settings`

The per-tenant response period, and nothing else. `responseDays` is **nullable with no default on purpose**: a PDPL response period is a question for counsel in the tenant's jurisdiction, and a default here would be this product asserting a deadline it has no authority to assert. Unset means no request of this tenant's carries a due date at all.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `response_days` | integer | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `pdpl_request_settings_org_idx` | yes | orgId |

## `data_subject_requests`

A data subject's access, correction or erasure request. `dueOn` and `responseDaysApplied` are both set or both null (`data_subject_requests_due_on_requires_period_check`), so a reader can always reconstruct how a due date was arrived at and can never be shown one the product invented. `type` is `access | correction`. Erasure is V5-04 / #152's `erasure_requests`, and is deliberately not a second record here.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `subject_kind` | varchar(16) | NOT NULL | — | — | — |
| `subject_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `type` | varchar(16) | NOT NULL | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'received' | — |
| `detail` | text | NOT NULL | — | — | — |
| `received_at` | timestamptz | NOT NULL | — | now() | — |
| `due_on` | date | nullable | — | — | — |
| `response_days_applied` | integer | nullable | — | — | — |
| `handled_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `outcome_note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `data_subject_requests_queue_idx` | no | orgId, status, dueOn |
| `data_subject_requests_subject_idx` | no | orgId, subjectKind, subjectId, createdAt |
| `data_subject_requests_one_open_idx` | yes | orgId, subjectKind, subjectId, type |
