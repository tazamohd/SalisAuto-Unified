<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/drizzle/*.sql
       - server/src/db/tenant.ts
-->

# Tenant and branch isolation

**Status:** GENERATED · **Source of truth:** the migrations · **Sources as of:** 2026-12-30

## Position

Isolation is a database policy, not a `WHERE` clause. A `WHERE` clause is something a developer has to remember; a policy is something the database applies whether they remembered or not.

**366 tables have row-level security enabled**, all of them with `FORCE` so the migration role that owns the table is subject to the same policies — without `FORCE` the owner silently bypasses isolation. Of 325 tenant-scoped tables, **0 lack a policy**.

## Request context

Set per transaction by the API with `SET LOCAL`. Each reader returns `NULL` when unset, and every policy compares against it — so a connection with no context set sees nothing at all. Failing closed is the only safe default for an isolation primitive.

| Function | Reads |
| --- | --- |
| `app_org()` | `app.org_id` / `app.scope` |
| `app_branch()` | `app.branch_id` / `app.scope` |
| `app_user()` | `app.user_id` / `app.scope` |
| `app_scope()` | `app.scope_id` / `app.scope` |

## Why the narrowing policies are RESTRICTIVE

Multiple PERMISSIVE policies are OR-ed. A "branch scope" permissive policy beside a "tenant scope" one would **widen** access rather than narrow it — a branch-scoped user would read the whole organization. The narrowing policies are therefore RESTRICTIVE, which is AND-ed.

## Policies

| Policy | Applies to | Type | Command | Predicate |
| --- | --- | --- | --- | --- |
| `p_tenant` | every table in the tenant_tables array | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | every table in the tenant_tables array | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_own` | `job_cards` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','self','assigned') OR assigned_tech_id = app_user() OR created_by = app_user()` |
| `r_own` | `appointments` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','self','assigned') OR technician_id = app_user() OR created_by = app_user()` |
| `r_own` | `crm_tasks` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','self','assigned') OR created_by = app_user() OR created_by = app_user()` |
| `r_own` | `user_sessions` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','self','assigned') OR user_id = app_user() OR created_by = app_user()` |
| `p_self` | `organizations` | PERMISSIVE | ALL | `app_scope() = 'platform' OR id = app_org()` |
| `p_tenant_read` | `audit_log` | PERMISSIVE | SELECT | `app_scope() = 'platform' OR org_id = app_org()` |
| `p_tenant_write` | `audit_log` | PERMISSIVE | INSERT | — |
| `p_tenant` | `idempotency_keys` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `p_tenant` | `subscription_requests` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_own` | `job_cards` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','self','assigned') OR created_by = app_user() OR assigned_tech_id IN (SELECT id FROM technicians WHERE user_id = app_user())` |
| `p_tenant` | `public_leads` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `public_leads` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `customer_feedback` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `customer_feedback` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `bank_statements` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `bank_statements` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `saved_reports` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `saved_reports` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `obd_dtc_readings` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `obd_dtc_readings` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `insurance_policies` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `insurance_policies` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `insurance_claims` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `insurance_claims` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `loan_contracts` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `loan_contracts` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `loan_repayments` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `loan_repayments` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `employees` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `employees` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `payroll_runs` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `payroll_runs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `payroll_lines` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `payroll_lines` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `timesheets` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `timesheets` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `leave_requests` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `leave_requests` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `suppliers` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `suppliers` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `requisitions` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `requisitions` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `requisition_lines` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `requisition_lines` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_own` | `job_cards` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR created_by = app_user() OR assigned_tech_id IN (SELECT id FROM technicians WHERE user_id = app_user())` |
| `r_own` | `appointments` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR technician_id = app_user() OR created_by = app_user()` |
| `r_own` | `crm_tasks` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR created_by = app_user()` |
| `p_tenant` | `journal_lines` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `journal_lines` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `journal_lines` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `declined_jobs` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `declined_jobs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `declined_jobs` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `inspection_findings` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `inspection_findings` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_own` | `inspection_findings` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards)` |
| `r_self` | `inspection_findings` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR job_card_id IN (SELECT id FROM job_cards)` |
| `p_tenant` | `inspection_media` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `inspection_media` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_own` | `inspection_media` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards)` |
| `r_self` | `inspection_media` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR job_card_id IN (SELECT id FROM job_cards)` |
| `p_tenant` | `delivery_signoffs` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `delivery_signoffs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_own` | `delivery_signoffs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards)` |
| `r_self` | `delivery_signoffs` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR job_card_id IN (SELECT id FROM job_cards)` |
| `p_tenant` | `canned_jobs` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `canned_jobs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `canned_jobs` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `canned_job_lines` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `canned_job_lines` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `canned_job_lines` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `equipment_warranties` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `equipment_warranties` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `equipment_warranties` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `notifications` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `notifications` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `notifications` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `parts_network_members` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `parts_network_members` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `parts_network_members` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `parts_network_requests` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `parts_network_requests` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `parts_network_requests` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `parts_network_quotations` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `parts_network_quotations` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `parts_network_quotations` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `parts_network_orders` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `parts_network_orders` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `parts_network_orders` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `warehouse_zones` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `warehouse_zones` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `warehouse_zones` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `training_courses` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `training_courses` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `training_courses` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `training_enrolments` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `training_enrolments` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `training_enrolments` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `dashboard_widget_prefs` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `dashboard_widget_prefs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `dashboard_widget_prefs` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `document_sequences` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_self` | `document_sequences` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `credit_notes` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `credit_notes` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `credit_notes` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `credit_note_lines` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `credit_note_lines` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `credit_note_lines` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `credit_note_refunds` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `credit_note_refunds` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `credit_note_refunds` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_platform` | `login_throttle` | PERMISSIVE | ALL | `app_scope() = 'platform'` |
| `r_self` | `login_throttle` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `org_settings` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `org_settings` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `org_settings` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_org_row_write_ins` | `org_settings` | RESTRICTIVE | INSERT | — |
| `r_org_row_write_upd` | `org_settings` | RESTRICTIVE | UPDATE | `branch_id IS NOT NULL OR app_scope() NOT IN ('branch','own','self','assigned','external')` |
| `r_org_row_write_del` | `org_settings` | RESTRICTIVE | DELETE | `branch_id IS NOT NULL OR app_scope() NOT IN ('branch','own','self','assigned','external')` |
| `p_tenant` | `call_logs` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `call_logs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `call_logs` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `supplier_bills` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `supplier_bills` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `supplier_bills` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `supplier_bill_payments` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `supplier_bill_payments` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `supplier_bill_payments` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `time_clock_entries` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `time_clock_entries` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `time_clock_entries` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_own` | `time_clock_entries` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','self','assigned') OR user_id = app_user()` |
| `p_tenant` | `time_clock_policies` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `time_clock_policies` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `time_clock_policies` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `technician_profiles` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `technician_profiles` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `technician_profiles` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_own` | `technician_profiles` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','self','assigned') OR user_id = app_user()` |
| `p_tenant` | `staff_schedules` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `staff_schedules` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `staff_schedules` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_published` | `staff_schedules` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR published` |
| `p_tenant` | `performance_criteria` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `performance_criteria` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `performance_criteria` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `performance_reviews` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `performance_reviews` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `performance_reviews` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_subject_draft` | `performance_reviews` | RESTRICTIVE | ALL | `app_scope() = 'platform' OR status <> 'draft' OR employee_user_id IS NULL OR employee_user_id <> app_user()` |
| `p_tenant` | `ai_org_settings` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `ai_org_settings` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `ai_org_settings` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `ai_prompt_templates` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `ai_prompt_templates` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `ai_prompt_templates` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `ai_threads` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `ai_threads` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `ai_threads` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_owner` | `ai_threads` | RESTRICTIVE | ALL | `app_scope() = 'platform' OR user_id = app_user()` |
| `p_tenant` | `ai_messages` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `ai_messages` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `ai_messages` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_owner` | `ai_messages` | RESTRICTIVE | ALL | `app_scope() = 'platform' OR user_id = app_user()` |
| `p_tenant_read` | `ai_outputs` | PERMISSIVE | SELECT | `app_scope() = 'platform' OR org_id = app_org()` |
| `p_tenant_insert` | `ai_outputs` | PERMISSIVE | INSERT | — |
| `r_branch` | `ai_outputs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `ai_outputs` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `ai_pending_actions` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `ai_pending_actions` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `ai_pending_actions` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_owner` | `ai_pending_actions` | RESTRICTIVE | ALL | `app_scope() = 'platform' OR user_id = app_user()` |
| `p_tenant` | `automation_rules` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `automation_rules` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `automation_rules` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant_read` | `automation_runs` | PERMISSIVE | SELECT | `app_scope() = 'platform' OR org_id = app_org()` |
| `p_tenant_insert` | `automation_runs` | PERMISSIVE | INSERT | — |
| `r_branch` | `automation_runs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `automation_runs` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `damage_assessments` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `damage_assessments` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `damage_assessments` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `service_bays` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `service_bays` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `service_bays` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `vehicle_walkarounds` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `vehicle_walkarounds` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `vehicle_walkarounds` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `workshop_photos` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `workshop_photos` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `workshop_photos` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `checklist_templates` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `checklist_templates` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `checklist_templates` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `vehicle_checklists` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `vehicle_checklists` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `vehicle_checklists` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `tyre_sets` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `tyre_sets` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `tyre_sets` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `tyres` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `tyres` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `tyres` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `tyre_measurements` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `tyre_measurements` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `tyre_measurements` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `storage_slots` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `storage_slots` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `storage_slots` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `stored_items` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `stored_items` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `stored_items` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `loaner_vehicles` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `loaner_vehicles` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `loaner_vehicles` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `loaner_agreements` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `loaner_agreements` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `loaner_agreements` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `vin_decodes` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `vin_decodes` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `vin_decodes` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `tow_providers` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `tow_providers` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `tow_providers` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `tow_trucks` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `tow_trucks` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `tow_trucks` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `tow_requests` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `tow_requests` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `tow_requests` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `estimate_videos` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `estimate_videos` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `estimate_videos` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `loyalty_settings` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `loyalty_settings` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `loyalty_settings` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (true)` |
| `p_tenant` | `loyalty_tiers` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `loyalty_tiers` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `loyalty_tiers` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (true)` |
| `p_tenant` | `loyalty_entries` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `loyalty_entries` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `loyalty_entries` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (customer_id = app_customer())` |
| `p_tenant` | `referral_codes` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `referral_codes` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `referral_codes` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (false)` |
| `p_tenant` | `referrals` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `referrals` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `referrals` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (false)` |
| `p_tenant` | `marketing_automation_rules` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `marketing_automation_rules` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `marketing_automation_rules` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (false)` |
| `p_tenant` | `marketing_automation_runs` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `marketing_automation_runs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `marketing_automation_runs` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (false)` |
| `p_tenant` | `appointment_reminders` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `appointment_reminders` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `appointment_reminders` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (false)` |
| `p_tenant` | `chat_threads` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `chat_threads` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `chat_threads` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (customer_id = app_customer())` |
| `p_tenant` | `chat_messages` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `chat_messages` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `chat_messages` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (thread_id IN (SELECT id FROM chat_threads))` |
| `r_appointment` | `appointment_reminders` | RESTRICTIVE | ALL | `appointment_id IN (SELECT id FROM appointments)` |
| `p_tenant` | `payment_tokens` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `payment_tokens` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `payment_tokens` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR customer_id = app_customer()` |
| `r_holder_only` | `payment_tokens` | RESTRICTIVE | ALL | `app_scope() = 'self'` |
| `p_tenant` | `customer_notifications` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `customer_notifications` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `customer_notifications` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR customer_id = app_customer()` |
| `p_tenant` | `backup_drill_results` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `backup_drill_results` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `backup_drill_results` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_not_platform` | `backup_drill_results` | RESTRICTIVE | ALL | `app_scope() <> 'platform'` |
| `r_self` | `parts` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (customer_visible AND deleted_at IS NULL)` |
| `r_self` | `canned_jobs` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (customer_visible AND active AND deleted_at IS NULL)` |
| `p_tenant` | `document_templates` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `document_templates` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `document_templates` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `documents` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `documents` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `documents` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `franchise_units` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `franchise_units` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `franchise_units` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `workshop_tools` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `workshop_tools` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `workshop_tools` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `workshop_tool_checkouts` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `workshop_tool_checkouts` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `workshop_tool_checkouts` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `sales_playbook_entries` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `sales_playbook_entries` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `sales_playbook_entries` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `zatca_egs_units` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_self` | `zatca_egs_units` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `zatca_submissions` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_self` | `zatca_submissions` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `debit_notes` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `debit_notes` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `debit_notes` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `debit_note_lines` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `debit_note_lines` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `debit_note_lines` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `debit_note_payments` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `debit_note_payments` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `debit_note_payments` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `reorder_rules` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `reorder_rules` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `reorder_rules` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `shipments` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `shipments` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `shipments` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `parts_network_quotes` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `parts_network_quotes` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `parts_network_quotes` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `purchase_tasks` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `purchase_tasks` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `purchase_tasks` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `budgets` | PERMISSIVE | ALL | `"org_id" = current_setting('app.org_id', true)` |
| `r_branch` | `budgets` | RESTRICTIVE | ALL | `"branch_id" IS NULL OR "branch_id" = current_setting('app.branch_id', true) OR current_setting('app.branch_id', true) = ''` |
| `r_self` | `budgets` | RESTRICTIVE | SELECT | `"deleted_at" IS NULL OR "created_by" = current_setting('app.user_id', true)` |
| `p_tenant` | `capital_assets` | PERMISSIVE | ALL | `"org_id" = current_setting('app.org_id', true)` |
| `r_branch` | `capital_assets` | RESTRICTIVE | ALL | `"branch_id" IS NULL OR "branch_id" = current_setting('app.branch_id', true) OR current_setting('app.branch_id', true) = ''` |
| `r_self` | `capital_assets` | RESTRICTIVE | SELECT | `"deleted_at" IS NULL OR "created_by" = current_setting('app.user_id', true)` |
| `p_tenant` | `cash_flow_entries` | PERMISSIVE | ALL | `"org_id" = current_setting('app.org_id', true)` |
| `r_branch` | `cash_flow_entries` | RESTRICTIVE | ALL | `"branch_id" IS NULL OR "branch_id" = current_setting('app.branch_id', true) OR current_setting('app.branch_id', true) = ''` |
| `r_self` | `cash_flow_entries` | RESTRICTIVE | SELECT | `"deleted_at" IS NULL OR "created_by" = current_setting('app.user_id', true)` |
| `p_tenant` | `loss_entries` | PERMISSIVE | ALL | `"org_id" = current_setting('app.org_id', true)` |
| `r_branch` | `loss_entries` | RESTRICTIVE | ALL | `"branch_id" IS NULL OR "branch_id" = current_setting('app.branch_id', true) OR current_setting('app.branch_id', true) = ''` |
| `r_self` | `loss_entries` | RESTRICTIVE | SELECT | `"deleted_at" IS NULL OR "created_by" = current_setting('app.user_id', true)` |
| `p_tenant` | `profit_reports` | PERMISSIVE | ALL | `"org_id" = current_setting('app.org_id', true)` |
| `r_branch` | `profit_reports` | RESTRICTIVE | ALL | `"branch_id" IS NULL OR "branch_id" = current_setting('app.branch_id', true) OR current_setting('app.branch_id', true) = ''` |
| `r_self` | `profit_reports` | RESTRICTIVE | SELECT | `"deleted_at" IS NULL OR "created_by" = current_setting('app.user_id', true)` |
| `p_tenant` | `business_heatmap_cells` | PERMISSIVE | ALL | `"org_id" = current_setting('app.org_id', true)` |
| `r_branch` | `business_heatmap_cells` | RESTRICTIVE | ALL | `"branch_id" IS NULL OR "branch_id" = current_setting('app.branch_id', true) OR current_setting('app.branch_id', true) = ''` |
| `r_self` | `business_heatmap_cells` | RESTRICTIVE | SELECT | `"deleted_at" IS NULL OR "created_by" = current_setting('app.user_id', true)` |
| `p_tenant` | `bi_insights` | PERMISSIVE | ALL | `"org_id" = current_setting('app.org_id', true)` |
| `r_branch` | `bi_insights` | RESTRICTIVE | ALL | `"branch_id" IS NULL OR "branch_id" = current_setting('app.branch_id', true) OR current_setting('app.branch_id', true) = ''` |
| `r_self` | `bi_insights` | RESTRICTIVE | SELECT | `"deleted_at" IS NULL OR "created_by" = current_setting('app.user_id', true)` |
| `p_tenant` | `bi_dashboard_widgets` | PERMISSIVE | ALL | `"org_id" = current_setting('app.org_id', true)` |
| `r_branch` | `bi_dashboard_widgets` | RESTRICTIVE | ALL | `"branch_id" IS NULL OR "branch_id" = current_setting('app.branch_id', true) OR current_setting('app.branch_id', true) = ''` |
| `r_self` | `bi_dashboard_widgets` | RESTRICTIVE | SELECT | `"deleted_at" IS NULL OR "created_by" = current_setting('app.user_id', true)` |
| `p_tenant` | `kpi_snapshots` | PERMISSIVE | ALL | `"org_id" = current_setting('app.org_id', true)` |
| `r_branch` | `kpi_snapshots` | RESTRICTIVE | ALL | `"branch_id" IS NULL OR "branch_id" = current_setting('app.branch_id', true) OR current_setting('app.branch_id', true) = ''` |
| `r_self` | `kpi_snapshots` | RESTRICTIVE | SELECT | `"deleted_at" IS NULL OR "created_by" = current_setting('app.user_id', true)` |
| `p_tenant` | `portal_activities` | PERMISSIVE | ALL | `"org_id" = current_setting('app.org_id', true)` |
| `r_branch` | `portal_activities` | RESTRICTIVE | ALL | `"branch_id" IS NULL OR "branch_id" = current_setting('app.branch_id', true) OR current_setting('app.branch_id', true) = ''` |
| `r_self` | `portal_activities` | RESTRICTIVE | SELECT | `"deleted_at" IS NULL OR "created_by" = current_setting('app.user_id', true)` |
| `p_tenant` | `procurement_reports` | PERMISSIVE | ALL | `"org_id" = current_setting('app.org_id', true)` |
| `r_branch` | `procurement_reports` | RESTRICTIVE | ALL | `"branch_id" IS NULL OR "branch_id" = current_setting('app.branch_id', true) OR current_setting('app.branch_id', true) = ''` |
| `r_self` | `procurement_reports` | RESTRICTIVE | SELECT | `"deleted_at" IS NULL OR "created_by" = current_setting('app.user_id', true)` |
| `p_tenant` | `client_profiles` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `client_profiles` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `client_profiles` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `client_reminders` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `client_reminders` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `client_reminders` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `client_review_chat` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `client_review_chat` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `client_review_chat` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `customer_ltv` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `customer_ltv` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `customer_ltv` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `iso_quality` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `iso_quality` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `iso_quality` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `quality_control` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `quality_control` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `quality_control` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `technician_performance` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `technician_performance` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `technician_performance` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `technician_docs` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `technician_docs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `technician_docs` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `technician_parts` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `technician_parts` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `technician_parts` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `technician_software` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `technician_software` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `technician_software` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `compliance_management` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `compliance_management` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `compliance_management` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `environmental_compliance` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `environmental_compliance` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `environmental_compliance` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `contract_management` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `contract_management` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `contract_management` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `dynamic_pricing` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `dynamic_pricing` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `dynamic_pricing` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `emerging_technologies` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `emerging_technologies` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `emerging_technologies` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `equipment_calibration` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `equipment_calibration` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `equipment_calibration` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `intelligent_price_optimizer` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `intelligent_price_optimizer` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `intelligent_price_optimizer` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `next_gen_technologies` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `next_gen_technologies` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `next_gen_technologies` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `partners_current_account` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `partners_current_account` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `partners_current_account` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `parts_marketplace` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `parts_marketplace` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `parts_marketplace` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `portal_communications` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `portal_communications` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `portal_communications` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `safety_incidents` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `safety_incidents` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `safety_incidents` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `workflow_builder` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `workflow_builder` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `workflow_builder` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `parts_availability` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `parts_availability` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `parts_availability` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_self` | `client_profiles` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (customer_id = app_customer())` |
| `r_self` | `client_reminders` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (customer_id = app_customer())` |
| `r_self` | `client_review_chat` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (customer_id = app_customer())` |
| `p_tenant` | `insurance_incidents` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `insurance_incidents` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `insurance_incidents` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `insurance_incident_parties` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `insurance_incident_parties` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `insurance_incident_parties` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `insurance_case_events` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `insurance_case_events` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `insurance_case_events` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `insurance_repair_authorizations` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `insurance_repair_authorizations` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `insurance_repair_authorizations` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `insurance_claim_supplements` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `insurance_claim_supplements` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `insurance_claim_supplements` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `insurance_providers` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `insurance_providers` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `insurance_providers` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_self` | `insurance_incidents` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR (customer_id = app_customer())` |
| `r_self` | `insurance_claims` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR ( policy_id IS NOT NULL AND policy_id IN (SELECT id FROM insurance_policies) )` |
| `r_self` | `document_sequences` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR doc_type = 'INS-INC'` |
| `r_self` | `insurance_case_events` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR ( incident_id IS NOT NULL AND incident_id IN ( SELECT id FROM insurance_incidents WHERE customer_id = app_customer() ) )` |
| `p_tenant` | `gateway_payments` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `gateway_payments` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `gateway_payments` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `gateway_refunds` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `gateway_refunds` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `gateway_refunds` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `user_mfa` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `user_mfa` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_own` | `user_mfa` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR user_id = app_user()` |
| `r_self` | `user_mfa` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR user_id = app_user()` |
| `p_tenant` | `webauthn_credentials` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `webauthn_credentials` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_own` | `webauthn_credentials` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR user_id = app_user()` |
| `r_self` | `webauthn_credentials` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR user_id = app_user()` |
| `p_tenant` | `org_identity_providers` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `org_identity_providers` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `org_identity_providers` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `user_identities` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `user_identities` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_own` | `user_identities` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR user_id = app_user()` |
| `r_self` | `user_identities` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR user_id = app_user()` |
| `p_tenant` | `org_decisions` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_self` | `org_decisions` | RESTRICTIVE | ALL | `app_scope() NOT IN ('self','external')` |
| `p_tenant` | `budgets` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `budgets` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `budgets` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_external` | `budgets` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `p_tenant` | `reorder_rules` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `reorder_rules` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `reorder_rules` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_external` | `reorder_rules` | RESTRICTIVE | ALL | `app_scope() NOT IN ('self','external')` |
| `p_tenant` | `portal_contact_prefs` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `portal_contact_prefs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `portal_contact_prefs` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR user_id = app_user()` |
| `r_own` | `portal_contact_prefs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR user_id = app_user()` |
| `r_external` | `portal_contact_prefs` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR user_id = app_user()` |
| `p_tenant` | `portal_messages` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `portal_messages` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `portal_messages` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR customer_id = app_customer()` |
| `r_own` | `portal_messages` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned')` |
| `r_external` | `portal_messages` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_own` | `employees` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR user_id = app_user()` |
| `r_own` | `timesheets` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned') OR employee_id IN (SELECT id FROM employees WHERE user_id = app_user())` |
| `r_own` | `payroll_runs` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned')` |
| `r_own` | `payroll_lines` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned')` |
| `r_own` | `leave_requests` | RESTRICTIVE | ALL | `app_scope() NOT IN ('own','assigned')` |
| `r_self` | `org_decisions` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR key LIKE 'portal.%'` |
| `r_external` | `org_decisions` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR key LIKE 'portal.%'` |
| `r_portal_delete` | `org_decisions` | RESTRICTIVE | DELETE | `app_scope() NOT IN ('self','external')` |
| `p_tenant` | `compliance_obligations` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `compliance_obligations` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `compliance_obligations` | RESTRICTIVE | ALL | `app_scope() NOT IN ('self','external')` |
| `p_tenant` | `quality_nonconformities` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `quality_nonconformities` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `quality_nonconformities` | RESTRICTIVE | ALL | `app_scope() NOT IN ('self','external')` |
| `p_tenant` | `waste_disposals` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `waste_disposals` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `waste_disposals` | RESTRICTIVE | ALL | `app_scope() NOT IN ('self','external')` |
| `p_tenant` | `safety_incidents` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `safety_incidents` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `safety_incidents` | RESTRICTIVE | ALL | `app_scope() NOT IN ('self','external')` |
| `p_tenant` | `calibration_equipment` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `calibration_equipment` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `calibration_equipment` | RESTRICTIVE | ALL | `app_scope() NOT IN ('self','external')` |
| `p_tenant` | `calibration_records` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `calibration_records` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `calibration_records` | RESTRICTIVE | ALL | `app_scope() NOT IN ('self','external')` |
| `p_tenant` | `contracts` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `contracts` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `contracts` | RESTRICTIVE | ALL | `app_scope() NOT IN ('self','external')` |
| `r_external` | `compliance_obligations` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `quality_nonconformities` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `waste_disposals` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `safety_incidents` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `calibration_equipment` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `calibration_records` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `contracts` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `p_tenant` | `device_tokens` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_user` | `device_tokens` | RESTRICTIVE | ALL | `user_id = app_user() OR token = app_device_token()` |
| `r_self` | `device_tokens` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR user_id = app_user() OR token = app_device_token()` |
| `p_tenant` | `notification_preferences` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_user` | `notification_preferences` | RESTRICTIVE | ALL | `user_id = app_user()` |
| `r_self` | `notification_preferences` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR user_id = app_user()` |
| `r_external` | `device_tokens` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR user_id = app_user() OR token = app_device_token()` |
| `r_external` | `notification_preferences` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR user_id = app_user()` |
| `p_tenant` | `approval_links` | PERMISSIVE | ALL | `app_scope() = 'platform' OR app_scope() = 'external' OR org_id = app_org()` |
| `r_branch` | `approval_links` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `approval_evidence` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `approval_evidence` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `approval_links` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR estimate_id IN (SELECT id FROM estimates)` |
| `r_self` | `approval_evidence` | RESTRICTIVE | ALL | `app_scope() <> 'self' OR estimate_id IN (SELECT id FROM estimates)` |
| `r_external` | `estimates` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR app_user() = 'public-approval'` |
| `r_external` | `estimate_lines` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR app_user() = 'public-approval'` |
| `r_external` | `customers` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR app_user() = 'public-approval'` |
| `r_external` | `vehicles` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR app_user() = 'public-approval'` |
| `r_external` | `users` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR id = app_user() OR app_user() = 'public-approval'` |
| `r_external` | `approval_links` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR app_user() IN ('public-approval', 'public-approval-lookup')` |
| `r_external` | `approval_evidence` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR app_user() = 'public-approval'` |
| `r_external` | `public_leads` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `approval_links` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR app_user() IN ('public-approval', 'public-approval-lookup', 'approval-reminder-job')` |
| `r_external` | `declined_jobs` | RESTRICTIVE | ALL | `app_scope() <> 'external' OR app_user() = 'public-approval'` |
| `p_tenant` | `rbac_matrix` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `rbac_matrix` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `p_tenant` | `emerging_technologies` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `emerging_technologies` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `emerging_technologies` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `next_gen_technologies` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `next_gen_technologies` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `next_gen_technologies` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `quality_control` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `quality_control` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `quality_control` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `workflow_builder` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `workflow_builder` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `workflow_builder` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_self` | `rbac_matrix` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_external` | `rbac_matrix` | RESTRICTIVE | ALL | `true` |
| `r_external` | `emerging_technologies` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `next_gen_technologies` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `quality_control` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `workflow_builder` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `p_tenant` | `org_access_policy` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `org_access_policy` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `org_access_policy` | RESTRICTIVE | ALL | `true` |
| `r_external` | `org_access_policy` | RESTRICTIVE | ALL | `true` |
| `p_tenant` | `user_access_grants` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `user_access_grants` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `user_access_grants` | RESTRICTIVE | ALL | `true` |
| `r_external` | `user_access_grants` | RESTRICTIVE | ALL | `true` |
| `p_read` | `saas_plans` | PERMISSIVE | SELECT | `true` |
| `p_platform` | `saas_plans` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform'` |
| `r_self` | `saas_plans` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `saas_plans` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `feature_flags` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `feature_flags` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `feature_flags` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `feature_flags` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `appointment_series` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `appointment_series` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `appointment_series` | RESTRICTIVE | ALL | `true` |
| `r_external` | `appointment_series` | RESTRICTIVE | ALL | `true` |
| `p_tenant` | `appointment_series_exceptions` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `appointment_series_exceptions` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `appointment_series_exceptions` | RESTRICTIVE | ALL | `true` |
| `r_external` | `appointment_series_exceptions` | RESTRICTIVE | ALL | `true` |
| `p_tenant` | `customer_notification_preferences` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `customer_notification_preferences` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `customer_notification_preferences` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer())` |
| `p_tenant` | `marketing_consent_records` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `marketing_consent_records` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `marketing_consent_records` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer())` |
| `p_tenant` | `vehicle_driver_documents` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `vehicle_driver_documents` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `vehicle_driver_documents` | RESTRICTIVE | ALL | `true` |
| `r_external` | `vehicle_driver_documents` | RESTRICTIVE | ALL | `true` |
| `p_tenant` | `job_time_entries` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `job_time_entries` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `job_time_entries` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_own` | `job_time_entries` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','self','assigned') OR user_id = (SELECT app_user())` |
| `r_external` | `job_time_entries` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `job_pauses` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `job_pauses` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `job_pauses` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_own` | `job_pauses` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','self','assigned') OR user_id = (SELECT app_user())` |
| `r_external` | `job_pauses` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `job_pause_reasons` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `job_pause_reasons` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `job_pause_reasons` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `job_pause_reasons` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `job_timer_settings` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `job_timer_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `job_timer_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `job_timer_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `commission_rules` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `commission_rules` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `commission_rules` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `commission_rules` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `commission_lines` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `commission_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `commission_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `commission_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `fuel_logs` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `fuel_logs` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `fuel_logs` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `fuel_logs` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `odometer_readings` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `odometer_readings` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `odometer_readings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `odometer_readings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `tenant_feature_flags` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `tenant_feature_flags` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `p_tenant` | `discount_codes` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_self` | `discount_codes` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `discount_code_redemptions` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_self` | `discount_code_redemptions` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `p_tenant` | `fleet_contract_versions` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `fleet_contract_versions` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `fleet_contract_versions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `fleet_contract_versions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `fleet_contract_version_tiers` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `fleet_contract_version_tiers` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `fleet_contract_version_tiers` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `fleet_contract_version_tiers` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `fleet_sla_targets` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `fleet_sla_targets` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `fleet_sla_targets` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `fleet_sla_targets` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `fleet_contract_version_decisions` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `fleet_contract_version_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `fleet_contract_version_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `fleet_contract_version_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `gate_passes` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `gate_passes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `gate_passes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards)` |
| `r_self` | `gate_passes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR job_card_id IN (SELECT id FROM job_cards)` |
| `r_external` | `gate_passes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `drivers` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `drivers` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `drivers` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `drivers` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `vehicle_documents` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `vehicle_documents` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `vehicle_documents` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `vehicle_documents` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `document_expiry_settings` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `document_expiry_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `document_expiry_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `document_expiry_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `expiry_alerts` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `expiry_alerts` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `expiry_alerts` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `expiry_alerts` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `retention_policies` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `retention_policies` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `retention_policies` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `retention_policies` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `retention_runs` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `retention_runs` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `retention_runs` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `retention_runs` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `retention_run_items` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `retention_run_items` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `retention_run_items` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `retention_run_items` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `retention_erasures` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `retention_erasures` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `retention_erasures` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `retention_erasures` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `erasure_requests` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `erasure_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `erasure_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `erasure_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `erasure_request_items` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `erasure_request_items` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `erasure_request_items` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `erasure_request_items` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_self` | `tenant_feature_flags` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_external` | `tenant_feature_flags` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `customer_notification_preferences` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `marketing_consent_records` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `discount_codes` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `r_external` | `discount_code_redemptions` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `p_tenant` | `integration_events` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `integration_events` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `integration_events` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `integration_events` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `vehicle_parties` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `vehicle_parties` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `vehicle_parties` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `vehicle_parties` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `admin_ip_allowlist` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `admin_ip_allowlist` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `admin_ip_allowlist` | RESTRICTIVE | ALL | `true` |
| `r_external` | `admin_ip_allowlist` | RESTRICTIVE | ALL | `true` |
| `p_tenant` | `user_login_devices` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_user` | `user_login_devices` | RESTRICTIVE | ALL | `user_id = (SELECT app_user())` |
| `r_self` | `user_login_devices` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR user_id = (SELECT app_user())` |
| `r_external` | `user_login_devices` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR user_id = (SELECT app_user())` |
| `p_platform` | `impersonation_sessions` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform'` |
| `p_subject_read` | `impersonation_sessions` | PERMISSIVE | SELECT | `subject_user_id = (SELECT app_user())` |
| `p_subject_end` | `impersonation_sessions` | PERMISSIVE | UPDATE | `subject_user_id = (SELECT app_user())` |
| `r_self` | `impersonation_sessions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR subject_user_id = (SELECT app_user())` |
| `r_external` | `impersonation_sessions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR subject_user_id = (SELECT app_user())` |
| `p_tenant` | `organization_activities` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `organization_licences` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `organization_representatives` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `organization_activities` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `organization_licences` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `organization_representatives` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `organization_activities` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `organization_licences` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `organization_representatives` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `organization_activities` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `organization_licences` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `organization_representatives` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `garage_applications` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_self` | `garage_applications` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `garage_applications` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `organization_verification_states` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `organization_verification_states` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `organization_verification_states` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `organization_verification_states` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_read` | `registration_form_definitions` | PERMISSIVE | SELECT | `true` |
| `p_platform` | `registration_form_definitions` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform'` |
| `r_self` | `registration_form_definitions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `registration_form_definitions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_self` | `vehicle_driver_documents` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `vehicle_driver_documents` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `job_assignment_offers` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `job_assignment_offers` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `job_assignment_offers` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_own` | `job_assignment_offers` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','self','assigned') OR user_id = (SELECT app_user())` |
| `r_external` | `job_assignment_offers` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_own` | `job_cards` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR created_by = (SELECT app_user()) OR assigned_tech_id IN (SELECT id FROM technicians WHERE user_id = (SELECT app_user()))` |
| `p_tenant` | `workshop_tool_requests` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `workshop_tool_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `workshop_tool_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `workshop_tool_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `document_expiry_settings` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR (SELECT app_scope()) = 'external' OR org_id = (SELECT app_org())` |
| `r_branch` | `document_expiry_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_external` | `document_expiry_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (SELECT app_user()) = 'expiry-sweep-job'` |
| `p_tenant` | `repair_cases` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `repair_cases` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `repair_cases` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `repair_cases` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `repair_case_lines` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `repair_case_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `repair_case_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `repair_case_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `repair_case_photos` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `repair_case_photos` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `repair_case_photos` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `repair_case_photos` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `repair_case_decisions` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `repair_case_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `repair_case_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `repair_case_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `sales_targets` | PERMISSIVE | ALL | `app_scope() = 'platform' OR org_id = app_org()` |
| `r_branch` | `sales_targets` | RESTRICTIVE | ALL | `app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch()` |
| `r_self` | `sales_targets` | RESTRICTIVE | ALL | `app_scope() <> 'self'` |
| `r_external` | `sales_targets` | RESTRICTIVE | ALL | `app_scope() <> 'external'` |
| `p_tenant` | `workflow_runs` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `workflow_runs` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `workflow_runs` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `workflow_runs` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `workflow_run_steps` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `workflow_run_steps` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `workflow_run_steps` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `workflow_run_steps` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `consent_records` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `consent_records` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `consent_records` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR (subject_kind = 'customer' AND subject_id = (SELECT app_customer())) OR (subject_kind = 'employee' AND subject_id = (SELECT app_user()))` |
| `r_external` | `consent_records` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `pdpl_request_settings` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `pdpl_request_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `pdpl_request_settings` | RESTRICTIVE | ALL | `true` |
| `r_external` | `pdpl_request_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `data_subject_requests` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `data_subject_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `data_subject_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR (subject_kind = 'customer' AND subject_id = (SELECT app_customer())) OR (subject_kind = 'employee' AND subject_id = (SELECT app_user()))` |
| `r_external` | `data_subject_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `sales_targets` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `sales_targets` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `sales_targets` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `sales_targets` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `brand_profiles` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `brand_branch_details` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `branded_documents` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `brand_profiles` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `brand_branch_details` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `branded_documents` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `brand_profiles` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `brand_branch_details` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `branded_documents` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `brand_profiles` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `brand_branch_details` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `branded_documents` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `invoice_summary_rollup` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `invoice_summary_rollup` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `invoice_summary_rollup` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `invoice_summary_rollup` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_self` | `inspection_findings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR (job_card_id IN (SELECT id FROM job_cards) AND review_status IN ('advisor_released','customer_approved','customer_declined'))` |
| `r_self` | `inspection_media` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR (job_card_id IN (SELECT id FROM job_cards) AND finding_id IN (SELECT id FROM inspection_findings))` |
| `p_tenant` | `job_service_moves` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `job_service_moves` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `job_service_moves` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `job_service_moves` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `maintenance_templates` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `maintenance_templates` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `maintenance_templates` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `maintenance_templates` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `vehicle_maintenance_schedules` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `vehicle_maintenance_schedules` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `vehicle_maintenance_schedules` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `vehicle_maintenance_schedules` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `job_holds` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `job_holds` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `job_holds` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards)` |
| `r_self` | `job_holds` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `job_holds` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `reception_queue_entries` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `reception_queue_entries` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id = (SELECT app_branch())` |
| `r_own` | `reception_queue_entries` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `r_self` | `reception_queue_entries` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `reception_queue_entries` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (SELECT app_user()) = 'public-waiting-room'` |
| `r_external_delete` | `reception_queue_entries` | RESTRICTIVE | DELETE | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `waiting_room_displays` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()) OR ((SELECT app_scope()) = 'external' AND (SELECT app_user()) = 'public-waiting-room-lookup')` |
| `r_branch` | `waiting_room_displays` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id = (SELECT app_branch()) OR (SELECT app_user()) = 'public-waiting-room-lookup'` |
| `r_own` | `waiting_room_displays` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `r_self` | `waiting_room_displays` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `waiting_room_displays` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (SELECT app_user()) = 'public-waiting-room-lookup'` |
| `r_external_delete` | `waiting_room_displays` | RESTRICTIVE | DELETE | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `job_cards` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (SELECT app_user()) = 'public-waiting-room'` |
| `r_external_delete` | `job_cards` | RESTRICTIVE | DELETE | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `job_part_requests` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `job_part_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `job_part_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_own` | `job_part_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR requested_by = (SELECT app_user())` |
| `r_external` | `job_part_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `customer_part_warranties` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `customer_part_warranties` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `customer_part_warranties` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `customer_part_warranties` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `part_warranty_claims` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `part_warranty_claims` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `part_warranty_claims` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `part_warranty_claims` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `part_branch_stock` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_self` | `part_branch_stock` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `part_branch_stock` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `vehicle_history_shares` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR (SELECT app_scope()) = 'external' OR org_id = (SELECT app_org())` |
| `r_branch` | `vehicle_history_shares` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `vehicle_history_shares` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR vehicle_id IN (SELECT id FROM vehicles)` |
| `r_external` | `vehicle_history_shares` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR app_user() IN ('public-history','public-history-lookup')` |
| `r_external` | `vehicles` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR app_user() IN ('public-approval','public-history')` |
| `r_external` | `job_cards` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR app_user() = 'public-history'` |
| `r_external` | `invoices` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR app_user() = 'public-history'` |
| `p_tenant` | `service_reminders` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `service_reminders` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `service_reminders` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `service_reminders` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `job_cards` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (SELECT app_user()) IN ('public-waiting-room','public-history')` |
| `r_external` | `vehicles` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (SELECT app_user()) IN ('public-approval','public-history')` |
| `r_external` | `invoices` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (SELECT app_user()) = 'public-history'` |
| `p_tenant` | `job_line_progress` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `job_line_progress` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `job_line_progress` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards)` |
| `r_self` | `job_line_progress` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `job_line_progress` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `vehicle_history_shares` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (SELECT app_user()) IN ('public-history','public-history-lookup')` |
| `r_own` | `job_cards` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR created_by = (SELECT app_user()) OR assigned_tech_id IN (SELECT id FROM technicians WHERE user_id = (SELECT app_user())) OR (assigned_tech_id IS NULL AND updated_by = (SELECT app_user()))` |
| `p_tenant` | `account_groups` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `account_groups` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `account_groups` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `account_groups` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `daily_closes` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `daily_closes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id = (SELECT app_branch())` |
| `r_own` | `daily_closes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `r_self` | `daily_closes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `daily_closes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `account_journals` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `account_journals` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `account_journals` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `account_journals` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `company_accounting_settings` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `company_accounting_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `company_accounting_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `company_accounting_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `journal_sequences` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_self` | `journal_sequences` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `journal_sequences` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `journal_entry_payment_state` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `journal_entry_payment_state` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `journal_entry_payment_state` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `journal_entry_payment_state` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `journal_line_reconcile_state` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `journal_line_reconcile_state` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `journal_line_reconcile_state` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `journal_line_reconcile_state` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `payment_terms` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `payment_terms` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `payment_terms` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `payment_terms` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `partners` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `partners` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `partners` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer())` |
| `r_external` | `partners` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `account_taxes` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `account_taxes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `account_taxes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `account_taxes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `tax_grids` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `tax_grids` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `tax_grids` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `tax_grids` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `account_tax_grids` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `account_tax_grids` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `account_tax_grids` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `account_tax_grids` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `payment_method_lines` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `payment_method_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `payment_method_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `payment_method_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `account_payments` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `account_payments` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `account_payments` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `account_payments` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `journal_line_partial_reconciles` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `journal_line_partial_reconciles` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `journal_line_partial_reconciles` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `journal_line_partial_reconciles` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `odoo_external_ids` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `odoo_external_ids` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `odoo_external_ids` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `odoo_external_ids` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `parts_network_request_lines` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `parts_network_request_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `parts_network_request_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `parts_network_request_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (request_id IN (SELECT id FROM parts_network_requests))` |
| `p_tenant` | `parts_network_quotation_lines` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `parts_network_quotation_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `parts_network_quotation_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `parts_network_quotation_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (quotation_id IN (SELECT id FROM parts_network_quotations))` |
| `p_tenant` | `parts_network_order_lines` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `parts_network_order_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `parts_network_order_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `parts_network_order_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (order_id IN (SELECT id FROM parts_network_orders))` |
| `p_tenant` | `parts_catalog_lookups` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `parts_catalog_lookups` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `parts_catalog_lookups` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `parts_catalog_lookups` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `part_catalog_references` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `part_catalog_references` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `part_catalog_references` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `part_catalog_references` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `fiscal_periods` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `fiscal_periods` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `fiscal_periods` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `fiscal_periods` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `year_end_closes` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `year_end_closes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `year_end_closes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `year_end_closes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `workflow_definitions` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `workflow_definitions` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `workflow_definitions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `workflow_definitions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `plans_read` | `plans` | PERMISSIVE | SELECT | `true` |
| `plans_platform_write` | `plans` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform'` |
| `r_self` | `plans` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `platform_only` | `supplier_applications` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform'` |
| `r_self` | `supplier_applications` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `platform_only` | `system_health` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform'` |
| `r_self` | `system_health` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `platform_only` | `otp_challenges` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform') -- WITH CHECK ((SELECT app_scope()) = 'platform'` |
| `r_self` | `otp_challenges` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self') -- WITH CHECK ((SELECT app_scope()) <> 'self'` |
| `r_external` | `plans` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `supplier_applications` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `system_health` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `fleet_estimate_decisions` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `fleet_estimate_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `fleet_estimate_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR fleet_id = (SELECT app_fleet())` |
| `r_external` | `fleet_estimate_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `user_prefs` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_self` | `user_prefs` | RESTRICTIVE | ALL | `user_id = (SELECT app_user())` |
| `r_own` | `user_prefs` | RESTRICTIVE | ALL | `user_id = (SELECT app_user())` |
| `r_external` | `user_prefs` | RESTRICTIVE | ALL | `user_id = (SELECT app_user())` |
| `r_self` | `erasure_requests` | RESTRICTIVE | SELECT | `(SELECT app_scope()) <> 'self'` |
| `r_self_file` | `erasure_requests` | RESTRICTIVE | INSERT | — |
| `r_self_update` | `erasure_requests` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) <> 'self'` |
| `r_self_delete` | `erasure_requests` | RESTRICTIVE | DELETE | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `branches` | RESTRICTIVE | SELECT | `(SELECT app_scope()) <> 'self' OR id = (SELECT branch_id FROM customers WHERE id = (SELECT app_customer()))` |
| `r_self_insert` | `branches` | RESTRICTIVE | INSERT | — |
| `r_self_update` | `branches` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) <> 'self'` |
| `r_self_delete` | `branches` | RESTRICTIVE | DELETE | `(SELECT app_scope()) <> 'self'` |
| `platform_only` | `otp_challenges` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform'` |
| `r_self` | `otp_challenges` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `otp_challenges` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `platform_only` | `auth_challenges` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform'` |
| `r_self` | `auth_challenges` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `auth_challenges` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `automation_events` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `automation_events` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `automation_events` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `automation_events` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `employee_cost_profiles` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `employee_cost_profiles` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `employee_cost_profiles` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `r_self` | `employee_cost_profiles` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `employee_cost_profiles` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `employee_cost_lines` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `employee_cost_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `employee_cost_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `r_self` | `employee_cost_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `employee_cost_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `customer_pins` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_self` | `customer_pins` | RESTRICTIVE | ALL | `(SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user())` |
| `r_own` | `customer_pins` | RESTRICTIVE | ALL | `(SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user())` |
| `r_external` | `customer_pins` | RESTRICTIVE | ALL | `(SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user())` |
| `p_tenant` | `customer_pin_devices` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_self` | `customer_pin_devices` | RESTRICTIVE | ALL | `(SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user())` |
| `r_own` | `customer_pin_devices` | RESTRICTIVE | ALL | `(SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user())` |
| `r_external` | `customer_pin_devices` | RESTRICTIVE | ALL | `(SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user())` |
| `p_tenant` | `bank_accounts` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `bank_accounts` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `bank_accounts` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `bank_accounts` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `arrival_signoffs` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `arrival_signoffs` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `arrival_signoffs` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards)` |
| `r_self` | `arrival_signoffs` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR job_card_id IN (SELECT id FROM job_cards)` |
| `r_external` | `arrival_signoffs` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `job_card_notes` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `job_card_notes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `job_card_notes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards)` |
| `r_self` | `job_card_notes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `job_card_notes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `appointment_services` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `appointment_services` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `appointment_services` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR appointment_id IN (SELECT id FROM appointments)` |
| `r_self` | `appointment_services` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self' OR appointment_id IN (SELECT id FROM appointments)` |
| `r_external` | `appointment_services` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_own_select` | `job_part_requests` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('own','assigned') OR requested_by = (SELECT app_user()) OR ( status = 'issued' AND job_card_id IN (SELECT id FROM job_cards WHERE deleted_at IS NULL) )` |
| `r_own_insert` | `job_part_requests` | RESTRICTIVE | INSERT | — |
| `r_own_update` | `job_part_requests` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('own','assigned') OR requested_by = (SELECT app_user())` |
| `r_own_delete` | `job_part_requests` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('own','assigned') OR requested_by = (SELECT app_user())` |
| `r_self` | `gateway_payments` | RESTRICTIVE | SELECT | `(SELECT app_scope()) <> 'self' OR invoice_id IN (SELECT id FROM invoices)` |
| `r_self_insert` | `gateway_payments` | RESTRICTIVE | INSERT | — |
| `r_self_update` | `gateway_payments` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) <> 'self'` |
| `r_self_delete` | `gateway_payments` | RESTRICTIVE | DELETE | `(SELECT app_scope()) <> 'self'` |
| `p_tenant` | `shift_templates` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `shift_templates` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `shift_templates` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `r_self` | `shift_templates` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `shift_templates` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `rotation_patterns` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `rotation_patterns` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `rotation_patterns` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `r_self` | `rotation_patterns` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `rotation_patterns` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `rotation_pattern_days` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `rotation_pattern_days` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `rotation_pattern_days` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `r_self` | `rotation_pattern_days` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `rotation_pattern_days` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `rotation_assignments` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `rotation_assignments` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `rotation_assignments` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `r_self` | `rotation_assignments` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `rotation_assignments` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `certificate_types` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `certificate_types` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `certificate_types` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `certificate_types` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_own` | `certificate_types` | RESTRICTIVE | ALL | `true` |
| `r_own_delete` | `certificate_types` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `p_tenant` | `employee_certificates` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `employee_certificates` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR employee_id IN (SELECT id FROM employees)` |
| `r_self` | `employee_certificates` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `employee_certificates` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_own` | `employee_certificates` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR employee_id IN (SELECT id FROM employees WHERE user_id = (SELECT app_user()) AND deleted_at IS NULL)` |
| `r_own_delete` | `employee_certificates` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `r_own` | `expiry_alerts` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR subject_kind <> 'certificate'` |
| `p_tenant` | `training_sessions` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_self` | `training_sessions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `training_sessions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_own` | `training_sessions` | RESTRICTIVE | ALL | `true` |
| `r_own_delete` | `training_sessions` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `r_branch` | `training_sessions` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR id IN (SELECT e.session_id FROM training_enrolments e WHERE e.employee_id IN (SELECT id FROM employees WHERE user_id = (SELECT app_user()) AND deleted_at IS NULL))` |
| `r_branch_update` | `training_sessions` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `training_sessions` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `training_enrolments` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR employee_id IN (SELECT id FROM employees WHERE user_id = (SELECT app_user()) AND deleted_at IS NULL)` |
| `r_own` | `training_enrolments` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR employee_id IN (SELECT id FROM employees WHERE user_id = (SELECT app_user()) AND deleted_at IS NULL)` |
| `r_own_delete` | `training_enrolments` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `p_tenant` | `job_guide_steps` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `job_guide_steps` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_own` | `job_guide_steps` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards)` |
| `r_self` | `job_guide_steps` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `job_guide_steps` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_branch` | `customers` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND id = (SELECT app_customer()))` |
| `r_branch_insert` | `customers` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `customers` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND id = (SELECT app_customer()))` |
| `r_branch_delete` | `customers` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `vehicles` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `vehicles` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `vehicles` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `vehicles` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `appointments` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `appointments` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `appointments` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `appointments` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `job_cards` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `job_cards` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `job_cards` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `job_cards` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `estimates` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `estimates` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `estimates` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_delete` | `estimates` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `invoices` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `invoices` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `invoices` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `invoices` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `customer_feedback` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `customer_feedback` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `customer_feedback` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `customer_feedback` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `portal_messages` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `portal_messages` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `portal_messages` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `portal_messages` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `chat_threads` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `chat_threads` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `chat_threads` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `chat_threads` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `loyalty_entries` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `loyalty_entries` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `loyalty_entries` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `loyalty_entries` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `loan_contracts` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `loan_contracts` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `loan_contracts` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `loan_contracts` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `insurance_policies` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `insurance_policies` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `insurance_policies` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `insurance_policies` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `insurance_incidents` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer()))` |
| `r_branch_insert` | `insurance_incidents` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `insurance_incidents` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `insurance_incidents` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `estimate_lines` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND estimate_id IN (SELECT id FROM estimates WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `estimate_lines` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `estimate_lines` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `estimate_lines` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `approval_links` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND estimate_id IN (SELECT id FROM estimates WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `approval_links` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `approval_links` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND estimate_id IN (SELECT id FROM estimates WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_delete` | `approval_links` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `approval_evidence` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND estimate_id IN (SELECT id FROM estimates WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `approval_evidence` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `approval_evidence` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `approval_evidence` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `invoice_lines` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND invoice_id IN (SELECT id FROM invoices WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `invoice_lines` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `invoice_lines` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `invoice_lines` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `inspection_findings` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `inspection_findings` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `inspection_findings` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_delete` | `inspection_findings` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `inspection_media` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `inspection_media` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `inspection_media` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `inspection_media` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `gate_passes` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `gate_passes` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `gate_passes` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `gate_passes` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `delivery_signoffs` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `delivery_signoffs` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `delivery_signoffs` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `delivery_signoffs` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `chat_messages` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND thread_id IN (SELECT id FROM chat_threads WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `chat_messages` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `chat_messages` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `chat_messages` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `appointment_services` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND appointment_id IN (SELECT id FROM appointments WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `appointment_services` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `appointment_services` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `appointment_services` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `gateway_payments` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND invoice_id IN (SELECT id FROM invoices WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `gateway_payments` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `gateway_payments` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `gateway_payments` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `arrival_signoffs` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `arrival_signoffs` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `arrival_signoffs` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `arrival_signoffs` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `insurance_claims` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND policy_id IN (SELECT id FROM insurance_policies WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `insurance_claims` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `insurance_claims` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `insurance_claims` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `insurance_case_events` | RESTRICTIVE | SELECT | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()) OR ((SELECT app_scope()) = 'self' AND incident_id IN (SELECT id FROM insurance_incidents WHERE customer_id = (SELECT app_customer())))` |
| `r_branch_insert` | `insurance_case_events` | RESTRICTIVE | INSERT | — |
| `r_branch_update` | `insurance_case_events` | RESTRICTIVE | UPDATE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch_delete` | `insurance_case_events` | RESTRICTIVE | DELETE | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `p_tenant` | `card_accounts` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_self` | `card_accounts` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `card_accounts` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_own` | `card_accounts` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `p_tenant` | `branch_card_accounts` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `branch_card_accounts` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id = (SELECT app_branch())` |
| `r_self` | `branch_card_accounts` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `branch_card_accounts` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_own` | `branch_card_accounts` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned')` |
| `p_tenant` | `customer_notes` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `customer_notes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_customer` | `customer_notes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','assigned') OR customer_id IN (SELECT id FROM customers)` |
| `r_self` | `customer_notes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `customer_notes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_own` | `appointments` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('own','assigned') OR created_by = (SELECT app_user()) OR technician_id IN (SELECT id FROM technicians WHERE user_id = (SELECT app_user()))` |
| `p_tenant` | `campaign_messages` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `campaign_messages` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_customer` | `campaign_messages` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','assigned') OR customer_id IN (SELECT id FROM customers)` |
| `r_self` | `campaign_messages` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `campaign_messages` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `campaign_settings` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR (SELECT app_scope()) = 'external' OR org_id = (SELECT app_org())` |
| `r_branch` | `campaign_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `campaign_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `campaign_settings` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external' OR (SELECT app_user()) = 'campaign-send-job'` |
| `p_tenant` | `estimate_versions` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `estimate_approvals` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `qc_rounds` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `qc_round_items` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `estimate_versions` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `estimate_approvals` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `qc_rounds` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `qc_round_items` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `estimate_versions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `estimate_approvals` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `qc_rounds` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `qc_round_items` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `estimate_versions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `estimate_approvals` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `qc_rounds` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `qc_round_items` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `parts_requests` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `parts_line_prices` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `rfqs` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `rfq_suppliers` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `supplier_quotes` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `parts_customer_approvals` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `goods_receipts` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `goods_receipt_lines` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `supplier_invoice_lines` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `supplier_returns` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `supplier_credit_notes_expected` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `parts_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `parts_line_prices` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `rfqs` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `rfq_suppliers` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `supplier_quotes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `parts_customer_approvals` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `goods_receipts` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `goods_receipt_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `supplier_invoice_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `supplier_returns` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `supplier_credit_notes_expected` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `parts_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `parts_line_prices` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `rfqs` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `rfq_suppliers` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `supplier_quotes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `parts_customer_approvals` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `goods_receipts` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `goods_receipt_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `supplier_invoice_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `supplier_returns` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `supplier_credit_notes_expected` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `parts_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `parts_line_prices` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `rfqs` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `rfq_suppliers` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `supplier_quotes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `parts_customer_approvals` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `goods_receipts` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `goods_receipt_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `supplier_invoice_lines` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `supplier_returns` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `supplier_credit_notes_expected` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `payment_allocations` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `invoice_disputes` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `short_pays` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `payment_allocations` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `invoice_disputes` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `short_pays` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `payment_allocations` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `invoice_disputes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `short_pays` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `payment_allocations` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `invoice_disputes` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `short_pays` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `fleet_service_requests` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `fleet_job_details` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `fleet_service_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `fleet_job_details` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `fleet_service_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `fleet_job_details` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `fleet_service_requests` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `fleet_job_details` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `fleet_release_overrides` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `fleet_pickup_checks` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `fleet_release_overrides` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `fleet_pickup_checks` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `fleet_release_overrides` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `fleet_pickup_checks` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `fleet_release_overrides` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `fleet_pickup_checks` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `fleet_events` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `fleet_events` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `fleet_events` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `fleet_events` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `fleet_statements` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `fleet_payment_notices` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `fleet_statements` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `fleet_payment_notices` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `fleet_statements` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `fleet_payment_notices` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `fleet_statements` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `fleet_payment_notices` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `p_tenant` | `insurance_claim_decisions` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `p_tenant` | `insurance_remittances` | PERMISSIVE | ALL | `(SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org())` |
| `r_branch` | `insurance_claim_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_branch` | `insurance_remittances` | RESTRICTIVE | ALL | `(SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())` |
| `r_self` | `insurance_claim_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_self` | `insurance_remittances` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'self'` |
| `r_external` | `insurance_claim_decisions` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |
| `r_external` | `insurance_remittances` | RESTRICTIVE | ALL | `(SELECT app_scope()) <> 'external'` |

## Triggers

| Trigger | Table | Function | Migration |
| --- | --- | --- | --- |
| `organizations_bump_version` | `organizations` | `bump_version` | `server/drizzle/0001_rls.sql` |
| `audit_log_no_update` | `audit_log` | `audit_log_is_immutable` | `server/drizzle/0001_rls.sql` |
| `audit_log_no_delete` | `audit_log` | `audit_log_is_immutable` | `server/drizzle/0001_rls.sql` |
| `<table>_bump_version` | `every table in the tenant_tables array` | `bump_version` | `server/drizzle/0001_rls.sql` |
| `public_leads_bump_version` | `public_leads` | `bump_version` | `server/drizzle/0004_crm_fleet_feedback.sql` |
| `customer_feedback_bump_version` | `customer_feedback` | `bump_version` | `server/drizzle/0004_crm_fleet_feedback.sql` |
| `bank_statements_bump_version` | `bank_statements` | `bump_version` | `server/drizzle/0005_bank_statements_saved_reports.sql` |
| `saved_reports_bump_version` | `saved_reports` | `bump_version` | `server/drizzle/0005_bank_statements_saved_reports.sql` |
| `obd_dtc_readings_bump_version` | `obd_dtc_readings` | `bump_version` | `server/drizzle/0006_obd_dtc_readings.sql` |
| `insurance_policies_bump_version` | `insurance_policies` | `bump_version` | `server/drizzle/0007_insurance.sql` |
| `insurance_claims_bump_version` | `insurance_claims` | `bump_version` | `server/drizzle/0007_insurance.sql` |
| `loan_contracts_bump_version` | `loan_contracts` | `bump_version` | `server/drizzle/0008_loans.sql` |
| `loan_repayments_bump_version` | `loan_repayments` | `bump_version` | `server/drizzle/0008_loans.sql` |
| `employees_bump_version` | `employees` | `bump_version` | `server/drizzle/0009_hr.sql` |
| `payroll_runs_bump_version` | `payroll_runs` | `bump_version` | `server/drizzle/0009_hr.sql` |
| `payroll_lines_bump_version` | `payroll_lines` | `bump_version` | `server/drizzle/0009_hr.sql` |
| `timesheets_bump_version` | `timesheets` | `bump_version` | `server/drizzle/0009_hr.sql` |
| `leave_requests_bump_version` | `leave_requests` | `bump_version` | `server/drizzle/0009_hr.sql` |
| `suppliers_bump_version` | `suppliers` | `bump_version` | `server/drizzle/0010_procurement.sql` |
| `requisitions_bump_version` | `requisitions` | `bump_version` | `server/drizzle/0010_procurement.sql` |
| `requisition_lines_bump_version` | `requisition_lines` | `bump_version` | `server/drizzle/0010_procurement.sql` |
| `audit_log_no_update` | `audit_log` | `audit_log_is_immutable` | `server/drizzle/0011_audit_log_statement_immutability.sql` |
| `audit_log_no_delete` | `audit_log` | `audit_log_is_immutable` | `server/drizzle/0011_audit_log_statement_immutability.sql` |
| `audit_log_no_truncate` | `audit_log` | `audit_log_is_immutable` | `server/drizzle/0011_audit_log_statement_immutability.sql` |
| `journal_lines_bump_version` | `journal_lines` | `bump_version` | `server/drizzle/0015_journal_lines.sql` |
| `declined_jobs_bump_version` | `declined_jobs` | `bump_version` | `server/drizzle/0017_declined_jobs.sql` |
| `inspection_findings_bump_version` | `inspection_findings` | `bump_version` | `server/drizzle/0018_inspection_findings.sql` |
| `inspection_media_bump_version` | `inspection_media` | `bump_version` | `server/drizzle/0018_inspection_findings.sql` |
| `delivery_signoffs_bump_version` | `delivery_signoffs` | `bump_version` | `server/drizzle/0019_delivery_signoff.sql` |
| `canned_jobs_bump_version` | `canned_jobs` | `bump_version` | `server/drizzle/0020_canned_jobs.sql` |
| `canned_job_lines_bump_version` | `canned_job_lines` | `bump_version` | `server/drizzle/0020_canned_jobs.sql` |
| `equipment_warranties_bump_version` | `equipment_warranties` | `bump_version` | `server/drizzle/0022_equipment_warranties.sql` |
| `notifications_bump_version` | `notifications` | `bump_version` | `server/drizzle/0023_notifications.sql` |
| `parts_network_members_bump_version` | `parts_network_members` | `bump_version` | `server/drizzle/0024_parts_network.sql` |
| `parts_network_requests_bump_version` | `parts_network_requests` | `bump_version` | `server/drizzle/0024_parts_network.sql` |
| `parts_network_quotations_bump_version` | `parts_network_quotations` | `bump_version` | `server/drizzle/0024_parts_network.sql` |
| `parts_network_orders_bump_version` | `parts_network_orders` | `bump_version` | `server/drizzle/0024_parts_network.sql` |
| `warehouse_zones_bump_version` | `warehouse_zones` | `bump_version` | `server/drizzle/0025_warehouse_zones.sql` |
| `training_courses_bump_version` | `training_courses` | `bump_version` | `server/drizzle/0026_training_lms.sql` |
| `training_enrolments_bump_version` | `training_enrolments` | `bump_version` | `server/drizzle/0026_training_lms.sql` |
| `dashboard_widget_prefs_bump_version` | `dashboard_widget_prefs` | `bump_version` | `server/drizzle/0028_dashboard_widget_prefs.sql` |
| `document_sequences_monotonic` | `document_sequences` | `document_sequences_monotonic` | `server/drizzle/0029_document_sequences.sql` |
| `document_sequences_no_delete` | `document_sequences` | `document_sequences_no_delete` | `server/drizzle/0029_document_sequences.sql` |
| `document_sequences_no_truncate` | `document_sequences` | `document_sequences_no_delete` | `server/drizzle/0029_document_sequences.sql` |
| `credit_notes_bump_version` | `credit_notes` | `bump_version` | `server/drizzle/0032_credit_notes.sql` |
| `credit_note_lines_bump_version` | `credit_note_lines` | `bump_version` | `server/drizzle/0032_credit_notes.sql` |
| `credit_note_refunds_bump_version` | `credit_note_refunds` | `bump_version` | `server/drizzle/0032_credit_notes.sql` |
| `org_settings_bump_version` | `org_settings` | `bump_version` | `server/drizzle/0035_org_settings.sql` |
| `organizations_status_platform_only` | `organizations` | `organizations_status_is_platform_only` | `server/drizzle/0036_platform_admin.sql` |
| `call_logs_bump_version` | `call_logs` | `bump_version` | `server/drizzle/0037_call_logs.sql` |
| `supplier_bills_bump_version` | `supplier_bills` | `bump_version` | `server/drizzle/0038_supplier_bills.sql` |
| `supplier_bill_payments_bump_version` | `supplier_bill_payments` | `bump_version` | `server/drizzle/0038_supplier_bills.sql` |
| `time_clock_entries_bump_version` | `time_clock_entries` | `bump_version` | `server/drizzle/0039_time_clock.sql` |
| `time_clock_policies_bump_version` | `time_clock_policies` | `bump_version` | `server/drizzle/0039_time_clock.sql` |
| `technician_profiles_bump_version` | `technician_profiles` | `bump_version` | `server/drizzle/0039_time_clock.sql` |
| `staff_schedules_bump_version` | `staff_schedules` | `bump_version` | `server/drizzle/0040_staff_scheduling_reviews.sql` |
| `performance_criteria_bump_version` | `performance_criteria` | `bump_version` | `server/drizzle/0040_staff_scheduling_reviews.sql` |
| `performance_reviews_bump_version` | `performance_reviews` | `bump_version` | `server/drizzle/0040_staff_scheduling_reviews.sql` |
| `employees_user_link_to_reviews` | `employees` | `performance_reviews_follow_employee_link` | `server/drizzle/0040_staff_scheduling_reviews.sql` |
| `employees_no_self_link` | `employees` | `employees_no_self_link` | `server/drizzle/0040_staff_scheduling_reviews.sql` |
| `ai_org_settings_bump_version` | `ai_org_settings` | `bump_version` | `server/drizzle/0041_ai_platform.sql` |
| `ai_prompt_templates_bump_version` | `ai_prompt_templates` | `bump_version` | `server/drizzle/0041_ai_platform.sql` |
| `ai_threads_bump_version` | `ai_threads` | `bump_version` | `server/drizzle/0041_ai_platform.sql` |
| `ai_messages_bump_version` | `ai_messages` | `bump_version` | `server/drizzle/0041_ai_platform.sql` |
| `ai_pending_actions_bump_version` | `ai_pending_actions` | `bump_version` | `server/drizzle/0041_ai_platform.sql` |
| `automation_rules_bump_version` | `automation_rules` | `bump_version` | `server/drizzle/0041_ai_platform.sql` |
| `damage_assessments_bump_version` | `damage_assessments` | `bump_version` | `server/drizzle/0041_ai_platform.sql` |
| `ai_outputs_no_update` | `ai_outputs` | `ai_log_is_immutable` | `server/drizzle/0041_ai_platform.sql` |
| `ai_outputs_no_delete` | `ai_outputs` | `ai_log_is_immutable` | `server/drizzle/0041_ai_platform.sql` |
| `ai_outputs_no_truncate` | `ai_outputs` | `ai_log_is_immutable` | `server/drizzle/0041_ai_platform.sql` |
| `automation_runs_no_update` | `automation_runs` | `ai_log_is_immutable` | `server/drizzle/0041_ai_platform.sql` |
| `automation_runs_no_delete` | `automation_runs` | `ai_log_is_immutable` | `server/drizzle/0041_ai_platform.sql` |
| `automation_runs_no_truncate` | `automation_runs` | `ai_log_is_immutable` | `server/drizzle/0041_ai_platform.sql` |
| `service_bays_bump_version` | `service_bays` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `vehicle_walkarounds_bump_version` | `vehicle_walkarounds` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `workshop_photos_bump_version` | `workshop_photos` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `checklist_templates_bump_version` | `checklist_templates` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `vehicle_checklists_bump_version` | `vehicle_checklists` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `tyre_sets_bump_version` | `tyre_sets` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `tyres_bump_version` | `tyres` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `tyre_measurements_bump_version` | `tyre_measurements` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `tyre_measurements_no_update` | `tyre_measurements` | `tyre_measurements_is_immutable` | `server/drizzle/0042_workshop_ops_a.sql` |
| `tyre_measurements_no_delete` | `tyre_measurements` | `tyre_measurements_is_immutable` | `server/drizzle/0042_workshop_ops_a.sql` |
| `storage_slots_bump_version` | `storage_slots` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `stored_items_bump_version` | `stored_items` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `loaner_vehicles_bump_version` | `loaner_vehicles` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `loaner_agreements_bump_version` | `loaner_agreements` | `bump_version` | `server/drizzle/0042_workshop_ops_a.sql` |
| `vin_decodes_bump_version` | `vin_decodes` | `bump_version` | `server/drizzle/0043_workshop_ops_b.sql` |
| `tow_providers_bump_version` | `tow_providers` | `bump_version` | `server/drizzle/0043_workshop_ops_b.sql` |
| `tow_trucks_bump_version` | `tow_trucks` | `bump_version` | `server/drizzle/0043_workshop_ops_b.sql` |
| `tow_requests_bump_version` | `tow_requests` | `bump_version` | `server/drizzle/0043_workshop_ops_b.sql` |
| `estimate_videos_bump_version` | `estimate_videos` | `bump_version` | `server/drizzle/0043_workshop_ops_b.sql` |
| `loyalty_entries_guard` | `loyalty_entries` | `loyalty_entries_guard` | `server/drizzle/0044_crm_loyalty.sql` |
| `loyalty_entries_no_update` | `loyalty_entries` | `reject_append_only_mutation` | `server/drizzle/0044_crm_loyalty.sql` |
| `loyalty_entries_no_delete` | `loyalty_entries` | `reject_append_only_mutation` | `server/drizzle/0044_crm_loyalty.sql` |
| `loyalty_entries_no_truncate` | `loyalty_entries` | `reject_append_only_mutation` | `server/drizzle/0044_crm_loyalty.sql` |
| `marketing_automation_runs_no_update` | `marketing_automation_runs` | `reject_append_only_mutation` | `server/drizzle/0044_crm_loyalty.sql` |
| `marketing_automation_runs_no_delete` | `marketing_automation_runs` | `reject_append_only_mutation` | `server/drizzle/0044_crm_loyalty.sql` |
| `marketing_automation_runs_no_truncate` | `marketing_automation_runs` | `reject_append_only_mutation` | `server/drizzle/0044_crm_loyalty.sql` |
| `chat_messages_no_update` | `chat_messages` | `reject_append_only_mutation` | `server/drizzle/0044_crm_loyalty.sql` |
| `chat_messages_no_delete` | `chat_messages` | `reject_append_only_mutation` | `server/drizzle/0044_crm_loyalty.sql` |
| `chat_messages_no_truncate` | `chat_messages` | `reject_append_only_mutation` | `server/drizzle/0044_crm_loyalty.sql` |
| `loyalty_settings_bump_version` | `loyalty_settings` | `bump_version` | `server/drizzle/0044_crm_loyalty.sql` |
| `loyalty_tiers_bump_version` | `loyalty_tiers` | `bump_version` | `server/drizzle/0044_crm_loyalty.sql` |
| `referral_codes_bump_version` | `referral_codes` | `bump_version` | `server/drizzle/0044_crm_loyalty.sql` |
| `referrals_bump_version` | `referrals` | `bump_version` | `server/drizzle/0044_crm_loyalty.sql` |
| `marketing_automation_rules_bump_version` | `marketing_automation_rules` | `bump_version` | `server/drizzle/0044_crm_loyalty.sql` |
| `appointment_reminders_bump_version` | `appointment_reminders` | `bump_version` | `server/drizzle/0044_crm_loyalty.sql` |
| `chat_threads_bump_version` | `chat_threads` | `bump_version` | `server/drizzle/0044_crm_loyalty.sql` |
| `payment_tokens_bump_version` | `payment_tokens` | `bump_version` | `server/drizzle/0045_customer_app.sql` |
| `customer_notifications_bump_version` | `customer_notifications` | `bump_version` | `server/drizzle/0045_customer_app.sql` |
| `backup_drill_results_no_update` | `backup_drill_results` | `backup_drill_results_is_immutable` | `server/drizzle/0045_customer_app.sql` |
| `backup_drill_results_no_delete` | `backup_drill_results` | `backup_drill_results_is_immutable` | `server/drizzle/0045_customer_app.sql` |
| `backup_drill_results_no_truncate` | `backup_drill_results` | `backup_drill_results_is_immutable` | `server/drizzle/0045_customer_app.sql` |
| `workshop_tool_checkouts_no_update` | `workshop_tool_checkouts` | `workshop_tool_checkouts_is_immutable` | `server/drizzle/0046_admin_remainder.sql` |
| `workshop_tool_checkouts_no_delete` | `workshop_tool_checkouts` | `workshop_tool_checkouts_is_immutable` | `server/drizzle/0046_admin_remainder.sql` |
| `workshop_tool_checkouts_no_truncate` | `workshop_tool_checkouts` | `workshop_tool_checkouts_is_immutable` | `server/drizzle/0046_admin_remainder.sql` |
| `invoices_zatca_immutable` | `invoices` | `invoices_document_immutable` | `server/drizzle/0230_billing_core.sql` |
| `credit_notes_zatca_immutable` | `credit_notes` | `zatca_chained_document_immutable` | `server/drizzle/0047_zatca_phase2.sql` |
| `zatca_egs_units_key_immutable` | `zatca_egs_units` | `zatca_egs_units_key_immutable` | `server/drizzle/0047_zatca_phase2.sql` |
| `zatca_egs_units_no_delete` | `zatca_egs_units` | `zatca_egs_units_no_delete` | `server/drizzle/0047_zatca_phase2.sql` |
| `zatca_submissions_guard_update` | `zatca_submissions` | `zatca_submissions_guard` | `server/drizzle/0047_zatca_phase2.sql` |
| `zatca_submissions_guard_delete` | `zatca_submissions` | `zatca_submissions_guard` | `server/drizzle/0047_zatca_phase2.sql` |
| `debit_notes_bump_version` | `debit_notes` | `bump_version` | `server/drizzle/0049_debit_notes.sql` |
| `debit_note_lines_bump_version` | `debit_note_lines` | `bump_version` | `server/drizzle/0049_debit_notes.sql` |
| `debit_note_payments_bump_version` | `debit_note_payments` | `bump_version` | `server/drizzle/0049_debit_notes.sql` |
| `debit_notes_zatca_immutable` | `debit_notes` | `zatca_chained_document_immutable` | `server/drizzle/0049_debit_notes.sql` |
| `credit_notes_reference_immutable` | `credit_notes` | `credit_note_reference_immutable` | `server/drizzle/0051_debit_note_reversal.sql` |
| `credit_note_lines_source_consistent` | `credit_note_lines` | `credit_note_source_consistent` | `server/drizzle/0051_debit_note_reversal.sql` |
| `credit_note_refunds_source_consistent` | `credit_note_refunds` | `credit_note_source_consistent` | `server/drizzle/0051_debit_note_reversal.sql` |
| `reorder_rules_bump_version` | `reorder_rules` | `bump_version` | `server/drizzle/0055_ns3_collections.sql` |
| `shipments_bump_version` | `shipments` | `bump_version` | `server/drizzle/0055_ns3_collections.sql` |
| `parts_network_quotes_bump_version` | `parts_network_quotes` | `bump_version` | `server/drizzle/0055_ns3_collections.sql` |
| `purchase_tasks_bump_version` | `purchase_tasks` | `bump_version` | `server/drizzle/0055_ns3_collections.sql` |
| `budgets_bump_version` | `budgets` | `bump_version` | `server/drizzle/0056_ns4_finance_bi.sql` |
| `capital_assets_bump_version` | `capital_assets` | `bump_version` | `server/drizzle/0056_ns4_finance_bi.sql` |
| `cash_flow_entries_bump_version` | `cash_flow_entries` | `bump_version` | `server/drizzle/0056_ns4_finance_bi.sql` |
| `loss_entries_bump_version` | `loss_entries` | `bump_version` | `server/drizzle/0056_ns4_finance_bi.sql` |
| `profit_reports_bump_version` | `profit_reports` | `bump_version` | `server/drizzle/0056_ns4_finance_bi.sql` |
| `business_heatmap_cells_bump_version` | `business_heatmap_cells` | `bump_version` | `server/drizzle/0056_ns4_finance_bi.sql` |
| `bi_insights_bump_version` | `bi_insights` | `bump_version` | `server/drizzle/0056_ns4_finance_bi.sql` |
| `bi_dashboard_widgets_bump_version` | `bi_dashboard_widgets` | `bump_version` | `server/drizzle/0056_ns4_finance_bi.sql` |
| `kpi_snapshots_bump_version` | `kpi_snapshots` | `bump_version` | `server/drizzle/0056_ns4_finance_bi.sql` |
| `portal_activities_bump_version` | `portal_activities` | `bump_version` | `server/drizzle/0056_ns4_finance_bi.sql` |
| `procurement_reports_bump_version` | `procurement_reports` | `bump_version` | `server/drizzle/0056_ns4_finance_bi.sql` |
| `client_profiles_bump_version` | `client_profiles` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `client_reminders_bump_version` | `client_reminders` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `client_review_chat_bump_version` | `client_review_chat` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `customer_ltv_bump_version` | `customer_ltv` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `iso_quality_bump_version` | `iso_quality` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `quality_control_bump_version` | `quality_control` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `technician_performance_bump_version` | `technician_performance` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `technician_docs_bump_version` | `technician_docs` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `technician_parts_bump_version` | `technician_parts` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `technician_software_bump_version` | `technician_software` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `compliance_management_bump_version` | `compliance_management` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `environmental_compliance_bump_version` | `environmental_compliance` | `bump_version` | `server/drizzle/0057_ns5_portals_crm.sql` |
| `contract_management_bump_version` | `contract_management` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `dynamic_pricing_bump_version` | `dynamic_pricing` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `emerging_technologies_bump_version` | `emerging_technologies` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `equipment_calibration_bump_version` | `equipment_calibration` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `intelligent_price_optimizer_bump_version` | `intelligent_price_optimizer` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `next_gen_technologies_bump_version` | `next_gen_technologies` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `partners_current_account_bump_version` | `partners_current_account` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `parts_marketplace_bump_version` | `parts_marketplace` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `portal_communications_bump_version` | `portal_communications` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `safety_incidents_bump_version` | `safety_incidents` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `workflow_builder_bump_version` | `workflow_builder` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `parts_availability_bump_version` | `parts_availability` | `bump_version` | `server/drizzle/0058_ns6_pricing_partners.sql` |
| `insurance_incidents_bump_version` | `insurance_incidents` | `bump_version` | `server/drizzle/0060_ns7_insurance_cases.sql` |
| `insurance_incident_parties_bump_version` | `insurance_incident_parties` | `bump_version` | `server/drizzle/0060_ns7_insurance_cases.sql` |
| `insurance_case_events_bump_version` | `insurance_case_events` | `bump_version` | `server/drizzle/0060_ns7_insurance_cases.sql` |
| `insurance_repair_auth_bump_version` | `insurance_repair_authorizations` | `bump_version` | `server/drizzle/0060_ns7_insurance_cases.sql` |
| `insurance_claim_suppl_bump_version` | `insurance_claim_supplements` | `bump_version` | `server/drizzle/0060_ns7_insurance_cases.sql` |
| `insurance_providers_bump_version` | `insurance_providers` | `bump_version` | `server/drizzle/0060_ns7_insurance_cases.sql` |
| `gateway_payments_bump_version` | `gateway_payments` | `bump_version` | `server/drizzle/0065_integrations_h5.sql` |
| `gateway_refunds_bump_version` | `gateway_refunds` | `bump_version` | `server/drizzle/0065_integrations_h5.sql` |
| `user_mfa_bump_version` | `user_mfa` | `bump_version` | `server/drizzle/0065_integrations_h5.sql` |
| `webauthn_credentials_bump_version` | `webauthn_credentials` | `bump_version` | `server/drizzle/0065_integrations_h5.sql` |
| `org_identity_providers_bump_version` | `org_identity_providers` | `bump_version` | `server/drizzle/0065_integrations_h5.sql` |
| `user_identities_bump_version` | `user_identities` | `bump_version` | `server/drizzle/0065_integrations_h5.sql` |
| `org_decisions_bump_version` | `org_decisions` | `bump_version` | `server/drizzle/0066_org_decisions.sql` |
| `budgets_bump_version` | `budgets` | `bump_version` | `server/drizzle/0067_budgets.sql` |
| `reorder_rules_bump_version` | `reorder_rules` | `bump_version` | `server/drizzle/0068_reorder_rules.sql` |
| `portal_contact_prefs_bump_version` | `portal_contact_prefs` | `bump_version` | `server/drizzle/0069_portal_scopes.sql` |
| `portal_messages_bump_version` | `portal_messages` | `bump_version` | `server/drizzle/0069_portal_scopes.sql` |
| `compliance_obligations_bump_version` | `compliance_obligations` | `bump_version` | `server/drizzle/0070_compliance_registers.sql` |
| `quality_nonconformities_bump_version` | `quality_nonconformities` | `bump_version` | `server/drizzle/0070_compliance_registers.sql` |
| `waste_disposals_bump_version` | `waste_disposals` | `bump_version` | `server/drizzle/0070_compliance_registers.sql` |
| `safety_incidents_bump_version` | `safety_incidents` | `bump_version` | `server/drizzle/0070_compliance_registers.sql` |
| `calibration_equipment_bump_version` | `calibration_equipment` | `bump_version` | `server/drizzle/0070_compliance_registers.sql` |
| `calibration_records_bump_version` | `calibration_records` | `bump_version` | `server/drizzle/0070_compliance_registers.sql` |
| `contracts_bump_version` | `contracts` | `bump_version` | `server/drizzle/0070_compliance_registers.sql` |
| `device_tokens_bump_version` | `device_tokens` | `bump_version` | `server/drizzle/0071_device_tokens_push.sql` |
| `notification_preferences_bump_version` | `notification_preferences` | `bump_version` | `server/drizzle/0071_device_tokens_push.sql` |
| `approval_links_bump_version` | `approval_links` | `bump_version` | `server/drizzle/0072_approval_links.sql` |
| `approval_evidence_bump_version` | `approval_evidence` | `bump_version` | `server/drizzle/0072_approval_links.sql` |
| `approval_evidence_no_update` | `approval_evidence` | `audit_log_is_immutable` | `server/drizzle/0072_approval_links.sql` |
| `approval_evidence_no_delete` | `approval_evidence` | `audit_log_is_immutable` | `server/drizzle/0072_approval_links.sql` |
| `approval_evidence_no_truncate` | `approval_evidence` | `audit_log_is_immutable` | `server/drizzle/0072_approval_links.sql` |
| `emerging_technologies_bump_version` | `emerging_technologies` | `bump_version` | `server/drizzle/0080_emerging_technologies.sql` |
| `next_gen_technologies_bump_version` | `next_gen_technologies` | `bump_version` | `server/drizzle/0081_next_gen_technologies.sql` |
| `quality_control_bump_version` | `quality_control` | `bump_version` | `server/drizzle/0082_quality_control.sql` |
| `workflow_builder_bump_version` | `workflow_builder` | `bump_version` | `server/drizzle/0083_workflow_builder.sql` |
| `saas_plans_bump_version` | `saas_plans` | `bump_version` | `server/drizzle/0088_saas_plans.sql` |
| `feature_flags_bump_version` | `feature_flags` | `bump_version` | `server/drizzle/0089_feature_flags.sql` |
| `customer_notification_preferences_bump_version` | `customer_notification_preferences` | `bump_version` | `server/drizzle/0091_customer_notification_preferences.sql` |
| `marketing_consent_records_bump_version` | `marketing_consent_records` | `bump_version` | `server/drizzle/0091_customer_notification_preferences.sql` |
| `marketing_consent_records_no_update` | `marketing_consent_records` | `reject_append_only_mutation` | `server/drizzle/0091_customer_notification_preferences.sql` |
| `marketing_consent_records_no_delete` | `marketing_consent_records` | `reject_append_only_mutation` | `server/drizzle/0091_customer_notification_preferences.sql` |
| `marketing_consent_records_no_truncate` | `marketing_consent_records` | `reject_append_only_mutation` | `server/drizzle/0091_customer_notification_preferences.sql` |
| `customer_notification_preferences_guard` | `customer_notification_preferences` | `customer_notification_preferences_guard` | `server/drizzle/0091_customer_notification_preferences.sql` |
| `vehicle_driver_documents_bump_version` | `vehicle_driver_documents` | `bump_version` | `server/drizzle/0092_vehicle_driver_documents.sql` |
| `job_time_entries_bump_version` | `job_time_entries` | `bump_version` | `server/drizzle/0094_job_timer.sql` |
| `job_pauses_bump_version` | `job_pauses` | `bump_version` | `server/drizzle/0094_job_timer.sql` |
| `job_pause_reasons_bump_version` | `job_pause_reasons` | `bump_version` | `server/drizzle/0094_job_timer.sql` |
| `job_timer_settings_bump_version` | `job_timer_settings` | `bump_version` | `server/drizzle/0094_job_timer.sql` |
| `commission_rules_bump_version` | `commission_rules` | `bump_version` | `server/drizzle/0095_commissions.sql` |
| `commission_lines_bump_version` | `commission_lines` | `bump_version` | `server/drizzle/0095_commissions.sql` |
| `fuel_logs_bump_version` | `fuel_logs` | `bump_version` | `server/drizzle/0096_fuel_logs.sql` |
| `odometer_readings_bump_version` | `odometer_readings` | `bump_version` | `server/drizzle/0097_odometer_readings.sql` |
| `discount_codes_bump_version` | `discount_codes` | `bump_version` | `server/drizzle/0099_promotions.sql` |
| `discount_code_redemptions_bump_version` | `discount_code_redemptions` | `bump_version` | `server/drizzle/0099_promotions.sql` |
| `discount_code_redeem_guard_trg` | `discount_code_redemptions` | `discount_code_redeem_guard` | `server/drizzle/0099_promotions.sql` |
| `discount_code_release_guard_trg` | `discount_code_redemptions` | `discount_code_release_guard` | `server/drizzle/0099_promotions.sql` |
| `fleet_contract_versions_no_update` | `fleet_contract_versions` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `fleet_contract_versions_no_delete` | `fleet_contract_versions` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `fleet_contract_versions_no_truncate` | `fleet_contract_versions` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `fleet_contract_version_tiers_no_update` | `fleet_contract_version_tiers` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `fleet_contract_version_tiers_no_delete` | `fleet_contract_version_tiers` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `fleet_contract_version_tiers_no_truncate` | `fleet_contract_version_tiers` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `fleet_sla_targets_no_update` | `fleet_sla_targets` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `fleet_sla_targets_no_delete` | `fleet_sla_targets` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `fleet_sla_targets_no_truncate` | `fleet_sla_targets` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `fleet_contract_version_decisions_no_update` | `fleet_contract_version_decisions` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `fleet_contract_version_decisions_no_delete` | `fleet_contract_version_decisions` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `fleet_contract_version_decisions_no_truncate` | `fleet_contract_version_decisions` | `fleet_contract_version_is_immutable` | `server/drizzle/0100_fleet_contract_versions.sql` |
| `gate_passes_bump_version` | `gate_passes` | `bump_version` | `server/drizzle/0101_gate_passes.sql` |
| `drivers_bump_version` | `drivers` | `bump_version` | `server/drizzle/0102_drivers.sql` |
| `vehicle_documents_bump_version` | `vehicle_documents` | `bump_version` | `server/drizzle/0103_document_expiry_alerts.sql` |
| `document_expiry_settings_bump_version` | `document_expiry_settings` | `bump_version` | `server/drizzle/0103_document_expiry_alerts.sql` |
| `expiry_alerts_bump_version` | `expiry_alerts` | `bump_version` | `server/drizzle/0103_document_expiry_alerts.sql` |
| `retention_policies_bump_version` | `retention_policies` | `bump_version` | `server/drizzle/0104_retention.sql` |
| `retention_runs_bump_version` | `retention_runs` | `bump_version` | `server/drizzle/0104_retention.sql` |
| `retention_run_items_bump_version` | `retention_run_items` | `bump_version` | `server/drizzle/0104_retention.sql` |
| `retention_erasures_no_update` | `retention_erasures` | `retention_erasures_append_only` | `server/drizzle/0104_retention.sql` |
| `retention_erasures_no_truncate` | `retention_erasures` | `retention_erasures_append_only` | `server/drizzle/0104_retention.sql` |
| `erasure_requests_bump_version` | `erasure_requests` | `bump_version` | `server/drizzle/0105_erasure_requests.sql` |
| `erasure_request_items_bump_version` | `erasure_request_items` | `bump_version` | `server/drizzle/0105_erasure_requests.sql` |
| `journal_entries_no_update_posted` | `journal_entries` | `journal_entry_is_immutable` | `server/drizzle/0106_ledger_immutability.sql` |
| `journal_entries_no_delete_posted` | `journal_entries` | `journal_entry_is_immutable` | `server/drizzle/0106_ledger_immutability.sql` |
| `journal_lines_no_insert_posted` | `journal_lines` | `journal_line_is_immutable` | `server/drizzle/0106_ledger_immutability.sql` |
| `journal_lines_no_update_posted` | `journal_lines` | `journal_line_is_immutable` | `server/drizzle/0106_ledger_immutability.sql` |
| `journal_lines_no_delete_posted` | `journal_lines` | `journal_line_is_immutable` | `server/drizzle/0106_ledger_immutability.sql` |
| `journal_entries_no_truncate` | `journal_entries` | `ledger_truncate_is_refused` | `server/drizzle/0106_ledger_immutability.sql` |
| `journal_lines_no_truncate` | `journal_lines` | `ledger_truncate_is_refused` | `server/drizzle/0106_ledger_immutability.sql` |
| `integration_events_bump_version` | `integration_events` | `bump_version` | `server/drizzle/0108_integration_center.sql` |
| `vehicle_parties_bump_version` | `vehicle_parties` | `bump_version` | `server/drizzle/0109_vehicle_parties.sql` |
| `user_login_devices_bump_version` | `user_login_devices` | `bump_version` | `server/drizzle/0111_auth_hardening.sql` |
| `impersonation_sessions_bump_version` | `impersonation_sessions` | `bump_version` | `server/drizzle/0112_impersonation_and_account_expiry.sql` |
| `organization_activities_bump_version` | `organization_activities` | `bump_version` | `server/drizzle/0114_business_registration.sql` |
| `organization_licences_bump_version` | `organization_licences` | `bump_version` | `server/drizzle/0114_business_registration.sql` |
| `organization_representatives_bump_version` | `organization_representatives` | `bump_version` | `server/drizzle/0114_business_registration.sql` |
| `garage_applications_bump_version` | `garage_applications` | `bump_version` | `server/drizzle/0114_business_registration.sql` |
| `organization_verification_states_bump_version` | `organization_verification_states` | `bump_version` | `server/drizzle/0114_business_registration.sql` |
| `organization_verification_platform_only` | `organization_verification_states` | `organization_verification_is_platform_only` | `server/drizzle/0114_business_registration.sql` |
| `job_assignment_offers_bump_version` | `job_assignment_offers` | `bump_version` | `server/drizzle/0116_job_assignment_offers.sql` |
| `workshop_tool_requests_bump_version` | `workshop_tool_requests` | `bump_version` | `server/drizzle/0117_tool_requests_and_service.sql` |
| `repair_cases_bump_version` | `repair_cases` | `bump_version` | `server/drizzle/0120_repair_authorization.sql` |
| `repair_case_lines_bump_version` | `repair_case_lines` | `bump_version` | `server/drizzle/0120_repair_authorization.sql` |
| `repair_case_photos_bump_version` | `repair_case_photos` | `bump_version` | `server/drizzle/0120_repair_authorization.sql` |
| `repair_case_decisions_bump_version` | `repair_case_decisions` | `bump_version` | `server/drizzle/0120_repair_authorization.sql` |
| `sales_targets_bump_version` | `sales_targets` | `bump_version` | `server/drizzle/0122_sales_targets.sql` |
| `workflow_runs_bump_version` | `workflow_runs` | `bump_version` | `server/drizzle/0124_workflow_runs.sql` |
| `workflow_run_steps_bump_version` | `workflow_run_steps` | `bump_version` | `server/drizzle/0124_workflow_runs.sql` |
| `consent_records_bump_version` | `consent_records` | `bump_version` | `server/drizzle/0125_pdpl_consent_and_requests.sql` |
| `consent_records_no_update` | `consent_records` | `reject_append_only_mutation` | `server/drizzle/0125_pdpl_consent_and_requests.sql` |
| `consent_records_no_delete` | `consent_records` | `reject_append_only_mutation` | `server/drizzle/0125_pdpl_consent_and_requests.sql` |
| `consent_records_no_truncate` | `consent_records` | `reject_append_only_mutation` | `server/drizzle/0125_pdpl_consent_and_requests.sql` |
| `pdpl_request_settings_bump_version` | `pdpl_request_settings` | `bump_version` | `server/drizzle/0125_pdpl_consent_and_requests.sql` |
| `data_subject_requests_bump_version` | `data_subject_requests` | `bump_version` | `server/drizzle/0125_pdpl_consent_and_requests.sql` |
| `branded_documents_no_update` | `branded_documents` | `branded_documents_is_immutable` | `server/drizzle/0128_brand_profiles.sql` |
| `branded_documents_no_delete` | `branded_documents` | `branded_documents_is_immutable` | `server/drizzle/0128_brand_profiles.sql` |
| `branded_documents_no_truncate` | `branded_documents` | `branded_documents_is_immutable` | `server/drizzle/0128_brand_profiles.sql` |
| `brand_profiles_bump_version` | `brand_profiles` | `bump_version` | `server/drizzle/0128_brand_profiles.sql` |
| `brand_branch_details_bump_version` | `brand_branch_details` | `bump_version` | `server/drizzle/0128_brand_profiles.sql` |
| `invoices_summary_insert` | `invoices` | `invoice_summary_apply` | `server/drizzle/0129_invoice_summary_rollup.sql` |
| `invoices_summary_update` | `invoices` | `invoice_summary_apply` | `server/drizzle/0129_invoice_summary_rollup.sql` |
| `invoices_summary_delete` | `invoices` | `invoice_summary_apply` | `server/drizzle/0129_invoice_summary_rollup.sql` |
| `invoices_summary_truncate` | `invoices` | `invoice_summary_truncated` | `server/drizzle/0129_invoice_summary_rollup.sql` |
| `job_service_moves_bump_version` | `job_service_moves` | `bump_version` | `server/drizzle/0132_job_service_moves.sql` |
| `maintenance_templates_bump_version` | `maintenance_templates` | `bump_version` | `server/drizzle/0133_maintenance_schedules.sql` |
| `vehicle_maintenance_schedules_bump_version` | `vehicle_maintenance_schedules` | `bump_version` | `server/drizzle/0133_maintenance_schedules.sql` |
| `job_holds_bump_version` | `job_holds` | `bump_version` | `server/drizzle/0134_workshop_floor.sql` |
| `reception_queue_entries_bump_version` | `reception_queue_entries` | `bump_version` | `server/drizzle/0134_workshop_floor.sql` |
| `waiting_room_displays_bump_version` | `waiting_room_displays` | `bump_version` | `server/drizzle/0134_workshop_floor.sql` |
| `job_part_requests_bump_version` | `job_part_requests` | `bump_version` | `server/drizzle/0135_job_part_requests.sql` |
| `customer_part_warranties_bump_version` | `customer_part_warranties` | `bump_version` | `server/drizzle/0136_customer_part_warranties.sql` |
| `part_warranty_claims_bump_version` | `part_warranty_claims` | `bump_version` | `server/drizzle/0136_customer_part_warranties.sql` |
| `parts_opening_branch_stock` | `parts` | `part_branch_stock_opening` | `server/drizzle/0137_part_branch_stock.sql` |
| `vehicle_history_shares_bump_version` | `vehicle_history_shares` | `bump_version` | `server/drizzle/0138_vehicle_history_shares.sql` |
| `service_reminders_bump_version` | `service_reminders` | `bump_version` | `server/drizzle/0139_service_reminders.sql` |
| `job_line_progress_bump_version` | `job_line_progress` | `bump_version` | `server/drizzle/0143_job_line_progress.sql` |
| `chart_of_accounts_sync_class` | `chart_of_accounts` | `chart_of_accounts_sync_class` | `server/drizzle/0147_coa_odoo_fields.sql` |
| `account_groups_bump_version` | `account_groups` | `bump_version` | `server/drizzle/0147_coa_odoo_fields.sql` |
| `daily_closes_bump_version` | `daily_closes` | `bump_version` | `server/drizzle/0148_daily_closes.sql` |
| `account_journals_bump_version` | `account_journals` | `bump_version` | `server/drizzle/0149_journals_settings_sequences.sql` |
| `company_accounting_settings_bump_version` | `company_accounting_settings` | `bump_version` | `server/drizzle/0149_journals_settings_sequences.sql` |
| `journal_sequences_monotonic` | `journal_sequences` | `journal_sequences_monotonic` | `server/drizzle/0149_journals_settings_sequences.sql` |
| `journal_entries_state_sync` | `journal_entries` | `journal_entry_state_sync` | `server/drizzle/0150_moves_and_items.sql` |
| `journal_entry_payment_state_touch` | `journal_entry_payment_state` | `twin_touch_updated_at` | `server/drizzle/0150_moves_and_items.sql` |
| `journal_line_reconcile_state_touch` | `journal_line_reconcile_state` | `twin_touch_updated_at` | `server/drizzle/0150_moves_and_items.sql` |
| `payment_terms_bump_version` | `payment_terms` | `bump_version` | `server/drizzle/0151_partners_payment_terms.sql` |
| `partners_bump_version` | `partners` | `bump_version` | `server/drizzle/0151_partners_payment_terms.sql` |
| `customers_partner_sync_insert` | `customers` | `public` | `server/drizzle/0151_partners_payment_terms.sql` |
| `customers_partner_sync_update` | `customers` | `public` | `server/drizzle/0151_partners_payment_terms.sql` |
| `suppliers_partner_sync_insert` | `suppliers` | `public` | `server/drizzle/0151_partners_payment_terms.sql` |
| `suppliers_partner_sync_update` | `suppliers` | `public` | `server/drizzle/0151_partners_payment_terms.sql` |
| `account_taxes_bump_version` | `account_taxes` | `bump_version` | `server/drizzle/0152_taxes.sql` |
| `tax_grids_bump_version` | `tax_grids` | `bump_version` | `server/drizzle/0152_taxes.sql` |
| `account_tax_grids_bump_version` | `account_tax_grids` | `bump_version` | `server/drizzle/0152_taxes.sql` |
| `payment_method_lines_bump_version` | `payment_method_lines` | `bump_version` | `server/drizzle/0153_payments_and_matching.sql` |
| `account_payments_bump_version` | `account_payments` | `bump_version` | `server/drizzle/0153_payments_and_matching.sql` |
| `journal_line_partial_reconciles_bump_version` | `journal_line_partial_reconciles` | `bump_version` | `server/drizzle/0153_payments_and_matching.sql` |
| `odoo_external_ids_bump_version` | `odoo_external_ids` | `bump_version` | `server/drizzle/0154_odoo_external_ids.sql` |
| `parts_network_request_lines_bump_version` | `parts_network_request_lines` | `bump_version` | `server/drizzle/0155_parts_network_lines.sql` |
| `parts_network_quotation_lines_bump_version` | `parts_network_quotation_lines` | `bump_version` | `server/drizzle/0155_parts_network_lines.sql` |
| `parts_network_order_lines_bump_version` | `parts_network_order_lines` | `bump_version` | `server/drizzle/0155_parts_network_lines.sql` |
| `parts_catalog_lookups_bump_version` | `parts_catalog_lookups` | `bump_version` | `server/drizzle/0156_parts_catalog.sql` |
| `part_catalog_references_bump_version` | `part_catalog_references` | `bump_version` | `server/drizzle/0156_parts_catalog.sql` |
| `fiscal_periods_bump_version` | `fiscal_periods` | `bump_version` | `server/drizzle/0157_fiscal_periods.sql` |
| `year_end_closes_bump_version` | `year_end_closes` | `bump_version` | `server/drizzle/0158_year_end_close.sql` |
| `workflow_definitions_bump_version` | `workflow_definitions` | `bump_version` | `server/drizzle/0162_workflow_definitions.sql` |
| `fleet_estimate_decisions_bump_version` | `fleet_estimate_decisions` | `bump_version` | `server/drizzle/0165_fleet_estimate_decisions.sql` |
| `automation_events_bump_version` | `automation_events` | `bump_version` | `server/drizzle/0178_automation_outbox.sql` |
| `employee_cost_profiles_bump_version` | `employee_cost_profiles` | `bump_version` | `server/drizzle/0182_employee_cost_breakdown.sql` |
| `employee_cost_lines_bump_version` | `employee_cost_lines` | `bump_version` | `server/drizzle/0182_employee_cost_breakdown.sql` |
| `invoices_customer_spend_insert` | `invoices` | `customer_spend_apply` | `server/drizzle/0184_invoice_one_live_per_job_card.sql` |
| `invoices_customer_spend_update` | `invoices` | `customer_spend_apply` | `server/drizzle/0184_invoice_one_live_per_job_card.sql` |
| `invoices_customer_spend_delete` | `invoices` | `customer_spend_apply` | `server/drizzle/0184_invoice_one_live_per_job_card.sql` |
| `customers_phone_e164` | `customers` | `public` | `server/drizzle/0185_identity_keys_vehicle_links.sql` |
| `customer_pins_bump_version` | `customer_pins` | `bump_version` | `server/drizzle/0187_customer_signing_alternatives.sql` |
| `customer_pin_devices_bump_version` | `customer_pin_devices` | `bump_version` | `server/drizzle/0187_customer_signing_alternatives.sql` |
| `bank_accounts_bump_version` | `bank_accounts` | `bump_version` | `server/drizzle/0193_bank_account_opening_balance.sql` |
| `arrival_signoffs_bump_version` | `arrival_signoffs` | `bump_version` | `server/drizzle/0199_arrival_signoffs.sql` |
| `job_card_notes_bump_version` | `job_card_notes` | `bump_version` | `server/drizzle/0201_job_card_notes.sql` |
| `appointment_services_bump_version` | `appointment_services` | `bump_version` | `server/drizzle/0204_booking_services.sql` |
| `shift_templates_bump_version` | `shift_templates` | `bump_version` | `server/drizzle/0209_shift_rotation.sql` |
| `rotation_patterns_bump_version` | `rotation_patterns` | `bump_version` | `server/drizzle/0209_shift_rotation.sql` |
| `rotation_pattern_days_bump_version` | `rotation_pattern_days` | `bump_version` | `server/drizzle/0209_shift_rotation.sql` |
| `rotation_assignments_bump_version` | `rotation_assignments` | `bump_version` | `server/drizzle/0209_shift_rotation.sql` |
| `certificate_types_bump_version` | `certificate_types` | `bump_version` | `server/drizzle/0210_staff_certificates.sql` |
| `employee_certificates_bump_version` | `employee_certificates` | `bump_version` | `server/drizzle/0210_staff_certificates.sql` |
| `training_enrolments_keep_certified` | `training_enrolments` | `training_enrolments_keep_certified` | `server/drizzle/0210_staff_certificates.sql` |
| `training_sessions_bump_version` | `training_sessions` | `bump_version` | `server/drizzle/0211_training_sessions.sql` |
| `job_guide_steps_bump_version` | `job_guide_steps` | `bump_version` | `server/drizzle/0214_repair_guide_steps.sql` |
| `card_accounts_bump_version` | `card_accounts` | `bump_version` | `server/drizzle/0219_card_accounts_per_branch.sql` |
| `branch_card_accounts_bump_version` | `branch_card_accounts` | `bump_version` | `server/drizzle/0219_card_accounts_per_branch.sql` |
| `customer_notes_bump_version` | `customer_notes` | `bump_version` | `server/drizzle/0220_customer_notes.sql` |
| `customers_bump_version` | `customers` | `customers_bump_version` | `server/drizzle/0221_customer_vehicle_count_last_visit.sql` |
| `vehicles_customer_count_insert` | `vehicles` | `customer_vehicle_count_apply` | `server/drizzle/0221_customer_vehicle_count_last_visit.sql` |
| `vehicles_customer_count_update` | `vehicles` | `customer_vehicle_count_apply` | `server/drizzle/0221_customer_vehicle_count_last_visit.sql` |
| `vehicles_customer_count_delete` | `vehicles` | `customer_vehicle_count_apply` | `server/drizzle/0221_customer_vehicle_count_last_visit.sql` |
| `job_cards_customer_visit_insert` | `job_cards` | `customer_last_visit_apply` | `server/drizzle/0221_customer_vehicle_count_last_visit.sql` |
| `job_cards_customer_visit_update` | `job_cards` | `customer_last_visit_apply` | `server/drizzle/0221_customer_vehicle_count_last_visit.sql` |
| `job_cards_customer_visit_delete` | `job_cards` | `customer_last_visit_apply` | `server/drizzle/0221_customer_vehicle_count_last_visit.sql` |
| `campaign_messages_bump_version` | `campaign_messages` | `bump_version` | `server/drizzle/0227_campaign_sends.sql` |
| `campaign_settings_bump_version` | `campaign_settings` | `bump_version` | `server/drizzle/0227_campaign_sends.sql` |
| `estimate_versions_bump_version` | `estimate_versions` | `bump_version` | `server/drizzle/0228_job_core.sql` |
| `estimate_approvals_no_change` | `estimate_approvals` | `estimate_approvals_append_only` | `server/drizzle/0228_job_core.sql` |
| `estimate_approvals_no_truncate` | `estimate_approvals` | `estimate_approvals_append_only` | `server/drizzle/0228_job_core.sql` |
| `qc_rounds_bump_version` | `qc_rounds` | `bump_version` | `server/drizzle/0228_job_core.sql` |
| `qc_round_items_bump_version` | `qc_round_items` | `bump_version` | `server/drizzle/0228_job_core.sql` |
| `parts_requests_bump_version` | `parts_requests` | `bump_version` | `server/drizzle/0229_parts_flow.sql` |
| `rfqs_bump_version` | `rfqs` | `bump_version` | `server/drizzle/0229_parts_flow.sql` |
| `rfq_suppliers_bump_version` | `rfq_suppliers` | `bump_version` | `server/drizzle/0229_parts_flow.sql` |
| `supplier_quotes_bump_version` | `supplier_quotes` | `bump_version` | `server/drizzle/0229_parts_flow.sql` |
| `parts_line_prices_bump_version` | `parts_line_prices` | `bump_version` | `server/drizzle/0229_parts_flow.sql` |
| `goods_receipts_bump_version` | `goods_receipts` | `bump_version` | `server/drizzle/0229_parts_flow.sql` |
| `goods_receipt_lines_bump_version` | `goods_receipt_lines` | `bump_version` | `server/drizzle/0229_parts_flow.sql` |
| `supplier_invoice_lines_no_change` | `supplier_invoice_lines` | `supplier_invoice_lines_append_only` | `server/drizzle/0229_parts_flow.sql` |
| `supplier_invoice_lines_no_truncate` | `supplier_invoice_lines` | `supplier_invoice_lines_append_only` | `server/drizzle/0229_parts_flow.sql` |
| `parts_customer_approvals_no_change` | `parts_customer_approvals` | `parts_customer_approvals_append_only` | `server/drizzle/0229_parts_flow.sql` |
| `parts_customer_approvals_no_truncate` | `parts_customer_approvals` | `parts_customer_approvals_append_only` | `server/drizzle/0229_parts_flow.sql` |
| `supplier_returns_bump_version` | `supplier_returns` | `bump_version` | `server/drizzle/0229_parts_flow.sql` |
| `supplier_credit_notes_expected_bump_version` | `supplier_credit_notes_expected` | `bump_version` | `server/drizzle/0229_parts_flow.sql` |
| `invoices_cleared_no_delete` | `invoices` | `invoices_cleared_no_delete` | `server/drizzle/0230_billing_core.sql` |
| `invoice_lines_cleared_immutable` | `invoice_lines` | `invoice_lines_cleared_immutable` | `server/drizzle/0230_billing_core.sql` |
| `payment_allocations_within_payment` | `payment_allocations` | `payment_allocations_within_payment` | `server/drizzle/0230_billing_core.sql` |
| `payment_allocations_no_change` | `payment_allocations` | `payment_allocations_append_only` | `server/drizzle/0230_billing_core.sql` |
| `payment_allocations_no_truncate` | `payment_allocations` | `payment_allocations_append_only` | `server/drizzle/0230_billing_core.sql` |
| `invoice_disputes_bump_version` | `invoice_disputes` | `bump_version` | `server/drizzle/0230_billing_core.sql` |
| `invoice_disputes_resolved_final` | `invoice_disputes` | `invoice_disputes_resolved_final` | `server/drizzle/0230_billing_core.sql` |
| `short_pays_no_change` | `short_pays` | `short_pays_append_only` | `server/drizzle/0230_billing_core.sql` |
| `short_pays_no_truncate` | `short_pays` | `short_pays_append_only` | `server/drizzle/0230_billing_core.sql` |
| `fleet_service_requests_forward_only` | `fleet_service_requests` | `fleet_service_requests_forward_only` | `server/drizzle/0233_fleet_flow_check_in.sql` |
| `fleet_service_requests_bump_version` | `fleet_service_requests` | `bump_version` | `server/drizzle/0233_fleet_flow_check_in.sql` |
| `fleet_job_details_guard` | `fleet_job_details` | `fleet_job_details_guard` | `server/drizzle/0233_fleet_flow_check_in.sql` |
| `fleet_job_details_bump_version` | `fleet_job_details` | `bump_version` | `server/drizzle/0233_fleet_flow_check_in.sql` |
| `fleet_release_overrides_forward_only` | `fleet_release_overrides` | `fleet_release_overrides_forward_only` | `server/drizzle/0234_fleet_flow_release.sql` |
| `fleet_release_overrides_bump_version` | `fleet_release_overrides` | `bump_version` | `server/drizzle/0234_fleet_flow_release.sql` |
| `fleet_pickup_checks_no_change` | `fleet_pickup_checks` | `fleet_pickup_checks_append_only` | `server/drizzle/0234_fleet_flow_release.sql` |
| `fleet_pickup_checks_no_truncate` | `fleet_pickup_checks` | `fleet_pickup_checks_append_only` | `server/drizzle/0234_fleet_flow_release.sql` |
| `fleet_events_no_change` | `fleet_events` | `fleet_events_append_only` | `server/drizzle/0235_fleet_flow_events.sql` |
| `fleet_events_no_truncate` | `fleet_events` | `fleet_events_append_only` | `server/drizzle/0235_fleet_flow_events.sql` |
| `fleet_statements_no_change` | `fleet_statements` | `fleet_statements_append_only` | `server/drizzle/0236_fleet_flow_statements.sql` |
| `fleet_statements_no_truncate` | `fleet_statements` | `fleet_statements_append_only` | `server/drizzle/0236_fleet_flow_statements.sql` |
| `fleet_payment_notices_forward_only` | `fleet_payment_notices` | `fleet_payment_notices_forward_only` | `server/drizzle/0236_fleet_flow_statements.sql` |
| `fleet_payment_notices_bump_version` | `fleet_payment_notices` | `bump_version` | `server/drizzle/0236_fleet_flow_statements.sql` |
| `insurance_claims_submitted_fixed` | `insurance_claims` | `insurance_claims_submitted_fixed` | `server/drizzle/0237_insurance_flow.sql` |
| `insurance_claim_decisions_no_change` | `insurance_claim_decisions` | `insurance_claim_decisions_append_only` | `server/drizzle/0237_insurance_flow.sql` |
| `insurance_claim_decisions_no_truncate` | `insurance_claim_decisions` | `insurance_claim_decisions_append_only` | `server/drizzle/0237_insurance_flow.sql` |
| `insurance_remittances_no_change` | `insurance_remittances` | `insurance_remittances_append_only` | `server/drizzle/0237_insurance_flow.sql` |
| `insurance_remittances_no_truncate` | `insurance_remittances` | `insurance_remittances_append_only` | `server/drizzle/0237_insurance_flow.sql` |

## Sequence: a request that reads tenant data

```mermaid
sequenceDiagram
  participant C as Client
  participant A as Fastify app
  participant Z as Authn hook
  participant P as Permission check
  participant T as Transaction
  participant D as Postgres (RLS)
  C->>A: GET /api/v1/job-cards (Bearer token)
  A->>Z: onRequest — public path?
  Z-->>A: no; verify token, build principal
  A->>P: requirePermission(principal, 'jobcards', 'v')
  P-->>A: granted (or 403 before any query runs)
  A->>T: BEGIN
  T->>D: SET LOCAL app.org_id, app.branch_id, app.user_id, app.scope
  A->>D: SELECT ... FROM job_cards
  D-->>A: rows the policies allow — no WHERE org_id needed
  A->>T: COMMIT
  A-->>C: 200 with the presented rows
```
