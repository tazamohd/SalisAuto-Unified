# Getting Started Guide

| | |
|---|---|
| **Audience** | Every new user of SALIS AUTO, regardless of role |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_daily_workflows_by_role.md`, `03_frequently_asked_questions.md`, `../06_Product & Module Documentation/01_module_catalogue_by_navigation_group.md` |

## Summary

This guide takes a new user from the sign-in page to a confident first session: how to log in and out, what your role and plan let you see, how the screen is laid out, how to switch language and theme, and how to read the Dashboard. It is the first chapter of the user manual restated for quick reading; the manual itself covers every menu group in depth.

## Signing in and out

1. Open the web address your garage administrator gave you in a modern browser.
2. Enter the **Email** your garage registered for you and your **Password**, then select **Sign in**.
3. You land on the **Dashboard**.

If sign-in fails, check the spelling of the email, check that Caps Lock is off (passwords are case-sensitive), and if it still fails ask your administrator to confirm the account is active or reset the password. Never share a password.

To sign out, select **Log out** at the bottom of the left sidebar (orange button with a log-out arrow). Always sign out on shared shop-floor computers.

## Roles: what you can see

Every user has a role. The role decides which menu groups and pages appear, and it is shown as a coloured badge near the top of the sidebar next to your name. The live product presents six display roles.

| Role badge | Who it is for | Typical access |
|---|---|---|
| PLATFORM_ADMIN | Staff who run the platform across many garages | Everything, plus Platform Administration (garages, suppliers, stores, platform users, analytics, roles, system health, billing) |
| ADMIN | Garage owner or top administrator | Full access to their garage: operations, finance, HR, settings |
| MANAGER | Service or shop manager | Operations, finance, analytics, team and HR, subscription, backup |
| ADVISOR | Front-desk service advisor | Job cards, appointments, estimates, customers, vehicles |
| TECHNICIAN | Mechanic | Their jobs and vehicles; a simpler Dashboard without business charts |
| ACCOUNTANT | Bookkeeper or finance staff | Finance, invoices, payments, reports, full accounting menus |

Behind the scenes the platform defines 24 professional roles (for example Service Manager, Parts Manager, HR Manager, Purchase Agent, Compliance Officer). These map onto the six display badges above, and additional codes such as PURCHASE_AGENT, HR_MANAGER, and CUSTOMER exist for wider staffing. See `../06_Product & Module Documentation/` and the roles brief for the full catalogue.

## Plans: what your garage has unlocked

The second control on your menu is your garage's subscription plan. The product uses the plan codes STARTER, PRO, and ENTERPRISE; commercial documents name the tiers Basic, Standard, and Premium plus Enterprise. Higher plans unlock more menu groups.

| Example | Requires |
|---|---|
| Emerging Technologies group | PRO or above |
| Enterprise & Franchise group | ENTERPRISE |
| AI predictions and demand forecasting | PRO |
| AI repair guide and OBD diagnostics | PRO |

Two staff at two different garages can legitimately see different menus. If a page you need is missing, ask your administrator to check your role or your plan.

## Finding your way around

**The sidebar (left).** Menu items are grouped under uppercase headers that follow the workshop day: Dashboard, Customer Intake, Vehicles, Inspection, Diagnostics, Planning, Parts, Execution, Quality, Billing, Analytics, Customer Experience, Team & HR, Compliance, Enterprise, Emerging Tech, AI Hub, and Settings. Groups collapse and expand with a chevron. The current page is highlighted in blue. The sidebar can be dragged between 200 px and 400 px wide (default 280 px) and remembers your setting. On a phone it becomes a slide-in overlay that closes after you pick a page.

**The top bar.** Holds global search, the notifications bell, the theme toggle, the language switcher, and your user menu.

**Global search.** Type a customer, vehicle plate, job number, or part to jump straight to it.

**Keyboard shortcut.** Press Ctrl+K (Cmd+K on macOS) to open the Quick Actions palette with 19 named actions across core operations, smart features, and portals.

**Notifications bell.** Shows recent alerts (job updates, payments, appointments, invoices, system messages). The Notifications page holds preferences and the Notification Center holds the full history.

## Language, right-to-left, and theme

- **Switching language.** Use the language switcher in the top bar or Settings then Language. Seven languages are supported in the product fact sheet (English, Arabic, French, Spanish, German, Chinese, Hindi); the FAQ lists additional languages in rollout. Some screens may still show English until a translation is complete.
- **Arabic.** Choosing Arabic mirrors the whole interface right-to-left: the sidebar and text move to the right and directional icons flip. Switching back to any left-to-right language restores the standard layout. Arabic uses the IBM Plex Arabic typeface.
- **Theme.** The theme toggle switches between light and dark. The design system is dark-first; both themes meet the same contrast rules.
- **Calendar.** Financial statements show Hijri and Gregorian dates together.

## Reading the Dashboard

The Dashboard greets you by name, refreshes itself periodically, and offers two quick-start buttons: **New Job Card** and **Add Vehicle**.

| Area | What it shows |
|---|---|
| Key metric cards | Total Revenue (from paid invoices, with trend), Active Jobs (pending and active), Customers (with visit trend), Inventory (share of parts in stock) |
| Status pipeline | Job counts at each stage: Check-In, In Repair, QC, Done, Delivered, Total |
| Trend charts | Revenue Trend over recent months and Job Distribution by status (hidden for technicians) |
| Performance Overview | All-time totals for jobs, invoices, customers, parts |
| Today's Snapshot | Today's revenue, jobs in progress, appointments, pending invoices, low-stock items, technician utilisation |
| Recent Jobs | Latest job cards with ID, service type, customer, vehicle, status, priority; View opens the job |
| Quick Actions | New Job Card, New Appointment, New Invoice, Check Inventory |
| Recent Activity | Live feed of job updates, payments, appointments, invoices |

## First-session checklist

- [ ] Sign in and confirm your role badge is correct
- [ ] Switch to your preferred language and theme
- [ ] Open the Dashboard and identify the four KPI cards
- [ ] Open the page for your main job (Job Cards, Appointments, Invoices, Inventory, or HR)
- [ ] Press Ctrl+K and try one quick action
- [ ] Find the Log out button and sign out

## Getting help

- In-product: the Knowledge Base under Quality & Delivery and the Help Center articles.
- Your garage administrator for role, plan, and password questions.
- Platform support at support@salisauto.app.

## Open items

- The exact list of languages live in the current build (7 per the fact sheet, more per the FAQ) `[to confirm]`.
- The mapping of the 24 professional roles to the six display badges should be published as a table for administrators `[to confirm]`.
