# HR Management — Staff Lifecycle, Saudi Labour Law, Payroll

## Executive Summary

The HR Manager module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with explicit support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking, GOSI contributions, end-of-service gratuity). The seeded demo system ships with 70 staff users across 24 professional roles distributed between two demo garages (AutoFix Garage and QuickCare Motors). The HR dashboard surfaces headcount by department/branch, pending leave approvals and reviews due, this-month new hires/terminations/payroll date, compliance alerts (expiring contracts, missing documentation, Iqama expiry), and training completion rates. Daily HR operations cover onboarding (records → documents → access → mandatory training), leave management (with workflow approval, balance check, department coverage check), payroll (tied to time-clock entries with leave deductions and bonuses), Iqama tracking with 60-day prior alerts, and offboarding (final settlement, asset return, account deactivation, experience certificate).

## Key Facts

- HR Manager start page: `/hr-management`
- Staff Directory: `/staff-directory`
- Seeded staff: 70 users
- Roles covered: 24 professional
- Demo garages: AutoFix Garage + QuickCare Motors
- Default seeded password: `password123`
- System Administrator seeded: 1 (admin@salisauto.com)
- Business Owners seeded: 2 (Raphaelle Boyle / AutoFix, Larissa Muller / QuickCare)
- General Managers seeded: 2 (Elmira Frami, Jerrell Raynor)
- Garage Managers seeded: 10 (5 per garage)
- Service Managers seeded: 2 · Service Advisors seeded: 4 · Technicians seeded: 30 (15 per garage)
- Iqama renewal alerts: automatic 60 days prior
- GOSI contributions: reflected in monthly payslips
- End-of-service gratuity: auto-calculated per Saudi labour law on offboarding
- Contract types tracked: full-time, part-time, contractor
- Onboarding documents: ID copy (Iqama for expatriates), employment contract, academic certificates
- Saudi statutory leave: annual, sick, Hajj, maternity, paternity, bereavement, marriage
- Leave workflow: Employee submit → HR notify → balance + coverage check → approve/reject → calendar + schedule auto-update
- Payroll: monthly, tied to time-clock entries + leave deductions + bonuses
- Offboarding settlement: remaining leave (converted to pay), gratuity, notice-period deductions
- Asset collection on offboarding: access card, uniform, tools
- LMS courses enrolled during onboarding (mandatory queue)
- HR Dashboard surfaces: Headcount, Pending Actions, This Month, Compliance Alerts, Training Progress
- Per-employee record includes: personal info + emergency contact + bank details + employment details + salary + leave balance + performance rating

## HR Dashboard at `/hr-management`

The HR dashboard surfaces five primary panels for the HR Manager. **Headcount Summary** breaks down total staff by department and branch. **Pending Actions** lists leave requests awaiting approval and performance reviews due. **This Month at a Glance** highlights new hires, terminations, and the upcoming payroll date. **Compliance Alerts** flags expiring contracts and missing documentation, plus the Iqama-expiry 60-day prior alerts critical to Saudi labour compliance. **Training Progress** shows course completion rates from the in-app LMS at `/training-lms`. The HR Manager workflow starts at this dashboard and branches into Staff Directory, Leave Requests, and Payroll modules from there.

## Employee Records — Onboarding & Offboarding

The **Staff Directory** at `/staff-directory` is the live roster. Per-employee records capture personal info (name, ID, nationality, contact), employment details (role, department, branch, start date), contract type (full-time / part-time / contractor), salary and benefits, current leave balance, and performance rating. **Onboarding flow:** Staff Directory → Add Employee → enter personal info + emergency contact + bank details (for payroll) + start date + job title + department + salary (monthly or hourly) → Upload documents (ID copy or Iqama for expatriates, employment contract, academic certificates) → Assign access credentials (user account auto-created) → Enroll in mandatory training courses (queued in LMS). **Offboarding flow:** Set employee status to "Leaving" → compute final settlement (remaining leave converted to pay + end-of-service gratuity per Saudi labour law + notice-period deductions) → collect company assets (access card, uniform, tools) → deactivate user account (security step) → issue experience certificate.

## Leave Management & Saudi Labour Law

Leave Requests at `/leave-requests` runs the canonical workflow: Employee submits → HR notified (email + in-app) → HR checks balance and department coverage → Approve or Reject (with reason) → Employee notified → Calendar + schedule auto-update. **Saudi Labour Law leave entitlements** supported with statutory defaults that can be overridden per company policy: annual leave, sick leave, Hajj leave, maternity, paternity, bereavement, marriage. Each has statutory days and system-enforced policy rules configured in HR Settings. The leave module integrates with payroll for accurate deductions on unpaid leave and auto-conversion of unused balance on offboarding.

## Payroll, Iqama, GOSI, End-of-Service

**Monthly payroll** is generated from time-clock entries with leave deductions and bonuses layered in. Payslips reflect **GOSI contributions** automatically. **Iqama renewal tracking** runs continuously and surfaces 60-day prior alerts on the HR dashboard so the HR Manager can initiate renewal before the deadline. **End-of-service gratuity** is auto-calculated on offboarding per Saudi labour law as part of the final settlement computation alongside leave conversion and notice-period adjustments. Payroll month-end produces payslips, journal entries posted to the accounting module (5000-series payroll expense accounts), and reportable summaries for compliance officers and finance managers.

## Additional content - 2026-06-15

The watcher routed 41 source file(s) into this topic on 2026-06-15 - composition: 31 .md, 10 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/title_hr_major_182.txt` - **title_hr_major_182**. Title: HR_major_182 Date: 1997-03-22 Author: Deanna Davidson Category: HR Nothing site business race company identify writer. Mrs set person sign plant charge. Year student sister ask. Property control wrong another kitchen. Two surface sport source factor. Check hold protect hop
- `_ORGANIZED/overview/erp_pack_1_engineering_readiness.md` - **ERP Pack 1 — Engineering Readiness**. **Version:** 14.0.0 | **Last Updated:** April 2026 **Timeline:** Weeks 1–4 | **Audience:** DevOps, Infrastructure, Architects
- `_ORGANIZED/overview/database_entity_relationship_diagram_salis_auto_v14.md` - **Database Entity Relationship Diagram — SALIS AUTO v14**. **Version:** 14.0.0 | **Last Updated:** April 2026
- `_ORGANIZED/technical/system_architecture_diagram_salis_auto_v14.md` - **System Architecture Diagram — SALIS AUTO v14**. **Version:** 14.0.0 | **Last Updated:** April 2026
- `_ORGANIZED/overview/sop_manuals_document_index.md` - **SOP Manuals — Document Index**. **Version:** 14.0.0 | **Last Updated:** April 2026

Additional 36 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 2 source file(s) into this topic on 2026-06-15 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v2.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Manager module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with explicit support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking, GOSI contributions, end-of-service gratuity). The seeded demo system ships with 70 staff users acr...
- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v3.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Management module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with first-class support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking with 60-day prior alerts, GOSI contributions, and end-of-service gratuity calculation). The s...

## Additional content - 2026-06-18

The watcher routed 3 source file(s) into this topic on 2026-06-18 - composition: 3 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v4.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Manager module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with explicit support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking, GOSI contributions, end-of-service gratuity). The seeded demo system ships with 70 staff users acr...
- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v5.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Management module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with first-class support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking with 60-day prior alerts, GOSI contributions, and end-of-service gratuity calculation). The s...
- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_pay.md` - **Hr Management Staff Lifecycle Saudi Labour Law Pay**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v2.md`.

## Additional content - 2026-06-18

The watcher routed 2 source file(s) into this topic on 2026-06-18 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v6.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Manager module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with explicit support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking, GOSI contributions, end-of-service gratuity). The seeded demo system ships with 70 staff users acr...
- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v7.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Management module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with first-class support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking with 60-day prior alerts, GOSI contributions, and end-of-service gratuity calculation). The s...

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/module_05_human_resources_workshop_engine_scr_100_107_tech_129_144.md` - **MODULE 05: HUMAN RESOURCES & WORKSHOP ENGINE (SCR 100-107 Tech, 129-144)**. [Roles: Workshop Technician] | [Layout: #LAYOUT_MOBILE] - Screens: 100-Technician-Leaderboards, 101-Technician-Performance, 102-Technician-Mobile, 103-Technician-App-Home, 104-Technician-App-Jobs, 105-Technician-App-Clock, 106-Technician-App-Lookup, 107-Technician-App-Profile. - Flows: Punch-in hour...

## Additional content - 2026-06-23

The watcher routed 7 source file(s) into this topic on 2026-06-23 - composition: 3 .txt, 2 .md, 2 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/auto_garage_design_genius.md` - **Auto Garage Design Genius**. I want you to act as a professional designer for a garage repair shop and help me generate compelling poster content that will effectively drive awareness to potential clients. The posters should showcase the shop's services and create a sense of trust and reliability.
- `_ORGANIZED/technical/salisauto_general_document_ar_68f2cec7514bf8563c723a4d675fcfe6_v001_20251012.json` - **salisauto_general_document_ar_68f2cec7514bf8563c723a4d675fcfe6_v001_20251012**. {"translation-revision-date":"2024-02-13 12:47:46+0000","generator":"GlotPress\/4.0.0-beta.2","domain":"messages","locale_data":{"messages":{"":{"domain":"messages","plural-forms":"nplurals=6; plural=(n == 0) ? 2 : ((n % 100 >= 3 && n % 100 <= 10) ?
- `_ORGANIZED/technical/salisauto_general_document_email_accounts_v001_20251012.json` - **salisauto_general_document_email_accounts_v001_20251012**. {"xcp.wyz.mybluehost.me":{"account_count":0,"accounts":{}},"__version":3,"qiwaops.com":{"disk_mtime":1723637937,"account_count":17,"accounts":{"mohammed.alqahtani":{"diskmtime":1723637937,"diskused":"599034665","suspended_login":0},"ashraf.abdullah":{"suspended_login":0,"diskmtime":1723637937,"disku...
- `_ORGANIZED/overview/feature_pack_19_operational_backbone_layer_mini_erp_hr_time_tracking_v2.md` - **# ✅ Module 1: Mini ERP (Inventory, PO, Supplier Ledger)**. **Feature Pack 19 – Operational Backbone Layer: Mini ERP, HR & Time Tracking** --- Lightweight ERP system for managing internal operations including parts inventory, purchasing, supplier tracking, and cost control. - Inventory Overview + Batch Tracker - Purchase Order Panel + Status - Supplier Ledge...
- `_ORGANIZED/overview/title_pk_q_f.txt` - **PK    Q[f **. --- title: "PK    Q[f " source: 0_Raw_Inbox/New folder/salisauto_blue_orange_20251017_231306.zip project: salisauto created: 2025-10-25 01:10:21 size: 5511130 keywords: ['gp', 'xs', 'gx', 'os', 'fv', 'fr', 'mc', 'dl', 'dd', 'ml', 'ad', 'df'] --- PK    Q[f #  #   SalisAuto_Blue_Orange_...

Additional 2 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/user_guides/staff_and_hr_guide.md`

## Audiences

- HR Managers running daily operations and the seeded demo
- Implementation consultants configuring Saudi labour-law defaults
- Compliance officers verifying Iqama and GOSI workflows
- Finance Managers reviewing payroll posting and end-of-service calculations
