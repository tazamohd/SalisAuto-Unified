<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/data.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/db/schema/
       - server/drizzle/*.sql
-->

# Entity catalogue

**Status:** GENERATED · **Source of truth:** `server/src/db/schema/` · **Sources as of:** 2026-12-30

336 tables. 325 are tenant-scoped (carry `org_id`) and 334 have row-level security enabled and forced.

## Conventions the schema holds everywhere

- **Identifiers** are ULIDs in `varchar(26)`. `char` would blank-pad and make an identifier of the wrong length compare unequal — a bug that surfaces as an authorization check silently failing.
- **Money is an integer count of halalas** in a `bigint` column named `*_halalas`. No `numeric`, so a rounding surprise cannot reach a ledger.
- **`org_id` on every tenant-owned table**, because row-level security anchors on it. Isolation does not depend on a `WHERE` clause someone remembered to write.
- **`*_label` columns** hold a presentation string the design bundle carried where it had no machine value (`"2 weeks ago"`). Where a machine value exists it sits beside them.
- **`version`** is incremented by a database trigger, not by the statement, so a hand-written `UPDATE` cannot leave a stale version behind.

## Catalogue

| Entity | Table | Cols | Tenant | Branch | Soft delete | Versioned | Audited | RLS | Money columns | Endpoints |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ENT-ORGANIZATIONS | `organizations` | 17 | no | no | yes | yes | no | yes | — | 0 |
| ENT-SAAS-PLANS | `saas_plans` | 15 | no | no | yes | yes | no | yes | 1 | 0 |
| ENT-PLANS | `plans` | 7 | no | no | no | no | no | yes | — | 0 |
| ENT-TENANT-FEATURE-FLAGS | `tenant_feature_flags` | 12 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-BRANCHES | `branches` | 30 | yes | yes | yes | yes | yes | yes | — | 5 |
| ENT-USERS | `users` | 23 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-USER-PREFS | `user_prefs` | 12 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DEPARTMENTS | `departments` | 15 | yes | yes | yes | yes | yes | yes | — | 8 |
| ENT-ORG-DECISIONS | `org_decisions` | 11 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DASHBOARD-WIDGET-PREFS | `dashboard_widget_prefs` | 12 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ORG-SETTINGS | `org_settings` | 23 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-USER-SESSIONS | `user_sessions` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-IMPERSONATION-SESSIONS | `impersonation_sessions` | 22 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-USER-LOGIN-DEVICES | `user_login_devices` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-OTP-CHALLENGES | `otp_challenges` | 10 | no | no | no | no | no | yes | — | 0 |
| ENT-USER-MFA | `user_mfa` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-WEBAUTHN-CREDENTIALS | `webauthn_credentials` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CUSTOMER-PINS | `customer_pins` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CUSTOMER-PIN-DEVICES | `customer_pin_devices` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-AUTH-CHALLENGES | `auth_challenges` | 8 | no | no | no | no | no | yes | — | 0 |
| ENT-ORG-IDENTITY-PROVIDERS | `org_identity_providers` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-USER-IDENTITIES | `user_identities` | 12 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-LOGIN-THROTTLE | `login_throttle` | 6 | no | no | no | no | no | yes | — | 0 |
| ENT-ORG-ACCESS-POLICY | `org_access_policy` | 12 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-USER-ACCESS-GRANTS | `user_access_grants` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ADMIN-IP-ALLOWLIST | `admin_ip_allowlist` | 11 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-RBAC-MATRIX | `rbac_matrix` | 12 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-FLEETS | `fleets` | 32 | yes | yes | yes | yes | yes | yes | 3 | 8 |
| ENT-FLEET-CONTRACT-VERSIONS | `fleet_contract_versions` | 18 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-FLEET-CONTRACT-VERSION-TIERS | `fleet_contract_version_tiers` | 18 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-FLEET-SLA-TARGETS | `fleet_sla_targets` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-FLEET-CONTRACT-VERSION-DECISIONS | `fleet_contract_version_decisions` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DRIVERS | `drivers` | 21 | yes | yes | yes | yes | yes | yes | — | 8 |
| ENT-VEHICLE-DRIVER-DOCUMENTS | `vehicle_driver_documents` | 21 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-MAINTENANCE-TEMPLATES | `maintenance_templates` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-VEHICLE-MAINTENANCE-SCHEDULES | `vehicle_maintenance_schedules` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-FLEET-ESTIMATE-DECISIONS | `fleet_estimate_decisions` | 16 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-FUEL-LOGS | `fuel_logs` | 20 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-FLEET-SERVICE-REQUESTS | `fleet_service_requests` | 21 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-FLEET-JOB-DETAILS | `fleet_job_details` | 23 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-FLEET-RELEASE-OVERRIDES | `fleet_release_overrides` | 25 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-FLEET-PICKUP-CHECKS | `fleet_pickup_checks` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-FLEET-EVENTS | `fleet_events` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-FLEET-STATEMENTS | `fleet_statements` | 25 | yes | yes | yes | yes | yes | yes | 5 | 0 |
| ENT-FLEET-PAYMENT-NOTICES | `fleet_payment_notices` | 21 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-CUSTOMERS | `customers` | 22 | yes | yes | yes | yes | yes | yes | 1 | 8 |
| ENT-CUSTOMER-NOTES | `customer_notes` | 12 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-VEHICLES | `vehicles` | 32 | yes | yes | yes | yes | yes | yes | — | 8 |
| ENT-VEHICLE-PARTIES | `vehicle_parties` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-VEHICLE-HISTORY-SHARES | `vehicle_history_shares` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-VEHICLE-DOCUMENTS | `vehicle_documents` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DOCUMENT-EXPIRY-SETTINGS | `document_expiry_settings` | 11 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-EXPIRY-ALERTS | `expiry_alerts` | 20 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-VIN-DECODES | `vin_decodes` | 21 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ODOMETER-READINGS | `odometer_readings` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-SERVICE-REMINDERS | `service_reminders` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-TYRE-SETS | `tyre_sets` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-TYRES | `tyres` | 17 | yes | yes | yes | yes | yes | yes | — | 8 |
| ENT-TYRE-MEASUREMENTS | `tyre_measurements` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-SERVICES | `services` | 14 | yes | yes | yes | yes | yes | yes | 1 | 11 |
| ENT-JOB-CARDS | `job_cards` | 46 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DECLINED-JOBS | `declined_jobs` | 27 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-INSPECTION-FINDINGS | `inspection_findings` | 33 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-INSPECTION-MEDIA | `inspection_media` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ARRIVAL-SIGNOFFS | `arrival_signoffs` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DELIVERY-SIGNOFFS | `delivery_signoffs` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-GATE-PASSES | `gate_passes` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOB-HOLDS | `job_holds` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOB-LINE-PROGRESS | `job_line_progress` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOB-CARD-NOTES | `job_card_notes` | 12 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CANNED-JOBS | `canned_jobs` | 19 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-CANNED-JOB-LINES | `canned_job_lines` | 17 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-QUALITY-CONTROL | `quality_control` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOB-SERVICE-MOVES | `job_service_moves` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOB-PART-REQUESTS | `job_part_requests` | 37 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOB-ASSIGNMENT-OFFERS | `job_assignment_offers` | 21 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-RECEPTION-QUEUE-ENTRIES | `reception_queue_entries` | 26 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-WAITING-ROOM-DISPLAYS | `waiting_room_displays` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-WORKSHOP-TOOLS | `workshop_tools` | 26 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-WORKSHOP-TOOL-CHECKOUTS | `workshop_tool_checkouts` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-WORKSHOP-TOOL-REQUESTS | `workshop_tool_requests` | 22 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-SERVICE-BAYS | `service_bays` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-WORKSHOP-PHOTOS | `workshop_photos` | 20 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CHECKLIST-TEMPLATES | `checklist_templates` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-VEHICLE-CHECKLISTS | `vehicle_checklists` | 23 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-VEHICLE-WALKAROUNDS | `vehicle_walkarounds` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-STORAGE-SLOTS | `storage_slots` | 15 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-STORED-ITEMS | `stored_items` | 21 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-LOANER-VEHICLES | `loaner_vehicles` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-LOANER-AGREEMENTS | `loaner_agreements` | 25 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOB-TIME-ENTRIES | `job_time_entries` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOB-PAUSES | `job_pauses` | 27 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOB-PAUSE-REASONS | `job_pause_reasons` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOB-TIMER-SETTINGS | `job_timer_settings` | 10 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-APPOINTMENTS | `appointments` | 32 | yes | yes | yes | yes | yes | yes | — | 8 |
| ENT-APPOINTMENT-SERVICES | `appointment_services` | 16 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-APPOINTMENT-SERIES | `appointment_series` | 31 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-APPOINTMENT-SERIES-EXCEPTIONS | `appointment_series_exceptions` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-APPOINTMENT-REMINDERS | `appointment_reminders` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ESTIMATES | `estimates` | 33 | yes | yes | yes | yes | yes | yes | 4 | 3 |
| ENT-ESTIMATE-LINES | `estimate_lines` | 25 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-APPROVAL-LINES | `approval_lines` | 18 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-APPROVAL-LINKS | `approval_links` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-APPROVAL-EVIDENCE | `approval_evidence` | 21 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ESTIMATE-VIDEOS | `estimate_videos` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ESTIMATE-VERSIONS | `estimate_versions` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ESTIMATE-APPROVALS | `estimate_approvals` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-QC-ROUNDS | `qc_rounds` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-QC-ROUND-ITEMS | `qc_round_items` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-INVOICES | `invoices` | 46 | yes | yes | yes | yes | yes | yes | 7 | 3 |
| ENT-INVOICE-SUMMARY-ROLLUP | `invoice_summary_rollup` | 12 | yes | yes | no | no | no | yes | 7 | 0 |
| ENT-INVOICE-LINES | `invoice_lines` | 20 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-CREDIT-NOTES | `credit_notes` | 46 | yes | yes | yes | yes | yes | yes | 7 | 0 |
| ENT-CREDIT-NOTE-LINES | `credit_note_lines` | 20 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-CREDIT-NOTE-REFUNDS | `credit_note_refunds` | 17 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-DEBIT-NOTES | `debit_notes` | 42 | yes | yes | yes | yes | yes | yes | 7 | 0 |
| ENT-DEBIT-NOTE-LINES | `debit_note_lines` | 19 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-DEBIT-NOTE-PAYMENTS | `debit_note_payments` | 15 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-DOCUMENT-SEQUENCES | `document_sequences` | 6 | yes | no | no | no | no | yes | — | 0 |
| ENT-ZATCA-EGS-UNITS | `zatca_egs_units` | 32 | yes | no | no | yes | yes | yes | — | 0 |
| ENT-ZATCA-SUBMISSIONS | `zatca_submissions` | 17 | yes | no | no | no | no | yes | — | 0 |
| ENT-PAYMENT-ALLOCATIONS | `payment_allocations` | 13 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-INVOICE-DISPUTES | `invoice_disputes` | 19 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-SHORT-PAYS | `short_pays` | 16 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-PAYMENTS | `payments` | 17 | yes | yes | yes | yes | yes | yes | 1 | 3 |
| ENT-DAILY-CLOSES | `daily_closes` | 21 | yes | yes | yes | yes | yes | yes | 5 | 0 |
| ENT-RECEIPTS | `receipts` | 16 | yes | yes | yes | yes | yes | yes | 1 | 3 |
| ENT-CARD-ACCOUNTS | `card_accounts` | 26 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-BRANCH-CARD-ACCOUNTS | `branch_card_accounts` | 10 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-GATEWAY-PAYMENTS | `gateway_payments` | 28 | yes | yes | yes | yes | yes | yes | 3 | 0 |
| ENT-GATEWAY-REFUNDS | `gateway_refunds` | 20 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-WEBHOOK-EVENTS | `webhook_events` | 6 | no | no | no | no | no | **no** | — | 0 |
| ENT-PAYMENT-TOKENS | `payment_tokens` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CHART-OF-ACCOUNTS | `chart_of_accounts` | 23 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-ACCOUNT-GROUPS | `account_groups` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ACCOUNT-JOURNALS | `account_journals` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-COMPANY-ACCOUNTING-SETTINGS | `company_accounting_settings` | 35 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOURNAL-SEQUENCES | `journal_sequences` | 5 | yes | no | no | no | no | yes | — | 0 |
| ENT-FISCAL-PERIODS | `fiscal_periods` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOURNAL-ENTRIES | `journal_entries` | 25 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-JOURNAL-LINES | `journal_lines` | 24 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-JOURNAL-ENTRY-PAYMENT-STATE | `journal_entry_payment_state` | 6 | yes | yes | no | no | no | yes | 1 | 0 |
| ENT-JOURNAL-LINE-RECONCILE-STATE | `journal_line_reconcile_state` | 6 | yes | yes | no | no | no | yes | 1 | 0 |
| ENT-PAYMENT-TERMS | `payment_terms` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PARTNERS | `partners` | 47 | yes | yes | yes | yes | yes | yes | 1 | 6 |
| ENT-YEAR-END-CLOSES | `year_end_closes` | 22 | yes | yes | yes | yes | yes | yes | 4 | 0 |
| ENT-ACCOUNT-TAXES | `account_taxes` | 22 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-TAX-GRIDS | `tax_grids` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ACCOUNT-TAX-GRIDS | `account_tax_grids` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PAYMENT-METHOD-LINES | `payment_method_lines` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ACCOUNT-PAYMENTS | `account_payments` | 24 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-JOURNAL-LINE-PARTIAL-RECONCILES | `journal_line_partial_reconciles` | 13 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-ODOO-EXTERNAL-IDS | `odoo_external_ids` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-BUDGETS | `budgets` | 23 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-EXPENSES | `expenses` | 15 | yes | yes | yes | yes | yes | yes | 1 | 3 |
| ENT-BANK-STATEMENTS | `bank_statements` | 20 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-SAVED-REPORTS | `saved_reports` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-LOAN-CONTRACTS | `loan_contracts` | 18 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-LOAN-REPAYMENTS | `loan_repayments` | 17 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-EQUIPMENT-WARRANTIES | `equipment_warranties` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CONTRACTS | `contracts` | 26 | yes | yes | yes | yes | yes | yes | 1 | 8 |
| ENT-BANK-ACCOUNTS | `bank_accounts` | 12 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-PARTS | `parts` | 21 | yes | yes | yes | yes | yes | yes | 2 | 8 |
| ENT-INVENTORY-MOVEMENTS | `inventory_movements` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PART-BRANCH-STOCK | `part_branch_stock` | 5 | yes | yes | no | no | no | yes | — | 0 |
| ENT-REORDER-RULES | `reorder_rules` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-WAREHOUSE-ZONES | `warehouse_zones` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PARTS-CATALOG-LOOKUPS | `parts_catalog_lookups` | 21 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PART-CATALOG-REFERENCES | `part_catalog_references` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CUSTOMER-PART-WARRANTIES | `customer_part_warranties` | 28 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PART-WARRANTY-CLAIMS | `part_warranty_claims` | 24 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-SUPPLIERS | `suppliers` | 17 | yes | yes | yes | yes | yes | yes | — | 8 |
| ENT-REQUISITIONS | `requisitions` | 20 | yes | yes | yes | yes | yes | yes | 1 | 3 |
| ENT-REQUISITION-LINES | `requisition_lines` | 16 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-PURCHASE-ORDERS | `purchase_orders` | 24 | yes | yes | yes | yes | yes | yes | 3 | 0 |
| ENT-PURCHASE-ORDER-LINES | `purchase_order_lines` | 17 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-SUPPLIER-BILLS | `supplier_bills` | 31 | yes | yes | yes | yes | yes | yes | 5 | 0 |
| ENT-SUPPLIER-BILL-PAYMENTS | `supplier_bill_payments` | 15 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-PARTS-REQUESTS | `parts_requests` | 27 | yes | yes | yes | yes | yes | yes | 3 | 0 |
| ENT-PARTS-LINE-PRICES | `parts_line_prices` | 16 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-RFQS | `rfqs` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-RFQ-SUPPLIERS | `rfq_suppliers` | 11 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-SUPPLIER-QUOTES | `supplier_quotes` | 15 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-PARTS-CUSTOMER-APPROVALS | `parts_customer_approvals` | 21 | yes | yes | yes | yes | yes | yes | 3 | 0 |
| ENT-GOODS-RECEIPTS | `goods_receipts` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-GOODS-RECEIPT-LINES | `goods_receipt_lines` | 18 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-SUPPLIER-INVOICE-LINES | `supplier_invoice_lines` | 13 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-SUPPLIER-RETURNS | `supplier_returns` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-SUPPLIER-CREDIT-NOTES-EXPECTED | `supplier_credit_notes_expected` | 13 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-PARTS-NETWORK-MEMBERS | `parts_network_members` | 21 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PARTS-NETWORK-REQUESTS | `parts_network_requests` | 27 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PARTS-NETWORK-QUOTATIONS | `parts_network_quotations` | 23 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-PARTS-NETWORK-ORDERS | `parts_network_orders` | 26 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-PARTS-NETWORK-REQUEST-LINES | `parts_network_request_lines` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PARTS-NETWORK-QUOTATION-LINES | `parts_network_quotation_lines` | 13 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-PARTS-NETWORK-ORDER-LINES | `parts_network_order_lines` | 16 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-TECHNICIANS | `technicians` | 15 | yes | yes | yes | yes | yes | yes | — | 8 |
| ENT-EMPLOYEES | `employees` | 18 | yes | yes | yes | yes | yes | yes | 1 | 8 |
| ENT-PAYROLL-RUNS | `payroll_runs` | 17 | yes | yes | yes | yes | yes | yes | 4 | 0 |
| ENT-PAYROLL-LINES | `payroll_lines` | 16 | yes | yes | yes | yes | yes | yes | 4 | 0 |
| ENT-TIMESHEETS | `timesheets` | 16 | yes | yes | yes | yes | yes | yes | — | 8 |
| ENT-LEAVE-REQUESTS | `leave_requests` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-TRAINING-COURSES | `training_courses` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-TRAINING-ENROLMENTS | `training_enrolments` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-TIME-CLOCK-ENTRIES | `time_clock_entries` | 44 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-TIME-CLOCK-POLICIES | `time_clock_policies` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-TECHNICIAN-PROFILES | `technician_profiles` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-STAFF-SCHEDULES | `staff_schedules` | 24 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PERFORMANCE-CRITERIA | `performance_criteria` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PERFORMANCE-REVIEWS | `performance_reviews` | 23 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-COMMISSION-RULES | `commission_rules` | 21 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-COMMISSION-LINES | `commission_lines` | 25 | yes | yes | yes | yes | yes | yes | 3 | 0 |
| ENT-EMPLOYEE-COST-PROFILES | `employee_cost_profiles` | 15 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-EMPLOYEE-COST-LINES | `employee_cost_lines` | 21 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-SHIFT-TEMPLATES | `shift_templates` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ROTATION-PATTERNS | `rotation_patterns` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ROTATION-PATTERN-DAYS | `rotation_pattern_days` | 12 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ROTATION-ASSIGNMENTS | `rotation_assignments` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CERTIFICATE-TYPES | `certificate_types` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-EMPLOYEE-CERTIFICATES | `employee_certificates` | 24 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-TRAINING-SESSIONS | `training_sessions` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-LEADS | `leads` | 17 | yes | yes | yes | yes | yes | yes | 1 | 8 |
| ENT-OPPORTUNITIES | `opportunities` | 16 | yes | yes | yes | yes | yes | yes | 1 | 8 |
| ENT-CAMPAIGNS | `campaigns` | 26 | yes | yes | yes | yes | yes | yes | 2 | 8 |
| ENT-CAMPAIGN-MESSAGES | `campaign_messages` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CAMPAIGN-SETTINGS | `campaign_settings` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-SEGMENTS | `segments` | 15 | yes | yes | yes | yes | yes | yes | — | 3 |
| ENT-CRM-TASKS | `crm_tasks` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PUBLIC-LEADS | `public_leads` | 21 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CUSTOMER-FEEDBACK | `customer_feedback` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-SALES-TARGETS | `sales_targets` | 14 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-SALES-PLAYBOOK-ENTRIES | `sales_playbook_entries` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CALL-LOGS | `call_logs` | 31 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-MARKETING-CONSENT-RECORDS | `marketing_consent_records` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-LOYALTY-SETTINGS | `loyalty_settings` | 10 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-LOYALTY-TIERS | `loyalty_tiers` | 11 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-LOYALTY-ENTRIES | `loyalty_entries` | 17 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-REFERRAL-CODES | `referral_codes` | 11 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-REFERRALS | `referrals` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-MARKETING-AUTOMATION-RULES | `marketing_automation_rules` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-MARKETING-AUTOMATION-RUNS | `marketing_automation_runs` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DISCOUNT-CODES | `discount_codes` | 23 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-DISCOUNT-CODE-REDEMPTIONS | `discount_code_redemptions` | 17 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-NOTIFICATIONS | `notifications` | 15 | yes | yes | yes | yes | yes | yes | — | 8 |
| ENT-DEVICE-TOKENS | `device_tokens` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-NOTIFICATION-PREFERENCES | `notification_preferences` | 12 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PORTAL-CONTACT-PREFS | `portal_contact_prefs` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PORTAL-MESSAGES | `portal_messages` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-MESSAGE-DELIVERIES | `message_deliveries` | 13 | no | no | no | no | no | **no** | — | 0 |
| ENT-CUSTOMER-NOTIFICATIONS | `customer_notifications` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CUSTOMER-NOTIFICATION-PREFERENCES | `customer_notification_preferences` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CHAT-THREADS | `chat_threads` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CHAT-MESSAGES | `chat_messages` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-INSURANCE-POLICIES | `insurance_policies` | 21 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-INSURANCE-CLAIMS | `insurance_claims` | 51 | yes | yes | yes | yes | yes | yes | 3 | 0 |
| ENT-DAMAGE-ASSESSMENTS | `damage_assessments` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-INSURANCE-INCIDENTS | `insurance_incidents` | 21 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-INSURANCE-INCIDENT-PARTIES | `insurance_incident_parties` | 20 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-INSURANCE-CASE-EVENTS | `insurance_case_events` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-INSURANCE-REPAIR-AUTHORIZATIONS | `insurance_repair_authorizations` | 22 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-INSURANCE-CLAIM-SUPPLEMENTS | `insurance_claim_supplements` | 20 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-INSURANCE-PROVIDERS | `insurance_providers` | 25 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-REPAIR-CASES | `repair_cases` | 57 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-REPAIR-CASE-LINES | `repair_case_lines` | 16 | yes | yes | yes | yes | yes | yes | 2 | 0 |
| ENT-REPAIR-CASE-PHOTOS | `repair_case_photos` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-REPAIR-CASE-DECISIONS | `repair_case_decisions` | 16 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-INSURANCE-CLAIM-DECISIONS | `insurance_claim_decisions` | 19 | yes | yes | yes | yes | yes | yes | 3 | 0 |
| ENT-INSURANCE-REMITTANCES | `insurance_remittances` | 15 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-TOW-PROVIDERS | `tow_providers` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-TOW-TRUCKS | `tow_trucks` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-TOW-REQUESTS | `tow_requests` | 32 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-COMPLIANCE-OBLIGATIONS | `compliance_obligations` | 20 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-QUALITY-NONCONFORMITIES | `quality_nonconformities` | 24 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-WASTE-DISPOSALS | `waste_disposals` | 22 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-SAFETY-INCIDENTS | `safety_incidents` | 21 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CALIBRATION-EQUIPMENT | `calibration_equipment` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CALIBRATION-RECORDS | `calibration_records` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-OBD-DEVICES | `obd_devices` | 20 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-OBD-DTC-READINGS | `obd_dtc_readings` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DTC-CODES | `dtc_codes` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-OEM-TOOLS | `oem_tools` | 21 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-KB-PROCEDURES | `kb_procedures` | 28 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-JOB-GUIDE-STEPS | `job_guide_steps` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DIAG-STAGES | `diag_stages` | 20 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DIAG-FINDINGS | `diag_findings` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DIAG-PARTS | `diag_parts` | 16 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-DIAG-LABOUR | `diag_labour` | 13 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-DIAG-COPIES | `diag_copies` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-AI-AGENTS | `ai_agents` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CONVERSATIONS | `conversations` | 14 | yes | yes | yes | yes | yes | yes | — | 3 |
| ENT-AI-ORG-SETTINGS | `ai_org_settings` | 20 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-AI-PROMPT-TEMPLATES | `ai_prompt_templates` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-AI-THREADS | `ai_threads` | 12 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-AI-MESSAGES | `ai_messages` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-AI-OUTPUTS | `ai_outputs` | 20 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-AI-PENDING-ACTIONS | `ai_pending_actions` | 20 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-AUTOMATION-RULES | `automation_rules` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-AUTOMATION-EVENTS | `automation_events` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-AUTOMATION-RUNS | `automation_runs` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-WORKFLOW-BUILDER | `workflow_builder` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-WORKFLOW-RUNS | `workflow_runs` | 21 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-WORKFLOW-RUN-STEPS | `workflow_run_steps` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-WORKFLOW-DEFINITIONS | `workflow_definitions` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DOCUMENT-TEMPLATES | `document_templates` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DOCUMENTS | `documents` | 19 | yes | yes | yes | yes | yes | yes | — | 8 |
| ENT-BRAND-PROFILES | `brand_profiles` | 31 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-BRAND-BRANCH-DETAILS | `brand_branch_details` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-BRANDED-DOCUMENTS | `branded_documents` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-FRANCHISE-UNITS | `franchise_units` | 18 | yes | yes | yes | yes | yes | yes | 1 | 0 |
| ENT-GARAGE-APPLICATIONS | `garage_applications` | 42 | yes | no | yes | yes | no | yes | — | 0 |
| ENT-ORGANIZATION-ACTIVITIES | `organization_activities` | 11 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ORGANIZATION-LICENCES | `organization_licences` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ORGANIZATION-REPRESENTATIVES | `organization_representatives` | 21 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ORGANIZATION-VERIFICATION-STATES | `organization_verification_states` | 17 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-REGISTRATION-FORM-DEFINITIONS | `registration_form_definitions` | 8 | no | no | no | yes | no | yes | — | 0 |
| ENT-SUPPLIER-APPLICATIONS | `supplier_applications` | 13 | no | no | no | no | no | yes | — | 0 |
| ENT-SUBSCRIPTION-REQUESTS | `subscription_requests` | 12 | yes | no | no | no | no | yes | — | 0 |
| ENT-INTEGRATIONS | `integrations` | 35 | yes | yes | yes | yes | yes | yes | — | 3 |
| ENT-INTEGRATION-EVENTS | `integration_events` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-FEATURE-FLAGS | `feature_flags` | 13 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-SUPPORT-TICKETS | `support_tickets` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-SYSTEM-HEALTH | `system_health` | 8 | no | no | no | no | no | yes | — | 0 |
| ENT-AUDIT-LOG | `audit_log` | 19 | yes | yes | no | no | no | yes | — | 0 |
| ENT-IDEMPOTENCY-KEYS | `idempotency_keys` | 8 | yes | no | no | no | no | yes | — | 0 |
| ENT-BACKUP-DRILL-RESULTS | `backup_drill_results` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-EMERGING-TECHNOLOGIES | `emerging_technologies` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-NEXT-GEN-TECHNOLOGIES | `next_gen_technologies` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-RETENTION-POLICIES | `retention_policies` | 16 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-RETENTION-RUNS | `retention_runs` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-RETENTION-RUN-ITEMS | `retention_run_items` | 15 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-RETENTION-ERASURES | `retention_erasures` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ERASURE-REQUESTS | `erasure_requests` | 25 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-ERASURE-REQUEST-ITEMS | `erasure_request_items` | 14 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-CONSENT-RECORDS | `consent_records` | 18 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-PDPL-REQUEST-SETTINGS | `pdpl_request_settings` | 10 | yes | yes | yes | yes | yes | yes | — | 0 |
| ENT-DATA-SUBJECT-REQUESTS | `data_subject_requests` | 19 | yes | yes | yes | yes | yes | yes | — | 0 |

## Tables without full universal-column coverage

Not a defect in every case — `dtc_codes` is a reference table and has no tenant — but each one is a place where an assumption that holds elsewhere does not hold.

| Table | Missing universal columns |
| --- | --- |
| `organizations` | `org_id`, `branch_id`, `created_by`, `updated_by` |
| `saas_plans` | `org_id`, `branch_id`, `created_by`, `updated_by` |
| `plans` | `org_id`, `branch_id`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `otp_challenges` | `org_id`, `branch_id`, `updated_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `auth_challenges` | `org_id`, `branch_id`, `updated_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `login_throttle` | `id`, `org_id`, `branch_id`, `created_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `invoice_summary_rollup` | `id`, `created_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `document_sequences` | `id`, `branch_id`, `created_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `zatca_egs_units` | `branch_id`, `deleted_at` |
| `zatca_submissions` | `branch_id`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `webhook_events` | `org_id`, `branch_id`, `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `journal_sequences` | `id`, `branch_id`, `created_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `journal_entry_payment_state` | `id`, `created_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `journal_line_reconcile_state` | `id`, `created_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `part_branch_stock` | `id`, `created_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `message_deliveries` | `org_id`, `branch_id`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `garage_applications` | `branch_id`, `created_by`, `updated_by` |
| `registration_form_definitions` | `org_id`, `branch_id`, `created_by`, `updated_by`, `deleted_at` |
| `supplier_applications` | `org_id`, `branch_id`, `updated_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `subscription_requests` | `branch_id`, `updated_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `system_health` | `org_id`, `branch_id`, `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `audit_log` | `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
| `idempotency_keys` | `branch_id`, `updated_at`, `created_by`, `updated_by`, `deleted_at`, `version` |
