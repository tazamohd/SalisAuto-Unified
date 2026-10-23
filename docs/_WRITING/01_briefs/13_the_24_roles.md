# The 24 Professional Roles — Scopes, Responsibilities, Portals

## Executive Summary

SalisAuto / SLIS-GMS ships with a 24-role catalogue (24-25 depending on counting of Apprentice Technician) covering every persona involved in a multi-branch garage operation. Roles are stratified into four scopes — **SYSTEM**, **GARAGE**, **BRANCH**, **FRANCHISE** — plus external portal users (Vendor/Supplier, Customer, VIP Client, B2B Parts Network, External Compliance Officers). Each role maps to a primary portal route, a default dashboard, a set of responsibilities, and an RBAC permission template; users may hold different roles at different branches via the `userRoleBranch` table, and per-user permission overrides (with optional expiration) tune access individually. The seeded demo system distributes 70 staff users across the 24 roles in two demo garages (AutoFix Garage, QuickCare Motors) plus 200 customers, totalling 270 user accounts.

## Key Facts

- 24 professional roles (25 if Apprentice Technician counted separately)
- 4 scopes: SYSTEM · GARAGE · BRANCH · FRANCHISE
- 70 seeded staff users across 24 roles
- 200 seeded customer accounts; 270 total users
- 2 demo garages: AutoFix Garage + QuickCare Motors
- Branch-level assignment via `userRoleBranch` (userId, roleId, branchId, isPrimaryRole)
- Permission overrides: per-user grant/deny, optional expiration, audit-tracked
- Default seeded password: `password123` or `Password123!`
- System Administrator: 1 user (admin@salisauto.com)
- Technicians: 30 seeded users (15 per garage)
- Garage Managers: 10 seeded users (5 per garage)
- Service Advisors: 4 seeded users
- 9 convenience role groups (ADMIN, MANAGEMENT, SERVICE_OPERATIONS, FINANCE, HR, INVENTORY, CUSTOMER_FACING, ANALYTICS, COMPLIANCE, TECHNOLOGY)
- Quick-access demo emails: admin@, owner@, gm@, service.manager@, tech@, finance@, hr@, client@, agent@, marketing@, compliance@, ai.specialist@ — all `@salisauto.com`
- Portal users: Vendor/Supplier, Customer, VIP Client, B2B Parts Network, External Compliance Officers
- Sidebar nav is filtered by role and minimum subscription plan
- Technician portal is production-secure; client portal flagged "demonstration/prototype requires production hardening"

## System & Administrative Roles

- **System Administrator (SYSTEM, `/dashboard`)** — full unrestricted access; user accounts and role assignment, system configuration, security and access control, backup and DR, integrations.
- **Business Owner / Franchise Owner (GARAGE, `/dashboard`)** — read access to all locations, financial reports, strategic decisions, franchise management; performance review across locations.
- **General Manager (GARAGE, `/dashboard`)** — operations, HR, analytics, compliance, comprehensive garage operations.
- **Garage Manager (GARAGE, `/dashboard`)** — day-to-day garage operations management.
- **Branch Manager (BRANCH, `/dashboard`)** — branch operations, task assignment, customer relations.

## Service Operations, Finance & Inventory

Service operations roles all sit at BRANCH scope. **Service Manager** owns job cards, scheduling, technician oversight, and QC; **Service Advisor** handles customer intake, estimates, job creation, and invoicing (portal: `/dashboard`); **Lead Technician** (`/technician-portal`) covers team-lead functions, quality review, and training content; **Technician** (`/technician-portal`) executes jobs, diagnostics, repairs against their own job cards; **Apprentice Technician** has limited trainee access on the same portal.

Finance roles sit at GARAGE scope on `/accounting-dashboard`. **Finance Manager** holds full financial oversight, reporting, payroll, and accounting integration; **Accountant** processes invoicing, payments, reconciliation, and expense tracking.

Inventory and purchasing: **Parts Manager** (BRANCH, `/inventory`) — stock, reorder, suppliers, forecasting; **Inventory Controller** (BRANCH, `/inventory`) — stock tracking and audits; **Purchase Agent** (BRANCH, `/purchase-agent/orders`) — supplier orders, vendor management; **Warehouse Manager** (GARAGE) — warehouse and logistics operations.

## HR, Customer-Facing, Quality, and Specialized Roles

HR & administrative: **HR Manager** (GARAGE, `/hr-management`) — staff, payroll, leave, training, performance reviews; **Receptionist** (BRANCH, `/appointments`) — check-in, scheduling, front desk; **Call Center Agent** (BRANCH, `/call-center`) — customer calls and support; **BDC Specialist** (BRANCH, `/marketing-automation`) — business development; **Customer Service Representative** (BRANCH) — interactions, service tracking, chat support; **Assistant** (BRANCH) — general administrative support.

Quality & compliance: **Compliance Officer** (GARAGE, `/compliance`) — ZATCA, VAT, regulatory; **Quality Control Inspector** (BRANCH, `/quality-control`) — inspections, audits, job-card review.

Specialized: **Marketing Manager** (GARAGE, `/marketing-automation`) — campaigns, loyalty, reviews, analytics; **Fleet Manager** (GARAGE, `/fleet-management`) — fleet tracking and maintenance; **Data Analyst / Business Analyst** (GARAGE, `/bi-dashboard`) — read-only access to all data and reports; **AI Automation Specialist** (GARAGE, `/ai-automation`) — AI systems and automation; **Customer Success Manager** (GARAGE, `/customer-profiles`) — customer relationships; **Franchise Manager** (FRANCHISE) — multi-branch oversight and enterprise features; **Customer** (`/client/dashboard`) — personal portal for appointments, vehicles, invoices, history.

## Branch-Level Scoping & Permission Overrides

Roles attach to users at the branch level through `userRoleBranch` rows that pair a `userId`, `roleId`, and `branchId`, with one `isPrimaryRole` per user-branch combination. This enables multi-branch franchise staff to hold different roles in different locations (e.g., Lead Technician at Branch A, Service Advisor at Branch B). Permission overrides extend RBAC by granting or denying specific permissions to individual users — with optional expiration dates for temporary grants and full audit-trail tracking of every change. Frontend protection uses `<ProtectedRoute allowedRoles={[...]}>` wrappers and `<RoleGuard roles={[...]}>` conditional renders; backend protection uses `requireAuth + requireRole([...])` middleware and a `hasPermission(userId, resource, action, garageId)` helper. The 9 role groups (ADMIN, MANAGEMENT, SERVICE_OPERATIONS, FINANCE, HR, INVENTORY, CUSTOMER_FACING, ANALYTICS, COMPLIANCE, TECHNOLOGY) provide convenience matchers for cross-role gating.

## Portal Users

External portal roles complete the catalogue. **Vendor / Supplier** users access the supplier-side portal for PO acknowledgement, delivery confirmations, and vendor payment status. **Customer Portal** users self-serve at `/client/dashboard` — appointments, history, invoices, tracking, chat. **VIP Client Portal** users get enhanced self-service plus e-signature at `/client`. **B2B Parts Network** members participate in competitive multi-supplier quoting. **External Compliance Officers** receive scoped access for audit response. These portal users sit outside the staff RBAC catalogue but are tracked in the same `users` table with `userType` distinguishing them; the customer-scoped endpoints are documented separately in the security guide as a production-hardening priority.

## Additional content - 2026-06-15

The watcher routed 475 source file(s) into this topic on 2026-06-15 - composition: 456 .md, 13 .txt, 3 .json, 1 .html, 1 .csv, 1 .yaml. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/security_compliance/salis_auto_security_guide.md` - **SALIS AUTO — Security Guide**. **Document Type:** Security Guide   **Version:** 14.0.0   **Classification:** Internal Technical
- `_ORGANIZED/overview/salisauto_row_level_security_rls_guide_postgresql.md` - **SalisAuto Row-Level Security (RLS) Guide (PostgreSQL)**. 
- `_ORGANIZED/overview/step_13_power_bi_row_level_security_rls_templates_notes.md` - **STEP 13 — Power BI Row-Level Security (RLS) Templates + Notes**. ---
- `_ORGANIZED/overview/salisauto_rbac_role_templates_24_roles.md` - **SalisAuto RBAC – Role Templates (24 Roles)**. Use the permission catalog CSV to assign privileges quickly.
- `_ORGANIZED/user_guides/salis_auto_administrator_guide.md` - **SALIS AUTO - Administrator Guide**. ---

Additional 470 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 5 source file(s) into this topic on 2026-06-15 - composition: 5 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (24-25 depending on counting of Apprentice Technician) covering every persona involved in a multi-branch garage operation. Roles are stratified into four scopes — **SYSTEM**, **GARAGE**, **BRANCH**, **FRANCHISE** — plus external portal users (Vendo...
- `_ORGANIZED/overview/training_onboarding_quick_start_video_library_in_app_lms.md` - **Training & Onboarding — Quick Start, Video Library, In-App LMS**. SalisAuto's training program runs from a 30-minute Quick Start (login → customer → vehicle → appointment → job card → key-module tour) through 10 core training videos (3–30 minutes each) organized into a five-series video library, an in-app LMS at `/training-lms`, and a formal onboarding curriculum ...
- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_rbac_v2.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals, RBAC**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (25 if Apprentice Technician is counted as a distinct sub-role of Technician) that covers every persona involved in a multi-branch garage operation, from the System Administrator who configures the platform down to the technician who turns the wren...
- `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona_library_v2.md` - **User Workflows & Scenarios — Persona-by-Persona Library**. SalisAuto's scenario catalogue is the operational vocabulary of the platform: it translates the 24-role matrix into reproducible, step-by-step end-to-end workflows used for acceptance testing, training, onboarding, and rollout planning. The catalogue is organised by persona with prefixed identifiers...
- `_ORGANIZED/overview/training_and_onboarding_quick_start_video_library_in_app_lms_v2.md` - **Training and Onboarding — Quick Start, Video Library, In-App LMS**. SalisAuto's training and onboarding program is built so a new hire can run an end-to-end service workflow on the platform within thirty minutes, and so a full role can be certified within a week of structured study. The program runs from a six-part Quick Start (login through job card creation), thro...

## Additional content - 2026-06-18

The watcher routed 8 source file(s) into this topic on 2026-06-18 - composition: 8 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_v2.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (24-25 depending on counting of Apprentice Technician) covering every persona involved in a multi-branch garage operation. Roles are stratified into four scopes — **SYSTEM**, **GARAGE**, **BRANCH**, **FRANCHISE** — plus external portal users (Vendo...
- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_rbac_v3.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals, RBAC**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (25 if Apprentice Technician is counted as a distinct sub-role of Technician) that covers every persona involved in a multi-branch garage operation, from the System Administrator who configures the platform down to the technician who turns the wren...
- `_ORGANIZED/overview/the_18_workflow_based_navigation_groups_v4.md` - **The 18 Workflow Based Navigation Groups**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/the_18_workflow_based_navigation_groups_v2.md`.
- `_ORGANIZED/overview/training_onboarding_quick_start_video_library_in_a.md` - **Training Onboarding Quick Start Video Library In A**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/training_onboarding_quick_start_video_library_in_app_lms.md`.
- `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona_librar.md` - **User Workflows Scenarios Persona By Persona Librar**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona_library_v2.md`.

Additional 3 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Additional content - 2026-06-18

The watcher routed 7 source file(s) into this topic on 2026-06-18 - composition: 7 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_v3.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (24-25 depending on counting of Apprentice Technician) covering every persona involved in a multi-branch garage operation. Roles are stratified into four scopes — **SYSTEM**, **GARAGE**, **BRANCH**, **FRANCHISE** — plus external portal users (Vendo...
- `_ORGANIZED/overview/training_onboarding_quick_start_video_library_in_app_lms_v2.md` - **Training & Onboarding — Quick Start, Video Library, In-App LMS**. SalisAuto's training program runs from a 30-minute Quick Start (login → customer → vehicle → appointment → job card → key-module tour) through 10 core training videos (3–30 minutes each) organized into a five-series video library, an in-app LMS at `/training-lms`, and a formal onboarding curriculum ...
- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_rbac_v4.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals, RBAC**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (25 if Apprentice Technician is counted as a distinct sub-role of Technician) that covers every persona involved in a multi-branch garage operation, from the System Administrator who configures the platform down to the technician who turns the wren...
- `_ORGANIZED/overview/training_and_onboarding_quick_start_video_library_in_app_lms_v3.md` - **Training and Onboarding — Quick Start, Video Library, In-App LMS**. SalisAuto's training and onboarding program is built so a new hire can run an end-to-end service workflow on the platform within thirty minutes, and so a full role can be certified within a week of structured study. The program runs from a six-part Quick Start (login through job card creation), thro...
- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_v2.md` - **The 24 Professional Roles Scopes Responsibilities**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_rbac_v3.md`.

Additional 2 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/salis_auto_complete_documentation_library_v5.md` - **SALIS AUTO — Complete Documentation Library**. **Platform Version:** 14.0.0 **Documentation Date:** March 2026 **Classification:** Comprehensive Platform Documentation --- SALIS AUTO is a world-class, enterprise-grade Automotive ERP platform built for garage operations at scale. This documentation library covers every aspect of the platform — fr...

## Additional content - 2026-06-23

The watcher routed 40 source file(s) into this topic on 2026-06-23 - composition: 16 .md, 13 .json, 10 .txt, 1 .txt_unsure. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/ar_v2.json` - **ar_v2**. { "common": { "search": "بحث...", "notifications": "عرض الإشعارات", "settings": "قائمة الإعدادات", "userMenu": "قائمة المستخدم", "openMenu": "فتح القائمة", "unreadNotifications": "{{count}} إشعارات غير مقروءة", "profileImage": "الملف الشخصي", "logout": "تسجيل الخروج", "logoutConfirmation": "هل أنت م...
- `_ORGANIZED/technical/en_v2.json` - **en_v2**. { "common": { "search": "Search...", "notifications": "View notifications", "settings": "Settings menu", "userMenu": "User menu", "openMenu": "Open menu", "unreadNotifications": "{{count}} unread notifications", "profileImage": "Profile", "logout": "Logout", "logoutConfirmation": "Are you sure you w...
- `_ORGANIZED/overview/garageplug_website_link.md` - **GaragePlug Website Link**. https://www.garageplug.com/ {"content":"### Democratizing AI to 3x your service advisor and shopfloor technician’s\ncapabilities.\n\nGaragePlug's AI cloud democratizes AI within the automotive service sector,\nempowering service advisors and shopfloor technicians to predict vehicle\nissues, offer pe...
- `_ORGANIZED/overview/garage_analysis_system_comprehensive_review_organization_report.md` - **🚗 Garage Analysis System – Comprehensive Review & Organization Report**. This report reviews and organizes the attached files in the `garage-analysis` repository. It synthesizes the business context, core modules, data models, user/admin flows, implementation progress, and technical planning for the Garage SaaS platform.
- `_ORGANIZED/overview/phase_3_step_2_security_compliance_pack_rbac_stride_pii_map.md` - **## 🔐 RBAC Overview**. **Phase 3 – Step 2: Security & Compliance Pack (RBAC, STRIDE, PII Map)** - Roles: Admin, Manager, Technician, Client, Supplier - Scopes: tenant, branch, garage, user - Policies: least privilege, deny-by-default, time-bound access - **Spoofing:** JWT theft → *Mitigation:* short TTL, refresh tokens, d...

Additional 35 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/user_guides/user_roles_and_scenarios.md`
- `_ORGANIZED/user_guides/staff_and_hr_guide.md`

## Audiences

- HR managers and IT admins provisioning user accounts and assigning roles
- Implementation consultants mapping customer org charts to SalisAuto roles
- Security / compliance reviewers verifying RBAC scopes and overrides
- Product managers planning portal-specific feature rollouts
