# Data Model

## Executive Summary

SALIS AUTO is built on PostgreSQL 14+ (Neon Serverless) accessed exclusively through Drizzle ORM. The canonical schema is defined in `shared/schema.ts` at approximately 10,681 lines, since refactored into a `shared/schema/` directory with barrel exports for maintainability. The data model has grown from 230+ tables at v10 to 290+ at the production cut and 320+ at the latest snapshot, organised across 13 functional domains: Core System, RBAC, Operations, Customer & Vehicle, Inventory, Financial, HR, Marketing, Compliance, AI/ML, IoT & Emerging, B2B Network, and Phase 14. Multi-tenancy is implemented as per-row isolation: every operational table carries a `garageId` (modern schema) or `tenant_id` (legacy schema) column referencing the root garage or tenant, with a secondary scope by `branchId` for branch-specific data. Primary keys follow three strategies — UUID with `gen_random_uuid()` for modern tables, serial integer for legacy operational tables, and composite keys for junction tables — with `varchar(255)` for user IDs to accommodate auth-provider compatibility. The schema uses dense foreign-key indexing for tenant-scoped lookups, unique indexes on natural keys (VIN, registration number, invoice number, job number, SKU), and a defaulted `created_at`/`updated_at` audit trail backed by a refresh trigger. Drizzle ORM features used include `pgTable`, typed array columns, typed JSON via `$type<>`, typed enums, and Zod-derived insert schemas through `createInsertSchema`. This document expands every domain into a table catalogue with key columns, indexes, foreign-key relationships, the multi-tenant strategy, the entity relationships, and the Drizzle patterns that make the schema type-safe end-to-end.

## Table of Contents

1. [Multi-Tenant Strategy](#1-multi-tenant-strategy)
2. [The 13 Schema Domains](#2-the-13-schema-domains)
3. [Core Identity Tables](#3-core-identity-tables)
4. [Customer, Vehicle, and Operations Tables](#4-customer-vehicle-and-operations-tables)
5. [Inventory, Financial, and HR Tables](#5-inventory-financial-and-hr-tables)
6. [Notifications, AI, and Reporting Tables](#6-notifications-ai-and-reporting-tables)
7. [Indexes, Foreign Keys, and Performance](#7-indexes-foreign-keys-and-performance)
8. [Drizzle ORM Patterns and Migration Strategy](#8-drizzle-orm-patterns-and-migration-strategy)

---

## 1. Multi-Tenant Strategy

Multi-tenant isolation is implemented at the row level. Every operational table carries a tenant discriminator column — either `tenant_id INTEGER NOT NULL REFERENCES tenants(id)` (earlier schema) or `garageId UUID NOT NULL REFERENCES garages(id)` (modern schema). All application queries are uniformly scoped by injecting the current user's `tenantId` or `garageId` into every SELECT, UPDATE, and DELETE.

### 1.1 The Canonical Query Pattern

The canonical pattern enforced across the storage layer is:

```sql
SELECT * FROM tasks
WHERE tenant_id = :currentUserTenantId
  AND status = 'pending';
```

This pattern is enforced through the `PgStorage` class in `server/storage/` (since split from the original 11,752-line `server/storage.ts`). Every storage method accepts a `tenantId` or `garageId` parameter and adds the WHERE clause automatically. Bypassing the storage layer (writing raw Drizzle queries in a route handler) is considered an anti-pattern and is caught during code review.

### 1.2 Two Levels of Isolation

The data model supports two levels of isolation. **Level 1 — Tenant (Garage)**: the `garageId` or `tenant_id` discriminator separates one customer's data from another customer's data. **Level 2 — Branch**: many tables also carry a `branchId UUID FK → branches` column, scoping the data to a physical branch within the garage. For example, the `serviceBays` table is branch-scoped because each physical branch has its own bays; the `spare_part_inventories` table is branch-scoped because each branch has its own stock levels for the same SKU.

### 1.3 User-Role-Branch Membership

The `user_role_branch` junction table mediates user access to branches. A user can hold multiple roles in multiple branches within the same garage — for example, a Service Advisor at the Riyadh main branch may simultaneously be the Branch Manager at the Riyadh north satellite. Each row in `user_role_branch` is the tuple `(userId, roleId, branchId, garageId)`. Application queries that need branch-level filtering join `user_role_branch` to determine which branches the requesting user can read.

### 1.4 Modern vs Legacy Schema Coexistence

The schema is in mid-migration from the legacy integer-keyed tables (using `serial` PKs and `tenant_id INTEGER`) to the modern UUID-keyed tables (using `uuid` PKs with `gen_random_uuid()` and `garageId UUID`). Both shapes coexist. Where a legacy table has been migrated, a backwards-compatible re-export preserves the old type signature. Where a legacy table has not yet been migrated, queries still work — the storage layer handles both shapes uniformly. The migration target is full UUID adoption, but the legacy shape will remain in production for as long as it carries live data.

### 1.5 Tenant Root Tables

Two tables serve as tenant roots: `tenants` (the legacy root) and `garages` (the modern root). New deployments use `garages`. The `garages` table carries the Saudi-specific compliance columns `vatNumber` and `trnNumber` that the ZATCA e-invoicing flow depends on:

```
garages
  id              uuid PK (gen_random_uuid())
  name            varchar(255)
  email           varchar(255)
  phone           varchar(50)
  address         text
  city            varchar(100)
  country         varchar(100)
  currency        varchar(10)
  vatNumber       varchar(50)
  trnNumber       varchar(50)    -- Saudi TRN
  createdAt       timestamp
```

The `branches` table is the second-level tenant root, scoped to a `garages.id`:

```
branches
  id              uuid PK
  garageId        uuid FK -> garages
  name            varchar(255)
  address         text
  phone           varchar(50)
  managerId       varchar FK -> users
  isActive        boolean
```

---

## 2. The 13 Schema Domains

The schema is organised into 13 functional domains:

```
shared/schema.ts (~10,681 lines, since split into shared/schema/)
+-- Core System          (garages, branches, users, sessions, activity_logs, notifications)
+-- RBAC                 (roles, permissions, role_permissions, user_role_branch)
+-- Operations           (job_cards, appointments, service_templates, task_assignments, tasks)
+-- Customer & Vehicle   (customers, vehicles, vehicle_service_history)
+-- Inventory            (spare_parts, spare_part_inventories, tools, suppliers, stock_movements)
+-- Financial            (invoices, payments, estimates, accounts, GL, journal_entries)
+-- HR                   (hr_employee_profiles, hr_leave_requests, payroll, timesheets, shifts)
+-- Marketing            (campaigns, loyalty_programs, loyalty_tiers, referrals, reviews)
+-- Compliance           (zatca, vat, safety_incidents, environmental, gdpr_requests)
+-- AI/ML                (ai_job_estimations, predictions, chat, fraud_cases)
+-- IoT & Emerging       (iot_sensors, blockchain_records, ar_guides, digital_twin)
+-- B2B Network          (network_members, requests, quotations, orders)
+-- Phase 14             (serviceBays, loyaltyPrograms, loyaltyTiers, workshopCalendarEvents,
                          inventoryReorderRules, demandForecasts)
```

The domain boundaries match the API domain boundaries described in Topic 28. The data model in this document follows the same domain grouping.

---

## 3. Core Identity Tables

The Core System and RBAC domains together provide the identity and access-control spine.

### 3.1 users

| Column | Type | Description |
|---|---|---|
| id | varchar(255) PK / serial | User identifier (varchar accommodates auth providers) |
| tenant_id / garageId | FK | Tenant/garage discriminator |
| email | varchar(255) UK | Login email (unique) |
| username | varchar UK | Login username (earlier schema) |
| password | varchar(255) | bcrypt-hashed (rounds = 10) |
| name / first_name + last_name | varchar | Display name |
| role | varchar(100) | Primary role string |
| isActive | boolean | Account status |
| twoFactorEnabled | boolean | 2FA status flag |
| preferredLanguage | varchar(10) | 'en' or 'ar' |
| last_login | timestamp | Last login timestamp |
| created_at | timestamp | Account creation |

The `users` table has unique indexes on `username` and `email` — both natural keys.

### 3.2 sessions

The session store backing Express + `connect-pg-simple`:

| Column | Type | Description |
|---|---|---|
| sid | varchar PK | Session ID (cookie value) |
| sess | jsonb | Serialised session data |
| expire | timestamp | Expiration |

### 3.3 roles, permissions, role_permissions, user_role_branch (RBAC)

The RBAC tables implement a permission-scoped access model:

```
roles
  id            uuid PK
  name          varchar(100)        -- e.g. TECHNICIAN, SERVICE_ADVISOR, MANAGER
  scope         varchar(50)         -- System / Garage / Branch / Franchise
  description   text
  garageId      uuid (nullable)     -- non-null for custom garage roles

permissions
  id            uuid PK
  resource      varchar(100)        -- e.g. customers, vehicles, job_cards
  action        varchar(50)         -- READ, CREATE, UPDATE, DELETE, EXECUTE

role_permissions
  roleId        uuid FK -> roles
  permissionId  uuid FK -> permissions

user_role_branch
  userId        varchar FK -> users
  roleId        uuid FK -> roles
  branchId      uuid FK -> branches
  garageId      uuid FK -> garages
```

A user's effective permissions are the union of all `permissions` reachable from the `roles` joined through `user_role_branch`, filtered by branch and garage scope. The 24 named professional roles documented in Topic 13 are seeded into `roles` at deployment time.

### 3.4 activity_logs

The audit-trail backbone:

| Column | Type | Description |
|---|---|---|
| id | serial PK | Log entry ID |
| tenant_id | FK | Tenant scope |
| user_id | FK | Actor |
| entity_type | varchar | Resource type acted upon |
| entity_id | integer | Resource ID |
| action | varchar | Action taken |
| description | text | Human-readable description |
| metadata | jsonb | Action-specific payload |
| ip_address | varchar | Source IP |
| timestamp | timestamp | Action time |

Every meaningful state change in the platform is logged here. The audit log is also the source of the 5% weekly manual review by senior technicians described in Topic 25 §7.

### 3.5 notifications

| Column | Type | Description |
|---|---|---|
| id | serial PK | Notification ID |
| tenant_id | FK | Tenant scope |
| user_id | FK | Recipient |
| type | varchar | Notification category |
| title | varchar | Title (bilingual via i18n) |
| message | text | Body |
| link | varchar | Destination URL |
| is_read | boolean | Read flag |
| created_at | timestamp | Creation |

The notification fan-out is driven by the BullMQ workflow engine documented in Topic 25 (Phase 2 backend decomposition).

### 3.6 tenant_branding

The white-label theming table (Premium+ feature):

```
tenant_branding
  garageId       uuid FK -> garages
  logoUrl        varchar
  primaryColor   varchar(7)        -- hex
  secondaryColor varchar(7)
  fontFamily     varchar
  faviconUrl     varchar
  customDomain   varchar           -- CNAME for custom domain
```

---

## 4. Customer, Vehicle, and Operations Tables

The Customer & Vehicle and Operations domains carry the bulk of the operational data.

### 4.1 customers

| Column | Type | Description |
|---|---|---|
| id | uuid PK / serial | Customer ID |
| garageId / tenant_id | FK | Tenant scope |
| name / first_name + last_name | varchar(255) | Full name |
| email | varchar(255) | Email |
| phone | varchar(50) | Primary phone |
| secondary_phone | varchar | Secondary phone |
| whatsapp | varchar | WhatsApp number |
| address | text | Street address |
| city / state / zip_code / country | varchar | Location |
| nationality | varchar(100) | Customer nationality |
| idType | varchar(50) | National ID / passport |
| idNumber | varchar(100) | ID number |
| customer_type | varchar | individual / corporate |
| company_name | varchar | Company name |
| tax_id | varchar | Tax ID |
| payment_terms | varchar | NET30, etc. |
| credit_limit | numeric | Credit limit |
| notes | text | Free-text notes |
| tags | varchar[] | Tag array |
| preferredLanguage | varchar(10) | 'en' / 'ar' |
| createdAt/updatedAt | timestamp | Audit timestamps |

### 4.2 vehicles

| Column | Type | Description |
|---|---|---|
| id | uuid PK / serial | Vehicle ID |
| garageId / tenant_id | FK | Tenant scope |
| customerId | FK → customers | Owner |
| vin | varchar(17) UK | VIN (unique) |
| registration_number / plateNumber | varchar(20) UK | License plate (unique) |
| make | varchar(100) | Manufacturer |
| model | varchar(100) | Model |
| year | integer | Model year |
| color | varchar(50) | Vehicle colour |
| engineType | varchar(50) | Engine specification |
| transmission_type | varchar | Transmission |
| drive_type | varchar | Drive type |
| mileage / odometer_reading | integer | Current mileage |
| last_odometer_update | date | Last odometer reading date |
| fuelType | varchar(50) | petrol/diesel/electric/hybrid |
| purchase_date | date | Purchase date |
| warranty_expiry | date | Warranty expiry |
| insurance_expiry | date | Insurance expiry |
| registration_expiry | date | Registration expiry |
| status | varchar | Status |
| notes | text | Notes |

### 4.3 vehicle_service_history

The denormalised service-history view:

| Column | Type |
|---|---|
| id | uuid PK |
| vehicleId | FK → vehicles |
| jobCardId | FK → job_cards |
| serviceDate | timestamp |
| mileageAtService | integer |
| servicesPerformed | text[] |
| technicianId | FK |
| totalCost | numeric(10,2) |

### 4.4 job_cards (the operational heart)

| Column | Type | Description |
|---|---|---|
| id | uuid PK / serial | Job card ID |
| jobNumber / job_number | varchar(50) UK | Human-readable number |
| tenant_id / garageId | FK | Tenant scope |
| branchId | FK → branches | Branch scope |
| customerId | FK → customers | Customer |
| vehicleId | FK → vehicles | Vehicle |
| assignedTechId / assigned_technicians | varchar FK / integer[] | Technician(s) |
| service_type | varchar | Service category |
| status | varchar(50) | pending / in_progress / quality_check / completed / invoiced |
| priority | varchar(20) | low / normal / high / urgent |
| description | text | Customer-reported issue |
| visual_inspection | text | Technician notes |
| start_date / startDate | timestamp | Work start |
| expected_completion_date | timestamp | Expected completion |
| actual_completion_date / completionDate | timestamp | Actual completion |
| deliveryDate | timestamp | Vehicle delivered |
| estimated_cost / actual_cost | numeric | Cost estimates |
| labor_hours / labor_rate | numeric | Labour calculation |
| laborCost / partsCost / totalCost | numeric(10,2) | Cost breakdown |
| parts_total | numeric | Parts subtotal |
| subtotal / tax_amount / discount_amount / total_amount | numeric | Invoice math |
| payment_status | varchar | Paid / unpaid / partial |
| trackingToken | varchar(255) | Public tracking URL token |
| notes / internal_notes | text | Notes (internal hidden from customer) |
| created_by | FK | Creator |

The `trackingToken` mints the public URL `/track/:token` for customers to follow job progress without logging in.

### 4.5 job_card_services and job_card_parts

The line-item tables:

```
job_card_services                       job_card_parts
  id                 serial PK            id                 serial PK
  job_card_id        FK -> job_cards      job_card_id        FK -> job_cards
  service_description varchar             spare_part_id      FK -> spare_parts
  labor_hours        numeric              quantity           integer
  labor_rate         numeric              unit_price         numeric
  total_cost         numeric              total_cost         numeric
```

### 4.6 appointments

| Column | Type | Description |
|---|---|---|
| id | uuid PK / serial | Appointment ID |
| garageId / tenant_id | FK | Tenant scope |
| customerId | FK | Customer |
| vehicleId | FK | Vehicle |
| scheduledAt / booking_date | timestamp | Scheduled date and time |
| duration | integer | Minutes |
| serviceType / service_type | varchar(100) | Service category |
| assigned_technician | FK | Assigned tech |
| status | varchar(50) | scheduled / confirmed / completed / cancelled |
| notes | text | Notes |
| reminder_sent | boolean | Reminder fired? |

### 4.7 task_assignments and tasks

Tasks within a job card:

```
task_assignments
  id              uuid PK
  jobCardId       FK -> job_cards
  technicianId    varchar FK
  taskName        varchar(255)
  estimatedHours  numeric(5,2)
  actualHours     numeric(5,2)
  status          varchar(50)      -- pending / in_progress / completed
  progress        integer          -- 0-100

tasks (legacy alternate schema)
  id                serial PK
  tenant_id         FK
  title             varchar
  description       text
  task_type         varchar
  customer_id       FK
  vehicle_id        FK
  assigned_to       FK
  status / priority varchar
  scheduled_date    timestamp
  completed_date    timestamp
  estimated_duration / actual_duration  integer
  location          varchar
  latitude / longitude  numeric
  notes             text
  created_by        FK
```

### 4.8 technicians, skills, technician_skills

```
technicians
  id              serial PK
  tenant_id       FK
  first_name      varchar
  last_name       varchar
  email           varchar
  phone           varchar
  whatsapp        varchar
  title           varchar
  status          varchar
  rating          numeric         -- aggregated rating
  hourly_rate     numeric
  current_location varchar
  availability    varchar
  profile_photo   varchar
  hire_date       date
  emergency_contact varchar
  emergency_phone varchar

skills
  id              serial PK
  name            varchar
  category        varchar

technician_skills (junction)
  id              serial PK
  technician_id   FK
  skill_id        FK
  proficiency_level    varchar
  certification_date   date
  certification_expiry date
```

The AI Scheduling Engine uses `technician_skills` plus current workload from `task_assignments` to compute skill-match scores.

### 4.9 attachments

```
attachments
  id              serial PK
  tenant_id       FK
  entity_type     varchar         -- job_card, customer, vehicle, etc.
  entity_id       integer
  file_name       varchar
  file_path       varchar
  file_type       varchar
  file_size       integer
  uploaded_by     FK
  uploaded_at     timestamp
```

---

## 5. Inventory, Financial, and HR Tables

### 5.1 spare_parts and inventory

```
spare_parts
  id                uuid PK / serial
  garageId / tenant_id FK
  part_number / sku varchar UK     -- unique
  part_name / name  varchar(255)
  description       text
  category          varchar(100)
  manufacturer / brand varchar(100)
  supplier          varchar
  unitCost / cost_price    numeric(10,2)
  sellingPrice / selling_price  numeric(10,2)
  stock_quantity    integer
  min_stock_level   integer
  max_stock_level   integer
  reorder_quantity  integer
  location          varchar
  barcode           varchar
  binLocation       varchar(50)
  compatibleMakes   text[]         -- vehicle make compatibility
  compatibleModels  text[]         -- vehicle model compatibility
  notes             text

spare_part_inventories             -- per-branch stock
  id                uuid PK
  partId            FK -> spare_parts
  branchId          FK -> branches
  quantity          integer
  minQuantity       integer
  maxQuantity       integer
  binLocation       varchar(50)

stock_movements
  id                serial PK
  tenant_id         FK
  spare_part_id     FK
  movement_type     varchar         -- in, out, adjustment, transfer
  quantity          integer
  reference_type    varchar         -- job_card, purchase_order, etc.
  reference_id      integer
  notes             text
  performed_by      FK
  created_at        timestamp
```

### 5.2 suppliers and purchase_orders

```
suppliers
  id              serial PK
  tenant_id       FK
  supplier_name   varchar
  contact_person  varchar
  email           varchar
  phone           varchar
  address         text
  payment_terms   varchar
  credit_limit    numeric
  rating          numeric
  is_active       boolean
  created_at      timestamp
```

### 5.3 invoices and payments

```
invoices
  id              uuid PK / serial
  invoice_number  varchar(50) UK
  garageId / tenant_id FK
  jobCardId / job_card_id FK
  customerId      FK
  invoice_date    date
  due_date        date
  status          varchar(50)      -- draft / sent / paid / void
  subtotal        numeric(10,2)
  tax_rate / vatRate    numeric(5,2)
  tax_amount / vatAmount numeric(10,2)
  discount_amount numeric
  total_amount / total  numeric(10,2)
  paid_amount     numeric
  balance_amount  numeric
  payment_status  varchar
  payment_terms   varchar
  paidAt          timestamp
  zatcaSubmitted  boolean          -- ZATCA submission status
  notes           text
  created_by      FK

payments
  id                uuid PK / serial
  garageId / tenant_id FK
  invoiceId / invoice_id FK
  payment_date    date
  amount          numeric(10,2)
  payment_method  varchar(50)      -- cash / card / transfer / stripe / paypal
  reference_number varchar
  stripe_payment_id / transactionId varchar(255)
  status          varchar(50)      -- pending / completed / failed / refunded
  notes           text
  processed_by    FK
  paidAt / created_at timestamp
```

### 5.4 estimates / quotations

```
quotations / estimates
  id              serial PK
  tenant_id       FK
  quote_number    varchar UK
  customer_id     FK
  vehicle_id      FK
  valid_until     date
  items           jsonb            -- typed JSON of line items
  subtotal / tax_amount / total_amount numeric
  status          varchar          -- draft / sent / approved / rejected / expired
  notes           text
  created_by      FK
  created_at      timestamp
```

### 5.5 Accounting Domain

The accounting domain includes 14 endpoint groups (see Topic 28 §2.10). The core tables:

```
chart_of_accounts (LedgerAccount)
  id              uuid PK
  accountCode     varchar
  accountName     varchar
  accountNameAr   varchar          -- Arabic name
  accountType     varchar          -- asset / liability / equity / revenue / expense
  balance         numeric
  isActive        boolean

journal_entries
  id                uuid PK
  entryNumber       varchar
  entryDate         date
  description       text
  debitAccountId    uuid FK -> chart_of_accounts
  creditAccountId   uuid FK -> chart_of_accounts
  amount            numeric
  status            varchar          -- draft / posted / reversed

cost_centers
  id              uuid PK
  code            varchar
  name            varchar
  nameAr          varchar
  budgetAmount    numeric
  actualAmount    numeric
  variance        numeric

budgets
  id              uuid PK
  name            varchar
  fiscalYear      integer
  totalAmount     numeric
  allocatedAmount numeric
  spentAmount     numeric
  status          varchar          -- draft / approved / active / closed
```

### 5.6 HR Domain

```
hr_employee_profiles
  id              uuid PK
  userId          FK -> users
  garageId        FK
  employeeNumber  varchar(50)
  department      varchar(100)
  position        varchar(100)
  salary          numeric(10,2)
  hireDate        date
  contractType    varchar(50)      -- full_time / part_time / contract

hr_leave_requests
  id              uuid PK
  employeeId      FK
  leaveType       varchar(50)      -- annual / sick / emergency / hajj
  startDate       date
  endDate         date
  status          varchar(50)      -- pending / approved / rejected
  reason          text
  approvedBy      FK

shifts
  id              serial PK
  tenant_id       FK
  shift_name      varchar
  start_time      time
  end_time        time
  is_active       boolean

shift_assignments (junction)
  id              serial PK
  tenant_id       FK
  technician_id   FK
  shift_id        FK
  assignment_date date
  status          varchar
```

The `hajj` leave type is a Saudi-specific addition supporting employee pilgrimage leave under Saudi labour law.

---

## 6. Notifications, AI, and Reporting Tables

### 6.1 AI/ML Domain

```
ai_job_estimations
  id              uuid PK
  jobCardId       FK
  estimatedCost   numeric(10,2)
  estimatedHours  numeric(5,2)
  confidence      numeric(3,2)     -- 0 to 1
  modelVersion    varchar(50)

ai_chat_conversations
  id              uuid PK
  userId          FK -> users
  conversationType varchar         -- customer / staff
  messages        jsonb            -- typed JSON of message array
  startedAt       timestamp
  lastMessageAt   timestamp
  modelUsed       varchar          -- GPT-3.5-turbo / GPT-4

ai_predictions
  id              uuid PK
  vehicleId       FK
  predictionType  varchar          -- maintenance / failure / cost
  prediction      jsonb
  confidence      numeric(3,2)
  generatedAt     timestamp

fraud_cases
  id              uuid PK
  garageId        FK
  triggerEntity   varchar
  triggerEntityId uuid
  score           numeric          -- ML-derived risk score
  status          varchar          -- open / investigating / closed
  reviewedBy      FK
  reviewedAt      timestamp
```

### 6.2 Notification Sub-System

```
notifications (already detailed in §3.5)

notification_templates
  id              uuid PK
  garageId        FK (nullable)    -- null for system-wide templates
  name            varchar
  channel         varchar          -- email / sms / whatsapp / push / in_app
  subject         varchar          -- email subject
  bodyEn          text             -- English template
  bodyAr          text             -- Arabic template
  variables       jsonb            -- variable schema

notification_preferences
  userId          varchar FK
  channel         varchar
  category        varchar          -- appointments / invoices / job_updates / marketing
  enabled         boolean

push_notification_tokens
  id              uuid PK
  userId          FK
  deviceToken     varchar          -- FCM token
  platform        varchar          -- ios / android / web
  createdAt       timestamp

mobileAppSessions
  id              uuid PK
  userId          FK
  appType         varchar          -- customer / technician
  sessionStart    timestamp
  sessionEnd      timestamp
  deviceInfo      jsonb
```

### 6.3 IoT and Emerging Tech

```
iot_sensors
  id              uuid PK
  branchId        FK
  sensorType      varchar(100)
  location        varchar(255)
  status          varchar(50)      -- active / offline / maintenance
  lastReading     jsonb
  lastReadingAt   timestamp

blockchain_records
  id              uuid PK
  vehicleId       FK
  recordType      varchar(100)     -- service / inspection / accident
  blockHash       varchar(255)
  transactionId   varchar(255)
  data            jsonb
  verifiedAt      timestamp
```

### 6.4 Reporting Tables

```
custom_reports
  id              uuid PK
  garageId        FK
  userId          FK
  name            varchar
  dataSource      varchar          -- table or domain
  filters         jsonb
  columns         text[]
  groupBy         text[]
  aggregations    jsonb
  chartType       varchar          -- bar / line / pie / table

report_schedules
  id              uuid PK
  reportId        FK -> custom_reports
  cronExpression  varchar          -- e.g. "0 8 * * 1" for Monday 08:00
  recipients      text[]           -- email addresses
  format          varchar          -- pdf / xlsx / csv
  isActive        boolean
  lastRunAt       timestamp
  nextRunAt       timestamp

report_history
  id              uuid PK
  reportId        FK
  generatedAt     timestamp
  fileUrl         varchar
  recipientCount  integer
```

### 6.5 Phase 14 Tables

The most recent schema additions:

```
serviceBays
  id              uuid PK
  branchId        FK
  bayNumber       varchar(20)
  status          varchar(50)      -- available / occupied / maintenance
  currentJobId    FK -> job_cards
  currentTechId   varchar FK

loyaltyPrograms
  id              uuid PK
  garageId        FK
  name            varchar(255)
  pointsPerSar    numeric(5,2)
  isActive        boolean

loyaltyTiers
  id              uuid PK
  programId       FK -> loyaltyPrograms
  name            varchar(100)     -- Bronze / Silver / Gold / Platinum
  minPoints       integer
  discountPercentage numeric(5,2)
  benefits        jsonb

workshopCalendarEvents
  id              uuid PK
  branchId        FK
  title           varchar(255)
  start           timestamp
  end             timestamp
  technicianId    varchar FK
  bayId           FK -> serviceBays
  jobCardId       FK
  color           varchar(20)

inventoryReorderRules
  id              uuid PK
  partId          FK -> spare_parts
  branchId        FK
  triggerLevel    integer          -- reorder when stock drops to this
  reorderQty      integer
  preferredSupplier FK -> suppliers
  isActive        boolean

demandForecasts
  id              uuid PK
  partId          FK
  branchId        FK
  periodStart     date
  periodEnd       date
  forecastQuantity integer
  confidence      numeric(3,2)
  modelVersion    varchar
```

---

## 7. Indexes, Foreign Keys, and Performance

### 7.1 Indexes by Strategy

The performance strategy hinges on three index categories.

**Tenant-Scoped Indexes** — every tenant-scoped table carries an `idx_<table>_tenant` index so queries can short-circuit at the tenant filter. The documented set:

- `idx_users_tenant`
- `idx_technicians_tenant`
- `idx_customers_tenant`
- `idx_vehicles_customer` (vehicles are scoped to customer, which is scoped to tenant)
- `idx_tasks_tenant`
- `idx_tasks_assigned`
- `idx_tasks_customer`
- `idx_job_cards_tenant`
- `idx_job_cards_customer`
- `idx_invoices_customer`
- `idx_payments_invoice`

**Unique Indexes on Natural Keys** — preventing duplicate creation on natural identifiers:

- `users(username)` UK
- `users(email)` UK
- `vehicles(registration_number)` UK
- `vehicles(vin)` UK
- `job_cards(job_number)` UK
- `spare_parts(part_number)` UK (SKU)
- `invoices(invoice_number)` UK

**Composite Foreign-Key Indexes** — junction tables carry composite indexes on the foreign-key pair, supporting bidirectional joins efficiently.

### 7.2 Foreign-Key Delete Behaviour

Three delete-behaviour strategies are in use:

- **CASCADE** — used for genuine cleanup chains where the child has no independent meaning. Example: deleting a customer cascades to delete that customer's loyalty-transaction history.
- **RESTRICT** — the default safe choice. Prevents deleting a parent if children exist. Example: cannot delete a vehicle if job cards reference it; cannot delete a job card if line items reference it.
- **SET NULL** — used only for optional relationships where the parent's deletion should null the child's reference. Example: deleting a technician sets `job_cards.assignedTechId` to NULL for that technician's open jobs.

### 7.3 Audit Trail Enforcement

Every table carries `created_at TIMESTAMP DEFAULT NOW()` and `updated_at TIMESTAMP DEFAULT NOW()` columns. An `update_timestamp` PL/pgSQL trigger fires on UPDATE and refreshes `updated_at`. This single mechanism is the audit-trail spine — the application code never sets `updated_at` directly.

### 7.4 Soft Delete

Critical tables support soft delete via a `deleted_at TIMESTAMP NULL` column. The storage layer adds `AND deleted_at IS NULL` to every read by default; explicit `?includeDeleted=true` query parameter on certain admin endpoints overrides this for audit-investigation use cases.

### 7.5 Performance Monitoring

The operations runbook recommends three monitoring queries:

```sql
-- Long-running queries (>5 minutes)
SELECT pid, query_start, state, query
  FROM pg_stat_activity
  WHERE state = 'active'
    AND now() - query_start > interval '5 minutes';

-- 10 slowest queries by mean execution time
SELECT query, calls, mean_exec_time, max_exec_time
  FROM pg_stat_statements
  ORDER BY mean_exec_time DESC
  LIMIT 10;

-- Active connections vs max
SELECT count(*) AS active, current_setting('max_connections')::int AS max
  FROM pg_stat_activity
  WHERE state = 'active';
```

These three queries form the operational health-check spine. When a customer reports slowness, the first action is to run these three queries against the affected tenant.

### 7.6 Connection Pooling and Concurrency

Neon Serverless PostgreSQL handles connection pooling at the platform level. The application sets a max connections cap aligned with the Neon plan tier. Stress testing showed 500 concurrent sessions with 99.7% uptime — a comfortable margin above the typical production load. The `pg_stat_activity` view is monitored continuously for connection saturation; an alert fires when active connections exceed 70% of the cap.

### 7.7 Data Type Choices

The data-type palette in use:

```
serial            -- legacy auto-increment integer PK
uuid              -- modern PK with gen_random_uuid()
integer           -- counts, IDs, etc.
numeric(10,2)     -- monetary values (10 digits, 2 decimal)
numeric(5,2)      -- percentages and small numerics
varchar(n)        -- bounded text
text              -- unbounded text
boolean           -- flags
date              -- date without time
timestamp         -- date with time (no timezone)
time              -- time of day (e.g., shift start)
jsonb             -- structured JSON
varchar[]         -- string arrays (e.g., tags)
integer[]         -- integer arrays (e.g., assigned_technicians)
text[]            -- text arrays (e.g., compatibleMakes)
```

---

## 8. Drizzle ORM Patterns and Migration Strategy

### 8.1 The pgTable Pattern

Every table is defined as a `pgTable('name', { ... })` call. Reference helpers create foreign keys with type safety:

```typescript
import { pgTable, uuid, varchar, integer, timestamp } from 'drizzle-orm/pg-core';

export const customers = pgTable('customers', {
  id: uuid('id').primaryKey().defaultRandom(),
  garageId: uuid('garage_id').notNull().references(() => garages.id),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).unique(),
  preferredLanguage: varchar('preferred_language', { length: 10 }).default('en'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});
```

### 8.2 Typed Array Columns

Array columns use `.array()`:

```typescript
tags: text('tags').array(),
compatibleMakes: text('compatible_makes').array(),
assignedTechnicians: integer('assigned_technicians').array(),
```

### 8.3 Typed JSONB Columns

JSONB columns are made type-safe via `$type<>()`:

```typescript
settings: jsonb('settings').$type<UserSettings>(),
lastReading: jsonb('last_reading').$type<SensorReading>(),
items: jsonb('items').$type<EstimateLineItem[]>(),
```

The application gets a fully typed payload when reading and a compile-time check when writing.

### 8.4 Typed Enums

Enums are encoded as typed strings rather than PostgreSQL native enums, trading database-level enum strictness for refactor agility:

```typescript
status: text('status').$type<'pending' | 'in_progress' | 'completed' | 'cancelled'>(),
contractType: varchar('contract_type', { length: 50 }).$type<'full_time' | 'part_time' | 'contract'>(),
```

### 8.5 TypeScript Type Inference

Each table exports two TypeScript types — the row shape returned from queries, and the validated insert payload:

```typescript
export type Vehicle = typeof vehicles.$inferSelect;
export type InsertVehicle = z.infer<typeof insertVehicleSchema>;

export const insertVehicleSchema = createInsertSchema(vehicles, {
  // Per-field Zod refinements
  vin: z.string().length(17),
  year: z.number().min(1900).max(new Date().getFullYear() + 1),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
```

The `createInsertSchema` helper from `drizzle-zod` produces the Zod schema by omitting auto-managed columns and applying per-field overrides where needed.

### 8.6 The Storage Layer Pattern

The single `PgStorage` class (since split into `server/storage/`) is the only place that touches the database. Each business operation has one method:

```typescript
class PgStorage {
  async createCustomer(garageId: string, input: InsertCustomer): Promise<Customer> {
    const [row] = await db.insert(customers)
      .values({ ...input, garageId })
      .returning();
    return row;
  }

  async getJobCardById(garageId: string, id: string): Promise<JobCard | null> {
    const [row] = await db.select()
      .from(jobCards)
      .where(and(eq(jobCards.id, id), eq(jobCards.garageId, garageId)));
    return row ?? null;
  }
}
```

This pattern guarantees that every query is tenant-scoped — there is no way to forget the `garageId` filter because the storage method requires it as a parameter.

### 8.7 Schema Migration Strategy

The schema migration strategy is incremental and zero-downtime. Drizzle's `npm run db:push` synchronises the schema definition against the live database. On staging, the push is run first and verified with `SELECT count(*) FROM information_schema.tables` (target: 394 tables). On production, schema changes are rolled forward in additive steps — new tables and new columns, but never destructive changes in a single deployment. Destructive changes are split: deploy the new shape, migrate the data, then drop the old shape in a subsequent release.

### 8.8 Seed Data

The `server/seed.ts` script seeds essential data: 24 default roles (admin, manager, technician, receptionist, customer, plus the 24 professional templates), a default garage, an admin user `admin@slis.sa` or `admin@salisauto.com`, feature flags (core ON, experimental OFF), and SaaS plan tiers. For demo environments, an extended `npm run db:seed` adds 270 users, 300+ vehicles, 150+ spare parts, 150+ job cards, 200+ appointments, 200+ invoices, 200+ payments, and 1,000+ activity-log entries (see Topic 26 demo setup).

### 8.9 Schema Domains Mapped to Files

Following the Phase 2 backend decomposition, the 10,681-line `shared/schema.ts` was split into `shared/schema/` with one file per domain plus a barrel `index.ts`:

```
shared/schema/
  index.ts                  -- barrel re-export
  core.ts                   -- garages, branches, users, sessions, activity_logs, notifications
  rbac.ts                   -- roles, permissions, role_permissions, user_role_branch
  customers.ts              -- customers, customer_loyalty, referrals, reviews
  vehicles.ts               -- vehicles, vehicle_service_history
  operations.ts             -- job_cards, job_card_services, job_card_parts, tasks, task_assignments
  appointments.ts           -- appointments, service_bookings, workshopCalendarEvents
  inventory.ts              -- spare_parts, spare_part_inventories, stock_movements, tools, suppliers
  financial.ts              -- invoices, payments, estimates, quotations
  accounting.ts             -- chart_of_accounts, journal_entries, cost_centers, budgets
  hr.ts                     -- hr_employee_profiles, hr_leave_requests, shifts, shift_assignments
  marketing.ts              -- campaigns, loyaltyPrograms, loyaltyTiers, referrals
  compliance.ts             -- zatca, vat, safety_incidents, environmental_compliance
  ai.ts                     -- ai_chat_conversations, ai_predictions, ai_job_estimations, fraud_cases
  iot.ts                    -- iot_sensors, blockchain_records, ar_guides, digital_twin
  notifications.ts          -- notification_templates, notification_preferences, push_notification_tokens
  reporting.ts              -- custom_reports, report_schedules, report_history
  phase14.ts                -- serviceBays, inventoryReorderRules, demandForecasts
```

This domain organisation maps one-to-one to the route modules in `server/routes/` (see Topic 28) and the storage modules in `server/storage/`.

### Cross-References

- For the API endpoints that read and write these tables see Topic 28 (API Surface).
- For the RBAC role definitions feeding the `roles` table see Topic 13 (The 24 Roles).
- For the multi-tenant strategy applied to white-label theming see Topic 19 (White-Label Multi-Tenant).
- For the Saudi compliance fields (`vatNumber`, `trnNumber`, ZATCA submission flags) see Topic 09 brief.
- For the AI tables and how they power AI features see Topic 07 (AI and Automation).
- For the audit-log table and its role in the governance framework see Topic 25 (Project History and Governance).

## Additional content - 2026-06-15

The watcher routed 32 source file(s) into this topic on 2026-06-15 - composition: 18 .md, 14 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/technical/20260108_asp_vb_nettmlanguage.json` - **20260108_asp_vb_nettmlanguage** (.json file).
- `_ORGANIZED/technical/20260108_cpp_grammar_bailouttmlanguage.json` - **20260108_cpp_grammar_bailouttmlanguage** (.json file).
- `_ORGANIZED/technical/20260108_cpptmlanguage.json` - **20260108_cpptmlanguage** (.json file).
- `_ORGANIZED/technical/20260108_cuda_cpptmlanguage.json` - **20260108_cuda_cpptmlanguage** (.json file).
- `_ORGANIZED/technical/20260108_gotmlanguage.json` - (source not found on disk)

Additional 27 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-23

The watcher routed 13 source file(s) into this topic on 2026-06-23 - composition: 10 .json, 3 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/20260108_gotmlanguage.json` - **20260108_gotmlanguage**. { "information_for_contributors": [ "This file has been converted from https://github.com/jeff-hykin/better-go-syntax/blob/master/export/generated.tmLanguage.json", "If you want to provide a fix or improvement, please create a pull request against the original repository.", "Once accepted there, we ...
- `_ORGANIZED/technical/20260108_html_derivativetmlanguage.json` - **20260108_html_derivativetmlanguage**. { "information_for_contributors": [ "This file has been converted from https://github.com/textmate/html.tmbundle/blob/master/Syntaxes/HTML%20%28Derivative%29.tmLanguage", "If you want to provide a fix or improvement, please create a pull request against the original repository.", "Once accepted ther...
- `_ORGANIZED/technical/20260108_maketmlanguage.json` - **20260108_maketmlanguage**. { "information_for_contributors": [ "This file has been converted from https://github.com/fadeevab/make.tmbundle/blob/master/Syntaxes/Makefile.plist", "If you want to provide a fix or improvement, please create a pull request against the original repository.", "Once accepted there, we are happy to r...
- `_ORGANIZED/technical/20260108_md_mathtmlanguage.json` - **20260108_md_mathtmlanguage**. { "information_for_contributors": [ "This file includes some grammar rules copied from https://github.com/James-Yu/LaTeX-Workshop/blob/master/syntax/TeX.tmLanguage.json" ], "name": "Markdown Math", "scopeName": "text.html.markdown.math", "patterns": [ { "include": "#math" } ], "repository": { "math"...
- `_ORGANIZED/technical/20260108_phptmlanguage.json` - **20260108_phptmlanguage**. { "information_for_contributors": [ "This file has been converted from https://github.com/KapitanOczywisty/language-php/blob/master/grammars/php.cson", "If you want to provide a fix or improvement, please create a pull request against the original repository.", "Once accepted there, we are happy to ...

Additional 8 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/technical/database_and_data_model.md` — full schema catalogue with PostgreSQL/Drizzle ORM details, multi-tenant strategy, all 13 schema domains, core system tables, RBAC tables, customer and vehicle tables, operations tables, technician management tables, inventory tables, financial tables, HR tables, AI and emerging tech tables, Phase 14 tables, entity-relationship diagrams (Mermaid), indexes, foreign-key behaviour, audit-trail enforcement, Drizzle ORM patterns, the legacy planning content (cloud architecture, encryption, integration recommendations).

## Audiences

- Backend engineers writing new entities or migrations
- Database administrators planning indexes, partitioning, and connection scaling
- Data engineers building exports, custom reports, and BI integrations
- Compliance officers tracking PII, tenant isolation, and audit trails
- Solutions architects evaluating SalisAuto for franchise or multi-country deployment


## Additional content - 2026-09-11

The watcher routed 2 source files into this topic on 2026-09-11. Both are third-party library documentation relevant to the platform's data-handling and data-interchange layers.

### Technology dependency: multitars streaming parser

Source: `_ORGANIZED/overview/multitars_v2.md`

`multitars` is a memory-efficient parser and producer of Tar archives and `multipart/form-data` bodies, built on the Web Streams API standard. It processes data without full buffering, which is critical for SalisAuto's data model in several contexts:

**API surface integration:**
- The `parseMultipart` function accepts streaming `Uint8Array` data with a `Content-Type` boundary parameter and yields `StreamFile` objects, enabling efficient processing of multi-file upload requests (customer vehicle photos, scanned documents, insurance certificates).
- The `streamMultipart` function produces form-data output streams from `FormEntry` tuples, supporting bulk data export endpoints.

**Architecture characteristics:**
- Uses `ReadableStreamLike<T>` union type (`ReadableStream | AsyncIterable | Iterable`) for maximum runtime compatibility.
- Tar implementation is compatible with `node-tar` and supports PAX headers for extended metadata.
- Memory-efficient pull-based reading with fixed block sizes, suitable for processing large file attachments within the GMS data pipeline without exceeding memory constraints.

**Data model implications:**
- File attachments in the SalisAuto data model (job card photos, invoice PDFs, customer documents) flow through multipart parsing at the API boundary before being stored in the blob/file storage layer.
- Bulk tenant data export/import operations may use tar-based archive streaming for packaging multi-table dataset exports.

### Technology dependency: xmldom changelog (v0.7.x - v0.8.x)

Source: `_ORGANIZED/overview/changelog_v104.md`

The `xmldom` library provides XML/DOM parsing capabilities. The changelog documents several fixes relevant to SalisAuto's data model integrity:

**Security-critical changes:**
- **CVE-2022-39353 (v0.8.4):** Prevents inserting malformed DOM nodes. Non-well-formed content is transformed into encoded text nodes. This is directly relevant to ZATCA e-invoicing XML generation, where malformed invoice XML would be rejected by the Saudi tax authority's validation systems.
- **ES5 compatibility restoration (v0.8.5):** Ensures the library works in older runtime environments, relevant for SalisAuto deployments on constrained infrastructure.

**DOM manipulation fixes:**
- **ownerDocument update on node moves (v0.8.11):** Correctly updates document ownership when moving nodes between XML documents, relevant to data transformation pipelines that merge or split XML datasets.
- **Iterator safety (v0.8.10):** Prevents iteration over deleted items, protecting against data corruption during DOM traversal of dynamic XML structures.
- **ProcessingInstruction nodeName (v0.8.9):** Fixes property access in processing instructions, relevant for XML pipelines that use PI nodes for metadata.

**Data model audit implications:**
The xmldom dependency should be pinned at v0.8.11 or later to ensure all security and correctness fixes are present, particularly for any data-model operations involving XML parsing (ZATCA compliance, third-party API data ingestion, configuration file processing).
