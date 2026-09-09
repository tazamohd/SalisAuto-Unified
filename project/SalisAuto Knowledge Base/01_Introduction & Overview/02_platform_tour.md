# Platform Tour

| | |
|---|---|
| **Audience** | New users of any role; trainers preparing orientation sessions |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_welcome_to_salis_auto.md`, `03_key_concepts_and_glossary.md`, `../Help Center & Support/02_top_20_how_to_articles.md`, `../Learning & Certification/01_learning_paths.md` |

## Summary

This article walks a new user through the SALIS AUTO interface: signing in, the sidebar and top bar, the dashboard, the 18 workflow-ordered navigation groups, and the portals that sit beside the main application. It is the written companion to the Orientation course. Nothing here requires installation; the platform runs entirely in a modern browser.

## Signing in and out

1. Open the sign-in address your garage administrator gave you.
2. Enter your **Email** and **Password**. Passwords are case-sensitive, so check Caps Lock if sign-in fails.
3. On success you land on the **Dashboard**.
4. If you were given a temporary password, open **System & Settings → Profile** and change it before doing anything else.
5. Sign out with the orange **Log out** button at the bottom of the sidebar. Always sign out on shared shop-floor computers.

Password resets and account unlocks are done by an administrator, not by self-service. Two-factor authentication can be enabled from **Security → 2FA** by scanning a QR code with an authenticator app and saving the backup codes.

## The screen layout

**Sidebar (left).** Your name, role badge, and plan pill sit at the top. Below is the navigation menu, organised in collapsible groups. The item you are on is highlighted with the blue gradient. On a wide screen you can drag the sidebar edge to resize it between 200 px and 400 px (default 280 px); the width is remembered. On a phone the sidebar is hidden and opens from the menu button at the top left.

**Top bar.** From left to right:

| Control | What it does |
|---|---|
| Menu button | Opens the sidebar on small screens |
| Global search | Finds customers, vehicles, and parts by name, plate, or part detail |
| Quick Actions | Shortcut menu for common tasks; keyboard shortcut Ctrl+K (Cmd+K on Mac) |
| Language controls | Arabic toggle and full language switcher |
| Theme toggle | Switch between light and dark appearance |
| Notifications bell | Recent alerts; full history is in Notification Center |
| Chat | Internal team chat panel |

Choosing Arabic mirrors the entire interface to right-to-left. If a language is still rolling out, untranslated parts stay in English; that is expected, not a fault.

## The Dashboard

The Dashboard is the home screen. It greets you by name, refreshes itself periodically, and offers two quick-start buttons: **New Job Card** and **Add Vehicle**. Its areas are:

- Key metric cards (today's revenue, open job cards, technician load, and similar).
- A status pipeline showing where work sits in the chain Appointment → Estimate → Job Card → Invoice → Payment.
- Trend charts and a performance overview.
- Recent jobs, quick actions, and recent activity.

Technicians see a simpler dashboard without business charts. Managers, accountants, and owners see the full set.

## The 18 workflow navigation groups

The sidebar follows the natural sequence of a garage day. Groups are role-filtered and plan-filtered, so two colleagues can legitimately see different menus.

| # | Group | Examples of what is inside |
|---|---|---|
| 1 | Dashboard & Overview | Dashboard, KPI Dashboard, Service Bay Monitor (real-time), Loyalty Program |
| 2 | Customer Intake & Appointments | Customers, Appointments, Calendar, Reminders, Kiosk Check-In |
| 3 | Vehicle Management | Vehicles, Vehicle History, VIN Decoder, Fleet Management, Loaner Vehicles |
| 4 | Inspection & Check-In | Inspections, Checklists, Digital Walkaround, Plate Recognition |
| 5 | Diagnostics & Assessment | OBD Diagnostics, Smart Damage Assessment, Predictive Maintenance, Document OCR |
| 6 | Service Planning & Scheduling | Job Cards, Tasks, Service Templates, Workshop Calendar, AI Scheduling, Estimates |
| 7 | Parts & Inventory | Inventory, Spare Parts, Auto Reordering, Suppliers, Purchase Orders, Parts Network, Barcode Scanner |
| 8 | Service Execution & Operations | Technician Portal, Technician Performance, Towing, Tire Management, Route Optimizer |
| 9 | Quality & Delivery | Contracts, Warranty, Equipment Calibration, ISO 9001 QMS, Knowledge Base |
| 10 | Billing & Payments | Invoices, Payments, Refunds, Payroll, Bank Accounts, and the full accounting suite (Chart of Accounts, General Ledger, Journal Entries, Trial Balance, Income Statement, Balance Sheet, Cash Flow, AR, AP, Cost Centers, Budgets) |
| 11 | Analytics & Business Intelligence | Reports, Custom Reports, BI Dashboard, Profit Analysis, Customer LTV, Fraud Detection |
| 12 | Customer Experience & Growth | Marketing Hub, Email Marketing, Loyalty, Referrals, Reviews, Live Tracking, Video Calls, AI Chatbot |
| 13 | Team & HR Management | HR Management, Time & Payroll, Timesheets, Performance Review, Training & Certifications |
| 14 | Compliance & Safety | Environmental, Safety Incidents, Insurance Claims, Compliance Management (ZATCA, VAT, Zakat) |
| 15 | Enterprise & Franchise | Franchise Management, OEM Software, Globalization, Telematics, Blockchain History, Smart Contracts |
| 16 | Emerging Technologies | AR Repair Guide, VR Showroom, Drone Inspection, Wearables, Digital Twin |
| 17 | AI & Automation | AI Assistant, AI hub features, automation rules |
| 18 | System & Settings | Subscription, Settings, Backup & Export, Profile, Notifications, Documents, Import/Export, Integrations |

Role examples: a Technician sees Dashboard, Service Execution, and Parts & Inventory; an Accountant sees Dashboard, Billing, and Analytics; a Service Advisor sees Dashboard, Customer Intake, Vehicle, Service Planning, and Billing. Administrators see everything their plan unlocks.

## The core work chain

Every role owns part of one chain:

1. **Appointment** is booked on the Calendar (Scheduled → Confirmed → In Progress → Completed, with Cancel and No-Show branches).
2. **Estimate** is created, sent to the customer, and converted.
3. **Job Card** is created with vehicle and garage, parts and tasks are added, and a technician is assigned (Assigned → In Progress → Completed).
4. **Invoice** is raised from the job card as a Draft with 15% VAT calculated automatically, then Sent, then Paid.
5. **Payment** is recorded (Cash, Card, Bank Transfer, Check) and a receipt is downloaded. A **gate pass** lets the customer collect the vehicle once the invoice is fully paid.

## The portals

| Portal | Who uses it | Highlights |
|---|---|---|
| Main dashboard | Garage staff | Everything above |
| Customer Portal | Vehicle owners | Appointments, history, invoices, live tracking, chat; sign-in credentials are issued by the garage |
| VIP Client Portal | High-value customers | Enhanced self-service plus e-signature |
| Technician Portal (desktop) | Technicians on a workshop PC or tablet | Assigned jobs, status updates, parts lookup |
| Technician Mobile Portal | Technicians on the shop floor | GPS clock-in, work timer, photo and video documentation, repair guides |
| Customer Mobile PWA | Vehicle owners on a phone | Installable progressive web app |
| Vendor / Supplier Portal | Suppliers | PO acknowledgement, delivery confirmation, payment status |
| Purchase Agent Portal | Purchasing staff | Supplier orders, vendor management |
| Parts Network | B2B members | Multi-supplier competitive quoting |
| Kiosk Check-In | Walk-in customers | Self-service terminal, public by design |

Native iOS and Android apps are planned; today the mobile experience is the PWA.

## Open items

- Confirm which navigation group names are shown in the current release, since the training material uses shorter labels (Overview, Operations, Customers & Vehicles, Inventory, Team, Finance, System & Settings) than the 18-group catalogue `[to confirm]`.
- No offline mode is documented for the technician mobile portal.
