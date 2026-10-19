<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/data.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/db/schema.ts
       - server/drizzle/*.sql
-->

# Data dictionary

**Status:** GENERATED · **Source of truth:** `server/src/db/schema.ts` · **Sources as of:** 2026-10-19

Every column of every table, 3418 in total.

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
| `saas_plan_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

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
| `name` | varchar(200) | NOT NULL | — | — | — |
| `name_ar` | varchar(200) | nullable | — | — | — |
| `role` | varchar(32) | NOT NULL | — | — | — |
| `acting_role` | varchar(32) | nullable | — | — | — |
| `customer_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `supplier_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `password_hash` | text | nullable | — | — | — |
| `status` | varchar(20) | NOT NULL | — | 'active' | — |
| `last_login_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `users_org_email_idx` | yes | orgId, email |
| `users_customer_idx` | no | orgId, customerId |
| `users_supplier_idx` | no | orgId, supplierId |
| `users_org_id_key` | yes | orgId, id |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `fleets_org_idx` | no | orgId |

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
| `vehicle_count` | integer | NOT NULL | — | 0 | — |
| `total_spent_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `last_visit_at` | timestamptz | nullable | — | — | — |
| `last_visit_label` | varchar(64) | nullable | — | — | presentation string from the design bundle |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `customers_org_idx` | no | orgId, branchId |
| `customers_org_phone_idx` | yes | orgId, phone |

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
| `last_service_at` | timestamptz | nullable | — | — | — |
| `last_service_label` | varchar(64) | nullable | — | — | presentation string from the design bundle |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `vehicles_org_idx` | no | orgId, branchId |
| `vehicles_org_plate_idx` | yes | orgId, plate |
| `vehicles_org_vin_idx` | yes | orgId, vin |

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
| `qc_passed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `appointment_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `bay_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `job_cards_org_code_idx` | yes | orgId, code |
| `job_cards_org_idx` | no | orgId, branchId, status |
| `job_cards_tech_idx` | no | orgId, assignedTechId |
| `job_cards_appointment_idx` | no | orgId, appointmentId |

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
| `service_label` | varchar(80) | NOT NULL | — | — | presentation string from the design bundle |
| `bay` | varchar(32) | NOT NULL | — | — | — |
| `technician_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `technician_name` | varchar(200) | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'awaiting' | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `appointments_date_idx` | no | orgId, branchId, scheduledDate |
| `appointments_bay_idx` | no | orgId, scheduledDate, bay |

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
| `total_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'draft' | — |
| `valid_until` | timestamptz | nullable | — | — | — |
| `submitted_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `approved_at` | timestamptz | nullable | — | — | — |
| `customer_signed_at` | timestamptz | nullable | — | — | — |
| `customer_signature_channel` | varchar(16) | nullable | — | — | — |
| `customer_signature_challenge_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `estimates_org_code_idx` | yes | orgId, code |
| `estimates_org_idx` | no | orgId, branchId, status |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `estimate_lines_estimate_idx` | no | orgId, estimateId |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `inspection_findings_job_idx` | no | orgId, jobCardId |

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
| `storage_key` | varchar(255) | NOT NULL | — | — | — |
| `mime_type` | varchar(100) | NOT NULL | — | — | — |
| `size_bytes` | integer | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `delivery_signoffs_job_idx` | no | orgId, jobCardId |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `canned_jobs_org_idx` | no | orgId, branchId, active |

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
| `vehicle_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `due_date` | date | NOT NULL | — | — | — |
| `status` | varchar(20) | NOT NULL | — | 'draft' | — |
| `subtotal_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `tax_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
| `discount_halalas` | bigint | NOT NULL | — | 0 | money — integer halalas |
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

| Index | Unique | Columns |
| --- | --- | --- |
| `invoices_org_code_idx` | yes | orgId, code |
| `invoices_org_icv_idx` | yes | orgId, icv |
| `invoices_org_zatca_uuid_idx` | yes | orgId, zatcaUuid |
| `invoices_org_idx` | no | orgId, branchId, status |
| `invoices_estimate_idx` | no | orgId, estimateId |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `invoice_lines_invoice_idx` | no | orgId, invoiceId |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `payments_invoice_idx` | no | orgId, invoiceId |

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
| `invoice_id` | varchar(ULID_LENGTH) | nullable | FK → invoices | — | — |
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
| `credit_note_id` | varchar(ULID_LENGTH) | NOT NULL | FK → creditNotes | — | — |
| `invoice_line_id` | varchar(ULID_LENGTH) | nullable | FK → invoiceLines | — | — |
| `debit_note_line_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `description_ar` | varchar(300) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `qty` | numeric | NOT NULL | — | — | — |
| `unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `sort` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `credit_note_lines_note_idx` | no | orgId, creditNoteId |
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
| `credit_note_id` | varchar(ULID_LENGTH) | NOT NULL | FK → creditNotes | — | — |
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
| `invoice_id` | varchar(ULID_LENGTH) | NOT NULL | FK → invoices | — | — |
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
| `debit_note_id` | varchar(ULID_LENGTH) | NOT NULL | FK → debitNotes | — | — |
| `description` | varchar(300) | NOT NULL | — | — | — |
| `description_ar` | varchar(300) | nullable | — | — | — |
| `kind` | varchar(16) | NOT NULL | — | — | — |
| `qty` | numeric | NOT NULL | — | — | — |
| `unit_price_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `part_sku` | varchar(64) | nullable | — | — | — |
| `sort` | integer | NOT NULL | — | 0 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `debit_note_lines_note_idx` | no | orgId, debitNoteId |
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
| `debit_note_id` | varchar(ULID_LENGTH) | NOT NULL | FK → debitNotes | — | — |
| `paid_on` | date | NOT NULL | — | — | — |
| `method` | varchar(40) | NOT NULL | — | — | — |
| `reference` | varchar(64) | nullable | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `debit_note_payments_note_idx` | no | orgId, debitNoteId |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `parts_org_sku_idx` | yes | orgId, sku |
| `parts_org_idx` | no | orgId, branchId |
| `parts_org_zone_idx` | no | orgId, zoneCode |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `inventory_movements_part_idx` | no | orgId, partId |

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
| `part_id` | varchar(ULID_LENGTH) | NOT NULL | FK → parts | — | — |
| `reorder_point` | integer | NOT NULL | — | — | — |
| `reorder_qty` | integer | NOT NULL | — | — | — |
| `preferred_supplier_id` | varchar(ULID_LENGTH) | nullable | FK → suppliers | — | — |
| `status` | varchar(16) | NOT NULL | — | 'active' | — |
| `paused_at` | timestamptz | nullable | — | — | — |
| `last_triggered_at` | timestamptz | nullable | — | — | — |
| `last_requisition_id` | varchar(ULID_LENGTH) | nullable | FK → requisitions | — | — |
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `reorder_rules_org_part_live_idx` | yes | orgId, partId |
| `reorder_rules_org_idx` | no | orgId, branchId, status |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `technicians_org_idx` | no | orgId, branchId |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `public_leads_org_idx` | no | orgId, status |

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
| `customer_feedback_org_idx` | no | orgId, branchId |
| `customer_feedback_portal_job_idx` | yes | jobCardId |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `coa_org_code_idx` | yes | orgId, code |

## `journal_entries`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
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

| Index | Unique | Columns |
| --- | --- | --- |
| `journal_org_code_idx` | yes | orgId, code |
| `journal_entries_source_idx` | no | orgId, source, sourceId |
| `journal_entries_source_uniq` | yes | orgId, source, sourceId |

## `journal_lines`

The lines that make a journal entry double-entry (DF-001, DF-003). `journal_entries` carries only a header total, so before this table an "entry" could not name the accounts it moved and `checkJournalBalanced` — which takes lines and requires at least two — had nothing to be called with. Every posting route writes a header and its lines together, in one transaction, after the rule has passed. `accountCode` sits beside `accountId` on purpose: the code is what a person reads on a trial balance and what the posting rules are written against, and it stays legible on the row if the account is later renamed.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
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

| Index | Unique | Columns |
| --- | --- | --- |
| `journal_lines_entry_idx` | no | orgId, journalEntryId |
| `journal_lines_account_idx` | no | orgId, accountId |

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
| `matched_at` | timestamptz | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `bank_statements_org_idx` | no | orgId, matched |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `insurance_claims_org_number_idx` | yes | orgId, claimNumber |
| `insurance_claims_policy_idx` | no | orgId, policyId |
| `insurance_claims_org_idx` | no | orgId, branchId, status |
| `insurance_claims_incident_idx` | no | orgId, incidentId |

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

## `device_tokens`

Device tokens (MB2) — the push address of one user's phone. **Own-scope, for every role.** `drizzle/0071` narrows both tables below to `user_id = app_user()` with no platform or owner exception: a push token is a way to put text on one person's lock screen, and nobody else needs to read it. The dispatcher (`src/notify/notify.ts`) reads a recipient's tokens *as that recipient*, never with a wider principal. The token is stored as given because it is what the provider needs to deliver; it is an address, not a credential — sending to it still takes the server's FCM/APNs key. It is never echoed in a response.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | FK → users | — | — |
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
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | FK → users | — | — |
| `category` | varchar(16) | NOT NULL | — | — | — |
| `push` | boolean | NOT NULL | — | true | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `notification_preferences_user_category_idx` | yes | orgId, userId, category |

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
| `supplier_id` | varchar(ULID_LENGTH) | nullable | FK → suppliers | — | — |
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
| `notes` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `training_enrolments_org_course_employee_idx` | yes | orgId, courseCode, employeeId |
| `training_enrolments_org_idx` | no | orgId, branchId, status |
| `training_enrolments_employee_idx` | no | orgId, employeeId |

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

## `integrations`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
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

| Index | Unique | Columns |
| --- | --- | --- |
| `automation_runs_org_created_idx` | no | orgId, createdAt |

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

## `garage_applications`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `legal_name` | varchar(200) | NOT NULL | — | — | — |
| `cr_number` | varchar(20) | nullable | — | — | — |
| `vat_number` | varchar(20) | nullable | — | — | — |
| `contact_name` | varchar(200) | NOT NULL | — | — | — |
| `phone` | varchar(32) | NOT NULL | — | — | — |
| `email` | varchar(254) | NOT NULL | — | — | — |
| `city` | varchar(120) | nullable | — | — | — |
| `plan_requested` | varchar(40) | nullable | — | — | — |
| `notes` | text | nullable | — | — | — |
| `status` | varchar(16) | NOT NULL | — | 'pending' | — |
| `reviewed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `reviewed_at` | timestamptz | nullable | — | — | — |
| `rejection_reason` | text | nullable | — | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `gateway_payments_invoice_idx` | no | orgId, invoiceId |
| `gateway_payments_provider_ref_idx` | yes | provider, providerRef |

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
| `credit_note_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `idempotency_key` | varchar(128) | NOT NULL | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `status` | varchar(16) | NOT NULL | — | 'processing' | — |
| `provider_refund_ref` | varchar(80) | nullable | — | — | — |
| `credit_note_refund_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `failure_reason` | text | nullable | — | — | — |
| `mock` | boolean | NOT NULL | — | false | — |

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

## `message_deliveries`

One outbound SMS / WhatsApp / email, from reservation to delivery report. Doubles as the per-number rate limiter: the count of rows for a recipient in the last hour is the budget check. The number itself is not stored — `recipient_hash` is a SHA-256 of the normalised address, enough to count and to match a delivery report, and `recipient_masked` is what a human reading the table sees. Not tenant-owned, like `otp_challenges`: a sign-in code goes out before there is a tenant, so the table carries no tenant column at all. A campaign's messages are attributed through `campaign_id`, which is only ever read after the campaign itself was resolved under RLS.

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

The evidence a customer-side approval leaves behind. Append-only; the trigger from 0011 applies so it cannot be edited after capture. Both the drawn SVG path and the typed full-name surface use the same row — one of `signatureSvgPath` / `fullName` is set, `signatureShape` says which. The audit log carries a digest of the path and the originating IP/user-agent; the row itself holds the artifact for replay.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `approval_link_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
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
| `ts` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `audit_entity_idx` | no | orgId, entity, entityId |
| `audit_ts_idx` | no | orgId, ts |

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
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `zatca_egs_units_one_live_idx` | yes | orgId |

## `zatca_submissions`

The durable clearance/reporting queue: one row per signed document.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `document_type` | varchar(12) | NOT NULL | — | — | — |
| `document_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `egs_unit_id` | varchar(ULID_LENGTH) | NOT NULL | FK → zatcaEgsUnits | — | — |
| `mode` | varchar(10) | NOT NULL | — | — | — |
| `status` | varchar(10) | NOT NULL | — | 'pending' | — |
| `attempts` | integer | NOT NULL | — | 0 | — |
| `next_attempt_at` | timestamptz | NOT NULL | — | now() | — |
| `deadline_at` | timestamptz | NOT NULL | — | — | — |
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

## `franchise_units`

Franchise units (Franchise Management). `branch_id` is the franchised branch itself — never null here — so `r_branch` narrows a branch manager to their own unit, and the royalty base is that branch's own invoices.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `branch_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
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
| `note` | varchar(500) | nullable | — | — | — |
| `recorded_at` | timestamptz | NOT NULL | — | now() | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `workshop_tool_checkouts_tool_idx` | no | orgId, toolId, recordedAt |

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
| `service_bays_org_code_idx` | yes | orgId, code |
| `service_bays_org_idx` | no | orgId, branchId, status |

## `workshop_photos`

Walkaround and QC photos. The bytes live in the A1 media store (`storage/media.ts`); `storageKey` is never sent to a client, which reads `GET /workshop-photos/:id/file` instead.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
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
| `caption` | varchar(200) | nullable | — | — | — |
| `storage_key` | varchar(255) | NOT NULL | — | — | — |
| `mime_type` | varchar(100) | NOT NULL | — | — | — |
| `size_bytes` | integer | NOT NULL | — | — | — |
| `uploaded_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `workshop_photos_job_idx` | no | orgId, jobCardId |
| `workshop_photos_walkaround_idx` | no | orgId, walkaroundId |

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
| `fail_count` | integer | NOT NULL | — | 0 | — |
| `na_count` | integer | NOT NULL | — | 0 | — |
| `completed_at` | timestamptz | nullable | — | — | — |
| `completed_by` | varchar(ULID_LENGTH) | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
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
| `vehicle_walkarounds_org_idx` | no | orgId, branchId, createdAt |
| `vehicle_walkarounds_job_idx` | no | orgId, jobCardId |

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

## `org_settings`

Organization and branch settings (drizzle/0035_org_settings.sql). One org-level row (`branchId` null) and at most one live override per branch — both enforced by partial unique indexes declared in the SQL only, because they are partial on `deleted_at`. Every value column is nullable: null on the org row is "not configured", null on a branch row is "inherit". The legal-entity fields (invoice text, locale, display prefixes) are org-only, held to that by `org_settings_org_only_fields_chk`. No VAT rate (deployment configuration, `routes/organization.ts`) and no status column (no lifecycle). Written only by `routes/org-settings.ts`, never the generic router — see that file's header for why.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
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
| `supplier_id` | varchar(ULID_LENGTH) | NOT NULL | FK → suppliers | — | — |
| `supplier_name` | varchar(200) | NOT NULL | — | — | — |
| `supplier_vat_number` | varchar(20) | nullable | — | — | — |
| `supplier_bill_number` | varchar(64) | NOT NULL | — | — | — |
| `bill_date` | date | NOT NULL | — | — | — |
| `due_date` | date | NOT NULL | — | — | — |
| `purchase_order_id` | varchar(ULID_LENGTH) | nullable | FK → purchaseOrders | — | — |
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
| `supplier_bill_id` | varchar(ULID_LENGTH) | NOT NULL | FK → supplierBills | — | — |
| `paid_on` | date | NOT NULL | — | — | — |
| `method` | varchar(40) | NOT NULL | — | — | — |
| `reference` | varchar(64) | nullable | — | — | — |
| `amount_halalas` | bigint | NOT NULL | — | — | money — integer halalas |
| `note` | text | nullable | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `supplier_bill_payments_bill_idx` | no | orgId, supplierBillId |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `staff_schedules_org_day_idx` | no | orgId, branchId, workDate |
| `staff_schedules_employee_idx` | no | orgId, employeeId, workDate |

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
| `incident_id` | varchar(ULID_LENGTH) | NOT NULL | FK → insuranceIncidents | — | — |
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
| `claim_id` | varchar(ULID_LENGTH) | NOT NULL | FK → insuranceClaims | — | — |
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
| `claim_id` | varchar(ULID_LENGTH) | NOT NULL | FK → insuranceClaims | — | — |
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
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `access_model` | varchar(16) | NOT NULL | — | 'role' | — |
| `branch_confinement` | varchar(16) | NOT NULL | — | 'off' | — |
| `updated_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |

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
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `user_id` | varchar(ULID_LENGTH) | NOT NULL | ref (no constraint) | — | — |
| `module` | varchar(32) | NOT NULL | — | — | — |
| `actions` | varchar(6) | NOT NULL | — | '' | — |
| `reason` | text | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `user_access_grants_org_user_module_idx` | yes | orgId, userId, module |
| `user_access_grants_user_idx` | no | orgId, userId |

## `rbac_matrix`

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | varchar(ULID_LENGTH) | nullable | PK | — | — |
| `org_id` | varchar(ULID_LENGTH) | NOT NULL | FK → organizations | — | — |
| `branch_id` | varchar(ULID_LENGTH) | nullable | ref (no constraint) | — | — |
| `created_at` | timestamptz | NOT NULL | — | now() | — |
| `updated_at` | timestamptz | NOT NULL | — | now() | — |
| `created_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `updated_by` | varchar(ULID_LENGTH) | nullable | — | — | — |
| `deleted_at` | timestamptz | nullable | — | — | — |
| `version` | integer | NOT NULL | — | 1 | — |
| `module` | varchar(32) | NOT NULL | — | — | — |
| `role` | varchar(32) | NOT NULL | — | — | — |
| `actions` | varchar(6) | NOT NULL | — | '' | — |
| `updated_by` | varchar(ULID_LENGTH) | NOT NULL | — | — | — |

| Index | Unique | Columns |
| --- | --- | --- |
| `rbac_matrix_org_module_role_idx` | yes | orgId, module, role |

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

| Index | Unique | Columns |
| --- | --- | --- |
| `quality_control_org_idx` | no | orgId, branchId |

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
| `workflow_builder_org_idx` | no | orgId, branchId |

## `workflow_runs`

One subject walking one definition's steps in order (V5-09, `drizzle/0090`). `stepsSnapshot` is the chain as it stood when the run started. Editing or archiving the definition afterwards must not rewrite what a half-decided run is walking, nor what a settled one says happened — without the snapshot, inserting a step mid-run would silently un-approve a requisition that had already cleared the chain. `amountHalalas` is likewise the subject's amount as it stood at the start: it is what each step's approval ceiling is checked against, so the figure that authority was judged on has to be the figure the record keeps. `currentStep` indexes `stepsSnapshot` while the run is `running`, and equals `stepCount` once every step has been decided.

| Column | Type | Null | Key | Default | Notes |
| --- | --- | --- | --- | --- | --- |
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
