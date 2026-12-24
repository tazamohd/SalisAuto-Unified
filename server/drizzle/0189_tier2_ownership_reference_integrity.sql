-- 0189 — ADR-009 Tier 2: ownership and scope references become composite and tenant-scoped.
--
-- `0141`/`0142` enforced ADR-009's enumerated Tier 1 and Tier 2 lists. `0188` converted the
-- 29 money and stock references the list never reached, leaving 81 single-column keys
-- against a tenant-scoped target. This migration converts 42 of those 81 and leaves 39.
--
-- WHY THESE 42. ADR-009's Tier 2 test is that the referenced row "decides who may see or act
-- on a row, so a dangling or foreign value is an authorization defect, not a data-quality
-- one." Applied to the references the ADR's list never reached, that is: the referenced row
-- names the party (a customer, a fleet, a supplier as counterparty), the person (a user, an
-- employee) or the asset whose custody the row hangs off — a vehicle, or a job card, which
-- the ADR glosses as "whose car is on the ramp". 41 references meet it.
--
-- The 42nd is a straggler from `0188`, not a Tier 2 reference: `part_branch_stock.part_id`.
-- That table is (org_id, part_id, branch_id, on_hand) — it IS the per-branch stock row, so
-- `0188`'s own criterion ("the referenced row supplies or receives the amount or the
-- quantity") covered it. `0188` converted `reorder_rules.part_id`, a rule *about* stock, and
-- left the row that *holds* the stock. That was an error in applying the criterion, not a
-- judgement about the reference, so it is corrected here rather than deferred again.
--
-- WHAT IS DEFERRED, and why it is a separate batch rather than an oversight. The other 39 are
-- three families, none of which answers the Tier 2 question:
--   * structural containment inside one aggregate — a row that is a part of its parent rather
--     than owned by a party: `chat_messages.thread_id`, `appointment_series_exceptions.series_id`,
--     `workflow_run_steps.run_id`, `repair_case_photos.case_id`, `tyres.tyre_set_id`,
--     `job_pauses.job_time_entry_id`, the four `organization_*.application_id`, and so on. A
--     foreign value here orphans a child; it does not decide who may read the parent.
--   * configuration, catalogue and resource references — `vehicle_checklists.template_id`,
--     `commission_rules.canned_job_id`, `job_cards.bay_id`, `stored_items.slot_id`,
--     `loaner_agreements.loaner_id`, `reorder_rules.preferred_supplier_id`,
--     `workflow_runs.workflow_id`. These name a thing the garage configured or a resource it
--     allocated, not a party whose access follows from it.
--   * `inventory_movements.stock_branch_id`, which ADR-009 exempts outright: a branch scope
--     key under another name, already carried by the restrictive branch policy.
-- All 39 remain recorded in `SINGLE_COLUMN_TENANT_KEYS`, so the guard still fails if a new
-- one appears beside them, and converting them stays a decision rather than a drift.
--
-- VERIFIED, NOT ASSUMED. Before this migration, as the non-owner role `salis_app` with
-- `app.org_id` set to organization A and `app.scope` internal, this insert was ACCEPTED
-- (`INSERT 0 1`):
--
--   insert into vehicle_history_shares (id, org_id, vehicle_id, token_hash, expires_at)
--     values ('SH1', 'A', '<a vehicle belonging to organization B>', 'hash', now() + '7 days');
--
-- A share token is a disclosure surface: that row hands organization B's vehicle history to
-- whoever holds organization A's link. The same insert naming an id that exists nowhere was
-- refused. So the old key caught the typo and allowed the leak. After this migration both are
-- refused, and with the same message, which is the point — the key stops distinguishing
-- "another tenant's row" from "no row at all".
--
-- NO NEW UNIQUE TARGETS. All eight target tables (`customers`, `vehicles`, `job_cards`,
-- `users`, `employees`, `fleets`, `suppliers`, `parts`) already carry a unique on
-- (org_id, id): seven as a constraint from `0141`/`0142`, and `job_cards` as a plain unique
-- index, `job_cards_org_id_key`, which Postgres accepts as a foreign-key target just as it
-- accepts a constraint. Each was checked to be a full, plain-column index — a PARTIAL unique
-- index would not be a legal target. So this migration adds none.
--
-- ON DELETE. All 42 were already `ON DELETE RESTRICT`, so no delete behaviour changes here;
-- only the tenant column enters the key.
--
-- NOT VALID, and what is left to the operator. Every constraint is added `NOT VALID`, as
-- `0141` and `0188` did: it binds new writes from the moment it applies, but does not walk
-- existing rows. A migration that validated in the same breath would fail on the first
-- orphan, and these tables hold live customer, vehicle and job data.
--
-- An orphan here is a row naming a target that does not exist OR belongs to another
-- organization. The second kind is new, and is exactly what the old key allowed. Report it
-- per reference before validating — for `vehicle_history_shares`:
--
--   select s.id, s.org_id, s.vehicle_id, v.org_id as vehicle_org
--     from vehicle_history_shares s
--     left join vehicles v on v.id = s.vehicle_id
--    where s.vehicle_id is not null
--      and (v.id is null or v.org_id <> s.org_id);
--
-- A row whose target belongs to another organization is a disclosure that already happened:
-- revoke the share before repairing the row. For the other 41, substitute the child table,
-- its column and the target. Then, once a report is empty:
--
--   alter table <child> validate constraint <constraint>;
--
-- which takes a SHARE UPDATE EXCLUSIVE lock and does not block reads or writes.


-- ── Conversions: ownership and scope ──────────────────────────────────────

-- customer_id: whose appointment is being reminded.
ALTER TABLE "appointment_reminders" DROP CONSTRAINT IF EXISTS "appointment_reminders_customer_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "appointment_reminders" ADD CONSTRAINT "appointment_reminders_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- customer_id: whose conversation the portal shows.
ALTER TABLE "chat_threads" DROP CONSTRAINT IF EXISTS "chat_threads_customer_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- employee_id: whose commission the rule earns.
ALTER TABLE "commission_rules" DROP CONSTRAINT IF EXISTS "commission_rules_employee_id_employees_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_rules" ADD CONSTRAINT "commission_rules_employee_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- customer_id: the party the contract binds.
ALTER TABLE "contracts" DROP CONSTRAINT IF EXISTS "contracts_customer_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "contracts" ADD CONSTRAINT "contracts_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- supplier_id: the counterparty the contract binds.
ALTER TABLE "contracts" DROP CONSTRAINT IF EXISTS "contracts_supplier_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "contracts" ADD CONSTRAINT "contracts_supplier_fk"
    FOREIGN KEY ("org_id","supplier_id") REFERENCES "public"."suppliers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- customer_id: whose contact preferences.
ALTER TABLE "customer_notification_preferences" DROP CONSTRAINT IF EXISTS "customer_notification_preferences_customer_id_customers_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_notification_preferences" ADD CONSTRAINT "customer_notification_preferences_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: the job that fitted the warranted part.
ALTER TABLE "customer_part_warranties" DROP CONSTRAINT IF EXISTS "customer_part_warranties_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_part_warranties" ADD CONSTRAINT "customer_part_warranties_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- user_id: whose device receives pushes.
ALTER TABLE "device_tokens" DROP CONSTRAINT IF EXISTS "device_tokens_user_id_users_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_user_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- fleet_id: whose fleet's contract was decided.
ALTER TABLE "fleet_contract_version_decisions" DROP CONSTRAINT IF EXISTS "fleet_contract_version_decisions_fleet_id_fleets_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_contract_version_decisions" ADD CONSTRAINT "fleet_contract_version_decisions_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- fleet_id: whose fleet the contract covers.
ALTER TABLE "fleet_contract_versions" DROP CONSTRAINT IF EXISTS "fleet_contract_versions_fleet_id_fleets_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_contract_versions" ADD CONSTRAINT "fleet_contract_versions_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- vehicle_id: whose vehicle consumed the fuel.
ALTER TABLE "fuel_logs" DROP CONSTRAINT IF EXISTS "fuel_logs_vehicle_id_vehicles_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fuel_logs" ADD CONSTRAINT "fuel_logs_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: whose car is held.
ALTER TABLE "job_holds" DROP CONSTRAINT IF EXISTS "job_holds_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_holds" ADD CONSTRAINT "job_holds_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: whose car's work is progressing.
ALTER TABLE "job_line_progress" DROP CONSTRAINT IF EXISTS "job_line_progress_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_line_progress" ADD CONSTRAINT "job_line_progress_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: whose car's parts are requested.
ALTER TABLE "job_part_requests" DROP CONSTRAINT IF EXISTS "job_part_requests_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- customer_id: who signed for the loaner.
ALTER TABLE "loaner_agreements" DROP CONSTRAINT IF EXISTS "loaner_agreements_customer_id_customers_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: which job the loaner stands in for.
ALTER TABLE "loaner_agreements" DROP CONSTRAINT IF EXISTS "loaner_agreements_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- customer_id: who gave the consent.
ALTER TABLE "marketing_consent_records" DROP CONSTRAINT IF EXISTS "marketing_consent_records_customer_id_customers_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "marketing_consent_records" ADD CONSTRAINT "marketing_consent_records_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- user_id: whose notification preferences.
ALTER TABLE "notification_preferences" DROP CONSTRAINT IF EXISTS "notification_preferences_user_id_users_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- user_id: whose contact preferences.
ALTER TABLE "portal_contact_prefs" DROP CONSTRAINT IF EXISTS "portal_contact_prefs_user_id_users_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "portal_contact_prefs" ADD CONSTRAINT "portal_contact_prefs_user_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- customer_id: who the message is to and from.
ALTER TABLE "portal_messages" DROP CONSTRAINT IF EXISTS "portal_messages_customer_id_customers_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "portal_messages" ADD CONSTRAINT "portal_messages_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: which job the message concerns.
ALTER TABLE "portal_messages" DROP CONSTRAINT IF EXISTS "portal_messages_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "portal_messages" ADD CONSTRAINT "portal_messages_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: whose car the defect is on.
ALTER TABLE "quality_nonconformities" DROP CONSTRAINT IF EXISTS "quality_nonconformities_job_card_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "quality_nonconformities" ADD CONSTRAINT "quality_nonconformities_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: whose car is in the queue.
ALTER TABLE "reception_queue_entries" DROP CONSTRAINT IF EXISTS "reception_queue_entries_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reception_queue_entries" ADD CONSTRAINT "reception_queue_entries_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- customer_id: whose referral code.
ALTER TABLE "referral_codes" DROP CONSTRAINT IF EXISTS "referral_codes_customer_id_customers_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referral_codes" ADD CONSTRAINT "referral_codes_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- referred_customer_id: who was referred.
ALTER TABLE "referrals" DROP CONSTRAINT IF EXISTS "referrals_referred_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referred_customer_fk"
    FOREIGN KEY ("org_id","referred_customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- referrer_customer_id: who referred them.
ALTER TABLE "referrals" DROP CONSTRAINT IF EXISTS "referrals_referrer_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referrer_customer_fk"
    FOREIGN KEY ("org_id","referrer_customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- vehicle_id: whose vehicle is due.
ALTER TABLE "service_reminders" DROP CONSTRAINT IF EXISTS "service_reminders_vehicle_id_vehicles_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "service_reminders" ADD CONSTRAINT "service_reminders_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- customer_id: whose property is stored.
ALTER TABLE "stored_items" DROP CONSTRAINT IF EXISTS "stored_items_customer_id_customers_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- vehicle_id: which vehicle the stored item belongs to.
ALTER TABLE "stored_items" DROP CONSTRAINT IF EXISTS "stored_items_vehicle_id_vehicles_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: whose car was measured.
ALTER TABLE "tyre_measurements" DROP CONSTRAINT IF EXISTS "tyre_measurements_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_measurements" ADD CONSTRAINT "tyre_measurements_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- vehicle_id: whose vehicle the set is fitted to.
ALTER TABLE "tyre_sets" DROP CONSTRAINT IF EXISTS "tyre_sets_vehicle_id_vehicles_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_sets" ADD CONSTRAINT "tyre_sets_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- vehicle_id: whose vehicle the tyre is on.
ALTER TABLE "tyres" DROP CONSTRAINT IF EXISTS "tyres_vehicle_id_vehicles_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyres" ADD CONSTRAINT "tyres_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- user_id: whose login device: an authentication surface.
ALTER TABLE "user_login_devices" DROP CONSTRAINT IF EXISTS "user_login_devices_user_id_users_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "user_login_devices" ADD CONSTRAINT "user_login_devices_user_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: whose car's checklist.
ALTER TABLE "vehicle_checklists" DROP CONSTRAINT IF EXISTS "vehicle_checklists_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- vehicle_id: whose vehicle was checked.
ALTER TABLE "vehicle_checklists" DROP CONSTRAINT IF EXISTS "vehicle_checklists_vehicle_id_vehicles_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- vehicle_id: what the share discloses.
ALTER TABLE "vehicle_history_shares" DROP CONSTRAINT IF EXISTS "vehicle_history_shares_vehicle_id_vehicles_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_history_shares" ADD CONSTRAINT "vehicle_history_shares_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- vehicle_id: whose vehicle is scheduled.
ALTER TABLE "vehicle_maintenance_schedules" DROP CONSTRAINT IF EXISTS "vehicle_maintenance_schedules_vehicle_id_vehicles_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_maintenance_schedules" ADD CONSTRAINT "vehicle_maintenance_schedules_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- vehicle_id: the vehicle an interest is held in.
ALTER TABLE "vehicle_parties" DROP CONSTRAINT IF EXISTS "vehicle_parties_vehicle_id_vehicles_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_parties" ADD CONSTRAINT "vehicle_parties_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: whose car was walked around.
ALTER TABLE "vehicle_walkarounds" DROP CONSTRAINT IF EXISTS "vehicle_walkarounds_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_walkarounds" ADD CONSTRAINT "vehicle_walkarounds_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- vehicle_id: whose vehicle was walked around.
ALTER TABLE "vehicle_walkarounds" DROP CONSTRAINT IF EXISTS "vehicle_walkarounds_vehicle_id_vehicles_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_walkarounds" ADD CONSTRAINT "vehicle_walkarounds_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- job_card_id: whose car is photographed.
ALTER TABLE "workshop_photos" DROP CONSTRAINT IF EXISTS "workshop_photos_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── Correction to 0188: the per-branch stock row ───────────────────────────

-- part_id: the part whose on-hand stock this row IS (missed in 0188).
ALTER TABLE "part_branch_stock" DROP CONSTRAINT IF EXISTS "part_branch_stock_part_id_parts_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_branch_stock" ADD CONSTRAINT "part_branch_stock_part_fk"
    FOREIGN KEY ("org_id","part_id") REFERENCES "public"."parts"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
