<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/architecture.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/db/schema.ts
       - server/drizzle/*.sql
-->

# Database design

**Status:** GENERATED · **Sources as of:** 2026-11-29

PostgreSQL, accessed through Drizzle ORM. 314 tables, 5774 columns, 181 migrations.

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
| `server/drizzle/0090_appointment_series.sql` | — |
| `server/drizzle/0091_customer_notification_preferences.sql` | — |
| `server/drizzle/0092_vehicle_driver_documents.sql` | — |
| `server/drizzle/0093_attendance_location_biometric.sql` | — |
| `server/drizzle/0094_job_timer.sql` | — |
| `server/drizzle/0095_commissions.sql` | — |
| `server/drizzle/0096_fuel_logs.sql` | — |
| `server/drizzle/0097_odometer_readings.sql` | — |
| `server/drizzle/0098_plan_catalogue.sql` | — |
| `server/drizzle/0099_promotions.sql` | — |
| `server/drizzle/0100_fleet_contract_versions.sql` | — |
| `server/drizzle/0101_gate_passes.sql` | — |
| `server/drizzle/0102_drivers.sql` | — |
| `server/drizzle/0103_document_expiry_alerts.sql` | — |
| `server/drizzle/0104_retention.sql` | — |
| `server/drizzle/0105_erasure_requests.sql` | — |
| `server/drizzle/0106_ledger_immutability.sql` | — |
| `server/drizzle/0107_rls_initplan_promotions.sql` | — |
| `server/drizzle/0108_integration_center.sql` | — |
| `server/drizzle/0109_vehicle_parties.sql` | — |
| `server/drizzle/0110_admin_ip_allowlist.sql` | — |
| `server/drizzle/0111_auth_hardening.sql` | — |
| `server/drizzle/0112_impersonation_and_account_expiry.sql` | — |
| `server/drizzle/0113_field_encryption.sql` | — |
| `server/drizzle/0114_business_registration.sql` | — |
| `server/drizzle/0115_vehicle_driver_documents_scope_reads.sql` | — |
| `server/drizzle/0116_job_assignment_offers.sql` | — |
| `server/drizzle/0117_tool_requests_and_service.sql` | — |
| `server/drizzle/0118_expected_duration_kpis.sql` | — |
| `server/drizzle/0119_document_expiry_discovery.sql` | — |
| `server/drizzle/0120_repair_authorization.sql` | — |
| `server/drizzle/0121_job_card_booked_start.sql` | — |
| `server/drizzle/0122_sales_targets.sql` | — |
| `server/drizzle/0123_repair_case_invoice_uniqueness.sql` | — |
| `server/drizzle/0124_workflow_runs.sql` | — |
| `server/drizzle/0125_pdpl_consent_and_requests.sql` | — |
| `server/drizzle/0126_sales_targets_initplan.sql` | — |
| `server/drizzle/0127_rbac_matrix_self_read.sql` | — |
| `server/drizzle/0128_brand_profiles.sql` | — |
| `server/drizzle/0129_invoice_summary_rollup.sql` | — |
| `server/drizzle/0130_customer_segments.sql` | — |
| `server/drizzle/0131_inspection_finding_review.sql` | — |
| `server/drizzle/0132_job_service_moves.sql` | — |
| `server/drizzle/0133_maintenance_schedules.sql` | — |
| `server/drizzle/0134_workshop_floor.sql` | — |
| `server/drizzle/0135_job_part_requests.sql` | — |
| `server/drizzle/0136_customer_part_warranties.sql` | — |
| `server/drizzle/0137_part_branch_stock.sql` | — |
| `server/drizzle/0138_vehicle_history_shares.sql` | — |
| `server/drizzle/0139_service_reminders.sql` | — |
| `server/drizzle/0140_board_external_exception.sql` | — |
| `server/drizzle/0141_money_stock_reference_integrity.sql` | — |
| `server/drizzle/0142_ownership_reference_integrity.sql` | — |
| `server/drizzle/0143_job_line_progress.sql` | — |
| `server/drizzle/0144_qc_checklist_result.sql` | — |
| `server/drizzle/0145_vehicle_history_shares_initplan.sql` | — |
| `server/drizzle/0146_job_cards_release_clause.sql` | — |
| `server/drizzle/0147_coa_odoo_fields.sql` | — |
| `server/drizzle/0148_daily_closes.sql` | — |
| `server/drizzle/0149_journals_settings_sequences.sql` | — |
| `server/drizzle/0150_moves_and_items.sql` | — |
| `server/drizzle/0151_partners_payment_terms.sql` | — |
| `server/drizzle/0152_taxes.sql` | — |
| `server/drizzle/0153_payments_and_matching.sql` | — |
| `server/drizzle/0154_odoo_external_ids.sql` | — |
| `server/drizzle/0155_parts_network_lines.sql` | — |
| `server/drizzle/0156_parts_catalog.sql` | — |
| `server/drizzle/0157_fiscal_periods.sql` | — |
| `server/drizzle/0158_year_end_close.sql` | — |
| `server/drizzle/0159_bank_statement_match_targets.sql` | — |
| `server/drizzle/0160_bank_match_one_use.sql` | — |
| `server/drizzle/0161_opening_balance_single_entry.sql` | — |
| `server/drizzle/0162_workflow_definitions.sql` | — |
| `server/drizzle/0163_rls_gap_tables.sql` | — |
| `server/drizzle/0164_fleet_portal_terms.sql` | — |
| `server/drizzle/0165_fleet_estimate_decisions.sql` | — |
| `server/drizzle/0166_fleet_portal_scope.sql` | — |
| `server/drizzle/0167_user_login_phones.sql` | — |
| `server/drizzle/0168_user_prefs.sql` | — |
| `server/drizzle/0169_erasure_requests_self_file.sql` | — |
| `server/drizzle/0170_customer_branch_name.sql` | — |
| `server/drizzle/0171_job_core.sql` | — |
| `server/drizzle/0172_parts_flow.sql` | — |
| `server/drizzle/0173_billing_core.sql` | — |
| `server/drizzle/0174_parts_flow_estimate_link.sql` | — |
| `server/drizzle/0175_fleet_flow_accounts.sql` | — |
| `server/drizzle/0176_fleet_flow_check_in.sql` | — |
| `server/drizzle/0177_fleet_flow_release.sql` | — |
| `server/drizzle/0178_fleet_flow_events.sql` | — |
| `server/drizzle/0179_fleet_flow_statements.sql` | — |
| `server/drizzle/0180_insurance_flow.sql` | — |

## Structural guarantees

| Guarantee | Mechanism | Coverage |
| --- | --- | --- |
| Tenant isolation | RLS policy `p_tenant` on `org_id`, PERMISSIVE | 343 tables |
| Branch narrowing | RLS policy `r_branch`, RESTRICTIVE so it is AND-ed | 343 tables |
| Row ownership | RLS policy `r_own` for the own/self/assigned scopes | 36 tables |
| Owner cannot bypass | `FORCE ROW LEVEL SECURITY` | 343 tables |
| Optimistic concurrency | `bump_version` BEFORE UPDATE trigger | every table in the tenant array |
| Audit immutability | Trigger raising `insufficient_privilege` on UPDATE/DELETE | `audit_log` |
| Idempotency | Unique index on `(org_id, key, endpoint)` + stored response | `idempotency_keys` |
| Soft delete | `deleted_at`, filtered by the generic router | 294 tables |
| Money integrity | `bigint` halalas, never `numeric` | 98 tables carry money |

## Referential integrity — read this before drawing conclusions from an ERD

Only **451 of 976** relationships are backed by a database foreign key, and those are almost entirely `org_id`. The remaining 525 are `*_id` columns with no constraint. Integrity for those is the application's job, and there is no cascade.

The practical consequences: an orphaned reference is possible and will not be refused by the database; deleting a parent does not clean up children (though deletes are soft anyway); and a join that assumes a row exists needs to handle its absence.

## Indexes

| Table | Index | Unique | Columns |
| --- | --- | --- | --- |
| `tenant_feature_flags` | `tenant_feature_flags_org_idx` | no | orgId, key |
| `branches` | `branches_org_idx` | no | orgId |
| `users` | `users_org_email_idx` | yes | orgId, email |
| `users` | `users_org_phone_idx` | yes | orgId, phone |
| `users` | `users_customer_idx` | no | orgId, customerId |
| `users` | `users_supplier_idx` | no | orgId, supplierId |
| `users` | `users_org_id_key` | yes | orgId, id |
| `users` | `users_expires_idx` | no | orgId, expiresAt |
| `user_prefs` | `user_prefs_org_user_idx` | yes | orgId, userId |
| `user_sessions` | `user_sessions_user_idx` | no | orgId, userId |
| `impersonation_sessions` | `impersonation_sessions_org_idx` | no | orgId, branchId |
| `impersonation_sessions` | `impersonation_sessions_live_idx` | no | subjectUserId, expiresAt |
| `impersonation_sessions` | `impersonation_sessions_actor_idx` | no | actorUserId, startedAt |
| `impersonation_sessions` | `impersonation_sessions_one_live_idx` | yes | subjectUserId |
| `impersonation_sessions` | `impersonation_sessions_family_idx` | yes | familyId |
| `user_login_devices` | `user_login_devices_user_fingerprint_idx` | yes | orgId, userId, fingerprint |
| `user_login_devices` | `user_login_devices_user_idx` | no | orgId, userId |
| `fleets` | `fleets_org_idx` | no | orgId |
| `fleets` | `fleets_org_id_key` | yes | orgId, id |
| `fleet_contract_versions` | `fleet_contract_versions_fleet_no_idx` | yes | orgId, fleetId, versionNo |
| `fleet_contract_versions` | `fleet_contract_versions_fleet_idx` | no | orgId, fleetId, versionNo |
| `fleet_contract_version_tiers` | `fleet_contract_version_tiers_version_idx` | no | orgId, versionId, position |
| `fleet_contract_version_tiers` | `fleet_contract_version_tiers_version_code_idx` | yes | orgId, versionId, code |
| `fleet_sla_targets` | `fleet_sla_targets_version_class_idx` | yes | orgId, versionId, repairClass |
| `fleet_sla_targets` | `fleet_sla_targets_version_idx` | no | orgId, versionId |
| `fleet_contract_version_decisions` | `fleet_contract_version_decisions_version_idx` | yes | orgId, versionId |
| `fleet_contract_version_decisions` | `fleet_contract_version_decisions_fleet_idx` | no | orgId, fleetId, decidedAt |
| `customers` | `customers_org_idx` | no | orgId, branchId |
| `customers` | `customers_org_phone_idx` | yes | orgId, phone |
| `customers` | `customers_org_id_key` | yes | orgId, id |
| `vehicles` | `vehicles_org_idx` | no | orgId, branchId |
| `vehicles` | `vehicles_org_plate_idx` | yes | orgId, plate |
| `vehicles` | `vehicles_org_vin_idx` | yes | orgId, vin |
| `vehicles` | `vehicles_org_id_key` | yes | orgId, id |
| `vehicle_parties` | `vehicle_parties_org_idx` | no | orgId, branchId |
| `vehicle_parties` | `vehicle_parties_vehicle_idx` | no | orgId, vehicleId, role |
| `vehicle_parties` | `vehicle_parties_pairing_idx` | yes | orgId, vehicleId, role, partyId |
| `vehicle_history_shares` | `vehicle_history_shares_token_idx` | yes | orgId, tokenHash |
| `vehicle_history_shares` | `vehicle_history_shares_hash_idx` | no | tokenHash |
| `vehicle_history_shares` | `vehicle_history_shares_vehicle_idx` | no | orgId, vehicleId, createdAt |
| `vehicle_history_shares` | `vehicle_history_shares_live_idx` | no | orgId, expiresAt |
| `drivers` | `drivers_org_idx` | no | orgId, branchId |
| `drivers` | `drivers_org_licence_number_idx` | yes | orgId, licenceNumberBidx |
| `drivers` | `drivers_vehicle_idx` | no | orgId, vehicleId |
| `vehicle_documents` | `vehicle_documents_live_kind_idx` | yes | orgId, vehicleId, kind |
| `vehicle_documents` | `vehicle_documents_expiry_idx` | no | orgId, expiryDate |
| `vehicle_documents` | `vehicle_documents_org_idx` | no | orgId, branchId |
| `document_expiry_settings` | `document_expiry_settings_org_idx` | yes | orgId |
| `expiry_alerts` | `expiry_alerts_once_idx` | yes | orgId, subjectKind, subjectId, kind, expiryDate, thresholdDays |
| `expiry_alerts` | `expiry_alerts_outstanding_idx` | no | orgId, expiryDate |
| `expiry_alerts` | `expiry_alerts_org_idx` | no | orgId, branchId |
| `vehicle_driver_documents` | `vehicle_driver_documents_subject_idx` | no | orgId, subject, subjectId |
| `vehicle_driver_documents` | `vehicle_driver_documents_status_idx` | no | orgId, verificationStatus |
| `vehicle_driver_documents` | `vehicle_driver_documents_type_per_subject_idx` | yes | orgId, subject, subjectId, documentType |
| `maintenance_templates` | `maintenance_templates_org_idx` | no | orgId, branchId |
| `vehicle_maintenance_schedules` | `vehicle_maintenance_schedules_live_idx` | yes | orgId, vehicleId, templateId |
| `vehicle_maintenance_schedules` | `vehicle_maintenance_schedules_vehicle_idx` | no | orgId, vehicleId |
| `job_cards` | `job_cards_org_code_idx` | yes | orgId, code |
| `job_cards` | `job_cards_org_id_key` | yes | orgId, id |
| `job_cards` | `job_cards_org_idx` | no | orgId, branchId, status |
| `job_cards` | `job_cards_tech_idx` | no | orgId, assignedTechId |
| `job_cards` | `job_cards_appointment_idx` | no | orgId, appointmentId |
| `job_cards` | `job_cards_redoes_idx` | no | orgId, redoesJobCardId |
| `appointments` | `appointments_date_idx` | no | orgId, branchId, scheduledDate |
| `appointments` | `appointments_bay_idx` | no | orgId, scheduledDate, bay |
| `appointments` | `appointments_series_idx` | no | orgId, seriesId |
| `appointment_series` | `appointment_series_org_idx` | no | orgId, status, startMinute |
| `appointment_series` | `appointment_series_end_idx` | no | orgId, endDate |
| `appointment_series_exceptions` | `appointment_series_exceptions_idx` | yes | orgId, seriesId, occurrenceDate |
| `appointment_series_exceptions` | `appointment_series_exceptions_series_idx` | no | orgId, seriesId |
| `estimates` | `estimates_org_code_idx` | yes | orgId, code |
| `estimates` | `estimates_org_idx` | no | orgId, branchId, status |
| `estimates` | `estimates_org_id_key` | yes | orgId, id |
| `estimate_versions` | `estimate_versions_org_id_key` | yes | orgId, id |
| `estimate_versions` | `estimate_versions_estimate_id_key` | yes | orgId, estimateId, id |
| `estimate_versions` | `estimate_versions_no_idx` | yes | orgId, estimateId, versionNo |
| `estimate_versions` | `estimate_versions_job_idx` | no | orgId, jobCardId |
| `estimate_lines` | `estimate_lines_estimate_idx` | no | orgId, estimateId |
| `estimate_lines` | `estimate_lines_version_idx` | no | orgId, versionId |
| `estimate_lines` | `estimate_lines_org_id_key` | yes | orgId, id |
| `estimate_approvals` | `estimate_approvals_version_idx` | no | orgId, versionId, at |
| `qc_rounds` | `qc_rounds_org_id_key` | yes | orgId, id |
| `qc_rounds` | `qc_rounds_job_round_idx` | yes | orgId, jobCardId, roundNo |
| `qc_round_items` | `qc_round_items_key_idx` | yes | orgId, roundId, itemKey |
| `declined_jobs` | `declined_jobs_org_idx` | no | orgId, branchId, status |
| `declined_jobs` | `declined_jobs_estimate_idx` | no | orgId, estimateId |
| `declined_jobs` | `declined_jobs_line_once_idx` | yes | orgId, estimateLineId |
| `inspection_findings` | `inspection_findings_job_idx` | no | orgId, jobCardId |
| `inspection_findings` | `inspection_findings_review_idx` | no | orgId, reviewStatus |
| `inspection_findings` | `inspection_findings_estimate_line_idx` | no | orgId, estimateLineId |
| `inspection_media` | `inspection_media_finding_idx` | no | orgId, findingId |
| `inspection_media` | `inspection_media_job_idx` | no | orgId, jobCardId |
| `delivery_signoffs` | `delivery_signoffs_job_idx` | no | orgId, jobCardId |
| `gate_passes` | `gate_passes_job_idx` | no | orgId, jobCardId |
| `gate_passes` | `gate_passes_code_idx` | yes | orgId, code |
| `job_holds` | `job_holds_open_idx` | yes | orgId, jobCardId, reason |
| `job_holds` | `job_holds_job_idx` | no | orgId, jobCardId |
| `job_holds` | `job_holds_org_idx` | no | orgId, branchId |
| `job_line_progress` | `job_line_progress_live_idx` | yes | orgId, estimateLineId |
| `job_line_progress` | `job_line_progress_job_idx` | no | orgId, jobCardId |
| `reception_queue_entries` | `reception_queue_entries_ticket_idx` | yes | orgId, branchId, serviceDate, ticketNumber |
| `reception_queue_entries` | `reception_queue_entries_appointment_idx` | yes | orgId, appointmentId |
| `reception_queue_entries` | `reception_queue_entries_day_idx` | no | orgId, branchId, serviceDate, status |
| `waiting_room_displays` | `waiting_room_displays_token_idx` | yes | tokenHash |
| `waiting_room_displays` | `waiting_room_displays_org_idx` | no | orgId, branchId |
| `canned_jobs` | `canned_jobs_org_idx` | no | orgId, branchId, active |
| `canned_jobs` | `canned_jobs_standard_service_idx` | yes | orgId, service |
| `canned_jobs` | `canned_jobs_org_id_key` | yes | orgId, id |
| `canned_job_lines` | `canned_job_lines_job_idx` | no | orgId, cannedJobId |
| `invoices` | `invoices_org_code_idx` | yes | orgId, code |
| `invoices` | `invoices_org_icv_idx` | yes | orgId, icv |
| `invoices` | `invoices_org_zatca_uuid_idx` | yes | orgId, zatcaUuid |
| `invoices` | `invoices_org_idx` | no | orgId, branchId, status |
| `invoices` | `invoices_estimate_idx` | no | orgId, estimateId |
| `invoices` | `invoices_customer_idx` | no | orgId, customerId |
| `invoices` | `invoices_org_id_key` | yes | orgId, id |
| `invoice_lines` | `invoice_lines_invoice_idx` | no | orgId, invoiceId |
| `invoice_lines` | `invoice_lines_tax_idx` | no | orgId, taxId |
| `invoice_lines` | `invoice_lines_canned_job_idx` | no | orgId, cannedJobId |
| `payments` | `payments_org_id_key` | yes | orgId, id |
| `payments` | `payments_invoice_idx` | no | orgId, invoiceId |
| `daily_closes` | `daily_closes_branch_day_idx` | yes | orgId, branchId, businessDate |
| `receipts` | `receipts_org_code_idx` | yes | orgId, code |
| `receipts` | `receipts_org_id_key` | yes | orgId, id |
| `credit_notes` | `credit_notes_org_id_key` | yes | orgId, id |
| `credit_notes` | `credit_notes_org_code_idx` | yes | orgId, code |
| `credit_notes` | `credit_notes_org_icv_idx` | yes | orgId, icv |
| `credit_notes` | `credit_notes_org_zatca_uuid_idx` | yes | orgId, zatcaUuid |
| `credit_notes` | `credit_notes_invoice_idx` | no | orgId, invoiceId |
| `credit_notes` | `credit_notes_debit_note_idx` | no | orgId, debitNoteId |
| `credit_note_lines` | `credit_note_lines_note_idx` | no | orgId, creditNoteId |
| `credit_note_lines` | `credit_note_lines_tax_idx` | no | orgId, taxId |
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
| `debit_note_lines` | `debit_note_lines_tax_idx` | no | orgId, taxId |
| `debit_note_lines` | `debit_note_lines_org_id_id_idx` | yes | orgId, id |
| `debit_note_payments` | `debit_note_payments_note_idx` | no | orgId, debitNoteId |
| `parts` | `parts_org_sku_idx` | yes | orgId, sku |
| `parts` | `parts_org_idx` | no | orgId, branchId |
| `parts` | `parts_org_zone_idx` | no | orgId, zoneCode |
| `parts` | `parts_org_id_key` | yes | orgId, id |
| `inventory_movements` | `inventory_movements_part_idx` | no | orgId, partId |
| `part_branch_stock` | `part_branch_stock_branch_idx` | no | orgId, branchId |
| `suppliers` | `suppliers_org_code_idx` | yes | orgId, code |
| `suppliers` | `suppliers_org_idx` | no | orgId, branchId, status |
| `suppliers` | `suppliers_org_id_key` | yes | orgId, id |
| `requisitions` | `requisitions_org_code_idx` | yes | orgId, code |
| `requisitions` | `requisitions_org_idx` | no | orgId, branchId, status |
| `requisitions` | `requisitions_org_id_key` | yes | orgId, id |
| `requisition_lines` | `requisition_lines_req_idx` | no | orgId, requisitionId |
| `purchase_orders` | `purchase_orders_org_code_idx` | yes | orgId, code |
| `purchase_orders` | `purchase_orders_org_idx` | no | orgId, branchId, status |
| `purchase_orders` | `purchase_orders_org_id_key` | yes | orgId, id |
| `purchase_order_lines` | `po_lines_po_idx` | no | orgId, purchaseOrderId |
| `purchase_order_lines` | `purchase_order_lines_org_id_key` | yes | orgId, id |
| `reorder_rules` | `reorder_rules_org_part_live_idx` | yes | orgId, partId |
| `reorder_rules` | `reorder_rules_org_idx` | no | orgId, branchId, status |
| `technicians` | `technicians_org_idx` | no | orgId, branchId |
| `leads` | `leads_stage_idx` | no | orgId, stage |
| `public_leads` | `public_leads_org_idx` | no | orgId, status |
| `customer_feedback` | `customer_feedback_org_idx` | no | orgId, branchId |
| `customer_feedback` | `customer_feedback_portal_job_idx` | yes | jobCardId |
| `chart_of_accounts` | `coa_org_code_idx` | yes | orgId, code |
| `chart_of_accounts` | `coa_org_group_idx` | no | orgId, groupId |
| `chart_of_accounts` | `chart_of_accounts_org_id_key` | yes | orgId, id |
| `account_groups` | `account_groups_org_range_idx` | yes | orgId, codePrefixStart, codePrefixEnd |
| `account_groups` | `account_groups_org_parent_idx` | no | orgId, parentId |
| `account_journals` | `account_journals_org_code_idx` | yes | orgId, code |
| `account_journals` | `account_journals_org_id_key` | yes | orgId, id |
| `account_journals` | `account_journals_org_type_branch_idx` | no | orgId, type, branchId |
| `company_accounting_settings` | `company_accounting_settings_org_idx` | yes | orgId |
| `fiscal_periods` | `fiscal_periods_org_period_idx` | yes | orgId, period |
| `fiscal_periods` | `fiscal_periods_status_idx` | no | orgId, status, period |
| `journal_entries` | `journal_entries_org_partner_idx` | no | orgId, partnerId |
| `journal_entries` | `journal_org_code_idx` | yes | orgId, code |
| `journal_entries` | `journal_entries_org_journal_date_idx` | no | orgId, journalId, entryDate |
| `journal_entries` | `journal_entries_source_idx` | no | orgId, source, sourceId |
| `journal_entries` | `journal_entries_source_uniq` | yes | orgId, source, sourceId |
| `journal_entries` | `journal_entries_org_id_key` | yes | orgId, id |
| `journal_entries` | `journal_entries_opening_balance_uniq` | yes | orgId |
| `journal_lines` | `journal_lines_org_id_key` | yes | orgId, id |
| `journal_lines` | `journal_lines_entry_idx` | no | orgId, journalEntryId |
| `journal_lines` | `journal_lines_account_idx` | no | orgId, accountId |
| `journal_lines` | `journal_lines_tax_idx` | no | orgId, taxId |
| `journal_entry_payment_state` | `journal_entry_payment_state_org_state_idx` | no | orgId, paymentState |
| `journal_line_reconcile_state` | `journal_line_reconcile_state_org_matching_idx` | no | orgId, matchingNumber |
| `payment_terms` | `payment_terms_org_name_idx` | yes | orgId, name |
| `payment_terms` | `payment_terms_org_id_key` | yes | orgId, id |
| `partners` | `partners_org_id_key` | yes | orgId, id |
| `partners` | `partners_org_customer_idx` | yes | orgId, customerId |
| `partners` | `partners_org_supplier_idx` | yes | orgId, supplierId |
| `partners` | `partners_org_ref_idx` | yes | orgId, ref |
| `partners` | `partners_org_kind_idx` | no | orgId, kind |
| `partners` | `partners_org_vat_idx` | no | orgId, vatNumber |
| `year_end_closes` | `year_end_closes_org_year_idx` | yes | orgId, fiscalYear |
| `year_end_closes` | `year_end_closes_org_idx` | no | orgId, fiscalYear |
| `year_end_closes` | `year_end_closes_entry_idx` | no | orgId, journalEntryId |
| `fleet_estimate_decisions` | `fleet_estimate_decisions_final_idx` | yes | orgId, estimateId |
| `fleet_estimate_decisions` | `fleet_estimate_decisions_fleet_idx` | no | orgId, fleetId, decidedAt |
| `budgets` | `budgets_org_code_idx` | yes | orgId, code |
| `budgets` | `budgets_org_account_period_idx` | yes | orgId, accountCode, periodStart, periodEnd |
| `sales_targets` | `sales_targets_org_code_idx` | yes | orgId, code |
| `sales_targets` | `sales_targets_org_period_idx` | yes | orgId, periodStart, periodEnd |
| `expenses` | `expenses_org_code_idx` | yes | orgId, code |
| `bank_statements` | `bank_statements_org_idx` | no | orgId, matched |
| `bank_statements` | `bank_statements_account_payment_idx` | no | orgId, matchedAccountPaymentId |
| `bank_statements` | `bank_statements_journal_entry_idx` | no | orgId, matchedJournalEntryId |
| `saved_reports` | `saved_reports_org_idx` | no | orgId, createdBy |
| `insurance_policies` | `insurance_policies_org_number_idx` | yes | orgId, policyNumber |
| `insurance_policies` | `insurance_policies_org_idx` | no | orgId, branchId, status |
| `insurance_policies` | `insurance_policies_org_id_key` | yes | orgId, id |
| `insurance_claims` | `insurance_claims_org_number_idx` | yes | orgId, claimNumber |
| `insurance_claims` | `insurance_claims_policy_idx` | no | orgId, policyId |
| `insurance_claims` | `insurance_claims_org_idx` | no | orgId, branchId, status |
| `insurance_claims` | `insurance_claims_incident_idx` | no | orgId, incidentId |
| `loan_contracts` | `loan_contracts_org_number_idx` | yes | orgId, contractNumber |
| `loan_contracts` | `loan_contracts_org_idx` | no | orgId, branchId, status |
| `loan_contracts` | `loan_contracts_org_id_key` | yes | orgId, id |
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
| `parts_network_requests` | `parts_network_requests_org_id_key` | yes | orgId, id |
| `parts_network_quotations` | `parts_network_quotations_org_code_idx` | yes | orgId, code |
| `parts_network_quotations` | `parts_network_quotations_request_idx` | no | orgId, requestId, status |
| `parts_network_quotations` | `parts_network_quotations_org_id_key` | yes | orgId, id |
| `parts_network_orders` | `parts_network_orders_org_code_idx` | yes | orgId, code |
| `parts_network_orders` | `parts_network_orders_org_idx` | no | orgId, branchId, direction, status |
| `parts_network_orders` | `parts_network_orders_org_id_key` | yes | orgId, id |
| `parts_network_request_lines` | `parts_network_request_lines_request_idx` | no | orgId, requestId, lineNo |
| `parts_network_request_lines` | `parts_network_request_lines_request_line_no_idx` | yes | requestId, lineNo |
| `parts_network_request_lines` | `parts_network_request_lines_org_id_key` | yes | orgId, id |
| `parts_network_quotation_lines` | `parts_network_quotation_lines_quotation_idx` | no | orgId, quotationId |
| `parts_network_quotation_lines` | `parts_network_quotation_lines_request_line_idx` | no | orgId, requestLineId |
| `parts_network_quotation_lines` | `parts_network_quotation_lines_quotation_line_idx` | yes | quotationId, requestLineId |
| `parts_network_order_lines` | `parts_network_order_lines_order_idx` | no | orgId, orderId, lineNo |
| `parts_network_order_lines` | `parts_network_order_lines_request_line_idx` | no | orgId, requestLineId |
| `employees` | `employees_org_number_idx` | yes | orgId, employeeNumber |
| `employees` | `employees_org_user_idx` | yes | orgId, userId |
| `employees` | `employees_org_id_key` | yes | orgId, id |
| `employees` | `employees_org_idx` | no | orgId, branchId, status |
| `payroll_runs` | `payroll_runs_org_period_idx` | yes | orgId, period |
| `payroll_runs` | `payroll_runs_org_idx` | no | orgId, branchId, status |
| `payroll_runs` | `payroll_runs_org_id_key` | yes | orgId, id |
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
| `integrations` | `integrations_org_provider_idx` | yes | orgId, providerKey |
| `integration_events` | `integration_events_org_idx` | no | orgId, branchId |
| `integration_events` | `integration_events_provider_idx` | no | orgId, providerKey, occurredAt |
| `parts_catalog_lookups` | `parts_catalog_lookups_org_idx` | no | orgId, branchId, fetchedAt |
| `parts_catalog_lookups` | `parts_catalog_lookups_vehicle_idx` | no | orgId, vehicleId |
| `part_catalog_references` | `part_catalog_references_part_idx` | no | orgId, partId |
| `part_catalog_references` | `part_catalog_references_live_idx` | yes | orgId, partId, articleNumberNormalized |
| `ai_org_settings` | `ai_org_settings_org_idx` | yes | orgId |
| `ai_prompt_templates` | `ai_prompt_templates_org_key_locale_version_idx` | yes | orgId, templateKey, locale, templateVersion |
| `ai_threads` | `ai_threads_user_idx` | no | orgId, userId, updatedAt |
| `ai_messages` | `ai_messages_thread_idx` | no | orgId, threadId, createdAt |
| `ai_outputs` | `ai_outputs_org_created_idx` | no | orgId, createdAt |
| `ai_pending_actions` | `ai_pending_actions_thread_idx` | no | orgId, threadId |
| `automation_rules` | `automation_rules_event_idx` | no | orgId, event, enabled |
| `automation_runs` | `automation_runs_org_created_idx` | no | orgId, createdAt |
| `damage_assessments` | `damage_assessments_job_idx` | no | orgId, jobCardId |
| `organization_activities` | `organization_activities_org_idx` | no | orgId, applicationId |
| `organization_activities` | `organization_activities_key` | yes | applicationId, activityCode |
| `organization_licences` | `organization_licences_org_idx` | no | orgId, applicationId |
| `organization_licences` | `organization_licences_expiry_idx` | no | orgId, expiresOn |
| `organization_representatives` | `organization_representatives_org_idx` | no | orgId, applicationId |
| `organization_representatives` | `organization_representatives_key` | yes | applicationId |
| `organization_verification_states` | `organization_verification_states_org_idx` | no | orgId, applicationId |
| `organization_verification_states` | `organization_verification_states_queue_idx` | no | state, status |
| `organization_verification_states` | `organization_verification_states_key` | yes | applicationId, state |
| `registration_form_definitions` | `registration_form_definitions_active_kind_key` | yes | kind |
| `registration_form_definitions` | `registration_form_definitions_version_key` | yes | kind, version |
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
| `audit_log` | `audit_impersonator_idx` | no | impersonatorId, ts |
| `idempotency_keys` | `idempotency_org_key_idx` | yes | orgId, key, endpoint |
| `zatca_egs_units` | `zatca_egs_units_one_live_idx` | yes | orgId |
| `zatca_submissions` | `zatca_submissions_document_idx` | yes | orgId, documentType, documentId |
| `zatca_submissions` | `zatca_submissions_due_idx` | no | orgId, nextAttemptAt |
| `zatca_submissions` | `zatca_submissions_recent_idx` | no | orgId, createdAt |
| `payment_tokens` | `payment_tokens_org_ref_idx` | yes | orgId, provider, tokenRef |
| `payment_tokens` | `payment_tokens_customer_idx` | no | orgId, customerId, status |
| `customer_notifications` | `customer_notifications_inbox_idx` | no | orgId, customerId, readAt, createdAt |
| `customer_notification_preferences` | `customer_notification_preferences_scope_idx` | yes | orgId, customerId, channel, event |
| `customer_notification_preferences` | `customer_notification_preferences_org_idx` | no | orgId, channel, event, enabled |
| `marketing_consent_records` | `marketing_consent_records_latest_idx` | no | orgId, customerId, channel, createdAt |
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
| `brand_profiles` | `brand_profiles_org_idx` | yes | orgId |
| `brand_branch_details` | `brand_branch_details_branch_idx` | yes | orgId, branchId |
| `branded_documents` | `branded_documents_record_idx` | no | orgId, kind, recordId, createdAt |
| `franchise_units` | `franchise_units_org_code_idx` | yes | orgId, code |
| `franchise_units` | `franchise_units_org_branch_idx` | yes | orgId, branchId |
| `workshop_tools` | `workshop_tools_org_code_idx` | yes | orgId, code |
| `workshop_tools` | `workshop_tools_org_idx` | no | orgId, branchId, status |
| `workshop_tool_checkouts` | `workshop_tool_checkouts_tool_idx` | no | orgId, toolId, recordedAt |
| `workshop_tool_requests` | `workshop_tool_requests_tool_idx` | no | orgId, toolId, status |
| `workshop_tool_requests` | `workshop_tool_requests_queue_idx` | no | orgId, status, expectedReturnOn |
| `sales_playbook_entries` | `sales_playbook_entries_org_idx` | no | orgId, locale, position |
| `service_bays` | `service_bays_org_code_idx` | yes | orgId, code |
| `service_bays` | `service_bays_org_idx` | no | orgId, branchId, status |
| `workshop_photos` | `workshop_photos_job_idx` | no | orgId, jobCardId |
| `workshop_photos` | `workshop_photos_walkaround_idx` | no | orgId, walkaroundId |
| `workshop_photos` | `workshop_photos_part_warranty_idx` | no | orgId, partWarrantyId |
| `customer_part_warranties` | `customer_part_warranties_vehicle_idx` | no | orgId, vehicleId, warrantyEnd |
| `customer_part_warranties` | `customer_part_warranties_job_idx` | no | orgId, jobCardId |
| `customer_part_warranties` | `customer_part_warranties_org_idx` | no | orgId, branchId, status |
| `part_warranty_claims` | `part_warranty_claims_org_number_idx` | yes | orgId, claimNumber |
| `part_warranty_claims` | `part_warranty_claims_warranty_idx` | no | orgId, partWarrantyId |
| `part_warranty_claims` | `part_warranty_claims_org_idx` | no | orgId, branchId, status |
| `checklist_templates` | `checklist_templates_org_idx` | no | orgId, branchId, active |
| `vehicle_checklists` | `vehicle_checklists_org_idx` | no | orgId, branchId, status |
| `vehicle_checklists` | `vehicle_checklists_job_idx` | no | orgId, jobCardId |
| `vehicle_walkarounds` | `vehicle_walkarounds_org_idx` | no | orgId, branchId, createdAt |
| `vehicle_walkarounds` | `vehicle_walkarounds_job_idx` | no | orgId, jobCardId |
| `odometer_readings` | `odometer_readings_vehicle_idx` | no | orgId, vehicleId, recordedAt |
| `odometer_readings` | `odometer_readings_job_idx` | no | orgId, jobCardId |
| `service_reminders` | `service_reminders_vehicle_idx` | no | orgId, vehicleId, status |
| `service_reminders` | `service_reminders_status_idx` | no | orgId, status, dueDate |
| `tyre_sets` | `tyre_sets_vehicle_idx` | no | orgId, vehicleId |
| `tyres` | `tyres_set_idx` | no | orgId, tyreSetId |
| `tyre_measurements` | `tyre_measurements_tyre_idx` | no | orgId, tyreId, measuredAt |
| `storage_slots` | `storage_slots_org_code_idx` | yes | orgId, code |
| `storage_slots` | `storage_slots_org_idx` | no | orgId, branchId, status |
| `stored_items` | `stored_items_slot_idx` | no | orgId, slotId, status |
| `loaner_vehicles` | `loaner_vehicles_org_plate_idx` | yes | orgId, plate |
| `loaner_agreements` | `loaner_agreements_loaner_idx` | no | orgId, loanerId, status |
| `fuel_logs` | `fuel_logs_org_idx` | no | orgId, branchId |
| `fuel_logs` | `fuel_logs_vehicle_filled_idx` | no | orgId, vehicleId, filledAt |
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
| `supplier_bills` | `supplier_bills_org_id_key` | yes | orgId, id |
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
| `repair_cases` | `repair_cases_org_number_idx` | yes | orgId, caseNumber |
| `repair_cases` | `repair_cases_org_claim_ref_open_idx` | yes | orgId, insurerName, claimRef |
| `repair_cases` | `repair_cases_org_idx` | no | orgId, branchId, stage |
| `repair_cases` | `repair_cases_insurer_invoice_idx` | yes | insurerInvoiceId |
| `repair_cases` | `repair_cases_customer_invoice_idx` | yes | customerInvoiceId |
| `repair_case_lines` | `repair_case_lines_case_idx` | no | orgId, caseId |
| `repair_case_photos` | `repair_case_photos_case_idx` | no | orgId, caseId, phase |
| `repair_case_decisions` | `repair_case_decisions_case_idx` | no | orgId, caseId, createdAt |
| `org_access_policy` | `org_access_policy_org_idx` | yes | orgId |
| `user_access_grants` | `user_access_grants_org_user_module_idx` | yes | orgId, userId, module |
| `user_access_grants` | `user_access_grants_user_idx` | no | orgId, userId |
| `admin_ip_allowlist` | `admin_ip_allowlist_org_cidr_idx` | yes | orgId, cidr |
| `rbac_matrix` | `rbac_matrix_org_module_role_idx` | yes | orgId, module, role |
| `emerging_technologies` | `emerging_technologies_org_idx` | no | orgId, branchId |
| `next_gen_technologies` | `next_gen_technologies_org_idx` | no | orgId, branchId |
| `quality_control` | `quality_control_org_idx` | no | orgId, branchId |
| `workflow_builder` | `workflow_builder_org_idx` | no | orgId, branchId |
| `workflow_runs` | `workflow_runs_org_idx` | no | orgId, branchId, status |
| `workflow_runs` | `workflow_runs_subject_idx` | no | orgId, subjectKind, subjectId |
| `workflow_run_steps` | `workflow_run_steps_run_index_idx` | yes | runId, stepIndex |
| `workflow_run_steps` | `workflow_run_steps_org_idx` | no | orgId, branchId |
| `workflow_definitions` | `workflow_definitions_org_idx` | no | orgId, branchId |
| `commission_rules` | `commission_rules_org_idx` | no | orgId, active |
| `commission_rules` | `commission_rules_canned_job_idx` | no | orgId, cannedJobId |
| `commission_rules` | `commission_rules_employee_idx` | no | orgId, employeeId |
| `commission_lines` | `commission_lines_invoice_idx` | no | orgId, invoiceId |
| `commission_lines` | `commission_lines_employee_period_idx` | no | orgId, employeeId, period |
| `commission_lines` | `commission_lines_rule_idx` | no | orgId, commissionRuleId |
| `commission_lines` | `commission_lines_once_accrued_idx` | yes | invoiceId, commissionRuleId, trigger |
| `job_time_entries` | `job_time_entries_one_live_idx` | yes | orgId, technicianId |
| `job_time_entries` | `job_time_entries_org_idx` | no | orgId, branchId, startedAt |
| `job_time_entries` | `job_time_entries_tech_idx` | no | orgId, technicianId, startedAt |
| `job_time_entries` | `job_time_entries_job_idx` | no | orgId, jobCardId |
| `job_time_entries` | `job_time_entries_user_idx` | no | orgId, userId |
| `job_pauses` | `job_pauses_entry_idx` | no | orgId, jobTimeEntryId |
| `job_pauses` | `job_pauses_pending_idx` | no | orgId, status |
| `job_pauses` | `job_pauses_user_idx` | no | orgId, userId |
| `job_pause_reasons` | `job_pause_reasons_org_code_idx` | yes | orgId, code |
| `job_timer_settings` | `job_timer_settings_org_idx` | yes | orgId |
| `discount_codes` | `discount_codes_org_code_idx` | yes | orgId, code |
| `discount_codes` | `discount_codes_org_idx` | no | orgId, status |
| `discount_code_redemptions` | `discount_code_redemptions_code_idx` | no | orgId, discountCodeId |
| `discount_code_redemptions` | `discount_code_redemptions_customer_idx` | no | orgId, discountCodeId, customerId |
| `discount_code_redemptions` | `discount_code_redemptions_estimate_once_idx` | yes | orgId, estimateId |
| `discount_code_redemptions` | `discount_code_redemptions_invoice_once_idx` | yes | orgId, invoiceId |
| `job_service_moves` | `job_service_moves_once_idx` | yes | orgId, jobCardId, event, sourceRef |
| `job_service_moves` | `job_service_moves_job_idx` | no | orgId, jobCardId |
| `job_part_requests` | `job_part_requests_org_id_key` | yes | orgId, id |
| `job_part_requests` | `job_part_requests_estimate_line_idx` | no | orgId, estimateLineId |
| `job_part_requests` | `job_part_requests_parts_request_idx` | no | orgId, partsRequestId |
| `job_part_requests` | `job_part_requests_org_code_idx` | yes | orgId, code |
| `job_part_requests` | `job_part_requests_job_idx` | no | orgId, jobCardId |
| `job_part_requests` | `job_part_requests_requester_idx` | no | orgId, requestedBy |
| `job_part_requests` | `job_part_requests_open_idx` | no | orgId, status |
| `job_assignment_offers` | `job_assignment_offers_live_idx` | yes | orgId, jobCardId |
| `job_assignment_offers` | `job_assignment_offers_job_idx` | no | orgId, jobCardId |
| `job_assignment_offers` | `job_assignment_offers_tech_idx` | no | orgId, technicianId, status |
| `job_assignment_offers` | `job_assignment_offers_user_idx` | no | orgId, userId |
| `job_assignment_offers` | `job_assignment_offers_org_idx` | no | orgId, branchId |
| `retention_policies` | `retention_policies_org_class_idx` | yes | orgId, dataClass |
| `retention_runs` | `retention_runs_org_started_idx` | no | orgId, startedAt |
| `retention_run_items` | `retention_run_items_run_idx` | no | orgId, runId |
| `retention_run_items` | `retention_run_items_run_class_idx` | yes | orgId, runId, dataClass |
| `retention_erasures` | `retention_erasures_once_idx` | yes | orgId, dataClass, sourceTable, sourceId |
| `retention_erasures` | `retention_erasures_run_idx` | no | orgId, runId |
| `retention_erasures` | `retention_erasures_request_idx` | no | orgId, requestId |
| `erasure_requests` | `erasure_requests_org_idx` | no | orgId, status, receivedAt |
| `erasure_requests` | `erasure_requests_customer_idx` | no | orgId, customerId |
| `erasure_request_items` | `erasure_request_items_request_idx` | no | orgId, requestId |
| `erasure_request_items` | `erasure_request_items_request_class_idx` | yes | orgId, requestId, dataClass |
| `consent_records` | `consent_records_latest_idx` | no | orgId, subjectKind, subjectId, purpose, channel, createdAt |
| `consent_records` | `consent_records_org_idx` | no | orgId, purpose, createdAt |
| `pdpl_request_settings` | `pdpl_request_settings_org_idx` | yes | orgId |
| `data_subject_requests` | `data_subject_requests_queue_idx` | no | orgId, status, dueOn |
| `data_subject_requests` | `data_subject_requests_subject_idx` | no | orgId, subjectKind, subjectId, createdAt |
| `data_subject_requests` | `data_subject_requests_one_open_idx` | yes | orgId, subjectKind, subjectId, type |
| `account_taxes` | `account_taxes_org_code_idx` | yes | orgId, code |
| `account_taxes` | `account_taxes_org_use_idx` | no | orgId, typeTaxUse |
| `account_taxes` | `account_taxes_org_id_key` | yes | orgId, id |
| `tax_grids` | `tax_grids_org_code_idx` | yes | orgId, code |
| `tax_grids` | `tax_grids_org_id_key` | yes | orgId, id |
| `account_tax_grids` | `account_tax_grids_unique_idx` | yes | orgId, taxId, gridId, appliesTo, kind |
| `account_tax_grids` | `account_tax_grids_grid_idx` | no | orgId, gridId |
| `payment_method_lines` | `payment_method_lines_org_id_key` | yes | orgId, id |
| `payment_method_lines` | `payment_method_lines_org_level_unique_idx` | yes | orgId, journalId, methodCode, paymentType |
| `payment_method_lines` | `payment_method_lines_branch_unique_idx` | yes | orgId, journalId, methodCode, paymentType, branchId |
| `payment_method_lines` | `payment_method_lines_org_method_idx` | no | orgId, methodCode, paymentType |
| `account_payments` | `account_payments_org_id_key` | yes | orgId, id |
| `account_payments` | `account_payments_org_partner_idx` | no | orgId, partnerId |
| `account_payments` | `account_payments_org_journal_idx` | no | orgId, journalId |
| `account_payments` | `account_payments_org_state_idx` | no | orgId, state |
| `account_payments` | `account_payments_org_date_idx` | no | orgId, paymentDate |
| `account_payments` | `account_payments_org_move_idx` | no | orgId, moveId |
| `account_payments` | `account_payments_org_source_idx` | no | orgId, source, sourceId |
| `journal_line_partial_reconciles` | `journal_line_partial_reconciles_org_id_key` | yes | orgId, id |
| `journal_line_partial_reconciles` | `journal_line_partial_reconciles_debit_idx` | no | orgId, debitLineId |
| `journal_line_partial_reconciles` | `journal_line_partial_reconciles_credit_idx` | no | orgId, creditLineId |
| `journal_line_partial_reconciles` | `journal_line_partial_reconciles_full_idx` | no | orgId, fullReconcileNumber |
| `odoo_external_ids` | `odoo_external_ids_org_xml_idx` | yes | orgId, model, odooXmlId |
| `odoo_external_ids` | `odoo_external_ids_org_record_idx` | yes | orgId, salisTable, salisId |
| `parts_requests` | `parts_requests_org_id_key` | yes | orgId, id |
| `parts_requests` | `parts_requests_org_code_idx` | yes | orgId, code |
| `parts_requests` | `parts_requests_job_idx` | no | orgId, jobCardId |
| `parts_line_prices` | `parts_line_prices_line_idx` | yes | orgId, jobPartRequestId |
| `parts_line_prices` | `parts_line_prices_request_idx` | no | orgId, partsRequestId |
| `rfqs` | `rfqs_org_id_key` | yes | orgId, id |
| `rfqs` | `rfqs_org_code_idx` | yes | orgId, code |
| `rfqs` | `rfqs_line_idx` | yes | orgId, jobPartRequestId |
| `rfq_suppliers` | `rfq_suppliers_pair_idx` | yes | orgId, rfqId, supplierId |
| `supplier_quotes` | `supplier_quotes_org_id_key` | yes | orgId, id |
| `supplier_quotes` | `supplier_quotes_one_per_supplier_idx` | yes | orgId, rfqId, supplierId |
| `parts_customer_approvals` | `parts_customer_approvals_request_idx` | no | orgId, partsRequestId, at |
| `goods_receipts` | `goods_receipts_org_id_key` | yes | orgId, id |
| `goods_receipts` | `goods_receipts_org_code_idx` | yes | orgId, code |
| `goods_receipts` | `goods_receipts_po_idx` | no | orgId, purchaseOrderId |
| `goods_receipt_lines` | `goods_receipt_lines_org_id_key` | yes | orgId, id |
| `goods_receipt_lines` | `goods_receipt_lines_receipt_idx` | no | orgId, goodsReceiptId |
| `goods_receipt_lines` | `goods_receipt_lines_po_line_idx` | no | orgId, purchaseOrderLineId |
| `supplier_invoice_lines` | `supplier_invoice_lines_pair_idx` | yes | orgId, supplierBillId, purchaseOrderLineId |
| `supplier_returns` | `supplier_returns_org_id_key` | yes | orgId, id |
| `supplier_returns` | `supplier_returns_org_code_idx` | yes | orgId, code |
| `supplier_credit_notes_expected` | `supplier_credit_notes_expected_return_idx` | yes | orgId, supplierReturnId |
| `payment_allocations` | `payment_allocations_org_id_key` | yes | orgId, id |
| `payment_allocations` | `payment_allocations_payment_idx` | no | orgId, paymentId |
| `payment_allocations` | `payment_allocations_invoice_idx` | no | orgId, invoiceId |
| `invoice_disputes` | `invoice_disputes_org_id_key` | yes | orgId, id |
| `invoice_disputes` | `invoice_disputes_invoice_idx` | no | orgId, invoiceId |
| `short_pays` | `short_pays_org_id_key` | yes | orgId, id |
| `short_pays` | `short_pays_invoice_idx` | no | orgId, invoiceId |
| `fleet_service_requests` | `fleet_service_requests_org_code_idx` | yes | orgId, code |
| `fleet_service_requests` | `fleet_service_requests_fleet_idx` | no | orgId, fleetId, status |
| `fleet_job_details` | `fleet_job_details_job_idx` | yes | orgId, jobCardId |
| `fleet_job_details` | `fleet_job_details_fleet_idx` | no | orgId, fleetId |
| `fleet_release_overrides` | `fleet_release_overrides_org_code_idx` | yes | orgId, code |
| `fleet_release_overrides` | `fleet_release_overrides_job_idx` | no | orgId, jobCardId, status |
| `fleet_pickup_checks` | `fleet_pickup_checks_job_idx` | no | orgId, jobCardId |
| `fleet_events` | `fleet_events_fleet_idx` | no | orgId, fleetId, createdAt |
| `fleet_statements` | `fleet_statements_org_code_idx` | yes | orgId, code |
| `fleet_statements` | `fleet_statements_fleet_month_idx` | yes | orgId, fleetId, month |
| `fleet_payment_notices` | `fleet_payment_notices_fleet_idx` | no | orgId, fleetId, status |
| `insurance_claim_decisions` | `insurance_claim_decisions_claim_idx` | no | orgId, claimId |
| `insurance_remittances` | `insurance_remittances_org_code_idx` | yes | orgId, code |
| `insurance_remittances` | `insurance_remittances_insurer_idx` | no | orgId, insurerPartnerId |
