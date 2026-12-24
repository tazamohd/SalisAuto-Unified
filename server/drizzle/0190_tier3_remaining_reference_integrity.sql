/* ADR-009 follow-up 7 — the last single-column keys on tenant-scoped targets.
 *
 *  `0188` converted the money and stock keys, `0189` the ownership and scope
 *  keys. What `0189` left were the 39 references its criterion did not reach:
 *  a child row that names a row *inside* its own parent (a reminder inside its
 *  appointment, a message inside its thread), a row that names a configuration
 *  or catalogue entry (a bay, a template, a supplier), and one branch key.
 *  None of them discloses another organization's data the way
 *  `vehicle_history_shares.vehicle_id` did, which is why they waited. They are
 *  still single-column keys on tenant-scoped targets, so each one still accepts
 *  another organization's id, and after this migration none does.
 *
 *  THE BRANCH KEY. ADR-009 exempted `inventory_movements.stock_branch_id`
 *  outright, as "a branch scope key under another name", on the reasoning that
 *  the restrictive branch policy already enforces branch scope. This migration
 *  converts it, and the ADR's exemption table and follow-up notes are amended
 *  in the same change so the decision record and the database agree. The two
 *  columns named literally `branch_id` (`org_settings`, `part_branch_stock`)
 *  stay exempt and are untouched: they are the scope attribute itself, and the
 *  drift guard excludes them by name.
 *
 *  NEW UNIQUE TARGETS — unlike `0189`, this batch needs them. A composite key
 *  needs `UNIQUE (org_id, id)` on its target; 10 of the 31 targets already
 *  carry one, and the other 21 get one here, named by this repository's
 *  convention, `<table>_org_id_key`. Every one of the 21 has `id` as its sole
 *  primary key, so `(org_id, id)` is unique already and the index cannot fail
 *  on existing rows; it is a second index on an existing guarantee, which is
 *  what makes it a legal foreign-key target.
 *
 *  THE TWO `SET NULL` KEYS. `reorder_rules.last_requisition_id` and
 *  `reorder_rules.preferred_supplier_id` are `ON DELETE SET NULL`, not
 *  `RESTRICT` like the other 37. A composite `ON DELETE SET NULL` nulls EVERY
 *  column of the key, `org_id` included, and `reorder_rules.org_id` is
 *  `NOT NULL` — so the plain form turns a working delete into
 *  `null value in column "org_id" violates not-null constraint`. Verified on
 *  this Postgres 16: the plain form raises exactly that, and the column-list
 *  form `ON DELETE SET NULL ("last_requisition_id")` nulls only the reference
 *  and leaves `org_id` standing. Both keys use the column-list form below, so
 *  deleting a supplier or a requisition still clears the rule's pointer and
 *  still leaves the rule in its organization.
 *
 *  `garage_applications.org_id` IS NULLABLE — deliberately: "Null for a
 *  pre-workspace intake row". Its four children (`organization_activities`,
 *  `_licences`, `_representatives`, `_verification_states`) all have `org_id`
 *  and `application_id` `NOT NULL`, so their composite key requires the
 *  application to carry the same non-null `org_id`. That holds on the write
 *  path: `registration.service.ts` inserts the application with
 *  `orgId: principal.orgId` and the four child sets with that same `orgId` and
 *  `applicationId`, in one transaction, and nothing else writes those tables.
 *  A pre-workspace application has no children to point at it.
 *
 *  NOT VALID, as in `0188` and `0189`: the constraint binds every new row and
 *  every update at once, and existing rows are not scanned, so this migration
 *  does not take a long lock and cannot fail on data already written. Any
 *  pre-existing cross-tenant row therefore survives it. The operator closes
 *  that gap per constraint, after reporting orphans, with
 *
 *    ALTER TABLE "<child>" VALIDATE CONSTRAINT "<name>";
 *
 *  which takes only a `SHARE UPDATE EXCLUSIVE` lock. The orphan report for one
 *  of them, as a worked example:
 *
 *    SELECT c.org_id, c.id, c.thread_id
 *      FROM chat_messages c
 *      LEFT JOIN chat_threads p
 *        ON p.org_id = c.org_id AND p.id = c.thread_id
 *     WHERE c.thread_id IS NOT NULL AND p.id IS NULL;
 *
 *  A row it returns names a thread in another organization (or none); decide
 *  per row whether it is re-pointed or removed before validating. */

-- ── New unique targets: (org_id, id) on the 21 that lacked one ──
CREATE UNIQUE INDEX IF NOT EXISTS "appointment_series_org_id_key" ON "appointment_series" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "appointments_org_id_key" ON "appointments" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "chat_threads_org_id_key" ON "chat_threads" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "checklist_templates_org_id_key" ON "checklist_templates" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "customer_feedback_org_id_key" ON "customer_feedback" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "estimate_lines_org_id_key" ON "estimate_lines" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "garage_applications_org_id_key" ON "garage_applications" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurance_incidents_org_id_key" ON "insurance_incidents" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "job_time_entries_org_id_key" ON "job_time_entries" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "loaner_vehicles_org_id_key" ON "loaner_vehicles" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "maintenance_templates_org_id_key" ON "maintenance_templates" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "marketing_automation_rules_org_id_key" ON "marketing_automation_rules" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "referral_codes_org_id_key" ON "referral_codes" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "service_bays_org_id_key" ON "service_bays" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "storage_slots_org_id_key" ON "storage_slots" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tyre_sets_org_id_key" ON "tyre_sets" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tyres_org_id_key" ON "tyres" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_walkarounds_org_id_key" ON "vehicle_walkarounds" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "workflow_builder_org_id_key" ON "workflow_builder" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "workflow_runs_org_id_key" ON "workflow_runs" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "zatca_egs_units_org_id_key" ON "zatca_egs_units" USING btree ("org_id","id");
--> statement-breakpoint

-- ── Conversions: a row inside its own parent ──
-- appointment_id
ALTER TABLE "appointment_reminders" DROP CONSTRAINT IF EXISTS "appointment_reminders_appointment_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "appointment_reminders" ADD CONSTRAINT "appointment_reminders_appointment_fk"
    FOREIGN KEY ("org_id","appointment_id") REFERENCES "public"."appointments"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- series_id
ALTER TABLE "appointment_series_exceptions" DROP CONSTRAINT IF EXISTS "appointment_series_exceptions_series_id_appointment_series_id_f";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "appointment_series_exceptions" ADD CONSTRAINT "appointment_series_exceptions_series_fk"
    FOREIGN KEY ("org_id","series_id") REFERENCES "public"."appointment_series"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- series_id
ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "appointments_series_id_appointment_series_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "appointments" ADD CONSTRAINT "appointments_series_fk"
    FOREIGN KEY ("org_id","series_id") REFERENCES "public"."appointment_series"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- thread_id
ALTER TABLE "chat_messages" DROP CONSTRAINT IF EXISTS "chat_messages_thread_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_thread_fk"
    FOREIGN KEY ("org_id","thread_id") REFERENCES "public"."chat_threads"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- invoice_line_id
ALTER TABLE "customer_part_warranties" DROP CONSTRAINT IF EXISTS "customer_part_warranties_invoice_line_id_invoice_lines_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_part_warranties" ADD CONSTRAINT "customer_part_warranties_invoice_line_fk"
    FOREIGN KEY ("org_id","invoice_line_id") REFERENCES "public"."invoice_lines"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- version_id
ALTER TABLE "fleet_contract_version_decisions" DROP CONSTRAINT IF EXISTS "fleet_contract_version_decisions_version_id_fleet_contract_vers";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_contract_version_decisions" ADD CONSTRAINT "fleet_contract_version_decisions_version_fk"
    FOREIGN KEY ("org_id","version_id") REFERENCES "public"."fleet_contract_versions"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- version_id
ALTER TABLE "fleet_sla_targets" DROP CONSTRAINT IF EXISTS "fleet_sla_targets_version_id_fleet_contract_versions_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_sla_targets" ADD CONSTRAINT "fleet_sla_targets_version_fk"
    FOREIGN KEY ("org_id","version_id") REFERENCES "public"."fleet_contract_versions"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- incident_id
ALTER TABLE "insurance_incident_parties" DROP CONSTRAINT IF EXISTS "insurance_incident_parties_incident_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_incident_parties" ADD CONSTRAINT "insurance_incident_parties_incident_fk"
    FOREIGN KEY ("org_id","incident_id") REFERENCES "public"."insurance_incidents"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- redoes_job_card_id
ALTER TABLE "job_cards" DROP CONSTRAINT IF EXISTS "job_cards_redoes_job_card_id_job_cards_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_redoes_job_card_fk"
    FOREIGN KEY ("org_id","redoes_job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- estimate_line_id
ALTER TABLE "job_line_progress" DROP CONSTRAINT IF EXISTS "job_line_progress_estimate_line_id_estimate_lines_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_line_progress" ADD CONSTRAINT "job_line_progress_estimate_line_fk"
    FOREIGN KEY ("org_id","estimate_line_id") REFERENCES "public"."estimate_lines"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- job_time_entry_id
ALTER TABLE "job_pauses" DROP CONSTRAINT IF EXISTS "job_pauses_job_time_entry_id_job_time_entries_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_pauses" ADD CONSTRAINT "job_pauses_job_time_entry_fk"
    FOREIGN KEY ("org_id","job_time_entry_id") REFERENCES "public"."job_time_entries"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- rule_id
ALTER TABLE "marketing_automation_runs" DROP CONSTRAINT IF EXISTS "marketing_automation_runs_rule_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "marketing_automation_runs" ADD CONSTRAINT "marketing_automation_runs_rule_fk"
    FOREIGN KEY ("org_id","rule_id") REFERENCES "public"."marketing_automation_rules"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- application_id
ALTER TABLE "organization_activities" DROP CONSTRAINT IF EXISTS "organization_activities_application_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_activities" ADD CONSTRAINT "organization_activities_application_fk"
    FOREIGN KEY ("org_id","application_id") REFERENCES "public"."garage_applications"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- application_id
ALTER TABLE "organization_licences" DROP CONSTRAINT IF EXISTS "organization_licences_application_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_licences" ADD CONSTRAINT "organization_licences_application_fk"
    FOREIGN KEY ("org_id","application_id") REFERENCES "public"."garage_applications"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- application_id
ALTER TABLE "organization_representatives" DROP CONSTRAINT IF EXISTS "organization_representatives_application_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_representatives" ADD CONSTRAINT "organization_representatives_application_fk"
    FOREIGN KEY ("org_id","application_id") REFERENCES "public"."garage_applications"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- application_id
ALTER TABLE "organization_verification_states" DROP CONSTRAINT IF EXISTS "organization_verification_states_application_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_verification_states" ADD CONSTRAINT "organization_verification_states_application_fk"
    FOREIGN KEY ("org_id","application_id") REFERENCES "public"."garage_applications"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- feedback_id
ALTER TABLE "portal_messages" DROP CONSTRAINT IF EXISTS "portal_messages_feedback_id_customer_feedback_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "portal_messages" ADD CONSTRAINT "portal_messages_feedback_fk"
    FOREIGN KEY ("org_id","feedback_id") REFERENCES "public"."customer_feedback"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- appointment_id
ALTER TABLE "reception_queue_entries" DROP CONSTRAINT IF EXISTS "reception_queue_entries_appointment_id_appointments_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reception_queue_entries" ADD CONSTRAINT "reception_queue_entries_appointment_fk"
    FOREIGN KEY ("org_id","appointment_id") REFERENCES "public"."appointments"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- referral_code_id
ALTER TABLE "referrals" DROP CONSTRAINT IF EXISTS "referrals_code_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referral_code_fk"
    FOREIGN KEY ("org_id","referral_code_id") REFERENCES "public"."referral_codes"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- reward_entry_id
ALTER TABLE "referrals" DROP CONSTRAINT IF EXISTS "referrals_reward_entry_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_reward_entry_fk"
    FOREIGN KEY ("org_id","reward_entry_id") REFERENCES "public"."loyalty_entries"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- case_id
ALTER TABLE "repair_case_photos" DROP CONSTRAINT IF EXISTS "repair_case_photos_case_id_repair_cases_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_photos" ADD CONSTRAINT "repair_case_photos_case_fk"
    FOREIGN KEY ("org_id","case_id") REFERENCES "public"."repair_cases"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- slot_id
ALTER TABLE "stored_items" DROP CONSTRAINT IF EXISTS "stored_items_slot_id_storage_slots_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_slot_fk"
    FOREIGN KEY ("org_id","slot_id") REFERENCES "public"."storage_slots"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- tyre_set_id
ALTER TABLE "stored_items" DROP CONSTRAINT IF EXISTS "stored_items_tyre_set_id_tyre_sets_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_tyre_set_fk"
    FOREIGN KEY ("org_id","tyre_set_id") REFERENCES "public"."tyre_sets"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- tyre_id
ALTER TABLE "tyre_measurements" DROP CONSTRAINT IF EXISTS "tyre_measurements_tyre_id_tyres_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_measurements" ADD CONSTRAINT "tyre_measurements_tyre_fk"
    FOREIGN KEY ("org_id","tyre_id") REFERENCES "public"."tyres"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- tyre_set_id
ALTER TABLE "tyre_measurements" DROP CONSTRAINT IF EXISTS "tyre_measurements_tyre_set_id_tyre_sets_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_measurements" ADD CONSTRAINT "tyre_measurements_tyre_set_fk"
    FOREIGN KEY ("org_id","tyre_set_id") REFERENCES "public"."tyre_sets"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- tyre_set_id
ALTER TABLE "tyres" DROP CONSTRAINT IF EXISTS "tyres_tyre_set_id_tyre_sets_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyres" ADD CONSTRAINT "tyres_tyre_set_fk"
    FOREIGN KEY ("org_id","tyre_set_id") REFERENCES "public"."tyre_sets"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- run_id
ALTER TABLE "workflow_run_steps" DROP CONSTRAINT IF EXISTS "workflow_run_steps_run_id_workflow_runs_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workflow_run_steps" ADD CONSTRAINT "workflow_run_steps_run_fk"
    FOREIGN KEY ("org_id","run_id") REFERENCES "public"."workflow_runs"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- part_warranty_id
ALTER TABLE "workshop_photos" DROP CONSTRAINT IF EXISTS "workshop_photos_part_warranty_id_customer_part_warranties_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_part_warranty_fk"
    FOREIGN KEY ("org_id","part_warranty_id") REFERENCES "public"."customer_part_warranties"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- walkaround_id
ALTER TABLE "workshop_photos" DROP CONSTRAINT IF EXISTS "workshop_photos_walkaround_id_vehicle_walkarounds_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_walkaround_fk"
    FOREIGN KEY ("org_id","walkaround_id") REFERENCES "public"."vehicle_walkarounds"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- egs_unit_id
ALTER TABLE "zatca_submissions" DROP CONSTRAINT IF EXISTS "zatca_submissions_egs_unit_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "zatca_submissions" ADD CONSTRAINT "zatca_submissions_egs_unit_fk"
    FOREIGN KEY ("org_id","egs_unit_id") REFERENCES "public"."zatca_egs_units"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── Conversions: configuration, catalogue and resource rows ──
-- canned_job_id
ALTER TABLE "commission_rules" DROP CONSTRAINT IF EXISTS "commission_rules_canned_job_id_canned_jobs_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_rules" ADD CONSTRAINT "commission_rules_canned_job_fk"
    FOREIGN KEY ("org_id","canned_job_id") REFERENCES "public"."canned_jobs"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- bay_id
ALTER TABLE "job_cards" DROP CONSTRAINT IF EXISTS "job_cards_bay_id_service_bays_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_bay_fk"
    FOREIGN KEY ("org_id","bay_id") REFERENCES "public"."service_bays"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- loaner_id
ALTER TABLE "loaner_agreements" DROP CONSTRAINT IF EXISTS "loaner_agreements_loaner_id_loaner_vehicles_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_loaner_fk"
    FOREIGN KEY ("org_id","loaner_id") REFERENCES "public"."loaner_vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- last_requisition_id
ALTER TABLE "reorder_rules" DROP CONSTRAINT IF EXISTS "reorder_rules_last_requisition_id_requisitions_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reorder_rules" ADD CONSTRAINT "reorder_rules_last_requisition_fk"
    FOREIGN KEY ("org_id","last_requisition_id") REFERENCES "public"."requisitions"("org_id","id") ON DELETE SET NULL ("last_requisition_id") NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- preferred_supplier_id
ALTER TABLE "reorder_rules" DROP CONSTRAINT IF EXISTS "reorder_rules_preferred_supplier_id_suppliers_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reorder_rules" ADD CONSTRAINT "reorder_rules_preferred_supplier_fk"
    FOREIGN KEY ("org_id","preferred_supplier_id") REFERENCES "public"."suppliers"("org_id","id") ON DELETE SET NULL ("preferred_supplier_id") NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- template_id
ALTER TABLE "vehicle_checklists" DROP CONSTRAINT IF EXISTS "vehicle_checklists_template_id_checklist_templates_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_template_fk"
    FOREIGN KEY ("org_id","template_id") REFERENCES "public"."checklist_templates"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- template_id
ALTER TABLE "vehicle_maintenance_schedules" DROP CONSTRAINT IF EXISTS "vehicle_maintenance_schedules_template_id_maintenance_templates";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_maintenance_schedules" ADD CONSTRAINT "vehicle_maintenance_schedules_template_fk"
    FOREIGN KEY ("org_id","template_id") REFERENCES "public"."maintenance_templates"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- workflow_id
ALTER TABLE "workflow_runs" DROP CONSTRAINT IF EXISTS "workflow_runs_workflow_id_workflow_builder_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workflow_runs" ADD CONSTRAINT "workflow_runs_workflow_fk"
    FOREIGN KEY ("org_id","workflow_id") REFERENCES "public"."workflow_builder"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── Conversion: the branch scope key ADR-009 had exempted ──
-- stock_branch_id
ALTER TABLE "inventory_movements" DROP CONSTRAINT IF EXISTS "inventory_movements_stock_branch_id_branches_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_stock_branch_fk"
    FOREIGN KEY ("org_id","stock_branch_id") REFERENCES "public"."branches"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
