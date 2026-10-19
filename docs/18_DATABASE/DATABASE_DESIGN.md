<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/architecture.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/db/schema.ts
       - server/drizzle/*.sql
-->

# Database design

**Status:** GENERATED · **Sources as of:** 2026-10-19

PostgreSQL, accessed through Drizzle ORM. 192 tables, 3418 columns, 91 migrations.

## Migrations

| Migration | Adds |
| --- | --- |
| `server/drizzle/0000_init.sql` | Initial schema |
| `server/drizzle/0001_rls.sql` | Row-level security, version trigger, audit immutability |
| `server/drizzle/0002_own_scope_tech.sql` | Own-scope policy for technicians |
| `server/drizzle/0003_transfer_pair_branches.sql` | Branch pairing for inventory transfers |
| `server/drizzle/0004_crm_fleet_feedback.sql` | CRM, fleet and customer feedback |
| `server/drizzle/0005_bank_statements_saved_reports.sql` | Bank statements and saved reports |
| `server/drizzle/0006_obd_dtc_readings.sql` | OBD diagnostic trouble code readings |
| `server/drizzle/0007_insurance.sql` | Insurance policies and claims |
| `server/drizzle/0008_loans.sql` | Loan contracts and repayments |
| `server/drizzle/0009_hr.sql` | HR, payroll, timesheets, leave |
| `server/drizzle/0010_procurement.sql` | Requisitions and purchase orders |
| `server/drizzle/0011_audit_log_statement_immutability.sql` | Audit log append-only enforcement |
| `server/drizzle/0012_snapshot_realign.sql` | Drizzle snapshot realignment |
| `server/drizzle/0013_users_acting_role.sql` | Acting-role support for role switching |
| `server/drizzle/0014_customer_id_link.sql` | Customer link giving the `self` scope something to narrow by |
| `server/drizzle/0015_journal_lines.sql` | — |
| `server/drizzle/0016_document_chain.sql` | — |
| `server/drizzle/0017_declined_jobs.sql` | — |
| `server/drizzle/0018_inspection_findings.sql` | — |
| `server/drizzle/0019_delivery_signoff.sql` | — |
| `server/drizzle/0020_canned_jobs.sql` | — |
| `server/drizzle/0021_campaign_messaging.sql` | — |
| `server/drizzle/0022_equipment_warranties.sql` | — |
| `server/drizzle/0023_notifications.sql` | — |
| `server/drizzle/0024_parts_network.sql` | — |
| `server/drizzle/0025_warehouse_zones.sql` | — |
| `server/drizzle/0026_training_lms.sql` | — |
| `server/drizzle/0027_money_and_quantity_invariants.sql` | — |
| `server/drizzle/0028_dashboard_widget_prefs.sql` | — |
| `server/drizzle/0029_document_sequences.sql` | — |
| `server/drizzle/0030_line_quantity_numeric.sql` | — |
| `server/drizzle/0031_ledger_invariants.sql` | — |
| `server/drizzle/0032_credit_notes.sql` | — |
| `server/drizzle/0033_login_throttle.sql` | — |
| `server/drizzle/0034_org_coa_and_bound_otp.sql` | — |
| `server/drizzle/0035_org_settings.sql` | — |
| `server/drizzle/0036_platform_admin.sql` | — |
| `server/drizzle/0037_call_logs.sql` | — |
| `server/drizzle/0038_supplier_bills.sql` | — |
| `server/drizzle/0039_time_clock.sql` | — |
| `server/drizzle/0040_staff_scheduling_reviews.sql` | — |
| `server/drizzle/0041_ai_platform.sql` | — |
| `server/drizzle/0042_workshop_ops_a.sql` | — |
| `server/drizzle/0043_workshop_ops_b.sql` | — |
| `server/drizzle/0044_crm_loyalty.sql` | — |
| `server/drizzle/0045_customer_app.sql` | — |
| `server/drizzle/0046_admin_remainder.sql` | — |
| `server/drizzle/0047_zatca_phase2.sql` | — |
| `server/drizzle/0048_journal_source_unique.sql` | — |
| `server/drizzle/0049_debit_notes.sql` | — |
| `server/drizzle/0050_credit_note_clearance.sql` | — |
| `server/drizzle/0051_debit_note_reversal.sql` | — |
| `server/drizzle/0052_job_card_vehicle_details.sql` | — |
| `server/drizzle/0053_branch_location.sql` | — |
| `server/drizzle/0054_organization_kind.sql` | — |
| `server/drizzle/0055_ns3_collections.sql` | — |
| `server/drizzle/0056_ns4_finance_bi.sql` | — |
| `server/drizzle/0057_ns5_portals_crm.sql` | — |
| `server/drizzle/0058_ns6_pricing_partners.sql` | — |
| `server/drizzle/0059_client_portal_self_scope.sql` | — |
| `server/drizzle/0060_ns7_insurance_cases.sql` | — |
| `server/drizzle/0061_ns7_document_sequences.sql` | — |
| `server/drizzle/0062_ns7_portal_self_scope.sql` | — |
| `server/drizzle/0063_ns7_portal_incident_filing.sql` | — |
| `server/drizzle/0064_retire_ns_overlap.sql` | — |
| `server/drizzle/0065_integrations_h5.sql` | — |
| `server/drizzle/0066_org_decisions.sql` | — |
| `server/drizzle/0067_budgets.sql` | — |
| `server/drizzle/0068_reorder_rules.sql` | — |
| `server/drizzle/0069_portal_scopes.sql` | — |
| `server/drizzle/0070_compliance_registers.sql` | — |
| `server/drizzle/0071_device_tokens_push.sql` | — |
| `server/drizzle/0072_approval_links.sql` | — |
| `server/drizzle/0073_external_scope_reconcile.sql` | — |
| `server/drizzle/0074_review_and_budget_races.sql` | — |
| `server/drizzle/0075_approval_link_review_fixes.sql` | — |
| `server/drizzle/0076_insurance_claim_not_null.sql` | — |
| `server/drizzle/0077_push_user_fk_restrict.sql` | — |
| `server/drizzle/0078_rls_initplan_list_indexes.sql` | — |
| `server/drizzle/0079_rbac_matrix.sql` | — |
| `server/drizzle/0080_emerging_technologies.sql` | — |
| `server/drizzle/0081_next_gen_technologies.sql` | — |
| `server/drizzle/0082_quality_control.sql` | — |
| `server/drizzle/0083_workflow_builder.sql` | — |
| `server/drizzle/0084_rbac_matrix_self_deny.sql` | — |
| `server/drizzle/0085_external_deny_new_tables.sql` | — |
| `server/drizzle/0086_rls_initplan_new_tables.sql` | — |
| `server/drizzle/0087_user_access_policy.sql` | — |
| `server/drizzle/0088_saas_plans.sql` | — |
| `server/drizzle/0089_feature_flags.sql` | — |
| `server/drizzle/0090_workflow_runs.sql` | — |

## Structural guarantees

| Guarantee | Mechanism | Coverage |
| --- | --- | --- |
| Tenant isolation | RLS policy `p_tenant` on `org_id`, PERMISSIVE | 217 tables |
| Branch narrowing | RLS policy `r_branch`, RESTRICTIVE so it is AND-ed | 217 tables |
| Row ownership | RLS policy `r_own` for the own/self/assigned scopes | 23 tables |
| Owner cannot bypass | `FORCE ROW LEVEL SECURITY` | 217 tables |
| Optimistic concurrency | `bump_version` BEFORE UPDATE trigger | every table in the tenant array |
| Audit immutability | Trigger raising `insufficient_privilege` on UPDATE/DELETE | `audit_log` |
| Idempotency | Unique index on `(org_id, key, endpoint)` + stored response | `idempotency_keys` |
| Soft delete | `deleted_at`, filtered by the generic router | 178 tables |
| Money integrity | `bigint` halalas, never `numeric` | 59 tables carry money |

## Referential integrity — read this before drawing conclusions from an ERD

Only **200 of 520** relationships are backed by a database foreign key, and those are almost entirely `org_id`. The remaining 320 are `*_id` columns with no constraint. Integrity for those is the application's job, and there is no cascade.

The practical consequences: an orphaned reference is possible and will not be refused by the database; deleting a parent does not clean up children (though deletes are soft anyway); and a join that assumes a row exists needs to handle its absence.

## Indexes

| Table | Index | Unique | Columns |
| --- | --- | --- | --- |
| `branches` | `branches_org_idx` | no | orgId |
| `users` | `users_org_email_idx` | yes | orgId, email |
| `users` | `users_customer_idx` | no | orgId, customerId |
| `users` | `users_supplier_idx` | no | orgId, supplierId |
| `users` | `users_org_id_key` | yes | orgId, id |
| `user_sessions` | `user_sessions_user_idx` | no | orgId, userId |
| `fleets` | `fleets_org_idx` | no | orgId |
| `customers` | `customers_org_idx` | no | orgId, branchId |
| `customers` | `customers_org_phone_idx` | yes | orgId, phone |
| `vehicles` | `vehicles_org_idx` | no | orgId, branchId |
| `vehicles` | `vehicles_org_plate_idx` | yes | orgId, plate |
| `vehicles` | `vehicles_org_vin_idx` | yes | orgId, vin |
| `job_cards` | `job_cards_org_code_idx` | yes | orgId, code |
| `job_cards` | `job_cards_org_idx` | no | orgId, branchId, status |
| `job_cards` | `job_cards_tech_idx` | no | orgId, assignedTechId |
| `job_cards` | `job_cards_appointment_idx` | no | orgId, appointmentId |
| `appointments` | `appointments_date_idx` | no | orgId, branchId, scheduledDate |
| `appointments` | `appointments_bay_idx` | no | orgId, scheduledDate, bay |
| `estimates` | `estimates_org_code_idx` | yes | orgId, code |
| `estimates` | `estimates_org_idx` | no | orgId, branchId, status |
| `estimate_lines` | `estimate_lines_estimate_idx` | no | orgId, estimateId |
| `declined_jobs` | `declined_jobs_org_idx` | no | orgId, branchId, status |
| `declined_jobs` | `declined_jobs_estimate_idx` | no | orgId, estimateId |
| `declined_jobs` | `declined_jobs_line_once_idx` | yes | orgId, estimateLineId |
| `inspection_findings` | `inspection_findings_job_idx` | no | orgId, jobCardId |
| `inspection_media` | `inspection_media_finding_idx` | no | orgId, findingId |
| `inspection_media` | `inspection_media_job_idx` | no | orgId, jobCardId |
| `delivery_signoffs` | `delivery_signoffs_job_idx` | no | orgId, jobCardId |
| `canned_jobs` | `canned_jobs_org_idx` | no | orgId, branchId, active |
| `canned_job_lines` | `canned_job_lines_job_idx` | no | orgId, cannedJobId |
| `invoices` | `invoices_org_code_idx` | yes | orgId, code |
| `invoices` | `invoices_org_icv_idx` | yes | orgId, icv |
| `invoices` | `invoices_org_zatca_uuid_idx` | yes | orgId, zatcaUuid |
| `invoices` | `invoices_org_idx` | no | orgId, branchId, status |
| `invoices` | `invoices_estimate_idx` | no | orgId, estimateId |
| `invoice_lines` | `invoice_lines_invoice_idx` | no | orgId, invoiceId |
| `payments` | `payments_invoice_idx` | no | orgId, invoiceId |
| `receipts` | `receipts_org_code_idx` | yes | orgId, code |
| `credit_notes` | `credit_notes_org_code_idx` | yes | orgId, code |
| `credit_notes` | `credit_notes_org_icv_idx` | yes | orgId, icv |
| `credit_notes` | `credit_notes_org_zatca_uuid_idx` | yes | orgId, zatcaUuid |
| `credit_notes` | `credit_notes_invoice_idx` | no | orgId, invoiceId |
| `credit_notes` | `credit_notes_debit_note_idx` | no | orgId, debitNoteId |
| `credit_note_lines` | `credit_note_lines_note_idx` | no | orgId, creditNoteId |
| `credit_note_lines` | `credit_note_lines_invoice_line_idx` | no | orgId, invoiceLineId |
| `credit_note_lines` | `credit_note_lines_once_per_note_idx` | yes | creditNoteId, invoiceLineId |
| `credit_note_lines` | `credit_note_lines_once_per_debit_line_idx` | yes | creditNoteId, debitNoteLineId |
| `credit_note_lines` | `credit_note_lines_debit_line_idx` | no | orgId, debitNoteLineId |
| `credit_note_refunds` | `credit_note_refunds_note_idx` | no | orgId, creditNoteId |
| `debit_notes` | `debit_notes_org_code_idx` | yes | orgId, code |
| `debit_notes` | `debit_notes_invoice_idx` | no | orgId, invoiceId |
| `debit_notes` | `debit_notes_org_icv_idx` | yes | orgId, icv |
| `debit_notes` | `debit_notes_org_zatca_uuid_idx` | yes | orgId, zatcaUuid |
| `debit_notes` | `debit_notes_org_id_id_idx` | yes | orgId, id |
| `debit_note_lines` | `debit_note_lines_note_idx` | no | orgId, debitNoteId |
| `debit_note_lines` | `debit_note_lines_org_id_id_idx` | yes | orgId, id |
| `debit_note_payments` | `debit_note_payments_note_idx` | no | orgId, debitNoteId |
| `parts` | `parts_org_sku_idx` | yes | orgId, sku |
| `parts` | `parts_org_idx` | no | orgId, branchId |
| `parts` | `parts_org_zone_idx` | no | orgId, zoneCode |
| `inventory_movements` | `inventory_movements_part_idx` | no | orgId, partId |
| `suppliers` | `suppliers_org_code_idx` | yes | orgId, code |
| `suppliers` | `suppliers_org_idx` | no | orgId, branchId, status |
| `requisitions` | `requisitions_org_code_idx` | yes | orgId, code |
| `requisitions` | `requisitions_org_idx` | no | orgId, branchId, status |
| `requisition_lines` | `requisition_lines_req_idx` | no | orgId, requisitionId |
| `purchase_orders` | `purchase_orders_org_code_idx` | yes | orgId, code |
| `purchase_orders` | `purchase_orders_org_idx` | no | orgId, branchId, status |
| `purchase_order_lines` | `po_lines_po_idx` | no | orgId, purchaseOrderId |
| `reorder_rules` | `reorder_rules_org_part_live_idx` | yes | orgId, partId |
| `reorder_rules` | `reorder_rules_org_idx` | no | orgId, branchId, status |
| `technicians` | `technicians_org_idx` | no | orgId, branchId |
| `leads` | `leads_stage_idx` | no | orgId, stage |
| `public_leads` | `public_leads_org_idx` | no | orgId, status |
| `customer_feedback` | `customer_feedback_org_idx` | no | orgId, branchId |
| `customer_feedback` | `customer_feedback_portal_job_idx` | yes | jobCardId |
| `chart_of_accounts` | `coa_org_code_idx` | yes | orgId, code |
| `journal_entries` | `journal_org_code_idx` | yes | orgId, code |
| `journal_entries` | `journal_entries_source_idx` | no | orgId, source, sourceId |
| `journal_entries` | `journal_entries_source_uniq` | yes | orgId, source, sourceId |
| `journal_lines` | `journal_lines_entry_idx` | no | orgId, journalEntryId |
| `journal_lines` | `journal_lines_account_idx` | no | orgId, accountId |
| `budgets` | `budgets_org_code_idx` | yes | orgId, code |
| `budgets` | `budgets_org_account_period_idx` | yes | orgId, accountCode, periodStart, periodEnd |
| `expenses` | `expenses_org_code_idx` | yes | orgId, code |
| `bank_statements` | `bank_statements_org_idx` | no | orgId, matched |
| `saved_reports` | `saved_reports_org_idx` | no | orgId, createdBy |
| `insurance_policies` | `insurance_policies_org_number_idx` | yes | orgId, policyNumber |
| `insurance_policies` | `insurance_policies_org_idx` | no | orgId, branchId, status |
| `insurance_claims` | `insurance_claims_org_number_idx` | yes | orgId, claimNumber |
| `insurance_claims` | `insurance_claims_policy_idx` | no | orgId, policyId |
| `insurance_claims` | `insurance_claims_org_idx` | no | orgId, branchId, status |
| `insurance_claims` | `insurance_claims_incident_idx` | no | orgId, incidentId |
| `loan_contracts` | `loan_contracts_org_number_idx` | yes | orgId, contractNumber |
| `loan_contracts` | `loan_contracts_org_idx` | no | orgId, branchId, status |
| `loan_repayments` | `loan_repayments_contract_idx` | no | orgId, loanContractId, sequence |
| `equipment_warranties` | `equipment_warranties_org_number_idx` | yes | orgId, warrantyNumber |
| `equipment_warranties` | `equipment_warranties_org_idx` | no | orgId, branchId, status |
| `warehouse_zones` | `warehouse_zones_org_code_idx` | yes | orgId, code |
| `warehouse_zones` | `warehouse_zones_org_idx` | no | orgId, branchId, status |
| `org_decisions` | `org_decisions_org_key_idx` | yes | orgId, key |
| `notifications` | `notifications_org_idx` | no | orgId, branchId, readAt |
| `notifications` | `notifications_org_created_idx` | no | orgId, createdAt |
| `dashboard_widget_prefs` | `dashboard_widget_prefs_org_widget_idx` | yes | orgId, widgetKey |
| `device_tokens` | `device_tokens_org_token_idx` | yes | orgId, token |
| `device_tokens` | `device_tokens_user_idx` | no | orgId, userId |
| `notification_preferences` | `notification_preferences_user_category_idx` | yes | orgId, userId, category |
| `parts_network_members` | `parts_network_members_org_code_idx` | yes | orgId, code |
| `parts_network_members` | `parts_network_members_org_idx` | no | orgId, branchId, status |
| `parts_network_requests` | `parts_network_requests_org_code_idx` | yes | orgId, code |
| `parts_network_requests` | `parts_network_requests_org_idx` | no | orgId, branchId, direction, status |
| `parts_network_quotations` | `parts_network_quotations_org_code_idx` | yes | orgId, code |
| `parts_network_quotations` | `parts_network_quotations_request_idx` | no | orgId, requestId, status |
| `parts_network_orders` | `parts_network_orders_org_code_idx` | yes | orgId, code |
| `parts_network_orders` | `parts_network_orders_org_idx` | no | orgId, branchId, direction, status |
| `employees` | `employees_org_number_idx` | yes | orgId, employeeNumber |
| `employees` | `employees_org_user_idx` | yes | orgId, userId |
| `employees` | `employees_org_id_key` | yes | orgId, id |
| `employees` | `employees_org_idx` | no | orgId, branchId, status |
| `payroll_runs` | `payroll_runs_org_period_idx` | yes | orgId, period |
| `payroll_runs` | `payroll_runs_org_idx` | no | orgId, branchId, status |
| `payroll_lines` | `payroll_lines_run_idx` | no | orgId, payrollRunId |
| `timesheets` | `timesheets_employee_idx` | no | orgId, employeeId, workDate |
| `portal_contact_prefs` | `portal_contact_prefs_org_user_idx` | yes | orgId, userId |
| `portal_messages` | `portal_messages_customer_idx` | no | orgId, customerId, createdAt |
| `portal_messages` | `portal_messages_feedback_idx` | no | orgId, feedbackId |
| `leave_requests` | `leave_requests_employee_idx` | no | orgId, employeeId, status |
| `training_courses` | `training_courses_org_code_idx` | yes | orgId, code |
| `training_courses` | `training_courses_org_idx` | no | orgId, branchId, status |
| `training_enrolments` | `training_enrolments_org_course_employee_idx` | yes | orgId, courseCode, employeeId |
| `training_enrolments` | `training_enrolments_org_idx` | no | orgId, branchId, status |
| `training_enrolments` | `training_enrolments_employee_idx` | no | orgId, employeeId |
| `compliance_obligations` | `compliance_obligations_org_code_idx` | yes | orgId, code |
| `compliance_obligations` | `compliance_obligations_org_idx` | no | orgId, branchId, status, dueDate |
| `quality_nonconformities` | `quality_nonconformities_org_code_idx` | yes | orgId, code |
| `quality_nonconformities` | `quality_nonconformities_org_idx` | no | orgId, branchId, status |
| `waste_disposals` | `waste_disposals_org_code_idx` | yes | orgId, code |
| `waste_disposals` | `waste_disposals_org_idx` | no | orgId, branchId, status, collectedOn |
| `safety_incidents` | `safety_incidents_org_code_idx` | yes | orgId, code |
| `safety_incidents` | `safety_incidents_org_idx` | no | orgId, branchId, status, occurredAt |
| `calibration_equipment` | `calibration_equipment_org_code_idx` | yes | orgId, code |
| `calibration_equipment` | `calibration_equipment_org_idx` | no | orgId, branchId, status |
| `calibration_records` | `calibration_records_equipment_idx` | no | orgId, equipmentId, calibratedOn |
| `contracts` | `contracts_org_code_idx` | yes | orgId, code |
| `contracts` | `contracts_org_idx` | no | orgId, branchId, status, endDate |
| `obd_dtc_readings` | `obd_dtc_readings_device_idx` | no | orgId, deviceId |
| `ai_org_settings` | `ai_org_settings_org_idx` | yes | orgId |
| `ai_prompt_templates` | `ai_prompt_templates_org_key_locale_version_idx` | yes | orgId, templateKey, locale, templateVersion |
| `ai_threads` | `ai_threads_user_idx` | no | orgId, userId, updatedAt |
| `ai_messages` | `ai_messages_thread_idx` | no | orgId, threadId, createdAt |
| `ai_outputs` | `ai_outputs_org_created_idx` | no | orgId, createdAt |
| `ai_pending_actions` | `ai_pending_actions_thread_idx` | no | orgId, threadId |
| `automation_rules` | `automation_rules_event_idx` | no | orgId, event, enabled |
| `automation_runs` | `automation_runs_org_created_idx` | no | orgId, createdAt |
| `damage_assessments` | `damage_assessments_job_idx` | no | orgId, jobCardId |
| `feature_flags` | `feature_flags_org_key_idx` | yes | orgId, featureKey |
| `feature_flags` | `feature_flags_org_idx` | no | orgId, branchId |
| `saas_plans` | `saas_plans_code_key` | yes | code |
| `otp_challenges` | `otp_destination_idx` | no | destination, createdAt |
| `gateway_payments` | `gateway_payments_invoice_idx` | no | orgId, invoiceId |
| `gateway_payments` | `gateway_payments_provider_ref_idx` | yes | provider, providerRef |
| `gateway_refunds` | `gateway_refunds_org_key_idx` | yes | orgId, idempotencyKey |
| `gateway_refunds` | `gateway_refunds_payment_idx` | no | orgId, gatewayPaymentId |
| `gateway_refunds` | `gateway_refunds_note_idx` | no | orgId, creditNoteId |
| `webhook_events` | `webhook_events_provider_event_idx` | yes | provider, eventId |
| `message_deliveries` | `message_deliveries_recipient_idx` | no | recipientHash, createdAt |
| `message_deliveries` | `message_deliveries_provider_msg_idx` | yes | provider, providerMessageId |
| `user_mfa` | `user_mfa_org_user_idx` | yes | orgId, userId |
| `webauthn_credentials` | `webauthn_credentials_credential_idx` | yes | credentialId |
| `webauthn_credentials` | `webauthn_credentials_user_idx` | no | orgId, userId |
| `auth_challenges` | `auth_challenges_challenge_idx` | no | purpose, challenge |
| `org_identity_providers` | `org_identity_providers_org_idx` | yes | orgId |
| `user_identities` | `user_identities_org_subject_idx` | yes | orgId, issuer, subject |
| `login_throttle` | `login_throttle_updated_idx` | no | updatedAt |
| `approval_links` | `approval_links_token_idx` | yes | orgId, tokenHash |
| `approval_links` | `approval_links_estimate_idx` | no | orgId, estimateId, usedAt |
| `approval_links` | `approval_links_active_idx` | no | expiresAt |
| `approval_evidence` | `approval_evidence_link_idx` | no | orgId, approvalLinkId |
| `approval_evidence` | `approval_evidence_estimate_idx` | no | orgId, estimateId |
| `audit_log` | `audit_entity_idx` | no | orgId, entity, entityId |
| `audit_log` | `audit_ts_idx` | no | orgId, ts |
| `idempotency_keys` | `idempotency_org_key_idx` | yes | orgId, key, endpoint |
| `zatca_egs_units` | `zatca_egs_units_one_live_idx` | yes | orgId |
| `zatca_submissions` | `zatca_submissions_document_idx` | yes | orgId, documentType, documentId |
| `zatca_submissions` | `zatca_submissions_due_idx` | no | orgId, nextAttemptAt |
| `zatca_submissions` | `zatca_submissions_recent_idx` | no | orgId, createdAt |
| `payment_tokens` | `payment_tokens_org_ref_idx` | yes | orgId, provider, tokenRef |
| `payment_tokens` | `payment_tokens_customer_idx` | no | orgId, customerId, status |
| `customer_notifications` | `customer_notifications_inbox_idx` | no | orgId, customerId, readAt, createdAt |
| `backup_drill_results` | `backup_drill_results_org_idx` | no | orgId, drilledAt |
| `loyalty_settings` | `loyalty_settings_org_idx` | yes | orgId |
| `loyalty_tiers` | `loyalty_tiers_org_threshold_idx` | yes | orgId, minLifetimePoints |
| `loyalty_entries` | `loyalty_entries_customer_idx` | no | orgId, customerId, createdAt |
| `referral_codes` | `referral_codes_org_code_idx` | yes | orgId, code |
| `referrals` | `referrals_org_status_idx` | no | orgId, status |
| `marketing_automation_rules` | `marketing_automation_rules_org_idx` | no | orgId, enabled |
| `marketing_automation_runs` | `marketing_automation_runs_rule_idx` | no | orgId, ruleId, createdAt |
| `appointment_reminders` | `appointment_reminders_org_status_idx` | no | orgId, status, sendAt |
| `chat_threads` | `chat_threads_org_idx` | no | orgId, status, lastMessageAt |
| `chat_messages` | `chat_messages_thread_idx` | no | orgId, threadId, createdAt |
| `vin_decodes` | `vin_decodes_org_idx` | no | orgId, branchId, createdAt |
| `tow_providers` | `tow_providers_org_idx` | no | orgId, branchId, status |
| `tow_trucks` | `tow_trucks_provider_idx` | no | orgId, providerId |
| `tow_trucks` | `tow_trucks_org_plate_idx` | yes | orgId, plate |
| `tow_requests` | `tow_requests_org_code_idx` | yes | orgId, code |
| `tow_requests` | `tow_requests_org_idx` | no | orgId, branchId, status |
| `estimate_videos` | `estimate_videos_estimate_idx` | no | orgId, estimateId |
| `document_templates` | `document_templates_org_kind_locale_name_idx` | yes | orgId, kind, locale, name |
| `document_templates` | `document_templates_org_idx` | no | orgId, kind, status |
| `documents` | `documents_org_idx` | no | orgId, branchId, category |
| `documents` | `documents_entity_idx` | no | orgId, entityType, entityId |
| `franchise_units` | `franchise_units_org_code_idx` | yes | orgId, code |
| `franchise_units` | `franchise_units_org_branch_idx` | yes | orgId, branchId |
| `workshop_tools` | `workshop_tools_org_code_idx` | yes | orgId, code |
| `workshop_tools` | `workshop_tools_org_idx` | no | orgId, branchId, status |
| `workshop_tool_checkouts` | `workshop_tool_checkouts_tool_idx` | no | orgId, toolId, recordedAt |
| `sales_playbook_entries` | `sales_playbook_entries_org_idx` | no | orgId, locale, position |
| `service_bays` | `service_bays_org_code_idx` | yes | orgId, code |
| `service_bays` | `service_bays_org_idx` | no | orgId, branchId, status |
| `workshop_photos` | `workshop_photos_job_idx` | no | orgId, jobCardId |
| `workshop_photos` | `workshop_photos_walkaround_idx` | no | orgId, walkaroundId |
| `checklist_templates` | `checklist_templates_org_idx` | no | orgId, branchId, active |
| `vehicle_checklists` | `vehicle_checklists_org_idx` | no | orgId, branchId, status |
| `vehicle_checklists` | `vehicle_checklists_job_idx` | no | orgId, jobCardId |
| `vehicle_walkarounds` | `vehicle_walkarounds_org_idx` | no | orgId, branchId, createdAt |
| `vehicle_walkarounds` | `vehicle_walkarounds_job_idx` | no | orgId, jobCardId |
| `tyre_sets` | `tyre_sets_vehicle_idx` | no | orgId, vehicleId |
| `tyres` | `tyres_set_idx` | no | orgId, tyreSetId |
| `tyre_measurements` | `tyre_measurements_tyre_idx` | no | orgId, tyreId, measuredAt |
| `storage_slots` | `storage_slots_org_code_idx` | yes | orgId, code |
| `storage_slots` | `storage_slots_org_idx` | no | orgId, branchId, status |
| `stored_items` | `stored_items_slot_idx` | no | orgId, slotId, status |
| `loaner_vehicles` | `loaner_vehicles_org_plate_idx` | yes | orgId, plate |
| `loaner_agreements` | `loaner_agreements_loaner_idx` | no | orgId, loanerId, status |
| `call_logs` | `call_logs_org_code_idx` | yes | orgId, code |
| `call_logs` | `call_logs_org_idx` | no | orgId, branchId, status |
| `call_logs` | `call_logs_follow_up_idx` | no | orgId, status, followUpDue |
| `call_logs` | `call_logs_started_idx` | no | orgId, startedAt |
| `call_logs` | `call_logs_customer_idx` | no | orgId, customerId |
| `call_logs` | `call_logs_agent_idx` | no | orgId, agentId |
| `supplier_bills` | `supplier_bills_org_code_idx` | yes | orgId, code |
| `supplier_bills` | `supplier_bills_org_idx` | no | orgId, branchId, status |
| `supplier_bills` | `supplier_bills_open_due_idx` | no | orgId, dueDate |
| `supplier_bills` | `supplier_bills_po_idx` | no | orgId, purchaseOrderId |
| `supplier_bill_payments` | `supplier_bill_payments_bill_idx` | no | orgId, supplierBillId |
| `time_clock_entries` | `time_clock_entries_one_open_idx` | yes | orgId, technicianId |
| `time_clock_entries` | `time_clock_entries_org_idx` | no | orgId, branchId, workDate |
| `time_clock_entries` | `time_clock_entries_tech_idx` | no | orgId, technicianId, clockInAt |
| `time_clock_entries` | `time_clock_entries_user_idx` | no | orgId, userId |
| `time_clock_policies` | `time_clock_policies_org_idx` | yes | orgId |
| `technician_profiles` | `technician_profiles_org_technician_idx` | yes | orgId, technicianId |
| `technician_profiles` | `technician_profiles_user_idx` | no | orgId, userId |
| `staff_schedules` | `staff_schedules_org_day_idx` | no | orgId, branchId, workDate |
| `staff_schedules` | `staff_schedules_employee_idx` | no | orgId, employeeId, workDate |
| `performance_criteria` | `performance_criteria_org_code_idx` | yes | orgId, code |
| `performance_reviews` | `performance_reviews_once_per_period_idx` | yes | orgId, employeeId, periodStart, periodEnd |
| `performance_reviews` | `performance_reviews_org_idx` | no | orgId, branchId, status |
| `performance_reviews` | `performance_reviews_subject_idx` | no | orgId, employeeUserId |
| `insurance_incidents` | `insurance_incidents_org_number_idx` | yes | orgId, incidentNumber |
| `insurance_incidents` | `insurance_incidents_org_idx` | no | orgId, branchId, occurredAt |
| `insurance_incident_parties` | `insurance_incident_parties_incident_idx` | no | orgId, incidentId |
| `insurance_case_events` | `insurance_case_events_claim_idx` | no | orgId, claimId, createdAt |
| `insurance_case_events` | `insurance_case_events_incident_idx` | no | orgId, incidentId, createdAt |
| `insurance_repair_authorizations` | `insurance_repair_auth_org_number_idx` | yes | orgId, authorizationNumber |
| `insurance_repair_authorizations` | `insurance_repair_auth_claim_idx` | no | orgId, claimId |
| `insurance_claim_supplements` | `insurance_claim_suppl_org_number_idx` | yes | orgId, supplementNumber |
| `insurance_claim_supplements` | `insurance_claim_suppl_claim_idx` | no | orgId, claimId |
| `insurance_providers` | `insurance_providers_org_code_idx` | yes | orgId, code |
| `org_access_policy` | `org_access_policy_org_idx` | yes | orgId |
| `user_access_grants` | `user_access_grants_org_user_module_idx` | yes | orgId, userId, module |
| `user_access_grants` | `user_access_grants_user_idx` | no | orgId, userId |
| `rbac_matrix` | `rbac_matrix_org_module_role_idx` | yes | orgId, module, role |
| `emerging_technologies` | `emerging_technologies_org_idx` | no | orgId, branchId |
| `next_gen_technologies` | `next_gen_technologies_org_idx` | no | orgId, branchId |
| `quality_control` | `quality_control_org_idx` | no | orgId, branchId |
| `workflow_builder` | `workflow_builder_org_idx` | no | orgId, branchId |
| `workflow_runs` | `workflow_runs_org_idx` | no | orgId, branchId, status |
| `workflow_runs` | `workflow_runs_subject_idx` | no | orgId, subjectKind, subjectId |
| `workflow_run_steps` | `workflow_run_steps_run_index_idx` | yes | runId, stepIndex |
| `workflow_run_steps` | `workflow_run_steps_org_idx` | no | orgId, branchId |
