<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/data.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/db/schema/
       - server/drizzle/*.sql
-->

# Relationship catalogue

**Status:** GENERATED · **Source of truth:** `server/src/db/schema/` · **Sources as of:** 2026-12-30

## The one thing to read first

Of 1068 relationships in the model, **563 are backed by a database foreign key** and **505 are not**. The declared ones are almost entirely `org_id` — the tenancy anchor, spread into every tenant-owned table. Every other association between business entities is a `*_id` column with no constraint behind it.

Referential integrity for those rests on application code and on row-level security, not on the database. That is a deliberate architectural position and it has consequences a reader needs to know about: an orphaned `customer_id` is possible, a cascade is not automatic, and a `DELETE` is a soft delete anyway. It is recorded here rather than smoothed over, because an ERD that draws all 164 lines identically implies a guarantee that 103 of them do not carry.

## Catalogue

| ID | From | Column | To | Cardinality | Optionality | Enforcement | Indexed |
| --- | --- | --- | --- | --- | --- | --- | --- |
| REL-ORGANIZATIONS-SAAS-PLAN-ID | `organizations` | `saas_plan_id` | `saas_plans` | many-to-one | optional | DECLARED (FK) | no |
| REL-TENANT-FEATURE-FLAGS-ORG-ID | `tenant_feature_flags` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TENANT-FEATURE-FLAGS-BRANCH-ID | `tenant_feature_flags` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-BRANCHES-ORG-ID | `branches` | `org_id` | `organizations` | one-to-many | mandatory | DECLARED (FK) | yes |
| REL-BRANCHES-BRANCH-ID | `branches` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-USERS-ORG-ID | `users` | `org_id` | `organizations` | one-to-many | mandatory | DECLARED (FK) | yes |
| REL-USERS-BRANCH-ID | `users` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-USERS-CUSTOMER-ID | `users` | `customer_id` | `customers` | many-to-one | optional | DECLARED (FK) | yes |
| REL-USERS-SUPPLIER-ID | `users` | `supplier_id` | `suppliers` | many-to-one | optional | **INFERRED** | yes |
| REL-USER-PREFS-ORG-ID | `user_prefs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-USER-PREFS-BRANCH-ID | `user_prefs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-USER-PREFS-USER-ID | `user_prefs` | `user_id` | `users` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DEPARTMENTS-ORG-ID | `departments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-DEPARTMENTS-BRANCH-ID | `departments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ORG-DECISIONS-ORG-ID | `org_decisions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ORG-DECISIONS-BRANCH-ID | `org_decisions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DASHBOARD-WIDGET-PREFS-ORG-ID | `dashboard_widget_prefs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DASHBOARD-WIDGET-PREFS-BRANCH-ID | `dashboard_widget_prefs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ORG-SETTINGS-ORG-ID | `org_settings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ORG-SETTINGS-BRANCH-ID | `org_settings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-USER-SESSIONS-ORG-ID | `user_sessions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-USER-SESSIONS-BRANCH-ID | `user_sessions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-USER-SESSIONS-USER-ID | `user_sessions` | `user_id` | `users` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-IMPERSONATION-SESSIONS-ORG-ID | `impersonation_sessions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-IMPERSONATION-SESSIONS-BRANCH-ID | `impersonation_sessions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-USER-LOGIN-DEVICES-ORG-ID | `user_login_devices` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-USER-LOGIN-DEVICES-BRANCH-ID | `user_login_devices` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-USER-LOGIN-DEVICES-USER-ID | `user_login_devices` | `user_id` | `users` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-USER-MFA-ORG-ID | `user_mfa` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-USER-MFA-BRANCH-ID | `user_mfa` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-USER-MFA-USER-ID | `user_mfa` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | yes |
| REL-WEBAUTHN-CREDENTIALS-ORG-ID | `webauthn_credentials` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WEBAUTHN-CREDENTIALS-BRANCH-ID | `webauthn_credentials` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-WEBAUTHN-CREDENTIALS-USER-ID | `webauthn_credentials` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | yes |
| REL-CUSTOMER-PINS-ORG-ID | `customer_pins` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-CUSTOMER-PINS-BRANCH-ID | `customer_pins` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CUSTOMER-PINS-USER-ID | `customer_pins` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | yes |
| REL-CUSTOMER-PINS-CUSTOMER-ID | `customer_pins` | `customer_id` | `customers` | many-to-one | mandatory | **INFERRED** | no |
| REL-CUSTOMER-PIN-DEVICES-ORG-ID | `customer_pin_devices` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CUSTOMER-PIN-DEVICES-BRANCH-ID | `customer_pin_devices` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CUSTOMER-PIN-DEVICES-USER-ID | `customer_pin_devices` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | yes |
| REL-AUTH-CHALLENGES-USER-ID | `auth_challenges` | `user_id` | `users` | many-to-one | optional | **INFERRED** | no |
| REL-ORG-IDENTITY-PROVIDERS-ORG-ID | `org_identity_providers` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ORG-IDENTITY-PROVIDERS-BRANCH-ID | `org_identity_providers` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-USER-IDENTITIES-ORG-ID | `user_identities` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-USER-IDENTITIES-BRANCH-ID | `user_identities` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-USER-IDENTITIES-USER-ID | `user_identities` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | no |
| REL-ORG-ACCESS-POLICY-ORG-ID | `org_access_policy` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ORG-ACCESS-POLICY-BRANCH-ID | `org_access_policy` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-USER-ACCESS-GRANTS-ORG-ID | `user_access_grants` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-USER-ACCESS-GRANTS-BRANCH-ID | `user_access_grants` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-USER-ACCESS-GRANTS-USER-ID | `user_access_grants` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | yes |
| REL-ADMIN-IP-ALLOWLIST-ORG-ID | `admin_ip_allowlist` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ADMIN-IP-ALLOWLIST-BRANCH-ID | `admin_ip_allowlist` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-RBAC-MATRIX-ORG-ID | `rbac_matrix` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-RBAC-MATRIX-BRANCH-ID | `rbac_matrix` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEETS-ORG-ID | `fleets` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEETS-BRANCH-ID | `fleets` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEETS-PARTNER-ID | `fleets` | `partner_id` | `partners` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-CONTRACT-VERSIONS-ORG-ID | `fleet_contract_versions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-CONTRACT-VERSIONS-BRANCH-ID | `fleet_contract_versions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-CONTRACT-VERSIONS-FLEET-ID | `fleet_contract_versions` | `fleet_id` | `fleets` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-CONTRACT-VERSION-TIERS-ORG-ID | `fleet_contract_version_tiers` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-CONTRACT-VERSION-TIERS-BRANCH-ID | `fleet_contract_version_tiers` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-CONTRACT-VERSION-TIERS-VERSION-ID | `fleet_contract_version_tiers` | `version_id` | `fleet_contract_versions` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-SLA-TARGETS-ORG-ID | `fleet_sla_targets` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-SLA-TARGETS-BRANCH-ID | `fleet_sla_targets` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-SLA-TARGETS-VERSION-ID | `fleet_sla_targets` | `version_id` | `fleet_contract_versions` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-CONTRACT-VERSION-DECISIONS-ORG-ID | `fleet_contract_version_decisions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-CONTRACT-VERSION-DECISIONS-BRANCH-ID | `fleet_contract_version_decisions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-CONTRACT-VERSION-DECISIONS-VERSION-ID | `fleet_contract_version_decisions` | `version_id` | `fleet_contract_versions` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-CONTRACT-VERSION-DECISIONS-FLEET-ID | `fleet_contract_version_decisions` | `fleet_id` | `fleets` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DRIVERS-ORG-ID | `drivers` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DRIVERS-BRANCH-ID | `drivers` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-DRIVERS-VEHICLE-ID | `drivers` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | yes |
| REL-VEHICLE-DRIVER-DOCUMENTS-ORG-ID | `vehicle_driver_documents` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLE-DRIVER-DOCUMENTS-BRANCH-ID | `vehicle_driver_documents` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-MAINTENANCE-TEMPLATES-ORG-ID | `maintenance_templates` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-MAINTENANCE-TEMPLATES-BRANCH-ID | `maintenance_templates` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-VEHICLE-MAINTENANCE-SCHEDULES-ORG-ID | `vehicle_maintenance_schedules` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLE-MAINTENANCE-SCHEDULES-BRANCH-ID | `vehicle_maintenance_schedules` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-VEHICLE-MAINTENANCE-SCHEDULES-VEHICLE-ID | `vehicle_maintenance_schedules` | `vehicle_id` | `vehicles` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLE-MAINTENANCE-SCHEDULES-TEMPLATE-ID | `vehicle_maintenance_schedules` | `template_id` | `maintenance_templates` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-ESTIMATE-DECISIONS-ORG-ID | `fleet_estimate_decisions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-ESTIMATE-DECISIONS-BRANCH-ID | `fleet_estimate_decisions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-ESTIMATE-DECISIONS-FLEET-ID | `fleet_estimate_decisions` | `fleet_id` | `fleets` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-ESTIMATE-DECISIONS-ESTIMATE-ID | `fleet_estimate_decisions` | `estimate_id` | `estimates` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FUEL-LOGS-ORG-ID | `fuel_logs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FUEL-LOGS-BRANCH-ID | `fuel_logs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-FUEL-LOGS-VEHICLE-ID | `fuel_logs` | `vehicle_id` | `vehicles` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FUEL-LOGS-DRIVER-ID | `fuel_logs` | `driver_id` | `drivers` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-SERVICE-REQUESTS-ORG-ID | `fleet_service_requests` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-SERVICE-REQUESTS-BRANCH-ID | `fleet_service_requests` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-SERVICE-REQUESTS-FLEET-ID | `fleet_service_requests` | `fleet_id` | `fleets` | many-to-one | mandatory | **INFERRED** | yes |
| REL-FLEET-SERVICE-REQUESTS-VEHICLE-ID | `fleet_service_requests` | `vehicle_id` | `vehicles` | many-to-one | mandatory | **INFERRED** | no |
| REL-FLEET-SERVICE-REQUESTS-JOB-CARD-ID | `fleet_service_requests` | `job_card_id` | `job_cards` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-JOB-DETAILS-ORG-ID | `fleet_job_details` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-JOB-DETAILS-BRANCH-ID | `fleet_job_details` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-JOB-DETAILS-JOB-CARD-ID | `fleet_job_details` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-FLEET-JOB-DETAILS-FLEET-ID | `fleet_job_details` | `fleet_id` | `fleets` | many-to-one | mandatory | **INFERRED** | yes |
| REL-FLEET-RELEASE-OVERRIDES-ORG-ID | `fleet_release_overrides` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-RELEASE-OVERRIDES-BRANCH-ID | `fleet_release_overrides` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-RELEASE-OVERRIDES-JOB-CARD-ID | `fleet_release_overrides` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-FLEET-RELEASE-OVERRIDES-FLEET-ID | `fleet_release_overrides` | `fleet_id` | `fleets` | many-to-one | mandatory | **INFERRED** | no |
| REL-FLEET-RELEASE-OVERRIDES-GATE-PASS-ID | `fleet_release_overrides` | `gate_pass_id` | `gate_passes` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-PICKUP-CHECKS-ORG-ID | `fleet_pickup_checks` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-PICKUP-CHECKS-BRANCH-ID | `fleet_pickup_checks` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-PICKUP-CHECKS-JOB-CARD-ID | `fleet_pickup_checks` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-FLEET-PICKUP-CHECKS-FLEET-ID | `fleet_pickup_checks` | `fleet_id` | `fleets` | many-to-one | mandatory | **INFERRED** | no |
| REL-FLEET-EVENTS-ORG-ID | `fleet_events` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-EVENTS-BRANCH-ID | `fleet_events` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-EVENTS-FLEET-ID | `fleet_events` | `fleet_id` | `fleets` | many-to-one | mandatory | **INFERRED** | yes |
| REL-FLEET-EVENTS-JOB-CARD-ID | `fleet_events` | `job_card_id` | `job_cards` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-STATEMENTS-ORG-ID | `fleet_statements` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-STATEMENTS-BRANCH-ID | `fleet_statements` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-STATEMENTS-FLEET-ID | `fleet_statements` | `fleet_id` | `fleets` | many-to-one | mandatory | **INFERRED** | yes |
| REL-FLEET-STATEMENTS-PARTNER-ID | `fleet_statements` | `partner_id` | `partners` | many-to-one | mandatory | **INFERRED** | no |
| REL-FLEET-PAYMENT-NOTICES-ORG-ID | `fleet_payment_notices` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FLEET-PAYMENT-NOTICES-BRANCH-ID | `fleet_payment_notices` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FLEET-PAYMENT-NOTICES-FLEET-ID | `fleet_payment_notices` | `fleet_id` | `fleets` | many-to-one | mandatory | **INFERRED** | yes |
| REL-FLEET-PAYMENT-NOTICES-PAYMENT-ID | `fleet_payment_notices` | `payment_id` | `payments` | many-to-one | optional | **INFERRED** | no |
| REL-CUSTOMERS-ORG-ID | `customers` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CUSTOMERS-BRANCH-ID | `customers` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-CUSTOMERS-FLEET-ID | `customers` | `fleet_id` | `fleets` | many-to-one | optional | DECLARED (FK) | no |
| REL-CUSTOMER-NOTES-ORG-ID | `customer_notes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CUSTOMER-NOTES-BRANCH-ID | `customer_notes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CUSTOMER-NOTES-CUSTOMER-ID | `customer_notes` | `customer_id` | `customers` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLES-ORG-ID | `vehicles` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLES-BRANCH-ID | `vehicles` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-VEHICLES-CUSTOMER-ID | `vehicles` | `customer_id` | `customers` | one-to-many | optional | DECLARED (FK) | no |
| REL-VEHICLE-PARTIES-ORG-ID | `vehicle_parties` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLE-PARTIES-BRANCH-ID | `vehicle_parties` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-VEHICLE-PARTIES-VEHICLE-ID | `vehicle_parties` | `vehicle_id` | `vehicles` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLE-HISTORY-SHARES-ORG-ID | `vehicle_history_shares` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLE-HISTORY-SHARES-BRANCH-ID | `vehicle_history_shares` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-VEHICLE-HISTORY-SHARES-VEHICLE-ID | `vehicle_history_shares` | `vehicle_id` | `vehicles` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLE-DOCUMENTS-ORG-ID | `vehicle_documents` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLE-DOCUMENTS-BRANCH-ID | `vehicle_documents` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-VEHICLE-DOCUMENTS-VEHICLE-ID | `vehicle_documents` | `vehicle_id` | `vehicles` | many-to-one | mandatory | **INFERRED** | yes |
| REL-DOCUMENT-EXPIRY-SETTINGS-ORG-ID | `document_expiry_settings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DOCUMENT-EXPIRY-SETTINGS-BRANCH-ID | `document_expiry_settings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-EXPIRY-ALERTS-ORG-ID | `expiry_alerts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-EXPIRY-ALERTS-BRANCH-ID | `expiry_alerts` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-EXPIRY-ALERTS-DOCUMENT-ID | `expiry_alerts` | `document_id` | `documents` | many-to-one | mandatory | **INFERRED** | no |
| REL-EXPIRY-ALERTS-NOTIFICATION-ID | `expiry_alerts` | `notification_id` | `notifications` | many-to-one | optional | **INFERRED** | no |
| REL-VIN-DECODES-ORG-ID | `vin_decodes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VIN-DECODES-BRANCH-ID | `vin_decodes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-VIN-DECODES-VEHICLE-ID | `vin_decodes` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-ODOMETER-READINGS-ORG-ID | `odometer_readings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ODOMETER-READINGS-BRANCH-ID | `odometer_readings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ODOMETER-READINGS-VEHICLE-ID | `odometer_readings` | `vehicle_id` | `vehicles` | many-to-one | mandatory | **INFERRED** | yes |
| REL-ODOMETER-READINGS-JOB-CARD-ID | `odometer_readings` | `job_card_id` | `job_cards` | many-to-one | optional | **INFERRED** | yes |
| REL-SERVICE-REMINDERS-ORG-ID | `service_reminders` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SERVICE-REMINDERS-BRANCH-ID | `service_reminders` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-SERVICE-REMINDERS-VEHICLE-ID | `service_reminders` | `vehicle_id` | `vehicles` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TYRE-SETS-ORG-ID | `tyre_sets` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TYRE-SETS-BRANCH-ID | `tyre_sets` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-TYRE-SETS-VEHICLE-ID | `tyre_sets` | `vehicle_id` | `vehicles` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TYRES-ORG-ID | `tyres` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TYRES-BRANCH-ID | `tyres` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-TYRES-TYRE-SET-ID | `tyres` | `tyre_set_id` | `tyre_sets` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TYRES-VEHICLE-ID | `tyres` | `vehicle_id` | `vehicles` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-TYRE-MEASUREMENTS-ORG-ID | `tyre_measurements` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TYRE-MEASUREMENTS-BRANCH-ID | `tyre_measurements` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-TYRE-MEASUREMENTS-TYRE-ID | `tyre_measurements` | `tyre_id` | `tyres` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TYRE-MEASUREMENTS-TYRE-SET-ID | `tyre_measurements` | `tyre_set_id` | `tyre_sets` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-TYRE-MEASUREMENTS-JOB-CARD-ID | `tyre_measurements` | `job_card_id` | `job_cards` | many-to-one | optional | DECLARED (FK) | no |
| REL-SERVICES-ORG-ID | `services` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SERVICES-BRANCH-ID | `services` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOB-CARDS-ORG-ID | `job_cards` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-CARDS-BRANCH-ID | `job_cards` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-JOB-CARDS-CUSTOMER-ID | `job_cards` | `customer_id` | `customers` | many-to-one | optional | DECLARED (FK) | yes |
| REL-JOB-CARDS-VEHICLE-ID | `job_cards` | `vehicle_id` | `vehicles` | many-to-one | optional | DECLARED (FK) | no |
| REL-JOB-CARDS-ASSIGNED-TECH-ID | `job_cards` | `assigned_tech_id` | `technicians` | many-to-one | optional | **INFERRED** | yes |
| REL-JOB-CARDS-APPOINTMENT-ID | `job_cards` | `appointment_id` | `appointments` | many-to-one | optional | **INFERRED** | yes |
| REL-JOB-CARDS-BAY-ID | `job_cards` | `bay_id` | `service_bays` | many-to-one | optional | DECLARED (FK) | no |
| REL-JOB-CARDS-PAYER-PARTNER-ID | `job_cards` | `payer_partner_id` | `partners` | many-to-one | optional | DECLARED (FK) | no |
| REL-DECLINED-JOBS-ORG-ID | `declined_jobs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DECLINED-JOBS-BRANCH-ID | `declined_jobs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-DECLINED-JOBS-ESTIMATE-ID | `declined_jobs` | `estimate_id` | `estimates` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DECLINED-JOBS-ESTIMATE-LINE-ID | `declined_jobs` | `estimate_line_id` | `estimate_lines` | many-to-one | optional | **INFERRED** | yes |
| REL-DECLINED-JOBS-JOB-CARD-ID | `declined_jobs` | `job_card_id` | `job_cards` | many-to-one | optional | **INFERRED** | no |
| REL-DECLINED-JOBS-CUSTOMER-ID | `declined_jobs` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-DECLINED-JOBS-VEHICLE-ID | `declined_jobs` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-INSPECTION-FINDINGS-ORG-ID | `inspection_findings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSPECTION-FINDINGS-BRANCH-ID | `inspection_findings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INSPECTION-FINDINGS-JOB-CARD-ID | `inspection_findings` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-INSPECTION-FINDINGS-ESTIMATE-LINE-ID | `inspection_findings` | `estimate_line_id` | `estimate_lines` | many-to-one | optional | **INFERRED** | yes |
| REL-INSPECTION-MEDIA-ORG-ID | `inspection_media` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSPECTION-MEDIA-BRANCH-ID | `inspection_media` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INSPECTION-MEDIA-JOB-CARD-ID | `inspection_media` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-ARRIVAL-SIGNOFFS-ORG-ID | `arrival_signoffs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ARRIVAL-SIGNOFFS-BRANCH-ID | `arrival_signoffs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ARRIVAL-SIGNOFFS-JOB-CARD-ID | `arrival_signoffs` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-DELIVERY-SIGNOFFS-ORG-ID | `delivery_signoffs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DELIVERY-SIGNOFFS-BRANCH-ID | `delivery_signoffs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DELIVERY-SIGNOFFS-JOB-CARD-ID | `delivery_signoffs` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-GATE-PASSES-ORG-ID | `gate_passes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-GATE-PASSES-BRANCH-ID | `gate_passes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-GATE-PASSES-JOB-CARD-ID | `gate_passes` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-JOB-HOLDS-ORG-ID | `job_holds` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-HOLDS-BRANCH-ID | `job_holds` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-JOB-HOLDS-JOB-CARD-ID | `job_holds` | `job_card_id` | `job_cards` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-LINE-PROGRESS-ORG-ID | `job_line_progress` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-LINE-PROGRESS-BRANCH-ID | `job_line_progress` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOB-LINE-PROGRESS-JOB-CARD-ID | `job_line_progress` | `job_card_id` | `job_cards` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-LINE-PROGRESS-ESTIMATE-LINE-ID | `job_line_progress` | `estimate_line_id` | `estimate_lines` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-CARD-NOTES-ORG-ID | `job_card_notes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-CARD-NOTES-BRANCH-ID | `job_card_notes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOB-CARD-NOTES-JOB-CARD-ID | `job_card_notes` | `job_card_id` | `job_cards` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CANNED-JOBS-ORG-ID | `canned_jobs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CANNED-JOBS-BRANCH-ID | `canned_jobs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-CANNED-JOB-LINES-ORG-ID | `canned_job_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CANNED-JOB-LINES-BRANCH-ID | `canned_job_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CANNED-JOB-LINES-CANNED-JOB-ID | `canned_job_lines` | `canned_job_id` | `canned_jobs` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-QUALITY-CONTROL-ORG-ID | `quality_control` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-QUALITY-CONTROL-BRANCH-ID | `quality_control` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-QUALITY-CONTROL-JOB-CARD-ID | `quality_control` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | no |
| REL-JOB-SERVICE-MOVES-ORG-ID | `job_service_moves` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-SERVICE-MOVES-BRANCH-ID | `job_service_moves` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOB-SERVICE-MOVES-JOB-CARD-ID | `job_service_moves` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-JOB-SERVICE-MOVES-CUSTOMER-ID | `job_service_moves` | `customer_id` | `customers` | many-to-one | mandatory | **INFERRED** | no |
| REL-JOB-SERVICE-MOVES-NOTIFICATION-ID | `job_service_moves` | `notification_id` | `notifications` | many-to-one | optional | **INFERRED** | no |
| REL-JOB-PART-REQUESTS-ORG-ID | `job_part_requests` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-PART-REQUESTS-BRANCH-ID | `job_part_requests` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOB-PART-REQUESTS-JOB-CARD-ID | `job_part_requests` | `job_card_id` | `job_cards` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-PART-REQUESTS-PART-ID | `job_part_requests` | `part_id` | `parts` | many-to-one | optional | DECLARED (FK) | yes |
| REL-JOB-PART-REQUESTS-PARTS-REQUEST-ID | `job_part_requests` | `parts_request_id` | `parts_requests` | many-to-one | optional | **INFERRED** | yes |
| REL-JOB-PART-REQUESTS-PURCHASE-ORDER-LINE-ID | `job_part_requests` | `purchase_order_line_id` | `purchase_order_lines` | many-to-one | optional | **INFERRED** | no |
| REL-JOB-PART-REQUESTS-ESTIMATE-LINE-ID | `job_part_requests` | `estimate_line_id` | `estimate_lines` | many-to-one | optional | **INFERRED** | yes |
| REL-JOB-ASSIGNMENT-OFFERS-ORG-ID | `job_assignment_offers` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-ASSIGNMENT-OFFERS-BRANCH-ID | `job_assignment_offers` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-JOB-ASSIGNMENT-OFFERS-JOB-CARD-ID | `job_assignment_offers` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-JOB-ASSIGNMENT-OFFERS-TECHNICIAN-ID | `job_assignment_offers` | `technician_id` | `technicians` | many-to-one | mandatory | **INFERRED** | yes |
| REL-JOB-ASSIGNMENT-OFFERS-USER-ID | `job_assignment_offers` | `user_id` | `users` | many-to-one | optional | **INFERRED** | yes |
| REL-RECEPTION-QUEUE-ENTRIES-ORG-ID | `reception_queue_entries` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-RECEPTION-QUEUE-ENTRIES-BRANCH-ID | `reception_queue_entries` | `branch_id` | `branches` | many-to-one | mandatory | **INFERRED** | yes |
| REL-RECEPTION-QUEUE-ENTRIES-APPOINTMENT-ID | `reception_queue_entries` | `appointment_id` | `appointments` | many-to-one | optional | DECLARED (FK) | yes |
| REL-RECEPTION-QUEUE-ENTRIES-CUSTOMER-ID | `reception_queue_entries` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-RECEPTION-QUEUE-ENTRIES-VEHICLE-ID | `reception_queue_entries` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-RECEPTION-QUEUE-ENTRIES-JOB-CARD-ID | `reception_queue_entries` | `job_card_id` | `job_cards` | many-to-one | optional | DECLARED (FK) | no |
| REL-WAITING-ROOM-DISPLAYS-ORG-ID | `waiting_room_displays` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WAITING-ROOM-DISPLAYS-BRANCH-ID | `waiting_room_displays` | `branch_id` | `branches` | many-to-one | mandatory | **INFERRED** | yes |
| REL-WORKSHOP-TOOLS-ORG-ID | `workshop_tools` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WORKSHOP-TOOLS-BRANCH-ID | `workshop_tools` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-WORKSHOP-TOOL-CHECKOUTS-ORG-ID | `workshop_tool_checkouts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WORKSHOP-TOOL-CHECKOUTS-BRANCH-ID | `workshop_tool_checkouts` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-WORKSHOP-TOOL-CHECKOUTS-TECHNICIAN-ID | `workshop_tool_checkouts` | `technician_id` | `technicians` | many-to-one | optional | **INFERRED** | no |
| REL-WORKSHOP-TOOL-REQUESTS-ORG-ID | `workshop_tool_requests` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WORKSHOP-TOOL-REQUESTS-BRANCH-ID | `workshop_tool_requests` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-WORKSHOP-TOOL-REQUESTS-TECHNICIAN-ID | `workshop_tool_requests` | `technician_id` | `technicians` | many-to-one | mandatory | **INFERRED** | no |
| REL-SERVICE-BAYS-ORG-ID | `service_bays` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SERVICE-BAYS-BRANCH-ID | `service_bays` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-WORKSHOP-PHOTOS-ORG-ID | `workshop_photos` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WORKSHOP-PHOTOS-BRANCH-ID | `workshop_photos` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-WORKSHOP-PHOTOS-JOB-CARD-ID | `workshop_photos` | `job_card_id` | `job_cards` | many-to-one | optional | DECLARED (FK) | yes |
| REL-WORKSHOP-PHOTOS-WALKAROUND-ID | `workshop_photos` | `walkaround_id` | `vehicle_walkarounds` | many-to-one | optional | DECLARED (FK) | yes |
| REL-WORKSHOP-PHOTOS-PART-WARRANTY-ID | `workshop_photos` | `part_warranty_id` | `customer_part_warranties` | many-to-one | optional | DECLARED (FK) | yes |
| REL-WORKSHOP-PHOTOS-VEHICLE-CHECKLIST-ID | `workshop_photos` | `vehicle_checklist_id` | `vehicle_checklists` | many-to-one | optional | DECLARED (FK) | yes |
| REL-CHECKLIST-TEMPLATES-ORG-ID | `checklist_templates` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CHECKLIST-TEMPLATES-BRANCH-ID | `checklist_templates` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-VEHICLE-CHECKLISTS-ORG-ID | `vehicle_checklists` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLE-CHECKLISTS-BRANCH-ID | `vehicle_checklists` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-VEHICLE-CHECKLISTS-TEMPLATE-ID | `vehicle_checklists` | `template_id` | `checklist_templates` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-VEHICLE-CHECKLISTS-JOB-CARD-ID | `vehicle_checklists` | `job_card_id` | `job_cards` | many-to-one | optional | DECLARED (FK) | yes |
| REL-VEHICLE-CHECKLISTS-VEHICLE-ID | `vehicle_checklists` | `vehicle_id` | `vehicles` | many-to-one | optional | DECLARED (FK) | no |
| REL-VEHICLE-WALKAROUNDS-ORG-ID | `vehicle_walkarounds` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-VEHICLE-WALKAROUNDS-BRANCH-ID | `vehicle_walkarounds` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-VEHICLE-WALKAROUNDS-JOB-CARD-ID | `vehicle_walkarounds` | `job_card_id` | `job_cards` | many-to-one | optional | DECLARED (FK) | yes |
| REL-VEHICLE-WALKAROUNDS-VEHICLE-ID | `vehicle_walkarounds` | `vehicle_id` | `vehicles` | many-to-one | optional | DECLARED (FK) | no |
| REL-STORAGE-SLOTS-ORG-ID | `storage_slots` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-STORAGE-SLOTS-BRANCH-ID | `storage_slots` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-STORED-ITEMS-ORG-ID | `stored_items` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-STORED-ITEMS-BRANCH-ID | `stored_items` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-STORED-ITEMS-SLOT-ID | `stored_items` | `slot_id` | `storage_slots` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-STORED-ITEMS-VEHICLE-ID | `stored_items` | `vehicle_id` | `vehicles` | many-to-one | optional | DECLARED (FK) | no |
| REL-STORED-ITEMS-TYRE-SET-ID | `stored_items` | `tyre_set_id` | `tyre_sets` | many-to-one | optional | DECLARED (FK) | no |
| REL-STORED-ITEMS-CUSTOMER-ID | `stored_items` | `customer_id` | `customers` | many-to-one | optional | DECLARED (FK) | no |
| REL-LOANER-VEHICLES-ORG-ID | `loaner_vehicles` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LOANER-VEHICLES-BRANCH-ID | `loaner_vehicles` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-LOANER-AGREEMENTS-ORG-ID | `loaner_agreements` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LOANER-AGREEMENTS-BRANCH-ID | `loaner_agreements` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-LOANER-AGREEMENTS-LOANER-ID | `loaner_agreements` | `loaner_id` | `loaner_vehicles` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LOANER-AGREEMENTS-CUSTOMER-ID | `loaner_agreements` | `customer_id` | `customers` | many-to-one | optional | DECLARED (FK) | no |
| REL-LOANER-AGREEMENTS-JOB-CARD-ID | `loaner_agreements` | `job_card_id` | `job_cards` | many-to-one | optional | DECLARED (FK) | no |
| REL-JOB-TIME-ENTRIES-ORG-ID | `job_time_entries` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-TIME-ENTRIES-BRANCH-ID | `job_time_entries` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-JOB-TIME-ENTRIES-TECHNICIAN-ID | `job_time_entries` | `technician_id` | `technicians` | many-to-one | mandatory | **INFERRED** | yes |
| REL-JOB-TIME-ENTRIES-USER-ID | `job_time_entries` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | yes |
| REL-JOB-TIME-ENTRIES-JOB-CARD-ID | `job_time_entries` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-JOB-PAUSES-ORG-ID | `job_pauses` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-PAUSES-BRANCH-ID | `job_pauses` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOB-PAUSES-JOB-TIME-ENTRY-ID | `job_pauses` | `job_time_entry_id` | `job_time_entries` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-PAUSES-TECHNICIAN-ID | `job_pauses` | `technician_id` | `technicians` | many-to-one | mandatory | **INFERRED** | no |
| REL-JOB-PAUSES-USER-ID | `job_pauses` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | yes |
| REL-JOB-PAUSE-REASONS-ORG-ID | `job_pause_reasons` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-PAUSE-REASONS-BRANCH-ID | `job_pause_reasons` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOB-TIMER-SETTINGS-ORG-ID | `job_timer_settings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-TIMER-SETTINGS-BRANCH-ID | `job_timer_settings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENTS-ORG-ID | `appointments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-APPOINTMENTS-BRANCH-ID | `appointments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-APPOINTMENTS-CUSTOMER-ID | `appointments` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENTS-VEHICLE-ID | `appointments` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENTS-BAY-ID | `appointments` | `bay_id` | `service_bays` | many-to-one | optional | DECLARED (FK) | yes |
| REL-APPOINTMENTS-TECHNICIAN-ID | `appointments` | `technician_id` | `technicians` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENTS-SERIES-ID | `appointments` | `series_id` | `appointment_series` | many-to-one | optional | DECLARED (FK) | yes |
| REL-APPOINTMENT-SERVICES-ORG-ID | `appointment_services` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-APPOINTMENT-SERVICES-BRANCH-ID | `appointment_services` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENT-SERVICES-APPOINTMENT-ID | `appointment_services` | `appointment_id` | `appointments` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-APPOINTMENT-SERVICES-SERVICE-ID | `appointment_services` | `service_id` | `services` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-APPOINTMENT-SERIES-ORG-ID | `appointment_series` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-APPOINTMENT-SERIES-BRANCH-ID | `appointment_series` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENT-SERIES-CUSTOMER-ID | `appointment_series` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENT-SERIES-VEHICLE-ID | `appointment_series` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENT-SERIES-TECHNICIAN-ID | `appointment_series` | `technician_id` | `technicians` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENT-SERIES-EXCEPTIONS-ORG-ID | `appointment_series_exceptions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-APPOINTMENT-SERIES-EXCEPTIONS-BRANCH-ID | `appointment_series_exceptions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENT-SERIES-EXCEPTIONS-SERIES-ID | `appointment_series_exceptions` | `series_id` | `appointment_series` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-APPOINTMENT-SERIES-EXCEPTIONS-APPOINTMENT-ID | `appointment_series_exceptions` | `appointment_id` | `appointments` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENT-REMINDERS-ORG-ID | `appointment_reminders` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-APPOINTMENT-REMINDERS-BRANCH-ID | `appointment_reminders` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-APPOINTMENT-REMINDERS-APPOINTMENT-ID | `appointment_reminders` | `appointment_id` | `appointments` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-APPOINTMENT-REMINDERS-CUSTOMER-ID | `appointment_reminders` | `customer_id` | `customers` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-ESTIMATES-ORG-ID | `estimates` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ESTIMATES-BRANCH-ID | `estimates` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-ESTIMATES-JOB-CARD-ID | `estimates` | `job_card_id` | `job_cards` | many-to-one | optional | **INFERRED** | no |
| REL-ESTIMATES-CUSTOMER-ID | `estimates` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-ESTIMATES-VEHICLE-ID | `estimates` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-ESTIMATES-DISCOUNT-CODE-ID | `estimates` | `discount_code_id` | `discount_codes` | many-to-one | optional | DECLARED (FK) | no |
| REL-ESTIMATES-CUSTOMER-SIGNED-BY-USER-ID | `estimates` | `customer_signed_by_user_id` | `users` | many-to-one | optional | DECLARED (FK) | no |
| REL-ESTIMATE-LINES-ORG-ID | `estimate_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ESTIMATE-LINES-BRANCH-ID | `estimate_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ESTIMATE-LINES-ESTIMATE-ID | `estimate_lines` | `estimate_id` | `estimate_versions` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-APPROVAL-LINES-ORG-ID | `approval_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-APPROVAL-LINES-BRANCH-ID | `approval_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-APPROVAL-LINKS-ORG-ID | `approval_links` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-APPROVAL-LINKS-BRANCH-ID | `approval_links` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-APPROVAL-LINKS-ESTIMATE-ID | `approval_links` | `estimate_id` | `estimates` | one-to-many | mandatory | **INFERRED** | yes |
| REL-APPROVAL-LINKS-CUSTOMER-ID | `approval_links` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-APPROVAL-EVIDENCE-ORG-ID | `approval_evidence` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-APPROVAL-EVIDENCE-BRANCH-ID | `approval_evidence` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-APPROVAL-EVIDENCE-APPROVAL-LINK-ID | `approval_evidence` | `approval_link_id` | `approval_links` | one-to-many | optional | **INFERRED** | yes |
| REL-APPROVAL-EVIDENCE-ESTIMATE-ID | `approval_evidence` | `estimate_id` | `estimates` | many-to-one | mandatory | **INFERRED** | yes |
| REL-ESTIMATE-VIDEOS-ORG-ID | `estimate_videos` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ESTIMATE-VIDEOS-BRANCH-ID | `estimate_videos` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ESTIMATE-VIDEOS-ESTIMATE-ID | `estimate_videos` | `estimate_id` | `estimates` | many-to-one | mandatory | **INFERRED** | yes |
| REL-ESTIMATE-VERSIONS-ORG-ID | `estimate_versions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ESTIMATE-VERSIONS-BRANCH-ID | `estimate_versions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ESTIMATE-VERSIONS-ESTIMATE-ID | `estimate_versions` | `estimate_id` | `estimates` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ESTIMATE-VERSIONS-JOB-CARD-ID | `estimate_versions` | `job_card_id` | `job_cards` | many-to-one | optional | DECLARED (FK) | yes |
| REL-ESTIMATE-APPROVALS-ORG-ID | `estimate_approvals` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ESTIMATE-APPROVALS-BRANCH-ID | `estimate_approvals` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ESTIMATE-APPROVALS-VERSION-ID | `estimate_approvals` | `version_id` | `estimate_versions` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ESTIMATE-APPROVALS-USER-ID | `estimate_approvals` | `user_id` | `users` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-QC-ROUNDS-ORG-ID | `qc_rounds` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-QC-ROUNDS-BRANCH-ID | `qc_rounds` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-QC-ROUNDS-JOB-CARD-ID | `qc_rounds` | `job_card_id` | `job_cards` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-QC-ROUND-ITEMS-ORG-ID | `qc_round_items` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-QC-ROUND-ITEMS-BRANCH-ID | `qc_round_items` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-QC-ROUND-ITEMS-ROUND-ID | `qc_round_items` | `round_id` | `qc_rounds` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INVOICES-ORG-ID | `invoices` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INVOICES-BRANCH-ID | `invoices` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-INVOICES-CUSTOMER-ID | `invoices` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | yes |
| REL-INVOICES-JOB-CARD-ID | `invoices` | `job_card_id` | `job_cards` | many-to-one | optional | **INFERRED** | yes |
| REL-INVOICES-ESTIMATE-ID | `invoices` | `estimate_id` | `estimates` | many-to-one | optional | DECLARED (FK) | yes |
| REL-INVOICES-VEHICLE-ID | `invoices` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-INVOICES-DISCOUNT-CODE-ID | `invoices` | `discount_code_id` | `discount_codes` | many-to-one | optional | DECLARED (FK) | no |
| REL-INVOICE-SUMMARY-ROLLUP-ORG-ID | `invoice_summary_rollup` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-INVOICE-SUMMARY-ROLLUP-BRANCH-ID | `invoice_summary_rollup` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INVOICE-LINES-ORG-ID | `invoice_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INVOICE-LINES-BRANCH-ID | `invoice_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INVOICE-LINES-INVOICE-ID | `invoice_lines` | `invoice_id` | `invoices` | one-to-many | mandatory | DECLARED (FK) | yes |
| REL-INVOICE-LINES-CANNED-JOB-ID | `invoice_lines` | `canned_job_id` | `canned_jobs` | many-to-one | optional | **INFERRED** | yes |
| REL-INVOICE-LINES-TAX-ID | `invoice_lines` | `tax_id` | `account_taxes` | many-to-one | optional | DECLARED (FK) | yes |
| REL-INVOICE-LINES-INCOME-ACCOUNT-ID | `invoice_lines` | `income_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-CREDIT-NOTES-ORG-ID | `credit_notes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CREDIT-NOTES-BRANCH-ID | `credit_notes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CREDIT-NOTES-INVOICE-ID | `credit_notes` | `invoice_id` | `invoices` | many-to-one | optional | DECLARED (FK) | yes |
| REL-CREDIT-NOTES-DEBIT-NOTE-ID | `credit_notes` | `debit_note_id` | `debit_notes` | many-to-one | optional | DECLARED (FK) | yes |
| REL-CREDIT-NOTES-CUSTOMER-ID | `credit_notes` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-CREDIT-NOTE-LINES-ORG-ID | `credit_note_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CREDIT-NOTE-LINES-BRANCH-ID | `credit_note_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CREDIT-NOTE-LINES-CREDIT-NOTE-ID | `credit_note_lines` | `credit_note_id` | `credit_notes` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CREDIT-NOTE-LINES-INVOICE-LINE-ID | `credit_note_lines` | `invoice_line_id` | `invoice_lines` | many-to-one | optional | DECLARED (FK) | yes |
| REL-CREDIT-NOTE-LINES-DEBIT-NOTE-LINE-ID | `credit_note_lines` | `debit_note_line_id` | `debit_note_lines` | many-to-one | optional | DECLARED (FK) | yes |
| REL-CREDIT-NOTE-LINES-TAX-ID | `credit_note_lines` | `tax_id` | `account_taxes` | many-to-one | optional | DECLARED (FK) | yes |
| REL-CREDIT-NOTE-LINES-INCOME-ACCOUNT-ID | `credit_note_lines` | `income_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-CREDIT-NOTE-REFUNDS-ORG-ID | `credit_note_refunds` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CREDIT-NOTE-REFUNDS-BRANCH-ID | `credit_note_refunds` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CREDIT-NOTE-REFUNDS-CREDIT-NOTE-ID | `credit_note_refunds` | `credit_note_id` | `credit_notes` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CREDIT-NOTE-REFUNDS-INVOICE-ID | `credit_note_refunds` | `invoice_id` | `invoices` | many-to-one | optional | **INFERRED** | no |
| REL-CREDIT-NOTE-REFUNDS-DEBIT-NOTE-ID | `credit_note_refunds` | `debit_note_id` | `debit_notes` | many-to-one | optional | DECLARED (FK) | no |
| REL-DEBIT-NOTES-ORG-ID | `debit_notes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DEBIT-NOTES-BRANCH-ID | `debit_notes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DEBIT-NOTES-INVOICE-ID | `debit_notes` | `invoice_id` | `invoices` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DEBIT-NOTES-CUSTOMER-ID | `debit_notes` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-DEBIT-NOTE-LINES-ORG-ID | `debit_note_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DEBIT-NOTE-LINES-BRANCH-ID | `debit_note_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DEBIT-NOTE-LINES-DEBIT-NOTE-ID | `debit_note_lines` | `debit_note_id` | `debit_notes` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DEBIT-NOTE-LINES-TAX-ID | `debit_note_lines` | `tax_id` | `account_taxes` | many-to-one | optional | DECLARED (FK) | yes |
| REL-DEBIT-NOTE-LINES-INCOME-ACCOUNT-ID | `debit_note_lines` | `income_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-DEBIT-NOTE-PAYMENTS-ORG-ID | `debit_note_payments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DEBIT-NOTE-PAYMENTS-BRANCH-ID | `debit_note_payments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DEBIT-NOTE-PAYMENTS-DEBIT-NOTE-ID | `debit_note_payments` | `debit_note_id` | `debit_notes` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DOCUMENT-SEQUENCES-ORG-ID | `document_sequences` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-ZATCA-EGS-UNITS-ORG-ID | `zatca_egs_units` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ZATCA-SUBMISSIONS-ORG-ID | `zatca_submissions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ZATCA-SUBMISSIONS-DOCUMENT-ID | `zatca_submissions` | `document_id` | `documents` | many-to-one | mandatory | **INFERRED** | yes |
| REL-ZATCA-SUBMISSIONS-EGS-UNIT-ID | `zatca_submissions` | `egs_unit_id` | `zatca_egs_units` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-PAYMENT-ALLOCATIONS-ORG-ID | `payment_allocations` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PAYMENT-ALLOCATIONS-BRANCH-ID | `payment_allocations` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PAYMENT-ALLOCATIONS-PAYMENT-ID | `payment_allocations` | `payment_id` | `payments` | many-to-one | mandatory | **INFERRED** | yes |
| REL-PAYMENT-ALLOCATIONS-INVOICE-ID | `payment_allocations` | `invoice_id` | `invoices` | many-to-one | mandatory | **INFERRED** | yes |
| REL-INVOICE-DISPUTES-ORG-ID | `invoice_disputes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INVOICE-DISPUTES-BRANCH-ID | `invoice_disputes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INVOICE-DISPUTES-INVOICE-ID | `invoice_disputes` | `invoice_id` | `invoices` | many-to-one | mandatory | **INFERRED** | yes |
| REL-INVOICE-DISPUTES-CREDIT-NOTE-ID | `invoice_disputes` | `credit_note_id` | `credit_notes` | many-to-one | optional | **INFERRED** | no |
| REL-SHORT-PAYS-ORG-ID | `short_pays` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SHORT-PAYS-BRANCH-ID | `short_pays` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-SHORT-PAYS-INVOICE-ID | `short_pays` | `invoice_id` | `invoices` | many-to-one | mandatory | **INFERRED** | yes |
| REL-SHORT-PAYS-CREDIT-NOTE-ID | `short_pays` | `credit_note_id` | `credit_notes` | many-to-one | optional | **INFERRED** | no |
| REL-PAYMENTS-ORG-ID | `payments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PAYMENTS-BRANCH-ID | `payments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PAYMENTS-INVOICE-ID | `payments` | `invoice_id` | `invoices` | one-to-many | optional | DECLARED (FK) | yes |
| REL-PAYMENTS-PARTNER-ID | `payments` | `partner_id` | `partners` | many-to-one | optional | **INFERRED** | no |
| REL-DAILY-CLOSES-ORG-ID | `daily_closes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DAILY-CLOSES-BRANCH-ID | `daily_closes` | `branch_id` | `branches` | many-to-one | mandatory | **INFERRED** | yes |
| REL-RECEIPTS-ORG-ID | `receipts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-RECEIPTS-BRANCH-ID | `receipts` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CARD-ACCOUNTS-ORG-ID | `card_accounts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CARD-ACCOUNTS-BRANCH-ID | `card_accounts` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-BRANCH-CARD-ACCOUNTS-ORG-ID | `branch_card_accounts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-BRANCH-CARD-ACCOUNTS-BRANCH-ID | `branch_card_accounts` | `branch_id` | `branches` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-BRANCH-CARD-ACCOUNTS-CARD-ACCOUNT-ID | `branch_card_accounts` | `card_account_id` | `card_accounts` | many-to-one | optional | DECLARED (FK) | yes |
| REL-GATEWAY-PAYMENTS-ORG-ID | `gateway_payments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-GATEWAY-PAYMENTS-BRANCH-ID | `gateway_payments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-GATEWAY-PAYMENTS-INVOICE-ID | `gateway_payments` | `invoice_id` | `invoices` | many-to-one | mandatory | **INFERRED** | yes |
| REL-GATEWAY-PAYMENTS-PAYMENT-ID | `gateway_payments` | `payment_id` | `payments` | many-to-one | optional | **INFERRED** | no |
| REL-GATEWAY-REFUNDS-ORG-ID | `gateway_refunds` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-GATEWAY-REFUNDS-BRANCH-ID | `gateway_refunds` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-GATEWAY-REFUNDS-GATEWAY-PAYMENT-ID | `gateway_refunds` | `gateway_payment_id` | `gateway_payments` | many-to-one | mandatory | **INFERRED** | yes |
| REL-GATEWAY-REFUNDS-CREDIT-NOTE-ID | `gateway_refunds` | `credit_note_id` | `credit_notes` | many-to-one | optional | **INFERRED** | yes |
| REL-GATEWAY-REFUNDS-CREDIT-NOTE-REFUND-ID | `gateway_refunds` | `credit_note_refund_id` | `credit_note_refunds` | many-to-one | optional | **INFERRED** | no |
| REL-PAYMENT-TOKENS-ORG-ID | `payment_tokens` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PAYMENT-TOKENS-BRANCH-ID | `payment_tokens` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PAYMENT-TOKENS-CUSTOMER-ID | `payment_tokens` | `customer_id` | `customers` | many-to-one | mandatory | **INFERRED** | yes |
| REL-CHART-OF-ACCOUNTS-ORG-ID | `chart_of_accounts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CHART-OF-ACCOUNTS-BRANCH-ID | `chart_of_accounts` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ACCOUNT-GROUPS-ORG-ID | `account_groups` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ACCOUNT-GROUPS-BRANCH-ID | `account_groups` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ACCOUNT-JOURNALS-ORG-ID | `account_journals` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ACCOUNT-JOURNALS-BRANCH-ID | `account_journals` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-ACCOUNT-JOURNALS-DEFAULT-ACCOUNT-ID | `account_journals` | `default_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-ACCOUNT-JOURNALS-SUSPENSE-ACCOUNT-ID | `account_journals` | `suspense_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-ACCOUNT-JOURNALS-PROFIT-ACCOUNT-ID | `account_journals` | `profit_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-ACCOUNT-JOURNALS-LOSS-ACCOUNT-ID | `account_journals` | `loss_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-ORG-ID | `company_accounting_settings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-COMPANY-ACCOUNTING-SETTINGS-BRANCH-ID | `company_accounting_settings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-RECEIVABLE-INDIVIDUAL-ACCOUNT-ID | `company_accounting_settings` | `receivable_individual_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-RECEIVABLE-CORPORATE-ACCOUNT-ID | `company_accounting_settings` | `receivable_corporate_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-PAYABLE-ACCOUNT-ID | `company_accounting_settings` | `payable_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-INCOME-LABOUR-ACCOUNT-ID | `company_accounting_settings` | `income_labour_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-INCOME-PARTS-ACCOUNT-ID | `company_accounting_settings` | `income_parts_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-EXPENSE-ACCOUNT-ID | `company_accounting_settings` | `expense_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-DISCOUNT-ALLOWED-ACCOUNT-ID | `company_accounting_settings` | `discount_allowed_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-SUSPENSE-ACCOUNT-ID | `company_accounting_settings` | `suspense_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-OUTSTANDING-RECEIPTS-ACCOUNT-ID | `company_accounting_settings` | `outstanding_receipts_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-OUTSTANDING-PAYMENTS-ACCOUNT-ID | `company_accounting_settings` | `outstanding_payments_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-CASH-DIFFERENCE-ACCOUNT-ID | `company_accounting_settings` | `cash_difference_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-EXCHANGE-DIFFERENCE-ACCOUNT-ID | `company_accounting_settings` | `exchange_difference_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-OUTPUT-VAT-ACCOUNT-ID | `company_accounting_settings` | `output_vat_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-INPUT-VAT-ACCOUNT-ID | `company_accounting_settings` | `input_vat_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-CUSTOMER-REFUNDS-ACCOUNT-ID | `company_accounting_settings` | `customer_refunds_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-GOODS-RECEIVED-NOT-BILLED-ACCOUNT-ID | `company_accounting_settings` | `goods_received_not_billed_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-INVENTORY-ACCOUNT-ID | `company_accounting_settings` | `inventory_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-INSURANCE-CLAIMS-RECEIVABLE-ACCOUNT-ID | `company_accounting_settings` | `insurance_claims_receivable_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-INSURANCE-SETTLEMENTS-HELD-ACCOUNT-ID | `company_accounting_settings` | `insurance_settlements_held_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-SALARIES-PAYABLE-ACCOUNT-ID | `company_accounting_settings` | `salaries_payable_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-PAYROLL-DEDUCTIONS-ACCOUNT-ID | `company_accounting_settings` | `payroll_deductions_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-SALARIES-EXPENSE-ACCOUNT-ID | `company_accounting_settings` | `salaries_expense_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-CASH-ACCOUNT-ID | `company_accounting_settings` | `cash_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-BANK-ACCOUNT-ID | `company_accounting_settings` | `bank_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMPANY-ACCOUNTING-SETTINGS-MADA-CLEARING-ACCOUNT-ID | `company_accounting_settings` | `mada_clearing_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-JOURNAL-SEQUENCES-ORG-ID | `journal_sequences` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-JOURNAL-SEQUENCES-JOURNAL-ID | `journal_sequences` | `journal_id` | `account_journals` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-FISCAL-PERIODS-ORG-ID | `fiscal_periods` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FISCAL-PERIODS-BRANCH-ID | `fiscal_periods` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOURNAL-ENTRIES-ORG-ID | `journal_entries` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOURNAL-ENTRIES-BRANCH-ID | `journal_entries` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOURNAL-ENTRIES-JOURNAL-ID | `journal_entries` | `journal_id` | `account_journals` | many-to-one | optional | DECLARED (FK) | yes |
| REL-JOURNAL-ENTRIES-PARTNER-ID | `journal_entries` | `partner_id` | `partners` | many-to-one | optional | **INFERRED** | yes |
| REL-JOURNAL-LINES-ORG-ID | `journal_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOURNAL-LINES-BRANCH-ID | `journal_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOURNAL-LINES-JOURNAL-ENTRY-ID | `journal_lines` | `journal_entry_id` | `journal_entries` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOURNAL-LINES-ACCOUNT-ID | `journal_lines` | `account_id` | `chart_of_accounts` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOURNAL-LINES-PARTNER-ID | `journal_lines` | `partner_id` | `partners` | many-to-one | optional | **INFERRED** | no |
| REL-JOURNAL-LINES-TAX-ID | `journal_lines` | `tax_id` | `account_taxes` | many-to-one | optional | DECLARED (FK) | yes |
| REL-JOURNAL-LINES-PART-ID | `journal_lines` | `part_id` | `parts` | many-to-one | optional | **INFERRED** | no |
| REL-JOURNAL-ENTRY-PAYMENT-STATE-ORG-ID | `journal_entry_payment_state` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOURNAL-ENTRY-PAYMENT-STATE-BRANCH-ID | `journal_entry_payment_state` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOURNAL-LINE-RECONCILE-STATE-ORG-ID | `journal_line_reconcile_state` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOURNAL-LINE-RECONCILE-STATE-BRANCH-ID | `journal_line_reconcile_state` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PAYMENT-TERMS-ORG-ID | `payment_terms` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PAYMENT-TERMS-BRANCH-ID | `payment_terms` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PARTNERS-ORG-ID | `partners` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTNERS-BRANCH-ID | `partners` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PARTNERS-CUSTOMER-ID | `partners` | `customer_id` | `customers` | many-to-one | optional | DECLARED (FK) | yes |
| REL-PARTNERS-SUPPLIER-ID | `partners` | `supplier_id` | `suppliers` | many-to-one | optional | DECLARED (FK) | yes |
| REL-PARTNERS-RECEIVABLE-ACCOUNT-ID | `partners` | `receivable_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-PARTNERS-PAYMENT-TERM-ID | `partners` | `payment_term_id` | `payment_terms` | many-to-one | optional | DECLARED (FK) | no |
| REL-PARTNERS-PAYABLE-ACCOUNT-ID | `partners` | `payable_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-PARTNERS-SUPPLIER-PAYMENT-TERM-ID | `partners` | `supplier_payment_term_id` | `payment_terms` | many-to-one | optional | DECLARED (FK) | no |
| REL-YEAR-END-CLOSES-ORG-ID | `year_end_closes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-YEAR-END-CLOSES-BRANCH-ID | `year_end_closes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-YEAR-END-CLOSES-JOURNAL-ENTRY-ID | `year_end_closes` | `journal_entry_id` | `journal_entries` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ACCOUNT-TAXES-ORG-ID | `account_taxes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ACCOUNT-TAXES-BRANCH-ID | `account_taxes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ACCOUNT-TAXES-ACCOUNT-ID | `account_taxes` | `account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-ACCOUNT-TAXES-REFUND-ACCOUNT-ID | `account_taxes` | `refund_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-TAX-GRIDS-ORG-ID | `tax_grids` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TAX-GRIDS-BRANCH-ID | `tax_grids` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ACCOUNT-TAX-GRIDS-ORG-ID | `account_tax_grids` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ACCOUNT-TAX-GRIDS-BRANCH-ID | `account_tax_grids` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ACCOUNT-TAX-GRIDS-TAX-ID | `account_tax_grids` | `tax_id` | `account_taxes` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ACCOUNT-TAX-GRIDS-GRID-ID | `account_tax_grids` | `grid_id` | `tax_grids` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PAYMENT-METHOD-LINES-ORG-ID | `payment_method_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PAYMENT-METHOD-LINES-BRANCH-ID | `payment_method_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-PAYMENT-METHOD-LINES-JOURNAL-ID | `payment_method_lines` | `journal_id` | `account_journals` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PAYMENT-METHOD-LINES-PAYMENT-ACCOUNT-ID | `payment_method_lines` | `payment_account_id` | `chart_of_accounts` | many-to-one | optional | DECLARED (FK) | no |
| REL-ACCOUNT-PAYMENTS-ORG-ID | `account_payments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ACCOUNT-PAYMENTS-BRANCH-ID | `account_payments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ACCOUNT-PAYMENTS-PARTNER-ID | `account_payments` | `partner_id` | `partners` | many-to-one | optional | DECLARED (FK) | yes |
| REL-ACCOUNT-PAYMENTS-JOURNAL-ID | `account_payments` | `journal_id` | `account_journals` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ACCOUNT-PAYMENTS-PAYMENT-METHOD-LINE-ID | `account_payments` | `payment_method_line_id` | `payment_method_lines` | many-to-one | optional | DECLARED (FK) | no |
| REL-ACCOUNT-PAYMENTS-MOVE-ID | `account_payments` | `move_id` | `journal_entries` | many-to-one | optional | DECLARED (FK) | yes |
| REL-ACCOUNT-PAYMENTS-REVERSAL-MOVE-ID | `account_payments` | `reversal_move_id` | `journal_entries` | many-to-one | optional | DECLARED (FK) | no |
| REL-JOURNAL-LINE-PARTIAL-RECONCILES-ORG-ID | `journal_line_partial_reconciles` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOURNAL-LINE-PARTIAL-RECONCILES-BRANCH-ID | `journal_line_partial_reconciles` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOURNAL-LINE-PARTIAL-RECONCILES-DEBIT-LINE-ID | `journal_line_partial_reconciles` | `debit_line_id` | `journal_lines` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOURNAL-LINE-PARTIAL-RECONCILES-CREDIT-LINE-ID | `journal_line_partial_reconciles` | `credit_line_id` | `journal_lines` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ODOO-EXTERNAL-IDS-ORG-ID | `odoo_external_ids` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ODOO-EXTERNAL-IDS-BRANCH-ID | `odoo_external_ids` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-BUDGETS-ORG-ID | `budgets` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-BUDGETS-BRANCH-ID | `budgets` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-BUDGETS-ACCOUNT-ID | `budgets` | `account_id` | `chart_of_accounts` | many-to-one | mandatory | **INFERRED** | no |
| REL-EXPENSES-ORG-ID | `expenses` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-EXPENSES-BRANCH-ID | `expenses` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-BANK-STATEMENTS-ORG-ID | `bank_statements` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-BANK-STATEMENTS-BRANCH-ID | `bank_statements` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-BANK-STATEMENTS-MATCHED-RECEIPT-ID | `bank_statements` | `matched_receipt_id` | `receipts` | many-to-one | optional | DECLARED (FK) | no |
| REL-BANK-STATEMENTS-MATCHED-ACCOUNT-PAYMENT-ID | `bank_statements` | `matched_account_payment_id` | `account_payments` | many-to-one | optional | DECLARED (FK) | yes |
| REL-BANK-STATEMENTS-MATCHED-JOURNAL-ENTRY-ID | `bank_statements` | `matched_journal_entry_id` | `journal_entries` | many-to-one | optional | DECLARED (FK) | yes |
| REL-SAVED-REPORTS-ORG-ID | `saved_reports` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SAVED-REPORTS-BRANCH-ID | `saved_reports` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-LOAN-CONTRACTS-ORG-ID | `loan_contracts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LOAN-CONTRACTS-BRANCH-ID | `loan_contracts` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-LOAN-CONTRACTS-CUSTOMER-ID | `loan_contracts` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-LOAN-REPAYMENTS-ORG-ID | `loan_repayments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LOAN-REPAYMENTS-BRANCH-ID | `loan_repayments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-LOAN-REPAYMENTS-LOAN-CONTRACT-ID | `loan_repayments` | `loan_contract_id` | `loan_contracts` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-EQUIPMENT-WARRANTIES-ORG-ID | `equipment_warranties` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-EQUIPMENT-WARRANTIES-BRANCH-ID | `equipment_warranties` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-CONTRACTS-ORG-ID | `contracts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CONTRACTS-BRANCH-ID | `contracts` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-CONTRACTS-CUSTOMER-ID | `contracts` | `customer_id` | `customers` | many-to-one | optional | DECLARED (FK) | no |
| REL-CONTRACTS-SUPPLIER-ID | `contracts` | `supplier_id` | `suppliers` | many-to-one | optional | DECLARED (FK) | no |
| REL-BANK-ACCOUNTS-ORG-ID | `bank_accounts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-BANK-ACCOUNTS-BRANCH-ID | `bank_accounts` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PARTS-ORG-ID | `parts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-BRANCH-ID | `parts` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-INVENTORY-MOVEMENTS-ORG-ID | `inventory_movements` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INVENTORY-MOVEMENTS-BRANCH-ID | `inventory_movements` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INVENTORY-MOVEMENTS-PART-ID | `inventory_movements` | `part_id` | `parts` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INVENTORY-MOVEMENTS-STOCK-BRANCH-ID | `inventory_movements` | `stock_branch_id` | `branches` | many-to-one | optional | DECLARED (FK) | no |
| REL-PART-BRANCH-STOCK-ORG-ID | `part_branch_stock` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PART-BRANCH-STOCK-PART-ID | `part_branch_stock` | `part_id` | `parts` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-PART-BRANCH-STOCK-BRANCH-ID | `part_branch_stock` | `branch_id` | `branches` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REORDER-RULES-ORG-ID | `reorder_rules` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REORDER-RULES-BRANCH-ID | `reorder_rules` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-REORDER-RULES-PART-ID | `reorder_rules` | `part_id` | `parts` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WAREHOUSE-ZONES-ORG-ID | `warehouse_zones` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WAREHOUSE-ZONES-BRANCH-ID | `warehouse_zones` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-PARTS-CATALOG-LOOKUPS-ORG-ID | `parts_catalog_lookups` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-CATALOG-LOOKUPS-BRANCH-ID | `parts_catalog_lookups` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-PARTS-CATALOG-LOOKUPS-VEHICLE-ID | `parts_catalog_lookups` | `vehicle_id` | `vehicles` | many-to-one | optional | DECLARED (FK) | yes |
| REL-PART-CATALOG-REFERENCES-ORG-ID | `part_catalog_references` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PART-CATALOG-REFERENCES-BRANCH-ID | `part_catalog_references` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PART-CATALOG-REFERENCES-PART-ID | `part_catalog_references` | `part_id` | `parts` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CUSTOMER-PART-WARRANTIES-ORG-ID | `customer_part_warranties` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CUSTOMER-PART-WARRANTIES-BRANCH-ID | `customer_part_warranties` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-CUSTOMER-PART-WARRANTIES-JOB-CARD-ID | `customer_part_warranties` | `job_card_id` | `job_cards` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CUSTOMER-PART-WARRANTIES-VEHICLE-ID | `customer_part_warranties` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | yes |
| REL-CUSTOMER-PART-WARRANTIES-CUSTOMER-ID | `customer_part_warranties` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-CUSTOMER-PART-WARRANTIES-INVOICE-LINE-ID | `customer_part_warranties` | `invoice_line_id` | `invoice_lines` | many-to-one | optional | DECLARED (FK) | no |
| REL-CUSTOMER-PART-WARRANTIES-PART-ID | `customer_part_warranties` | `part_id` | `parts` | many-to-one | optional | **INFERRED** | no |
| REL-CUSTOMER-PART-WARRANTIES-SUPPLIER-ID | `customer_part_warranties` | `supplier_id` | `suppliers` | many-to-one | optional | **INFERRED** | no |
| REL-PART-WARRANTY-CLAIMS-ORG-ID | `part_warranty_claims` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PART-WARRANTY-CLAIMS-BRANCH-ID | `part_warranty_claims` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-PART-WARRANTY-CLAIMS-PART-WARRANTY-ID | `part_warranty_claims` | `part_warranty_id` | `customer_part_warranties` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PART-WARRANTY-CLAIMS-SUPPLIER-ID | `part_warranty_claims` | `supplier_id` | `suppliers` | many-to-one | optional | DECLARED (FK) | no |
| REL-SUPPLIERS-ORG-ID | `suppliers` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SUPPLIERS-BRANCH-ID | `suppliers` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-REQUISITIONS-ORG-ID | `requisitions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REQUISITIONS-BRANCH-ID | `requisitions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-REQUISITION-LINES-ORG-ID | `requisition_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REQUISITION-LINES-BRANCH-ID | `requisition_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-REQUISITION-LINES-REQUISITION-ID | `requisition_lines` | `requisition_id` | `requisitions` | one-to-many | mandatory | DECLARED (FK) | yes |
| REL-PURCHASE-ORDERS-ORG-ID | `purchase_orders` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PURCHASE-ORDERS-BRANCH-ID | `purchase_orders` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-PURCHASE-ORDERS-SUPPLIER-ID | `purchase_orders` | `supplier_id` | `suppliers` | many-to-one | optional | **INFERRED** | no |
| REL-PURCHASE-ORDERS-REQUISITION-ID | `purchase_orders` | `requisition_id` | `requisitions` | many-to-one | optional | **INFERRED** | no |
| REL-PURCHASE-ORDER-LINES-ORG-ID | `purchase_order_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PURCHASE-ORDER-LINES-BRANCH-ID | `purchase_order_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PURCHASE-ORDER-LINES-PURCHASE-ORDER-ID | `purchase_order_lines` | `purchase_order_id` | `purchase_orders` | one-to-many | mandatory | DECLARED (FK) | yes |
| REL-SUPPLIER-BILLS-ORG-ID | `supplier_bills` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SUPPLIER-BILLS-BRANCH-ID | `supplier_bills` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-SUPPLIER-BILLS-SUPPLIER-ID | `supplier_bills` | `supplier_id` | `suppliers` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-SUPPLIER-BILLS-PURCHASE-ORDER-ID | `supplier_bills` | `purchase_order_id` | `purchase_orders` | many-to-one | optional | DECLARED (FK) | yes |
| REL-SUPPLIER-BILL-PAYMENTS-ORG-ID | `supplier_bill_payments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SUPPLIER-BILL-PAYMENTS-BRANCH-ID | `supplier_bill_payments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-SUPPLIER-BILL-PAYMENTS-SUPPLIER-BILL-ID | `supplier_bill_payments` | `supplier_bill_id` | `supplier_bills` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-REQUESTS-ORG-ID | `parts_requests` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-REQUESTS-BRANCH-ID | `parts_requests` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PARTS-REQUESTS-JOB-CARD-ID | `parts_requests` | `job_card_id` | `job_cards` | many-to-one | mandatory | **INFERRED** | yes |
| REL-PARTS-LINE-PRICES-ORG-ID | `parts_line_prices` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-LINE-PRICES-BRANCH-ID | `parts_line_prices` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PARTS-LINE-PRICES-PARTS-REQUEST-ID | `parts_line_prices` | `parts_request_id` | `parts_requests` | many-to-one | mandatory | **INFERRED** | yes |
| REL-PARTS-LINE-PRICES-JOB-PART-REQUEST-ID | `parts_line_prices` | `job_part_request_id` | `job_part_requests` | many-to-one | mandatory | **INFERRED** | yes |
| REL-RFQS-ORG-ID | `rfqs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-RFQS-BRANCH-ID | `rfqs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-RFQS-PARTS-REQUEST-ID | `rfqs` | `parts_request_id` | `parts_requests` | many-to-one | mandatory | **INFERRED** | no |
| REL-RFQS-JOB-PART-REQUEST-ID | `rfqs` | `job_part_request_id` | `job_part_requests` | many-to-one | mandatory | **INFERRED** | yes |
| REL-RFQ-SUPPLIERS-ORG-ID | `rfq_suppliers` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-RFQ-SUPPLIERS-BRANCH-ID | `rfq_suppliers` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-RFQ-SUPPLIERS-RFQ-ID | `rfq_suppliers` | `rfq_id` | `rfqs` | many-to-one | mandatory | **INFERRED** | yes |
| REL-RFQ-SUPPLIERS-SUPPLIER-ID | `rfq_suppliers` | `supplier_id` | `suppliers` | many-to-one | mandatory | **INFERRED** | yes |
| REL-SUPPLIER-QUOTES-ORG-ID | `supplier_quotes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SUPPLIER-QUOTES-BRANCH-ID | `supplier_quotes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-SUPPLIER-QUOTES-RFQ-ID | `supplier_quotes` | `rfq_id` | `rfqs` | many-to-one | mandatory | **INFERRED** | yes |
| REL-SUPPLIER-QUOTES-SUPPLIER-ID | `supplier_quotes` | `supplier_id` | `suppliers` | many-to-one | mandatory | **INFERRED** | yes |
| REL-PARTS-CUSTOMER-APPROVALS-ORG-ID | `parts_customer_approvals` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-CUSTOMER-APPROVALS-BRANCH-ID | `parts_customer_approvals` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PARTS-CUSTOMER-APPROVALS-PARTS-REQUEST-ID | `parts_customer_approvals` | `parts_request_id` | `parts_requests` | many-to-one | mandatory | **INFERRED** | yes |
| REL-PARTS-CUSTOMER-APPROVALS-USER-ID | `parts_customer_approvals` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | no |
| REL-GOODS-RECEIPTS-ORG-ID | `goods_receipts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-GOODS-RECEIPTS-BRANCH-ID | `goods_receipts` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-GOODS-RECEIPTS-PURCHASE-ORDER-ID | `goods_receipts` | `purchase_order_id` | `purchase_orders` | many-to-one | mandatory | **INFERRED** | yes |
| REL-GOODS-RECEIPTS-SUPPLIER-ID | `goods_receipts` | `supplier_id` | `suppliers` | many-to-one | optional | **INFERRED** | no |
| REL-GOODS-RECEIPT-LINES-ORG-ID | `goods_receipt_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-GOODS-RECEIPT-LINES-BRANCH-ID | `goods_receipt_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-GOODS-RECEIPT-LINES-GOODS-RECEIPT-ID | `goods_receipt_lines` | `goods_receipt_id` | `goods_receipts` | many-to-one | mandatory | **INFERRED** | yes |
| REL-GOODS-RECEIPT-LINES-PURCHASE-ORDER-LINE-ID | `goods_receipt_lines` | `purchase_order_line_id` | `purchase_order_lines` | many-to-one | mandatory | **INFERRED** | yes |
| REL-GOODS-RECEIPT-LINES-JOB-PART-REQUEST-ID | `goods_receipt_lines` | `job_part_request_id` | `job_part_requests` | many-to-one | optional | **INFERRED** | no |
| REL-GOODS-RECEIPT-LINES-PART-ID | `goods_receipt_lines` | `part_id` | `parts` | many-to-one | optional | **INFERRED** | no |
| REL-SUPPLIER-INVOICE-LINES-ORG-ID | `supplier_invoice_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SUPPLIER-INVOICE-LINES-BRANCH-ID | `supplier_invoice_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-SUPPLIER-INVOICE-LINES-SUPPLIER-BILL-ID | `supplier_invoice_lines` | `supplier_bill_id` | `supplier_bills` | many-to-one | mandatory | **INFERRED** | yes |
| REL-SUPPLIER-INVOICE-LINES-PURCHASE-ORDER-LINE-ID | `supplier_invoice_lines` | `purchase_order_line_id` | `purchase_order_lines` | many-to-one | mandatory | **INFERRED** | yes |
| REL-SUPPLIER-RETURNS-ORG-ID | `supplier_returns` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SUPPLIER-RETURNS-BRANCH-ID | `supplier_returns` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-SUPPLIER-RETURNS-SUPPLIER-ID | `supplier_returns` | `supplier_id` | `suppliers` | many-to-one | optional | **INFERRED** | no |
| REL-SUPPLIER-RETURNS-GOODS-RECEIPT-LINE-ID | `supplier_returns` | `goods_receipt_line_id` | `goods_receipt_lines` | many-to-one | optional | **INFERRED** | no |
| REL-SUPPLIER-RETURNS-JOB-PART-REQUEST-ID | `supplier_returns` | `job_part_request_id` | `job_part_requests` | many-to-one | optional | **INFERRED** | no |
| REL-SUPPLIER-CREDIT-NOTES-EXPECTED-ORG-ID | `supplier_credit_notes_expected` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SUPPLIER-CREDIT-NOTES-EXPECTED-BRANCH-ID | `supplier_credit_notes_expected` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-SUPPLIER-CREDIT-NOTES-EXPECTED-SUPPLIER-RETURN-ID | `supplier_credit_notes_expected` | `supplier_return_id` | `supplier_returns` | many-to-one | mandatory | **INFERRED** | yes |
| REL-SUPPLIER-CREDIT-NOTES-EXPECTED-SUPPLIER-ID | `supplier_credit_notes_expected` | `supplier_id` | `suppliers` | many-to-one | optional | **INFERRED** | no |
| REL-PARTS-NETWORK-MEMBERS-ORG-ID | `parts_network_members` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-MEMBERS-BRANCH-ID | `parts_network_members` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-PARTS-NETWORK-MEMBERS-SUPPLIER-ID | `parts_network_members` | `supplier_id` | `suppliers` | many-to-one | optional | DECLARED (FK) | no |
| REL-PARTS-NETWORK-REQUESTS-ORG-ID | `parts_network_requests` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-REQUESTS-BRANCH-ID | `parts_network_requests` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-PARTS-NETWORK-QUOTATIONS-ORG-ID | `parts_network_quotations` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-QUOTATIONS-BRANCH-ID | `parts_network_quotations` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PARTS-NETWORK-QUOTATIONS-REQUEST-ID | `parts_network_quotations` | `request_id` | `parts_network_requests` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-ORDERS-ORG-ID | `parts_network_orders` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-ORDERS-BRANCH-ID | `parts_network_orders` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-PARTS-NETWORK-ORDERS-REQUEST-ID | `parts_network_orders` | `request_id` | `parts_network_requests` | many-to-one | optional | DECLARED (FK) | no |
| REL-PARTS-NETWORK-ORDERS-QUOTATION-ID | `parts_network_orders` | `quotation_id` | `parts_network_quotations` | many-to-one | optional | DECLARED (FK) | no |
| REL-PARTS-NETWORK-REQUEST-LINES-ORG-ID | `parts_network_request_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-REQUEST-LINES-BRANCH-ID | `parts_network_request_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PARTS-NETWORK-REQUEST-LINES-REQUEST-ID | `parts_network_request_lines` | `request_id` | `parts_network_requests` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-QUOTATION-LINES-ORG-ID | `parts_network_quotation_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-QUOTATION-LINES-BRANCH-ID | `parts_network_quotation_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PARTS-NETWORK-QUOTATION-LINES-QUOTATION-ID | `parts_network_quotation_lines` | `quotation_id` | `parts_network_quotations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-QUOTATION-LINES-REQUEST-LINE-ID | `parts_network_quotation_lines` | `request_line_id` | `parts_network_request_lines` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-ORDER-LINES-ORG-ID | `parts_network_order_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-ORDER-LINES-BRANCH-ID | `parts_network_order_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PARTS-NETWORK-ORDER-LINES-ORDER-ID | `parts_network_order_lines` | `order_id` | `parts_network_orders` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PARTS-NETWORK-ORDER-LINES-REQUEST-LINE-ID | `parts_network_order_lines` | `request_line_id` | `parts_network_request_lines` | many-to-one | optional | DECLARED (FK) | yes |
| REL-TECHNICIANS-ORG-ID | `technicians` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TECHNICIANS-BRANCH-ID | `technicians` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-TECHNICIANS-USER-ID | `technicians` | `user_id` | `users` | many-to-one | optional | DECLARED (FK) | no |
| REL-EMPLOYEES-ORG-ID | `employees` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-EMPLOYEES-BRANCH-ID | `employees` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-EMPLOYEES-DEPARTMENT-ID | `employees` | `department_id` | `departments` | many-to-one | optional | **INFERRED** | no |
| REL-EMPLOYEES-USER-ID | `employees` | `user_id` | `users` | many-to-one | optional | **INFERRED** | yes |
| REL-PAYROLL-RUNS-ORG-ID | `payroll_runs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PAYROLL-RUNS-BRANCH-ID | `payroll_runs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-PAYROLL-LINES-ORG-ID | `payroll_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PAYROLL-LINES-BRANCH-ID | `payroll_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PAYROLL-LINES-PAYROLL-RUN-ID | `payroll_lines` | `payroll_run_id` | `payroll_runs` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PAYROLL-LINES-EMPLOYEE-ID | `payroll_lines` | `employee_id` | `employees` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-TIMESHEETS-ORG-ID | `timesheets` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TIMESHEETS-BRANCH-ID | `timesheets` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-TIMESHEETS-EMPLOYEE-ID | `timesheets` | `employee_id` | `employees` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LEAVE-REQUESTS-ORG-ID | `leave_requests` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LEAVE-REQUESTS-BRANCH-ID | `leave_requests` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-LEAVE-REQUESTS-EMPLOYEE-ID | `leave_requests` | `employee_id` | `employees` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LEAVE-REQUESTS-APPROVER-ID | `leave_requests` | `approver_id` | `users` | many-to-one | optional | DECLARED (FK) | no |
| REL-TRAINING-COURSES-ORG-ID | `training_courses` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TRAINING-COURSES-BRANCH-ID | `training_courses` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-TRAINING-ENROLMENTS-ORG-ID | `training_enrolments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TRAINING-ENROLMENTS-BRANCH-ID | `training_enrolments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-TRAINING-ENROLMENTS-EMPLOYEE-ID | `training_enrolments` | `employee_id` | `employees` | many-to-one | mandatory | **INFERRED** | yes |
| REL-TIME-CLOCK-ENTRIES-ORG-ID | `time_clock_entries` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TIME-CLOCK-ENTRIES-BRANCH-ID | `time_clock_entries` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-TIME-CLOCK-ENTRIES-TECHNICIAN-ID | `time_clock_entries` | `technician_id` | `technicians` | many-to-one | mandatory | **INFERRED** | yes |
| REL-TIME-CLOCK-ENTRIES-USER-ID | `time_clock_entries` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | yes |
| REL-TIME-CLOCK-POLICIES-ORG-ID | `time_clock_policies` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TIME-CLOCK-POLICIES-BRANCH-ID | `time_clock_policies` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-TECHNICIAN-PROFILES-ORG-ID | `technician_profiles` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TECHNICIAN-PROFILES-BRANCH-ID | `technician_profiles` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-TECHNICIAN-PROFILES-TECHNICIAN-ID | `technician_profiles` | `technician_id` | `technicians` | many-to-one | mandatory | **INFERRED** | yes |
| REL-TECHNICIAN-PROFILES-USER-ID | `technician_profiles` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | yes |
| REL-STAFF-SCHEDULES-ORG-ID | `staff_schedules` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-STAFF-SCHEDULES-BRANCH-ID | `staff_schedules` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-STAFF-SCHEDULES-EMPLOYEE-ID | `staff_schedules` | `employee_id` | `employees` | many-to-one | mandatory | **INFERRED** | yes |
| REL-STAFF-SCHEDULES-ROTATION-ASSIGNMENT-ID | `staff_schedules` | `rotation_assignment_id` | `rotation_assignments` | many-to-one | optional | DECLARED (FK) | yes |
| REL-STAFF-SCHEDULES-SHIFT-TEMPLATE-ID | `staff_schedules` | `shift_template_id` | `shift_templates` | many-to-one | optional | DECLARED (FK) | no |
| REL-PERFORMANCE-CRITERIA-ORG-ID | `performance_criteria` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PERFORMANCE-CRITERIA-BRANCH-ID | `performance_criteria` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PERFORMANCE-REVIEWS-ORG-ID | `performance_reviews` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PERFORMANCE-REVIEWS-BRANCH-ID | `performance_reviews` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-PERFORMANCE-REVIEWS-EMPLOYEE-ID | `performance_reviews` | `employee_id` | `employees` | many-to-one | mandatory | **INFERRED** | yes |
| REL-COMMISSION-RULES-ORG-ID | `commission_rules` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-COMMISSION-RULES-BRANCH-ID | `commission_rules` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-COMMISSION-RULES-CANNED-JOB-ID | `commission_rules` | `canned_job_id` | `canned_jobs` | many-to-one | optional | DECLARED (FK) | yes |
| REL-COMMISSION-RULES-EMPLOYEE-ID | `commission_rules` | `employee_id` | `employees` | many-to-one | optional | DECLARED (FK) | yes |
| REL-COMMISSION-LINES-ORG-ID | `commission_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-COMMISSION-LINES-BRANCH-ID | `commission_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-COMMISSION-LINES-COMMISSION-RULE-ID | `commission_lines` | `commission_rule_id` | `commission_rules` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-COMMISSION-LINES-INVOICE-ID | `commission_lines` | `invoice_id` | `invoices` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-COMMISSION-LINES-CREDIT-NOTE-ID | `commission_lines` | `credit_note_id` | `credit_notes` | many-to-one | optional | DECLARED (FK) | no |
| REL-COMMISSION-LINES-EMPLOYEE-ID | `commission_lines` | `employee_id` | `employees` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-EMPLOYEE-COST-PROFILES-ORG-ID | `employee_cost_profiles` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-EMPLOYEE-COST-PROFILES-BRANCH-ID | `employee_cost_profiles` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-EMPLOYEE-COST-PROFILES-EMPLOYEE-ID | `employee_cost_profiles` | `employee_id` | `employees` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-EMPLOYEE-COST-LINES-ORG-ID | `employee_cost_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-EMPLOYEE-COST-LINES-BRANCH-ID | `employee_cost_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-EMPLOYEE-COST-LINES-EMPLOYEE-ID | `employee_cost_lines` | `employee_id` | `employees` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SHIFT-TEMPLATES-ORG-ID | `shift_templates` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-SHIFT-TEMPLATES-BRANCH-ID | `shift_templates` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ROTATION-PATTERNS-ORG-ID | `rotation_patterns` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ROTATION-PATTERNS-BRANCH-ID | `rotation_patterns` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-ROTATION-PATTERN-DAYS-ORG-ID | `rotation_pattern_days` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ROTATION-PATTERN-DAYS-BRANCH-ID | `rotation_pattern_days` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ROTATION-PATTERN-DAYS-PATTERN-ID | `rotation_pattern_days` | `pattern_id` | `rotation_patterns` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ROTATION-PATTERN-DAYS-SHIFT-TEMPLATE-ID | `rotation_pattern_days` | `shift_template_id` | `shift_templates` | many-to-one | optional | DECLARED (FK) | no |
| REL-ROTATION-ASSIGNMENTS-ORG-ID | `rotation_assignments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ROTATION-ASSIGNMENTS-BRANCH-ID | `rotation_assignments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ROTATION-ASSIGNMENTS-PATTERN-ID | `rotation_assignments` | `pattern_id` | `rotation_patterns` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ROTATION-ASSIGNMENTS-EMPLOYEE-ID | `rotation_assignments` | `employee_id` | `employees` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-CERTIFICATE-TYPES-ORG-ID | `certificate_types` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CERTIFICATE-TYPES-BRANCH-ID | `certificate_types` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-EMPLOYEE-CERTIFICATES-ORG-ID | `employee_certificates` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-EMPLOYEE-CERTIFICATES-BRANCH-ID | `employee_certificates` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-EMPLOYEE-CERTIFICATES-EMPLOYEE-ID | `employee_certificates` | `employee_id` | `employees` | many-to-one | mandatory | **INFERRED** | yes |
| REL-EMPLOYEE-CERTIFICATES-CERTIFICATE-TYPE-ID | `employee_certificates` | `certificate_type_id` | `certificate_types` | many-to-one | mandatory | **INFERRED** | yes |
| REL-EMPLOYEE-CERTIFICATES-TRAINING-ENROLMENT-ID | `employee_certificates` | `training_enrolment_id` | `training_enrolments` | many-to-one | optional | **INFERRED** | yes |
| REL-EMPLOYEE-CERTIFICATES-DOCUMENT-ID | `employee_certificates` | `document_id` | `documents` | many-to-one | optional | **INFERRED** | no |
| REL-TRAINING-SESSIONS-ORG-ID | `training_sessions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TRAINING-SESSIONS-BRANCH-ID | `training_sessions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-LEADS-ORG-ID | `leads` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LEADS-BRANCH-ID | `leads` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-OPPORTUNITIES-ORG-ID | `opportunities` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-OPPORTUNITIES-BRANCH-ID | `opportunities` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CAMPAIGNS-ORG-ID | `campaigns` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CAMPAIGNS-BRANCH-ID | `campaigns` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CAMPAIGN-MESSAGES-ORG-ID | `campaign_messages` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CAMPAIGN-MESSAGES-BRANCH-ID | `campaign_messages` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CAMPAIGN-MESSAGES-CAMPAIGN-ID | `campaign_messages` | `campaign_id` | `campaigns` | many-to-one | optional | DECLARED (FK) | yes |
| REL-CAMPAIGN-MESSAGES-CUSTOMER-ID | `campaign_messages` | `customer_id` | `customers` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CAMPAIGN-MESSAGES-APPOINTMENT-ID | `campaign_messages` | `appointment_id` | `appointments` | many-to-one | optional | DECLARED (FK) | yes |
| REL-CAMPAIGN-SETTINGS-ORG-ID | `campaign_settings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CAMPAIGN-SETTINGS-BRANCH-ID | `campaign_settings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-SEGMENTS-ORG-ID | `segments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-SEGMENTS-BRANCH-ID | `segments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CRM-TASKS-ORG-ID | `crm_tasks` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CRM-TASKS-BRANCH-ID | `crm_tasks` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CRM-TASKS-FEEDBACK-ID | `crm_tasks` | `feedback_id` | `customer_feedback` | many-to-one | optional | DECLARED (FK) | yes |
| REL-PUBLIC-LEADS-ORG-ID | `public_leads` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PUBLIC-LEADS-BRANCH-ID | `public_leads` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CUSTOMER-FEEDBACK-ORG-ID | `customer_feedback` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CUSTOMER-FEEDBACK-BRANCH-ID | `customer_feedback` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-CUSTOMER-FEEDBACK-JOB-CARD-ID | `customer_feedback` | `job_card_id` | `job_cards` | many-to-one | optional | **INFERRED** | yes |
| REL-CUSTOMER-FEEDBACK-CUSTOMER-ID | `customer_feedback` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-SALES-TARGETS-ORG-ID | `sales_targets` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SALES-TARGETS-BRANCH-ID | `sales_targets` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-SALES-PLAYBOOK-ENTRIES-ORG-ID | `sales_playbook_entries` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SALES-PLAYBOOK-ENTRIES-BRANCH-ID | `sales_playbook_entries` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CALL-LOGS-ORG-ID | `call_logs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CALL-LOGS-BRANCH-ID | `call_logs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-CALL-LOGS-CUSTOMER-ID | `call_logs` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | yes |
| REL-CALL-LOGS-VEHICLE-ID | `call_logs` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-CALL-LOGS-APPOINTMENT-ID | `call_logs` | `appointment_id` | `appointments` | many-to-one | optional | **INFERRED** | no |
| REL-CALL-LOGS-JOB-CARD-ID | `call_logs` | `job_card_id` | `job_cards` | many-to-one | optional | **INFERRED** | no |
| REL-CALL-LOGS-AGENT-ID | `call_logs` | `agent_id` | `ai_agents` | many-to-one | mandatory | **INFERRED** | yes |
| REL-MARKETING-CONSENT-RECORDS-ORG-ID | `marketing_consent_records` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-MARKETING-CONSENT-RECORDS-BRANCH-ID | `marketing_consent_records` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-MARKETING-CONSENT-RECORDS-CUSTOMER-ID | `marketing_consent_records` | `customer_id` | `customers` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LOYALTY-SETTINGS-ORG-ID | `loyalty_settings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LOYALTY-SETTINGS-BRANCH-ID | `loyalty_settings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-LOYALTY-TIERS-ORG-ID | `loyalty_tiers` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LOYALTY-TIERS-BRANCH-ID | `loyalty_tiers` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-LOYALTY-ENTRIES-ORG-ID | `loyalty_entries` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LOYALTY-ENTRIES-BRANCH-ID | `loyalty_entries` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-LOYALTY-ENTRIES-CUSTOMER-ID | `loyalty_entries` | `customer_id` | `customers` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-LOYALTY-ENTRIES-INVOICE-ID | `loyalty_entries` | `invoice_id` | `invoices` | many-to-one | optional | **INFERRED** | no |
| REL-REFERRAL-CODES-ORG-ID | `referral_codes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REFERRAL-CODES-BRANCH-ID | `referral_codes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-REFERRAL-CODES-CUSTOMER-ID | `referral_codes` | `customer_id` | `customers` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-REFERRALS-ORG-ID | `referrals` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REFERRALS-BRANCH-ID | `referrals` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-REFERRALS-REFERRAL-CODE-ID | `referrals` | `referral_code_id` | `referral_codes` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-REFERRALS-REFERRER-CUSTOMER-ID | `referrals` | `referrer_customer_id` | `customers` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-REFERRALS-REFERRED-CUSTOMER-ID | `referrals` | `referred_customer_id` | `customers` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-REFERRALS-REWARD-ENTRY-ID | `referrals` | `reward_entry_id` | `loyalty_entries` | many-to-one | optional | DECLARED (FK) | no |
| REL-MARKETING-AUTOMATION-RULES-ORG-ID | `marketing_automation_rules` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-MARKETING-AUTOMATION-RULES-BRANCH-ID | `marketing_automation_rules` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-MARKETING-AUTOMATION-RUNS-ORG-ID | `marketing_automation_runs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-MARKETING-AUTOMATION-RUNS-BRANCH-ID | `marketing_automation_runs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-MARKETING-AUTOMATION-RUNS-RULE-ID | `marketing_automation_runs` | `rule_id` | `marketing_automation_rules` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DISCOUNT-CODES-ORG-ID | `discount_codes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DISCOUNT-CODES-BRANCH-ID | `discount_codes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DISCOUNT-CODE-REDEMPTIONS-ORG-ID | `discount_code_redemptions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DISCOUNT-CODE-REDEMPTIONS-BRANCH-ID | `discount_code_redemptions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DISCOUNT-CODE-REDEMPTIONS-DISCOUNT-CODE-ID | `discount_code_redemptions` | `discount_code_id` | `discount_codes` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DISCOUNT-CODE-REDEMPTIONS-CUSTOMER-ID | `discount_code_redemptions` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | yes |
| REL-DISCOUNT-CODE-REDEMPTIONS-ESTIMATE-ID | `discount_code_redemptions` | `estimate_id` | `estimates` | many-to-one | optional | **INFERRED** | yes |
| REL-DISCOUNT-CODE-REDEMPTIONS-INVOICE-ID | `discount_code_redemptions` | `invoice_id` | `invoices` | many-to-one | optional | **INFERRED** | yes |
| REL-NOTIFICATIONS-ORG-ID | `notifications` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-NOTIFICATIONS-BRANCH-ID | `notifications` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-DEVICE-TOKENS-ORG-ID | `device_tokens` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DEVICE-TOKENS-BRANCH-ID | `device_tokens` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DEVICE-TOKENS-USER-ID | `device_tokens` | `user_id` | `users` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-NOTIFICATION-PREFERENCES-ORG-ID | `notification_preferences` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-NOTIFICATION-PREFERENCES-BRANCH-ID | `notification_preferences` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-NOTIFICATION-PREFERENCES-USER-ID | `notification_preferences` | `user_id` | `users` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PORTAL-CONTACT-PREFS-ORG-ID | `portal_contact_prefs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PORTAL-CONTACT-PREFS-BRANCH-ID | `portal_contact_prefs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PORTAL-CONTACT-PREFS-USER-ID | `portal_contact_prefs` | `user_id` | `users` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PORTAL-MESSAGES-ORG-ID | `portal_messages` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PORTAL-MESSAGES-BRANCH-ID | `portal_messages` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PORTAL-MESSAGES-CUSTOMER-ID | `portal_messages` | `customer_id` | `customers` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PORTAL-MESSAGES-FEEDBACK-ID | `portal_messages` | `feedback_id` | `customer_feedback` | many-to-one | optional | DECLARED (FK) | yes |
| REL-PORTAL-MESSAGES-JOB-CARD-ID | `portal_messages` | `job_card_id` | `job_cards` | many-to-one | optional | DECLARED (FK) | no |
| REL-MESSAGE-DELIVERIES-CAMPAIGN-ID | `message_deliveries` | `campaign_id` | `campaigns` | many-to-one | optional | **INFERRED** | no |
| REL-CUSTOMER-NOTIFICATIONS-ORG-ID | `customer_notifications` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CUSTOMER-NOTIFICATIONS-BRANCH-ID | `customer_notifications` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CUSTOMER-NOTIFICATIONS-CUSTOMER-ID | `customer_notifications` | `customer_id` | `customers` | many-to-one | mandatory | **INFERRED** | yes |
| REL-CUSTOMER-NOTIFICATION-PREFERENCES-ORG-ID | `customer_notification_preferences` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CUSTOMER-NOTIFICATION-PREFERENCES-BRANCH-ID | `customer_notification_preferences` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CUSTOMER-NOTIFICATION-PREFERENCES-CUSTOMER-ID | `customer_notification_preferences` | `customer_id` | `customers` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CHAT-THREADS-ORG-ID | `chat_threads` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CHAT-THREADS-BRANCH-ID | `chat_threads` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CHAT-THREADS-CUSTOMER-ID | `chat_threads` | `customer_id` | `customers` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-CHAT-MESSAGES-ORG-ID | `chat_messages` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CHAT-MESSAGES-BRANCH-ID | `chat_messages` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CHAT-MESSAGES-THREAD-ID | `chat_messages` | `thread_id` | `chat_threads` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-POLICIES-ORG-ID | `insurance_policies` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-POLICIES-BRANCH-ID | `insurance_policies` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-INSURANCE-POLICIES-CUSTOMER-ID | `insurance_policies` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-POLICIES-VEHICLE-ID | `insurance_policies` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-CLAIMS-ORG-ID | `insurance_claims` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-CLAIMS-BRANCH-ID | `insurance_claims` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-INSURANCE-CLAIMS-POLICY-ID | `insurance_claims` | `policy_id` | `insurance_policies` | many-to-one | optional | DECLARED (FK) | yes |
| REL-INSURANCE-CLAIMS-VEHICLE-ID | `insurance_claims` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-CLAIMS-JOB-CARD-ID | `insurance_claims` | `job_card_id` | `job_cards` | many-to-one | optional | **INFERRED** | yes |
| REL-DAMAGE-ASSESSMENTS-ORG-ID | `damage_assessments` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DAMAGE-ASSESSMENTS-BRANCH-ID | `damage_assessments` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DAMAGE-ASSESSMENTS-JOB-CARD-ID | `damage_assessments` | `job_card_id` | `job_cards` | many-to-one | optional | **INFERRED** | yes |
| REL-DAMAGE-ASSESSMENTS-VEHICLE-ID | `damage_assessments` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-INCIDENTS-ORG-ID | `insurance_incidents` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-INCIDENTS-BRANCH-ID | `insurance_incidents` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-INSURANCE-INCIDENTS-CUSTOMER-ID | `insurance_incidents` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-INCIDENT-PARTIES-ORG-ID | `insurance_incident_parties` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-INCIDENT-PARTIES-BRANCH-ID | `insurance_incident_parties` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-INCIDENT-PARTIES-INCIDENT-ID | `insurance_incident_parties` | `incident_id` | `insurance_incidents` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-INCIDENT-PARTIES-VEHICLE-ID | `insurance_incident_parties` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-INCIDENT-PARTIES-CUSTOMER-ID | `insurance_incident_parties` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-CASE-EVENTS-ORG-ID | `insurance_case_events` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-CASE-EVENTS-BRANCH-ID | `insurance_case_events` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-CASE-EVENTS-CLAIM-ID | `insurance_case_events` | `claim_id` | `insurance_claims` | many-to-one | optional | **INFERRED** | yes |
| REL-INSURANCE-REPAIR-AUTHORIZATIONS-ORG-ID | `insurance_repair_authorizations` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-REPAIR-AUTHORIZATIONS-BRANCH-ID | `insurance_repair_authorizations` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-REPAIR-AUTHORIZATIONS-CLAIM-ID | `insurance_repair_authorizations` | `claim_id` | `insurance_claims` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-REPAIR-AUTHORIZATIONS-JOB-CARD-ID | `insurance_repair_authorizations` | `job_card_id` | `job_cards` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-CLAIM-SUPPLEMENTS-ORG-ID | `insurance_claim_supplements` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-CLAIM-SUPPLEMENTS-BRANCH-ID | `insurance_claim_supplements` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-CLAIM-SUPPLEMENTS-CLAIM-ID | `insurance_claim_supplements` | `claim_id` | `insurance_claims` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-PROVIDERS-ORG-ID | `insurance_providers` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-PROVIDERS-BRANCH-ID | `insurance_providers` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-REPAIR-CASES-ORG-ID | `repair_cases` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REPAIR-CASES-BRANCH-ID | `repair_cases` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-REPAIR-CASES-OTP-CHALLENGE-ID | `repair_cases` | `otp_challenge_id` | `otp_challenges` | many-to-one | optional | **INFERRED** | no |
| REL-REPAIR-CASES-CLAIM-ID | `repair_cases` | `claim_id` | `insurance_claims` | many-to-one | optional | **INFERRED** | no |
| REL-REPAIR-CASES-POLICY-ID | `repair_cases` | `policy_id` | `insurance_policies` | many-to-one | optional | **INFERRED** | no |
| REL-REPAIR-CASES-CUSTOMER-ID | `repair_cases` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-REPAIR-CASE-LINES-ORG-ID | `repair_case_lines` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REPAIR-CASE-LINES-BRANCH-ID | `repair_case_lines` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-REPAIR-CASE-LINES-CASE-ID | `repair_case_lines` | `case_id` | `repair_cases` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REPAIR-CASE-PHOTOS-ORG-ID | `repair_case_photos` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REPAIR-CASE-PHOTOS-BRANCH-ID | `repair_case_photos` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-REPAIR-CASE-PHOTOS-CASE-ID | `repair_case_photos` | `case_id` | `repair_cases` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REPAIR-CASE-DECISIONS-ORG-ID | `repair_case_decisions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-REPAIR-CASE-DECISIONS-BRANCH-ID | `repair_case_decisions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-REPAIR-CASE-DECISIONS-CASE-ID | `repair_case_decisions` | `case_id` | `repair_cases` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-CLAIM-DECISIONS-ORG-ID | `insurance_claim_decisions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-CLAIM-DECISIONS-BRANCH-ID | `insurance_claim_decisions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-CLAIM-DECISIONS-CLAIM-ID | `insurance_claim_decisions` | `claim_id` | `insurance_claims` | many-to-one | mandatory | **INFERRED** | yes |
| REL-INSURANCE-REMITTANCES-ORG-ID | `insurance_remittances` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INSURANCE-REMITTANCES-BRANCH-ID | `insurance_remittances` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INSURANCE-REMITTANCES-PAYMENT-ID | `insurance_remittances` | `payment_id` | `payments` | many-to-one | mandatory | **INFERRED** | no |
| REL-TOW-PROVIDERS-ORG-ID | `tow_providers` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TOW-PROVIDERS-BRANCH-ID | `tow_providers` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-TOW-TRUCKS-ORG-ID | `tow_trucks` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TOW-TRUCKS-BRANCH-ID | `tow_trucks` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-TOW-REQUESTS-ORG-ID | `tow_requests` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-TOW-REQUESTS-BRANCH-ID | `tow_requests` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-TOW-REQUESTS-CUSTOMER-ID | `tow_requests` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | no |
| REL-TOW-REQUESTS-VEHICLE-ID | `tow_requests` | `vehicle_id` | `vehicles` | many-to-one | optional | **INFERRED** | no |
| REL-COMPLIANCE-OBLIGATIONS-ORG-ID | `compliance_obligations` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-COMPLIANCE-OBLIGATIONS-BRANCH-ID | `compliance_obligations` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-QUALITY-NONCONFORMITIES-ORG-ID | `quality_nonconformities` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-QUALITY-NONCONFORMITIES-BRANCH-ID | `quality_nonconformities` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-QUALITY-NONCONFORMITIES-JOB-CARD-ID | `quality_nonconformities` | `job_card_id` | `job_cards` | many-to-one | optional | DECLARED (FK) | no |
| REL-WASTE-DISPOSALS-ORG-ID | `waste_disposals` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WASTE-DISPOSALS-BRANCH-ID | `waste_disposals` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-SAFETY-INCIDENTS-ORG-ID | `safety_incidents` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SAFETY-INCIDENTS-BRANCH-ID | `safety_incidents` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-CALIBRATION-EQUIPMENT-ORG-ID | `calibration_equipment` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CALIBRATION-EQUIPMENT-BRANCH-ID | `calibration_equipment` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-CALIBRATION-RECORDS-ORG-ID | `calibration_records` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CALIBRATION-RECORDS-BRANCH-ID | `calibration_records` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-OBD-DEVICES-ORG-ID | `obd_devices` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-OBD-DEVICES-BRANCH-ID | `obd_devices` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-OBD-DTC-READINGS-ORG-ID | `obd_dtc_readings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-OBD-DTC-READINGS-BRANCH-ID | `obd_dtc_readings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-OBD-DTC-READINGS-DEVICE-ID | `obd_dtc_readings` | `device_id` | `obd_devices` | many-to-one | mandatory | **INFERRED** | yes |
| REL-DTC-CODES-ORG-ID | `dtc_codes` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-DTC-CODES-BRANCH-ID | `dtc_codes` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-OEM-TOOLS-ORG-ID | `oem_tools` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-OEM-TOOLS-BRANCH-ID | `oem_tools` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-KB-PROCEDURES-ORG-ID | `kb_procedures` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-KB-PROCEDURES-BRANCH-ID | `kb_procedures` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOB-GUIDE-STEPS-ORG-ID | `job_guide_steps` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-GUIDE-STEPS-BRANCH-ID | `job_guide_steps` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-JOB-GUIDE-STEPS-JOB-CARD-ID | `job_guide_steps` | `job_card_id` | `job_cards` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-JOB-GUIDE-STEPS-PROCEDURE-ID | `job_guide_steps` | `procedure_id` | `kb_procedures` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DIAG-STAGES-ORG-ID | `diag_stages` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DIAG-STAGES-BRANCH-ID | `diag_stages` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DIAG-FINDINGS-ORG-ID | `diag_findings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DIAG-FINDINGS-BRANCH-ID | `diag_findings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DIAG-PARTS-ORG-ID | `diag_parts` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DIAG-PARTS-BRANCH-ID | `diag_parts` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DIAG-LABOUR-ORG-ID | `diag_labour` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DIAG-LABOUR-BRANCH-ID | `diag_labour` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DIAG-COPIES-ORG-ID | `diag_copies` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DIAG-COPIES-BRANCH-ID | `diag_copies` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-AI-AGENTS-ORG-ID | `ai_agents` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-AI-AGENTS-BRANCH-ID | `ai_agents` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CONVERSATIONS-ORG-ID | `conversations` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-CONVERSATIONS-BRANCH-ID | `conversations` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-AI-ORG-SETTINGS-ORG-ID | `ai_org_settings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-AI-ORG-SETTINGS-BRANCH-ID | `ai_org_settings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-AI-PROMPT-TEMPLATES-ORG-ID | `ai_prompt_templates` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-AI-PROMPT-TEMPLATES-BRANCH-ID | `ai_prompt_templates` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-AI-THREADS-ORG-ID | `ai_threads` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-AI-THREADS-BRANCH-ID | `ai_threads` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-AI-THREADS-USER-ID | `ai_threads` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | yes |
| REL-AI-MESSAGES-ORG-ID | `ai_messages` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-AI-MESSAGES-BRANCH-ID | `ai_messages` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-AI-MESSAGES-USER-ID | `ai_messages` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | no |
| REL-AI-OUTPUTS-ORG-ID | `ai_outputs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-AI-OUTPUTS-BRANCH-ID | `ai_outputs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-AI-OUTPUTS-USER-ID | `ai_outputs` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | no |
| REL-AI-PENDING-ACTIONS-ORG-ID | `ai_pending_actions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-AI-PENDING-ACTIONS-BRANCH-ID | `ai_pending_actions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-AI-PENDING-ACTIONS-USER-ID | `ai_pending_actions` | `user_id` | `users` | many-to-one | mandatory | **INFERRED** | no |
| REL-AUTOMATION-RULES-ORG-ID | `automation_rules` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-AUTOMATION-RULES-BRANCH-ID | `automation_rules` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-AUTOMATION-EVENTS-ORG-ID | `automation_events` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-AUTOMATION-EVENTS-BRANCH-ID | `automation_events` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-AUTOMATION-RUNS-ORG-ID | `automation_runs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-AUTOMATION-RUNS-BRANCH-ID | `automation_runs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-WORKFLOW-BUILDER-ORG-ID | `workflow_builder` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WORKFLOW-BUILDER-BRANCH-ID | `workflow_builder` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-WORKFLOW-RUNS-ORG-ID | `workflow_runs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WORKFLOW-RUNS-BRANCH-ID | `workflow_runs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-WORKFLOW-RUNS-WORKFLOW-ID | `workflow_runs` | `workflow_id` | `workflow_builder` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-WORKFLOW-RUN-STEPS-ORG-ID | `workflow_run_steps` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WORKFLOW-RUN-STEPS-BRANCH-ID | `workflow_run_steps` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-WORKFLOW-RUN-STEPS-RUN-ID | `workflow_run_steps` | `run_id` | `workflow_runs` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WORKFLOW-DEFINITIONS-ORG-ID | `workflow_definitions` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-WORKFLOW-DEFINITIONS-BRANCH-ID | `workflow_definitions` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-DOCUMENT-TEMPLATES-ORG-ID | `document_templates` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DOCUMENT-TEMPLATES-BRANCH-ID | `document_templates` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DOCUMENTS-ORG-ID | `documents` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DOCUMENTS-BRANCH-ID | `documents` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-BRAND-PROFILES-ORG-ID | `brand_profiles` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-BRAND-PROFILES-BRANCH-ID | `brand_profiles` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-BRAND-BRANCH-DETAILS-ORG-ID | `brand_branch_details` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-BRAND-BRANCH-DETAILS-BRANCH-ID | `brand_branch_details` | `branch_id` | `branches` | many-to-one | mandatory | **INFERRED** | yes |
| REL-BRANDED-DOCUMENTS-ORG-ID | `branded_documents` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-BRANDED-DOCUMENTS-BRANCH-ID | `branded_documents` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-FRANCHISE-UNITS-ORG-ID | `franchise_units` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FRANCHISE-UNITS-BRANCH-ID | `franchise_units` | `branch_id` | `branches` | many-to-one | mandatory | **INFERRED** | yes |
| REL-GARAGE-APPLICATIONS-ORG-ID | `garage_applications` | `org_id` | `organizations` | many-to-one | optional | DECLARED (FK) | yes |
| REL-ORGANIZATION-ACTIVITIES-ORG-ID | `organization_activities` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ORGANIZATION-ACTIVITIES-BRANCH-ID | `organization_activities` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ORGANIZATION-ACTIVITIES-APPLICATION-ID | `organization_activities` | `application_id` | `garage_applications` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ORGANIZATION-LICENCES-ORG-ID | `organization_licences` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ORGANIZATION-LICENCES-BRANCH-ID | `organization_licences` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ORGANIZATION-LICENCES-APPLICATION-ID | `organization_licences` | `application_id` | `garage_applications` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ORGANIZATION-REPRESENTATIVES-ORG-ID | `organization_representatives` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ORGANIZATION-REPRESENTATIVES-BRANCH-ID | `organization_representatives` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ORGANIZATION-REPRESENTATIVES-APPLICATION-ID | `organization_representatives` | `application_id` | `garage_applications` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ORGANIZATION-VERIFICATION-STATES-ORG-ID | `organization_verification_states` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ORGANIZATION-VERIFICATION-STATES-BRANCH-ID | `organization_verification_states` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ORGANIZATION-VERIFICATION-STATES-APPLICATION-ID | `organization_verification_states` | `application_id` | `garage_applications` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-SUBSCRIPTION-REQUESTS-ORG-ID | `subscription_requests` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-INTEGRATIONS-ORG-ID | `integrations` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INTEGRATIONS-BRANCH-ID | `integrations` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-INTEGRATION-EVENTS-ORG-ID | `integration_events` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-INTEGRATION-EVENTS-BRANCH-ID | `integration_events` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-FEATURE-FLAGS-ORG-ID | `feature_flags` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-FEATURE-FLAGS-BRANCH-ID | `feature_flags` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-SUPPORT-TICKETS-ORG-ID | `support_tickets` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | no |
| REL-SUPPORT-TICKETS-BRANCH-ID | `support_tickets` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-AUDIT-LOG-ORG-ID | `audit_log` | `org_id` | `organizations` | many-to-one | optional | **INFERRED** | yes |
| REL-AUDIT-LOG-BRANCH-ID | `audit_log` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-IDEMPOTENCY-KEYS-ORG-ID | `idempotency_keys` | `org_id` | `organizations` | many-to-one | mandatory | **INFERRED** | yes |
| REL-BACKUP-DRILL-RESULTS-ORG-ID | `backup_drill_results` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-BACKUP-DRILL-RESULTS-BRANCH-ID | `backup_drill_results` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-EMERGING-TECHNOLOGIES-ORG-ID | `emerging_technologies` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-EMERGING-TECHNOLOGIES-BRANCH-ID | `emerging_technologies` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-NEXT-GEN-TECHNOLOGIES-ORG-ID | `next_gen_technologies` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-NEXT-GEN-TECHNOLOGIES-BRANCH-ID | `next_gen_technologies` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | yes |
| REL-RETENTION-POLICIES-ORG-ID | `retention_policies` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-RETENTION-POLICIES-BRANCH-ID | `retention_policies` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-RETENTION-RUNS-ORG-ID | `retention_runs` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-RETENTION-RUNS-BRANCH-ID | `retention_runs` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-RETENTION-RUN-ITEMS-ORG-ID | `retention_run_items` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-RETENTION-RUN-ITEMS-BRANCH-ID | `retention_run_items` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-RETENTION-ERASURES-ORG-ID | `retention_erasures` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-RETENTION-ERASURES-BRANCH-ID | `retention_erasures` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ERASURE-REQUESTS-ORG-ID | `erasure_requests` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ERASURE-REQUESTS-BRANCH-ID | `erasure_requests` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-ERASURE-REQUESTS-CUSTOMER-ID | `erasure_requests` | `customer_id` | `customers` | many-to-one | optional | **INFERRED** | yes |
| REL-ERASURE-REQUEST-ITEMS-ORG-ID | `erasure_request_items` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-ERASURE-REQUEST-ITEMS-BRANCH-ID | `erasure_request_items` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-CONSENT-RECORDS-ORG-ID | `consent_records` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-CONSENT-RECORDS-BRANCH-ID | `consent_records` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-PDPL-REQUEST-SETTINGS-ORG-ID | `pdpl_request_settings` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-PDPL-REQUEST-SETTINGS-BRANCH-ID | `pdpl_request_settings` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |
| REL-DATA-SUBJECT-REQUESTS-ORG-ID | `data_subject_requests` | `org_id` | `organizations` | many-to-one | mandatory | DECLARED (FK) | yes |
| REL-DATA-SUBJECT-REQUESTS-BRANCH-ID | `data_subject_requests` | `branch_id` | `branches` | many-to-one | optional | **INFERRED** | no |

## Reference columns with no resolvable target

A `*_id` column whose name does not resolve to a table. Some are legitimate (`audit_log.entity_id` is polymorphic by design, `chart_of_accounts.parent_id` is a self-reference); each is listed so the reader can tell which is which rather than assume.

| Table | Column |
| --- | --- |
| `users` | `payer_partner_id` |
| `user_sessions` | `family_id` |
| `impersonation_sessions` | `actor_user_id` |
| `impersonation_sessions` | `actor_org_id` |
| `impersonation_sessions` | `subject_user_id` |
| `impersonation_sessions` | `family_id` |
| `otp_challenges` | `subject_id` |
| `webauthn_credentials` | `credential_id` |
| `org_identity_providers` | `client_id` |
| `vehicle_driver_documents` | `subject_id` |
| `fleet_job_details` | `service_request_id` |
| `fleet_payment_notices` | `statement_id` |
| `fleet_payment_notices` | `receipt_media_id` |
| `customer_notes` | `author_id` |
| `vehicle_parties` | `party_id` |
| `expiry_alerts` | `subject_id` |
| `service_reminders` | `source_id` |
| `declined_jobs` | `advisor_id` |
| `inspection_media` | `finding_id` |
| `job_holds` | `owner_user_id` |
| `job_card_notes` | `author_id` |
| `job_part_requests` | `issued_part_id` |
| `job_part_requests` | `movement_id` |
| `job_part_requests` | `issued_to_technician_id` |
| `workshop_tools` | `assigned_technician_id` |
| `workshop_tools` | `warranty_id` |
| `workshop_tools` | `holder_technician_id` |
| `workshop_tool_checkouts` | `tool_id` |
| `workshop_tool_checkouts` | `request_id` |
| `workshop_tool_requests` | `tool_id` |
| `workshop_tool_requests` | `checkout_id` |
| `job_pauses` | `reason_id` |
| `appointment_series` | `first_appointment_id` |
| `estimates` | `customer_signature_challenge_id` |
| `estimate_lines` | `version_id` |
| `approval_links` | `signature_challenge_id` |
| `approval_evidence` | `challenge_id` |
| `invoices` | `resubmits_invoice_id` |
| `zatca_egs_units` | `compliance_request_id` |
| `short_pays` | `dispute_id` |
| `gateway_payments` | `provider_payment_id` |
| `webhook_events` | `event_id` |
| `chart_of_accounts` | `parent_id` |
| `chart_of_accounts` | `odoo_external_id` |
| `chart_of_accounts` | `group_id` |
| `account_groups` | `parent_id` |
| `account_groups` | `odoo_external_id` |
| `account_journals` | `odoo_external_id` |
| `journal_entries` | `source_id` |
| `journal_lines` | `tax_base_line_id` |
| `payment_terms` | `odoo_external_id` |
| `partners` | `odoo_external_id` |
| `account_taxes` | `odoo_external_id` |
| `payment_method_lines` | `odoo_external_id` |
| `account_payments` | `source_id` |
| `account_payments` | `odoo_external_id` |
| `odoo_external_ids` | `odoo_xml_id` |
| `odoo_external_ids` | `salis_id` |
| `inventory_movements` | `to_branch_id` |
| `inventory_movements` | `transfer_id` |
| `reorder_rules` | `preferred_supplier_id` |
| `reorder_rules` | `last_requisition_id` |
| `part_catalog_references` | `article_id` |
| `parts_line_prices` | `chosen_quote_id` |
| `parts_network_requests` | `member_id` |
| `parts_network_quotations` | `member_id` |
| `parts_network_orders` | `member_id` |
| `training_enrolments` | `session_id` |
| `time_clock_entries` | `biometric_credential_id` |
| `time_clock_entries` | `clock_out_biometric_credential_id` |
| `performance_reviews` | `employee_user_id` |
| `performance_reviews` | `reviewer_id` |
| `leads` | `converted_opportunity_id` |
| `public_leads` | `promoted_lead_id` |
| `portal_messages` | `author_user_id` |
| `message_deliveries` | `provider_message_id` |
| `chat_messages` | `author_user_id` |
| `insurance_claims` | `incident_id` |
| `insurance_claims` | `payer_partner_id` |
| `insurance_claims` | `review_version_id` |
| `insurance_claims` | `authorization_id` |
| `insurance_claims` | `deductible_payment_id` |
| `insurance_case_events` | `incident_id` |
| `insurance_claim_supplements` | `authorization_id` |
| `repair_cases` | `insurer_provider_id` |
| `repair_cases` | `signoff_challenge_id` |
| `repair_cases` | `insurer_invoice_id` |
| `repair_cases` | `customer_invoice_id` |
| `repair_cases` | `incident_id` |
| `insurance_claim_decisions` | `version_id` |
| `insurance_claim_decisions` | `authorization_id` |
| `insurance_remittances` | `insurer_partner_id` |
| `tow_trucks` | `provider_id` |
| `tow_requests` | `provider_id` |
| `tow_requests` | `truck_id` |
| `calibration_records` | `equipment_id` |
| `ai_messages` | `thread_id` |
| `ai_messages` | `output_id` |
| `ai_outputs` | `template_id` |
| `ai_pending_actions` | `thread_id` |
| `automation_events` | `subject_id` |
| `automation_runs` | `rule_id` |
| `automation_runs` | `event_id` |
| `workflow_runs` | `subject_id` |
| `documents` | `entity_id` |
| `brand_profiles` | `logo_document_id` |
| `brand_profiles` | `stamp_document_id` |
| `brand_profiles` | `signature_document_id` |
| `brand_profiles` | `letterhead_document_id` |
| `branded_documents` | `record_id` |
| `branded_documents` | `template_id` |
| `integration_events` | `actor_id` |
| `audit_log` | `actor_id` |
| `audit_log` | `entity_id` |
| `audit_log` | `request_id` |
| `audit_log` | `impersonator_id` |
| `audit_log` | `impersonation_id` |
| `retention_run_items` | `run_id` |
| `retention_erasures` | `source_id` |
| `retention_erasures` | `run_id` |
| `retention_erasures` | `request_id` |
| `erasure_request_items` | `request_id` |
| `consent_records` | `subject_id` |
| `data_subject_requests` | `subject_id` |
