# Module-by-Module Study Notes

| | |
|---|---|
| **Audience** | Learners working through the user manual; trainers building lesson plans |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_how_to_study_this_platform.md`, `03_glossary_of_terms.md`, `04_self_check_questions.md`, `../02_Requirements/02_functional_requirements_by_module.md`, `../../f/3-Product and Module Documentation_/01_module_catalogue.md` |

## Summary

These notes follow the 16 chapters of the user manual, which is organised by sidebar menu group. For each chapter you get the purpose, the screens and routes to know, the facts worth memorising, and the mistakes learners make most. Read one chapter per sitting alongside the manual itself; these notes are the revision layer, not the full text.

## Chapter 00 — Getting Started

- **Purpose:** login, logout, role visibility, navigation, the Dashboard, getting help.
- **Screens:** Login, Dashboard (`/`), Profile (`/profile`).
- **Remember:** you land on the Dashboard after login; temporary passwords are changed on Profile; forgotten passwords are reset by an admin, not self-service. The sidebar is resizable (200 to 400 px, default 280 px) and remembers its width. The Dashboard auto-refreshes its KPIs, job pipeline (Check-In → In Repair → QC → Done → Delivered), and activity feed.
- **Common mistake:** reporting a "missing menu" that is a role or plan restriction.

## Chapter 01 — Operations

- **Purpose:** the daily front-office chain: job cards, appointments, estimates, scheduling, service bays, quality control.
- **Screens:** Job Cards (`/job-cards`), Appointments (`/appointments`), Estimates (`/estimates`), Workshop Calendar, Service Bay Monitor.
- **Remember:** an Approved, not-yet-converted estimate can be converted to a job card or an invoice in one click. Job cards carry six states. Status changes stamp start and completion times automatically. Manager sign-off is built into QC.
- **Common mistake:** trying to convert an estimate that is still in Draft or already converted.

## Chapter 02 — Customers & Vehicles

- **Purpose:** the CRM and vehicle registry that everything else attaches to.
- **Screens:** Customers (`/customers`), Vehicles (`/vehicles`), Fleet Management (`/fleet-management`), service reminders.
- **Remember:** the VIN decoder auto-fills make, model, year, engine, and body from a 17-character VIN using the free NHTSA service. Global search finds customers, vehicles, and parts from one box. Bulk import comes from a spreadsheet template under Data Import/Export.
- **Common mistake:** creating duplicate customers instead of searching by plate or phone first.

## Chapter 03 — Inventory & Purchasing

- **Purpose:** stock, spare parts, tools, suppliers, purchase orders, deliveries, auto-reorder.
- **Screens:** Inventory overview (`/inventory-management`), Spare Parts (`/spare-parts`), Tools (`/tools`), Suppliers (`/suppliers`), Purchase Orders (`/purchase-orders`).
- **Remember:** low-stock alerts flag shortages; auto-reorder rules hold per-part thresholds; "Bulk Reorder All" raises one purchase order for everything low. Supplier cards show on-time performance. The turnover-ratio chart exposes slow-moving money.
- **Common mistake:** receiving a delivery without matching it to its purchase order, which breaks 3-way matching in Accounts Payable.

## Chapter 04 — Finance & Invoicing

- **Purpose:** invoices, payments, Saudi tax and ZATCA e-invoicing, currency.
- **Screens:** Invoices (`/invoices`), Payments, Saudi tax and ZATCA screens, Currency settings.
- **Remember:** VAT is 15%; on a SAR 300 net invoice VAT is SAR 45 and the total SAR 345. The ZATCA (Fatoorah) sequence is validate → generate QR → submit for clearance. A gate pass can only be issued on a fully paid invoice; issuing is idempotent so re-issuing returns the same pass. Payment plans split a large bill into scheduled instalments. SAR is always the base currency.
- **Common mistake:** expecting online card payment to work before an admin has enabled a gateway.

## Chapter 05 — Accounting

- **Purpose:** the ten bilingual (Arabic/English) core accounting modules.
- **Screens:** Chart of Accounts, Journal Entries, General Ledger, Trial Balance, Balance Sheet, Income Statement, Cash Flow Statement, Accounts Receivable, Accounts Payable, Bank Accounts, Budget Management, Cost Centers.
- **Remember:** every journal entry must balance (total debits equal total credits) before it can post. The Balance Sheet is "as of a date"; Income Statement and Cash Flow are "for a period". AR ages in Current / 30 / 60 / 90+ buckets. Reversing a payment for a refund re-opens the invoice and needs a correcting journal entry.
- **Common mistake:** recording a refund on the payment screen without posting the reversal to the ledger.

## Chapter 06 — Team & HR

- **Purpose:** technicians, HR records, payroll, performance and gamification, training LMS, knowledge base, chat.
- **Screens:** Technician Management, HR Management (`/hr-management`), Payroll and Time Clock, Training LMS (`/training-lms`), Knowledge Base (`/knowledge-base`), Chat (`/chat`).
- **Remember:** payroll includes a GOSI and end-of-service calculator; leave types follow Saudi labour law (annual, sick, Hajj, maternity, paternity, bereavement, marriage); Iqama expiry alerts fire 60 days ahead. Technician profiles can cap workload; a leaderboard ranks technicians.
- **Common mistake:** editing a technician's skills without updating their workload cap, which distorts smart assignment.

## Chapter 07 — Analytics & Business Intelligence

- **Purpose:** turning operational data into decisions.
- **Screens:** Business Intelligence (`/business-intelligence`), BI Dashboard, Profit Analysis (`/profit-analysis`), Customer LTV (`/customer-ltv-analysis`), Heat Maps, Reports, Advanced Reports, Custom Reports (`/custom-reports`).
- **Remember:** the BI header surfaces peak hour and peak day; Profit Analysis breaks revenue, cost, and margin down by service; Customer LTV predicts who is at risk so you can build a weekly save-the-customer list. Custom reports can be saved and scheduled to run themselves, then exported to PDF or Excel.
- **Common mistake:** rebuilding a standard report by hand instead of checking the "which report should I use?" table in the manual.

## Chapter 08 — Marketing & Growth

- **Purpose:** loyalty, reminders, campaigns, referral, reviews, social, sales management.
- **Remember:** loyalty tiers are Bronze, Silver, Gold (Platinum appears in customer-experience docs). SMS, WhatsApp, and email channels need integration keys set by an admin. Appointment and service reminders reduce no-shows, a headline benefit in the ROI model.
- **Common mistake:** launching a campaign to a segment that has not been filtered for consent.

## Chapter 09 — Compliance & Safety

- **Purpose:** compliance management, environmental, ISO quality, safety incidents, audit trail, assets, vendor portal.
- **Remember:** the audit trail records who did what, when, with before and after values; it is immutable and exportable. The Saudi Compliance Dashboard shows exactly what to fix for ZATCA, VAT, and labour (Saudization/GOSI) rules.
- **Common mistake:** treating the audit trail as a debug log rather than a regulatory record.

## Chapter 10 — AI & Automation

- **Purpose:** AI Automation workspace, call center, support chat, chatbot and assistant, AI Service Advisor, ML fraud detection, video consultations, voice commands.
- **Remember:** the customer chatbot sees only public data; the staff assistant is authenticated and sees full garage data. The AI Service Advisor ranks recommendations P1 (safety-critical) to P4 (cosmetic) with a customer script. Fraud detection flags suspicious refunds and claims at three alert levels. Everything here needs the OpenAI key configured.
- **Common mistake:** accepting an AI estimate without the human review step that the AI governance framework requires.

## Chapter 11 — Advanced & Emerging Tech

- **Purpose:** plan-gated features. Enterprise & Franchise (franchise management, OEM software, globalization, telematics, blockchain service history, smart contracts) and Emerging Technologies (3D parts, AR repair guide, VR showroom, drone inspection, digital twin, computer-vision QC, IoT dashboard, edge diagnostics).
- **Remember:** read the plan-gating section first. Blockchain history is a SHA-256 hash chain per vehicle and a resale selling point.
- **Common mistake:** demoing an emerging-tech screen that still shows preview data as if it were live.

## Chapter 12 — System & Settings

- **Purpose:** subscription, settings, backup and export, profile, notifications, document management, data import/export, integrations, digital signage.
- **Remember:** Compact Mode and font size live under Appearance; language and Hijri-friendly date formats under General; keyboard shortcuts under Shortcuts. Backup and CSV export are admin-only.
- **Common mistake:** importing a spreadsheet without downloading the template first.

## Chapter 13 — Platform Administration

- **Purpose:** the PLATFORM_ADMIN console: overview, garages, suppliers, e-commerce stores, help tickets, system health, platform-wide billing, users and roles, new-garage onboarding checklist.
- **Remember:** only PLATFORM_ADMIN can force a plan change for another garage. Onboarding a garage means create garage, set VAT 15% and GOSI, add a branch, create ADMIN, ACCOUNTANT, and TECHNICIAN users, and verify what each sees.
- **Common mistake:** creating users before the garage and branch exist.

## Chapters 14 and 15 — Customer Portal and Technician Portal

- **Customer Portal:** vehicles, booking, job tracking, estimate approval, invoices and payment, service history, live tracking by link or QR code. Approval and e-signature flows use SMS OTP plus a canvas signature. `[to confirm]` whether OTP is enabled on every tenant.
- **Technician Portal:** desktop at `/technician-portal`, mobile at `/technician-mobile`. Clock in with face ID and GPS inside a geofence; the live job timer tracks real labour hours; photos and notes document the job; points and badges show on the mobile profile.
- **Common mistake:** technicians clocking in outside the geofence and assuming the app is broken.

## Open items

- Confirm SMS OTP e-signature is enabled on the training tenant. `[to confirm]`
- Confirm which emerging-tech screens are live versus preview on the current build so trainers can label them. `[to confirm]`
