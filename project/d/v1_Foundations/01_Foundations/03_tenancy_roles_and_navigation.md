# Tenancy, Roles, and Navigation

| | |
|---|---|
| **Audience** | Product, onboarding, support, security reviewers, new developers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_foundations_overview.md](01_foundations_overview.md), [02_core_concepts_and_domain_model.md](02_core_concepts_and_domain_model.md), `../../09_Security_Compliance_and_Governance`, `../../v2_Developer_Pack/02_Developer_Pack/02_codebase_tour.md` |

## Summary

SALIS AUTO serves many garages from one deployment, so three questions come up in every design and support conversation: whose data is this, what is this person allowed to do, and what do they see when they log in. This document answers all three: tenancy (garage and branch isolation), the 24-role catalogue with its four scopes, and the 18 workflow-based navigation groups that the sidebar filters by role.

## Tenancy: garage and branch

The tenant root is the **garage**. Every operational row carries a `garageId` (older tables use `tenant_id`), and every query the application runs is scoped by the current user's garage. Isolation is enforced at four layers, and no single layer is trusted alone:

| Layer | Mechanism |
|---|---|
| Storage | Storage-layer methods take the garage id as a parameter and add it to every SELECT, UPDATE, and DELETE |
| API | Garage-scope middleware resolves the caller's garage from the session and rejects cross-tenant ids |
| Session | The session stores only the user id; the user and their garage are re-hydrated on every request |
| Database | Tenant-scoped tables carry an `idx_<table>_tenant` index and foreign keys back to the garage |

Below the garage sits the **branch**: a physical location. Many tables carry both `garageId` and `branchId`. A franchise is a garage with multiple branches, and the Franchise scope (below) exists to manage across them. Per-tenant branding (logo, colours, typography, favicon) lives in a `tenant_branding` record, which is what powers white-label deployments.

Two practical consequences:

1. A user never sees another garage's customers, vehicles, or invoices, even with the same URL. Support staff diagnosing "missing data" should first confirm which garage the user is logged into.
2. Seed data ships with two demo garages (AutoFix Garage and QuickCare Motors), 70 staff users across the 24 roles, and 200 customers, for a total of 270 accounts. Demo credentials are held by the engineering team and are never written into documentation.

## The 24 professional roles

Roles are stratified into four **scopes**. Scope determines how far a role's permissions reach.

| Scope | Meaning | Roles |
|---|---|---|
| SYSTEM | Platform-wide, all garages | System Administrator |
| GARAGE | All branches of one garage | Business/Franchise Owner, General Manager, Garage Manager, Finance Manager, Accountant, Warehouse Manager, HR Manager, Compliance Officer, Marketing Manager, Fleet Manager, Data/Business Analyst, AI Automation Specialist, Customer Success Manager |
| BRANCH | One location | Branch Manager, Service Manager, Service Advisor, Lead Technician, Technician, Apprentice Technician, Parts Manager, Inventory Controller, Purchase Agent, Receptionist, Call Center Agent, BDC Specialist, Customer Service Representative, Assistant, Quality Control Inspector |
| FRANCHISE | Multi-branch oversight and enterprise features | Franchise Manager |

The count is 24, or 25 if Apprentice Technician is treated as a separate role rather than a restricted Technician.

Each role has a default landing route and a primary portal. The most common ones:

| Role | Lands on | Core responsibilities |
|---|---|---|
| System Administrator | `/dashboard` | Accounts, role assignment, configuration, security, backup and DR, integrations |
| Business / Franchise Owner | `/dashboard` | Read access across all locations, financial reports, strategic decisions |
| Service Manager | `/dashboard` | Job cards, scheduling, technician oversight, quality control |
| Service Advisor | `/dashboard` | Intake, estimates, job creation, invoicing |
| Technician / Lead Technician | `/technician-portal` | Execute own job cards, diagnostics, repairs; leads add quality review and training |
| Finance Manager / Accountant | `/accounting-dashboard` | Financial oversight, payroll, invoicing, reconciliation, expenses |
| Parts Manager / Inventory Controller | `/inventory` | Stock, reorder, suppliers, forecasting, audits |
| Purchase Agent | `/purchase-agent/orders` | Supplier orders and vendor management |
| HR Manager | `/hr-management` | Staff, payroll, leave, training, performance reviews |
| Receptionist | `/appointments` | Check-in, scheduling, front desk |
| Compliance Officer | `/compliance` | ZATCA, VAT, regulatory reporting |
| Quality Control Inspector | `/quality-control` | Inspections, audits, job-card review |
| Marketing Manager | `/marketing-automation` | Campaigns, loyalty, reviews, analytics |
| Fleet Manager | `/fleet-management` | Fleet tracking and maintenance |
| Data / Business Analyst | `/bi-dashboard` | Read-only access to all data and reports |
| AI Automation Specialist | `/ai-automation` | AI systems and automation |
| Customer (portal) | `/client/dashboard` | Own appointments, vehicles, invoices, history |

**Portal users** outside the staff catalogue are tracked in the same users table with a `userType` discriminator: Vendor/Supplier, Customer, VIP Client (adds e-signature), B2B Parts Network member, and External Compliance Officer (scoped audit access).

**Role groups** provide convenience matchers for gating: ADMIN, MANAGEMENT, SERVICE_OPERATIONS, FINANCE, HR, INVENTORY, CUSTOMER_FACING, ANALYTICS, COMPLIANCE, TECHNOLOGY. The brief describes these as 9 groups but lists 10 names; treat the list as authoritative.

## How permissions are assigned

1. **Role per branch.** The `user_role_branch` table pairs a user, a role, and a branch, with one `isPrimaryRole` per user-branch combination. The same person can be Lead Technician at Branch A and Service Advisor at Branch B.
2. **Role permissions.** Each role carries a permission template expressed as resource + action pairs.
3. **Per-user overrides.** Individual grants or denials, with optional expiry dates, fully audit-tracked. Use these for temporary cover, never as a substitute for a missing role.
4. **Subscription plan.** Sidebar items and some features also require a minimum plan (Basic / Standard / Premium); the client shows a plan gate rather than hiding the feature silently.

Frontend guards (`ProtectedRoute`, `RoleGuard`, `PlanGate`) control what is displayed. The API enforces authentication, role, and permission independently. A hidden menu item is never a security boundary.

## The 18 workflow-based navigation groups

The sidebar was redesigned from 28 flat items into 18 collapsible groups ordered by the natural garage sequence. All groups default to expanded, are keyboard-navigable with ARIA labels, and the sidebar is resizable from 200 px to 400 px (default 280 px) with the width persisted per browser. On mobile it becomes a slide-in overlay that closes on navigation.

| # | Group | Representative modules |
|---|---|---|
| 1 | Dashboard & Overview | Dashboard, KPI Dashboard, Service Bay Monitor (real-time), Auto Reordering, Loyalty Program |
| 2 | Customer Intake & Appointments | Customers, Appointments, Calendar, Reminders, Kiosk Check-In |
| 3 | Vehicle Management | Vehicles, Vehicle History, VIN Decoder, Fleet Management, Fleet Tracking, Loaner Vehicles |
| 4 | Inspection & Check-In | Inspections, Checklist, Digital Walkaround, Security Cameras, Plate Recognition |
| 5 | Diagnostics & Assessment | Diagnostics & OBD, Smart Damage Assessment, Vehicle Health, Predictive Maintenance, Document OCR |
| 6 | Service Planning & Scheduling | Job Cards, Tasks, Service Templates, Workshop Calendar, AI Scheduling, Smart Assignment, Estimates, Video Estimates, Price Optimizer |
| 7 | Parts & Inventory | 14 modules: Inventory, Spare Parts, Tools, Suppliers, Vendor Portal, Purchase Agent, Purchase Orders, Marketplace, Parts Network, Barcode Scanner, Warehouse |
| 8 | Service Execution & Operations | Technician Portal, Technician Management, Leaderboards, Towing, Vehicle Storage, Tire Management, Route Optimizer |
| 9 | Quality & Delivery | Contracts, Warranty, Equipment Calibration, ISO 9001 QMS, Knowledge Base |
| 10 | Billing & Payments | About 30 routes: Invoices, Refunds, Payroll, Stripe, Bank Accounts, and the full Arabic-named accounting suite |
| 11 | Analytics & Business Intelligence | Reports, Custom Reports, BI Dashboard, Profit Analysis, Customer LTV, Heat Maps, Fraud Detection |
| 12 | Customer Experience & Growth | 19 modules: Marketing Hub, Email Marketing, Loyalty, Referrals, Reviews, Feedback, Live Tracking, Video Calls, Social, Chat, AI Chatbot, AI Assistant, Voice |
| 13 | Team & HR Management | HR Management, Time & Payroll, Timesheets, Performance Review, Training & Certifications |
| 14 | Compliance & Safety | Environmental, Safety Incidents, Insurance Claims, Compliance Management (ZATCA, VAT, Zakat) |
| 15 | Enterprise & Franchise | Franchise Management, OEM Software, Globalization, Telematics, Blockchain History, Smart Contracts |
| 16 | Emerging Technologies | AR Repair Guide, VR Showroom, Drone Inspection, Digital Twin, Vision QC, IoT Dashboard, Energy Monitoring |
| 17 | AI & Automation Hub | AI Automation, Call Center, Parts Availability |
| 18 | System & Settings | Settings, Security, Data Backup, Widgets, Profile, Notifications, Documents, Import/Export, Integrations, Digital Signage |

Note: the codebase guide describes the sidebar config with a shorter group list (Overview, Operations, Customers & Vehicles, Inventory, Team, Finance, Analytics & BI, Platform Administration). The 18-group inventory above is from the product brief dated October 2025; confirm which is live before quoting group names to customers.

## Role-based sidebar filtering

A role-to-navigation map decides which groups each role sees:

| Role | Groups shown |
|---|---|
| Admin / Super Admin | All 18 |
| Technician | Dashboard, Service Execution, Parts & Inventory |
| Purchase Agent | Dashboard, Parts & Inventory, Billing |
| HR Manager | Dashboard, Team & HR, Billing |
| HR Officer | Dashboard, Team & HR |
| Accountant | Dashboard, Billing, Analytics & BI |
| Service Advisor | Dashboard, Customer Intake, Vehicle Management, Service Planning, Billing |
| Call Center Agent | Dashboard, Customer Intake, Customer Experience, AI & Automation Hub |

Roadmap items for navigation: per-user persisted expand/collapse state, in-sidebar search, favourites and recent items, and badge counts for pending tasks.

## Open items

- Confirm whether the live sidebar uses the 18-group inventory or the shorter config-file grouping.
- Confirm the exact role-group count (9 vs 10 names).
- The customer portal was flagged as "prototype, requires production hardening" in the roles brief; confirm current status `[to confirm]`.
